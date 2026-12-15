import { el, icon } from './dom.js';
import { buildMonthGrid, monthLongPT, todayISO, longDatePT } from '../dates.js';
import { STATUS, STATUS_META } from '../domain.js';
import { statusPerDay } from '../summary.js';

const ORDER = [STATUS.AGENDADO, STATUS.POR_CONCLUIR, STATUS.CONCLUIDO, STATUS.CANCELADO];

function dayLabel(iso, entry) {
  if (!entry) return longDatePT(iso);
  const parts = ORDER.filter((status) => entry.statuses.has(status))
    .map((status) => STATUS_META[status].label.toLowerCase());
  const suffix = entry.total === 1 ? '1 serviço' : `${entry.total} serviços`;
  return `${longDatePT(iso)}, ${suffix}: ${parts.join(', ')}`;
}

export function renderCalendar({ year, month, selectedDay, services, onSelect, onPrev, onNext, onPicker }) {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const byDay = statusPerDay(services.filter((service) => service.date.startsWith(prefix)));
  const today = todayISO();
  const grid = el('div', { class: 'cal-grid', role: 'grid' });

  for (const cell of buildMonthGrid(year, month)) {
    const entry = byDay.get(cell.iso);
    const classes = ['cal-cell'];
    if (!cell.inMonth) classes.push('cal-cell--out');
    if (cell.iso === today) classes.push('cal-cell--today');
    if (cell.iso === selectedDay) classes.push('cal-cell--selected');
    const dayCell = el('button', {
      class: classes.join(' '),
      type: 'button',
      role: 'gridcell',
      'aria-label': dayLabel(cell.iso, entry),
      'aria-selected': cell.iso === selectedDay ? 'true' : 'false',
      onclick: () => onSelect(cell.iso)
    },
      el('span', { class: 'cal-day__num', text: cell.day }),
      el('span', { class: 'cal-dots', 'aria-hidden': 'true' },
        ORDER.filter((status) => entry?.statuses.has(status))
          .map((status) => el('span', { class: `dot dot--${STATUS_META[status].tone}` }))
      ),
      entry && entry.total > 1 ? el('span', { class: 'cal-count', text: entry.total }) : null
    );
    grid.append(dayCell);
  }

  const legend = el('div', { class: 'cal-legend', 'aria-hidden': 'true' },
    ORDER.map((status) => el('span', null,
      el('span', { class: `dot dot--${STATUS_META[status].tone}` }),
      STATUS_META[status].label
    ))
  );

  return el('div', { class: 'card calendar' },
    el('div', { class: 'cal-head' },
      el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Mês anterior', onclick: onPrev }, icon('left')),
      el('button', {
        class: 'cal-head__label', type: 'button',
        'aria-label': `Escolher mês e ano. Atual: ${monthLongPT(year, month)}`,
        onclick: onPicker
      }, `${monthLongPT(year, month)}`),
      el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Mês seguinte', onclick: onNext }, icon('right'))
    ),
    el('div', { class: 'cal-weekdays', 'aria-hidden': 'true' },
      ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((letter) => el('span', { text: letter }))
    ),
    grid,
    legend
  );
}
