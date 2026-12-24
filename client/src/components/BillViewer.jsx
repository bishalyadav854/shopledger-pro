import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiPrinter, FiX, FiDollarSign, FiShare2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import BillPaper from './BillPaper';
import useEscapeKey from '../hooks/useEscapeKey';
import { shareInvoice, getWhatsAppShareUrl } from '../utils/shareInvoice';

/**
 * Full-screen bill.
 * View only: the customer can photograph the screen.
 * Print: opens the device print dialog with the bill alone.
 */
export default function BillViewer({ invoice, settings, onClose, onRecordPayment, autoPrint = false }) {
  const [sharing, setSharing] = useState(false);
  useEscapeKey(onClose, true);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!autoPrint) return undefined;
    const timer = setTimeout(() => window.print(), 400);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  if (!invoice) return null;

  const handleShare = async () => {
    setSharing(true);
    try {
      const result = await shareInvoice(invoice, settings || {}, 'pdf');
      if (result === 'downloaded') toast.success('PDF downloaded.');
    } catch (error) {
      toast.error(error.message || 'Could not create the PDF.');
    } finally {
      setSharing(false);
    }
  };

  return createPortal(
    <div className="bill-overlay" role="dialog" aria-modal="true" aria-label="Bill">
      <BillPaper invoice={invoice} settings={settings} />

      <div className="bill-actions">
        <button type="button" onClick={onClose} className="btn-secondary">
          <FiX /> Close
        </button>
        {onRecordPayment && Number(invoice.pendingAmount) > 0 && (
          <button type="button" onClick={onRecordPayment} className="btn-secondary">
            <FiDollarSign /> Record payment
          </button>
        )}
        <button type="button" onClick={handleShare} disabled={sharing} className="btn-secondary">
          <FiShare2 /> {sharing ? 'Preparing...' : 'Share PDF'}
        </button>
        <a
          href={getWhatsAppShareUrl(invoice, settings || {})}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary"
        >
          WhatsApp
        </a>
        <button type="button" onClick={() => window.print()} className="btn-primary">
          <FiPrinter /> Print
        </button>
      </div>
    </div>,
    document.body
  );
}
