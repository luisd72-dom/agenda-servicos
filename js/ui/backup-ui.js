import { el } from './dom.js';
import { openSheet, closeSheet } from './sheet.js';
import { showToast } from './toast.js';
import { parseBackup, MAX_BACKUP_BYTES } from '../backup.js';
import { formatDatePT, longDatePT } from '../dates.js';
import { formatEuro } from '../money.js';

function isUnlimited(license) {
  return license?.unlimited === true || String(license?.expiresAt || '').startsWith('9999-');
}

function licenseSuffix(result) {
  if (!result) return '';
  if (result.restored) {
    return isUnlimited(result.status)
      ? ' Licença sem limite restaurada.'
      : ` Licença restaurada até ${formatDatePT(result.status.expiresAt)}.`;
  }
  if (result.reason === 'current') return ' Licença atual mantida (tem validade superior).';
  if (result.reason === 'device') return ' A licença do backup é de outro dispositivo e não foi restaurada.';
  if (result.reason === 'expired') return ' A licença do backup já expirou e não foi restaurada.';
  if (result.reason === 'invalid') return ' A licença do backup não é válida e não foi restaurada.';
  return '';
}

function licenseSummary(license) {
  if (!license) return 'Nenhuma licença incluída neste ficheiro.';
  const unlimited = isUnlimited(license);
  const kind = unlimited
    ? 'licença sem limite'
    : license.kind === 'demo' ? 'demonstração' : license.kind === 'unlock' ? 'licença' : 'licença';
  const parts = [`Código de ${kind}`];
  if (license.issuedAt) parts.push(`emitido em ${formatDatePT(license.issuedAt)}`);
  if (license.activatedAt) parts.push(`ativado em ${formatDatePT(license.activatedAt.slice(0, 10))}`);
  parts.push(unlimited ? 'não expira' : license.expiresAt ? `válido até ${formatDatePT(license.expiresAt)}` : 'validade por confirmar');
  return `${parts.join(' · ')} (validado ao importar).`;
}

function previewSheet({ parsed, filename, actions }) {
  const { preview, source } = parsed;
  const mode = { value: 'replace' };
  const error = el('p', { class: 'field-error', role: 'alert' });
  let busy = false;

  const exportButton = el('button', {
    class: 'btn btn--ghost', type: 'button', text: 'Descarregar cópia dos dados atuais',
    onclick: async () => {
      exportButton.disabled = true;
      try {
        await actions.exportBackup();
        showToast('Cópia dos dados atuais criada.');
      } catch {
        showToast('Não foi possível criar a cópia de segurança.', 'error');
      } finally {
        exportButton.disabled = false;
      }
    }
  });

  const confirmBox = el('input', { type: 'checkbox', id: 'import-confirm' });
  const importButton = el('button', {
    class: 'btn btn--primary', type: 'button', text: 'Importar', disabled: true,
    onclick: async () => {
      if (busy || !confirmBox.checked) return;
      error.textContent = '';
      busy = true;
      importButton.disabled = true;
      try {
        if (mode.value === 'replace') {
          const result = await actions.importReplace(parsed);
          closeSheet();
          showToast(`${parsed.services.length} serviços importados. Dados anteriores substituídos.${licenseSuffix(result?.license)}`);
        } else {
          const result = await actions.importMerge(parsed);
          const added = result.added;
          closeSheet();
          showToast((added > 0 ? `${added} serviços adicionados ou atualizados.` : 'Nenhum serviço novo para importar.') + licenseSuffix(result?.license));
        }
        actions.refresh();
      } catch (failure) {
        error.textContent = failure?.message || 'A importação falhou. Os dados existentes não foram alterados.';
      } finally {
        busy = false;
        importButton.disabled = !confirmBox.checked;
      }
    }
  });
  confirmBox.addEventListener('change', () => { importButton.disabled = !confirmBox.checked || busy; });

  const content = el('div', null,
    el('p', { class: 'card__hint', text: `Ficheiro: ${filename}` }),
    el('div', { class: 'import-preview' },
      el('dl', null,
        el('dt', { text: 'Serviços no ficheiro' }), el('dd', { text: String(preview.counts.total) }),
        el('dt', { text: 'Concluídos' }), el('dd', { text: String(preview.counts.concluded) }),
        el('dt', { text: 'Por concluir' }), el('dd', { text: String(preview.counts.pending) }),
        el('dt', { text: 'Agendados' }), el('dd', { text: String(preview.counts.scheduled) }),
        el('dt', { text: 'Cancelados' }), el('dd', { text: String(preview.counts.cancelled) }),
        el('dt', { text: 'Período' }),
        el('dd', { text: preview.minDate ? `${formatDatePT(preview.minDate)} – ${formatDatePT(preview.maxDate)}` : '—' }),
        el('dt', { text: 'Valor concluído' }), el('dd', { text: formatEuro(preview.concludedCents) }),
        el('dt', { text: 'Exportado em' }),
        el('dd', { text: source.exportedAt ? longDatePT(source.exportedAt.slice(0, 10)) : 'desconhecido' }),
        el('dt', { text: 'Versão' }), el('dd', { text: `formato ${source.version}` }),
        el('dt', { text: 'Licença' }), el('dd', { text: licenseSummary(parsed.license) })
      )
    ),
    parsed.duplicates > 0
      ? el('p', { class: 'import-warning', text: `${parsed.duplicates} identificadores repetidos serão consolidados numa única versão por serviço.` })
      : null,
    el('p', { class: 'card__title', text: 'Como importar?' }),
    el('div', { class: 'radio-row' },
      el('label', null,
        el('input', { type: 'radio', name: 'import-mode', value: 'replace', checked: true, onchange: () => { mode.value = 'replace'; } }),
        el('span', null, 'Substituir os dados atuais', el('small', { text: 'Apaga os serviços e definições atuais e usa os do backup.' }))
      ),
      el('label', null,
        el('input', { type: 'radio', name: 'import-mode', value: 'merge', onchange: () => { mode.value = 'merge'; } }),
        el('span', null, 'Combinar com os dados atuais', el('small', { text: 'Adiciona serviços novos e atualiza os existentes com o mesmo identificador. As definições atuais mantêm-se.' }))
      )
    ),
    el('label', { class: 'check-row' },
      confirmBox,
      el('span', { text: 'Compreendo que a importação altera os dados guardados e confirmo esta operação.' })
    ),
    el('p', { class: 'form-note', text: 'Recomendado: descarregue primeiro uma cópia dos dados atuais. A importação é feita numa única transação; em caso de erro, nada é alterado.' }),
    el('p', { class: 'form-note', text: 'A licença do backup, se existir, é validada para este dispositivo e restaurada com as datas originais. Nunca substitui uma licença atual com validade superior.' }),
    error,
    el('div', { class: 'actions actions--stack' },
      importButton,
      exportButton,
      el('button', { class: 'btn btn--ghost', type: 'button', text: 'Cancelar', onclick: () => closeSheet() })
    )
  );

  openSheet({ title: 'Importar backup', content });
}

export function openImportFlow({ actions }) {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'application/json,.json';
  picker.style.display = 'none';
  document.body.append(picker);
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    picker.remove();
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      showToast('O ficheiro é demasiado grande para ser um backup válido.', 'error');
      return;
    }
    let text;
    try {
      text = await file.text();
    } catch {
      showToast('Não foi possível ler o ficheiro.', 'error');
      return;
    }
    try {
      const parsed = parseBackup(text, file.size);
      previewSheet({ parsed, filename: file.name, actions });
    } catch (failure) {
      showToast(failure?.message || 'Backup inválido.', 'error');
    }
  }, { once: true });
  picker.click();
}
