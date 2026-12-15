export const REQUEST_FORMAT = 'agenda-servicos-pedido';
export const REQUEST_VERSION = 1;

const DEVICE_HEX = /^[A-F0-9]{12}$/;
const DISPLAYED_DEVICE = /([0-9A-F]{4})[-\s]?([0-9A-F]{4})[-\s]?([0-9A-F]{4})/i;
const RAW_DEVICE = /\b([0-9A-F]{12})\b/i;

export function normalizeDeviceId(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

export function buildLicenseRequest({ deviceId, name = '', appVersion = '', now = new Date() }) {
  const device = normalizeDeviceId(deviceId);
  if (!DEVICE_HEX.test(device)) throw new Error('Identificador de dispositivo inválido.');
  return {
    format: REQUEST_FORMAT,
    version: REQUEST_VERSION,
    deviceId: device,
    name: String(name || '').trim().slice(0, 80),
    appVersion: String(appVersion || '').trim().slice(0, 20),
    createdAt: now.toISOString()
  };
}

export function serializeLicenseRequest(request) {
  return JSON.stringify(request, null, 2);
}

export function requestFilename(deviceId) {
  return `Agenda_Pedido_${normalizeDeviceId(deviceId)}.json`;
}

function sanitizeRequest(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('O conteúdo do pedido não é válido.');
  if (raw.format !== REQUEST_FORMAT) throw new Error('Este ficheiro não é um pedido de licença da Agenda de Serviços.');
  const version = Number(raw.version);
  if (!Number.isInteger(version) || version < 1) throw new Error('Versão do pedido inválida.');
  if (version > REQUEST_VERSION) throw new Error('O pedido foi criado por uma versão mais recente da aplicação.');
  const deviceId = normalizeDeviceId(raw.deviceId);
  if (!DEVICE_HEX.test(deviceId)) throw new Error('O pedido não contém um identificador de dispositivo válido.');
  const createdAt = typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
    ? raw.createdAt : null;
  return {
    deviceId,
    name: String(raw.name || '').trim().slice(0, 80),
    appVersion: String(raw.appVersion || '').trim().slice(0, 20),
    createdAt,
    source: 'ficheiro'
  };
}

function deviceFromText(text) {
  const displayed = text.match(DISPLAYED_DEVICE);
  if (displayed) return `${displayed[1]}${displayed[2]}${displayed[3]}`.toUpperCase();
  const raw = text.match(RAW_DEVICE);
  return raw ? raw[1].toUpperCase() : null;
}

export function parseLicenseRequest(input) {
  if (input && typeof input === 'object') return sanitizeRequest(input);
  const text = String(input || '').trim();
  if (!text) throw new Error('Cole o pedido recebido ou escolha o ficheiro.');
  if (text.startsWith('{')) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new Error('O ficheiro JSON do pedido está corrompido.');
    }
    return sanitizeRequest(raw);
  }
  const deviceId = deviceFromText(text);
  if (!deviceId) throw new Error('Não foi encontrado um identificador de dispositivo no texto.');
  return { deviceId, name: '', appVersion: '', createdAt: null, source: 'texto' };
}
