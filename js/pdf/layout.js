// Shared layout primitives for the Agenda de Serviços PDF reports.
import { PdfWriter } from './writer.js';

export const M = 36;
const FOOTER_DEFAULT = 'Documento de organização pessoal e resumo de serviços realizados. ' +
  'Não constitui fatura, recibo ou documento contabilístico.';
export const C = {
  indigo: [0.263, 0.22, 0.792], ink: [0.12, 0.13, 0.2], gray: [0.42, 0.45, 0.52], line: [0.8, 0.82, 0.87],
  zebra: [0.965, 0.968, 0.978], soft: [0.94, 0.945, 0.985], white: [1, 1, 1]
};

const p2 = (n) => String(n).padStart(2, '0');

function stamp(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function wrap(doc, text, size, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${word}` : word;
    if (line && doc.textWidth(test, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawFooter(doc, page, total, footerText) {
  const w = doc.pageWidth;
  const h = doc.pageHeight;
  doc.line(M, h - 38, w - M, h - 38, { color: C.line, width: 0.5 });
  const lines = wrap(doc, footerText || FOOTER_DEFAULT, 7.5, w - 2 * M - 110);
  lines.slice(0, 2).forEach((text, i) => doc.text(text, { x: M, y: h - 29 + i * 9, size: 7.5, color: C.gray }));
  doc.text(`Página ${page} de ${total}`, { x: w - M, y: h - 29, size: 7.5, color: C.gray, align: 'right' });
}

export function drawHeader(doc, title, subtitle, generatedAt, ownerName) {
  doc.text('Agenda de Serviços', { x: M, y: 38, size: 8, color: C.gray });
  doc.text(`Gerado a ${stamp(generatedAt)}`, { x: doc.pageWidth - M, y: 38, size: 8, color: C.gray, align: 'right' });
  if (ownerName) {
    doc.text(`Preparado por: ${ownerName}`, {
      x: doc.pageWidth - M, y: 51, size: 9.5, color: C.ink, align: 'right',
      maxWidth: doc.pageWidth / 2 - M
    });
  }
  doc.text(title, { x: M, y: 66, size: 17, bold: true, color: C.ink });
  if (subtitle) doc.text(subtitle, { x: M, y: 84, size: 9.5, color: C.gray });
}

export function startDoc(orientation, title, subject, footerText) {
  const doc = new PdfWriter({ title, subject });
  doc.setFooter((w, i, n) => drawFooter(w, i + 1, n, footerText));
  doc.addPage(orientation);
  return doc;
}

export function tableRow(doc, y, cols, cells, opt = {}) {
  const h = opt.height ?? 17;
  const pad = opt.pad ?? 4;
  if (opt.fill) doc.rect(M, y, cols.reduce((s, c) => s + c[0], 0), h, { fill: opt.fill });
  let x = M;
  cols.forEach(([width, align], i) => {
    const sidePad = align === 'right' ? pad + 2 : pad;
    doc.text(cells[i] ?? '—', {
      x: align === 'right' ? x + width - sidePad : x + pad,
      y: y + h - 5,
      size: opt.size ?? 8.5,
      bold: !!opt.bold,
      color: opt.color ?? C.ink,
      align,
      maxWidth: width - 2 * pad - (align === 'right' ? 2 : 0)
    });
    x += width;
  });
  if (opt.rule !== false) doc.line(M, y + h, M + x - M, y + h, { color: C.line, width: 0.4 });
  return y + h;
}
