import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FiPrinter, FiX, FiDollarSign } from 'react-icons/fi';
import { formatCurrency, formatDateTime } from '../utils/format';

/**
 * Full-screen bill.
 * View only: the customer can photograph the screen.
 * Print: opens the device print dialog with the bill alone.
 */
export default function BillViewer({
  invoice,
  settings,
  onClose,
  onRecordPayment,
  autoPrint = false,
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!autoPrint) return undefined;
    const timer = setTimeout(() => window.print(), 300);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  if (!invoice) return null;

  const shop = settings || {};
  const currency = shop.currency || 'NPR';
  const money = (value) => formatCurrency(value, currency);
  const customer = invoice.customer || invoice.customerDetails || {};
  const address = [
    shop.municipality,
    shop.wardNumber ? `Ward ${shop.wardNumber}` : '',
    shop.district,
    shop.province,
  ]
    .filter(Boolean)
    .join(', ');

  return createPortal(
    <div className="bill-overlay" role="dialog" aria-modal="true" aria-label="Bill">
      <div
        className={`bill-paper ${
          shop.printerType === 'thermal80mm' ? 'bill-paper--thermal' : ''
        }`}
      >
        <header className="bill-center">
          <h2>{shop.shopName || 'Shop'}</h2>
          {shop.address && <p>{shop.address}</p>}
          {address && <p>{address}</p>}
          {shop.phone && <p>Tel: {shop.phone}</p>}
          {shop.panNumber && <p>PAN: {shop.panNumber}</p>}
          {shop.vatRegistered && shop.gstNumber && <p>VAT No.: {shop.gstNumber}</p>}
          {shop.businessRegistrationNumber && (
            <p>Reg. No.: {shop.businessRegistrationNumber}</p>
          )}
        </header>

        <div className="bill-section">
          <p><strong>Invoice: {invoice.invoiceNumber}</strong></p>
          <p>{formatDateTime(invoice.invoiceDate || invoice.createdAt)}</p>
          <p>Customer: {customer.name || 'Walk-in Customer'}</p>
          {customer.mobile && <p>Mobile: {customer.mobile}</p>}
        </div>

        <ul className="bill-section">
          {(invoice.items || []).map((item, index) => (
            <li key={index} className="bill-item">
              <strong>{item.name}</strong>
              <div className="bill-row">
                <span>
                  {item.quantity} × {money(item.price)}
                  {Number(item.discount) > 0 && ` − ${money(item.discount)}`}
                </span>
                <span>
                  {money(item.price * item.quantity - Number(item.discount || 0))}
                </span>
              </div>
            </li>
          ))}
        </ul>

        <div className="bill-section">
          <div className="bill-row"><span>Subtotal</span><span>{money(invoice.subtotal)}</span></div>
          {Number(invoice.discountTotal) > 0 && (
            <div className="bill-row"><span>Discount</span><span>−{money(invoice.discountTotal)}</span></div>
          )}
          <div className="bill-row"><span>Tax ({invoice.taxPercent || 0}%)</span><span>{money(invoice.taxAmount)}</span></div>
          <div className="bill-row bill-total"><span>Total</span><span>{money(invoice.grandTotal)}</span></div>
          <div className="bill-row"><span>Paid</span><span>{money(invoice.paidAmount)}</span></div>
          <div className="bill-row"><span>Due</span><span>{money(invoice.pendingAmount)}</span></div>
        </div>

        {invoice.notes && <p className="bill-section">Notes: {invoice.notes}</p>}
        <p className="bill-center">Thank you for shopping with us!</p>
      </div>

      <div className="bill-actions">
        <button type="button" onClick={onClose} className="btn-secondary">
          <FiX /> Close
        </button>
        {onRecordPayment && Number(invoice.pendingAmount) > 0 && (
          <button type="button" onClick={onRecordPayment} className="btn-secondary">
            <FiDollarSign /> Record payment
          </button>
        )}
        <button type="button" onClick={() => window.print()} className="btn-primary">
          <FiPrinter /> Print
        </button>
      </div>
    </div>,
    document.body
  );
}
