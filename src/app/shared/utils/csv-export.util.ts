// Converts an array of objects into a CSV file and triggers its download in the browser.
// No external libraries required: CSV is plain comma-separated text.
export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (value: string | number): string => {
    const text = String(value ?? '');
    // If the value contains commas, quotes, or line breaks, wrap it in double quotes
    if (/[",\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  const lines = [
    headers.map(escape).join(','),
    ...rows.map(row => row.map(escape).join(',')),
  ];

  // The BOM (\uFEFF) at the start prevents Excel from rendering accents/ñ incorrectly
  const content = '\uFEFF' + lines.join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
