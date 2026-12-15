import * as db from './db.js';
import { DEFAULT_SETTINGS, sanitizeSettings, sortServices, APP_VERSION } from './domain.js';

const META_KEY = 'meta';

async function readMeta() {
  const rows = await db.getAll(db.STORES.meta);
  return rows.find((row) => row.key === META_KEY)?.value || null;
}

export async function ensureMeta() {
  let meta = await readMeta();
  if (!meta) {
    meta = { schemaVersion: 1, createdAt: new Date().toISOString(), lastExportAt: null };
    await db.put(db.STORES.meta, { key: META_KEY, value: meta });
  }
  return meta;
}

export async function loadState() {
  const [serviceRows, settingsRows, meta] = await Promise.all([
    db.getAll(db.STORES.services),
    db.getAll(db.STORES.settings),
    ensureMeta()
  ]);
  const rawSettings = settingsRows.find((row) => row.key === 'app')?.value;
  const settings = { ...DEFAULT_SETTINGS, ...sanitizeSettings(rawSettings) };
  return { services: serviceRows.sort(sortServices), settings, meta };
}

export async function saveSettings(settings) {
  const clean = sanitizeSettings(settings);
  await db.put(db.STORES.settings, { key: 'app', value: clean });
  return clean;
}

export async function saveService(service) {
  const record = { ...service, updatedAt: new Date().toISOString() };
  await db.put(db.STORES.services, record);
  return record;
}

export async function deleteService(id) {
  await db.remove(db.STORES.services, id);
}

export async function updateMeta(patch) {
  const meta = await ensureMeta();
  const next = { ...meta, ...patch };
  await db.put(db.STORES.meta, { key: META_KEY, value: next });
  return next;
}

export async function replaceServices(services) {
  const dbHandle = await db.openDB();
  const tx = dbHandle.transaction(db.STORES.services, 'readwrite');
  const store = tx.objectStore(db.STORES.services);
  store.clear();
  for (const service of services) store.put(service);
  await db.transactionDone(tx);
}

export async function replaceEverything({ services, settings, meta }) {
  await db.replaceAll({ services, settings, meta });
}

export async function mergeImported(incoming, existing) {
  return db.mergeServices(incoming, existing);
}

export async function storageInfo() {
  if (!navigator.storage) return { usage: null, quota: null, persisted: false };
  const estimate = await navigator.storage.estimate().catch(() => null);
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
  return { usage: estimate?.usage ?? null, quota: estimate?.quota ?? null, persisted };
}

export async function requestPersistence() {
  if (navigator.storage?.persist) return navigator.storage.persist();
  return false;
}

export function currentMetaInfo() {
  return { appVersion: APP_VERSION };
}
