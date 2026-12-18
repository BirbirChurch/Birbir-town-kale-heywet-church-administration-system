import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { EvangelismFiscalMonthKey } from '../types';

export interface FiscalMonthDef {
  key: EvangelismFiscalMonthKey;
  am: string;
  shortAm: string;
  en: string;
}

export const EVANGELISM_FISCAL_MONTH_LIST: ReadonlyArray<FiscalMonthDef> = [
  { key: 'hamle', am: 'ሐምሌ', shortAm: 'ሐምሌ', en: 'Hamle' },
  { key: 'nehase', am: 'ነሐሴ', shortAm: 'ነሐሴ', en: 'Nehase' },
  { key: 'meskerem', am: 'መስከረም', shortAm: 'መስከ', en: 'Meskerem' },
  { key: 'tikimt', am: 'ጥቅምት', shortAm: 'ጥቅም', en: 'Tikimt' },
  { key: 'hidar', am: 'ኅዳር', shortAm: 'ኅዳር', en: 'Hidar' },
  { key: 'tahsas', am: 'ታኅሣሥ', shortAm: 'ታኅሣ', en: 'Tahsas' },
  { key: 'tir', am: 'ጥር', shortAm: 'ጥር', en: 'Tir' },
  { key: 'yekatit', am: 'የካቲት', shortAm: 'የካቲ', en: 'Yekatit' },
  { key: 'megabit', am: 'መጋቢት', shortAm: 'መጋቢ', en: 'Megabit' },
  { key: 'miazia', am: 'ሚያዝያ', shortAm: 'ሚያዝ', en: 'Miazia' },
  { key: 'ginbot', am: 'ግንቦት', shortAm: 'ግንቦ', en: 'Ginbot' },
  { key: 'sene', am: 'ሰኔ', shortAm: 'ሰኔ', en: 'Sene' }
];

export type PaymentExportBlankMode = 'none' | 'amounts_only' | 'full_blank';

export interface EvangelismPaymentExportRow {
  rowKey: string;
  savedRecordId?: number;
  linkedMemberId?: number;
  memberCode?: string;
  memberName: string;
  gender: 'ወ' | 'ሴ';
  age?: number | string;
  chapel?: string;
  phone?: string;
  pledgedAmount: number;
  monthlyPayments: { [K in EvangelismFiscalMonthKey]?: number };
  totalPaid: number;
  annualPledge: number;
  balance: number;
  notes?: string;
}

export interface EvangelismPaymentExportTotals {
  count: number;
  contributingCount: number;
  maleCount: number;
  femaleCount: number;
  monthlyPledgeSum: number;
  annualPledgeSum: number;
  totalCollected: number;
  monthlySums: Record<EvangelismFiscalMonthKey, number>;
}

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

const resolveBlankMode = (
  blankMode?: PaymentExportBlankMode,
  blankForm?: boolean
): PaymentExportBlankMode => {
  if (blankMode) return blankMode;
  return blankForm ? 'amounts_only' : 'none';
};

export function exportPaymentTableToExcel(params: {
  rows: EvangelismPaymentExportRow[];
  currentYear: string;
  totals: EvangelismPaymentExportTotals;
  filterLabel?: string;
  blankForm?: boolean;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
}): void {
  const { rows, currentYear, totals, filterLabel, blankForm, blankMode, blankRowCount } = params;
  const mode = resolveBlankMode(blankMode, blankForm);
  const isAmountsBlank = mode !== 'none';
  const isNamesBlank = mode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;

  const headerRow = [
    'ተ.ቁ',
    'የአባል ኮድ',
    'ሙሉ ስም',
    'ጾታ',
    'ዕድሜ',
    'ቻፕል',
    'ቃል የገቡት ብር (በወር)',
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
        ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ''),
        '',
        '',
        '',
        ''
      ])
    : rows.map((rec, idx) => [
        idx + 1,
        rec.memberCode || '',
        rec.memberName,
        rec.gender,
        rec.age ?? '',
        rec.chapel || '',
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
    `ጠቅላላ ድምር (${effectiveCount} አባላት)`,
    isNamesBlank ? '' : `ወ:${totals.maleCount} / ሴ:${totals.femaleCount}`,
    '',
    '',
    isAmountsBlank ? '' : totals.monthlyPledgeSum,
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => (isAmountsBlank ? '' : totals.monthlySums[m.key])),
    isAmountsBlank ? '' : totals.totalCollected,
    isAmountsBlank ? '' : totals.annualPledgeSum,
    isAmountsBlank ? '' : Math.max(0, totals.annualPledgeSum - totals.totalCollected),
    ''
  ];

  const titleLine = isNamesBlank
    ? `የወንጌል አገልግሎት የአባላት ተሳትፎ ክፍያ መሰብሰቢያ ባዶ ቅጽ — ስም መጻፊያ ቦታ ባዶ (${currentYear} ዓ/ም — ከሐምሌ እስከ ሰኔ)`
    : isAmountsBlank
      ? `የወንጌል አገልግሎት የአባላት ተሳትፎ ክፍያ መሰብሰቢያ ባዶ ቅጽ (${currentYear} ዓ/ም — ከሐምሌ እስከ ሰኔ)`
      : `የወንጌል አገልግሎት የአባላት ተሳትፎ ክፍያ መሰብሰቢያ ሰንጠረዥ (${currentYear} ዓ/ም — ከሐምሌ እስከ ሰኔ)`;
  const subLine = `የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ | ጠቅላላ ረድፎች: ${effectiveCount}${
    isNamesBlank
      ? ' (ስም መጻፊያና ክፍያ ባዶ ቅጽ)'
      : isAmountsBlank
        ? ' (ባዶ መሰብሰቢያ ቅጽ)'
        : ` | የከፈሉ/ቃል የገቡ: ${totals.contributingCount}`
  }${filterLabel ? ` | ማጣሪያ: ${filterLabel}` : ''}`;

  const aoa = [[titleLine], [subLine], [], headerRow, ...dataRows, footerRow];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: isNamesBlank ? 32 : 26 },
    { wch: 6 },
    { wch: 7 },
    { wch: 16 },
    { wch: 14 },
    ...EVANGELISM_FISCAL_MONTH_LIST.map(() => ({ wch: 10 })),
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, `ክፍያ_${currentYear}`);
  XLSX.writeFile(
    wb,
    isNamesBlank
      ? `የወንጌል_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.xlsx`
      : isAmountsBlank
        ? `የወንጌል_አባላት_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.xlsx`
        : `የወንጌል_አባላት_ክፍያ_ሰንጠረዥ_${currentYear}.xlsx`
  );
}

export function exportPaymentTableToWord(params: {
  rows: EvangelismPaymentExportRow[];
  currentYear: string;
  totals: EvangelismPaymentExportTotals;
  filterLabel?: string;
  blankForm?: boolean;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
}): void {
  const { rows, currentYear, totals, filterLabel, blankForm, blankMode, blankRowCount } = params;
  const mode = resolveBlankMode(blankMode, blankForm);
  const isAmountsBlank = mode !== 'none';
  const isNamesBlank = mode === 'full_blank';
  const effectiveCount = isNamesBlank ? Math.max(1, blankRowCount ?? rows.length) : rows.length;
  const todayStr = getSafeTodayLabel();

  const blankMonthCells = EVANGELISM_FISCAL_MONTH_LIST.map(() => '<td></td>').join('');

  const bodyRowsHtml = isNamesBlank
    ? Array.from({ length: effectiveCount }, (_, idx) => {
        const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
        return `<tr style="background:${bg};height:17pt;"><td style="text-align:center;">${
          idx + 1
        }</td><td></td><td></td><td></td><td></td><td></td>${blankMonthCells}<td></td><td></td></tr>`;
      }).join('')
    : rows
        .map(
          (rec, idx) => `
      <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-weight:bold;">${escapeHtml(rec.memberName)}${
          rec.memberCode
            ? `<div style="font-size:7pt;color:#64748b;font-weight:normal;">${escapeHtml(
                rec.memberCode
              )}</div>`
            : ''
        }</td>
        <td style="text-align:center;">${escapeHtml(rec.gender)}</td>
        <td style="text-align:center;">${escapeHtml(rec.age ?? '')}</td>
        <td>${escapeHtml(rec.chapel || '')}</td>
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
  <title>የወንጌል አገልግሎት የአባላት ክፍያ መሰብሰቢያ ${
    isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ ቅጽ' : 'ሰንጠረዥ'
  } - ${escapeHtml(currentYear)}</title>
  <style>
    @page WordSection1 {
      size: A4 landscape;
      margin: 9mm 9mm 9mm 9mm;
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
      font-size: 7.5pt;
    }
    table.ledger thead {
      display: table-header-group;
    }
    table.ledger tr {
      page-break-inside: avoid;
    }
    table.ledger th, table.ledger td {
      border: 0.6pt solid #475569;
      padding: 2.5pt 3pt;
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
    <table style="width:100%;border-bottom:2pt solid #047857;margin-bottom:6pt;padding-bottom:4pt;">
      <tr>
        <td style="text-align:center;">
          <div style="font-size:13pt;font-weight:bold;color:#065f46;">የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ</div>
          <div style="font-size:11pt;font-weight:bold;color:#0f172a;">የወንጌል አገልግሎት የአባላት ተሳትፎ ክፍያ መሰብሰቢያ ${
            isNamesBlank
              ? 'ባዶ ቅጽ (ስም መጻፊያ ቦታ ባዶ)'
              : isAmountsBlank
                ? 'ባዶ ቅጽ'
                : 'ሰንጠረዥ'
          } (${escapeHtml(currentYear)} ዓ/ም — ከሐምሌ እስከ ሰኔ)</div>
          <div style="font-size:8.5pt;color:#475569;margin-top:2pt;">
            ${
              isNamesBlank
                ? `ጠቅላላ ባዶ ረድፎች፦ <b>${effectiveCount}</b> | ሁኔታ፦ <b>ስም መጻፊያና ወርሃዊ ክፍያ ሙሉ ባዶ ቅጽ</b>`
                : isAmountsBlank
                  ? `ጠቅላላ የአባላት ብዛት፦ <b>${totals.count}</b> (ወንድ ${totals.maleCount} · ሴት ${totals.femaleCount}) | ሁኔታ፦ <b>ሙሉ ባዶ የመመዝገቢያ ቅጽ</b>`
                  : `ጠቅላላ የአባላት ብዛት፦ <b>${totals.count}</b> (ወንድ ${totals.maleCount} · ሴት ${totals.femaleCount}) | የከፈሉ / ቃል የገቡ፦ <b>${totals.contributingCount}</b> | ወርሃዊ ቃል፦ <b>${totals.monthlyPledgeSum.toLocaleString()} ብር</b> | ጠቅላላ የተሰበሰበ፦ <b>${totals.totalCollected.toLocaleString()} ብር</b>`
            }
            ${filterLabel && !isNamesBlank ? ` | ማጣሪያ፦ <b>${escapeHtml(filterLabel)}</b>` : ''} |
            ቀን፦ ${escapeHtml(todayStr)}
          </div>
        </td>
      </tr>
    </table>

    <table class="ledger">
      <thead>
        <tr>
          <th style="width:24pt;">ተ.ቁ</th>
          <th style="width:${isNamesBlank ? '106pt' : '92pt'};text-align:left;">የአባል ሙሉ ስም</th>
          <th style="width:20pt;">ጾታ</th>
          <th style="width:24pt;">ዕድሜ</th>
          <th style="width:${isNamesBlank ? '46pt' : '52pt'};text-align:left;">ቻፕል</th>
          <th style="width:40pt;background:#dbeafe;">ቃል ብር</th>
          ${EVANGELISM_FISCAL_MONTH_LIST.map(
            (m) => `<th style="width:31pt;">${escapeHtml(m.am)}</th>`
          ).join('')}
          <th style="width:42pt;background:#d1fae5;">ጠቅላላ ክፍያ</th>
          <th style="width:38pt;">ቀሪ ሂሳብ</th>
        </tr>
      </thead>
      <tbody>
        ${bodyRowsHtml}
      </tbody>
      <tfoot>
        <tr style="background:#0f172a;color:#ffffff;font-weight:bold;">
          <td colspan="2" style="text-align:left;color:#ffffff;">ጠቅላላ ድምር (${effectiveCount} አባላት)</td>
          <td colspan="3" style="text-align:center;color:#e2e8f0;">${
            isNamesBlank ? '' : `ወ:${totals.maleCount} / ሴ:${totals.femaleCount}`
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
        <td style="width:34%;text-align:center;">የወንጌል አገልግሎት ዘርፍ ኃላፊ፦ _______________________</td>
        <td style="width:33%;text-align:right;">ያረጋገጠው / ገንዘብ ያዥ፦ _______________________</td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  const blob = new Blob(['\uFEFF', htmlDoc], {
    type: 'application/msword;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = isNamesBlank
    ? `የወንጌል_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.doc`
    : isAmountsBlank
      ? `የወንጌል_አባላት_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.doc`
      : `የወንጌል_አባላት_ክፍያ_ሰንጠረዥ_${currentYear}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Fast HTML5 Canvas 2D multi-page A4 landscape renderer so even 5,000+ rows export cleanly with crisp Ethiopic glyphs
export async function exportPaymentTableToPdf(params: {
  rows: EvangelismPaymentExportRow[];
  currentYear: string;
  totals: EvangelismPaymentExportTotals;
  filterLabel?: string;
  blankForm?: boolean;
  blankMode?: PaymentExportBlankMode;
  blankRowCount?: number;
  onProgress?: (currentPage: number, totalPages: number) => void;
}): Promise<void> {
  const {
    rows,
    currentYear,
    totals,
    filterLabel,
    blankForm,
    blankMode,
    blankRowCount,
    onProgress
  } = params;
  const mode = resolveBlankMode(blankMode, blankForm);
  const isAmountsBlank = mode !== 'none';
  const isNamesBlank = mode === 'full_blank';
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
    Array<{ rec: EvangelismPaymentExportRow | null; globalIndex: number }>
  > = [];

  if (effectiveCount === 0) {
    chunks.push([]);
  } else {
    let cursor = 0;
    while (cursor < effectiveCount) {
      const cap = chunks.length === 0 ? firstPageCap : nextPageCap;
      const end = Math.min(effectiveCount, cursor + cap);
      const slice: Array<{ rec: EvangelismPaymentExportRow | null; globalIndex: number }> = [];
      for (let idx = cursor; idx < end; idx++) {
        slice.push({
          rec: isNamesBlank ? null : rows[idx] ?? null,
          globalIndex: idx
        });
      }
      chunks.push(slice);
      cursor = end;
    }
  }

  // Canvas geometry at 2x print quality for A4 landscape (297 x 210 mm)
  const W = 2160;
  const H = 1520;
  const PAD_X = 36;
  const TABLE_W = W - PAD_X * 2; // 2088px total

  // Extra space for Name column when blank for handwriting
  const cols: Array<{
    label: string;
    w: number;
    align: 'left' | 'center' | 'right';
    headerBg?: string;
    cellBg?: string;
  }> = [
    { label: 'ተ.ቁ', w: 62, align: 'center' },
    { label: 'የአባል ሙሉ ስም', w: isNamesBlank ? 320 : 286, align: 'left' },
    { label: 'ጾታ', w: 46, align: 'center' },
    { label: 'ዕድሜ', w: 54, align: 'center' },
    { label: 'ቻፕል', w: isNamesBlank ? 124 : 140, align: 'left' },
    { label: 'ቃል ብር', w: 94, align: 'right', headerBg: '#dbeafe', cellBg: '#eff6ff' },
    ...EVANGELISM_FISCAL_MONTH_LIST.map((m) => ({
      label: m.am,
      w: 97,
      align: 'right' as const
    })),
    { label: 'ጠቅላላ', w: 114, align: 'right', headerBg: '#d1fae5', cellBg: '#ecfdf5' },
    { label: 'ቀሪ', w: 110, align: 'right' }
  ];

  const FONT_STACK = '"Noto Sans Ethiopic", "Nyala", "Abyssinica SIL", system-ui, sans-serif';

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth(); // 297
  const pageHeightMm = pdf.internal.pageSize.getHeight(); // 210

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

    if (p % 6 === 0) {
      await new Promise((r) => window.setTimeout(r, 0));
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const isFirst = p === 0;
    const isLast = p === chunks.length - 1;
    let y = 36;

    if (isFirst) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#065f46';
      ctx.font = `800 30px ${FONT_STACK}`;
      ctx.fillText('የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ', W / 2, y);
      y += 38;

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 25px ${FONT_STACK}`;
      ctx.fillText(
        `የወንጌል አገልግሎት የአባላት ተሳትፎ ክፍያ መሰብሰቢያ ${
          isNamesBlank
            ? 'ባዶ ቅጽ (ስም መጻፊያ ቦታ ባዶ)'
            : isAmountsBlank
              ? 'ባዶ ቅጽ'
              : 'ሰንጠረዥ'
        } (${currentYear} ዓ/ም — ከሐምሌ እስከ ሰኔ)`,
        W / 2,
        y
      );
      y += 34;

      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${FONT_STACK}`;
      const statsStr = isNamesBlank
        ? `ጠቅላላ ባዶ ረድፎች፦ ${effectiveCount}  |  ስም መጻፊያና ወርሃዊ ክፍያ ሙሉ ባዶ ቅጽ (ገጽ 1 / ${chunks.length})`
        : isAmountsBlank
          ? `ጠቅላላ አባላት፦ ${totals.count} (ወንድ ${totals.maleCount} · ሴት ${totals.femaleCount})  |  ሙሉ ባዶ የመመዝገቢያ ቅጽ${
              filterLabel ? `  |  ማጣሪያ፦ ${filterLabel}` : ''
            }`
          : `ጠቅላላ አባላት፦ ${totals.count} (ወንድ ${totals.maleCount} · ሴት ${totals.femaleCount})  |  የከፈሉ / ቃል የገቡ፦ ${
              totals.contributingCount
            }  |  ወርሃዊ ቃል፦ ${totals.monthlyPledgeSum.toLocaleString()} ብር  |  ጠቅላላ የተሰበሰበ፦ ${totals.totalCollected.toLocaleString()} ብር${
              filterLabel ? `  |  ማጣሪያ፦ ${filterLabel}` : ''
            }`;
      ctx.fillText(statsStr, W / 2, y);
      y += 32;

      ctx.strokeStyle = '#047857';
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
        `የብርብር ከተማ ቃለ ሕይወት ቤ/ክ — የወንጌል አገልግሎት ክፍያ ${
          isNamesBlank ? 'ስም ባዶ ቅጽ' : isAmountsBlank ? 'ባዶ ቅጽ' : 'ሰንጠረዥ'
        } (${currentYear} ዓ/ም)`,
        PAD_X,
        y + 12
      );
      ctx.textAlign = 'right';
      ctx.fillText(`ገጽ ${p + 1} / ${chunks.length}`, PAD_X + TABLE_W, y + 12);
      y += 32;
    }

    // Table Header
    let cx = PAD_X;
    ctx.font = `800 17px ${FONT_STACK}`;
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

    // Table Body Rows
    const pageSlice = chunks[p];
    pageSlice.forEach(({ rec, globalIndex }) => {
      cx = PAD_X;
      const stripeBg = globalIndex % 2 === 1 ? '#f8fafc' : '#ffffff';

      const values: string[] = rec
        ? [
            String(globalIndex + 1),
            rec.memberName,
            rec.gender,
            rec.age !== undefined && rec.age !== null ? String(rec.age) : '',
            rec.chapel || '',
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
              : cIdx === 5
                ? '#1e3a8a'
                : cIdx === cols.length - 2
                  ? '#065f46'
                  : cIdx === cols.length - 1
                    ? '#92400e'
                    : '#1e293b';
          ctx.font =
            cIdx === 1 || cIdx === 5 || cIdx === cols.length - 2
              ? `700 16px ${FONT_STACK}`
              : `500 16px ${FONT_STACK}`;
          drawTextClipped(textVal, cx, y + ROW_H / 2, col.w, col.align);
        }
        cx += col.w;
      });
      y += ROW_H;
    });

    // Final Totals Row & Signature Block on Last Page
    if (isLast) {
      cx = PAD_X;
      const totCol0W = cols[0].w + cols[1].w;
      const totColMidW = cols[2].w + cols[3].w + cols[4].w;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, totCol0W, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, totCol0W, ROW_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 17px ${FONT_STACK}`;
      drawTextClipped(`ጠቅላላ ድምር (${effectiveCount} አባላት)`, cx, y + ROW_H / 2, totCol0W, 'left');
      cx += totCol0W;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, totColMidW, ROW_H);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(cx, y, totColMidW, ROW_H);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `700 16px ${FONT_STACK}`;
      drawTextClipped(
        isNamesBlank ? '' : `ወ:${totals.maleCount} · ሴ:${totals.femaleCount}`,
        cx,
        y + ROW_H / 2,
        totColMidW,
        'center'
      );
      cx += totColMidW;

      const numericTotals = [
        isAmountsBlank ? '' : totals.monthlyPledgeSum.toLocaleString(),
        ...EVANGELISM_FISCAL_MONTH_LIST.map((m) =>
          isAmountsBlank ? '' : totals.monthlySums[m.key].toLocaleString()
        ),
        isAmountsBlank ? '' : totals.totalCollected.toLocaleString(),
        isAmountsBlank ? '' : Math.max(0, totals.annualPledgeSum - totals.totalCollected).toLocaleString()
      ];

      numericTotals.forEach((txt, offsetIdx) => {
        const col = cols[5 + offsetIdx];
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
          ctx.font = `800 16px ${FONT_STACK}`;
          drawTextClipped(txt, cx, y + ROW_H / 2, col.w, 'right');
        }
        cx += col.w;
      });
      y += ROW_H + 26;

      if (y + 30 < H - 36) {
        ctx.fillStyle = '#334155';
        ctx.font = `700 18px ${FONT_STACK}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText('ያዘጋጀው፦ _______________________', PAD_X, y);
        ctx.textAlign = 'center';
        ctx.fillText('የወንጌል አገልግሎት ዘርፍ ኃላፊ፦ _______________________', W / 2, y);
        ctx.textAlign = 'right';
        ctx.fillText('ያረጋገጠው / ገንዘብ ያዥ፦ _______________________', PAD_X + TABLE_W, y);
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
      ? `የወንጌል_ስም_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.pdf`
      : isAmountsBlank
        ? `የወንጌል_አባላት_ባዶ_ቅጽ_${effectiveCount}_${currentYear}.pdf`
        : `የወንጌል_አባላት_ክፍያ_ሰንጠረዥ_${currentYear}.pdf`
  );
}
