import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCheckCircle, FiClock, FiCreditCard, FiShield, FiXCircle } from 'react-icons/fi';
import useBilling from '../hooks/useBilling';
import { billingService, refreshBilling } from '../services/billingService';
import { formatDate, formatDateTime } from '../utils/format';

const providerLabels = {
  esewa: 'eSewa', khalti: 'Khalti', bank: 'Bank transfer', fonepay: 'Fonepay QR', imepay: 'IME Pay', other: 'Other',
};

const historyChip = {
  completed: ['Paid', 'bg-green-500/10 text-green-400 border-green-500/20', FiCheckCircle],
  pending_review: ['Checking', 'bg-orange-500/10 text-orange-400 border-orange-500/20', FiClock],
  rejected: ['Rejected', 'bg-red-500/10 text-red-400 border-red-500/20', FiXCircle],
  failed: ['Failed', 'bg-red-500/10 text-red-400 border-red-500/20', FiXCircle],
};

const rs = (n) => `Rs ${Number(n).toLocaleString('en-IN')}`;

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="min-w-0 break-all text-right font-medium text-white">{value}</span>
    </div>
  );
}

export default function BillingPage() {
  const { status, refresh } = useBilling();
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState('');
  const [history, setHistory] = useState([]);
  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState({ provider: 'bank', reference: '', note: '' });
  const formRef = useRef(null);
  const [esewaForm, setEsewaForm] = useState(null);

  const loadHistory = async () => {
    try {
      const res = await billingService.history();
      setHistory(res.data.data || []);
    } catch {
      /* history is optional */
    }
  };

  useEffect(() => { loadHistory(); }, []);

  // eSewa needs a real form POST to its page; submit it as soon as it is rendered.
  useEffect(() => {
    if (esewaForm) formRef.current?.submit();
  }, [esewaForm]);

  const fail = (error, fallback) => {
    toast.error(error.response?.data?.message || fallback);
    setBusy('');
  };

  const payEsewa = async () => {
    setBusy('esewa');
    try {
      const res = await billingService.esewaStart(months);
      setEsewaForm(res.data.data);
    } catch (error) { fail(error, 'Could not start eSewa payment'); }
  };

  const payKhalti = async () => {
    setBusy('khalti');
    try {
      const res = await billingService.khaltiStart(months);
      window.location.assign(res.data.data.paymentUrl);
    } catch (error) { fail(error, 'Could not start Khalti payment'); }
  };

  const submitManual = async (event) => {
    event.preventDefault();
    setBusy('manual');
    try {
      await billingService.manual({ months, ...manual });
      toast.success('Received. We will activate your plan after checking the payment.');
      setManual({ provider: manual.provider, reference: '', note: '' });
      setShowManual(false);
      loadHistory();
    } catch (error) { toast.error(error.response?.data?.message || 'Could not submit payment'); }
    setBusy('');
  };

  if (!status) {
    return <p className="p-6 text-slate-400">Loading plan...</p>;
  }

  const { gateways } = status;
  const amount = status.plans.find((p) => p.months === months)?.amount || status.pricePerMonth;
  const usedPct = Math.min(100, (status.billsGenerated / status.freeLimit) * 100);
  const daysLeft = status.subscriptionUntil
    ? Math.max(0, Math.ceil((new Date(status.subscriptionUntil) - new Date()) / 86400000))
    : 0;
  const noGateway = !gateways.esewa && !gateways.khalti && !gateways.manual;

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-bold text-white sm:text-3xl">
          <FiCreditCard /> Plan &amp; Billing
        </h1>
        <p className="mt-1 text-slate-400">
          {status.freeLimit} free bills, then {rs(status.pricePerMonth)} per month.
        </p>
      </div>

      {/* Current plan */}
      <section className="glass rounded-2xl p-5 sm:p-6">
        {status.subscriptionActive ? (
          <div className="flex items-start gap-3">
            <FiShield className="mt-1 h-6 w-6 shrink-0 text-green-400" />
            <div>
              <p className="text-lg font-semibold text-white">Pro plan active</p>
              <p className="text-sm text-slate-400">
                Unlimited bills until {formatDate(status.subscriptionUntil)} ({daysLeft} days left).
              </p>
              <p className="mt-1 text-xs text-slate-500">Paying again adds time on top of your current plan.</p>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-semibold text-white">Free bills used</span>
              <span className="text-slate-400">{status.billsGenerated} of {status.freeLimit}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${status.canCreateBill ? 'bg-white' : 'bg-red-500'}`}
                style={{ width: `${usedPct}%` }}
              />
            </div>
            <p className={`mt-3 text-sm ${status.canCreateBill ? 'text-slate-400' : 'text-red-400'}`}>
              {status.canCreateBill
                ? `${status.freeRemaining} free bill${status.freeRemaining === 1 ? '' : 's'} left.`
                : 'Your free bills are finished. Choose a plan below to keep billing.'}
            </p>
          </div>
        )}
      </section>

      {/* Plan length */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Choose how long</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {status.plans.map((plan) => (
            <button
              key={plan.months}
              type="button"
              onClick={() => setMonths(plan.months)}
              aria-pressed={months === plan.months}
              className={`rounded-2xl border p-4 text-left transition ${
                months === plan.months ? 'border-white bg-white/10' : 'border-slate-700/60 bg-transparent'
              }`}
            >
              <p className="text-sm text-slate-400">{plan.months} month{plan.months > 1 ? 's' : ''}</p>
              <p className="text-xl font-bold text-white">{rs(plan.amount)}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Pay */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Pay {rs(amount)} with</h2>

        {noGateway && (
          <p className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 text-sm text-orange-300">
            Online payment is not switched on yet. Please contact support.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          {gateways.esewa && (
            <button type="button" disabled={Boolean(busy)} onClick={payEsewa}
              className="btn-secondary !justify-center !py-4 !text-base">
              {busy === 'esewa' ? 'Opening eSewa...' : 'eSewa'}
            </button>
          )}
          {gateways.khalti && (
            <button type="button" disabled={Boolean(busy)} onClick={payKhalti}
              className="btn-secondary !justify-center !py-4 !text-base">
              {busy === 'khalti' ? 'Opening Khalti...' : 'Khalti'}
            </button>
          )}
          {gateways.manual && (
            <button type="button" disabled={Boolean(busy)} onClick={() => setShowManual((v) => !v)}
              className="btn-secondary !justify-center !py-4 !text-base">
              Bank / QR / other wallet
            </button>
          )}
        </div>

        {esewaForm && (
          <form ref={formRef} method="POST" action={esewaForm.url} className="hidden">
            {Object.entries(esewaForm.fields).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
          </form>
        )}

        {showManual && gateways.manual && (
          <div className="glass space-y-4 rounded-2xl p-5">
            <p className="text-sm text-slate-300">
              Send exactly <strong className="text-white">{rs(amount)}</strong> using any app, then enter the
              transaction ID below. Your plan starts after we check it.
            </p>

            <div className="space-y-2 rounded-xl bg-black/40 p-4">
              <Detail label="Bank" value={gateways.manual.bankName} />
              <Detail label="Account name" value={gateways.manual.accountName} />
              <Detail label="Account number" value={gateways.manual.accountNumber} />
              <Detail label="Branch" value={gateways.manual.branch} />
              <Detail label="Wallet number" value={gateways.manual.walletNumber} />
              <Detail label="Support" value={gateways.manual.supportPhone} />
            </div>

            {gateways.manual.qrUrl && (
              <img src={gateways.manual.qrUrl} alt="Payment QR code"
                className="mx-auto h-48 w-48 rounded-xl bg-white object-contain p-2" />
            )}

            <form onSubmit={submitManual} className="space-y-3">
              <select value={manual.provider} onChange={(e) => setManual({ ...manual, provider: e.target.value })}
                className="input-modern" aria-label="How did you pay?">
                <option value="bank">Bank transfer / Connect IPS</option>
                <option value="fonepay">Fonepay QR</option>
                <option value="imepay">IME Pay</option>
                <option value="other">Other wallet</option>
              </select>
              <input value={manual.reference} onChange={(e) => setManual({ ...manual, reference: e.target.value })}
                className="input-modern" placeholder="Transaction ID / reference number" required minLength={4} maxLength={80} />
              <input value={manual.note} onChange={(e) => setManual({ ...manual, note: e.target.value })}
                className="input-modern" placeholder="Note (optional)" maxLength={300} />
              <button type="submit" disabled={busy === 'manual'} className="btn-primary w-full !justify-center">
                {busy === 'manual' ? 'Sending...' : 'I have paid'}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* History */}
      {history.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-white">Payment history</h2>
          <ul className="divide-y divide-slate-800 rounded-2xl border border-slate-800">
            {history.map((h) => {
              const [label, style, Icon] = historyChip[h.status] || historyChip.failed;
              return (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-white">
                      {providerLabels[h.provider] || h.provider} · {h.months} month{h.months > 1 ? 's' : ''} · {rs(h.amount)}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(h.createdAt)}</p>
                    {h.reviewNote && h.status === 'rejected' && (
                      <p className="mt-1 text-xs text-red-400">{h.reviewNote}</p>
                    )}
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${style}`}>
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {status.isPlatformAdmin && (
        <Link to="/admin/payments" className="btn-secondary !justify-center">
          Review bank-transfer payments
        </Link>
      )}

      <button type="button" onClick={() => { refresh(); refreshBilling(); }} className="sr-only">Refresh</button>
    </div>
  );
}
