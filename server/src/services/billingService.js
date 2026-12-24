import crypto from 'node:crypto';
import User from '../models/User.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import * as esewa from './gateways/esewa.js';
import * as khalti from './gateways/khalti.js';

const MANUAL_PROVIDERS = ['bank', 'fonepay', 'imepay', 'other'];

export const amountFor = (months) => months * env.billing.pricePerMonth;

const assertMonths = (months) => {
  const value = Number(months);
  if (!env.billing.months.includes(value)) throw new ApiError(400, 'Choose a valid plan length');
  return value;
};

const newReference = () =>
  `SL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

// Adds calendar months without overflowing (31 Jan + 1 month = 28/29 Feb).
export const addMonths = (date, months) => {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
};

const refKeyOf = (provider, reference) => `${provider}:${String(reference).trim().toLowerCase()}`;

export const getStatus = async (user) => {
  const fresh = await User.findById(user._id).select('billsGenerated subscriptionUntil');
  const used = fresh.billsGenerated || 0;
  const until = fresh.subscriptionUntil || null;
  const active = Boolean(until && until > new Date());
  const { freeBills, pricePerMonth, months } = env.billing;
  return {
    freeLimit: freeBills,
    billsGenerated: used,
    freeRemaining: Math.max(0, freeBills - used),
    subscriptionUntil: until,
    subscriptionActive: active,
    canCreateBill: active || used < freeBills,
    pricePerMonth,
    plans: months.map((m) => ({ months: m, amount: amountFor(m) })),
    gateways: {
      esewa: env.billing.esewa.enabled,
      khalti: env.billing.khalti.enabled,
      manual: env.billing.manual.enabled ? env.billing.manual : false,
    },
    isPlatformAdmin: Boolean(user.isPlatformAdmin),
  };
};

export const listHistory = async (userId) => {
  const rows = await SubscriptionPayment.find({ user: userId, status: { $ne: 'initiated' } })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return rows.map((r) => ({
    id: String(r._id), _id: String(r._id), provider: r.provider, months: r.months, amount: r.amount,
    status: r.status, providerRef: r.providerRef, reviewNote: r.reviewNote,
    createdAt: r.createdAt, completedAt: r.completedAt,
  }));
};

// Marks a payment completed and extends the plan. Safe to call twice: only the first call changes anything.
export const activatePayment = async (paymentId, { providerRef, raw, reviewedBy, allowedFrom }) => {
  const set = { status: 'completed', completedAt: new Date() };
  if (providerRef) {
    set.providerRef = String(providerRef);
  }
  if (raw) set.raw = raw;
  if (reviewedBy) set.reviewedBy = reviewedBy;

  const current = await SubscriptionPayment.findById(paymentId);
  if (!current) throw new ApiError(404, 'Payment not found');
  if (current.status === 'completed') return { alreadyActive: true };
  set.refKey = refKeyOf(current.provider, set.providerRef || current.providerRef || current.transactionUuid);

  let claimed;
  try {
    claimed = await SubscriptionPayment.findOneAndUpdate(
      { _id: paymentId, status: { $in: allowedFrom } },
      { $set: set },
      { new: true }
    );
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'This transaction reference was already used');
    throw error;
  }
  if (!claimed) {
    const again = await SubscriptionPayment.findById(paymentId);
    if (again?.status === 'completed') return { alreadyActive: true };
    throw new ApiError(409, 'This payment can no longer be activated');
  }

  // Extend from the end of the running plan, otherwise from now. Compare-and-set avoids lost updates.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const user = await User.findById(claimed.user).select('subscriptionUntil');
    const now = new Date();
    const base = user.subscriptionUntil && user.subscriptionUntil > now ? user.subscriptionUntil : now;
    const until = addMonths(base, claimed.months);
    const result = await User.updateOne(
      { _id: claimed.user, subscriptionUntil: user.subscriptionUntil ?? null },
      { $set: { subscriptionUntil: until } }
    );
    if (result.matchedCount === 1) return { alreadyActive: false, subscriptionUntil: until };
  }
  throw new ApiError(500, 'Payment received but the plan could not be extended. Contact support.');
};

// ---- eSewa -------------------------------------------------------------------
export const startEsewa = async (user, months) => {
  if (!env.billing.esewa.enabled) throw new ApiError(400, 'eSewa payments are not available');
  const m = assertMonths(months);
  const amount = amountFor(m);
  const transactionUuid = newReference();
  await SubscriptionPayment.create({ user: user._id, provider: 'esewa', months: m, amount, transactionUuid });
  return esewa.buildCheckout({
    amount,
    transactionUuid,
    successUrl: `${env.clientUrl}/billing/esewa/success`,
    failureUrl: `${env.clientUrl}/billing/esewa/failure`,
  });
};

export const verifyEsewa = async (user, dataB64) => {
  if (!env.billing.esewa.enabled) throw new ApiError(400, 'eSewa payments are not available');
  const payload = esewa.decodeAndVerify(dataB64);

  const payment = await SubscriptionPayment.findOne({
    transactionUuid: payload.transaction_uuid, provider: 'esewa', user: user._id,
  });
  if (!payment) throw new ApiError(404, 'Payment not found for this account');
  if (payment.status === 'completed') return { status: 'completed', alreadyActive: true };

  if (payload.status !== 'COMPLETE'
      || Math.abs(esewa.toNumber(payload.total_amount) - payment.amount) > 0.01
      || payload.product_code !== env.billing.esewa.productCode) {
    throw new ApiError(400, 'eSewa did not confirm this payment');
  }

  // Second, independent confirmation straight from eSewa.
  const remote = await esewa.checkStatus({ transactionUuid: payment.transactionUuid, totalAmount: payment.amount });
  if (remote.status !== 'COMPLETE' || Math.abs(esewa.toNumber(remote.total_amount) - payment.amount) > 0.01) {
    return { status: String(remote.status || 'PENDING').toLowerCase() };
  }

  const result = await activatePayment(payment._id, {
    providerRef: remote.ref_id || payload.transaction_code,
    raw: remote,
    allowedFrom: ['initiated', 'failed'],
  });
  return { status: 'completed', subscriptionUntil: result.subscriptionUntil, alreadyActive: result.alreadyActive };
};

// ---- Khalti ------------------------------------------------------------------
export const startKhalti = async (user, months) => {
  if (!env.billing.khalti.enabled) throw new ApiError(400, 'Khalti payments are not available');
  const m = assertMonths(months);
  const amount = amountFor(m);
  const orderId = newReference();
  const payment = await SubscriptionPayment.create({
    user: user._id, provider: 'khalti', months: m, amount, transactionUuid: orderId,
  });

  const data = await khalti.initiate({
    amountNpr: amount,
    orderId,
    orderName: `ShopLedger Pro ${m} month${m > 1 ? 's' : ''}`,
    returnUrl: `${env.clientUrl}/billing/khalti/return`,
    websiteUrl: env.clientUrl,
    customer: { name: user.name, email: user.email, phone: user.phone || '9800000000' },
  });
  payment.pidx = data.pidx;
  await payment.save();
  return { paymentUrl: data.payment_url };
};

export const verifyKhalti = async (user, pidx) => {
  if (!env.billing.khalti.enabled) throw new ApiError(400, 'Khalti payments are not available');
  const payment = await SubscriptionPayment.findOne({ pidx: String(pidx || ''), provider: 'khalti', user: user._id });
  if (!payment) throw new ApiError(404, 'Payment not found for this account');
  if (payment.status === 'completed') return { status: 'completed', alreadyActive: true };

  const remote = await khalti.lookup(payment.pidx);
  if (remote.status !== 'Completed') return { status: String(remote.status || 'pending').toLowerCase() };
  if (Number(remote.total_amount) !== Math.round(payment.amount * 100)) {
    throw new ApiError(400, 'Khalti amount did not match this plan');
  }
  const result = await activatePayment(payment._id, {
    providerRef: remote.transaction_id, raw: remote, allowedFrom: ['initiated', 'failed'],
  });
  return { status: 'completed', subscriptionUntil: result.subscriptionUntil, alreadyActive: result.alreadyActive };
};

// ---- Bank transfer / QR / other wallets (checked by hand) ---------------------
export const submitManual = async (user, { months, provider, reference, note }) => {
  if (!env.billing.manual.enabled) throw new ApiError(400, 'Manual payments are not available');
  const m = assertMonths(months);
  if (!MANUAL_PROVIDERS.includes(provider)) throw new ApiError(400, 'Choose a valid payment method');
  const ref = String(reference || '').trim();
  if (ref.length < 4 || ref.length > 80) throw new ApiError(400, 'Enter the transaction ID or reference from your receipt');

  const pending = await SubscriptionPayment.countDocuments({ user: user._id, status: 'pending_review' });
  if (pending >= 3) throw new ApiError(429, 'You already have payments waiting for review');

  try {
    const payment = await SubscriptionPayment.create({
      user: user._id, provider, months: m, amount: amountFor(m), status: 'pending_review',
      transactionUuid: newReference(), providerRef: ref, refKey: refKeyOf(provider, ref),
      payerNote: String(note || '').slice(0, 300) || undefined,
    });
    return { id: String(payment._id), status: 'pending_review' };
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'This transaction reference was already submitted');
    throw error;
  }
};

// ---- Platform admin ------------------------------------------------------------
export const listPending = async () => {
  const rows = await SubscriptionPayment.find({ status: 'pending_review' })
    .sort({ createdAt: 1 })
    .populate('user', 'name email shopName phone')
    .lean();
  return rows.map((r) => ({
    id: String(r._id), _id: String(r._id), provider: r.provider, months: r.months, amount: r.amount,
    providerRef: r.providerRef, payerNote: r.payerNote, createdAt: r.createdAt,
    userName: r.user?.name, userEmail: r.user?.email, shopName: r.user?.shopName, phone: r.user?.phone,
  }));
};

export const approveManual = (adminId, paymentId) =>
  activatePayment(paymentId, { reviewedBy: adminId, allowedFrom: ['pending_review'] });

export const rejectManual = async (adminId, paymentId, reason) => {
  const updated = await SubscriptionPayment.findOneAndUpdate(
    { _id: paymentId, status: 'pending_review' },
    {
      $set: { status: 'rejected', reviewedBy: adminId, reviewNote: String(reason || 'Payment could not be verified').slice(0, 300) },
      $unset: { refKey: 1 },
    }
  );
  if (!updated) throw new ApiError(409, 'This payment is not waiting for review');
};
