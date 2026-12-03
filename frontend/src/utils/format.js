export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildWhatsAppReminderUrl(customer, shopName) {
  const digits = String(customer.mobile || '').replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;
  const text = `Namaste ${customer.name} ji,\nThis is a friendly payment reminder from *${shopName || 'SmartDukaan'}*.\nYour pending Udhar balance is *Rs. ${Number(customer.totalCreditBalance || 0).toLocaleString('en-IN')}*.\nPlease settle at your convenience. Thank you!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
