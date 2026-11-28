export function formatCurrency(amount, symbol = '₹') {
  const num = Number(amount || 0);
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatTime(isoString) {
  if (!isoString) return '—';
  const normalized = isoString.includes('T') ? isoString : isoString.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const normalized = isoString.includes('T') ? isoString : isoString.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDuration(startedAt) {
  if (!startedAt) return '0m';
  const normalized = startedAt.includes('T') ? startedAt : startedAt.replace(' ', 'T') + 'Z';
  const start = new Date(normalized).getTime();
  if (Number.isNaN(start)) return '0m';
  const diffMins = Math.max(0, Math.floor((Date.now() - start) / 60000));
  if (diffMins < 60) return `${diffMins}m`;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return `${hrs}h ${mins}m`;
}

export const ORDER_STATUS_FLOW = [
  'Pending',
  'Confirmed',
  'Served',
];

export const ALL_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Served',
  'Completed',
  'Cancelled',
];

export const TABLE_STATUS_LIST = [
  'Available',
  'Occupied',
  'Order Ready',
  'Payment Pending',
];
