import { el, field } from './dom.js';
import { showToast } from './toast.js';

export function ownerCard(state, actions) {
  const input = el('input', {
    type: 'text', id: 'owner-name', maxlength: '80', autocomplete: 'name',
    placeholder: 'O seu nome', value: state.settings.ownerName || ''
  });
  const error = el('p', { class: 'field-error', role: 'alert' });
  return el('div', { class: 'card' },
    el('p', { class: 'card__title', text: 'Identificação nos PDF' }),
    el('p', { class: 'card__hint', text: 'O nome indicado aparece no cabeçalho dos relatórios em PDF, por exemplo «Preparado por:». Fica apenas neste dispositivo.' }),
    field({ label: 'Nome da pessoa', input, id: 'owner-name' }),
    error,
    el('div', { class: 'actions' },
      el('button', {
        class: 'btn btn--primary', type: 'button', text: 'Guardar nome',
        onclick: async () => {
          error.textContent = '';
          const ownerName = input.value.replace(/\s+/g, ' ').trim();
          try {
            await actions.saveRates({ ownerName });
            input.value = ownerName;
            showToast(ownerName ? 'Nome guardado. Aparecerá nos PDF.' : 'Nome removido dos PDF.');
            actions.refresh();
          } catch {
            error.textContent = 'Não foi possível guardar o nome.';
          }
        }
      })
    )
  );
}
