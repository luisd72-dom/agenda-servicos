// PDF report builders for the Agenda de Serviços (European Portuguese).
// Pure ES module: no DOM APIs; produces Uint8Array PDF files offline.
import { formatEuro, formatHours } from '../money.js';
import { formatDatePT, MONTHS_PT } from '../dates.js';
import { M, C, drawHeader, startDoc, tableRow } from './layout.js';

const MONTH_COLS = [[52, 'left'], [267, 'left'], [38, 'right'], [50, 'right'], [58, 'right'], [30, 'right'], [48, 'right'], [55, 'right'], [55, 'right'], [55, 'right'], [62, 'right']];
const MONTH_HEAD = ['Data', 'Serviço', 'Horas', '€/h', 'Horas €', 'Transf.', '€/tr', 'Transf. €', 'Alim.', 'Desloc.', 'Total'];
const YEAR_COLS = [[96, 'left'], [55, 'right'], [76, 'right'], [44, 'right'], [70, 'right'], [60, 'right'], [60, 'right'], [62, 'right']];
const YEAR_HEAD = ['Mês', 'Horas', 'Valor horas', 'Transf.', 'Valor transf.', 'Alimentação', 'Deslocação', 'Total'];
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function monthlyCells({ service: s, totals: t }) {
  const r = s.rates || {};
  return [formatDatePT(s.date), s.name || '—', formatHours(t.hoursMinutes), formatEuro(r.hourCents),
    formatEuro(t.hoursCents), String(t.transfers), formatEuro(r.transferCents), formatEuro(t.transfersCents), formatEuro(t.mealCents), formatEuro(t.travelCents), formatEuro(t.totalCents)];
}

function drawMonthlyTotals(doc, y, s) {
  const left = M + 400;
  const right = M + 770;
  const rows = [['Total de horas extra', `${formatHours(s.hoursMinutes)} · ${formatEuro(s.hoursCents)}`],
    ['Total de transfers extra', `${s.transfers} · ${formatEuro(s.transfersCents)}`],
    ['Total de alimentação', formatEuro(s.mealCents)], ['Total de subsídio de deslocação', formatEuro(s.travelCents)]];
  doc.line(left, y, right, y, { color: C.line, width: 0.5 });
  y += 7;
  for (const [label, value] of rows) {
    doc.text(label, { x: left, y: y + 8, size: 8.5, color: C.gray });
    doc.text(value, { x: right, y: y + 8, size: 8.5, color: C.ink, align: 'right' });
    y += 15;
  }
  doc.line(left, y, right, y, { color: C.line, width: 0.5 });
  doc.text('TOTAL GERAL DE EXTRAS', { x: left, y: y + 21, size: 10, bold: true, color: C.ink });
  doc.text(formatEuro(s.totalCents), { x: right, y: y + 23, size: 13, bold: true, color: C.indigo, align: 'right' });
  doc.text(`Serviços concluídos: ${s.counts.concluded} · Por concluir: ${s.counts.pending}`,
    { x: left, y: y + 40, size: 8, color: C.gray });
}

export function buildMonthlyReport({ summary, generatedAt = new Date(), footerText, ownerName = '' } = {}) {
  const doc = startDoc('landscape', 'Relatório mensal de serviços', summary.label, footerText);
  drawHeader(doc, 'Relatório mensal de serviços', `Período: ${summary.label}`, generatedAt, ownerName);
  const continuation = () => {
    doc.addPage('landscape');
    doc.text(`Relatório mensal · ${summary.label} (continuação)`, { x: M, y: 38, size: 7.5, color: C.gray });
    return 48;
  };
  let y = tableRow(doc, 100, MONTH_COLS, MONTH_HEAD,
    { height: 19, fill: C.indigo, color: C.white, bold: true, size: 7.5, pad: 2, rule: false });
  const items = summary.services || [];
  if (!items.length) {
    doc.text('Sem serviços concluídos neste período.', { x: M + 10, y: y + 26, size: 9, color: C.gray });
    y += 42;
  }
  items.forEach((item, i) => {
    if (y + 17 > doc.pageHeight - 60) y = continuation();
    y = tableRow(doc, y, MONTH_COLS, monthlyCells(item), { fill: i % 2 ? C.zebra : null });
  });
  if (y + 128 > doc.pageHeight - 60) y = continuation() + 22;
  else y += 14;
  drawMonthlyTotals(doc, y, summary);
  return doc.finish();
}

export function buildSummaryReport({ summary, generatedAt = new Date(), footerText, ownerName = '' } = {}) {
  const doc = startDoc('portrait', 'Resumo mensal', summary.label, footerText);
  drawHeader(doc, 'Resumo mensal', `Período: ${summary.label}`, generatedAt, ownerName);
  const width = doc.pageWidth - 2 * M;
  const cols = [[width - 200, 'left'], [90, 'right'], [110, 'right']];
  let y = tableRow(doc, 108, cols, ['Descrição', 'Quantidade', 'Valor'],
    { height: 20, fill: C.indigo, color: C.white, bold: true, size: 8, pad: 2, rule: false });
  const rows = [
    ['Horas extra', formatHours(summary.hoursMinutes), formatEuro(summary.hoursCents)],
    ['Transfers extra', String(summary.transfers), formatEuro(summary.transfersCents)],
    ['Alimentação', '—', formatEuro(summary.mealCents)],
    ['Subsídio de deslocação', '—', formatEuro(summary.travelCents)]
  ];
  rows.forEach((cells, i) => {
    y = tableRow(doc, y, cols, cells, { height: 26, fill: i % 2 ? C.zebra : null });
  });
  doc.text('Serviços', { x: M, y: y + 30, size: 9, bold: true, color: C.ink });
  const counts = [
    ['Concluídos', summary.counts.concluded], ['Por concluir', summary.counts.pending],
    ['Agendados', summary.counts.scheduled], ['Cancelados', summary.counts.cancelled]
  ];
  counts.forEach(([label, value], i) => {
    const x = M + (i % 2) * (width / 2);
    const cy = y + 48 + Math.floor(i / 2) * 18;
    doc.text(label, { x, y: cy, size: 8.5, color: C.gray });
    doc.text(String(value), { x: x + width / 2 - 20, y: cy, size: 9, bold: true, color: C.ink, align: 'right' });
  });
  const bandY = doc.pageHeight - 140;
  doc.rect(M, bandY, width, 62, { fill: C.soft });
  doc.text('TOTAL DE EXTRAS DO PERÍODO', { x: M + 16, y: bandY + 30, size: 9, bold: true, color: C.gray });
  doc.text(formatEuro(summary.totalCents),
    { x: M + width - 16, y: bandY + 44, size: 20, bold: true, color: C.indigo, align: 'right' });
  return doc.finish();
}

export function buildAnnualReport({ annual, generatedAt = new Date(), footerText, ownerName = '' } = {}) {
  const doc = startDoc('portrait', 'Histórico anual', String(annual.year), footerText);
  drawHeader(doc, 'Histórico anual', `Ano ${annual.year}`, generatedAt, ownerName);
  let y = tableRow(doc, 108, YEAR_COLS, YEAR_HEAD,
    { height: 20, fill: C.indigo, color: C.white, bold: true, size: 7.5, pad: 2, rule: false });
  (annual.months || []).forEach((m, i) => {
    const empty = !m.counts || m.counts.concluded === 0;
    const name = cap((m.label || MONTHS_PT[m.month - 1] || '').split(' ')[0]);
    const cells = empty
      ? [name, '—', '—', '—', '—', '—', '—', '—']
      : [name, formatHours(m.hoursMinutes), formatEuro(m.hoursCents), String(m.transfers),
        formatEuro(m.transfersCents), formatEuro(m.mealCents), formatEuro(m.travelCents), formatEuro(m.totalCents)];
    y = tableRow(doc, y, YEAR_COLS, cells, { height: 21, fill: i % 2 ? C.zebra : null, size: 8 });
  });
  const t = annual.totals || {};
  const zero = !t.hoursMinutes && !t.transfers && !t.hoursCents && !t.transfersCents &&
    !t.mealCents && !t.travelCents && !t.totalCents;
  const total = zero
    ? ['Total anual', '—', '—', '—', '—', '—', '—', '—']
    : ['Total anual', formatHours(t.hoursMinutes), formatEuro(t.hoursCents), String(t.transfers),
      formatEuro(t.transfersCents), formatEuro(t.mealCents), formatEuro(t.travelCents), formatEuro(t.totalCents)];
  y = tableRow(doc, y, YEAR_COLS, total, { height: 24, fill: C.soft, bold: true, size: 8.5, rule: false });
  doc.text(`Serviços concluídos: ${t.concluded ?? 0} · Por concluir: ${t.pending ?? 0}`,
    { x: M, y: y + 22, size: 8.5, color: C.gray });
  return doc.finish();
}
