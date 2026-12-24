import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiCheck, FiX } from 'react-icons/fi';
import { billingService } from '../services/billingService';
import { formatDateTime } from '../utils/format';

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await billingService.adminPending();
      setRows(res.data.data || []);
    } catch (error) {
      if (error.response?.status === 403) setForbidden(true);
      else toast.error('Could not load payments');
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const approve = async (row) => {
    if (!window.confirm(`Activate ${row.months} month(s) for ${row.userEmail}? Check the ${row.providerRef} transaction in your bank or wallet first.`)) return;
    try {
      await billingService.adminApprove(row.id);
      toast.success('Plan activated');
      load();
    } catch (error) { toast.error(error.response?.data?.message || 'Could not approve'); }
  };

  const reject = async (row) => {
    const reason = window.prompt('Reason shown to the shopkeeper:', 'We could not find this payment');
    if (reason === null) return;
    try {
      await billingService.adminReject(row.id, reason);
      toast.success('Payment rejected');
      load();
    } catch (error) { toast.error(error.response?.data?.message || 'Could not reject'); }
  };

  if (forbidden) return <p className="p-6 text-slate-400">This page is for the ShopLedger administrators only.</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Payments to review</h1>
        <p className="mt-1 text-slate-400">Match each transaction ID with your bank or wallet statement, then approve.</p>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : rows.length === 0 ? (
        <p className="glass rounded-2xl p-6 text-center text-slate-400">Nothing waiting. All caught up.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="glass space-y-3 rounded-2xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-white">{row.shopName || row.userName}</p>
                  <p className="break-all text-sm text-slate-400">{row.userEmail}{row.phone ? ` · ${row.phone}` : ''}</p>
                </div>
                <p className="text-lg font-bold text-white">Rs {row.amount}</p>
              </div>
              <div className="grid gap-1 text-sm text-slate-400 sm:grid-cols-2">
                <p>Method: <span className="text-white">{row.provider}</span></p>
                <p>Plan: <span className="text-white">{row.months} month(s)</span></p>
                <p className="break-all">Transaction ID: <span className="font-mono text-white">{row.providerRef}</span></p>
                <p>Sent: {formatDateTime(row.createdAt)}</p>
                {row.payerNote && <p className="sm:col-span-2">Note: {row.payerNote}</p>}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => approve(row)} className="btn-primary flex-1 !justify-center"><FiCheck /> Approve</button>
                <button type="button" onClick={() => reject(row)} className="btn-secondary flex-1 !justify-center"><FiX /> Reject</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
