import { el, emptyState, icon } from './dom.js';
import { renderCalendar } from './calendar.js';
import { openMonthPicker } from './month-picker.js';
import { serviceItem } from './service-item.js';
import { longDatePT, weekdayPT } from '../dates.js';
import { summarizeMonth } from '../summary.js';
import { formatEuro } from '../money.js';

export function renderAgenda(state, actions) {
  const { services } = state;
  const year = state.agendaYear;
  const month = state.agendaMonth;
  const selectedDay = state.selectedDay;
  const monthSummary = summarizeMonth(services, year, month);
  const dayServices = selectedDay
    ? services.filter((service) => service.date === selectedDay)
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    : [];

  const calendar = renderCalendar({
    year,
    month,
    selectedDay,
    services,
    onSelect: actions.selectDay,
    onPrev: () => actions.shiftMonth(-1),
    onNext: () => actions.shiftMonth(1),
    onPicker: () => openMonthPicker({ year, month, onPick: actions.setAgendaMonth })
  });

  const monthLine = el('p', { class: 'day-summary', style: { margin: '10px 2px 0' } },
    monthSummary.counts.total === 0
      ? 'Nenhum serviço registado neste mês.'
      : `${monthSummary.counts.total} ${monthSummary.counts.total === 1 ? 'serviço' : 'serviços'} · ${monthSummary.counts.concluded} concluído${monthSummary.counts.concluded === 1 ? '' : 's'} · ${formatEuro(monthSummary.totalCents)} acumulado`
  );

  let dayBlock;
  if (!selectedDay) {
    dayBlock = el('div', { class: 'card' },
      el('p', { class: 'card__title', text: 'Selecione um dia' }),
      el('p', { class: 'card__hint', text: 'Toque num dia do calendário para ver ou criar serviços.' })
    );
  } else {
    const list = dayServices.length
      ? el('div', null, dayServices.map((service) => serviceItem(service, {
        onClick: () => actions.openService(service)
      })))
      : emptyState({
        title: 'Sem serviços neste dia',
        text: 'Crie um serviço com nome e contacto. As despesas podem ser preenchidas mais tarde.',
        action: el('button', {
          class: 'btn btn--primary', type: 'button', text: 'Novo serviço',
          onclick: () => actions.openNewService(selectedDay)
        })
      });
    dayBlock = el('div', null,
      el('div', { class: 'section-title', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' } },
        el('span', { text: `${weekdayPT(selectedDay)} · ${longDatePT(selectedDay)}` }),
        dayServices.length
          ? el('button', {
            class: 'btn btn--small btn--ghost', type: 'button', 'aria-label': 'Adicionar serviço neste dia',
            onclick: () => actions.openNewService(selectedDay)
          }, icon('plus', 16), 'Novo')
          : null
      ),
      list
    );
  }

  const onboarding = services.length === 0
    ? el('div', { class: 'card', style: { marginTop: '12px' } },
      el('p', { class: 'card__title', text: 'Bem-vindo à Agenda de Serviços' }),
      el('p', { class: 'card__hint', text: 'Agende o primeiro serviço, preencha a folha de despesas e consulte os extras no fim do mês. Tudo funciona offline.' }),
      el('div', { class: 'actions' },
        el('button', {
          class: 'btn btn--primary', type: 'button', text: 'Novo serviço',
          onclick: () => actions.openNewService(selectedDay)
        })
      )
    )
    : null;

  return el('div', null, calendar, monthLine, el('div', { style: { marginTop: '16px' } }, dayBlock), onboarding);
}
