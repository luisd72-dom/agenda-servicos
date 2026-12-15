import { el } from './dom.js';
import { openSheet } from './sheet.js';

function steps(items) {
  return el('ol', { class: 'help-steps' }, items.map((item) => el('li', null, item)));
}
function strong(text) {
  return el('b', { text });
}

export function openBackupHelp() {
  const content = el('div', null,
    el('p', { class: 'help-note' },
      'A cópia de segurança é um ficheiro JSON com todos os serviços, despesas, estados e definições. ',
      'É criada no telemóvel e guardada onde o utilizador decidir. A aplicação não envia nada para servidores.'
    ),
    el('h3', { text: '1. Criar a cópia' }),
    steps([
      el('span', null, 'Abra ', strong('Definições'), ' → ', strong('Criar cópia de segurança'), '.'),
      el('span', null, 'Escolha ', strong('Guardar ficheiro'), ' (Android) ou ', strong('Guardar em Ficheiros'), ' (iPhone), ou use a partilha do sistema.')
    ]),
    el('h3', { text: '2. Guardar o ficheiro no telemóvel' }),
    steps([
      el('span', null, strong('Android: '), 'o ficheiro fica na pasta Transferências/Downloads. Pode movê-lo na app Ficheiros.'),
      el('span', null, strong('iPhone: '), 'na folha de partilha toque em Ficheiros e escolha uma pasta, por exemplo «No meu iPhone».')
    ]),
    el('h3', { text: '3. Guardar no Google Drive' }),
    steps([
      el('span', null, 'Android: na partilha, escolha o Drive e a pasta pretendida.'),
      el('span', null, 'iPhone: abra a app Drive → + → Carregar → Ficheiros → selecione o backup.')
    ]),
    el('h3', { text: '4. Guardar no iCloud Drive' }),
    steps([
      el('span', null, 'iPhone: na partilha, toque em Ficheiros → iCloud Drive → pasta pretendida.'),
      el('span', null, 'Android: abra o iCloud no browser (icloud.com) e carregue o ficheiro.')
    ]),
    el('h3', { text: '5. Outro serviço de armazenamento' }),
    steps([
      el('span', null, 'Pode enviar o ficheiro para si mesmo por email, WhatsApp ou outra aplicação de armazenamento. '),
      el('span', null, 'Nesse caso o ficheiro sai do dispositivo através dessa aplicação externa.')
    ]),
    el('h3', { text: '6. Recuperar os dados' }),
    steps([
      el('span', null, 'Abra ', strong('Definições'), ' → ', strong('Importar backup'), '.'),
      el('span', null, 'Escolha o ficheiro. A aplicação valida o formato, a versão e a integridade e mostra um resumo.'),
      el('span', null, 'Escolha ', strong('Substituir'), ' (apaga os dados atuais e usa o backup) ou ', strong('Combinar'), ' (mantém os atuais e adiciona/atualiza serviços).'),
      el('span', null, 'Se o ficheiro incluir licença, ela é validada para este dispositivo e restaurada com as datas originais; nunca encurta uma licença atual com validade superior.'),
      el('span', null, 'Confirme a operação. Pode antes descarregar uma cópia dos dados atuais.')
    ]),
    el('h3', { text: '7. Mudar para um novo telemóvel' }),
    steps([
      el('span', null, 'Guarde o backup no novo telemóvel (Drive, iCloud, email, etc.).'),
      el('span', null, 'Instale e abra a aplicação, e importe o backup antes de criar novos serviços.'),
      el('span', null, 'Confirme os totais do mês no Acumulado.')
    ]),
    el('p', { class: 'help-note', style: { marginTop: '14px' } },
      strong('Importante: '),
      'eliminar a aplicação, limpar os dados do browser ou perder o telemóvel pode provocar perda de informação. ',
      'O armazenamento de uma PWA não oferece garantia absoluta de persistência. Exporte com regularidade. ',
      'Exportar não confirma que o ficheiro ficou guardado na cloud.'
    )
  );
  openSheet({ title: 'Como guardar e recuperar', content });
}
