import { PUBLIC_JWK } from './license-key.js';
import { parseISO } from './dates.js';

export const CODE_PREFIX = 'AGS1';
export const THRESHOLDS = [30, 15, 7, 2, 1];
export const PLANS = ['demo', 'annual', 'unlimited'];
const DAY_MS = 86400000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function isUnlimitedExpiry(expISO) {
  const parsed = parseISO(expISO);
  return Boolean(parsed && parsed.y >= 9000);
}

function resolvePlan(payload) {
  if (payload.plan === 'unlimited' || isUnlimitedExpiry(payload.exp)) return 'unlimited';
  if (payload.plan === 'demo' || payload.plan === 'annual') return payload.plan;
  return payload.k === 'demo' ? 'demo' : 'unlock';
}

function decodeBase64Url(text) {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function normalizeDevice(id) {
  return String(id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function displayDevice(id) {
  return normalizeDevice(id).replace(/(.{4})(?=.)/g, '$1-');
}

export async function verifyCode(code, { jwk = PUBLIC_JWK, subtle = globalThis.crypto?.subtle } = {}) {
  const parts = String(code || '').trim().split('.');
  if (parts.length !== 3 || parts[0] !== CODE_PREFIX) return { valid: false, reason: 'format' };
  let payload;
  let signature;
  try {
    payload = JSON.parse(decoder.decode(decodeBase64Url(parts[1])));
    signature = decodeBase64Url(parts[2]);
  } catch {
    return { valid: false, reason: 'format' };
  }
  const wellFormed = payload && payload.v === 1
    && (payload.k === 'demo' || payload.k === 'unlock')
    && parseISO(payload.exp) !== null
    && (!payload.plan || PLANS.includes(payload.plan))
    && (!payload.iat || parseISO(payload.iat) !== null)
    && (!payload.dev || typeof payload.dev === 'string');
  if (!wellFormed) return { valid: false, reason: 'payload' };
  if (!subtle) return { valid: false, reason: 'unsupported' };
  try {
    const key = await subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const valid = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, encoder.encode(parts[1]));
    return valid ? { valid: true, payload } : { valid: false, reason: 'signature' };
  } catch {
    return { valid: false, reason: 'signature' };
  }
}

export function expiryEndMs(expISO) {
  const parsed = parseISO(expISO);
  return parsed ? new Date(parsed.y, parsed.m - 1, parsed.d + 1).getTime() : 0;
}

export function daysLeftAt(expISO, now) {
  const end = expiryEndMs(expISO);
  return end > now ? Math.ceil((end - now) / DAY_MS) : 0;
}

export function evaluateCode(payload, { now, deviceId }) {
  const plan = resolvePlan(payload);
  const base = {
    active: false,
    reason: null,
    kind: payload.k === 'demo' ? 'demo' : 'unlock',
    plan,
    unlimited: plan === 'unlimited',
    daysLeft: 0,
    issuedAt: typeof payload.iat === 'string' ? payload.iat : null,
    expiresAt: payload.exp,
    deviceBound: Boolean(payload.dev),
    subject: typeof payload.sub === 'string' ? payload.sub : ''
  };
  if (payload.dev && normalizeDevice(payload.dev) !== normalizeDevice(deviceId)) {
    return { ...base, reason: 'device' };
  }
  const daysLeft = daysLeftAt(payload.exp, now);
  if (daysLeft <= 0) return { ...base, reason: 'expired' };
  return { ...base, active: true, daysLeft };
}
