import { LICENSING_ENABLED } from './license-key.js';
import { evaluateCode, verifyCode, normalizeDevice, displayDevice, daysLeftAt, THRESHOLDS } from './license.js';
import { todayISO } from './dates.js';
import * as store from './license-store.js';

const EMPTY_STATUS = {
  active: false, reason: null, kind: null, plan: null, unlimited: false, daysLeft: 0, issuedAt: null, expiresAt: null,
  activatedAt: null, deviceBound: false, subject: ''
};

export const license = {
  enabled: LICENSING_ENABLED,
  loaded: false,
  active: !LICENSING_ENABLED,
  status: { ...EMPTY_STATUS, active: !LICENSING_ENABLED },
  deviceId: '',
  demoUsed: false
};

export const isWriteAllowed = () => {
  if (!LICENSING_ENABLED) return true;
  if (!license.active) return false;
  return daysLeftAt(license.status.expiresAt, Date.now()) > 0;
};
export const deviceLabel = () => displayDevice(license.deviceId || store.deviceId());

export async function initLicense() {
  license.deviceId = store.deviceId();
  license.demoUsed = store.isDemoUsed();
  license.loaded = true;
  if (!LICENSING_ENABLED) {
    license.active = true;
    return license;
  }
  const code = store.getCode();
  const { now, rollback } = store.readClock();
  if (!code) {
    license.status = { ...EMPTY_STATUS, reason: 'missing' };
    license.active = false;
    return license;
  }
  const result = await verifyCode(code);
  if (!result.valid) {
    license.status = { ...EMPTY_STATUS, reason: 'invalid' };
    license.active = false;
    return license;
  }
  const status = {
    ...evaluateCode(result.payload, { now, deviceId: license.deviceId }),
    activatedAt: store.getActivatedAt() || null
  };
  license.status = rollback ? { ...status, clockWarning: true } : status;
  license.active = status.active;
  return license;
}

export async function activateLicense(rawCode) {
  if (!LICENSING_ENABLED) throw new Error('O licenciamento não está ativo nesta versão.');
  const code = String(rawCode || '').trim();
  const result = await verifyCode(code);
  if (!result.valid) {
    throw new Error(result.reason === 'signature'
      ? 'Código inválido ou alterado. Confirme que copiou o código completo.'
      : 'Código inválido. Confirme que copiou o código completo.');
  }
  const payload = result.payload;
  if (payload.dev && normalizeDevice(payload.dev) !== normalizeDevice(store.deviceId())) {
    throw new Error('Este código está reservado a outro dispositivo.');
  }
  const { now } = store.readClock();
  const status = evaluateCode(payload, { now, deviceId: store.deviceId() });
  if (!status.active) throw new Error('Este código já expirou.');
  if (license.active && status.expiresAt < license.status.expiresAt) {
    throw new Error('O código atual é válido por mais tempo do que este. Guarde este para a renovação.');
  }
  store.setCode(code);
  store.clearNotices();
  if (payload.k === 'demo') store.markDemoUsed();
  await initLicense();
  return license.status;
}

export function licenseBackup() {
  if (!LICENSING_ENABLED) return null;
  const code = store.getCode();
  if (!code) return null;
  return {
    code,
    kind: license.status.kind || null,
    issuedAt: license.status.issuedAt || null,
    activatedAt: store.getActivatedAt() || null,
    expiresAt: license.status.expiresAt || null
  };
}

export async function inspectLicenseBackup(block) {
  if (!LICENSING_ENABLED || !block || typeof block !== 'object' || typeof block.code !== 'string' || !block.code.trim()) {
    return { ok: false, reason: 'none' };
  }
  const result = await verifyCode(block.code);
  if (!result.valid) return { ok: false, reason: 'invalid' };
  const payload = result.payload;
  if (payload.dev && normalizeDevice(payload.dev) !== normalizeDevice(store.deviceId())) {
    return { ok: false, reason: 'device' };
  }
  const { now } = store.readClock();
  const status = evaluateCode(payload, { now, deviceId: store.deviceId() });
  if (!status.active) return { ok: false, reason: 'expired', status };
  return { ok: true, payload, status };
}

export async function applyLicenseBackup(block, inspected = null) {
  const inspection = inspected || await inspectLicenseBackup(block);
  if (!inspection.ok) return { restored: false, reason: inspection.reason, status: inspection.status || null };
  if (license.active && license.status.expiresAt >= inspection.status.expiresAt) {
    return { restored: false, reason: 'current', status: license.status };
  }
  store.setCode(block.code, block.activatedAt);
  if (inspection.payload.k === 'demo') store.markDemoUsed();
  await initLicense();
  return { restored: true, status: license.status };
}

export function pendingNotice() {
  if (!LICENSING_ENABLED || !license.active) return null;
  const { daysLeft, expiresAt, kind } = license.status;
  for (const threshold of [...THRESHOLDS].sort((a, b) => a - b)) {
    if (daysLeft <= threshold && !store.noticeSeen(`${expiresAt}:${threshold}`)) {
      return { threshold, daysLeft, expiresAt, kind };
    }
  }
  return null;
}

export function markNotice(notice) {
  for (const threshold of THRESHOLDS) {
    if (threshold >= notice.threshold) store.markNotice(`${notice.expiresAt}:${threshold}`);
  }
}

export function inactiveNoticeDue() {
  if (!LICENSING_ENABLED || license.active) return null;
  const day = todayISO();
  if (store.lockNoticeOn(day)) return null;
  return { reason: license.status.reason, kind: license.status.kind, expiresAt: license.status.expiresAt, day };
}

export function markInactiveNotice(notice) {
  store.markLockNotice(notice.day);
}
