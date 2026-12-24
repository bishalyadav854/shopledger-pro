import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

// Counts one bill against the shop. Allowed while free bills remain OR a paid plan is active.
// One atomic update, so two simultaneous sales can never go past the free limit.
export const consumeBillQuota = async (shopId) => {
  const result = await User.updateOne(
    {
      _id: shopId,
      $or: [
        { billsGenerated: { $lt: env.billing.freeBills } },
        // Shops created before billing existed have no counter yet; $lt never matches a missing field.
        { billsGenerated: { $exists: false } },
        { subscriptionUntil: { $gt: new Date() } },
      ],
    },
    { $inc: { billsGenerated: 1 } }
  );
  if (result.matchedCount !== 1) {
    throw new ApiError(
      402,
      `Your ${env.billing.freeBills} free bills are used. Subscribe for Rs ${env.billing.pricePerMonth}/month to keep billing.`,
      { code: 'PAYMENT_REQUIRED' }
    );
  }
};

// A sale that failed (for example, not enough stock) must not use up a free bill.
export const releaseBillQuota = async (shopId) => {
  await User.updateOne({ _id: shopId, billsGenerated: { $gt: 0 } }, { $inc: { billsGenerated: -1 } }).catch(() => {});
};
