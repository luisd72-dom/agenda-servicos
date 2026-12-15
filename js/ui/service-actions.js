import { el } from './dom.js';
import { closeSheet, confirmDialog } from './sheet.js';
import { showToast } from './toast.js';
import { STATUS, validateContact, validateServiceName } from '../domain.js';
import { parseHoursToMinutes, parseCount, parseMoneyToCents } from '../money.js';

export function buildRecord(service, fields, status) {
  const nameProblem = validateServiceName(fields.nameInput.value);
  if (nameProblem) throw new Error(nameProblem);
  const contactProblem = validateContact(fields.contactInput.value);
  if (contactProblem) throw new Error(contactProblem);
  if (!fields.dateInput.value) throw new Error('Escolha a data do serviço.');
  const values = fields.readForm();
  if (values.hours === null) throw new Error('Horas extra inválidas. Use, por exemplo, 2,5 ou 2:30.');
  if (values.transfers === null) throw new Error('Transfers extra inválidos. Indique um número inteiro.');
  if (values.meal === null) throw new Error('Valor de alimentação inválido.');
  if (values.travel === null) throw new Error('Valor de deslocação inválido.');
  const stamp = new Date().toISOString();
  const record = {
    ...service,
    date: fields.dateInput.value,
    name: fields.nameInput.value.trim(),
    contact: fields.contactInput.value.trim(),
    status,
    expenses: {
      hoursMinutes: values.hours,
      transfers: values.transfers,
      mealCents: values.meal,
      travelCents: values.travel
    },
    updatedAt: stamp
  };
  if (status === STATUS.CONCLUIDO) record.completedAt = stamp;
  else record.completedAt = null;
  if (status !== STATUS.CANCELADO) record.cancelledAt = null;
  return record;
}

export function createServiceActions({ service, locked, concluded, readOnly = false, fields, errorNode, saveRecord, deleteRecord, refresh }) {
  if (readOnly) {
    return { actionsArea: el('div'), dangerZone: el('div'), buttons: [] };
  }
  const buttons = [];
  let busy = false;

  const makeButton = (props) => {
    const node = el('button', props);
    buttons.push(node);
    return node;
  };

  const run = async (label, action, successMessage) => {
    if (busy) return;
    errorNode.textContent = '';
    busy = true;
    for (const button of buttons) button.disabled = true;
    try {
      await action();
      closeSheet();
      if (successMessage) showToast(successMessage);
      refresh();
    } catch (failure) {
      errorNode.textContent = failure?.message || `${label} não foi possível.`;
    } finally {
      busy = false;
      for (const button of buttons) button.disabled = false;
    }
  };

  const saveWithStatus = (status, message) => run('Guardar', async () => {
    await saveRecord(buildRecord(service, fields, status));
  }, message);

  const actionsArea = el('div', { class: 'actions actions--stack' });
  if (!locked) {
    actionsArea.append(
      makeButton({
        class: 'btn btn--primary', type: 'button', text: 'Concluir serviço',
        onclick: () => saveWithStatus(STATUS.CONCLUIDO, 'Serviço concluído e contabilizado.')
      }),
      makeButton({
        class: 'btn btn--ghost', type: 'button', text: 'Guardar sem concluir',
        onclick: () => saveWithStatus(STATUS.POR_CONCLUIR, 'Folha de despesas guardada.')
      })
    );
  } else if (concluded) {
    actionsArea.append(makeButton({
      class: 'btn btn--primary', type: 'button', text: 'Reabrir para corrigir',
      onclick: () => saveWithStatus(STATUS.POR_CONCLUIR, 'Serviço reaberto. Os valores deixam de contar até concluir novamente.')
    }));
  } else {
    actionsArea.append(makeButton({
      class: 'btn btn--primary', type: 'button', text: 'Reativar serviço',
      onclick: () => saveWithStatus(STATUS.AGENDADO, 'Serviço reativado.')
    }));
  }

  const cancelButton = !locked
    ? makeButton({
      class: 'btn btn--ghost', type: 'button', text: 'Cancelar serviço',
      onclick: async () => {
        const ok = await confirmDialog({
          title: 'Cancelar serviço',
          message: `Cancelar «${service.name}»? O serviço deixa de contar para o acumulado, mas os dados ficam guardados.`,
          confirmLabel: 'Cancelar serviço'
        });
        if (!ok) return;
        await run('Cancelar', async () => {
          await saveRecord({
            ...service,
            status: STATUS.CANCELADO,
            cancelledAt: new Date().toISOString(),
            completedAt: null
          });
        }, 'Serviço cancelado.');
      }
    })
    : null;

  const deleteButton = makeButton({
    class: 'btn btn--danger', type: 'button', text: 'Eliminar',
    onclick: async () => {
      const ok = await confirmDialog({
        title: 'Eliminar serviço',
        message: `Eliminar definitivamente «${service.name}»? Esta ação não pode ser anulada.`,
        confirmLabel: 'Eliminar',
        danger: true
      });
      if (!ok) return;
      await run('Eliminar', async () => {
        await deleteRecord(service.id);
      }, 'Serviço eliminado.');
    }
  });

  return {
    actionsArea,
    dangerZone: el('div', { class: 'danger-zone' }, cancelButton, deleteButton),
    buttons
  };
}
