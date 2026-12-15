import { computeServiceTotals, isConcluded, STATUS } from './domain.js';
import { MONTHS_PT, monthShortPT } from './dates.js';

function emptyTotals() {
  return {
    hoursMinutes: 0,
    hoursCents: 0,
    transfers: 0,
    transfersCents: 0,
    mealCents: 0,
    travelCents: 0,
    totalCents: 0
  };
}

export function isCounted(service) {
  return isConcluded(service);
}

export function summarizeMonth(services, year, month) {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const totals = emptyTotals();
  const counts = { concluded: 0, pending: 0, scheduled: 0, cancelled: 0, total: 0 };
  const list = [];
  for (const service of services) {
    if (!String(service.date || '').startsWith(prefix)) continue;
    counts.total += 1;
    if (service.status === STATUS.CONCLUIDO) counts.concluded += 1;
    else if (service.status === STATUS.POR_CONCLUIR) counts.pending += 1;
    else if (service.status === STATUS.AGENDADO) counts.scheduled += 1;
    else if (service.status === STATUS.CANCELADO) counts.cancelled += 1;
    if (!isCounted(service)) continue;
    const item = computeServiceTotals(service);
    totals.hoursMinutes += item.hoursMinutes;
    totals.hoursCents += item.hoursCents;
    totals.transfers += item.transfers;
    totals.transfersCents += item.transfersCents;
    totals.mealCents += item.mealCents;
    totals.travelCents += item.travelCents;
    totals.totalCents += item.totalCents;
    list.push({ service, totals: item });
  }
  return {
    year,
    month,
    label: `${MONTHS_PT[month - 1]} de ${year}`,
    ...totals,
    counts,
    services: list
  };
}

export function summarizeYear(services, year) {
  const months = [];
  const grand = { ...emptyTotals(), concluded: 0, pending: 0 };
  for (let month = 1; month <= 12; month += 1) {
    const summary = summarizeMonth(services, year, month);
    months.push(summary);
    for (const key of Object.keys(grand)) {
      if (key === 'concluded' || key === 'pending') continue;
      grand[key] += summary[key];
    }
    grand.concluded += summary.counts.concluded;
    grand.pending += summary.counts.pending;
  }
  return { year, months, totals: grand };
}

export function countByStatus(services) {
  const counts = { agendado: 0, por_concluir: 0, concluido: 0, cancelado: 0, total: services.length };
  for (const service of services) {
    if (service.status in counts) counts[service.status] += 1;
  }
  return counts;
}

export function statusPerDay(services) {
  const map = new Map();
  for (const service of services) {
    if (!map.has(service.date)) map.set(service.date, { total: 0, statuses: new Set() });
    const entry = map.get(service.date);
    entry.total += 1;
    entry.statuses.add(service.status);
  }
  return map;
}

export function monthlyRowsForYear(services, year) {
  const { months } = summarizeYear(services, year);
  return months.map((summary) => ({
    month: summary.month,
    label: monthShortPT(summary.month),
    hoursMinutes: summary.hoursMinutes,
    hoursCents: summary.hoursCents,
    transfers: summary.transfers,
    transfersCents: summary.transfersCents,
    mealCents: summary.mealCents,
    travelCents: summary.travelCents,
    totalCents: summary.totalCents,
    concluded: summary.counts.concluded
  }));
}
