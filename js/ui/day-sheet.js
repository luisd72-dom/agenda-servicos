import { el } from './dom.js';
import { openSheet, closeSheet } from './sheet.js';
import { longDatePT, weekdayPT } from '../dates.js';
import { serviceItem } from './service-item.js';
import { showToast } from './toast.js';

export function openDaySheet({ iso, services, actions }) {
  const dayServices = services
    .filter((service) => service.date === iso)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));

  const list = dayServices.length
    ? el('div', null, dayServices.map((service) => serviceItem(service, {
      onClick: () => {
        closeSheet();
        actions.openService(service);
      }
    })))
    : el('p', { class: 'day-summary', text: 'Ainda não existem serviços neste dia.' });

  const content = el('div', null,
    el('p', { class: 'day-summary', text: `${weekdayPT(iso)} · ${dayServices.length === 1 ? '1 serviço' : `${dayServices.length} serviços`}` }),
    list,
    el('div', { class: 'actions' },
      el('button', {
        class: 'btn btn--primary',
        type: 'button',
        text: 'Novo serviço neste dia',
        onclick: () => {
          closeSheet();
          actions.openNewService(iso);
        }
      })
    ),
    el('div', { class: 'actions' },
      el('button', {
        class: 'btn btn--ghost',
        type: 'button',
        text: 'Fechar',
        onclick: () => closeSheet()
      })
    )
  );

  openSheet({ title: longDatePT(iso), content });
}
