import * as repo from './repo.js';
import { buildBackup, serializeBackup, backupFilename } from './backup.js';
import { downloadText } from './files.js';
import { downloadReport, shareReport } from './pdf-actions.js';
import { isWriteAllowed, licenseBackup, inspectLicenseBackup, applyLicenseBackup } from './license-runtime.js';

async function prepareImport(parsed) {
  const inspection = await inspectLicenseBackup(parsed.license);
  if (!isWriteAllowed() && !inspection.ok) {
    throw new Error('Licença inativa: a importação está bloqueada. Este backup não contém uma licença válida para restaurar neste dispositivo.');
  }
  return inspection;
}

async function finishImport(parsed, inspection) {
  if (!inspection.ok) return null;
  return applyLicenseBackup(parsed.license, inspection);
}

export function createExtras({ state, refresh, applyTheme }) {
  return {
    downloadPdf: (kind) => downloadReport(kind, state),
    sharePdf: (kind) => shareReport(kind, state),
    async saveRates(rates) {
      const saved = await repo.saveSettings({ ...state.settings, ...rates });
      state.settings = saved;
    },
    setTheme(mode) {
      state.theme = mode;
      try {
        if (mode === 'auto') localStorage.removeItem('agenda-theme');
        else localStorage.setItem('agenda-theme', mode);
      } catch { /* preferência indisponível */ }
      applyTheme();
    },
    async exportBackup() {
      const backup = buildBackup({
        services: state.services, settings: state.settings, meta: state.meta, license: licenseBackup()
      });
      downloadText(serializeBackup(backup), backupFilename());
      state.meta = await repo.updateMeta({ lastExportAt: new Date().toISOString() });
    },
    async importReplace(parsed) {
      const inspection = await prepareImport(parsed);
      const meta = await repo.updateMeta({ lastImportAt: new Date().toISOString() });
      await repo.replaceEverything({ services: parsed.services, settings: parsed.settings, meta });
      const license = await finishImport(parsed, inspection);
      await refresh();
      return { license };
    },
    async importMerge(parsed) {
      const inspection = await prepareImport(parsed);
      const added = await repo.mergeImported(parsed.services, state.services);
      await repo.updateMeta({ lastImportAt: new Date().toISOString() });
      const license = await finishImport(parsed, inspection);
      await refresh();
      return { added, license };
    },
    storageInfo: () => repo.storageInfo(),
    requestPersistence: () => repo.requestPersistence()
  };
}
