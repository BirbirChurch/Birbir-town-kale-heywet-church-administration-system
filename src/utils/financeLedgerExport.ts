import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { DepartmentFinanceRecord } from '../types';
import { formatDualDate, formatDualDateText } from './ethiopianDate';

export interface FinanceLedgerExportParams {
  records: DepartmentFinanceRecord[];
  unitName: string;
  currentYear: string;
  filterLabel?: string;
}

interface ComputedLedgerStats {
  income: number;
  expense: number;
  balance: number;
  incomeCount: number;
  expenseCount: number;
  runningBalanceById: Map<number, number>;
  categoryBreakdown: Array<{
    category: string;
    count: number;
    income: number;
    expense: number;
    net: number;
  }>;
}

const FONT_STACK = '"Noto Sans Ethiopic", "Nyala", "Abyssinica SIL", system-ui, sans-serif';

const escapeHtml = (value: string | number | undefined | null): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const sanitizeFileNamePart = (raw: string): string => {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return cleaned || 'ፋይናንስ';
};

const getSafeTodayLabel = (): string => {
  try {
    return formatDualDateText(new Date(), new Date().toISOString().split('T')[0]);
  } catch {
    return new Date().toISOString().split('T')[0];
  }
};

const formatMoney = (value: number): string => {
  const n = Number(value) || 0;
  return n.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2
  });
};

const formatMoneyBlankZero = (value: number): string => {
  const n = Number(value) || 0;
  return n > 0 ? formatMoney(n) : '';
};

const formatDateLines = (dateStr?: string): { primary: string; secondary: string } => {
  if (!dateStr || !dateStr.trim()) return { primary: '—', secondary: '' };
  const dual = formatDualDate(dateStr);
  if (!dual) {
    return { primary: dateStr.trim(), secondary: '' };
  }
  const timePart = dual.hasTime && dual.time ? ` · ${dual.time.ethTimeShort}` : '';
  return {
    primary: `${dual.ethWithEra}${timePart}`,
    secondary: dual.gregNumeric
  };
};

const formatAuditAndApprovalText = (rec: DepartmentFinanceRecord): string => {
  const parts: string[] = [];
  if (rec.auditStatus === 'verified') parts.push('በኦዲተር የተረጋገጠ');
  else if (rec.auditStatus === 'flagged') parts.push('ኦዲት ምልክት');
  else parts.push('ኦዲት ይጠብቃል');

  if (rec.type === 'ወጪ') {
    if (rec.approvalStatus === 'approved_chair') parts.push('በሰብሳቢ የተፈቀደ');
    else if (rec.approvalStatus === 'rejected_chair') parts.push('ያልተፈቀደ');
    else if (rec.approvalStatus === 'pending_chair') parts.push('ፈቃድ ይጠብቃል');
  }
  return parts.join(' / ');
};

function computeLedgerStats(records: DepartmentFinanceRecord[]): ComputedLedgerStats {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  const categoryMap = new Map<string, { count: number; income: number; expense: number }>();

  // Compute mathematically accurate running balance chronologically (oldest -> newest)
  const chronological = [...records].sort((a, b) => {
    const dateCmp = (a.date || '').localeCompare(b.date || '');
    if (dateCmp !== 0) return dateCmp;
    return (a.id || 0) - (b.id || 0);
  });

  const runningBalanceById = new Map<number, number>();
  let running = 0;

  chronological.forEach((rec) => {
    const amt = Number(rec.amount) || 0;
    const isIncome = rec.type === 'ገቢ';
    if (isIncome) {
      income += amt;
      incomeCount += 1;
      running += amt;
    } else {
      expense += amt;
      expenseCount += 1;
      running -= amt;
    }
    runningBalanceById.set(rec.id, running);

    const catKey = (rec.category || '').trim() || 'ያልተመደበ';
    const existing = categoryMap.get(catKey) || { count: 0, income: 0, expense: 0 };
    existing.count += 1;
    if (isIncome) existing.income += amt;
    else existing.expense += amt;
    categoryMap.set(catKey, existing);
  });

  const categoryBreakdown = Array.from(categoryMap.entries())
    .map(([category, v]) => ({
      category,
      count: v.count,
      income: v.income,
      expense: v.expense,
      net: v.income - v.expense
    }))
    .sort((a, b) => b.income + b.expense - (a.income + a.expense));

  return {
    income,
    expense,
    balance: income - expense,
    incomeCount,
    expenseCount,
    runningBalanceById,
    categoryBreakdown
  };
}

export function exportFinanceLedgerToExcel(params: FinanceLedgerExportParams): void {
  const { records, unitName, currentYear, filterLabel } = params;
  const stats = computeLedgerStats(records);
  const todayLabel = getSafeTodayLabel();
  const safeUnit = sanitizeFileNamePart(unitName);
  const safeYear = sanitizeFileNamePart(currentYear);

  const wb = XLSX.utils.book_new();

  const headerCols = [
    'ተ.ቁ',
    'ቀን (ዓ/ም እና እ.ኤ.አ)',
    'ዓይነት',
    'የሂሳብ ምድብ',
    'መግለጫ',
    'ደረሰኝ / ማጣቀሻ',
    'ኦዲት / ፈቃድ',
    'ገቢ (ብር)',
    'ወጪ (ብር)',
    'ቀሪ ሂሳብ (ብር)'
  ];

  const titleRows: Array<Array<string | number>> = [
    ['የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ'],
    [`${unitName} — የገቢ እና የወጪ መዝገብ (${currentYear} ዓ/ም)${filterLabel ? ` | ማጣሪያ፦ ${filterLabel}` : ''}`],
    [
      `የወጣበት ቀን፦ ${todayLabel} | ጠቅላላ መዝገቦች፦ ${records.length} | ገቢ፦ ${formatMoney(stats.income)} ብር | ወጪ፦ ${formatMoney(stats.expense)} ብር | ቀሪ ሂሳብ፦ ${formatMoney(stats.balance)} ብር`
    ],
    []
  ];

  const dataRows: Array<Array<string | number>> = records.map((rec, idx) => {
    const amt = Number(rec.amount) || 0;
    const isIncome = rec.type === 'ገቢ';
    const runningBal = stats.runningBalanceById.get(rec.id) ?? 0;
    return [
      idx + 1,
      formatDualDateText(rec.date, '—'),
      rec.type,
      rec.category || '',
      rec.description || '',
      rec.receiptOrRef || '—',
      formatAuditAndApprovalText(rec),
      isIncome ? amt : 0,
      isIncome ? 0 : amt,
      runningBal
    ];
  });

  const totalsRow: Array<string | number> = [
    '',
    'ጠቅላላ ድምር',
    `${records.length} መዝገቦች`,
    '',
    `ገቢ: ${stats.incomeCount} | ወጪ: ${stats.expenseCount}`,
    '',
    '',
    stats.income,
    stats.expense,
    stats.balance
  ];

  const wsData = [...titleRows, headerCols, ...dataRows, totalsRow];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: headerCols.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: headerCols.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: headerCols.length - 1 } }
  ];

  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 8 },
    { wch: 22 },
    { wch: 36 },
    { wch: 18 },
    { wch: 26 },
    { wch: 15 },
    { wch: 15 },
    { wch: 16 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'የገቢና_ወጪ_መዝገብ');

  // Summary & category breakdown sheet
  const summaryRows: Array<Array<string | number>> = [
    [`${unitName} — የገቢና ወጪ ማጠቃለያ (${currentYear} ዓ/ም)`],
    filterLabel ? [`ማጣሪያ፦ ${filterLabel}`] : ['ሁሉም መዝገቦች'],
    [`የወጣበት ቀን፦ ${todayLabel}`],
    [],
    ['አመልካች', 'ዋጋ'],
    ['ጠቅላላ መዝገቦች ብዛት', records.length],
    ['የገቢ መዝገቦች ብዛት', stats.incomeCount],
    ['የወጪ መዝገቦች ብዛት', stats.expenseCount],
    ['ጠቅላላ ገቢ (ብር)', stats.income],
    ['ጠቅላላ ወጪ (ብር)', stats.expense],
    ['ቀሪ ሂሳብ / ልዩነት (ብር)', stats.balance],
    [],
    ['የሂሳብ ምድብ ማጠቃለያ'],
    ['የሂሳብ ምድብ', 'ብዛት', 'ጠቅላላ ገቢ (ብር)', 'ጠቅላላ ወጪ (ብር)', 'ልዩነት (ብር)'],
    ...stats.categoryBreakdown.map((c) => [c.category, c.count, c.income, c.expense, c.net]),
    ['ጠቅላላ ድምር', records.length, stats.income, stats.expense, stats.balance]
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 4 } },
    { s: { r: 12, c: 0 }, e: { r: 12, c: 4 } }
  ];
  wsSummary['!cols'] = [
    { wch: 30 },
    { wch: 12 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 }
  ];

  XLSX.utils.book_append_sheet(wb, wsSummary, 'ማጠቃለያ');

  XLSX.writeFile(wb, `${safeUnit}_የገቢና_የወጪ_መዝገብ_${safeYear}.xlsx`);
}

export function exportFinanceLedgerToWord(params: FinanceLedgerExportParams): void {
  const { records, unitName, currentYear, filterLabel } = params;
  const stats = computeLedgerStats(records);
  const todayLabel = getSafeTodayLabel();
  const safeUnit = sanitizeFileNamePart(unitName);
  const safeYear = sanitizeFileNamePart(currentYear);

  const bodyRowsHtml =
    records.length === 0
      ? `<tr><td colspan="9" style="text-align:center;padding:18pt;color:#64748b;">ምንም የገቢ ወይም የወጪ መዝገብ አልተገኘም።</td></tr>`
      : records
          .map((rec, idx) => {
            const amt = Number(rec.amount) || 0;
            const isIncome = rec.type === 'ገቢ';
            const runningBal = stats.runningBalanceById.get(rec.id) ?? 0;
            const dateParts = formatDateLines(rec.date);
            const statusText = formatAuditAndApprovalText(rec);
            const rowBg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';

            return `<tr style="background:${rowBg};">
              <td style="text-align:center;color:#475569;">${idx + 1}</td>
              <td style="text-align:left;white-space:nowrap;">
                <div style="font-weight:bold;color:#0f172a;">${escapeHtml(dateParts.primary)}</div>
                ${
                  dateParts.secondary
                    ? `<div style="font-size:7pt;color:#64748b;">${escapeHtml(dateParts.secondary)}</div>`
                    : ''
                }
              </td>
              <td style="text-align:center;font-weight:bold;color:${
                isIncome ? '#047857' : '#be123c'
              };">${escapeHtml(rec.type)}</td>
              <td style="text-align:left;font-weight:bold;color:#1e293b;">${escapeHtml(
                rec.category || ''
              )}</td>
              <td style="text-align:left;color:#334155;">${escapeHtml(rec.description || '')}</td>
              <td style="text-align:left;">
                <div style="font-family:monospace;font-size:7.5pt;color:#334155;">${escapeHtml(
                  rec.receiptOrRef || '—'
                )}</div>
                <div style="font-size:7pt;color:${
                  rec.auditStatus === 'verified'
                    ? '#047857'
                    : rec.auditStatus === 'flagged'
                      ? '#be123c'
                      : '#64748b'
                };">${escapeHtml(statusText)}</div>
              </td>
              <td style="text-align:right;font-weight:bold;color:#065f46;background:${
                isIncome ? '#ecfdf5' : rowBg
              };">${escapeHtml(isIncome ? formatMoneyBlankZero(amt) : '')}</td>
              <td style="text-align:right;font-weight:bold;color:#9f1239;background:${
                !isIncome ? '#fff1f2' : rowBg
              };">${escapeHtml(!isIncome ? formatMoneyBlankZero(amt) : '')}</td>
              <td style="text-align:right;font-weight:bold;color:${
                runningBal >= 0 ? '#0f172a' : '#be123c'
              };">${escapeHtml(formatMoney(runningBal))}</td>
            </tr>`;
          })
          .join('');

  const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(unitName)} - የገቢ እና የወጪ መዝገብ (${escapeHtml(currentYear)})</title>
  <style>
    @page Section1 {
      size: 297mm 210mm;
      mso-page-orientation: landscape;
      margin: 10mm 10mm 10mm 10mm;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: "Noto Sans Ethiopic", "Nyala", "Abyssinica SIL", "Segoe UI", Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
    }
    table.ledger {
      width: 100%;
      border-collapse: collapse;
      font-size: 8pt;
    }
    table.ledger th, table.ledger td {
      border: 0.75pt solid #94a3b8;
      padding: 4pt 4.5pt;
      vertical-align: top;
    }
    table.ledger thead th {
      background: #0f172a;
      color: #ffffff;
      font-weight: bold;
      text-align: center;
      font-size: 8pt;
    }
    table.kpi {
      width: 100%;
      border-collapse: separate;
      border-spacing: 6pt 0;
      margin: 8pt -6pt 10pt -6pt;
    }
    table.kpi td {
      border: 0.75pt solid #cbd5e1;
      padding: 6pt 8pt;
      width: 25%;
    }
  </style>
</head>
<body>
  <div class="Section1">
    <div style="text-align:center;border-bottom:2pt solid #1e3a8a;padding-bottom:6pt;margin-bottom:8pt;">
      <div style="font-size:13.5pt;font-weight:bold;color:#1e3a8a;">
        የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ
      </div>
      <div style="font-size:11pt;font-weight:bold;color:#0f172a;margin-top:2pt;">
        ${escapeHtml(unitName)} — የገቢ እና የወጪ መዝገብ ሰንጠረዥ (${escapeHtml(currentYear)} ዓ/ም)
      </div>
      <div style="font-size:8pt;color:#475569;margin-top:2pt;">
        የወጣበት ቀን፦ ${escapeHtml(todayLabel)}${
          filterLabel ? ` &nbsp;|&nbsp; ማጣሪያ፦ ${escapeHtml(filterLabel)}` : ''
        }
      </div>
    </div>

    <table class="kpi">
      <tr>
        <td style="background:#f8fafc;">
          <div style="font-size:7pt;color:#475569;font-weight:bold;">ጠቅላላ መዝገቦች</div>
          <div style="font-size:11pt;font-weight:bold;color:#0f172a;margin-top:2pt;">${
            records.length
          } <span style="font-size:7.5pt;color:#64748b;">(ገቢ ${stats.incomeCount} · ወጪ ${
            stats.expenseCount
          })</span></div>
        </td>
        <td style="background:#ecfdf5;border-color:#6ee7b7;">
          <div style="font-size:7pt;color:#047857;font-weight:bold;">ጠቅላላ ገቢ</div>
          <div style="font-size:11pt;font-weight:bold;color:#065f46;margin-top:2pt;">${escapeHtml(
            formatMoney(stats.income)
          )} ብር</div>
        </td>
        <td style="background:#fff1f2;border-color:#fda4af;">
          <div style="font-size:7pt;color:#be123c;font-weight:bold;">ጠቅላላ ወጪ</div>
          <div style="font-size:11pt;font-weight:bold;color:#9f1239;margin-top:2pt;">${escapeHtml(
            formatMoney(stats.expense)
          )} ብር</div>
        </td>
        <td style="background:#eff6ff;border-color:#93c5fd;">
          <div style="font-size:7pt;color:#1d4ed8;font-weight:bold;">ቀሪ ሂሳብ</div>
          <div style="font-size:11pt;font-weight:bold;color:${
            stats.balance >= 0 ? '#1e3a8a' : '#be123c'
          };margin-top:2pt;">${escapeHtml(formatMoney(stats.balance))} ብር</div>
        </td>
      </tr>
    </table>

    <table class="ledger">
      <thead>
        <tr>
          <th style="width:26pt;">ተ.ቁ</th>
          <th style="width:82pt;text-align:left;">ቀን</th>
          <th style="width:34pt;">ዓይነት</th>
          <th style="width:84pt;text-align:left;">የሂሳብ ምድብ</th>
          <th style="width:140pt;text-align:left;">መግለጫ</th>
          <th style="width:94pt;text-align:left;">ደረሰኝ / ኦዲት</th>
          <th style="width:62pt;text-align:right;background:#065f46;">ገቢ (ብር)</th>
          <th style="width:62pt;text-align:right;background:#9f1239;">ወጪ (ብር)</th>
          <th style="width:66pt;text-align:right;background:#1e3a8a;">ቀሪ (ብር)</th>
        </tr>
      </thead>
      <tbody>
        ${bodyRowsHtml}
      </tbody>
      <tfoot>
        <tr style="background:#0f172a;color:#ffffff;font-weight:bold;">
          <td colspan="6" style="text-align:left;color:#ffffff;padding:5pt 6pt;">
            ጠቅላላ ድምር (${records.length} መዝገቦች — ገቢ ${stats.incomeCount} · ወጪ ${
              stats.expenseCount
            })
          </td>
          <td style="text-align:right;color:#6ee7b7;padding:5pt 4.5pt;">${escapeHtml(
            formatMoney(stats.income)
          )}</td>
          <td style="text-align:right;color:#fda4af;padding:5pt 4.5pt;">${escapeHtml(
            formatMoney(stats.expense)
          )}</td>
          <td style="text-align:right;color:#93c5fd;padding:5pt 4.5pt;">${escapeHtml(
            formatMoney(stats.balance)
          )}</td>
        </tr>
      </tfoot>
    </table>

    <table style="width:100%;margin-top:20pt;font-size:8.5pt;color:#334155;border:none;">
      <tr>
        <td style="width:33%;border:none;">ያዘጋጀው ስምና ፊርማ፦ _______________________</td>
        <td style="width:34%;text-align:center;border:none;">የዘርፍ ኃላፊ / ሰብሳቢ፦ _______________________</td>
        <td style="width:33%;text-align:right;border:none;">ገንዘብ ያዥ / ኦዲተር፦ _______________________</td>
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
  link.download = `${safeUnit}_የገቢና_የወጪ_መዝገብ_${safeYear}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  if (ctx.measureText(clean).width <= maxWidth) return [clean];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushWordHard = (word: string) => {
    let chunk = '';
    for (const ch of Array.from(word)) {
      const test = chunk + ch;
      if (ctx.measureText(test).width > maxWidth && chunk) {
        lines.push(chunk);
        if (lines.length >= maxLines) return;
        chunk = ch;
      } else {
        chunk = test;
      }
    }
    current = chunk;
  };

  for (const word of words) {
    if (lines.length >= maxLines) break;
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        current = '';
        if (lines.length >= maxLines) break;
      }
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        pushWordHard(word);
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [clean];
}

// High-DPI Canvas 2D multi-page A4 landscape renderer for crisp Ethiopic/Amharic glyphs in PDF
export async function exportFinanceLedgerToPdf(params: FinanceLedgerExportParams): Promise<void> {
  const { records, unitName, currentYear, filterLabel } = params;
  const stats = computeLedgerStats(records);
  const todayLabel = getSafeTodayLabel();
  const safeUnit = sanitizeFileNamePart(unitName);
  const safeYear = sanitizeFileNamePart(currentYear);

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness check failure
    }
  }

  // A4 landscape at 2x print quality (297 x 210 mm)
  const W = 2160;
  const H = 1520;
  const PAD_X = 40;
  const TABLE_W = W - PAD_X * 2; // 2080px
  const FOOTER_RESERVED = 64;
  const THEAD_H = 54;
  const LINE_H = 24;
  const CELL_PAD_Y = 12;
  const MIN_ROW_H = 52;
  const TOTALS_H = 54;
  const SIG_H = 112;

  const cols: Array<{
    label: string;
    w: number;
    align: 'left' | 'center' | 'right';
    headerBg: string;
    headerColor: string;
  }> = [
    { label: 'ተ.ቁ', w: 66, align: 'center', headerBg: '#0f172a', headerColor: '#ffffff' },
    { label: 'ቀን', w: 230, align: 'left', headerBg: '#0f172a', headerColor: '#ffffff' },
    { label: 'ዓይነት', w: 82, align: 'center', headerBg: '#0f172a', headerColor: '#ffffff' },
    { label: 'የሂሳብ ምድብ', w: 242, align: 'left', headerBg: '#0f172a', headerColor: '#ffffff' },
    { label: 'መግለጫ', w: 470, align: 'left', headerBg: '#0f172a', headerColor: '#ffffff' },
    { label: 'ደረሰኝ / ኦዲት', w: 270, align: 'left', headerBg: '#0f172a', headerColor: '#ffffff' },
    { label: 'ገቢ (ብር)', w: 170, align: 'right', headerBg: '#065f46', headerColor: '#ffffff' },
    { label: 'ወጪ (ብር)', w: 170, align: 'right', headerBg: '#9f1239', headerColor: '#ffffff' },
    { label: 'ቀሪ (ብር)', w: 180, align: 'right', headerBg: '#1e3a8a', headerColor: '#ffffff' }
  ];
  // Scale columns cleanly to exact TABLE_W
  const rawSum = cols.reduce((s, c) => s + c.w, 0);
  const scale = TABLE_W / rawSum;
  cols.forEach((c) => {
    c.w = Math.floor(c.w * scale);
  });
  const diffW = TABLE_W - cols.reduce((s, c) => s + c.w, 0);
  cols[4].w += diffW;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  interface PreparedRow {
    idx: number;
    rec: DepartmentFinanceRecord;
    dateLines: { primary: string; secondary: string };
    catLines: string[];
    descLines: string[];
    auditLines: { ref: string; status: string };
    incomeText: string;
    expenseText: string;
    balanceText: string;
    isIncome: boolean;
    runningBal: number;
    rowH: number;
  }

  const bodyFont = `500 17px ${FONT_STACK}`;
  ctx.font = bodyFont;

  const preparedRows: PreparedRow[] = records.map((rec, idx) => {
    const amt = Number(rec.amount) || 0;
    const isIncome = rec.type === 'ገቢ';
    const runningBal = stats.runningBalanceById.get(rec.id) ?? 0;
    const dateLines = formatDateLines(rec.date);
    const catLines = wrapCanvasText(ctx, rec.category || '', cols[3].w - 20, 3);
    const descLines = wrapCanvasText(ctx, rec.description || '', cols[4].w - 20, 4);
    const auditLines = {
      ref: (rec.receiptOrRef || '—').trim(),
      status: formatAuditAndApprovalText(rec)
    };
    const maxLineCount = Math.max(
      dateLines.secondary ? 2 : 1,
      catLines.length,
      descLines.length,
      2
    );
    const rowH = Math.max(MIN_ROW_H, maxLineCount * LINE_H + CELL_PAD_Y * 2);
    return {
      idx,
      rec,
      dateLines,
      catLines,
      descLines,
      auditLines,
      incomeText: isIncome ? formatMoneyBlankZero(amt) : '',
      expenseText: !isIncome ? formatMoneyBlankZero(amt) : '',
      balanceText: formatMoney(runningBal),
      isIncome,
      runningBal,
      rowH
    };
  });

  // Paginate dynamically based on exact row heights
  const FIRST_PAGE_CONTENT_START_Y = 266;
  const NEXT_PAGE_CONTENT_START_Y = 92;
  const MAX_Y = H - FOOTER_RESERVED;

  const pages: PreparedRow[][] = [];
  let currentPage: PreparedRow[] = [];
  let cursorY = FIRST_PAGE_CONTENT_START_Y + THEAD_H;

  if (preparedRows.length === 0) {
    pages.push([]);
  } else {
    preparedRows.forEach((row) => {
      if (currentPage.length > 0 && cursorY + row.rowH > MAX_Y) {
        pages.push(currentPage);
        currentPage = [];
        cursorY = NEXT_PAGE_CONTENT_START_Y + THEAD_H;
      }
      currentPage.push(row);
      cursorY += row.rowH;
    });
    if (currentPage.length > 0) {
      pages.push(currentPage);
    }
  }

  // Ensure room for totals + signature block on last page
  let extraSummaryPage = false;
  if (preparedRows.length > 0 && cursorY + TOTALS_H + SIG_H > MAX_Y) {
    extraSummaryPage = true;
    pages.push([]);
  }

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true
  });
  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();

  const drawTextClipped = (
    text: string,
    x: number,
    y: number,
    maxW: number,
    align: 'left' | 'center' | 'right',
    boxH = 30
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y - boxH / 2, maxW, boxH);
    ctx.clip();
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const tx = align === 'left' ? x + 10 : align === 'right' ? x + maxW - 10 : x + maxW / 2;
    ctx.fillText(text, tx, y);
    ctx.restore();
  };

  for (let p = 0; p < pages.length; p++) {
    if (p % 4 === 0) {
      await new Promise((r) => window.setTimeout(r, 0));
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const isFirst = p === 0;
    const isLast = p === pages.length - 1;
    let y = 34;

    if (isFirst) {
      // Top Church Header
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#1e3a8a';
      ctx.font = `800 32px ${FONT_STACK}`;
      ctx.fillText('የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ', W / 2, y);
      y += 42;

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 26px ${FONT_STACK}`;
      ctx.fillText(`${unitName} — የገቢ እና የወጪ መዝገብ (${currentYear} ዓ/ም)`, W / 2, y);
      y += 36;

      ctx.fillStyle = '#475569';
      ctx.font = `600 18px ${FONT_STACK}`;
      ctx.fillText(
        `የወጣበት ቀን፦ ${todayLabel}${filterLabel ? `  |  ማጣሪያ፦ ${filterLabel}` : ''}`,
        W / 2,
        y
      );
      y += 34;

      // KPI Summary Cards Strip
      const gap = 18;
      const cardW = (TABLE_W - gap * 3) / 4;
      const cardH = 68;
      const kpis = [
        {
          label: 'ጠቅላላ መዝገቦች',
          val: `${records.length} (ገቢ ${stats.incomeCount} · ወጪ ${stats.expenseCount})`,
          bg: '#f8fafc',
          border: '#cbd5e1',
          labelColor: '#475569',
          valColor: '#0f172a'
        },
        {
          label: 'ጠቅላላ ገቢ',
          val: `${formatMoney(stats.income)} ብር`,
          bg: '#ecfdf5',
          border: '#6ee7b7',
          labelColor: '#047857',
          valColor: '#065f46'
        },
        {
          label: 'ጠቅላላ ወጪ',
          val: `${formatMoney(stats.expense)} ብር`,
          bg: '#fff1f2',
          border: '#fda4af',
          labelColor: '#be123c',
          valColor: '#9f1239'
        },
        {
          label: 'ቀሪ ሂሳብ',
          val: `${formatMoney(stats.balance)} ብር`,
          bg: '#eff6ff',
          border: '#93c5fd',
          labelColor: '#1d4ed8',
          valColor: stats.balance >= 0 ? '#1e3a8a' : '#be123c'
        }
      ];

      kpis.forEach((k, i) => {
        const kx = PAD_X + i * (cardW + gap);
        ctx.fillStyle = k.bg;
        ctx.fillRect(kx, y, cardW, cardH);
        ctx.strokeStyle = k.border;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(kx, y, cardW, cardH);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = k.labelColor;
        ctx.font = `700 15px ${FONT_STACK}`;
        ctx.fillText(k.label, kx + 16, y + 11, cardW - 32);
        ctx.fillStyle = k.valColor;
        ctx.font = `800 22px ${FONT_STACK}`;
        ctx.fillText(k.val, kx + 16, y + 34, cardW - 32);
      });

      y = FIRST_PAGE_CONTENT_START_Y;
    } else {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#334155';
      ctx.font = `700 19px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      ctx.fillText(
        `${unitName} — የገቢ እና የወጪ መዝገብ (${currentYear} ዓ/ም)${filterLabel ? ` · ${filterLabel}` : ''}`,
        PAD_X,
        y + 18
      );
      ctx.textAlign = 'right';
      ctx.fillText(`ገጽ ${p + 1} / ${pages.length}`, PAD_X + TABLE_W, y + 18);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD_X, y + 40);
      ctx.lineTo(PAD_X + TABLE_W, y + 40);
      ctx.stroke();

      y = NEXT_PAGE_CONTENT_START_Y;
    }

    const slice = pages[p];
    const shouldDrawTableHeader = slice.length > 0 || (isFirst && preparedRows.length === 0) || !extraSummaryPage;

    if (shouldDrawTableHeader) {
      let cx = PAD_X;
      ctx.font = `800 18px ${FONT_STACK}`;
      cols.forEach((col) => {
        ctx.fillStyle = col.headerBg;
        ctx.fillRect(cx, y, col.w, THEAD_H);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cx, y, col.w, THEAD_H);
        ctx.fillStyle = col.headerColor;
        drawTextClipped(col.label, cx, y + THEAD_H / 2, col.w, col.align, THEAD_H);
        cx += col.w;
      });
      y += THEAD_H;
    }

    if (preparedRows.length === 0 && isFirst) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(PAD_X, y, TABLE_W, 90);
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(PAD_X, y, TABLE_W, 90);
      ctx.fillStyle = '#64748b';
      ctx.font = `600 20px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ምንም የገቢ ወይም የወጪ መዝገብ አልተገኘም።', W / 2, y + 45);
      y += 90;
    }

    // Body rows
    slice.forEach((row) => {
      const stripeBg = row.idx % 2 === 1 ? '#f8fafc' : '#ffffff';
      let cx = PAD_X;

      // Draw cell backgrounds & borders first
      cols.forEach((col, cIdx) => {
        let cellBg = stripeBg;
        if (cIdx === 6 && row.isIncome) cellBg = '#ecfdf5';
        if (cIdx === 7 && !row.isIncome) cellBg = '#fff1f2';
        ctx.fillStyle = cellBg;
        ctx.fillRect(cx, y, col.w, row.rowH);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx, y, col.w, row.rowH);
        cx += col.w;
      });

      // Reset x to render content
      cx = PAD_X;

      // Col 0: #
      ctx.fillStyle = '#475569';
      ctx.font = `600 17px ${FONT_STACK}`;
      drawTextClipped(String(row.idx + 1), cx, y + row.rowH / 2, cols[0].w, 'center', row.rowH);
      cx += cols[0].w;

      // Col 1: Date (stacked Eth + Greg)
      if (row.dateLines.secondary) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `700 16px ${FONT_STACK}`;
        drawTextClipped(row.dateLines.primary, cx, y + row.rowH / 2 - 11, cols[1].w, 'left', 26);
        ctx.fillStyle = '#64748b';
        ctx.font = `500 14px ${FONT_STACK}`;
        drawTextClipped(row.dateLines.secondary, cx, y + row.rowH / 2 + 12, cols[1].w, 'left', 22);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.font = `600 16px ${FONT_STACK}`;
        drawTextClipped(row.dateLines.primary, cx, y + row.rowH / 2, cols[1].w, 'left', row.rowH);
      }
      cx += cols[1].w;

      // Col 2: Type
      ctx.fillStyle = row.isIncome ? '#047857' : '#be123c';
      ctx.font = `800 17px ${FONT_STACK}`;
      drawTextClipped(row.rec.type, cx, y + row.rowH / 2, cols[2].w, 'center', row.rowH);
      cx += cols[2].w;

      // Col 3: Category (wrapped)
      ctx.fillStyle = '#1e293b';
      ctx.font = `700 16.5px ${FONT_STACK}`;
      const catBlockH = row.catLines.length * LINE_H;
      const catStartY = y + (row.rowH - catBlockH) / 2 + LINE_H / 2;
      row.catLines.forEach((line, li) => {
        drawTextClipped(line, cx, catStartY + li * LINE_H, cols[3].w, 'left', LINE_H + 6);
      });
      cx += cols[3].w;

      // Col 4: Description (wrapped)
      ctx.fillStyle = '#334155';
      ctx.font = `500 16.5px ${FONT_STACK}`;
      const descBlockH = row.descLines.length * LINE_H;
      const descStartY = y + (row.rowH - descBlockH) / 2 + LINE_H / 2;
      row.descLines.forEach((line, li) => {
        drawTextClipped(line, cx, descStartY + li * LINE_H, cols[4].w, 'left', LINE_H + 6);
      });
      cx += cols[4].w;

      // Col 5: Receipt & Audit status
      ctx.fillStyle = '#334155';
      ctx.font = `600 15.5px ${FONT_STACK}`;
      drawTextClipped(row.auditLines.ref, cx, y + row.rowH / 2 - 11, cols[5].w, 'left', 24);
      ctx.fillStyle =
        row.rec.auditStatus === 'verified'
          ? '#047857'
          : row.rec.auditStatus === 'flagged'
            ? '#be123c'
            : '#64748b';
      ctx.font = `600 14px ${FONT_STACK}`;
      drawTextClipped(row.auditLines.status, cx, y + row.rowH / 2 + 12, cols[5].w, 'left', 22);
      cx += cols[5].w;

      // Col 6: Income
      if (row.incomeText) {
        ctx.fillStyle = '#065f46';
        ctx.font = `800 17.5px ${FONT_STACK}`;
        drawTextClipped(row.incomeText, cx, y + row.rowH / 2, cols[6].w, 'right', row.rowH);
      }
      cx += cols[6].w;

      // Col 7: Expense
      if (row.expenseText) {
        ctx.fillStyle = '#9f1239';
        ctx.font = `800 17.5px ${FONT_STACK}`;
        drawTextClipped(row.expenseText, cx, y + row.rowH / 2, cols[7].w, 'right', row.rowH);
      }
      cx += cols[7].w;

      // Col 8: Running Balance
      ctx.fillStyle = row.runningBal >= 0 ? '#0f172a' : '#be123c';
      ctx.font = `700 17px ${FONT_STACK}`;
      drawTextClipped(row.balanceText, cx, y + row.rowH / 2, cols[8].w, 'right', row.rowH);

      y += row.rowH;
    });

    // Totals row & signature block on the final page
    if (isLast) {
      const labelSpanW = cols.slice(0, 6).reduce((s, c) => s + c.w, 0);
      let cx = PAD_X;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx, y, labelSpanW, TOTALS_H);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx, y, labelSpanW, TOTALS_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 19px ${FONT_STACK}`;
      drawTextClipped(
        `ጠቅላላ ድምር (${records.length} መዝገቦች — ገቢ ${stats.incomeCount} · ወጪ ${stats.expenseCount})`,
        cx,
        y + TOTALS_H / 2,
        labelSpanW,
        'left',
        TOTALS_H
      );
      cx += labelSpanW;

      const totalCols = [
        { text: formatMoney(stats.income), color: '#6ee7b7', w: cols[6].w },
        { text: formatMoney(stats.expense), color: '#fda4af', w: cols[7].w },
        { text: formatMoney(stats.balance), color: '#93c5fd', w: cols[8].w }
      ];
      totalCols.forEach((tc) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx, y, tc.w, TOTALS_H);
        ctx.strokeStyle = '#334155';
        ctx.strokeRect(cx, y, tc.w, TOTALS_H);
        ctx.fillStyle = tc.color;
        ctx.font = `800 18.5px ${FONT_STACK}`;
        drawTextClipped(tc.text, cx, y + TOTALS_H / 2, tc.w, 'right', TOTALS_H);
        cx += tc.w;
      });

      y += TOTALS_H + 40;
      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${FONT_STACK}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText('ያዘጋጀው ስምና ፊርማ፦ _______________________', PAD_X, y);
      ctx.textAlign = 'center';
      ctx.fillText('የዘርፍ ኃላፊ / ሰብሳቢ፦ _______________________', W / 2, y);
      ctx.textAlign = 'right';
      ctx.fillText('ገንዘብ ያዥ / ኦዲተር፦ _______________________', PAD_X + TABLE_W, y);
    }

    // Page footer
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, H - 46);
    ctx.lineTo(PAD_X + TABLE_W, H - 46);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText(`${unitName} · ${todayLabel}`, PAD_X, H - 16);
    ctx.textAlign = 'right';
    ctx.fillText(`ገጽ ${p + 1} ከ ${pages.length}`, PAD_X + TABLE_W, H - 16);

    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    if (p > 0) pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  pdf.save(`${safeUnit}_የገቢና_የወጪ_መዝገብ_${safeYear}.pdf`);
}
