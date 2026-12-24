import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { FiCheckCircle, FiClock, FiXCircle } from 'react-icons/fi';
import { billingService, refreshBilling } from '../services/billingService';
import { formatDate } from '../utils/format';

// Where eSewa and Khalti send the customer back to. The server re-checks every payment itself.
export default function BillingReturnPage() {
  const { provider, outcome } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const [state, setState] = useState({ phase: 'checking' });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const run = async () => {
      try {
        if (provider === 'esewa' && outcome === 'success') {
          const res = await billingService.esewaVerify(params.get('data'));
          return res.data.data;
        }
        if (provider === 'khalti') {
          const res = await billingService.khaltiVerify(params.get('pidx'));
          return res.data.data;
        }
      } catch (error) {
        return { status: 'error', message: error.response?.data?.message || 'We could not confirm this payment.' };
      }
      return { status: 'cancelled' };
    };

    run().then((result) => {
      setState({ phase: 'done', result });
      refreshBilling();
    });
  }, [provider, outcome, params, location.key]);

  const result = state.result;
  let icon = <FiClock className="h-12 w-12 text-orange-400" />;
  let title = 'Checking your payment...';
  let text = 'Please wait. Do not close this page.';

  if (state.phase === 'done') {
    if (result.status === 'completed') {
      icon = <FiCheckCircle className="h-12 w-12 text-green-400" />;
      title = 'Payment received';
      text = result.subscriptionUntil
        ? `Your plan is active until ${formatDate(result.subscriptionUntil)}.`
        : 'Your plan is active.';
    } else if (['pending', 'initiated', 'ambiguous'].includes(result.status)) {
      title = 'Payment is still processing';
      text = 'It can take a few minutes. Check Plan & Billing shortly. If money left your account it will be added automatically after you open this page again.';
    } else {
      icon = <FiXCircle className="h-12 w-12 text-red-400" />;
      title = 'Payment was not completed';
      text = result.message || 'No money was taken, or the payment was cancelled. You can try again.';
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      {icon}
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      <p className="text-slate-400">{text}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link to="/pos" className="btn-primary">Start billing</Link>
        <Link to="/billing" className="btn-secondary">Plan &amp; Billing</Link>
      </div>
    </div>
  );
}
