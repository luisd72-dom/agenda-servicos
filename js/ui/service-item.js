import { el, icon, statusChip } from './dom.js';
import { computeServiceTotals, isConcluded } from '../domain.js';
import { formatEuro } from '../money.js';
import { weekdayPT } from '../dates.js';
import { STATUS_META } from '../domain.js';

export function serviceItem(service, { showDate = false, onClick } = {}) {
  const totals = computeServiceTotals(service);
  const meta = STATUS_META[service.status] || STATUS_META.agendado;
  const metaParts = [];
  if (showDate) metaParts.push(`${weekdayPT(service.date)} · ${service.date.slice(8)}/${service.date.slice(5, 7)}`);
  if (service.contact) metaParts.push(service.contact);
  if (totals.hoursMinutes) metaParts.push(`${(totals.hoursMinutes / 60).toLocaleString('pt-PT')} h`);
  if (totals.transfers) metaParts.push(`${totals.transfers} transf.`);

  return el('button', {
    class: 'service-item',
    type: 'button',
    'aria-label': `${service.name}, ${meta.label}${isConcluded(service) ? `, ${formatEuro(totals.totalCents)}` : ''}`,
    onclick: onClick
  },
    statusChip(service.status),
    el('span', { class: 'service-item__main' },
      el('span', { class: 'service-item__name', text: service.name }),
      el('span', { class: 'service-item__meta' }, metaParts.join(' · ') || 'Sem extras registados')
    ),
    isConcluded(service)
      ? el('span', { class: 'service-item__total' }, formatEuro(totals.totalCents), el('small', { text: 'total' }))
      : el('span', { class: 'service-item__total', 'aria-hidden': 'true' }, icon('right', 18))
  );
}
