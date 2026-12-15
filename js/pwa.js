let reloadAfterUpdate = false;

export function setupPwa({ onUpdateAvailable }) {
  if (typeof window !== 'undefined' && window.AgendaAndroid) return;
  if (!('serviceWorker' in navigator)) return;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadAfterUpdate) window.location.reload();
  });

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');
      const notify = (worker) => {
        if (worker && navigator.serviceWorker.controller) onUpdateAvailable(worker);
      };
      if (registration.waiting) notify(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed') notify(installing);
        });
      });
      const checkForUpdates = () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => null);
      };
      document.addEventListener('visibilitychange', checkForUpdates);
      setInterval(checkForUpdates, 60 * 60 * 1000);
    } catch {
      /* sem service worker; a aplicação continua a funcionar */
    }
  });
}

export function activateUpdate(worker) {
  if (!worker) return;
  reloadAfterUpdate = true;
  worker.postMessage({ type: 'SKIP_WAITING' });
}
