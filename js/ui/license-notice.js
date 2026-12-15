import { el } from './dom.js';
import { openSheet, closeSheet } from './sheet.js';
import { longDatePT } from '../dates.js';
import { pendingNotice, markNotice, inactiveNoticeDue, markInactiveNotice, license } from '../license-runtime.js';

function settingsButton(onOpenSettings) {
  return el('button', {
    class: 'btn btn--primary', type: 'button', text: 'Abrir Definições',
    onclick: () => {
      closeSheet();
      onOpenSettings();
    }
  });
}

export function openLicenseGate({ onOpenSettings }) {
  openSheet({
    title: 'Licença necessária',
    content: el('div', null,
      el('p', { class: 'confirm__message', text: 'A licença está inativa ou expirou. Pode consultar serviços, relatórios e cópias de segurança, mas não criar nem alterar registos até ativar um código.' }),
      el('div', { class: 'actions actions--stack' },
        settingsButton(onOpenSettings),
        el('button', { class: 'btn btn--ghost', type: 'button', text: 'Fechar', onclick: () => closeSheet() })
      )
    )
  });
}

function inactiveMessage(reason, expiresAt) {
  if (reason === 'expired') {
    return `A licença expirou${expiresAt ? ` em ${longDatePT(expiresAt)}` : ''}. A aplicação continua disponível para consulta, mas não permite criar novos registos até ativar um novo código.`;
  }
  if (reason === 'invalid') return 'O código de licença guardado deixou de ser válido. Ative um novo código para voltar a criar registos.';
  if (reason === 'device') return 'O código guardado pertence a outro dispositivo. Ative um código válido para este telefone.';
  return 'A aplicação está em modo de consulta. Ative um código de licença (demonstração, anual ou sem limite) para voltar a criar registos.';
}

export function maybeShowLicenseNotices({ onOpenSettings }) {
  if (!license.enabled) return;
  const warning = pendingNotice();
  if (warning) {
    markNotice(warning);
    const dias = warning.daysLeft === 1 ? 'dia' : 'dias';
    openSheet({
      title: 'Aviso de licença',
      content: el('div', null,
        el('p', { class: 'confirm__message', text: `${warning.kind === 'demo' ? 'A demonstração' : 'A licença'} expira dentro de ${warning.daysLeft} ${dias}, em ${longDatePT(warning.expiresAt)}. Depois dessa data a aplicação passa a modo de consulta.` }),
        el('p', { class: 'form-note', text: 'Ative um novo código em Definições para continuar a criar registos sem interrupção.' }),
        el('div', { class: 'actions actions--stack' },
          settingsButton(onOpenSettings),
          el('button', { class: 'btn btn--ghost', type: 'button', text: 'Agora não', onclick: () => closeSheet() })
        )
      )
    });
    return;
  }
  const inactive = inactiveNoticeDue();
  if (inactive) {
    markInactiveNotice(inactive);
    openSheet({
      title: inactive.reason === 'expired' ? 'Licença expirada' : 'Modo de consulta',
      content: el('div', null,
        el('p', { class: 'confirm__message', text: inactiveMessage(inactive.reason, inactive.expiresAt) }),
        el('div', { class: 'actions actions--stack' },
          settingsButton(onOpenSettings),
          el('button', { class: 'btn btn--ghost', type: 'button', text: 'Continuar a consultar', onclick: () => closeSheet() })
        )
      )
    });
  }
}
