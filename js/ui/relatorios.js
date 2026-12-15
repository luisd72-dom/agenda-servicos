import { el, icon } from './dom.js';
import { monthNav } from './month-nav.js';
import { openMonthPicker } from './month-picker.js';
import { summarizeMonth, summarizeYear } from '../summary.js';
import { formatEuro, formatHours } from '../money.js';

function pdfButtons(kind, actions) {
  return el('div', null,
    el('button', {
      class: 'btn btn--primary', type: 'button', 'data-pdf': kind,
      onclick: () => actions.downloadPdf(kind)
    }, icon('download', 18), 'Descarregar PDF'),
    el('button', {
      class: 'btn btn--ghost', type: 'button', 'data-share': kind,
      onclick: () => actions.sharePdf(kind)
    }, icon('share', 18), 'Partilhar PDF')
  );
}

export function renderRelatorios(state, actions) {
  const year = state.repYear;
  const month = state.repMonth;
  const monthly = summarizeMonth(state.services, year, month);
  const annual = summarizeYear(state.services, year);
  const label = monthly.label.charAt(0).toUpperCase() + monthly.label.slice(1);

  const header = monthNav({
    label,
    onPrev: () => actions.shiftRepMonth(-1),
    onNext: () => actions.shiftRepMonth(1),
    onPicker: () => openMonthPicker({ year, month, onPick: actions.setRepMonth })
  });

  const monthlyCard = el('div', { class: 'card report-card' },
    el('p', { class: 'card__title', text: 'Relatório mensal detalhado' }),
    el('p', { class: 'report-card__meta' },
      el('span', { class: 'report-card__count', text: `${monthly.counts.concluded} ${monthly.counts.concluded === 1 ? 'serviço concluído' : 'serviços concluídos'}` }),
      ` · total ${formatEuro(monthly.totalCents)}`
    ),
    el('p', { class: 'card__hint', text: 'Inclui cada serviço concluído, quantidades, valores unitários e totais por categoria. Não inclui contactos.' }),
    el('div', { style: { marginTop: '12px' } }, pdfButtons('monthly', actions))
  );

  const summaryCard = el('div', { class: 'card report-card' },
    el('p', { class: 'card__title', text: 'Resumo mensal' }),
    el('p', { class: 'report-card__meta', text: `Totais por categoria de ${label.toLowerCase()}.` }),
    el('p', { class: 'card__hint' },
      `Horas ${formatHours(monthly.hoursMinutes)} · Transfers ${monthly.transfers} · Alimentação ${formatEuro(monthly.mealCents)} · Deslocação ${formatEuro(monthly.travelCents)}`
    ),
    el('div', { style: { marginTop: '12px' } }, pdfButtons('summary', actions))
  );

  const annualCard = el('div', { class: 'card report-card' },
    el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
      el('p', { class: 'card__title', text: 'Relatório anual' }),
      el('div', { style: { display: 'flex', gap: '2px' } },
        el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Ano anterior', onclick: () => actions.shiftRepYear(-1) }, icon('left')),
        el('b', { text: String(year) }),
        el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Ano seguinte', onclick: () => actions.shiftRepYear(1) }, icon('right'))
      )
    ),
    el('p', { class: 'report-card__meta' },
      el('span', { class: 'report-card__count', text: `${annual.totals.concluded} serviços concluídos` }),
      ` · total ${formatEuro(annual.totals.totalCents)}`
    ),
    el('p', { class: 'card__hint', text: 'Totais de cada mês do ano, com total anual. Meses sem serviços aparecem como «—».' }),
    el('div', { style: { marginTop: '12px' } }, pdfButtons('annual', actions))
  );

  return el('div', null,
    header,
    el('p', { class: 'form-note', style: { marginTop: '10px' } },
      'Partilhar abre o menu do sistema, onde pode escolher WhatsApp, e-mail ou outra aplicação. ',
      'Se a partilha não estiver disponível, o PDF é descarregado para enviar manualmente.'
    ),
    el('div', { style: { marginTop: '12px' } }, monthlyCard, summaryCard, annualCard),
    el('p', { class: 'form-note', style: { marginTop: '14px' } },
      'Os relatórios são gerados localmente no dispositivo e funcionam sem internet. ',
      'Documento de organização pessoal e resumo de serviços realizados. Não constitui fatura, recibo ou documento contabilístico.'
    )
  );
}
