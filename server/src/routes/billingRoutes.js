import express from 'express';
import rateLimit from 'express-rate-limit';
import * as billing from '../controllers/billingController.js';
import { protect, platformAdminOnly } from '../middleware/auth.js';

const router = express.Router();

const payLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many payment requests. Please wait a few minutes.' },
});

router.use(protect);

router.get('/status', billing.status);
router.get('/history', billing.history);

router.post('/esewa/start', payLimiter, billing.esewaStart);
router.post('/esewa/verify', payLimiter, billing.esewaVerify);


router.post('/khalti/start', payLimiter, billing.khaltiStart);
router.post('/khalti/verify', payLimiter, billing.khaltiVerify);

router.post('/manual', payLimiter, billing.manualSubmit);

router.get('/admin/pending', platformAdminOnly, billing.adminPending);
router.post('/admin/:id/approve', platformAdminOnly, billing.adminApprove);
router.post('/admin/:id/reject', platformAdminOnly, billing.adminReject);

export default router;
