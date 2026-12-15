import { el, field } from './dom.js';
import { showToast } from './toast.js';
import { longDatePT } from '../dates.js';
import { APP_VERSION } from '../domain.js';
import { license, activateLicense, deviceLabel, isWriteAllowed } from '../license-runtime.js';
import { buildLicenseRequest, serializeLicenseRequest, requestFilename } from '../license-request.js';
import { shareFile, downloadText } from '../files.js';

function activeLabel(status) {
  if (status.unlimited) return 'Licença sem limite';
  if (status.kind === 'demo') return 'Demonstração ativa';
  if (status.plan === 'annual') return 'Licença anual ativa';
  return 'Licença ativa';
}

function activatedToast(status) {
  if (status.unlimited) return 'Licença sem limite ativada.';
  if (status.kind === 'demo') return `Demonstração ativada até ${longDatePT(status.expiresAt)}.`;
  if (status.plan === 'annual') return `Licença anual ativada até ${longDatePT(status.expiresAt)}.`;
  return `Licença ativada até ${longDatePT(status.expiresAt)}.`;
}

function statusLine() {
  const { status } = license;
  if (!license.enabled) return 'Licenciamento desativado nesta versão.';
  if (license.active && isWriteAllowed()) {
    const label = activeLabel(status);
    const start = status.activatedAt
      ? ` desde ${longDatePT(status.activatedAt.slice(0, 10))}`
      : status.issuedAt ? ` (emitida em ${longDatePT(status.issuedAt)})` : '';
    if (status.unlimited) return `${label}${start} · não expira.`;
    const days = status.daysLeft === 1 ? 'falta 1 dia' : `faltam ${status.daysLeft} dias`;
    return `${label}${start} · válida até ${longDatePT(status.expiresAt)} · ${days}.`;
  }
  if (status.reason === 'missing') return 'Sem licença ativada. A aplicação está em modo de consulta.';
  if (status.reason === 'invalid') return 'O código guardado não é válido. A aplicação está em modo de consulta.';
  if (status.reason === 'device') return 'O código guardado pertence a outro dispositivo. A aplicação está em modo de consulta.';
  if (status.reason === 'expired' || license.active) {
    return `Licença expirada${status.expiresAt ? ` em ${longDatePT(status.expiresAt)}` : ''}. A aplicação está em modo de consulta.`;
  }
  return 'A aplicação está em modo de consulta.';
}

export function licenseCard(state, actions) {
  const statusText = el('p', { class: 'card__hint', text: statusLine() });
  const device = deviceLabel();
  const codeInput = el('input', {
    type: 'text', id: 'license-code', autocomplete: 'off',
    placeholder: 'AGS1.…', 'aria-label': 'Código de licença'
  });
  codeInput.setAttribute('spellcheck', 'false');
  const error = el('p', { class: 'field-error', role: 'alert' });
  const activateButton = el('button', {
    class: 'btn btn--primary', type: 'button', text: 'Ativar código',
    onclick: async () => {
      error.textContent = '';
      activateButton.disabled = true;
      try {
        const status = await activateLicense(codeInput.value);
        showToast(activatedToast(status));
        actions.refresh();
      } catch (failure) {
        error.textContent = failure?.message || 'Não foi possível ativar o código.';
      } finally {
        activateButton.disabled = false;
      }
    }
  });

  const copyButton = el('button', {
    class: 'btn btn--small btn--ghost', type: 'button', text: 'Copiar',
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(device);
        showToast('Identificador copiado.');
      } catch {
        showToast('Selecione o identificador e copie manualmente.', 'error');
      }
    }
  });

  const requestButton = el('button', {
    class: 'btn btn--small btn--ghost', type: 'button', text: 'Pedir código',
    onclick: async () => {
      requestButton.disabled = true;
      try {
        const request = buildLicenseRequest({
          deviceId: device,
          name: state.settings?.ownerName || '',
          appVersion: APP_VERSION
        });
        const text = serializeLicenseRequest(request);
        const filename = requestFilename(request.deviceId);
        const bytes = new TextEncoder().encode(text);
        const shared = await shareFile({
          bytes, filename, type: 'application/json', title: 'Pedido de licença',
          text: 'Pedido de licença da Agenda de Serviços. Envie este ficheiro ao responsável.'
        });
        if (shared) {
          showToast('Pedido criado. Envie o ficheiro ao responsável.');
        } else {
          const saved = await downloadText(text, filename);
          showToast(saved ? 'Pedido guardado. Envie o ficheiro ao responsável.' : 'Não foi possível guardar o pedido.', saved ? 'ok' : 'error');
        }
      } catch {
        showToast('Não foi possível criar o pedido.', 'error');
      } finally {
        requestButton.disabled = false;
      }
    }
  });

  return el('div', { class: 'card' },
    el('p', { class: 'card__title', text: 'Licença' }),
    statusText,
    el('div', { class: 'kv-list', style: { marginTop: '10px' } },
      el('div', null,
        el('dt', { text: 'Identificador deste dispositivo' }),
        el('dd', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
          el('code', { text: device, style: { letterSpacing: '1px' } }),
          copyButton,
          requestButton
        )
      )
    ),
    el('p', { class: 'form-note', style: { marginTop: '6px' } },
      '«Pedir código» cria um ficheiro com este identificador para enviar por WhatsApp. Códigos sem reserva funcionam em qualquer dispositivo.'
    ),
    field({ label: 'Código de licença', input: codeInput, id: 'license-code', hint: 'Cole o código completo, começado por AGS1.' }),
    license.demoUsed && !license.active
      ? el('p', { class: 'form-note', text: 'A demonstração já foi usada neste dispositivo. Pode pedir uma nova demonstração para renovar o acesso ou ativar uma licença.' })
      : null,
    error,
    el('div', { class: 'actions' }, activateButton),
    el('p', { class: 'form-note', style: { marginTop: '8px' } },
      isWriteAllowed()
        ? 'Pode substituir o código atual por um novo a qualquer momento.'
        : 'A consulta, os relatórios e as cópias de segurança continuam disponíveis.'
    )
  );
}
