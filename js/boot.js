import { el } from './ui/dom.js';
import { showToast } from './ui/toast.js';
import { setupPwa, activateUpdate } from './pwa.js';

let pendingWorker = null;

export function bindPwa() {
  const banner = document.getElementById('update-banner');
  const updateBtn = document.getElementById('update-btn');
  updateBtn.addEventListener('click', () => {
    banner.hidden = true;
    activateUpdate(pendingWorker);
  });
  setupPwa({
    onUpdateAvailable(worker) {
      pendingWorker = worker;
      banner.hidden = false;
    }
  });
  window.addEventListener('offline', () => showToast('Sem ligação. A aplicação continua disponível offline.'));
  window.addEventListener('online', () => showToast('Ligação restabelecida.'));
}

export async function startApp({ applyTheme, bindNavigation, main, refresh, initLicense, afterStart }) {
  applyTheme();
  bindNavigation();
  bindPwa();
  main.setAttribute('aria-busy', 'true');
  try {
    if (initLicense) await initLicense();
    await refresh();
    if (afterStart) await afterStart();
  } catch (error) {
    main.replaceChildren(el('div', { class: 'card' },
      el('p', { class: 'card__title', text: 'Não foi possível abrir os dados' }),
      el('p', { class: 'card__hint', text: 'Feche outras janelas da aplicação e tente novamente. A base de dados local pode estar bloqueada.' }),
      el('button', { class: 'btn btn--ghost', type: 'button', text: 'Tentar novamente', onclick: () => refresh() })
    ));
    console.error('Falha ao iniciar', error?.message);
  } finally {
    main.removeAttribute('aria-busy');
  }
}
