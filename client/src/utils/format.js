export const formatCurrency = (value, currency = 'NPR') => {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatDate = (date) => {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (date) => {
  if (!date) return '—';
  return new Date(date).toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const statusStyles = {
  paid: 'bg-green-500/10 text-green-400 border-green-500/20',
  partial: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  pending: 'bg-red-500/10 text-red-400 border-red-500/20',
};

export const statusLabels = {
  paid: 'Paid',
  partial: 'Partial',
  pending: 'Pending',
};

export const methodLabels = {
  cash: 'Cash',
  card: 'Card',
  upi: 'UPI',
  esewa: 'eSewa',
  khalti: 'Khalti',
  fonepay: 'Fonepay',
  bank_transfer: 'Bank Transfer',
  other: 'Other',
};

// Plain number for table cells, e.g. 1,70,000.00 (Nepali / Indian digit grouping).
export const formatNumber = (value) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Number(value) || 0
  );

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const underThousand = (n) => {
  const parts = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(' ');
};

// 170000 -> "One Lakh Seventy Thousand" (crore / lakh grouping used in Nepal and India).
const wholeNumberToWords = (n) => {
  if (n === 0) return 'Zero';
  const groups = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']];
  const parts = [];
  for (const [size, label] of groups) {
    if (n >= size) {
      parts.push(`${wholeNumberToWords(Math.floor(n / size))} ${label}`);
      n %= size;
    }
  }
  if (n > 0) parts.push(underThousand(n));
  return parts.join(' ');
};

const CURRENCY_WORDS = {
  NPR: ['Rupees', 'Paisa'],
  INR: ['Rupees', 'Paisa'],
  USD: ['Dollars', 'Cents'],
  EUR: ['Euro', 'Cents'],
  GBP: ['Pounds', 'Pence'],
};

export const amountInWords = (value, currency = 'NPR') => {
  const total = Math.round((Number(value) || 0) * 100);
  const whole = Math.floor(total / 100);
  const minor = total % 100;
  const [major, minorName] = CURRENCY_WORDS[currency] || [currency, 'Cents'];
  let words = `${major} ${wholeNumberToWords(whole)}`;
  if (minor) words += ` and ${wholeNumberToWords(minor)} ${minorName}`;
  return `${words} Only`;
};
