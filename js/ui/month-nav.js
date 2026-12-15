import { el, icon } from './dom.js';

export function monthNav({ label, onPrev, onNext, onPicker, prevLabel = 'Mês anterior', nextLabel = 'Mês seguinte' }) {
  return el('div', { class: 'month-nav' },
    el('button', { class: 'iconbtn', type: 'button', 'aria-label': prevLabel, onclick: onPrev }, icon('left')),
    el('button', {
      class: 'month-nav__label', type: 'button',
      'aria-label': `${label}. Escolher período`,
      onclick: onPicker
    }, label),
    el('button', { class: 'iconbtn', type: 'button', 'aria-label': nextLabel, onclick: onNext }, icon('right'))
  );
}
