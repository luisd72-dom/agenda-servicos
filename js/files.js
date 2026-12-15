function nativeBridge() {
  return typeof window !== 'undefined' && window.AgendaAndroid ? window.AgendaAndroid : null;
}

function toBase64(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  const step = 0x8000;
  for (let index = 0; index < data.length; index += step) {
    binary += String.fromCharCode.apply(null, data.subarray(index, index + step));
  }
  return btoa(binary);
}

export function isNativeApp() {
  return Boolean(nativeBridge());
}

export async function downloadBlob(blob, filename) {
  const bridge = nativeBridge();
  if (bridge && typeof bridge.saveBase64 === 'function') {
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      return Boolean(bridge.saveBase64(filename, blob.type || 'application/octet-stream', toBase64(bytes)));
    } catch {
      return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

export function downloadBytes(bytes, filename, type = 'application/octet-stream') {
  return downloadBlob(new Blob([bytes], { type }), filename);
}

export function downloadText(text, filename, type = 'application/json') {
  return downloadBlob(new Blob([text], { type: `${type};charset=utf-8` }), filename);
}

export function canShareFiles() {
  const bridge = nativeBridge();
  if (bridge && typeof bridge.shareBase64 === 'function') return true;
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareFile({ bytes, filename, type, title, text }) {
  const bridge = nativeBridge();
  if (bridge && typeof bridge.shareBase64 === 'function') {
    try {
      return Boolean(bridge.shareBase64(filename, type, toBase64(bytes), title || '', text || ''));
    } catch {
      return false;
    }
  }
  if (!canShareFiles()) return false;
  const file = new File([bytes], filename, { type });
  if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], title, text });
    return true;
  } catch (error) {
    if (error?.name === 'AbortError') return true;
    return false;
  }
}

export function formatBytes(size) {
  if (size === null || size === undefined) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
