import { el, icon } from './dom.js';
import { MONTHS_PT } from '../dates.js';
import { openSheet, closeSheet } from './sheet.js';

export function openMonthPicker({ year, month, onPick }) {
  let currentYear = year;
  let currentMonth = month;
  const yearLabel = el('b', { text: String(currentYear) });
  const grid = el('div', { class: 'month-picker__grid' });

  const paint = () => {
    yearLabel.textContent = String(currentYear);
    grid.replaceChildren(...MONTHS_PT.map((name, index) => {
      const value = index + 1;
      const active = value === currentMonth && currentYear === year;
      return el('button', {
        type: 'button',
        class: active ? 'is-active' : '',
        text: name.charAt(0).toUpperCase() + name.slice(1),
        'aria-pressed': active ? 'true' : 'false',
        onclick: () => {
          currentMonth = value;
          closeSheet();
          onPick(currentYear, value);
        }
      });
    }));
  };

  const content = el('div', { class: 'month-picker' },
    el('div', { class: 'month-picker__year' },
      el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Ano anterior', onclick: () => { currentYear -= 1; paint(); } }, icon('left')),
      yearLabel,
      el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Ano seguinte', onclick: () => { currentYear += 1; paint(); } }, icon('right'))
    ),
    grid
  );

  paint();
  openSheet({ title: 'Escolher período', content });
}
