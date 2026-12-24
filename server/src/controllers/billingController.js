import { asyncHandler } from '../utils/asyncHandler.js';
import * as billing from '../services/billingService.js';

export const status = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await billing.getStatus(req.user) });
});

export const history = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await billing.listHistory(req.user._id) });
});

export const esewaStart = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await billing.startEsewa(req.user, req.body.months) });
});

export const esewaVerify = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await billing.verifyEsewa(req.user, req.body.data) });
});

export const khaltiStart = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await billing.startKhalti(req.user, req.body.months) });
});

export const khaltiVerify = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await billing.verifyKhalti(req.user, req.body.pidx) });
});

export const manualSubmit = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await billing.submitManual(req.user, req.body) });
});

export const adminPending = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await billing.listPending() });
});

export const adminApprove = asyncHandler(async (req, res) => {
  await billing.approveManual(req.user._id, req.params.id);
  res.json({ success: true, message: 'Payment approved and plan activated' });
});

export const adminReject = asyncHandler(async (req, res) => {
  await billing.rejectManual(req.user._id, req.params.id, req.body.reason);
  res.json({ success: true, message: 'Payment rejected' });
});
