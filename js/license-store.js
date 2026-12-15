const KEYS = {
  code: 'agenda-license-code',
  device: 'agenda-license-device',
  demo: 'agenda-license-demo-used',
  activated: 'agenda-license-activated',
  lastSeen: 'agenda-license-last-seen',
  notices: 'agenda-license-notices',
  lockNotice: 'agenda-license-lock-notice'
};
const memory = new Map();

function read(key) {
  try { return localStorage.getItem(key); } catch { return memory.has(key) ? memory.get(key) : null; }
}

function write(key, value) {
  try { localStorage.setItem(key, value); } catch { memory.set(key, value); }
}

function erase(key) {
  try { localStorage.removeItem(key); } catch { memory.delete(key); }
}

function createDeviceId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function deviceId() {
  let id = read(KEYS.device);
  if (!id) {
    id = createDeviceId();
    write(KEYS.device, id);
  }
  return id;
}

export const getCode = () => read(KEYS.code);
export const getActivatedAt = () => read(KEYS.activated);
export const isDemoUsed = () => read(KEYS.demo) === '1';

export function setCode(code, activatedAt = null) {
  write(KEYS.code, code);
  const stamp = activatedAt && !Number.isNaN(Date.parse(activatedAt)) ? activatedAt : new Date().toISOString();
  write(KEYS.activated, stamp);
}

export function markDemoUsed() {
  write(KEYS.demo, '1');
}

export function readClock() {
  const raw = Date.now();
  const stored = Number(read(KEYS.lastSeen) || 0);
  let now = raw;
  let rollback = false;
  if (stored && raw < stored - 86400000) {
    now = stored;
    rollback = true;
  }
  if (now > stored) write(KEYS.lastSeen, String(now));
  return { now, rollback };
}

function noticeMap() {
  try { return JSON.parse(read(KEYS.notices) || '{}'); } catch { return {}; }
}

export function noticeSeen(key) {
  return Boolean(noticeMap()[key]);
}

export function markNotice(key) {
  const map = noticeMap();
  map[key] = new Date().toISOString();
  write(KEYS.notices, JSON.stringify(map));
}

export function clearNotices() {
  erase(KEYS.notices);
}

export const lockNoticeOn = (day) => read(KEYS.lockNotice) === day;
export const markLockNotice = (day) => write(KEYS.lockNotice, day);
