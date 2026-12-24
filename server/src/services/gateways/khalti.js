import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

const cfg = () => env.billing.khalti;

const call = async (path, body) => {
  const response = await fetch(`${cfg().baseUrl}${path}`, {
    method: 'POST',
    headers: { Authorization: `key ${cfg().secretKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('Khalti error:', response.status, JSON.stringify(data));
    throw new ApiError(502, 'Khalti could not process the request. Please try again.');
  }
  return data;
};

// Khalti amounts are in paisa (Rs 1 = 100 paisa).
export const initiate = ({ amountNpr, orderId, orderName, returnUrl, websiteUrl, customer }) =>
  call('/epayment/initiate/', {
    return_url: returnUrl,
    website_url: websiteUrl,
    amount: Math.round(amountNpr * 100),
    purchase_order_id: orderId,
    purchase_order_name: orderName,
    customer_info: customer,
  });

export const lookup = (pidx) => call('/epayment/lookup/', { pidx });
