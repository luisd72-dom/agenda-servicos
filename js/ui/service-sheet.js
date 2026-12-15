import { el, field, statusChip } from './dom.js';
import { openSheet } from './sheet.js';
import { formatEuro, centsToInput, minutesToHoursInput, parseHoursToMinutes, parseMoneyToCents, parseCount, formatHours, minutesValueCents } from '../money.js';
import { longDatePT } from '../dates.js';
import { STATUS, hasAnyExpense } from '../domain.js';
import { createServiceActions } from './service-actions.js';

export function openServiceSheet({ service, settings, saveRecord, deleteRecord, readOnly = false, refresh }) {
  const concluded = service.status === STATUS.CONCLUIDO;
  const cancelled = service.status === STATUS.CANCELADO;
  const locked = concluded || cancelled || readOnly;
  const useDefaults = !hasAnyExpense(service) && service.status === STATUS.AGENDADO;
  const idSeed = service.id.slice(0, 8);

  const input = (props) => el('input', { ...props, disabled: locked });
  const nameInput = input({ type: 'text', id: `sv-name-${idSeed}`, maxlength: '80', value: service.name, required: true });
  const contactInput = input({ type: 'tel', id: `sv-contact-${idSeed}`, maxlength: '40', value: service.contact, inputmode: 'tel', placeholder: 'Opcional' });
  const dateInput = input({ type: 'date', id: `sv-date-${idSeed}`, value: service.date, required: true });
  const hoursInput = input({
    type: 'text', id: `sv-hours-${idSeed}`, inputmode: 'decimal', value: minutesToHoursInput(service.expenses.hoursMinutes), placeholder: '0'
  });
  const transfersInput = input({
    type: 'text', id: `sv-tr-${idSeed}`, inputmode: 'numeric', value: service.expenses.transfers ? String(service.expenses.transfers) : '', placeholder: '0'
  });
  const mealCents = useDefaults ? settings.mealCents : service.expenses.mealCents;
  const travelCents = useDefaults ? settings.travelCents : service.expenses.travelCents;
  const mealInput = input({ type: 'text', id: `sv-meal-${idSeed}`, inputmode: 'decimal', value: centsToInput(mealCents) });
  const travelInput = input({ type: 'text', id: `sv-travel-${idSeed}`, inputmode: 'decimal', value: centsToInput(travelCents) });
  const errorNode = el('p', { class: 'field-error', role: 'alert' });
  const totalValue = el('span', { class: 'total-box__value', text: '0,00 €' });
  const breakdown = el('div', null);

  const readForm = () => ({
    hours: parseHoursToMinutes(hoursInput.value),
    transfers: parseCount(transfersInput.value),
    meal: parseMoneyToCents(mealInput.value),
    travel: parseMoneyToCents(travelInput.value)
  });

  const paintTotals = () => {
    const values = readForm();
    const minutes = values.hours ?? 0;
    const transfers = values.transfers ?? 0;
    const meal = values.meal ?? 0;
    const travel = values.travel ?? 0;
    const hoursCents = minutesValueCents(minutes, service.rates.hourCents);
    const transfersCents = transfers * service.rates.transferCents;
    const total = hoursCents + transfersCents + meal + travel;
    totalValue.textContent = formatEuro(total);
    breakdown.replaceChildren(
      el('div', { class: 'mini-row' }, el('span', { text: `Horas extra (${formatHours(minutes)})` }), el('b', { text: formatEuro(hoursCents) })),
      el('div', { class: 'mini-row' }, el('span', { text: `Transfers extra (${transfers})` }), el('b', { text: formatEuro(transfersCents) })),
      el('div', { class: 'mini-row' }, el('span', { text: 'Alimentação' }), el('b', { text: formatEuro(meal) })),
      el('div', { class: 'mini-row' }, el('span', { text: 'Subsídio de deslocação' }), el('b', { text: formatEuro(travel) }))
    );
  };

  for (const node of [hoursInput, transfersInput, mealInput, travelInput]) {
    node.addEventListener('input', paintTotals);
  }

  const fields = { nameInput, contactInput, dateInput, readForm };
  const { actionsArea, dangerZone } = createServiceActions({
    service, locked, concluded, readOnly, fields, errorNode, saveRecord, deleteRecord, refresh
  });

  const statusLine = el('div', { class: 'service-head' },
    statusChip(service.status),
    el('span', { class: 'service-head__date', text: longDatePT(service.date) }),
    concluded && service.completedAt
      ? el('span', { class: 'service-head__date', text: `· concluído em ${service.completedAt.slice(0, 10).split('-').reverse().join('/')}` })
      : null
  );

  const notice = readOnly
    ? el('div', { class: 'help-note', style: { marginBottom: '14px' } }, 'Modo de consulta: a licença está inativa. Não é possível criar nem alterar registos. Ative um código em Definições.')
    : concluded
      ? el('div', { class: 'help-note', style: { marginBottom: '14px' } }, 'Serviço concluído. Os valores contam para o acumulado. Para corrigir, reabra o serviço.')
      : cancelled
        ? el('div', { class: 'help-note', style: { marginBottom: '14px' } }, 'Serviço cancelado. Não conta para o acumulado. Pode reativá-lo.')
        : null;

  const rateNote = el('p', { class: 'form-note' },
    `Valores deste serviço: ${formatEuro(service.rates.hourCents)}/hora · ${formatEuro(service.rates.transferCents)}/transfer. `,
    'Registados no momento em que o serviço foi criado. Alterar as Definições não altera serviços existentes.'
  );

  const content = el('div', null,
    statusLine,
    notice,
    field({ label: 'Nome ou referência', input: nameInput, id: nameInput.id }),
    el('div', { class: 'field-grid' },
      field({ label: 'Data', input: dateInput, id: dateInput.id }),
      field({ label: 'Contacto', input: contactInput, id: contactInput.id })
    ),
    el('div', { class: 'section-title', style: { marginTop: '4px' } }, 'Folha de despesas'),
    el('div', { class: 'field-grid' },
      field({ label: 'Horas extra', input: hoursInput, id: hoursInput.id, hint: 'Ex.: 2,5 ou 2:30' }),
      field({ label: 'Transfers extra', input: transfersInput, id: transfersInput.id, hint: 'Número inteiro' })
    ),
    el('div', { class: 'field-grid' },
      field({ label: 'Alimentação (€)', input: mealInput, id: mealInput.id }),
      field({ label: 'Deslocação (€)', input: travelInput, id: travelInput.id })
    ),
    rateNote,
    el('div', { class: 'total-box' }, el('span', { class: 'total-box__label', text: 'Total de extras' }), totalValue),
    breakdown,
    errorNode,
    actionsArea,
    dangerZone
  );

  paintTotals();
  openSheet({ title: 'Serviço', content });
}
