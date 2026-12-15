import * as repo from './repo.js';
import { DEFAULT_SETTINGS } from './domain.js';
import { addMonths, parseISO, todayISO } from './dates.js';
import { renderAgenda } from './ui/agenda.js';
import { renderAcumulado } from './ui/acumulado.js';
import { renderRelatorios } from './ui/relatorios.js';
import { renderDefinicoes } from './ui/definicoes.js';
import { openNewService } from './ui/new-service.js';
import { openServiceSheet } from './ui/service-sheet.js';
import { openDaySheet } from './ui/day-sheet.js';
import { el, icon } from './ui/dom.js';
import { createExtras } from './app-extras.js';
import { initLicense, isWriteAllowed } from './license-runtime.js';
import { openLicenseGate, maybeShowLicenseNotices } from './ui/license-notice.js';
import { startApp } from './boot.js';

const today = new Date();
const state = {
  services: [],
  settings: { ...DEFAULT_SETTINGS },
  meta: {},
  view: 'agenda',
  theme: 'auto',
  selectedDay: todayISO(),
  agendaYear: today.getFullYear(),
  agendaMonth: today.getMonth() + 1,
  acYear: today.getFullYear(),
  acMonth: today.getMonth() + 1,
  repYear: today.getFullYear(),
  repMonth: today.getMonth() + 1
};

const main = document.getElementById('main');
const titleNode = document.getElementById('view-title');
const actionsNode = document.getElementById('appbar-actions');
const VIEW_TITLES = { agenda: 'Agenda', acumulado: 'Acumulado', relatorios: 'Relatórios', definicoes: 'Definições' };

try {
  const saved = localStorage.getItem('agenda-theme');
  if (saved === 'light' || saved === 'dark') state.theme = saved;
} catch { /* preferência indisponível */ }

function applyTheme() {
  if (state.theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = state.theme;
}

async function refresh() {
  const data = await repo.loadState();
  state.services = data.services;
  state.settings = data.settings;
  state.meta = data.meta;
  render();
}

function syncMonthTo(iso) {
  const parsed = parseISO(iso);
  if (!parsed) return;
  state.agendaYear = parsed.y;
  state.agendaMonth = parsed.m;
  state.acYear = parsed.y;
  state.acMonth = parsed.m;
  state.repYear = parsed.y;
  state.repMonth = parsed.m;
}

const actions = {
  selectDay(iso) {
    state.selectedDay = iso;
    syncMonthTo(iso);
    render();
    openDaySheet({ iso, services: state.services, actions });
  },
  shiftMonth(delta) {
    const next = addMonths(state.agendaYear, state.agendaMonth, delta);
    state.agendaYear = next.y;
    state.agendaMonth = next.m;
    state.selectedDay = null;
    render();
  },
  setAgendaMonth(year, month) {
    state.agendaYear = year;
    state.agendaMonth = month;
    state.selectedDay = null;
    render();
  },
  openNewService(date) {
    if (!isWriteAllowed()) {
      openLicenseGate({ onOpenSettings: openSettings });
      return;
    }
    const initialDate = date || state.selectedDay || todayISO();
    openNewService({
      date: initialDate,
      settings: state.settings,
      saveService: async (service) => {
        const saved = await repo.saveService(service);
        state.selectedDay = saved.date;
        syncMonthTo(saved.date);
        return saved;
      },
      refresh
    });
  },
  openService(service) {
    const fresh = state.services.find((item) => item.id === service.id) || service;
    openServiceSheet({
      service: fresh,
      settings: state.settings,
      saveRecord: (record) => repo.saveService(record),
      deleteRecord: (id) => repo.deleteService(id),
      readOnly: !isWriteAllowed(),
      refresh
    });
  },
  shiftAcMonth(delta) {
    const next = addMonths(state.acYear, state.acMonth, delta);
    state.acYear = next.y;
    state.acMonth = next.m;
    render();
  },
  setAcMonth(year, month) {
    state.acYear = year;
    state.acMonth = month;
    render();
  },
  shiftAcYear(delta) {
    state.acYear += delta;
    render();
  },
  shiftRepMonth(delta) {
    const next = addMonths(state.repYear, state.repMonth, delta);
    state.repYear = next.y;
    state.repMonth = next.m;
    render();
  },
  setRepMonth(year, month) {
    state.repYear = year;
    state.repMonth = month;
    render();
  },
  shiftRepYear(delta) {
    state.repYear += delta;
    render();
  },
  ...createExtras({ state, refresh, applyTheme }),
  refresh
};

function render() {
  titleNode.textContent = VIEW_TITLES[state.view];
  document.title = state.view === 'agenda' ? 'Agenda de Serviços' : `${VIEW_TITLES[state.view]} · Agenda de Serviços`;
  for (const tab of document.querySelectorAll('.tab')) {
    if (tab.dataset.view === state.view) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  actionsNode.replaceChildren(
    state.view === 'agenda'
      ? el('button', {
        class: 'btn btn--small btn--primary', type: 'button',
        onclick: () => actions.openNewService(state.selectedDay)
      }, icon('plus', 18), 'Novo')
      : ''
  );
  let view;
  if (state.view === 'acumulado') view = renderAcumulado(state, actions);
  else if (state.view === 'relatorios') view = renderRelatorios(state, actions);
  else if (state.view === 'definicoes') view = renderDefinicoes(state, actions);
  else view = renderAgenda(state, actions);
  main.replaceChildren(view);
}

function bindNavigation() {
  for (const tab of document.querySelectorAll('.tab')) {
    tab.addEventListener('click', () => {
      const view = tab.dataset.view;
      if (!VIEW_TITLES[view] || view === state.view) return;
      state.view = view;
      render();
      window.scrollTo({ top: 0 });
    });
  }
}

function openSettings() {
  state.view = 'definicoes';
  render();
  window.scrollTo({ top: 0 });
}

async function showStartNotices() {
  await maybeShowLicenseNotices({ onOpenSettings: openSettings });
}

startApp({ applyTheme, bindNavigation, main, refresh, initLicense, afterStart: showStartNotices });
