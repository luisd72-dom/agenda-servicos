import { buildMonthlyReport, buildSummaryReport, buildAnnualReport } from './pdf/report.js';
import { summarizeMonth, summarizeYear } from './summary.js';
import { downloadBytes, shareFile } from './files.js';
import { showToast } from './ui/toast.js';

export const PDF_FOOTER = 'Documento de organização pessoal e resumo de serviços realizados. Não constitui fatura, recibo ou documento contabilístico.';

export function reportSpec(kind, state) {
  const pad = (n) => String(n).padStart(2, '0');
  const ownerName = state.settings?.ownerName || '';
  if (kind === 'annual') {
    return {
      title: `Histórico anual ${state.repYear}`,
      filename: `Agenda_Anual_${state.repYear}.pdf`,
      build: () => buildAnnualReport({ annual: summarizeYear(state.services, state.repYear), generatedAt: new Date(), footerText: PDF_FOOTER, ownerName })
    };
  }
  const summary = summarizeMonth(state.services, state.repYear, state.repMonth);
  const period = `${state.repYear}-${pad(state.repMonth)}`;
  if (kind === 'summary') {
    return {
      title: `Resumo mensal ${period}`,
      filename: `Agenda_Resumo_${period}.pdf`,
      build: () => buildSummaryReport({ summary, generatedAt: new Date(), footerText: PDF_FOOTER, ownerName })
    };
  }
  return {
    title: `Relatório mensal ${period}`,
    filename: `Agenda_Relatorio_${period}.pdf`,
    build: () => buildMonthlyReport({ summary, generatedAt: new Date(), footerText: PDF_FOOTER, ownerName })
  };
}

export async function downloadReport(kind, state) {
  try {
    const spec = reportSpec(kind, state);
    const bytes = spec.build();
    downloadBytes(bytes, spec.filename, 'application/pdf');
    showToast('PDF gerado no dispositivo.');
  } catch (error) {
    console.error('Falha ao gerar PDF', error?.message);
    showToast('Não foi possível gerar o PDF. Verifique os dados do período.', 'error');
  }
}

export async function shareReport(kind, state) {
  try {
    const spec = reportSpec(kind, state);
    const bytes = spec.build();
    const shared = await shareFile({
      bytes,
      filename: spec.filename,
      type: 'application/pdf',
      title: spec.title,
      text: 'Relatório de serviços. Documento de organização pessoal, não fiscal.'
    });
    if (!shared) {
      downloadBytes(bytes, spec.filename, 'application/pdf');
      showToast('Partilha indisponível. O PDF foi descarregado.');
    }
  } catch (error) {
    if (error?.name !== 'AbortError') showToast('Não foi possível preparar o PDF.', 'error');
  }
}
