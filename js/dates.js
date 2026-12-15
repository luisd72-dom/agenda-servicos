export const MONTHS_PT = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
];
export const WEEKDAYS_SHORT_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n) => String(n).padStart(2, '0');

export function toISO(y, m, d) {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parseISO(iso) {
  const match = ISO_RE.exec(String(iso || ''));
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1) return null;
  const days = new Date(y, m, 0).getDate();
  if (d > days) return null;
  return { y, m, d };
}

export function isValidISO(iso) {
  return parseISO(iso) !== null;
}

export function todayISO() {
  return isoFromDate(new Date());
}

export function isoFromDate(date) {
  return toISO(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function addDaysISO(iso, delta) {
  const p = parseISO(iso);
  if (!p) return null;
  const date = new Date(p.y, p.m - 1, p.d + delta);
  return isoFromDate(date);
}

export function addMonths(y, m, delta) {
  const index = y * 12 + (m - 1) + delta;
  return { y: Math.floor(index / 12), m: (index % 12) + 1 };
}

export function daysInMonth(y, m) {
  return new Date(y, m, 0).getDate();
}

export function weekdayMondayFirst(y, m, d) {
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
}

export function buildMonthGrid(y, m) {
  const first = weekdayMondayFirst(y, m, 1);
  const cells = [];
  let start = addDaysISO(toISO(y, m, 1), -first);
  for (let i = 0; i < 42; i += 1) {
    const p = parseISO(start);
    cells.push({ iso: start, day: p.d, inMonth: p.m === m && p.y === y });
    start = addDaysISO(start, 1);
  }
  return cells;
}

export function monthLongPT(y, m) {
  return `${MONTHS_PT[m - 1]} de ${y}`;
}

export function monthShortPT(m) {
  const name = MONTHS_PT[m - 1];
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function formatDatePT(iso) {
  const p = parseISO(iso);
  return p ? `${pad(p.d)}/${pad(p.m)}/${p.y}` : '—';
}

export function longDatePT(iso) {
  const p = parseISO(iso);
  if (!p) return '—';
  return `${p.d} de ${MONTHS_PT[p.m - 1]} de ${p.y}`;
}

export function weekdayPT(iso) {
  const p = parseISO(iso);
  if (!p) return '';
  return WEEKDAYS_SHORT_PT[weekdayMondayFirst(p.y, p.m, p.d)];
}

export function daysSince(iso) {
  const p = parseISO(iso);
  if (!p) return null;
  const then = new Date(p.y, p.m - 1, p.d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - then) / 86400000);
}

export function relativeDaysText(iso) {
  const days = daysSince(iso);
  if (days === null) return '—';
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  if (days < 60) return `há ${Math.floor(days / 7)} semanas`;
  return `há ${Math.floor(days / 30)} meses`;
}
