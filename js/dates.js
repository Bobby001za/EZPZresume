// "Mar 2022" or "2022" as a month count, or 0
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function when(s) {
  const y = /\d{4}/.exec(s || ''); if (!y) return 0;
  return +y[0] * 12 + Math.max(0, MONTHS.indexOf(s.trim().slice(0, 3).toLowerCase()));
}
