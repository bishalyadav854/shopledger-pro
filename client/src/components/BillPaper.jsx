import { formatCurrency, formatDateTime, formatNumber, amountInWords } from '../utils/format';

const STATUS = {
  paid: { label: 'PAID', cls: 'bill-stamp--paid' },
  partial: { label: 'PART PAID', cls: 'bill-stamp--partial' },
  pending: { label: 'DUE', cls: 'bill-stamp--due' },
};

// The single bill design used on screen, when printing, and in the shared PDF / image.
export default function BillPaper({ invoice, settings = {} }) {
  const shop = settings || {};
  const currency = shop.currency || 'NPR';
  const money = (value) => formatCurrency(value, currency);
  const customer = invoice.customer || invoice.customerDetails || {};
  const items = invoice.items || [];
  const hasDiscount = items.some((item) => Number(item.discount) > 0);
  const taxable = Number(invoice.subtotal || 0) - Number(invoice.discountTotal || 0);
  const stamp = STATUS[invoice.status] || STATUS.pending;
  const isTaxInvoice = Boolean(shop.vatRegistered && shop.gstNumber);

  const location = [
    shop.municipality,
    shop.wardNumber ? `Ward ${shop.wardNumber}` : '',
    shop.district,
    shop.province,
  ].filter(Boolean).join(', ');

  return (
    <article
      className={`bill-paper ${shop.printerType === 'thermal80mm' ? 'bill-paper--thermal' : ''}`}
    >
      <div className="bill-band" />

      <div className="bill-inner">
        <div className="bill-docbar">
          <span className="bill-doctype">{isTaxInvoice ? 'TAX INVOICE' : 'INVOICE'}</span>
          <span className="bill-no">{invoice.invoiceNumber}</span>
        </div>
        <p className="bill-small bill-date">{formatDateTime(invoice.invoiceDate || invoice.createdAt)}</p>

        <header className="bill-head">
          <div className="bill-brand">
            {shop.logoUrl && <img src={shop.logoUrl} alt="" className="bill-logo" crossOrigin="anonymous" />}
            <div className="min-w-0">
              <h2 className="bill-shopname">{shop.shopName || 'Your Shop'}</h2>
              {shop.address && <p className="bill-small">{shop.address}</p>}
              {location && <p className="bill-small">{location}</p>}
              {shop.phone && <p className="bill-small">Tel: {shop.phone}</p>}
              <p className="bill-small bill-ids">
                {shop.panNumber && <span>PAN: {shop.panNumber}</span>}
                {isTaxInvoice && <span>VAT No: {shop.gstNumber}</span>}
                {shop.businessRegistrationNumber && <span>Reg: {shop.businessRegistrationNumber}</span>}
              </p>
            </div>
          </div>

        </header>

        <section className="bill-meta">
          <div>
            <p className="bill-label">Billed to</p>
            <p className="bill-strong">{customer.name || 'Walk-in Customer'}</p>
            {customer.mobile && <p className="bill-small">{customer.mobile}</p>}
            {customer.address && <p className="bill-small">{customer.address}</p>}
          </div>
          <div className="bill-meta-right">
            <p className="bill-label">Payment</p>
            <span className={`bill-stamp ${stamp.cls}`}>{stamp.label}</span>
          </div>
        </section>

        <table className="bill-table">
          <thead>
            <tr>
              <th className="bill-idx">#</th>
              <th>Item</th>
              <th className="bill-num">Qty</th>
              <th className="bill-num">Rate</th>
              {hasDiscount && <th className="bill-num">Disc.</th>}
              <th className="bill-num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              const amount = Number(item.price) * Number(item.quantity) - Number(item.discount || 0);
              return (
                <tr key={index}>
                  <td className="bill-idx">{index + 1}</td>
                  <td className="bill-itemname">{item.name}</td>
                  <td className="bill-num">{Number(item.quantity)}</td>
                  <td className="bill-num">{formatNumber(item.price)}</td>
                  {hasDiscount && <td className="bill-num">{Number(item.discount) > 0 ? formatNumber(item.discount) : '–'}</td>}
                  <td className="bill-num bill-strong">{formatNumber(amount)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="bill-small bill-currency-note">Amounts in {currency}</p>

        <section className="bill-summary">
          <div className="bill-words">
            <p className="bill-label">Amount in words</p>
            <p className="bill-wordstext">{amountInWords(invoice.grandTotal, currency)}</p>
            {invoice.notes && (
              <>
                <p className="bill-label bill-gap">Notes</p>
                <p className="bill-small">{invoice.notes}</p>
              </>
            )}
          </div>

          <div className="bill-totals">
            <div className="bill-row"><span>Subtotal</span><span>{money(invoice.subtotal)}</span></div>
            {Number(invoice.discountTotal) > 0 && (
              <div className="bill-row"><span>Discount</span><span>− {money(invoice.discountTotal)}</span></div>
            )}
            {Number(invoice.taxAmount) > 0 && (
              <>
                <div className="bill-row"><span>Taxable amount</span><span>{money(taxable)}</span></div>
                <div className="bill-row"><span>{isTaxInvoice ? 'VAT' : 'Tax'} ({Number(invoice.taxPercent)}%)</span><span>{money(invoice.taxAmount)}</span></div>
              </>
            )}
            <div className="bill-row bill-grand"><span>Total</span><span>{money(invoice.grandTotal)}</span></div>
            <div className="bill-row"><span>Paid</span><span>{money(invoice.paidAmount)}</span></div>
            {Number(invoice.pendingAmount) > 0 && (
              <div className="bill-row bill-balance"><span>Balance due</span><span>{money(invoice.pendingAmount)}</span></div>
            )}
          </div>
        </section>

        <footer className="bill-foot">
          <div className="bill-sign">
            <div><span className="bill-line" />Customer</div>
            <div><span className="bill-line" />Authorised signature</div>
          </div>
          <p className="bill-thanks">Thank you for shopping with us!</p>
          <p className="bill-small bill-center">
            This is a computer-generated invoice. Goods once sold are not returnable without this bill.
          </p>
        </footer>
      </div>
    </article>
  );
}
