import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import {
  ChildCompassionRoleKey,
  ChildEvangelismStatusKey,
  EvangelismFiscalMonthKey
} from '../types';
import {
  EVANGELISM_FISCAL_MONTH_LIST,
  PaymentExportBlankMode
} from './evangelismPaymentExport';

export interface ChildEvangelismExportRow {
  rowKey: string;
  childCode?: string;
  childName: string;
  gender: 'ወ' | 'ሴ';
  age?: number | string;
  chapel?: string;
  className?: string;
  parentName?: string;
  phone?: string;
  status: ChildEvangelismStatusKey;
  pledgedAmount: number;
  monthlyPayments: { [K in EvangelismFiscalMonthKey]?: number };
  totalPaid: number;
  annualPledge: number;
  balance: number;
  notes?: string;
}

export interface ChildEvangelismExportTotals {
  count: number;
  maleCount: number;
  femaleCount: number;
  participatingCount: number;
  payingCount: number;
  discontinuedCount: number;
  notParticipatingCount: number;
  monthlyPledgeSum: number;
  annualPledgeSum: number;
  totalCollected: number;
  monthlySums: Record<EvangelismFiscalMonthKey, number>;
}

export interface ChildCompassionExportRow {
  rowKey: string;
  childCode?: string;
  childName: string;
  gender: 'ወ' | 'ሴ';
  age?: number | string;
  chapel?: string;
  className?: string;
  parentName?: string;
  phone?: string;
  role: ChildCompassionRoleKey;
  aidCategory: string;
  amount: number;
  monthlyPayments: { [K in EvangelismFiscalMonthKey]?: number };
  totalAnnualAmount: number;
  status: string;
  notes?: string;
}

export interface ChildCompassionExportTotals {
  count: number;
  maleCount: number;
  femaleCount: number;
  supporterCount: number;
  permanentBeneficiaryCount: number;
  temporaryBeneficiaryCount: number;
  unassignedCount: number;
  supporterAmountSum: number;
  beneficiaryAidSum: number;
  totalCollectedOrAid: number;
  monthlySums: Record<EvangelismFiscalMonthKey, number>;
}

export const CHILD_EVANG_STATUS_LABEL_AM: Record<ChildEvangelismStatusKey, string> = {
  paying: 'እየተሳተፈና እየከፈለ',
  active_unpaid: 'አባል (ክፍያ ያልጀመረ)',
  discontinued: 'ያቋረጠ',
  not_participating: 'ገና ያልተሳተፈ'
};

export const CHILD_COMPASSION_ROLE_LABEL_AM: Record<ChildCompassionRoleKey, string> = {
  supporter: 'ድጋፍ የሚያደርግ (ለጋሽ)',
  permanent_beneficiary: 'ቋሚ ተረጂ ልጅ',
  temporary_beneficiary: 'ጊዜያዊ ተረጂ ልጅ',
  unassigned: 'ያልተመዘገበ'
};

const escapeHtml = (value: string | number | undefined | null): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatAmtBlankZero = (value?: number): string => {
  const n = Number(value) || 0;
  return n > 0 ? n.toLocaleString() : '';
};

const getSafeTodayLabel = (): string => {
  try {
    return new Date().toLocaleDateString('am-ET');
  } catch {
    return new Date().toISOString().split('T')[0];
  }
};

// =====================================================================
// 1. CHILDREN EVANGELISM PARTICIPATION EXPORTS (EXCEL, WORD, CANVAS PDF)
// =====================================================================

export function exportChildrenEvangelismToExcel(params: {
  rows: ChildEvangelismExportRow[];
  currentYear: string;
  totals: ChildEvangelismExportTotals;
  filterLabel?: string;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
}): void {
  const { rows, currentYear, totals, filterLabel, blankMode = 'none', blankRowCount } = params;
  const isAmountsBlank = blankMode !== 'none';
  const isNamesBlank = blankMode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;

  const headerRow = [
    'ተ.ቁ',
    'የልጅ ኮድ',
    'የልጅ ሙሉ ስም',
    'ጾታ',
    'ዕድሜ',
    'ቻፕል',
    'ክፍል',
    'የተሳትፎ ሁኔታ',
    'ቃል ብር (በወር)',
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => m.am),
    'ጠቅላላ የተከፈለ (ብር)',
    'የዓመቱ ቃል (x12)',
    'ቀሪ ሂሳብ (ብር)',
    'ማስታወሻ'
  ];

  const dataRows = isNamesBlank
    ? Array.from({ length: effectiveCount }, (_, idx) => [
        idx + 1,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ''),
        '',
        '',
        '',
        ''
      ])
    : rows.map((rec, idx) => [
        idx + 1,
        rec.childCode || '',
        rec.childName,
        rec.gender,
        rec.age ?? '',
        rec.chapel || '',
        rec.className || '',
        isAmountsBlank ? '' : CHILD_EVANG_STATUS_LABEL_AM[rec.status],
        !isAmountsBlank && rec.pledgedAmount > 0 ? rec.pledgedAmount : '',
        ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => {
          if (isAmountsBlank) return '';
          const val = Number(rec.monthlyPayments?.[m.key]) || 0;
          return val > 0 ? val : '';
        }),
        !isAmountsBlank && rec.totalPaid > 0 ? rec.totalPaid : '',
        !isAmountsBlank && rec.annualPledge > 0 ? rec.annualPledge : '',
        !isAmountsBlank && rec.annualPledge > 0 ? rec.balance : '',
        !isAmountsBlank ? rec.notes || '' : ''
      ]);

  const footerRow = [
    '',
    '',
    `ጠቅላላ ድምር (${effectiveCount} ልጆች)`,
    isNamesBlank ? '' : `ወ:${totals.maleCount} / ሴ:${totals.femaleCount}`,
    '',
    '',
    '',
    isAmountsBlank ? '' : `ተሳታፊ: ${totals.participatingCount}`,
    isAmountsBlank ? '' : totals.monthlyPledgeSum,
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => (isAmountsBlank ? '' : totals.monthlySums[m.key])),
    isAmountsBlank ? '' : totals.totalCollected,
    isAmountsBlank ? '' : totals.annualPledgeSum,
    isAmountsBlank ? '' : Math.max(0, totals.annualPledgeSum - totals.totalCollected),
    ''
  ];

  const titleLine = isNamesBlank
    ? `የልጆች አገልግሎት የወንጌል ተሳትፎ ክፍያ ባዶ ቅጽ — ስም መጻፊያ ቦታ ባዶ (${currentYear} ዓ/ም)`
    : isAmountsBlank
      ? `የልጆች አገልግሎት የወንጌል ተሳትፎ ክፍያ ባዶ ቅጽ (${currentYear} ዓ/ም)`
      : `የልጆች አገልግሎት — የወንጌል አገልግሎት በልጆች አባልነት ተሳትፎ ሰንጠረዥ (${currentYear} ዓ/ም)`;

  const subLine = `የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ | ጠቅላላ የልጆች ረድፎች: ${effectiveCount}${
    isNamesBlank
      ? ' (ስም መጻፊያ ባዶ ቅጽ)'
      : isAmountsBlank
        ? ' (በልጆች ስም የተዘጋጀ ባዶ ቅጽ)'
        : ` | እየተሳተፉ: ${totals.participatingCount} | የከፈሉ: ${totals.payingCount} | ያቋረጡ: ${totals.discontinuedCount} | ያልተሳተፉ: ${totals.notParticipatingCount}`
  }${filterLabel ? ` | ማጣሪያ: ${filterLabel}` : ''}`;

  const aoa = [[titleLine], [subLine], [], headerRow, ...dataRows, footerRow];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 13 },
    { wch: isNamesBlank ? 30 : 25 },
    { wch: 6 },
    { wch: 7 },
    { wch: 15 },
    { wch: 13 },
    { wch: 22 },
    { wch: 13 },
    ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ({ wch: 9 })),
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 18 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, `ልጆች_ወንጌል_${currentYear}`);
  XLSX.writeFile(
    wb,
    isNamesBlank
      ? `የልጆች_ወንጌል_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.xlsx`
      : isAmountsBlank
        ? `የልጆች_ወንጌል_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.xlsx`
        : `የልጆች_ወንጌል_ተሳትፎ_${effectiveCount}_${currentYear}.xlsx`
  );
}

export function exportChildrenEvangelismToWord(params: {
  rows: ChildEvangelismExportRow[];
  currentYear: string;
  totals: ChildEvangelismExportTotals;
  filterLabel?: string;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
}): void {
  const { rows, currentYear, totals, filterLabel, blankMode = 'none', blankRowCount } = params;
  const isAmountsBlank = blankMode !== 'none';
  const isNamesBlank = blankMode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;
  const todayStr = getSafeTodayLabel();
  const blankMonthCells = EVANGELISM_FISCAL_MONTH_LIST.map(() => '<td></td>').join('');

  const bodyRowsHtml = isNamesBlank
    ? Array.from({ length: effectiveCount }, (_, idx) => {
        const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
        return `<tr style="background:${bg};height:17pt;"><td style="text-align:center;">${
          idx + 1
        }</td><td></td><td></td><td></td><td></td><td></td><td></td>${blankMonthCells}<td></td><td></td></tr>`;
      }).join('')
    : rows
        .map(
          (rec, idx) => `
      <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-weight:bold;">${escapeHtml(rec.childName)}${
          rec.childCode
            ? `<div style="font-size:7pt;color:#64748b;font-weight:normal;">${escapeHtml(
                rec.childCode
              )}</div>`
            : ''
        }</td>
        <td style="text-align:center;">${escapeHtml(rec.gender)}</td>
        <td style="text-align:center;">${escapeHtml(rec.age ?? '')}</td>
        <td>${escapeHtml(rec.chapel || rec.className || '')}</td>
        <td>${isAmountsBlank ? '' : escapeHtml(CHILD_EVANG_STATUS_LABEL_AM[rec.status])}</td>
        <td style="text-align:right;font-weight:bold;color:#1e3a8a;">${
          isAmountsBlank ? '' : escapeHtml(formatAmtBlankZero(rec.pledgedAmount))
        }</td>
        ${EVANGELISM_FISCAL_MONTH_LIST.map(
          (m) =>
            `<td style="text-align:right;">${
              isAmountsBlank ? '' : escapeHtml(formatAmtBlankZero(rec.monthlyPayments?.[m.key]))
            }</td>`
        ).join('')}
        <td style="text-align:right;font-weight:bold;color:#065f46;background:#ecfdf5;">${
          isAmountsBlank ? '' : escapeHtml(formatAmtBlankZero(rec.totalPaid))
        }</td>
        <td style="text-align:right;color:#92400e;">${
          isAmountsBlank ? '' : escapeHtml(rec.annualPledge > 0 ? rec.balance.toLocaleString() : '')
        }</td>
      </tr>`
        )
        .join('');

  const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>የልጆች ወንጌል አገልግሎት ተሳትፎ - ${escapeHtml(currentYear)}</title>
  <style>
    @page WordSection1 {
      size: A4 landscape;
      margin: 8mm 8mm 8mm 8mm;
      mso-page-orientation: landscape;
    }
    div.WordSection1 { page: WordSection1; }
    body {
      font-family: 'Nyala', 'Noto Sans Ethiopic', 'Abyssinica SIL', 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      font-size: 8.5pt;
      margin: 0;
      padding: 0;
    }
    table.ledger {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 7.2pt;
    }
    table.ledger thead { display: table-header-group; }
    table.ledger tr { page-break-inside: avoid; }
    table.ledger th, table.ledger td {
      border: 0.6pt solid #475569;
      padding: 2pt 2.5pt;
      vertical-align: middle;
      word-wrap: break-word;
    }
    table.ledger th {
      background: #e2e8f0;
      color: #0f172a;
      font-weight: bold;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="WordSection1">
    <table style="width:100%;border-bottom:2pt solid #0e7490;margin-bottom:6pt;padding-bottom:4pt;">
      <tr>
        <td style="text-align:center;">
          <div style="font-size:13pt;font-weight:bold;color:#155e75;">የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ (የልጆች አገልግሎት)</div>
          <div style="font-size:11pt;font-weight:bold;color:#0f172a;">የወንጌል አገልግሎት በልጆች አባልነት ተሳትፎ ${
            isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ መሰብሰቢያ ቅጽ' : 'ሰንጠረዥ'
          } (${escapeHtml(currentYear)} ዓ/ም — ከሐምሌ እስከ ሰኔ)</div>
          <div style="font-size:8.5pt;color:#475569;margin-top:2pt;">
            ${
              isNamesBlank
                ? `ጠቅላላ የልጆች ባዶ ረድፎች፦ <b>${effectiveCount}</b> | ሁኔታ፦ <b>በልጆች ቁጥር ልክ የተዘጋጀ ባዶ ቅጽ</b>`
                : `ጠቅላላ ልጆች፦ <b>${totals.count}</b> (ወንድ ${totals.maleCount} · ሴት ${totals.femaleCount}) | እየተሳተፉ፦ <b>${totals.participatingCount}</b> | እየከፈሉ፦ <b>${totals.payingCount}</b> | ጠቅላላ የተሰበሰበ፦ <b>${totals.totalCollected.toLocaleString()} ብር</b>`
            }
            ${filterLabel && !isNamesBlank ? ` | ማጣሪያ፦ <b>${escapeHtml(filterLabel)}</b>` : ''} | ቀን፦ ${escapeHtml(todayStr)}
          </div>
        </td>
      </tr>
    </table>

    <table class="ledger">
      <thead>
        <tr>
          <th style="width:22pt;">ተ.ቁ</th>
          <th style="width:${isNamesBlank ? '98pt' : '84pt'};text-align:left;">የልጅ ሙሉ ስም</th>
          <th style="width:18pt;">ጾታ</th>
          <th style="width:22pt;">ዕድሜ</th>
          <th style="width:48pt;text-align:left;">ቻፕል / ክፍል</th>
          <th style="width:58pt;">ተሳትፎ</th>
          <th style="width:36pt;background:#dbeafe;">ቃል ብር</th>
          ${EVANGELISM_FISCAL_MONTH_LIST.map(
            (m) => `<th style="width:28pt;">${escapeHtml(m.am)}</th>`
          ).join('')}
          <th style="width:38pt;background:#d1fae5;">ጠቅላላ</th>
          <th style="width:34pt;">ቀሪ</th>
        </tr>
      </thead>
      <tbody>${bodyRowsHtml}</tbody>
      <tfoot>
        <tr style="background:#0f172a;color:#ffffff;font-weight:bold;">
          <td colspan="2" style="text-align:left;color:#ffffff;">ጠቅላላ ድምር (${effectiveCount} ልጆች)</td>
          <td colspan="3" style="text-align:center;color:#e2e8f0;">${
            isNamesBlank ? '' : `ወ:${totals.maleCount} / ሴ:${totals.femaleCount}`
          }</td>
          <td style="text-align:center;color:#cbd5e1;">${
            isAmountsBlank ? '' : `ተሳታፊ: ${totals.participatingCount}`
          }</td>
          <td style="text-align:right;color:#bfdbfe;">${
            isAmountsBlank ? '' : totals.monthlyPledgeSum.toLocaleString()
          }</td>
          ${EVANGELISM_FISCAL_MONTH_LIST.map(
            (m) =>
              `<td style="text-align:right;color:#ffffff;">${
                isAmountsBlank ? '' : totals.monthlySums[m.key].toLocaleString()
              }</td>`
          ).join('')}
          <td style="text-align:right;color:#6ee7b7;">${
            isAmountsBlank ? '' : totals.totalCollected.toLocaleString()
          }</td>
          <td style="text-align:right;color:#fcd34d;">${
            isAmountsBlank
              ? ''
              : Math.max(0, totals.annualPledgeSum - totals.totalCollected).toLocaleString()
          }</td>
        </tr>
      </tfoot>
    </table>

    <table style="width:100%;margin-top:14pt;font-size:8.5pt;color:#334155;">
      <tr>
        <td style="width:33%;">ያዘጋጀው ስምና ፊርማ፦ _______________________</td>
        <td style="width:34%;text-align:center;">የልጆች አገልግሎት አስተባባሪ፦ _______________________</td>
        <td style="width:33%;text-align:right;">የልጆች አገልግሎት ሰብሳቢ፦ _______________________</td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  const blob = new Blob(['\uFEFF', htmlDoc], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = isNamesBlank
    ? `የልጆች_ወንጌል_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.doc`
    : isAmountsBlank
      ? `የልጆች_ወንጌል_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.doc`
      : `የልጆች_ወንጌል_ተሳትፎ_${effectiveCount}_${currentYear}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportChildrenEvangelismToPdf(params: {
  rows: ChildEvangelismExportRow[];
  currentYear: string;
  totals: ChildEvangelismExportTotals;
  filterLabel?: string;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
  onProgress?: (currentPage: number, totalPages: number) => void;
}): Promise<void> {
  const {
    rows,
    currentYear,
    totals,
    filterLabel,
    blankMode = 'none',
    blankRowCount,
    onProgress
  } = params;
  const isAmountsBlank = blankMode !== 'none';
  const isNamesBlank = blankMode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;
  const todayStr = getSafeTodayLabel();

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness check failure
    }
  }

  const firstPageCap = 24;
  const nextPageCap = 27;
  const chunks: Array<
    Array<{ rec: ChildEvangelismExportRow | null; globalIndex: number }>
  > = [];

  if (effectiveCount === 0) {
    chunks.push([]);
  } else {
    let cursor = 0;
    while (cursor < effectiveCount) {
      const cap = chunks.length === 0 ? firstPageCap : nextPageCap;
      const end = Math.min(effectiveCount, cursor + cap);
      const slice: Array<{ rec: ChildEvangelismExportRow | null; globalIndex: number }> = [];
      for (let idx = cursor; idx < end; idx++) {
        slice.push({ rec: isNamesBlank ? null : rows[idx] ?? null, globalIndex: idx });
      }
      chunks.push(slice);
      cursor = end;
    }
  }

  const W = 2160;
  const H = 1520;
  const PAD_X = 36;
  const TABLE_W = W - PAD_X * 2; // 2088

  const cols: Array<{
    label: string;
    w: number;
    align: 'left' | 'center' | 'right';
    headerBg?: string;
    cellBg?: string;
  }> = [
    { label: 'ተ.ቁ', w: 58, align: 'center' },
    { label: 'የልጅ ሙሉ ስም', w: isNamesBlank ? 290 : 254, align: 'left' },
    { label: 'ጾታ', w: 44, align: 'center' },
    { label: 'ዕድሜ', w: 50, align: 'center' },
    { label: 'ቻፕል/ክፍል', w: 120, align: 'left' },
    { label: 'ተሳትፎ', w: isNamesBlank ? 114 : 134, align: 'left' },
    { label: 'ቃል ብር', w: 86, align: 'right', headerBg: '#dbeafe', cellBg: '#eff6ff' },
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => ({
      label: m.am,
      w: 91,
      align: 'right' as const
    })),
    { label: 'ጠቅላላ', w: 108, align: 'right', headerBg: '#d1fae5', cellBg: '#ecfdf5' },
    { label: 'ቀሪ', w: 102, align: 'right' }
  ];

  const FONT_STACK = '"Noto Sans Ethiopic", "Nyala", "Abyssinica SIL", system-ui, sans-serif';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();

  const drawTextClipped = (
    text: string,
    x: number,
    y: number,
    maxW: number,
    align: 'left' | 'center' | 'right'
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 2, y - 24, maxW + 4, 34);
    ctx.clip();
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const tx = align === 'left' ? x + 6 : align === 'right' ? x + maxW - 6 : x + maxW / 2;
    ctx.fillText(text, tx, y);
    ctx.restore();
  };

  const ROW_H = 44;
  const THEAD_H = 46;

  for (let p = 0; p < chunks.length; p++) {
    onProgress?.(p + 1, chunks.length);
    if (p % 6 === 0) await new Promise((r) => window.setTimeout(r, 0));

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    const isFirst = p === 0;
    const isLast = p === chunks.length - 1;
    let y = 36;

    if (isFirst) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#155e75';
      ctx.font = `800 30px ${FONT_STACK}`;
      ctx.fillText('የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ (የልጆች አገልግሎት)', W / 2, y);
      y += 38;

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 24px ${FONT_STACK}`;
      ctx.fillText(
        `የወንጌል አገልግሎት በልጆች አባልነት ተሳትፎ ${
          isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ መሰብሰቢያ ቅጽ' : 'ሰንጠረዥ'
        } (${currentYear} ዓ/ም — ከሐምሌ እስከ ሰኔ)`,
        W / 2,
        y
      );
      y += 34;

      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${FONT_STACK}`;
      const statsStr = isNamesBlank
        ? `ጠቅላላ ባዶ ረድፎች (በልጆች ቁጥር ልክ)፦ ${effectiveCount}  |  ገጽ 1 / ${chunks.length}`
        : `ጠቅላላ ልጆች፦ ${totals.count} (ወ:${totals.maleCount} · ሴ:${totals.femaleCount})  |  እየተሳተፉ፦ ${
            totals.participatingCount
          }  |  እየከፈሉ፦ ${totals.payingCount}  |  ጠቅላላ የተሰበሰበ፦ ${totals.totalCollected.toLocaleString()} ብር${
            filterLabel ? `  |  ማጣሪያ፦ ${filterLabel}` : ''
          }`;
      ctx.fillText(statsStr, W / 2, y);
      y += 32;

      ctx.strokeStyle = '#0e7490';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(PAD_X, y);
      ctx.lineTo(PAD_X + TABLE_W, y);
      ctx.stroke();
      y += 16;
    } else {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.fillText(
        `የልጆች አገልግሎት — የወንጌል ተሳትፎ ${
          isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ ቅጽ' : 'ሰንጠረዥ'
        } (${currentYear} ዓ/ም)`,
        PAD_X,
        y + 12
      );
      ctx.textAlign = 'right';
      ctx.fillText(`ገጽ ${p + 1} / ${chunks.length}`, PAD_X + TABLE_W, y + 12);
      y += 32;
    }

    let cx = PAD_X;
    ctx.font = `800 16px ${FONT_STACK}`;
    cols.forEach((col) => {
      ctx.fillStyle = col.headerBg || '#e2e8f0';
      ctx.fillRect(cx, y, col.w, THEAD_H);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx, y, col.w, THEAD_H);
      ctx.fillStyle = '#0f172a';
      drawTextClipped(col.label, cx, y + THEAD_H / 2, col.w, 'center');
      cx += col.w;
    });
    y += THEAD_H;

    chunks[p].forEach(({ rec, globalIndex }) => {
      cx = PAD_X;
      const stripeBg = globalIndex % 2 === 1 ? '#f8fafc' : '#ffffff';
      const values: string[] = rec
        ? [
            String(globalIndex + 1),
            rec.childName,
            rec.gender,
            rec.age !== undefined && rec.age !== null ? String(rec.age) : '',
            rec.chapel || rec.className || '',
            isAmountsBlank ? '' : CHILD_EVANG_STATUS_LABEL_AM[rec.status],
            isAmountsBlank ? '' : formatAmtBlankZero(rec.pledgedAmount),
            ...EVANGELISM_FISCAL_MONTH_LIST.map((m) =>
              isAmountsBlank ? '' : formatAmtBlankZero(rec.monthlyPayments?.[m.key])
            ),
            isAmountsBlank ? '' : formatAmtBlankZero(rec.totalPaid),
            isAmountsBlank ? '' : rec.annualPledge > 0 ? rec.balance.toLocaleString() : ''
          ]
        : [
            String(globalIndex + 1),
            '',
            '',
            '',
            '',
            '',
            '',
            ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ''),
            '',
            ''
          ];

      cols.forEach((col, cIdx) => {
        ctx.fillStyle = col.cellBg || stripeBg;
        ctx.fillRect(cx, y, col.w, ROW_H);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx, y, col.w, ROW_H);

        const textVal = values[cIdx];
        if (textVal) {
          ctx.fillStyle =
            cIdx === 1
              ? '#0f172a'
              : cIdx === 6
                ? '#1e3a8a'
                : cIdx === cols.length - 2
                  ? '#065f46'
                  : cIdx === cols.length - 1
                    ? '#92400e'
                    : '#1e293b';
          ctx.font =
            cIdx === 1 || cIdx === 6 || cIdx === cols.length - 2
              ? `700 15px ${FONT_STACK}`
              : `500 15px ${FONT_STACK}`;
          drawTextClipped(textVal, cx, y + ROW_H / 2, col.w, col.align);
        }
        cx += col.w;
      });
      y += ROW_H;
    });

    if (isLast) {
      cx = PAD_X;
      const totCol0W = cols[0].w + cols[1].w;
      const totColMidW = cols[2].w + cols[3].w + cols[4].w;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, totCol0W, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, totCol0W, ROW_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 16px ${FONT_STACK}`;
      drawTextClipped(`ጠቅላላ ድምር (${effectiveCount} ልጆች)`, cx, y + ROW_H / 2, totCol0W, 'left');
      cx += totCol0W;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, totColMidW, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, totColMidW, ROW_H);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `700 15px ${FONT_STACK}`;
      drawTextClipped(
        isNamesBlank ? '' : `ወ:${totals.maleCount} · ሴ:${totals.femaleCount}`,
        cx,
        y + ROW_H / 2,
        totColMidW,
        'center'
      );
      cx += totColMidW;

      // Status summary col
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, cols[5].w, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, cols[5].w, ROW_H);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `700 15px ${FONT_STACK}`;
      drawTextClipped(
        isAmountsBlank ? '' : `ተሳታፊ: ${totals.participatingCount}`,
        cx,
        y + ROW_H / 2,
        cols[5].w,
        'center'
      );
      cx += cols[5].w;

      const numericTotals = [
        isAmountsBlank ? '' : totals.monthlyPledgeSum.toLocaleString(),
        ...EVANGELISM_FISCAL_MONTH_LIST.map((m) =>
          isAmountsBlank ? '' : totals.monthlySums[m.key].toLocaleString()
        ),
        isAmountsBlank ? '' : totals.totalCollected.toLocaleString(),
        isAmountsBlank ? '' : Math.max(0, totals.annualPledgeSum - totals.totalCollected).toLocaleString()
      ];

      numericTotals.forEach((txt, offsetIdx) => {
        const col = cols[6 + offsetIdx];
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx, y, col.w, ROW_H);
        ctx.strokeStyle = '#334155';
        ctx.strokeRect(cx, y, col.w, ROW_H);
        if (txt) {
          ctx.fillStyle =
            offsetIdx === 0
              ? '#bfdbfe'
              : offsetIdx === numericTotals.length - 2
                ? '#6ee7b7'
                : offsetIdx === numericTotals.length - 1
                  ? '#fcd34d'
                  : '#ffffff';
          ctx.font = `800 15px ${FONT_STACK}`;
          drawTextClipped(txt, cx, y + ROW_H / 2, col.w, 'right');
        }
        cx += col.w;
      });
      y += ROW_H + 24;

      if (y + 30 < H - 36) {
        ctx.fillStyle = '#334155';
        ctx.font = `700 17px ${FONT_STACK}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText('ያዘጋጀው፦ _______________________', PAD_X, y);
        ctx.textAlign = 'center';
        ctx.fillText('የልጆች አገልግሎት አስተባባሪ፦ _______________________', W / 2, y);
        ctx.textAlign = 'right';
        ctx.fillText('የልጆች አገልግሎት ሰብሳቢ፦ _______________________', PAD_X + TABLE_W, y);
      }
    }

    ctx.fillStyle = '#64748b';
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText(`ቀን፦ ${todayStr}`, PAD_X, H - 18);
    ctx.textAlign = 'right';
    ctx.fillText(`ገጽ ${p + 1} ከ ${chunks.length}`, PAD_X + TABLE_W, H - 18);

    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    if (p > 0) pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  pdf.save(
    isNamesBlank
      ? `የልጆች_ወንጌል_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.pdf`
      : isAmountsBlank
        ? `የልጆች_ወንጌል_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.pdf`
        : `የልጆች_ወንጌል_ተሳትፎ_${effectiveCount}_${currentYear}.pdf`
  );
}

// =====================================================================
// 2. CHILDREN LOVE & COMPASSION EXPORTS (EXCEL, WORD, CANVAS PDF)
// =====================================================================

export function exportChildrenCompassionToExcel(params: {
  rows: ChildCompassionExportRow[];
  currentYear: string;
  totals: ChildCompassionExportTotals;
  filterLabel?: string;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
}): void {
  const { rows, currentYear, totals, filterLabel, blankMode = 'none', blankRowCount } = params;
  const isAmountsBlank = blankMode !== 'none';
  const isNamesBlank = blankMode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;

  const headerRow = [
    'ተ.ቁ',
    'የልጅ ኮድ',
    'የልጅ ሙሉ ስም',
    'ጾታ',
    'ዕድሜ',
    'ቻፕል / ክፍል',
    'ወላጅ / ስልክ',
    'የፍቅርና ርኅራሄ ምድብ',
    'የድጋፍ / ልግስና ዘርፍ',
    'ወርሃዊ መጠን (ብር)',
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => m.am),
    'ጠቅላላ መጠን (ብር)',
    'ሁኔታ',
    'ማስታወሻ'
  ];

  const dataRows = isNamesBlank
    ? Array.from({ length: effectiveCount }, (_, idx) => [
        idx + 1,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ''),
        '',
        '',
        ''
      ])
    : rows.map((rec, idx) => [
        idx + 1,
        rec.childCode || '',
        rec.childName,
        rec.gender,
        rec.age ?? '',
        rec.chapel || rec.className || '',
        [rec.parentName, rec.phone].filter(Boolean).join(' · '),
        isAmountsBlank ? '' : CHILD_COMPASSION_ROLE_LABEL_AM[rec.role],
        isAmountsBlank ? '' : rec.aidCategory || '',
        !isAmountsBlank && rec.amount > 0 ? rec.amount : '',
        ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => {
          if (isAmountsBlank) return '';
          const val = Number(rec.monthlyPayments?.[m.key]) || 0;
          return val > 0 ? val : '';
        }),
        !isAmountsBlank && rec.totalAnnualAmount > 0 ? rec.totalAnnualAmount : '',
        isAmountsBlank ? '' : rec.status || '',
        !isAmountsBlank ? rec.notes || '' : ''
      ]);

  const footerRow = [
    '',
    '',
    `ጠቅላላ ድምር (${effectiveCount} ልጆች)`,
    isNamesBlank ? '' : `ወ:${totals.maleCount} / ሴ:${totals.femaleCount}`,
    '',
    '',
    '',
    isAmountsBlank
      ? ''
      : `ለጋሽ:${totals.supporterCount} | ቋሚ ተረጂ:${totals.permanentBeneficiaryCount} | ጊዜያዊ:${totals.temporaryBeneficiaryCount}`,
    '',
    isAmountsBlank ? '' : totals.supporterAmountSum + totals.beneficiaryAidSum,
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => (isAmountsBlank ? '' : totals.monthlySums[m.key])),
    isAmountsBlank ? '' : totals.totalCollectedOrAid,
    '',
    ''
  ];

  const titleLine = isNamesBlank
    ? `የልጆች አገልግሎት የፍቅርና ርኅራሄ ባዶ ቅጽ — ስም መጻፊያ ቦታ ባዶ (${currentYear} ዓ/ም)`
    : isAmountsBlank
      ? `የልጆች አገልግሎት የፍቅርና ርኅራሄ ባዶ ቅጽ (${currentYear} ዓ/ም)`
      : `የልጆች አገልግሎት — የፍቅርና ርኅራሄ አገልግሎት በልጆች ቁጥር ልክ (${currentYear} ዓ/ም)`;

  const subLine = `የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ | ጠቅላላ የልጆች ረድፎች: ${effectiveCount}${
    isNamesBlank
      ? ' (ስም መጻፊያ ባዶ ቅጽ)'
      : isAmountsBlank
        ? ' (በልጆች ስም የተዘጋጀ ባዶ ቅጽ)'
        : ` | ድጋፍ ሰጪ ልጆች: ${totals.supporterCount} | ቋሚ ተረጂ ልጆች: ${totals.permanentBeneficiaryCount} | ጊዜያዊ ተረጂ ልጆች: ${totals.temporaryBeneficiaryCount}`
  }${filterLabel ? ` | ማጣሪያ: ${filterLabel}` : ''}`;

  const aoa = [[titleLine], [subLine], [], headerRow, ...dataRows, footerRow];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 13 },
    { wch: isNamesBlank ? 30 : 25 },
    { wch: 6 },
    { wch: 7 },
    { wch: 16 },
    { wch: 22 },
    { wch: 24 },
    { wch: 20 },
    { wch: 14 },
    ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ({ wch: 9 })),
    { wch: 15 },
    { wch: 14 },
    { wch: 18 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, `ልጆች_ፍቅርና_ርኅራሄ_${currentYear}`);
  XLSX.writeFile(
    wb,
    isNamesBlank
      ? `የልጆች_ፍቅርና_ርኅራሄ_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.xlsx`
      : isAmountsBlank
        ? `የልጆች_ፍቅርና_ርኅራሄ_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.xlsx`
        : `የልጆች_ፍቅርና_ርኅራሄ_${effectiveCount}_${currentYear}.xlsx`
  );
}

export function exportChildrenCompassionToWord(params: {
  rows: ChildCompassionExportRow[];
  currentYear: string;
  totals: ChildCompassionExportTotals;
  filterLabel?: string;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
}): void {
  const { rows, currentYear, totals, filterLabel, blankMode = 'none', blankRowCount } = params;
  const isAmountsBlank = blankMode !== 'none';
  const isNamesBlank = blankMode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;
  const todayStr = getSafeTodayLabel();
  const blankMonthCells = EVANGELISM_FISCAL_MONTH_LIST.map(() => '<td></td>').join('');

  const bodyRowsHtml = isNamesBlank
    ? Array.from({ length: effectiveCount }, (_, idx) => {
        const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
        return `<tr style="background:${bg};height:17pt;"><td style="text-align:center;">${
          idx + 1
        }</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>${blankMonthCells}<td></td></tr>`;
      }).join('')
    : rows
        .map(
          (rec, idx) => `
      <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-weight:bold;">${escapeHtml(rec.childName)}${
          rec.childCode
            ? `<div style="font-size:7pt;color:#64748b;font-weight:normal;">${escapeHtml(
                rec.childCode
              )}</div>`
            : ''
        }</td>
        <td style="text-align:center;">${escapeHtml(rec.gender)}</td>
        <td style="text-align:center;">${escapeHtml(rec.age ?? '')}</td>
        <td>${escapeHtml(rec.chapel || rec.className || '')}</td>
        <td>${isAmountsBlank ? '' : escapeHtml(CHILD_COMPASSION_ROLE_LABEL_AM[rec.role])}</td>
        <td>${isAmountsBlank ? '' : escapeHtml(rec.aidCategory || '')}</td>
        <td style="text-align:right;font-weight:bold;color:#be123c;">${
          isAmountsBlank ? '' : escapeHtml(formatAmtBlankZero(rec.amount))
        }</td>
        ${EVANGELISM_FISCAL_MONTH_LIST.map(
          (m) =>
            `<td style="text-align:right;">${
              isAmountsBlank ? '' : escapeHtml(formatAmtBlankZero(rec.monthlyPayments?.[m.key]))
            }</td>`
        ).join('')}
        <td style="text-align:right;font-weight:bold;color:#065f46;background:#ecfdf5;">${
          isAmountsBlank ? '' : escapeHtml(formatAmtBlankZero(rec.totalAnnualAmount))
        }</td>
      </tr>`
        )
        .join('');

  const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>የልጆች ፍቅርና ርኅራሄ አገልግሎት - ${escapeHtml(currentYear)}</title>
  <style>
    @page WordSection1 {
      size: A4 landscape;
      margin: 8mm 8mm 8mm 8mm;
      mso-page-orientation: landscape;
    }
    div.WordSection1 { page: WordSection1; }
    body {
      font-family: 'Nyala', 'Noto Sans Ethiopic', 'Abyssinica SIL', 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      font-size: 8.5pt;
      margin: 0;
      padding: 0;
    }
    table.ledger {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 7pt;
    }
    table.ledger thead { display: table-header-group; }
    table.ledger tr { page-break-inside: avoid; }
    table.ledger th, table.ledger td {
      border: 0.6pt solid #475569;
      padding: 2pt 2.5pt;
      vertical-align: middle;
      word-wrap: break-word;
    }
    table.ledger th {
      background: #ffe4e6;
      color: #881337;
      font-weight: bold;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="WordSection1">
    <table style="width:100%;border-bottom:2pt solid #be123c;margin-bottom:6pt;padding-bottom:4pt;">
      <tr>
        <td style="text-align:center;">
          <div style="font-size:13pt;font-weight:bold;color:#9f1239;">የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ (የልጆች አገልግሎት)</div>
          <div style="font-size:11pt;font-weight:bold;color:#0f172a;">የልጆች አገልግሎት — የፍቅርና ርኅራሄ ${
            isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ መመዝገቢያ ቅጽ' : 'ሰንጠረዥ'
          } (${escapeHtml(currentYear)} ዓ/ም)</div>
          <div style="font-size:8.5pt;color:#475569;margin-top:2pt;">
            ${
              isNamesBlank
                ? `ጠቅላላ የልጆች ባዶ ረድፎች፦ <b>${effectiveCount}</b> | ሁኔታ፦ <b>በልጆች ቁጥር ልክ የተዘጋጀ ባዶ ቅጽ</b>`
                : `ጠቅላላ ልጆች፦ <b>${totals.count}</b> (ወንድ ${totals.maleCount} · ሴት ${totals.femaleCount}) | ለጋሽ ልጆች፦ <b>${totals.supporterCount}</b> | ቋሚ ተረጂ ልጆች፦ <b>${totals.permanentBeneficiaryCount}</b> | ጊዜያዊ ተረጂ ልጆች፦ <b>${totals.temporaryBeneficiaryCount}</b> | ጠቅላላ መጠን፦ <b>${totals.totalCollectedOrAid.toLocaleString()} ብር</b>`
            }
            ${filterLabel && !isNamesBlank ? ` | ማጣሪያ፦ <b>${escapeHtml(filterLabel)}</b>` : ''} | ቀን፦ ${escapeHtml(todayStr)}
          </div>
        </td>
      </tr>
    </table>

    <table class="ledger">
      <thead>
        <tr>
          <th style="width:22pt;">ተ.ቁ</th>
          <th style="width:${isNamesBlank ? '94pt' : '82pt'};text-align:left;">የልጅ ሙሉ ስም</th>
          <th style="width:18pt;">ጾታ</th>
          <th style="width:22pt;">ዕድሜ</th>
          <th style="width:46pt;text-align:left;">ቻፕል/ክፍል</th>
          <th style="width:58pt;">ምድብ</th>
          <th style="width:52pt;">ዘርፍ</th>
          <th style="width:34pt;background:#fecdd3;">መጠን</th>
          ${EVANGELISM_FISCAL_MONTH_LIST.map(
            (m) => `<th style="width:27pt;">${escapeHtml(m.am)}</th>`
          ).join('')}
          <th style="width:38pt;background:#d1fae5;color:#065f46;">ጠቅላላ</th>
        </tr>
      </thead>
      <tbody>${bodyRowsHtml}</tbody>
      <tfoot>
        <tr style="background:#0f172a;color:#ffffff;font-weight:bold;">
          <td colspan="2" style="text-align:left;color:#ffffff;">ጠቅላላ ድምር (${effectiveCount} ልጆች)</td>
          <td colspan="3" style="text-align:center;color:#e2e8f0;">${
            isNamesBlank ? '' : `ወ:${totals.maleCount} / ሴ:${totals.femaleCount}`
          }</td>
          <td colspan="2" style="text-align:center;color:#fecdd3;">${
            isAmountsBlank
              ? ''
              : `ለጋሽ:${totals.supporterCount} · ቋሚ:${totals.permanentBeneficiaryCount} · ጊዜያዊ:${totals.temporaryBeneficiaryCount}`
          }</td>
          <td style="text-align:right;color:#fda4af;">${
            isAmountsBlank
              ? ''
              : (totals.supporterAmountSum + totals.beneficiaryAidSum).toLocaleString()
          }</td>
          ${EVANGELISM_FISCAL_MONTH_LIST.map(
            (m) =>
              `<td style="text-align:right;color:#ffffff;">${
                isAmountsBlank ? '' : totals.monthlySums[m.key].toLocaleString()
              }</td>`
          ).join('')}
          <td style="text-align:right;color:#6ee7b7;">${
            isAmountsBlank ? '' : totals.totalCollectedOrAid.toLocaleString()
          }</td>
        </tr>
      </tfoot>
    </table>

    <table style="width:100%;margin-top:14pt;font-size:8.5pt;color:#334155;">
      <tr>
        <td style="width:33%;">ያዘጋጀው ስምና ፊርማ፦ _______________________</td>
        <td style="width:34%;text-align:center;">የልጆች አገልግሎት አስተባባሪ፦ _______________________</td>
        <td style="width:33%;text-align:right;">የፍቅርና ርኅራሄ / ሰብሳቢ፦ _______________________</td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  const blob = new Blob(['\uFEFF', htmlDoc], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = isNamesBlank
    ? `የልጆች_ፍቅርና_ርኅራሄ_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.doc`
    : isAmountsBlank
      ? `የልጆች_ፍቅርና_ርኅራሄ_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.doc`
      : `የልጆች_ፍቅርና_ርኅራሄ_${effectiveCount}_${currentYear}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportChildrenCompassionToPdf(params: {
  rows: ChildCompassionExportRow[];
  currentYear: string;
  totals: ChildCompassionExportTotals;
  filterLabel?: string;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
  onProgress?: (currentPage: number, totalPages: number) => void;
}): Promise<void> {
  const {
    rows,
    currentYear,
    totals,
    filterLabel,
    blankMode = 'none',
    blankRowCount,
    onProgress
  } = params;
  const isAmountsBlank = blankMode !== 'none';
  const isNamesBlank = blankMode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;
  const todayStr = getSafeTodayLabel();

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness check failure
    }
  }

  const firstPageCap = 24;
  const nextPageCap = 27;
  const chunks: Array<
    Array<{ rec: ChildCompassionExportRow | null; globalIndex: number }>
  > = [];

  if (effectiveCount === 0) {
    chunks.push([]);
  } else {
    let cursor = 0;
    while (cursor < effectiveCount) {
      const cap = chunks.length === 0 ? firstPageCap : nextPageCap;
      const end = Math.min(effectiveCount, cursor + cap);
      const slice: Array<{ rec: ChildCompassionExportRow | null; globalIndex: number }> = [];
      for (let idx = cursor; idx < end; idx++) {
        slice.push({ rec: isNamesBlank ? null : rows[idx] ?? null, globalIndex: idx });
      }
      chunks.push(slice);
      cursor = end;
    }
  }

  const W = 2160;
  const H = 1520;
  const PAD_X = 36;
  const TABLE_W = W - PAD_X * 2; // 2088

  const cols: Array<{
    label: string;
    w: number;
    align: 'left' | 'center' | 'right';
    headerBg?: string;
    cellBg?: string;
  }> = [
    { label: 'ተ.ቁ', w: 56, align: 'center' },
    { label: 'የልጅ ሙሉ ስም', w: isNamesBlank ? 276 : 244, align: 'left' },
    { label: 'ጾታ', w: 42, align: 'center' },
    { label: 'ዕድሜ', w: 48, align: 'center' },
    { label: 'ቻፕል/ክፍል', w: 112, align: 'left' },
    { label: 'ምድብ', w: isNamesBlank ? 124 : 138, align: 'left' },
    { label: 'የድጋፍ/ልግስና ዘርፍ', w: isNamesBlank ? 114 : 132, align: 'left' },
    { label: 'መጠን', w: 80, align: 'right', headerBg: '#fecdd3', cellBg: '#fff1f2' },
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => ({
      label: m.am,
      w: 94,
      align: 'right' as const
    })),
    { label: 'ጠቅላላ', w: 108, align: 'right', headerBg: '#d1fae5', cellBg: '#ecfdf5' }
  ];

  const FONT_STACK = '"Noto Sans Ethiopic", "Nyala", "Abyssinica SIL", system-ui, sans-serif';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();

  const drawTextClipped = (
    text: string,
    x: number,
    y: number,
    maxW: number,
    align: 'left' | 'center' | 'right'
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 2, y - 24, maxW + 4, 34);
    ctx.clip();
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const tx = align === 'left' ? x + 6 : align === 'right' ? x + maxW - 6 : x + maxW / 2;
    ctx.fillText(text, tx, y);
    ctx.restore();
  };

  const ROW_H = 44;
  const THEAD_H = 46;

  for (let p = 0; p < chunks.length; p++) {
    onProgress?.(p + 1, chunks.length);
    if (p % 6 === 0) await new Promise((r) => window.setTimeout(r, 0));

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    const isFirst = p === 0;
    const isLast = p === chunks.length - 1;
    let y = 36;

    if (isFirst) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#9f1239';
      ctx.font = `800 30px ${FONT_STACK}`;
      ctx.fillText('የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ (የልጆች አገልግሎት)', W / 2, y);
      y += 38;

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 24px ${FONT_STACK}`;
      ctx.fillText(
        `የልጆች አገልግሎት — የፍቅርና ርኅራሄ ${
          isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ መመዝገቢያ ቅጽ' : 'ሰንጠረዥ'
        } (${currentYear} ዓ/ም — ከሐምሌ እስከ ሰኔ)`,
        W / 2,
        y
      );
      y += 34;

      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${FONT_STACK}`;
      const statsStr = isNamesBlank
        ? `ጠቅላላ ባዶ ረድፎች (በልጆች ቁጥር ልክ)፦ ${effectiveCount}  |  ገጽ 1 / ${chunks.length}`
        : `ጠቅላላ ልጆች፦ ${totals.count} (ወ:${totals.maleCount} · ሴ:${totals.femaleCount})  |  ለጋሽ ልጆች፦ ${
            totals.supporterCount
          }  |  ቋሚ ተረጂ፦ ${totals.permanentBeneficiaryCount}  |  ጊዜያዊ ተረጂ፦ ${
            totals.temporaryBeneficiaryCount
          }  |  ጠቅላላ መጠን፦ ${totals.totalCollectedOrAid.toLocaleString()} ብር${
            filterLabel ? `  |  ማጣሪያ፦ ${filterLabel}` : ''
          }`;
      ctx.fillText(statsStr, W / 2, y);
      y += 32;

      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(PAD_X, y);
      ctx.lineTo(PAD_X + TABLE_W, y);
      ctx.stroke();
      y += 16;
    } else {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.fillText(
        `የልጆች አገልግሎት — የፍቅርና ርኅራሄ ${
          isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ ቅጽ' : 'ሰንጠረዥ'
        } (${currentYear} ዓ/ም)`,
        PAD_X,
        y + 12
      );
      ctx.textAlign = 'right';
      ctx.fillText(`ገጽ ${p + 1} / ${chunks.length}`, PAD_X + TABLE_W, y + 12);
      y += 32;
    }

    let cx = PAD_X;
    ctx.font = `800 16px ${FONT_STACK}`;
    cols.forEach((col) => {
      ctx.fillStyle = col.headerBg || '#ffe4e6';
      ctx.fillRect(cx, y, col.w, THEAD_H);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx, y, col.w, THEAD_H);
      ctx.fillStyle = '#0f172a';
      drawTextClipped(col.label, cx, y + THEAD_H / 2, col.w, 'center');
      cx += col.w;
    });
    y += THEAD_H;

    chunks[p].forEach(({ rec, globalIndex }) => {
      cx = PAD_X;
      const stripeBg = globalIndex % 2 === 1 ? '#f8fafc' : '#ffffff';
      const values: string[] = rec
        ? [
            String(globalIndex + 1),
            rec.childName,
            rec.gender,
            rec.age !== undefined && rec.age !== null ? String(rec.age) : '',
            rec.chapel || rec.className || '',
            isAmountsBlank ? '' : CHILD_COMPASSION_ROLE_LABEL_AM[rec.role],
            isAmountsBlank ? '' : rec.aidCategory || '',
            isAmountsBlank ? '' : formatAmtBlankZero(rec.amount),
            ...EVANGELISM_FISCAL_MONTH_LIST.map((m) =>
              isAmountsBlank ? '' : formatAmtBlankZero(rec.monthlyPayments?.[m.key])
            ),
            isAmountsBlank ? '' : formatAmtBlankZero(rec.totalAnnualAmount)
          ]
        : [
            String(globalIndex + 1),
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ''),
            ''
          ];

      cols.forEach((col, cIdx) => {
        ctx.fillStyle = col.cellBg || stripeBg;
        ctx.fillRect(cx, y, col.w, ROW_H);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx, y, col.w, ROW_H);

        const textVal = values[cIdx];
        if (textVal) {
          ctx.fillStyle =
            cIdx === 1
              ? '#0f172a'
              : cIdx === 7
                ? '#be123c'
                : cIdx === cols.length - 1
                  ? '#065f46'
                  : '#1e293b';
          ctx.font =
            cIdx === 1 || cIdx === 7 || cIdx === cols.length - 1
              ? `700 15px ${FONT_STACK}`
              : `500 15px ${FONT_STACK}`;
          drawTextClipped(textVal, cx, y + ROW_H / 2, col.w, col.align);
        }
        cx += col.w;
      });
      y += ROW_H;
    });

    if (isLast) {
      cx = PAD_X;
      const totCol0W = cols[0].w + cols[1].w;
      const totColMidW = cols[2].w + cols[3].w + cols[4].w;
      const totRoleW = cols[5].w + cols[6].w;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, totCol0W, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, totCol0W, ROW_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 16px ${FONT_STACK}`;
      drawTextClipped(`ጠቅላላ ድምር (${effectiveCount} ልጆች)`, cx, y + ROW_H / 2, totCol0W, 'left');
      cx += totCol0W;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, totColMidW, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, totColMidW, ROW_H);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `700 15px ${FONT_STACK}`;
      drawTextClipped(
        isNamesBlank ? '' : `ወ:${totals.maleCount} · ሴ:${totals.femaleCount}`,
        cx,
        y + ROW_H / 2,
        totColMidW,
        'center'
      );
      cx += totColMidW;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, totRoleW, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, totRoleW, ROW_H);
      ctx.fillStyle = '#fecdd3';
      ctx.font = `700 14px ${FONT_STACK}`;
      drawTextClipped(
        isAmountsBlank
          ? ''
          : `ለጋሽ:${totals.supporterCount} | ቋሚ:${totals.permanentBeneficiaryCount} | ጊዜያዊ:${totals.temporaryBeneficiaryCount}`,
        cx,
        y + ROW_H / 2,
        totRoleW,
        'center'
      );
      cx += totRoleW;

      const numericTotals = [
        isAmountsBlank
          ? ''
          : (totals.supporterAmountSum + totals.beneficiaryAidSum).toLocaleString(),
        ...EVANGELISM_FISCAL_MONTH_LIST.map((m) =>
          isAmountsBlank ? '' : totals.monthlySums[m.key].toLocaleString()
        ),
        isAmountsBlank ? '' : totals.totalCollectedOrAid.toLocaleString()
      ];

      numericTotals.forEach((txt, offsetIdx) => {
        const col = cols[7 + offsetIdx];
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx, y, col.w, ROW_H);
        ctx.strokeStyle = '#334155';
        ctx.strokeRect(cx, y, col.w, ROW_H);
        if (txt) {
          ctx.fillStyle =
            offsetIdx === 0
              ? '#fda4af'
              : offsetIdx === numericTotals.length - 1
                ? '#6ee7b7'
                : '#ffffff';
          ctx.font = `800 15px ${FONT_STACK}`;
          drawTextClipped(txt, cx, y + ROW_H / 2, col.w, 'right');
        }
        cx += col.w;
      });
      y += ROW_H + 24;

      if (y + 30 < H - 36) {
        ctx.fillStyle = '#334155';
        ctx.font = `700 17px ${FONT_STACK}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText('ያዘጋጀው፦ _______________________', PAD_X, y);
        ctx.textAlign = 'center';
        ctx.fillText('የልጆች አገልግሎት አስተባባሪ፦ _______________________', W / 2, y);
        ctx.textAlign = 'right';
        ctx.fillText('የፍቅርና ርኅራሄ / ሰብሳቢ፦ _______________________', PAD_X + TABLE_W, y);
      }
    }

    ctx.fillStyle = '#64748b';
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText(`ቀን፦ ${todayStr}`, PAD_X, H - 18);
    ctx.textAlign = 'right';
    ctx.fillText(`ገጽ ${p + 1} ከ ${chunks.length}`, PAD_X + TABLE_W, H - 18);

    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    if (p > 0) pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  pdf.save(
    isNamesBlank
      ? `የልጆች_ፍቅርና_ርኅራሄ_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.pdf`
      : isAmountsBlank
        ? `የልጆች_ፍቅርና_ርኅራሄ_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.pdf`
        : `የልጆች_ፍቅርና_ርኅራሄ_${effectiveCount}_${currentYear}.pdf`
  );
}
