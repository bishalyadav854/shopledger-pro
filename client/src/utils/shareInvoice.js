
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const formatMoney = (value, currency = 'NPR') => {
  const amount = Number(value || 0);

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `Rs. ${amount.toFixed(2)}`;
  }
};

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);

const safeFileName = (value) =>
  String(value || 'invoice')
    .replace(/[^a-z0-9_-]/gi, '_')
    .slice(0, 80);

const getInvoiceDate = (invoice) => {
  const date = invoice.invoiceDate || invoice.createdAt || new Date();

  return new Date(date).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

export function getInvoiceShareText(invoice, settings = {}) {
  const shopName =
    settings.shopName || 'ShopLedger Store';

  const currency = settings.currency || 'NPR';

  const lines = [
    shopName,
    settings.address || '',
    settings.phone ? `Phone: ${settings.phone}` : '',
    settings.panNumber ? `PAN: ${settings.panNumber}` : '',
    settings.gstNumber
      ? `VAT/GST: ${settings.gstNumber}`
      : '',
    '--------------------------------',
    `Invoice: ${invoice.invoiceNumber || ''}`,
    `Date: ${getInvoiceDate(invoice)}`,
    '--------------------------------',
    'ITEMS',
    ...(invoice.items || []).map((item) => {
      const amount =
        Number(item.price || 0) * Number(item.quantity || 0);

      return `${item.name} | ${item.quantity} x ${formatMoney(item.price, currency)} = ${formatMoney(amount, currency)}`;
    }),
    '--------------------------------',
    `Subtotal: ${formatMoney(invoice.subtotal, currency)}`,
    `Tax: ${formatMoney(invoice.taxAmount, currency)}`,
    `Total: ${formatMoney(invoice.grandTotal, currency)}`,
    `Paid: ${formatMoney(invoice.paidAmount, currency)}`,
    `Due: ${formatMoney(invoice.pendingAmount, currency)}`,
    '--------------------------------',
    'Thank you for shopping with us!',
  ];

  return lines.filter(Boolean).join('\n');
}

function createInvoiceElement(invoice, settings = {}) {
  const element = document.createElement('div');

  const currency = settings.currency || 'NPR';

  const items = invoice.items || [];

  const itemRows = items.map((item, index) => {
    const quantity = Number(item.quantity || 0);
    const price = Number(item.price || 0);
    const discount = Number(item.discount || 0);

    const gross = quantity * price;
    const amount = gross - discount;

    return `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(item.name)}</td>
        <td class="number">${quantity}</td>
        <td class="number">${formatMoney(price, currency)}</td>
        <td class="number">${formatMoney(discount, currency)}</td>
        <td class="number">${formatMoney(amount, currency)}</td>
      </tr>
    `;
  }).join('');

  const shopName =
    settings.shopName || 'ShopLedger Store';

  const location = [
    settings.wardNumber ? `Ward ${settings.wardNumber}` : '',
    settings.municipality,
    settings.district,
    settings.province,
  ].filter(Boolean).join(', ');

  const businessDetails = [
    settings.businessType
      ? `Business type: ${escapeHtml(settings.businessType)}`
      : '',
    settings.businessRegistrationNumber
      ? `Business Registration No.: ${escapeHtml(settings.businessRegistrationNumber)}`
      : '',
    settings.panNumber
      ? `PAN No.: ${escapeHtml(settings.panNumber)}`
      : '',
    settings.vatRegistered && settings.gstNumber
      ? `VAT Registration No.: ${escapeHtml(settings.gstNumber)}`
      : '',
  ].filter(Boolean);

  const customer =
    invoice.customerDetails ||
    invoice.customer ||
    {};

  const taxPercent = Number(invoice.taxPercent || 0);

  const subtotal = Number(invoice.subtotal || 0);
  const taxAmount = Number(invoice.taxAmount || 0);
  const grandTotal = Number(invoice.grandTotal || 0);
  const paid = Number(invoice.paidAmount || 0);
  const due = Number(invoice.pendingAmount || 0);

  element.style.cssText = `
    position: fixed;
    left: -10000px;
    top: 0;
    width: 794px;
    background: #ffffff;
    color: #172033;
    z-index: -1;
    font-family: Arial, Helvetica, sans-serif;
    box-sizing: border-box;
  `;

  element.innerHTML = `
    <div style="padding:42px;background:#fff;">

      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;border-bottom:2px solid #26354b;padding-bottom:22px;">

        <div style="flex:1;">

          <h1 style="font-size:28px;margin:0 0 10px;color:#111827;">
            ${escapeHtml(shopName)}
          </h1>

          <p style="font-size:13px;color:#475569;line-height:1.7;margin:0;">
            ${escapeHtml(settings.address || '')}
          </p>

          ${location ? `
            <p style="font-size:13px;color:#475569;margin:5px 0;">
              ${escapeHtml(location)}
            </p>
          ` : ''}

          ${settings.phone ? `
            <p style="font-size:13px;color:#475569;margin:5px 0;">
              Phone: ${escapeHtml(settings.phone)}
            </p>
          ` : ''}

          ${businessDetails.map((detail) => `
            <p style="font-size:12px;color:#475569;margin:5px 0;">
              ${detail}
            </p>
          `).join('')}

        </div>

        ${settings.logoUrl ? `
          <img
            src="${escapeHtml(settings.logoUrl)}"
            crossorigin="anonymous"
            style="max-width:110px;max-height:85px;object-fit:contain;"
          />
        ` : ''}
      </div>

      <div style="display:flex;justify-content:space-between;gap:20px;margin:25px 0;">

        <div>
          <h2 style="font-size:22px;margin:0;color:#1e293b;">
            TAX INVOICE
          </h2>

          <p style="font-size:13px;color:#64748b;margin-top:8px;">
            Invoice Number:
            <strong>${escapeHtml(invoice.invoiceNumber || '')}</strong>
          </p>

          <p style="font-size:13px;color:#64748b;">
            Date: ${escapeHtml(getInvoiceDate(invoice))}
          </p>
        </div>

        <div style="text-align:right;font-size:13px;color:#475569;">
          <p>
            <strong>Payment status</strong>
          </p>
          <p>
            ${due <= 0 ? 'PAID' : paid > 0 ? 'PARTIALLY PAID' : 'UNPAID'}
          </p>
        </div>

      </div>

      <div style="background:#f1f5f9;padding:15px;margin-bottom:22px;border-radius:6px;">
        <strong style="font-size:13px;">Customer details</strong>

        <p style="font-size:13px;margin:8px 0 0;">
          Name: ${escapeHtml(customer.name || 'Walk-in Customer')}
        </p>

        <p style="font-size:13px;margin:5px 0 0;">
          Mobile: ${escapeHtml(customer.mobile || 'N/A')}
        </p>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:12px;">

        <thead>
          <tr style="background:#1e293b;color:#fff;">
            <th style="padding:12px 7px;text-align:left;">S.N.</th>
            <th style="padding:12px 7px;text-align:left;">Item description</th>
            <th style="padding:12px 7px;text-align:right;">Qty</th>
            <th style="padding:12px 7px;text-align:right;">Rate</th>
            <th style="padding:12px 7px;text-align:right;">Discount</th>
            <th style="padding:12px 7px;text-align:right;">Amount</th>
          </tr>
        </thead>

        <tbody>
          ${itemRows}
        </tbody>

      </table>

      <style>
        .number { text-align:right; }
      </style>

      <div style="width:330px;max-width:100%;margin:25px 0 0 auto;">

        <div class="summary">
          <div><span>Subtotal</span><strong>${formatMoney(subtotal, currency)}</strong></div>
          <div><span>Tax (${taxPercent}%)</span><strong>${formatMoney(taxAmount, currency)}</strong></div>
          <div class="grand"><span>Grand Total</span><strong>${formatMoney(grandTotal, currency)}</strong></div>
          <div><span>Amount Paid</span><strong>${formatMoney(paid, currency)}</strong></div>
          <div><span>Balance Due</span><strong>${formatMoney(due, currency)}</strong></div>
        </div>

      </div>

      <style>
        .summary > div {
          display:flex;
          justify-content:space-between;
          gap:15px;
          padding:9px 0;
          border-bottom:1px solid #e2e8f0;
          font-size:13px;
        }

        .summary .grand {
          border-top:2px solid #334155;
          border-bottom:2px solid #334155;
          font-size:16px;
          font-weight:bold;
          color:#111827;
        }
      </style>

      <div style="margin-top:45px;padding-top:20px;border-top:1px dashed #94a3b8;text-align:center;">

        <p style="font-size:15px;font-weight:bold;margin:0 0 8px;">
          Thank you for your business!
        </p>

        <p style="font-size:11px;color:#64748b;margin:0;">
          ${escapeHtml(settings.shopName || 'ShopLedger Store')}
        </p>

        <p style="font-size:10px;color:#94a3b8;margin-top:15px;">
          Computer generated invoice.
        </p>

      </div>

    </div>
  `;

  document.body.appendChild(element);

  return element;
}

async function generateInvoiceCanvas(invoice, settings) {
  const element = createInvoiceElement(invoice, settings);

  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const images = [...element.querySelectorAll('img')];

    await Promise.all(
      images.map((img) => {
        if (img.complete) return Promise.resolve();

        return new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      })
    );

    return await html2canvas(element, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      windowWidth: 900,
    });
  } finally {
    element.remove();
  }
}

async function createInvoicePdf(invoice, settings) {
  const canvas = await generateInvoiceCanvas(invoice, settings);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const image = canvas.toDataURL('image/jpeg', 0.95);

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 8;

  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;

  const imageHeight =
    (canvas.height * usableWidth) / canvas.width;

  let remainingHeight = imageHeight;
  let position = margin;

  pdf.addImage(
    image,
    'JPEG',
    margin,
    position,
    usableWidth,
    imageHeight
  );

  remainingHeight -= usableHeight;

  while (remainingHeight > 0) {
    position = margin - (imageHeight - remainingHeight);

    pdf.addPage();

    pdf.addImage(
      image,
      'JPEG',
      margin,
      position,
      usableWidth,
      imageHeight
    );

    remainingHeight -= usableHeight;
  }

  return pdf;
}

function createFileName(invoice, extension) {
  const number = safeFileName(invoice.invoiceNumber);

  return `${number}.${extension}`;
}

export async function downloadInvoicePdf(invoice, settings = {}) {
  const pdf = await createInvoicePdf(invoice, settings);

  pdf.save(createFileName(invoice, 'pdf'));
}

export async function downloadInvoicePng(invoice, settings = {}) {
  const canvas = await generateInvoiceCanvas(invoice, settings);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Could not create PNG image.'));
    }, 'image/png');
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = createFileName(invoice, 'png');

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareInvoice(
  invoice,
  settings = {},
  format = 'pdf'
) {
  let file;

  if (format === 'pdf') {
    const pdf = await createInvoicePdf(invoice, settings);

    file = new File(
      [pdf.output('blob')],
      createFileName(invoice, 'pdf'),
      { type: 'application/pdf' }
    );
  } else {
    const canvas = await generateInvoiceCanvas(invoice, settings);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('Could not generate invoice image.'));
      }, 'image/png');
    });

    file = new File(
      [blob],
      createFileName(invoice, 'png'),
      { type: 'image/png' }
    );
  }

  const text = getInvoiceShareText(invoice, settings);

  if (
    navigator.share &&
    navigator.canShare &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `Invoice ${invoice.invoiceNumber || ''}`,
        text: `Invoice from ${settings.shopName || 'ShopLedger Store'}`,
        files: [file],
      });

      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') {
        return 'cancelled';
      }

      console.error('Native sharing failed:', error);
    }
  }

  // Fallback for unsupported browsers.
  if (format === 'pdf') {
    const pdf = await createInvoicePdf(invoice, settings);
    pdf.save(createFileName(invoice, 'pdf'));
  } else {
    await downloadInvoicePng(invoice, settings);
  }

  return 'downloaded';
}

export function getWhatsAppShareUrl(invoice, settings = {}) {
  const text = getInvoiceShareText(invoice, settings);

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
