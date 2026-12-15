const euroFormat = new Intl.NumberFormat('pt-PT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export function formatEuro(cents) {
  return euroFormat.format((Number(cents) || 0) / 100);
}

export function centsToInput(cents) {
  const value = (Number(cents) || 0) / 100;
  return value.toFixed(2).replace('.', ',');
}

export function parseMoneyToCents(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    return Math.round(input * 100);
  }
  let text = String(input ?? '').trim();
  if (!text) return null;
  text = text.replace(/€/g, '').replace(/[\s\u00a0\u202f]/g, '');
  const negative = text.startsWith('-');
  text = text.replace(/^[+-]/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{0,2})?$/.test(text)) {
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,9}([.,]\d{0,2})?$/.test(text)) {
    text = text.replace(',', '.');
  } else {
    return null;
  }
  const cents = Math.round(Number(text) * 100);
  if (!Number.isFinite(cents)) return null;
  return negative ? -cents : cents;
}

export function parseHoursToMinutes(input) {
  let text = String(input ?? '').trim().replace(/\s/g, '').replace(/h$/i, '');
  if (!text) return 0;
  if (/^\d{1,3}:\d{1,2}$/.test(text)) {
    const [h, min] = text.split(':').map(Number);
    if (min > 59) return null;
    return h * 60 + min;
  }
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(text)) return null;
  const hours = Number(text.replace(',', '.'));
  return Math.round(hours * 60);
}

export function minutesToHoursInput(minutes) {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const min = minutes % 60;
  if (min === 0) return String(h);
  return `${h}:${String(min).padStart(2, '0')}`;
}

export function formatHours(minutes) {
  const total = Number(minutes) || 0;
  if (total === 0) return '0h';
  const h = Math.floor(total / 60);
  const min = total % 60;
  if (min === 0) return `${h}h`;
  return h > 0 ? `${h}h${String(min).padStart(2, '0')}` : `${min}min`;
}

export function hoursAsDecimalText(minutes) {
  return (Number(minutes) || 0) / 60;
}

export function minutesValueCents(minutes, rateCents) {
  const safeMinutes = Math.max(0, Math.round(Number(minutes) || 0));
  const safeRate = Math.max(0, Math.round(Number(rateCents) || 0));
  return Math.round((safeMinutes * safeRate) / 60);
}

export function parseCount(input) {
  const text = String(input ?? '').trim().replace(',', '.');
  if (!text) return 0;
  if (!/^\d{1,4}$/.test(text)) return null;
  return Number(text);
}
