import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

const cfg = () => env.billing.esewa;

export const sign = (message) =>
  crypto.createHmac('sha256', cfg().secretKey).update(message).digest('base64');

// eSewa shows amounts such as "1,000.0"; compare them as numbers.
export const toNumber = (value) => Number(String(value).replace(/,/g, ''));

const formatAmount = (amount) => (Number.isInteger(amount) ? String(amount) : amount.toFixed(2));

// Fields for the auto-submitted checkout form (eSewa ePay v2).
export const buildCheckout = ({ amount, transactionUuid, successUrl, failureUrl }) => {
  const total = formatAmount(amount);
  const signedFieldNames = 'total_amount,transaction_uuid,product_code';
  const message = `total_amount=${total},transaction_uuid=${transactionUuid},product_code=${cfg().productCode}`;
  return {
    url: cfg().formUrl,
    fields: {
      amount: total,
      tax_amount: '0',
      total_amount: total,
      transaction_uuid: transactionUuid,
      product_code: cfg().productCode,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: successUrl,
      failure_url: failureUrl,
      signed_field_names: signedFieldNames,
      signature: sign(message),
    },
  };
};

// Decodes the Base64 `data` eSewa appends to the success URL and checks its signature.
export const decodeAndVerify = (dataB64) => {
  let payload;
  try {
    payload = JSON.parse(Buffer.from(String(dataB64), 'base64').toString('utf8'));
  } catch {
    throw new ApiError(400, 'Invalid eSewa response');
  }
  const names = String(payload.signed_field_names || '').split(',').filter(Boolean);
  if (!names.length || !payload.signature) throw new ApiError(400, 'Invalid eSewa response');

  const message = names.map((name) => `${name}=${payload[name]}`).join(',');
  const expected = Buffer.from(sign(message));
  const received = Buffer.from(String(payload.signature));
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    throw new ApiError(400, 'eSewa response signature did not match');
  }
  return payload;
};

// Asks eSewa directly; never trust the browser redirect alone.
export const checkStatus = async ({ transactionUuid, totalAmount }) => {
  const params = new URLSearchParams({
    product_code: cfg().productCode,
    total_amount: formatAmount(totalAmount),
    transaction_uuid: transactionUuid,
  });
  const response = await fetch(`${cfg().statusUrl}?${params}`, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new ApiError(502, 'Could not reach eSewa to confirm the payment');
  return response.json();
};
