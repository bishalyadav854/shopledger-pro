// Download rows (array of arrays) as a CSV file that opens correctly in Excel.
const cell = (value) => {
  let text = value == null ? '' : String(value);
  // Stop spreadsheet formulas from running if a name starts with = + - @
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export function downloadCsv(filename, rows) {
  const body = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${body}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
