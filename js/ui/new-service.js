import { el, field } from './dom.js';
import { openSheet, closeSheet } from './sheet.js';
import { showToast } from './toast.js';
import { createService, validateContact, validateServiceName } from '../domain.js';
import { todayISO, longDatePT } from '../dates.js';

export function openNewService({ date, settings, saveService, refresh }) {
  const idSeed = Date.now().toString(36);
  const dateInput = el('input', { type: 'date', id: `ns-date-${idSeed}`, value: date || todayISO(), required: true });
  const nameInput = el('input', {
    type: 'text', id: `ns-name-${idSeed}`, maxlength: '80', autocomplete: 'off',
    placeholder: 'Ex.: Serviço na Rua das Flores', required: true
  });
  const contactInput = el('input', {
    type: 'tel', id: `ns-contact-${idSeed}`, maxlength: '40', autocomplete: 'tel',
    placeholder: 'Opcional', inputmode: 'tel'
  });
  const error = el('p', { class: 'field-error', role: 'alert' });
  let busy = false;

  const form = el('form', {
    onsubmit: async (event) => {
      event.preventDefault();
      if (busy) return;
      error.textContent = '';
      const nameProblem = validateServiceName(nameInput.value);
      if (nameProblem) {
        error.textContent = nameProblem;
        nameInput.setAttribute('aria-invalid', 'true');
        nameInput.focus();
        return;
      }
      nameInput.removeAttribute('aria-invalid');
      const contactProblem = validateContact(contactInput.value);
      if (contactProblem) {
        error.textContent = contactProblem;
        contactInput.focus();
        return;
      }
      if (!dateInput.value) {
        error.textContent = 'Escolha a data do serviço.';
        dateInput.focus();
        return;
      }
      busy = true;
      submitBtn.disabled = true;
      try {
        const service = createService({
          date: dateInput.value,
          name: nameInput.value,
          contact: contactInput.value,
          rates: settings
        });
        await saveService(service);
        closeSheet();
        showToast(`Serviço agendado para ${longDatePT(service.date)}.`);
        refresh();
      } catch (failure) {
        error.textContent = failure?.message || 'Não foi possível guardar o serviço.';
      } finally {
        busy = false;
        submitBtn.disabled = false;
      }
    }
  },
    field({ label: 'Data', input: dateInput, id: dateInput.id }),
    field({ label: 'Nome ou referência', input: nameInput, id: nameInput.id, hint: 'Serviço, local ou referência livre.' }),
    field({ label: 'Contacto', input: contactInput, id: contactInput.id, hint: 'Opcional. Fica apenas neste dispositivo.' }),
    error,
    el('div', { class: 'actions actions--stack' },
      el('button', { class: 'btn btn--primary', type: 'submit', text: 'Guardar agendamento', id: `ns-save-${idSeed}` }),
      el('button', { class: 'btn btn--ghost', type: 'button', text: 'Cancelar', onclick: () => closeSheet() })
    )
  );
  const submitBtn = form.querySelector('button[type="submit"]');

  openSheet({ title: 'Novo serviço', content: form });
}
