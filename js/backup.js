import { APP_VERSION, sanitizeService, sanitizeSettings, computeServiceTotals, STATUS } from './domain.js';
import { isValidISO } from './dates.js';

export const BACKUP_FORMAT = 'agenda-servicos-backup';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const MAX_SERVICES = 20000;
const MAX_CODE_LENGTH = 4096;

export function backupFilename(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Agenda_Backup_${y}-${m}-${d}.json`;
}

export function buildBackup({ services, settings, meta, license = null }) {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    counts: { services: services.length },
    lastExportAt: meta?.lastExportAt || null,
    license: license || null,
    data: { services, settings }
  };
}

function sanitizeLicense(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const code = typeof raw.code === 'string' ? raw.code.trim() : '';
  if (!code || code.length > MAX_CODE_LENGTH) return null;
  const kind = raw.kind === 'demo' || raw.kind === 'unlock' ? raw.kind : null;
  const dateOnly = (value) => (typeof value === 'string' && isValidISO(value) ? value : null);
  const stamp = (value) => (typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? value : null);
  return {
    code,
    kind,
    issuedAt: dateOnly(raw.issuedAt),
    activatedAt: stamp(raw.activatedAt),
    expiresAt: dateOnly(raw.expiresAt)
  };
}

export function serializeBackup(backup) {
  return JSON.stringify(backup, null, 2);
}

function fail(message) {
  const error = new Error(message);
  error.name = 'BackupError';
  throw error;
}

function describePreview(services, settings) {
  const counts = { total: services.length, concluded: 0, pending: 0, scheduled: 0, cancelled: 0 };
  let minDate = null;
  let maxDate = null;
  let concludedCents = 0;
  for (const service of services) {
    if (service.status === STATUS.CONCLUIDO) {
      counts.concluded += 1;
      concludedCents += computeServiceTotals(service).totalCents;
    } else if (service.status === STATUS.POR_CONCLUIR) counts.pending += 1;
    else if (service.status === STATUS.AGENDADO) counts.scheduled += 1;
    else counts.cancelled += 1;
    if (!minDate || service.date < minDate) minDate = service.date;
    if (!maxDate || service.date > maxDate) maxDate = service.date;
  }
  return { counts, minDate, maxDate, concludedCents, settings };
}

export function parseBackup(text, byteLength = 0) {
  if (byteLength > MAX_BACKUP_BYTES) fail('O ficheiro é demasiado grande para ser um backup válido.');
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    fail('O ficheiro não contém JSON válido.');
  }
  if (!raw || typeof raw !== 'object') fail('Estrutura de backup desconhecida.');
  if (raw.format !== BACKUP_FORMAT) fail('Este ficheiro não é um backup da Agenda de Serviços.');
  const version = Number(raw.formatVersion);
  if (!Number.isInteger(version) || version < 1) fail('Versão de backup inválida.');
  if (version > BACKUP_VERSION) fail('O backup foi criado por uma versão mais recente da aplicação.');
  if (!Array.isArray(raw.data?.services)) fail('O backup não contém a lista de serviços.');
  if (raw.data.services.length > MAX_SERVICES) fail('O backup contém demasiados serviços.');
  const seen = new Set();
  let duplicates = 0;
  const services = raw.data.services.map((entry, index) => {
    let clean;
    try {
      clean = sanitizeService(entry);
    } catch (error) {
      fail(`Serviço ${index + 1} inválido: ${error.message}`);
    }
    if (seen.has(clean.id)) duplicates += 1;
    seen.add(clean.id);
    return clean;
  });
  const settings = sanitizeSettings(raw.data.settings);
  return {
    services,
    settings,
    license: sanitizeLicense(raw.license),
    source: { appVersion: raw.appVersion || 'desconhecida', exportedAt: raw.exportedAt || null, version },
    duplicates,
    preview: describePreview(services, settings)
  };
}
