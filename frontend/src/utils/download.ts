type Cell = string | number | boolean;
function csvCell(value: Cell) {
  let text = String(value);
  if (typeof value === 'string' && /^[\s]*[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(headers: string[], rows: Cell[][]) {
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(name: string, headers: string[], rows: Cell[][]) {
  downloadFile(name, '\uFEFF' + toCsv(headers, rows), 'text/csv;charset=utf-8');
}

export function downloadJson(name: string, data: unknown) {
  downloadFile(name, JSON.stringify(data, null, 2), 'application/json');
}
