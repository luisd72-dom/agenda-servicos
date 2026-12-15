import { isValidISO } from './dates.js';
import { minutesValueCents } from './money.js';

export const APP_VERSION = '1.3.1';

export const STATUS = Object.freeze({
  AGENDADO: 'agendado',
  POR_CONCLUIR: 'por_concluir',
  CONCLUIDO: 'concluido',
  CANCELADO: 'cancelado'
});

export const STATUS_META = Object.freeze({
  [STATUS.AGENDADO]: { label: 'Agendado', tone: 'amber', mark: 'A' },
  [STATUS.POR_CONCLUIR]: { label: 'Por concluir', tone: 'blue', mark: 'P' },
  [STATUS.CONCLUIDO]: { label: 'Concluído', tone: 'green', mark: 'C' },
  [STATUS.CANCELADO]: { label: 'Cancelado', tone: 'gray', mark: 'X' }
});

export const SERVICE_STATUSES = Object.keys(STATUS_META);

// Valores de exemplo, editáveis nas Definições. Não são preços aprovados.
export const DEFAULT_SETTINGS = Object.freeze({
  hourCents: 1500,
  transferCents: 2000,
  mealCents: 1200,
  travelCents: 800,
  ownerName: ''
});

export const MAX_OWNER_NAME = 80;

export function newServiceId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `svc-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function nowISOString() {
  return new Date().toISOString();
}

export function createService({ date, name, contact = '', rates = DEFAULT_SETTINGS }) {
  const stamp = nowISOString();
  return {
    schema: 1,
    id: newServiceId(),
    date,
    name: String(name || '').trim(),
    contact: String(contact || '').trim(),
    status: STATUS.AGENDADO,
    expenses: { hoursMinutes: 0, transfers: 0, mealCents: 0, travelCents: 0 },
    rates: { hourCents: Number(rates.hourCents) || 0, transferCents: Number(rates.transferCents) || 0 },
    createdAt: stamp,
    updatedAt: stamp,
    completedAt: null,
    cancelledAt: null
  };
}

export function computeServiceTotals(service) {
  const exp = service?.expenses || {};
  const rates = service?.rates || {};
  const hoursMinutes = Math.max(0, Math.round(Number(exp.hoursMinutes) || 0));
  const transfers = Math.max(0, Math.round(Number(exp.transfers) || 0));
  const mealCents = Math.max(0, Math.round(Number(exp.mealCents) || 0));
  const travelCents = Math.max(0, Math.round(Number(exp.travelCents) || 0));
  const hoursCents = minutesValueCents(hoursMinutes, rates.hourCents);
  const transfersCents = transfers * Math.max(0, Math.round(Number(rates.transferCents) || 0));
  return {
    hoursMinutes,
    transfers,
    mealCents,
    travelCents,
    hoursCents,
    transfersCents,
    totalCents: hoursCents + transfersCents + mealCents + travelCents
  };
}

export function hasAnyExpense(service) {
  const exp = service?.expenses || {};
  return Boolean(exp.hoursMinutes || exp.transfers || exp.mealCents || exp.travelCents);
}

export function isConcluded(service) {
  return service?.status === STATUS.CONCLUIDO;
}

export function validateServiceName(name) {
  const value = String(name || '').trim();
  if (!value) return 'Indique um nome ou referência para o serviço.';
  if (value.length > 80) return 'O nome deve ter no máximo 80 caracteres.';
  return null;
}

export function validateContact(contact) {
  const value = String(contact || '').trim();
  if (!value) return null;
  if (value.length > 40) return 'O contacto deve ter no máximo 40 caracteres.';
  if (!/^[0-9+\s().-]+$/.test(value)) return 'O contacto só pode conter números e os símbolos + - ( ) .';
  return null;
}

const MAX_CENTS = 100000000; // 1.000.000,00 €
const MAX_MINUTES = 100000;

function asCents(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 0 || n > MAX_CENTS) return null;
  return n;
}

export function sanitizeService(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Serviço inválido.');
  if (!isValidISO(raw.date)) throw new Error('Data inválida num serviço.');
  const nameError = validateServiceName(raw.name);
  if (nameError) throw new Error(nameError);
  const contact = String(raw.contact || '').trim();
  const contactError = validateContact(contact);
  if (contactError) throw new Error(contactError);
  if (!SERVICE_STATUSES.includes(raw.status)) throw new Error('Estado inválido num serviço.');
  const exp = raw.expenses || {};
  const rates = raw.rates || {};
  const hoursMinutes = Math.round(Number(exp.hoursMinutes));
  const transfers = Math.round(Number(exp.transfers));
  if (!Number.isFinite(hoursMinutes) || hoursMinutes < 0 || hoursMinutes > MAX_MINUTES) {
    throw new Error('Horas extra inválidas num serviço.');
  }
  if (!Number.isFinite(transfers) || transfers < 0 || transfers > 10000) {
    throw new Error('Transfers extra inválidos num serviço.');
  }
  const mealCents = asCents(exp.mealCents);
  const travelCents = asCents(exp.travelCents);
  const hourCents = asCents(rates.hourCents);
  const transferCents = asCents(rates.transferCents);
  if ([mealCents, travelCents, hourCents, transferCents].some((v) => v === null)) {
    throw new Error('Valores monetários inválidos num serviço.');
  }
  return {
    schema: 1,
    id: raw.id && typeof raw.id === 'string' ? raw.id.slice(0, 64) : newServiceId(),
    date: raw.date,
    name: String(raw.name).trim().slice(0, 80),
    contact: contact.slice(0, 40),
    status: raw.status,
    expenses: { hoursMinutes, transfers, mealCents, travelCents },
    rates: { hourCents, transferCents },
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowISOString(),
    completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : null,
    cancelledAt: typeof raw.cancelledAt === 'string' ? raw.cancelledAt : null
  };
}

export function sanitizeSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const pick = (key) => {
    const cents = Math.round(Number(source[key]));
    return Number.isFinite(cents) && cents >= 0 && cents <= MAX_CENTS
      ? cents
      : DEFAULT_SETTINGS[key];
  };
  const ownerName = typeof source.ownerName === 'string'
    ? source.ownerName.replace(/\s+/g, ' ').trim().slice(0, MAX_OWNER_NAME)
    : '';
  return {
    hourCents: pick('hourCents'),
    transferCents: pick('transferCents'),
    mealCents: pick('mealCents'),
    travelCents: pick('travelCents'),
    ownerName
  };
}

export function sortServices(a, b) {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return String(a.createdAt).localeCompare(String(b.createdAt));
}
