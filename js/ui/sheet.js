import { el, icon } from './dom.js';

const stack = [];
let root = null;

function getRoot() {
  if (!root) root = document.getElementById('modal-root');
  return root;
}

function lockScroll(locked) {
  document.documentElement.classList.toggle('no-scroll', locked);
}

function focusables(container) {
  return [...container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((node) => !node.disabled && node.offsetParent !== null);
}

export function openSheet({ title, content, onClose = null, variant = '' }) {
  const overlay = el('div', { class: 'overlay' });
  const sheet = el('div', {
    class: `sheet ${variant}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title
  });
  const closeButton = el('button', {
    class: 'iconbtn',
    type: 'button',
    'aria-label': 'Fechar',
    onclick: () => closeSheet()
  }, icon('close', 22));
  const body = el('div', { class: 'sheet__body' }, content);
  sheet.append(
    el('div', { class: 'sheet__grab', 'aria-hidden': 'true' }),
    el('div', { class: 'sheet__head' },
      el('h2', { class: 'sheet__title', text: title }),
      closeButton
    ),
    body
  );
  overlay.append(sheet);
  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay) closeSheet();
  });
  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSheet();
    }
  };
  document.addEventListener('keydown', onKey);
  getRoot().append(overlay);
  lockScroll(true);
  requestAnimationFrame(() => overlay.classList.add('is-open'));
  stack.push({ overlay, sheet, onClose, onKey, previousFocus: document.activeElement });
  const firstField = sheet.querySelector('input:not([type="hidden"]), select, textarea');
  const target = firstField || focusables(sheet)[0] || sheet;
  setTimeout(() => target.focus({ preventScroll: true }), 60);
  return { overlay, sheet, body, close: closeSheet };
}

export function closeSheet() {
  const entry = stack.pop();
  if (!entry) return;
  document.removeEventListener('keydown', entry.onKey);
  entry.overlay.classList.remove('is-open');
  const removeNow = () => entry.overlay.remove();
  setTimeout(removeNow, 160);
  lockScroll(stack.length > 0);
  if (entry.onClose) entry.onClose();
  if (entry.previousFocus instanceof HTMLElement) {
    entry.previousFocus.focus({ preventScroll: true });
  }
}

export function closeAllSheets() {
  while (stack.length) closeSheet();
}

export function confirmDialog({ title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      closeSheet();
      resolve(value);
    };
    const content = el('div', { class: 'confirm' },
      el('p', { class: 'confirm__message', text: message }),
      el('div', { class: 'actions actions--stack' },
        el('button', {
          class: `btn ${danger ? 'btn--danger' : 'btn--primary'}`,
          type: 'button',
          text: confirmLabel,
          onclick: () => finish(true)
        }),
        el('button', {
          class: 'btn btn--ghost',
          type: 'button',
          text: cancelLabel,
          onclick: () => finish(false)
        })
      )
    );
    openSheet({ title, content, onClose: () => finish(false) });
  });
}
