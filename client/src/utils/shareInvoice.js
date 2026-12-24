
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import BillPaper from '../components/BillPaper';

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

// Renders the same bill used on screen into a hidden A4-width box for html2canvas.
function mountBill(invoice, settings) {
  const element = document.createElement('div');
  element.className = 'bill-export';
  element.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;';
  document.body.appendChild(element);

  const root = createRoot(element);
  flushSync(() => root.render(createElement(BillPaper, { invoice, settings })));

  return {
    element,
    cleanup: () => {
      root.unmount();
      element.remove();
    },
  };
}

async function generateInvoiceCanvas(invoice, settings) {
  const { element, cleanup } = mountBill(invoice, settings);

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
    cleanup();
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
