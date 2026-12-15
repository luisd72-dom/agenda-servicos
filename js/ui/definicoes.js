import { el, icon } from './dom.js';
import { showToast } from './toast.js';
import { centsToInput, parseMoneyToCents, formatEuro } from '../money.js';
import { longDatePT, relativeDaysText, daysSince } from '../dates.js';
import { APP_VERSION } from '../domain.js';
import { formatBytes } from '../files.js';
import { openBackupHelp } from './backup-help.js';
import { openImportFlow } from './backup-ui.js';
import { ownerCard } from './owner-card.js';
import { licenseCard } from './license-card.js';
import { countByStatus } from '../summary.js';

function ratesCard(state, actions) {
  const fields = [
    ['hourCents', 'Preço por hora extra'],
    ['transferCents', 'Preço por transfer extra'],
    ['mealCents', 'Alimentação predefinida'],
    ['travelCents', 'Subsídio de deslocação predefinido']
  ];
  const inputs = new Map();
  const error = el('p', { class: 'field-error', role: 'alert' });
  const content = el('div', { class: 'card' },
    el('p', { class: 'card__title', text: 'Tabela de valores' }),
    el('p', { class: 'card__hint', text: 'Valores de exemplo, editáveis. Aplicam-se aos novos serviços; os serviços existentes mantêm os valores registados.' }),
    el('div', { style: { marginTop: '8px' } },
      fields.map(([key, label]) => {
        const input = el('input', {
          type: 'text', inputmode: 'decimal', value: centsToInput(state.settings[key]),
          'aria-label': label, id: `rate-${key}`
        });
        inputs.set(key, input);
        return el('div', { class: 'rate-row' }, el('label', { for: input.id, text: label }), input);
      })
    ),
    error,
    el('div', { class: 'actions' },
      el('button', {
        class: 'btn btn--primary', type: 'button', text: 'Guardar valores',
        onclick: async () => {
          error.textContent = '';
          const next = {};
          for (const [key] of fields) {
            const cents = parseMoneyToCents(inputs.get(key).value);
            if (cents === null) {
              error.textContent = 'Um dos valores é inválido. Use, por exemplo, 15,00.';
              return;
            }
            next[key] = cents;
          }
          try {
            await actions.saveRates(next);
            showToast(`Valores guardados (${formatEuro(next.hourCents)}/hora).`);
            actions.refresh();
          } catch {
            error.textContent = 'Não foi possível guardar os valores.';
          }
        }
      })
    )
  );
  return content;
}

function appearanceCard(state, actions) {
  const modes = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']];
  return el('div', { class: 'card' },
    el('p', { class: 'card__title', text: 'Aparência' }),
    el('div', { class: 'segmented', role: 'group', 'aria-label': 'Tema' },
      modes.map(([value, label]) => el('button', {
        type: 'button', text: label, 'aria-pressed': state.theme === value ? 'true' : 'false',
        onclick: () => actions.setTheme(value)
      }))
    )
  );
}

function backupCard(state, actions) {
  const last = state.meta.lastExportAt;
  const days = last ? daysSince(last.slice(0, 10)) : null;
  const stale = !last || (days !== null && days > 30);
  return el('div', { class: 'card' },
    el('p', { class: 'card__title', text: 'Cópia de segurança' }),
    el('p', { class: 'card__hint' },
      last
        ? `Última exportação: ${longDatePT(last.slice(0, 10))} (${relativeDaysText(last.slice(0, 10))}).`
        : 'Ainda não foi criada nenhuma cópia de segurança.'
    ),
    stale ? el('div', { class: 'help-note', style: { marginTop: '10px' } },
      icon('alert', 16), ' Não existe uma cópia recente. Exporte agora para proteger os seus registos.'
    ) : null,
    el('div', { class: 'actions actions--stack', style: { marginTop: '12px' } },
      el('button', {
        class: 'btn btn--primary', type: 'button',
        onclick: async (event) => {
          const button = event.currentTarget;
          button.disabled = true;
          try {
            await actions.exportBackup();
            showToast('Cópia de segurança criada.');
            actions.refresh();
          } catch {
            showToast('Não foi possível criar a cópia de segurança.', 'error');
          } finally {
            button.disabled = false;
          }
        }
      }, icon('download', 18), 'Criar cópia de segurança'),
      el('button', {
        class: 'btn btn--ghost', type: 'button',
        onclick: () => openImportFlow({ actions })
      }, icon('download', 18), 'Importar backup'),
      el('button', { class: 'btn btn--outline', type: 'button', text: 'Como guardar e recuperar', onclick: openBackupHelp })
    ),
    el('p', { class: 'form-note', style: { marginTop: '10px' } },
      'O ficheiro é criado no dispositivo. Guardá-lo na cloud depende do serviço que escolher. ',
      'Eliminar a aplicação ou limpar os dados do browser pode provocar perda de informação.'
    )
  );
}

function dataCard(state, actions) {
  const counts = countByStatus(state.services);
  const storageLine = el('div', { class: 'kv-list', style: { marginTop: '12px' } },
    el('div', null, el('dt', { text: 'Serviços guardados' }), el('dd', { text: String(counts.total) })),
    el('div', null, el('dt', { text: 'Concluídos' }), el('dd', { text: String(counts.concluido) })),
    el('div', null, el('dt', { text: 'Por concluir' }), el('dd', { text: String(counts.por_concluir) })),
    el('div', null, el('dt', { text: 'Armazenamento usado' }), el('dd', { text: '…', dataset: { storage: 'usage' } }))
  );
  actions.storageInfo().then((info) => {
    const usage = storageLine.querySelector('[data-storage="usage"]');
    if (!usage) return;
    usage.textContent = `${formatBytes(info.usage)} de ${formatBytes(info.quota)}`;
  }).catch(() => null);

  return el('div', { class: 'card' },
    el('p', { class: 'card__title', text: 'Dados no dispositivo' }),
    el('p', { class: 'card__hint', text: 'Sem contas, sem sincronização e sem analytics. Os dados ficam apenas neste dispositivo.' }),
    storageLine,
    el('div', { class: 'actions actions--stack', style: { marginTop: '12px' } },
      el('button', {
        class: 'btn btn--ghost', type: 'button', text: 'Pedir armazenamento persistente',
        onclick: async () => {
          const granted = await actions.requestPersistence();
          showToast(granted
            ? 'O browser aceitou proteger o armazenamento.'
            : 'O browser não garantiu persistência. Exporte backups com regularidade.', granted ? 'ok' : 'error');
          actions.refresh();
        }
      })
    ),
    el('p', { class: 'form-note', style: { marginTop: '8px' } },
      'Nenhum browser garante persistência absoluta do armazenamento local.'
    )
  );
}

function aboutCard(state) {
  const online = navigator.onLine;
  return el('div', { class: 'about' },
    el('p', null, el('b', { text: 'Agenda de Serviços' }), el('br'), `Versão ${APP_VERSION}`),
    el('p', { text: online ? 'Ligado à Internet · a aplicação funciona também offline' : 'Offline · a aplicação continua a funcionar' }),
    el('p', { text: 'Documento de organização pessoal. Não é software de faturação ou contabilidade.' })
  );
}

export function renderDefinicoes(state, actions) {
  return el('div', null,
    ownerCard(state, actions),
    licenseCard(state, actions),
    ratesCard(state, actions),
    appearanceCard(state, actions),
    backupCard(state, actions),
    dataCard(state, actions),
    aboutCard(state)
  );
}
