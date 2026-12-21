
export function getInvoiceShareText(invoice, shopName = 'ShopLedger Store') {
  const lines = [
    shopName,
    '------------------------------',
    `Invoice: ${invoice.invoiceNumber || ''}`,
    `Date: ${new Date(invoice.invoiceDate || invoice.createdAt).toLocaleString()}`,
    '------------------------------',
    'ITEMS',
    ...(invoice.items || []).map((item) =>
      `${item.name} | ${item.quantity} x ₹${Number(item.price).toFixed(2)}`
    ),
    '------------------------------',
    `Subtotal: ₹${Number(invoice.subtotal || 0).toFixed(2)}`,
    `Tax: ₹${Number(invoice.taxAmount || 0).toFixed(2)}`,
    `Total: ₹${Number(invoice.grandTotal || 0).toFixed(2)}`,
    `Paid: ₹${Number(invoice.paidAmount || 0).toFixed(2)}`,
    `Due: ₹${Number(invoice.pendingAmount || 0).toFixed(2)}`,
    '------------------------------',
    'Thank you for shopping with us!',
  ];

  return lines.join('\n');
}

export async function shareInvoice(invoice, shopName) {
  const text = getInvoiceShareText(invoice, shopName);

  const file = new File(
    [text],
    `${invoice.invoiceNumber || 'invoice'}.txt`,
    { type: 'text/plain' }
  );

  if (navigator.share) {
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber || ''}`,
          text,
          files: [file],
        });
      } else {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber || ''}`,
          text,
        });
      }

      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
      throw error;
    }
  }

  await navigator.clipboard.writeText(text);
  alert('Invoice details copied. You can paste them into WhatsApp.');
}

export function getWhatsAppShareUrl(invoice, shopName) {
  const text = getInvoiceShareText(invoice, shopName);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
