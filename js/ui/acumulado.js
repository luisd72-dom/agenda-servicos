import { el, emptyState } from './dom.js';
import { monthNav } from './month-nav.js';
import { openMonthPicker } from './month-picker.js';
import { formatEuro, formatHours } from '../money.js';
import { summarizeMonth, monthlyRowsForYear } from '../summary.js';
import { MONTHS_PT } from '../dates.js';

function stat(label, value, sub, extraClass = '') {
  return el('div', { class: `stat ${extraClass}` },
    el('div', { class: 'stat__label', text: label }),
    el('div', { class: 'stat__value', text: value }),
    sub ? el('div', { class: 'stat__sub', text: sub }) : null
  );
}

function cell(text, sub) {
  return el('td', null, text, sub ? el('span', { class: 'cell-sub', text: sub }) : null);
}

function annualTable(year, services, actions) {
  const rows = monthlyRowsForYear(services, year);
  const hasAny = rows.some((row) => row.concluded > 0);
  const totals = rows.reduce((acc, row) => ({
    hoursMinutes: acc.hoursMinutes + row.hoursMinutes,
    hoursCents: acc.hoursCents + row.hoursCents,
    transfers: acc.transfers + row.transfers,
    transfersCents: acc.transfersCents + row.transfersCents,
    mealCents: acc.mealCents + row.mealCents,
    travelCents: acc.travelCents + row.travelCents,
    totalCents: acc.totalCents + row.totalCents
  }), { hoursMinutes: 0, hoursCents: 0, transfers: 0, transfersCents: 0, mealCents: 0, travelCents: 0, totalCents: 0 });

  const body = rows.map((row) => {
    const empty = row.concluded === 0;
    return el('tr', { class: empty ? 'is-empty' : '' },
      el('td', { text: MONTHS_PT[row.month - 1].charAt(0).toUpperCase() + MONTHS_PT[row.month - 1].slice(1) }),
      cell(empty ? '—' : formatHours(row.hoursMinutes), empty ? '' : formatEuro(row.hoursCents)),
      cell(empty ? '—' : String(row.transfers), empty ? '' : formatEuro(row.transfersCents)),
      el('td', { text: empty ? '—' : formatEuro(row.mealCents) }),
      el('td', { text: empty ? '—' : formatEuro(row.travelCents) }),
      el('td', { text: empty ? '—' : formatEuro(row.totalCents) })
    );
  });

  return el('div', { class: 'card', style: { marginTop: '12px' } },
    el('div', { class: 'section-title', style: { margin: '0 0 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
      el('span', { text: `Histórico de ${year}` }),
      el('span', { style: { display: 'flex', gap: '2px' } },
        el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Ano anterior', onclick: () => actions.shiftAcYear(-1) }, '‹'),
        el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Ano seguinte', onclick: () => actions.shiftAcYear(1) }, '›')
      )
    ),
    el('div', { class: 'table-wrap' },
      el('table', { class: 'data-table' },
        el('caption', { class: 'visually-hidden', text: `Totais mensais de ${year}` }),
        el('thead', null, el('tr', null,
          ['Mês', 'Horas extra', 'Transfers', 'Alimentação', 'Deslocação', 'Total'].map((label) => el('th', { text: label }))
        )),
        el('tbody', null,
          body,
          el('tr', { class: 'is-total' },
            el('td', { text: 'Total anual' }),
            cell(hasAny ? formatHours(totals.hoursMinutes) : '—', hasAny ? formatEuro(totals.hoursCents) : ''),
            cell(hasAny ? String(totals.transfers) : '—', hasAny ? formatEuro(totals.transfersCents) : ''),
            el('td', { text: hasAny ? formatEuro(totals.mealCents) : '—' }),
            el('td', { text: hasAny ? formatEuro(totals.travelCents) : '—' }),
            el('td', { text: hasAny ? formatEuro(totals.totalCents) : '—' })
          )
        )
      )
    )
  );
}

export function renderAcumulado(state, actions) {
  const year = state.acYear;
  const month = state.acMonth;
  const summary = summarizeMonth(state.services, year, month);

  const header = monthNav({
    label: summary.label.charAt(0).toUpperCase() + summary.label.slice(1),
    onPrev: () => actions.shiftAcMonth(-1),
    onNext: () => actions.shiftAcMonth(1),
    onPicker: () => openMonthPicker({ year, month, onPick: actions.setAcMonth })
  });

  const counts = el('div', { class: 'cal-legend' },
    el('span', null, el('span', { class: 'dot dot--green' }), `${summary.counts.concluded} concluídos`),
    el('span', null, el('span', { class: 'dot dot--blue' }), `${summary.counts.pending} por concluir`),
    el('span', null, el('span', { class: 'dot dot--amber' }), `${summary.counts.scheduled} agendados`),
    el('span', null, el('span', { class: 'dot dot--gray' }), `${summary.counts.cancelled} cancelados`)
  );

  const stats = summary.counts.concluded === 0
    ? emptyState({
      title: 'Sem serviços concluídos',
      text: 'Neste mês ainda não existem serviços concluídos. Só os serviços concluídos entram no acumulado.'
    })
    : el('div', null,
      el('div', { class: 'stat-grid' },
        stat('Horas extra', formatEuro(summary.hoursCents), formatHours(summary.hoursMinutes)),
        stat('Transfers extra', formatEuro(summary.transfersCents), `${summary.transfers} no mês`),
        stat('Alimentação', formatEuro(summary.mealCents), null),
        stat('Deslocação', formatEuro(summary.travelCents), null),
        stat('Total de extras', formatEuro(summary.totalCents), `${summary.counts.concluded} serviços concluídos`, 'stat--total')
      )
    );

  return el('div', null,
    header,
    el('div', { style: { marginTop: '10px' } }, counts),
    el('div', { style: { marginTop: '10px' } }, stats),
    annualTable(year, state.services, actions)
  );
}
