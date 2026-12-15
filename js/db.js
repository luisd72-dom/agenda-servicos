const DB_NAME = 'agenda-servicos';
const DB_VERSION = 1;
export const STORES = Object.freeze({ services: 'services', settings: 'settings', meta: 'meta' });

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.services)) {
        const store = db.createObjectStore(STORES.services, { keyPath: 'id' });
        store.createIndex('date', 'date', { unique: false });
        store.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Falha ao abrir a base de dados.'));
    request.onblocked = () => reject(new Error('A base de dados está bloqueada por outra janela.'));
  });
  return dbPromise;
}

export function requestAsPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Falha na transação.'));
    tx.onabort = () => reject(tx.error || new Error('Transação cancelada.'));
  });
}

export async function getAll(storeName) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readonly');
  return requestAsPromise(tx.objectStore(storeName).getAll());
}

export async function put(storeName, value) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(value);
  await transactionDone(tx);
}

export async function remove(storeName, key) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(key);
  await transactionDone(tx);
}

export async function putMany(storeName, values) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const value of values) store.put(value);
  await transactionDone(tx);
}

export async function replaceAll({ services, settings, meta }) {
  const db = await openDB();
  const tx = db.transaction([STORES.services, STORES.settings, STORES.meta], 'readwrite');
  const servicesStore = tx.objectStore(STORES.services);
  servicesStore.clear();
  for (const service of services) servicesStore.put(service);
  if (settings) tx.objectStore(STORES.settings).put({ key: 'app', value: settings });
  if (meta) tx.objectStore(STORES.meta).put({ key: 'meta', value: meta });
  await transactionDone(tx);
}

export async function mergeServices(incoming, existing) {
  const byId = new Map(existing.map((s) => [s.id, s]));
  const toWrite = [];
  for (const candidate of incoming) {
    const current = byId.get(candidate.id);
    if (!current) {
      toWrite.push(candidate);
      continue;
    }
    const candidateTime = Date.parse(candidate.updatedAt) || 0;
    const currentTime = Date.parse(current.updatedAt) || 0;
    if (candidateTime > currentTime) toWrite.push(candidate);
  }
  if (toWrite.length) await putMany(STORES.services, toWrite);
  return toWrite.length;
}
