import mongoose from 'mongoose';

// Money a shopkeeper pays ShopLedger for a plan (not customer payments).
const subscriptionPaymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['esewa', 'khalti', 'bank', 'fonepay', 'imepay', 'other'], required: true },
    months: { type: Number, required: true, min: 1, max: 24 },
    amount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['initiated', 'pending_review', 'completed', 'failed', 'rejected'],
      default: 'initiated',
    },
    transactionUuid: { type: String, required: true, unique: true },
    pidx: { type: String, index: true },
    providerRef: { type: String, trim: true },
    // "provider:reference" while a payment is waiting or completed, so one receipt can pay only once.
    refKey: { type: String },
    payerNote: { type: String, trim: true, maxlength: 300 },
    reviewNote: { type: String, trim: true, maxlength: 300 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    raw: { type: mongoose.Schema.Types.Mixed },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

subscriptionPaymentSchema.index(
  { refKey: 1 },
  { unique: true, partialFilterExpression: { refKey: { $type: 'string' } } }
);

export default mongoose.model('SubscriptionPayment', subscriptionPaymentSchema);
