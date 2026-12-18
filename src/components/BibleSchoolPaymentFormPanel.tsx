import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit2,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  Landmark,
  Loader2,
  PenTool,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Wallet,
  X
} from 'lucide-react';
import {
  BibleSchoolCourseRecord,
  BibleSchoolPaymentFormRecord,
  BibleSchoolPaymentFormRow,
  BibleSchoolPaymentFormSignatory,
  BibleSchoolTeacherCoursePaymentRecord,
  BibleSchoolTeacherCourseRateConfig,
  BibleSchoolTeacherRecord,
  ChurchMember,
  DepartmentFinanceRecord,
  ExpenseOrderType
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { generateUniqueId } from '../utils/idGenerator';
import {
  ETHIOPIAN_MONTHS_AM,
  WEEKDAYS_MON_TO_SUN_SHORT_AM,
  ethiopianToGregorian,
  ethiopianToIso,
  formatDualDate,
  formatDualDateText,
  getEthiopianDaysInMonth,
  getTodayIsoDate,
  getWeekdayIndexMon0
} from '../utils/ethiopianDate';
import { exportElementAsPdf } from '../utils/exportToImage';
import { DualDateInput } from './DualDate';
import { ExportPhotoButton } from './ExportPhotoButton';
import { SignaturePadModal } from './SignaturePadModal';
import { ChurchLogoBadge } from './ChurchLogoBadge';
import churchLogoImg from '../assets/church-logo.jpg';

export interface ExpenseOrderTypeMeta {
  key: ExpenseOrderType;
  labelAm: string;
  labelEn: string;
  rowCategoryLabel: string;
  financeCategory: string;
  defaultReason: string;
  voucherCode: string;
  itemPlaceholder: string;
  suggestions: string[];
}

export const EXPENSE_ORDER_TYPES: ExpenseOrderTypeMeta[] = [
  {
    key: 'teacher_payment',
    labelAm: 'የመምህራን ክፍያ',
    labelEn: 'Teacher Payout',
    rowCategoryLabel: 'የመምህራን ክፍያ',
    financeCategory: 'የመምህራን ክፍያ (የክፍያ ቅጽ)',
    defaultReason: 'ለመምህራን የኮርስ ማስተማር ክፍያ',
    voucherCode: 'ክፍያ',
    itemPlaceholder: 'የትምህርት ዓይነት...',
    suggestions: []
  },
  {
    key: 'goods_purchase',
    labelAm: 'ዕቃ ግዥ',
    labelEn: 'Goods Purchase',
    rowCategoryLabel: 'ዕቃ ግዥ',
    financeCategory: 'ዕቃ ግዥ (የወጪ ማዘዣ)',
    defaultReason: 'ለዕቃ ግዥ የተዘጋጀ የወጪ ማዘዣ',
    voucherCode: 'ዕቃ',
    itemPlaceholder: 'ምሳሌ፦ የኤ4 ወረቀት፣ ብዕር፣ ማርከር፣ መጽሐፍ...',
    suggestions: [
      'የኤ4 ወረቀት እና ብዕር ግዥ',
      'የነጭ ሰሌዳ ማርከርና ኢሬዘር ግዥ',
      'የመጻሕፍትና የማስተማሪያ ማኑዋል ግዥ',
      'የክፍልና የቢሮ ቋሚ ዕቃ ግዥ',
      'የጽዳት ዕቃዎች ግዥ'
    ]
  },
  {
    key: 'transport',
    labelAm: 'ትራንስፖርት',
    labelEn: 'Transport',
    rowCategoryLabel: 'ትራንስፖርት',
    financeCategory: 'ትራንስፖርት (የወጪ ማዘዣ)',
    defaultReason: 'ለትራንስፖርት ክፍያ የተዘጋጀ የወጪ ማዘዣ',
    voucherCode: 'ትራን',
    itemPlaceholder: 'ምሳሌ፦ የመምህር መጓጓዣ / የዕቃ ማጓጓዣ...',
    suggestions: [
      'የመምህር የመጓጓዣ ትራንስፖርት ክፍያ',
      'የዕቃ ማጓጓዣ ትራንስፖርት',
      'የአገልግሎት ጉዞ ትራንስፖርት',
      'የከተማ ውስጥ ታክሲ / ባጃጅ ክፍያ'
    ]
  },
  {
    key: 'per_diem',
    labelAm: 'ውሎ አበል',
    labelEn: 'Per Diem',
    rowCategoryLabel: 'ውሎ አበል',
    financeCategory: 'ውሎ አበል (የወጪ ማዘዣ)',
    defaultReason: 'ለውሎ አበል ክፍያ የተዘጋጀ የወጪ ማዘዣ',
    voucherCode: 'አበል',
    itemPlaceholder: 'ምሳሌ፦ የ3 ቀን ውሎ አበል / የመስክ ጉዞ አበል...',
    suggestions: [
      'የመምህር የቀን ውሎ አበል',
      'የአገልጋይ / የስልጠና ውሎ አበል',
      'የጉዞና የመስክ አገልግሎት ውሎ አበል'
    ]
  },
  {
    key: 'hospitality',
    labelAm: 'መስተንግዶ',
    labelEn: 'Hospitality',
    rowCategoryLabel: 'መስተንግዶ',
    financeCategory: 'መስተንግዶ (የወጪ ማዘዣ)',
    defaultReason: 'ለመስተንግዶ ወጪ የተዘጋጀ የወጪ ማዘዣ',
    voucherCode: 'መስተ',
    itemPlaceholder: 'ምሳሌ፦ የሻይ ቡና / የእንግዶች ምሳ መስተንግዶ...',
    suggestions: [
      'የመምህራንና የእንግዶች ሻይ ቡና መስተንግዶ',
      'የስብሰባ ምሳና መጠጥ መስተንግዶ',
      'የምረቃና የልዩ ጉባኤ መስተንግዶ'
    ]
  },
  {
    key: 'labor_hire',
    labelAm: 'የእጅ ኪራይ',
    labelEn: 'Labor Hire',
    rowCategoryLabel: 'የእጅ ኪራይ',
    financeCategory: 'የእጅ ኪራይ (የወጪ ማዘዣ)',
    defaultReason: 'ለእጅ ኪራይ ክፍያ የተዘጋጀ የወጪ ማዘዣ',
    voucherCode: 'ኪራይ',
    itemPlaceholder: 'ምሳሌ፦ የጥገና / የአናጺ / የጽዳት እጅ ኪራይ...',
    suggestions: [
      'የጥገናና የኤሌክትሪክ እጅ ኪራይ',
      'የአናጺ / የብረታ ብረት እጅ ኪራይ',
      'የጽዳትና የጉልበት ሥራ እጅ ኪራይ',
      'የድምፅ ማጉያና ዕቃ ጫኝ እጅ ኪራይ'
    ]
  },
  {
    key: 'other',
    labelAm: 'ሌሎች ወጪዎች',
    labelEn: 'Other Expenses',
    rowCategoryLabel: 'ሌሎች ወጪዎች',
    financeCategory: 'ሌሎች ወጪዎች (የወጪ ማዘዣ)',
    defaultReason: 'ለተለያዩ አስፈላጊ ወጪዎች የተዘጋጀ የወጪ ማዘዣ',
    voucherCode: 'ወጪ',
    itemPlaceholder: 'የወጪውን ዝርዝር ይጻፉ...',
    suggestions: [
      'የህትመትና የፎቶኮፒ ወጪ',
      'የመብራት / የውሃ / የስልክና ኢንተርኔት ወጪ',
      'የመድረክና የፕሮግራም ዝግጅት ወጪ'
    ]
  },
  {
    key: 'general_mixed',
    labelAm: 'የተቀናጀ (ሁሉም ወጪ)',
    labelEn: 'Mixed Expense Order',
    rowCategoryLabel: 'ዕቃ ግዥ',
    financeCategory: 'የተቀናጀ የወጪ ማዘዣ',
    defaultReason: 'ለዕቃ ግዥ፣ ትራንስፖርት፣ ውሎ አበል፣ መስተንግዶና የተለያዩ ወጪዎች ማዘዣ',
    voucherCode: 'ማዘዣ',
    itemPlaceholder: 'የወጪው ዝርዝር (ዕቃ፣ ትራንስፖርት፣ አበል...)...',
    suggestions: []
  }
];

export const getExpenseOrderMeta = (
  type?: ExpenseOrderType
): ExpenseOrderTypeMeta =>
  EXPENSE_ORDER_TYPES.find((item) => item.key === type) || EXPENSE_ORDER_TYPES[0];

export const inferExpenseOrderTypeFromText = (
  category?: string,
  description?: string
): ExpenseOrderType => {
  const text = `${category || ''} ${description || ''}`.toLowerCase();
  if (/ዕቃ|ግዥ|ወረቀት|ብዕር|መጽሐፍ|ማርከር|ቁሳቁስ|purchase|supply|goods/.test(text)) {
    return 'goods_purchase';
  }
  if (/ትራንስፖርት|ትራንስፎርት|ጉዞ|ነዳጅ|ታክሲ|ባጃጅ|transport|travel/.test(text)) {
    return 'transport';
  }
  if (/ውሎ አበል|ውሎ አቤል|አበል|per diem|allowance/.test(text)) {
    return 'per_diem';
  }
  if (/መስተንግዶ|ሻይ|ቡና|ምግብ|ምሳ|hospitality|refreshment/.test(text)) {
    return 'hospitality';
  }
  if (/እጅ ኪራይ|እጅ ክራይ|ኪራይ|ጥገና|አናጺ|labor|hire|maintenance/.test(text)) {
    return 'labor_hire';
  }
  if (/መምህር|ኮርስ|ማስተማር|teacher|instructor/.test(text)) {
    return 'teacher_payment';
  }
  return 'other';
};

export interface PaymentFormExternalSeed {
  requestId: number;
  financeRecord?: DepartmentFinanceRecord;
  teacherPayment?: BibleSchoolTeacherCoursePaymentRecord;
  expenseType?: ExpenseOrderType;
}

interface BibleSchoolPaymentFormPanelProps {
  currentYear: string;
  forms: BibleSchoolPaymentFormRecord[];
  teachers?: BibleSchoolTeacherRecord[];
  courses?: BibleSchoolCourseRecord[];
  teacherPayments?: BibleSchoolTeacherCoursePaymentRecord[];
  teacherRates?: BibleSchoolTeacherCourseRateConfig;
  churchMembers?: ChurchMember[];
  isBibleSchoolContext?: boolean;
  defaultServiceSector?: string;
  externalSeed?: PaymentFormExternalSeed | null;
  onSaveForms: (next: BibleSchoolPaymentFormRecord[]) => void;
  onAddFinanceEntry: (entry: Omit<DepartmentFinanceRecord, 'id'>) => void;
  onNavigateToFinanceLedger?: () => void;
}

const DEFAULT_BLANK_ROWS_COUNT = 5;

const createBlankRows = (
  count = DEFAULT_BLANK_ROWS_COUNT,
  defaultCategory = ''
): BibleSchoolPaymentFormRow[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `row_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    serialNo: idx + 1,
    expenseCategory: defaultCategory,
    teacherName: '',
    gender: '',
    subjectType: '',
    teachingPeriod: '',
    quantity: null,
    unitLabel: '',
    unitPrice: null,
    birr: null,
    santim: null,
    receiverName: ''
  }));

const createDefaultSignatories = (): BibleSchoolPaymentFormSignatory[] => [
  { id: 'prepared_by', roleLabel: 'ያዘጋጀው', name: '', signatureDataUrl: '', date: '' },
  { id: 'approved_by', roleLabel: 'ሂሳብ ሹም', name: '', signatureDataUrl: '', date: '' },
  { id: 'paid_by', roleLabel: 'ያጸደቀው', name: '', signatureDataUrl: '', date: '' }
];

const suggestVoucherNo = (
  forms: BibleSchoolPaymentFormRecord[],
  year: string,
  expenseType: ExpenseOrderType = 'teacher_payment',
  isBibleSchoolContext = true
): string => {
  const sameYearCount = forms.filter(
    (f) => String(f.academicYear || year) === String(year)
  ).length;
  const seq = String(sameYearCount + 1).padStart(3, '0');
  const code = getExpenseOrderMeta(expenseType).voucherCode;
  return isBibleSchoolContext
    ? `ብቃሕቤ-መ/ቅ/ት/ቤት-${code}-${year}-${seq}`
    : `ብቃሕቤ-${code}-${year}-${seq}`;
};

const createDraftVoucher = (
  year: string,
  existingForms: BibleSchoolPaymentFormRecord[],
  initialSector = 'መጽሐፍ ቅዱስ ትምህርት ቤት',
  expenseType: ExpenseOrderType = 'teacher_payment',
  isBibleSchoolContext = true
): BibleSchoolPaymentFormRecord => {
  const now = new Date().toISOString();
  const meta = getExpenseOrderMeta(expenseType);
  return {
    id: 0,
    formId: 'birbir-bible-school-payment-form',
    voucherNo: suggestVoucherNo(existingForms, year, expenseType, isBibleSchoolContext),
    academicYear: year,
    expenseType,
    voucherDate: getTodayIsoDate(),
    serviceSector: initialSector,
    paymentReason: expenseType === 'teacher_payment' ? '' : meta.defaultReason,
    rows: createBlankRows(
      DEFAULT_BLANK_ROWS_COUNT,
      expenseType === 'teacher_payment' ? '' : meta.rowCategoryLabel
    ),
    footerSignatories: createDefaultSignatories(),
    syncedToFinance: false,
    notes: '',
    createdAt: now,
    updatedAt: now
  };
};

const computeBirrSantimTotals = (
  rows: BibleSchoolPaymentFormRow[]
): { birr: number | null; santim: number | null; decimalTotal: number } => {
  let hasAnyValue = false;
  let totalBirr = 0;
  let totalSantim = 0;

  for (const r of rows) {
    const hasB = r.birr !== null && r.birr !== undefined && !Number.isNaN(Number(r.birr));
    const hasS = r.santim !== null && r.santim !== undefined && !Number.isNaN(Number(r.santim));
    if (hasB || hasS) {
      hasAnyValue = true;
      totalBirr += Math.max(0, Math.floor(Number(r.birr) || 0));
      totalSantim += Math.max(0, Math.floor(Number(r.santim) || 0));
    }
  }

  if (!hasAnyValue) {
    return { birr: null, santim: null, decimalTotal: 0 };
  }

  const carriedBirr = totalBirr + Math.floor(totalSantim / 100);
  const remSantim = totalSantim % 100;
  return {
    birr: carriedBirr,
    santim: remSantim,
    decimalTotal: carriedBirr + remSantim / 100
  };
};

const splitCurrencyToBirrSantim = (
  amount: number
): { birr: number; santim: number } => {
  const safe = Math.max(0, Number(amount) || 0);
  const totalSantim = Math.round(safe * 100);
  return {
    birr: Math.floor(totalSantim / 100),
    santim: totalSantim % 100
  };
};

const getCourseProgramLabel = (
  program?: BibleSchoolCourseRecord['program']
): string => {
  if (program === 'degree') return 'ድግሪ';
  if (program === 'diploma') return 'ድፕሎማ';
  if (program === 'both') return 'ድግሪና ድፕሎማ';
  return '';
};

const formatCourseOptionLabel = (c: BibleSchoolCourseRecord): string => {
  const baseTitle = (c.courseCode ? `${c.courseCode} - ${c.title}` : c.title)?.trim();
  if (!baseTitle) return '';
  const prog = getCourseProgramLabel(c.program);
  return prog ? `${prog} - ${baseTitle}` : baseTitle;
};

const formatTeachingPeriodRange = (
  startIso?: string,
  endIso?: string,
  includeGregorian = false
): string => {
  const sDual = formatDualDate(startIso);
  const eDual = formatDualDate(endIso || startIso);
  if (!sDual && !eDual) return '';

  const first = sDual || eDual!;
  const second = eDual || first;
  const [fromDual, toDual] =
    first.gregIso <= second.gregIso ? [first, second] : [second, first];

  let ethRangeText: string;
  if (fromDual.gregIso === toDual.gregIso) {
    ethRangeText = `${fromDual.ethMonthAm} ${fromDual.eth.day}/${fromDual.eth.year} ዓ/ም`;
  } else if (
    fromDual.eth.year === toDual.eth.year &&
    fromDual.eth.month === toDual.eth.month
  ) {
    ethRangeText = `ከ${fromDual.ethMonthAm} ${fromDual.eth.day} እስከ ${toDual.eth.day}/${fromDual.eth.year} ዓ/ም`;
  } else if (fromDual.eth.year === toDual.eth.year) {
    ethRangeText = `ከ${fromDual.ethMonthAm} ${fromDual.eth.day} እስከ ${toDual.ethMonthAm} ${toDual.eth.day}/${fromDual.eth.year} ዓ/ም`;
  } else {
    ethRangeText = `ከ${fromDual.ethMonthAm} ${fromDual.eth.day}/${fromDual.eth.year} እስከ ${toDual.ethMonthAm} ${toDual.eth.day}/${toDual.eth.year} ዓ/ም`;
  }

  if (!includeGregorian) return ethRangeText;

  const gregPart =
    fromDual.gregIso === toDual.gregIso
      ? fromDual.gregNumeric
      : `${fromDual.gregNumeric} – ${toDual.gregNumeric}`;
  return `${ethRangeText} (${gregPart})`;
};

const escapeHtml = (value: string | number | undefined | null): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

async function getChurchLogoDataUrl(): Promise<string> {
  try {
    if (typeof churchLogoImg === 'string' && churchLogoImg.startsWith('data:')) {
      return churchLogoImg;
    }
    const resp = await fetch(churchLogoImg);
    const blob = await resp.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

async function exportVoucherToWord(
  voucher: BibleSchoolPaymentFormRecord,
  options: { blankForm?: boolean; isBibleSchoolContext?: boolean } = {}
): Promise<void> {
  const logoDataUrl = await getChurchLogoDataUrl();
  const isBlank = Boolean(options.blankForm);
  const isBibleSchoolContext = options.isBibleSchoolContext !== false;
  const activeType: ExpenseOrderType = voucher.expenseType || 'teacher_payment';
  const typeMeta = getExpenseOrderMeta(activeType);
  const isTeacherVoucher = activeType === 'teacher_payment';

  const rowsToRender = isBlank
    ? createBlankRows(
        DEFAULT_BLANK_ROWS_COUNT,
        isTeacherVoucher ? '' : typeMeta.rowCategoryLabel
      )
    : voucher.rows.length > 0
    ? voucher.rows
    : createBlankRows(
        DEFAULT_BLANK_ROWS_COUNT,
        isTeacherVoucher ? '' : typeMeta.rowCategoryLabel
      );

  const totals = isBlank
    ? { birr: null, santim: null }
    : computeBirrSantimTotals(rowsToRender);

  const sigList =
    voucher.footerSignatories.length === 3
      ? voucher.footerSignatories
      : createDefaultSignatories();

  const sectorText = isBlank ? '' : voucher.serviceSector;
  const reasonText = isBlank ? '' : voucher.paymentReason;
  const docTitle = isTeacherVoucher
    ? isBibleSchoolContext
      ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የክፍያ ቅጽ'
      : 'የብርብር ከተማ ቃ/ሕ/ቤ የክፍያ ቅጽ'
    : isBibleSchoolContext
    ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የወጪ ማዘዣ ቅጽ'
    : 'የብርብር ከተማ ቃ/ሕ/ቤ የወጪ ማዘዣ ቅጽ';

  const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="am">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(
    isBlank ? `${docTitle} (ባዶ)` : `${voucher.voucherNo}_${typeMeta.labelAm}`
  )}</title>
<style>
  @page { size: A4 landscape; margin: 14mm; }
  body { font-family: "Nyala", "Abyssinica SIL", "Ebrima", Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
  .header-box { border-bottom: 2px solid #0f172a; padding-bottom: 8pt; margin-bottom: 10pt; overflow: hidden; }
  h1 { text-align: center; font-size: 14pt; font-weight: bold; margin: 4px 0 4px 0; text-decoration: underline; }
  .sub-meta { text-align: center; font-size: 10pt; color: #334155; }
  .meta-fields { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11pt; }
  .meta-fields td { padding: 4px 2px; }
  .underline-val { border-bottom: 1px solid #0f172a; display: inline-block; min-width: 210px; padding: 0 6px; font-weight: bold; }
  table.ledger { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
  table.ledger th, table.ledger td { border: 1px solid #0f172a; padding: 5px 6px; vertical-align: middle; }
  table.ledger th { background: #f1f5f9; font-weight: bold; text-align: center; }
  .num { text-align: center; font-variant-numeric: tabular-nums; }
  .amt { text-align: right; font-variant-numeric: tabular-nums; }
  .total-row td { font-weight: bold; background: #f8fafc; }
  table.sigs { width: 100%; border-collapse: collapse; margin-top: 22px; font-size: 10.5pt; }
  table.sigs td { width: 33.33%; vertical-align: top; padding: 6px 10px; }
</style>
</head>
<body>
  <div class="header-box">
    ${
      logoDataUrl
        ? `<img src="${logoDataUrl}" width="58" height="58" style="float:left;width:58px;height:58px;border-radius:10px;border:1.5pt solid #fcd34d;margin-right:10pt;" alt="Church Logo" />`
        : ''
    }
    <div style="text-align:center;">
      <div style="font-size:10.5pt;font-weight:bold;color:#1e3a8a;">የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ</div>
      <h1>${escapeHtml(docTitle)}</h1>
      <div class="sub-meta">ዘመን፦ ${escapeHtml(voucher.academicYear)} ዓ/ም${
        !isTeacherVoucher ? ` · የወጪው ዓይነት፦ ${escapeHtml(typeMeta.labelAm)}` : ''
      }${!isBlank && voucher.voucherDate ? ` · ቀን፦ ${escapeHtml(formatDualDateText(voucher.voucherDate))}` : ''}</div>
    </div>
  </div>
  <table class="meta-fields">
    <tr>
      <td colspan="2">የ <span class="underline-val">${escapeHtml(sectorText || '________________________')}</span> አገልግሎት ዘርፍ</td>
    </tr>
    <tr>
      <td colspan="2">${isTeacherVoucher ? 'የክፍያው ምክንያት፦' : 'የወጪው ምክንያት / ዓላማ፦'} <span class="underline-val" style="min-width:340px;">${escapeHtml(reasonText)}</span></td>
    </tr>
  </table>
  <table class="ledger">
    <thead>
      <tr>
        <th rowspan="2" style="width:42px;">ተ.ቁ</th>
        <th rowspan="2">${isTeacherVoucher ? 'የመምህሩ ስም' : 'የተቀባይ / የአቅራቢ ስም'}</th>
        <th rowspan="2" style="width:${isTeacherVoucher ? '54px' : '110px'};">${isTeacherVoucher ? 'ፆታ' : 'የወጪው ዓይነት'}</th>
        <th rowspan="2">${isTeacherVoucher ? 'የትምህርት ዓይነት' : 'የወጪው ዝርዝር / መግለጫ'}</th>
        <th rowspan="2">${isTeacherVoucher ? 'ያስተማረበት ጊዜ' : 'ብዛት / ቀን (ጊዜ)'}</th>
        <th colspan="2">የብር መጠን</th>
        <th rowspan="2" style="width:165px;">ተቀባይ ስምና ፊርማ</th>
      </tr>
      <tr>
        <th style="width:85px;">ብር</th>
        <th style="width:50px;">ሣ</th>
      </tr>
    </thead>
    <tbody>
      ${rowsToRender
        .map(
          (r, idx) => `
      <tr style="height:28px;">
        <td class="num">${idx + 1}</td>
        <td>${escapeHtml(isBlank ? '' : r.teacherName)}</td>
        <td class="num">${escapeHtml(isBlank ? '' : isTeacherVoucher ? r.gender : r.expenseCategory || typeMeta.rowCategoryLabel)}</td>
        <td>${escapeHtml(isBlank ? '' : r.subjectType)}</td>
        <td>${escapeHtml(isBlank ? '' : r.teachingPeriod)}</td>
        <td class="amt">${!isBlank && r.birr !== null ? escapeHtml(r.birr.toLocaleString()) : ''}</td>
        <td class="num">${!isBlank && r.santim !== null ? escapeHtml(String(r.santim).padStart(2, '0')) : ''}</td>
        <td>${escapeHtml(isBlank ? '' : r.receiverName)}${!isBlank && r.receiverSignatureDataUrl ? `<br/><img src="${r.receiverSignatureDataUrl}" style="max-height:24px;" />` : ''}</td>
      </tr>`
        )
        .join('')}
      <tr class="total-row">
        <td colspan="5" style="text-align:right; padding-right:10px;">ድምር</td>
        <td class="amt">${totals.birr !== null ? escapeHtml(totals.birr.toLocaleString()) : ''}</td>
        <td class="num">${totals.santim !== null ? escapeHtml(String(totals.santim).padStart(2, '0')) : ''}</td>
        <td></td>
      </tr>
    </tbody>
  </table>
  <table class="sigs">
    <tr>
      ${sigList
        .map(
          (sig) => `
      <td>
        <div style="font-weight:bold; margin-bottom:6px;">${escapeHtml(sig.roleLabel)}</div>
        <div>ስም፦ ${escapeHtml(isBlank ? '__________________' : sig.name || '__________________')}</div>
        <div style="margin-top:6px;">ፊርማ፦ ${
          !isBlank && sig.signatureDataUrl
            ? `<img src="${sig.signatureDataUrl}" style="max-height:28px; vertical-align:middle;" />`
            : '__________________'
        }</div>
        <div style="margin-top:6px;">ቀን፦ ${escapeHtml(isBlank ? '__________________' : sig.date ? formatDualDateText(sig.date) : '__________________')}</div>
      </td>`
        )
        .join('')}
    </tr>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', htmlDoc], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = isBlank
    ? `${typeMeta.labelAm}_ባዶ_የወጪ_ማዘዣ_ቅጽ_${voucher.academicYear}.doc`
    : `${voucher.voucherNo || 'የወጪ_ማዘዣ_ቅጽ'}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const BibleSchoolPaymentFormPanel: React.FC<BibleSchoolPaymentFormPanelProps> = ({
  currentYear,
  forms,
  teachers = [],
  courses = [],
  teacherPayments = [],
  teacherRates,
  churchMembers = [],
  isBibleSchoolContext = true,
  defaultServiceSector = 'መጽሐፍ ቅዱስ ትምህርት ቤት',
  externalSeed,
  onSaveForms,
  onAddFinanceEntry,
  onNavigateToFinanceLedger
}) => {
  const { t } = useLanguage();
  const voucherPaperRef = useRef<HTMLDivElement>(null);
  const pdfVoucherPaperRef = useRef<HTMLDivElement>(null);

  const effectiveRates = useMemo<BibleSchoolTeacherCourseRateConfig>(
    () => ({
      year: teacherRates?.year || currentYear,
      degreeBasis: teacherRates?.degreeBasis || 'per_course',
      degreeRate:
        teacherRates?.degreeRate !== undefined ? Number(teacherRates.degreeRate) : 2500,
      diplomaBasis: teacherRates?.diplomaBasis || 'per_course',
      diplomaRate:
        teacherRates?.diplomaRate !== undefined ? Number(teacherRates.diplomaRate) : 1800,
      approvedBy: teacherRates?.approvedBy,
      notes: teacherRates?.notes,
      updatedAt: teacherRates?.updatedAt
    }),
    [teacherRates, currentYear]
  );

  const sortedForms = useMemo(
    () => [...forms].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    [forms]
  );

  const [draft, setDraft] = useState<BibleSchoolPaymentFormRecord>(() =>
    sortedForms[0]
      ? {
          ...sortedForms[0],
          expenseType: sortedForms[0].expenseType || 'teacher_payment',
          serviceSector: sortedForms[0].serviceSector || defaultServiceSector,
          rows:
            sortedForms[0].rows.length > 0
              ? sortedForms[0].rows.map((r, i) => ({ ...r, serialNo: i + 1 }))
              : createBlankRows(DEFAULT_BLANK_ROWS_COUNT),
          footerSignatories:
            sortedForms[0].footerSignatories.length === 3
              ? sortedForms[0].footerSignatories
              : createDefaultSignatories()
        }
      : createDraftVoucher(
          currentYear,
          forms,
          defaultServiceSector,
          isBibleSchoolContext ? 'teacher_payment' : 'goods_purchase',
          isBibleSchoolContext
        )
  );

  const [viewMode, setViewMode] = useState<'edit' | 'paper'>('edit');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [pdfOrientation, setPdfOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [pdfExportMode, setPdfExportMode] = useState<'filled' | 'blank' | null>(null);
  const [savedTypeFilter, setSavedTypeFilter] = useState<'all' | ExpenseOrderType>('all');
  const [showImportPayoutsModal, setShowImportPayoutsModal] = useState(false);
  const [selectedImportPaymentIds, setSelectedImportPaymentIds] = useState<number[]>([]);
  const [sigPadTarget, setSigPadTarget] = useState<
    | { kind: 'footer'; id: 'prepared_by' | 'approved_by' | 'paid_by' }
    | { kind: 'row'; rowId: string }
    | null
  >(null);

  const initialCalDual = useMemo(() => formatDualDate(getTodayIsoDate())!, []);
  const [dateRangeRowId, setDateRangeRowId] = useState<string | null>(null);
  const [rangeStartIso, setRangeStartIso] = useState<string>('');
  const [rangeEndIso, setRangeEndIso] = useState<string>('');
  const [rangePickingTarget, setRangePickingTarget] = useState<'start' | 'end'>('start');
  const [calEthYear, setCalEthYear] = useState<number>(initialCalDual.eth.year);
  const [calEthMonth, setCalEthMonth] = useState<number>(initialCalDual.eth.month);
  const [includeGregInRange, setIncludeGregInRange] = useState<boolean>(false);

  const activeExpenseType: ExpenseOrderType = draft.expenseType || 'teacher_payment';
  const activeTypeMeta = useMemo(
    () => getExpenseOrderMeta(activeExpenseType),
    [activeExpenseType]
  );
  const isTeacherVoucher = activeExpenseType === 'teacher_payment';

  const totals = useMemo(() => computeBirrSantimTotals(draft.rows), [draft.rows]);

  const teacherNameSuggestions = useMemo(() => {
    const names = new Set<string>();
    teachers.forEach((tr) => {
      const cleaned = tr.name?.trim();
      if (cleaned) names.add(cleaned);
    });
    churchMembers.forEach((m) => {
      const cleaned = m.name?.trim();
      if (cleaned) names.add(cleaned);
    });
    return Array.from(names);
  }, [teachers, churchMembers]);

  const courseSuggestions = useMemo(() => {
    const titles = new Set<string>();
    courses.forEach((c) => {
      const label = formatCourseOptionLabel(c);
      if (label) titles.add(label);
    });
    return Array.from(titles);
  }, [courses]);

  const expenseItemSuggestions = useMemo(() => {
    if (isTeacherVoucher) return courseSuggestions;
    if (activeExpenseType === 'general_mixed') {
      const all = new Set<string>();
      EXPENSE_ORDER_TYPES.forEach((m) => m.suggestions.forEach((s) => all.add(s)));
      courseSuggestions.forEach((c) => all.add(c));
      return Array.from(all);
    }
    return activeTypeMeta.suggestions;
  }, [isTeacherVoucher, activeExpenseType, activeTypeMeta, courseSuggestions]);

  const filteredSavedForms = useMemo(
    () =>
      savedTypeFilter === 'all'
        ? sortedForms
        : sortedForms.filter(
            (f) => (f.expenseType || 'teacher_payment') === savedTypeFilter
          ),
    [sortedForms, savedTypeFilter]
  );

  const flashNotice = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 4500);
  };

  const loadFormIntoEditor = (record: BibleSchoolPaymentFormRecord) => {
    const recType: ExpenseOrderType = record.expenseType || 'teacher_payment';
    const meta = getExpenseOrderMeta(recType);
    setDraft({
      ...record,
      expenseType: recType,
      serviceSector: record.serviceSector || defaultServiceSector,
      rows:
        record.rows.length > 0
          ? record.rows.map((r, idx) => ({
              ...r,
              serialNo: idx + 1,
              expenseCategory:
                r.expenseCategory ?? (recType === 'teacher_payment' ? '' : meta.rowCategoryLabel)
            }))
          : createBlankRows(
              DEFAULT_BLANK_ROWS_COUNT,
              recType === 'teacher_payment' ? '' : meta.rowCategoryLabel
            ),
      footerSignatories:
        record.footerSignatories.length === 3
          ? record.footerSignatories.map((s) => ({ ...s }))
          : createDefaultSignatories()
    });
  };

  // Handle incoming external seed (from a specific Finance expense row or Teacher payout row)
  const externalSeedReqId = externalSeed?.requestId ?? null;
  useEffect(() => {
    if (!externalSeedReqId || !externalSeed) return;

    if (externalSeed.financeRecord) {
      const fin = externalSeed.financeRecord;
      const existing = forms.find(
        (f) =>
          f.linkedFinanceId === fin.id ||
          (fin.receiptOrRef && f.voucherNo.trim() === fin.receiptOrRef.trim())
      );
      if (existing) {
        loadFormIntoEditor(existing);
        setViewMode('edit');
        return;
      }

      const inferredType =
        externalSeed.expenseType || inferExpenseOrderTypeFromText(fin.category, fin.description);
      const meta = getExpenseOrderMeta(inferredType);
      const { birr, santim } = splitCurrencyToBirrSantim(fin.amount);
      const cleanDate = fin.date ? fin.date.split('T')[0] : getTodayIsoDate();
      const now = new Date().toISOString();

      const firstRow: BibleSchoolPaymentFormRow = {
        id: `fin_${fin.id}_${Date.now()}`,
        serialNo: 1,
        expenseCategory:
          inferredType === 'teacher_payment'
            ? 'የመምህራን ክፍያ'
            : fin.category?.trim() || meta.rowCategoryLabel,
        teacherName: '',
        gender: '',
        subjectType: fin.description || fin.category || '',
        teachingPeriod: cleanDate ? formatDualDateText(cleanDate) : '',
        teachingStartDate: cleanDate || undefined,
        teachingEndDate: cleanDate || undefined,
        birr,
        santim,
        receiverName: ''
      };

      const extraBlanks = createBlankRows(
        DEFAULT_BLANK_ROWS_COUNT - 1,
        inferredType === 'teacher_payment' ? '' : meta.rowCategoryLabel
      ).map((r, idx) => ({ ...r, serialNo: idx + 2 }));

      setDraft({
        id: 0,
        formId: 'birbir-bible-school-payment-form',
        voucherNo:
          fin.receiptOrRef?.trim() ||
          suggestVoucherNo(forms, currentYear, inferredType, isBibleSchoolContext),
        academicYear: currentYear,
        expenseType: inferredType,
        voucherDate: cleanDate,
        serviceSector: defaultServiceSector,
        paymentReason: fin.description || fin.category || meta.defaultReason,
        rows: [firstRow, ...extraBlanks],
        footerSignatories: createDefaultSignatories().map((sig) =>
          sig.id === 'prepared_by'
            ? { ...sig, name: fin.recordedBy || sig.name, date: cleanDate }
            : { ...sig, date: cleanDate }
        ),
        syncedToFinance: true,
        linkedFinanceId: fin.id,
        notes: fin.category || '',
        createdAt: now,
        updatedAt: now
      });
      setViewMode('edit');
      return;
    }

    if (externalSeed.teacherPayment) {
      const tp = externalSeed.teacherPayment;
      const existing = forms.find((f) =>
        f.rows.some((r) => r.sourceTeacherPaymentId === tp.id)
      );
      if (existing) {
        loadFormIntoEditor(existing);
        setViewMode('edit');
        return;
      }

      const matchedTeacher = teachers.find(
        (tr) => tr.id === tp.teacherId || tr.name.trim() === tp.teacherName.trim()
      );
      const amt = tp.paidAmount > 0 ? tp.paidAmount : tp.totalAmount;
      const { birr, santim } = splitCurrencyToBirrSantim(amt);
      const semLabel =
        tp.semester === 'sem1'
          ? '1ኛ ሰሚስተር'
          : tp.semester === 'sem2'
          ? '2ኛ ሰሚስተር'
          : 'ክረምት / ልዩ';
      const baseCourse = tp.courseCode ? `${tp.courseCode} - ${tp.courseTitle}` : tp.courseTitle;
      const progPrefix = tp.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ';
      const cleanDate = tp.paymentDate ? tp.paymentDate.split('T')[0] : getTodayIsoDate();
      const now = new Date().toISOString();

      const firstRow: BibleSchoolPaymentFormRow = {
        id: `tp_${tp.id}_${Date.now()}`,
        serialNo: 1,
        expenseCategory: 'የመምህራን ክፍያ',
        teacherName: tp.teacherName,
        gender: matchedTeacher?.gender || '',
        subjectType: `${progPrefix} - ${baseCourse}`,
        teachingPeriod: `${tp.academicYear} ${semLabel} (${tp.creditHours} ክሬዲት)`,
        birr,
        santim,
        receiverName: tp.teacherName,
        sourceTeacherPaymentId: tp.id
      };

      const extraBlanks = createBlankRows(DEFAULT_BLANK_ROWS_COUNT - 1).map((r, idx) => ({
        ...r,
        serialNo: idx + 2
      }));

      setDraft({
        id: 0,
        formId: 'birbir-bible-school-payment-form',
        voucherNo:
          tp.receiptOrVoucherNo?.trim() ||
          suggestVoucherNo(forms, currentYear, 'teacher_payment', isBibleSchoolContext),
        academicYear: tp.academicYear || currentYear,
        expenseType: 'teacher_payment',
        voucherDate: cleanDate,
        serviceSector: defaultServiceSector,
        paymentReason: `የመምህር ${tp.teacherName} የኮርስ ማስተማር ክፍያ (${tp.courseTitle})`,
        rows: [firstRow, ...extraBlanks],
        footerSignatories: createDefaultSignatories().map((sig) => ({
          ...sig,
          date: cleanDate
        })),
        syncedToFinance: Boolean(tp.financeSynced),
        createdAt: now,
        updatedAt: now
      });
      setViewMode('edit');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSeedReqId]);

  const handleChangeExpenseType = (nextType: ExpenseOrderType) => {
    const nextMeta = getExpenseOrderMeta(nextType);
    const prevAutoReasons = new Set(EXPENSE_ORDER_TYPES.map((m) => m.defaultReason));
    const prevAutoCats = new Set(EXPENSE_ORDER_TYPES.map((m) => m.rowCategoryLabel));

    setDraft((prev) => {
      const currentReason = prev.paymentReason.trim();
      const shouldUpdateReason =
        currentReason === '' || prevAutoReasons.has(currentReason);
      const nextReason = shouldUpdateReason
        ? nextType === 'teacher_payment'
          ? ''
          : nextMeta.defaultReason
        : prev.paymentReason;

      return {
        ...prev,
        expenseType: nextType,
        voucherNo:
          prev.id === 0
            ? suggestVoucherNo(forms, prev.academicYear || currentYear, nextType, isBibleSchoolContext)
            : prev.voucherNo,
        paymentReason: nextReason,
        rows: prev.rows.map((r) => {
          const curCat = (r.expenseCategory || '').trim();
          const shouldSyncRowCat = curCat === '' || prevAutoCats.has(curCat);
          return shouldSyncRowCat
            ? {
                ...r,
                expenseCategory:
                  nextType === 'teacher_payment' ? '' : nextMeta.rowCategoryLabel
              }
            : r;
        })
      };
    });
  };

  const handleStartNewBlankForm = (targetType?: ExpenseOrderType) => {
    const typeToUse = targetType || activeExpenseType;
    const meta = getExpenseOrderMeta(typeToUse);
    setDraft(
      createDraftVoucher(
        currentYear,
        forms,
        defaultServiceSector,
        typeToUse,
        isBibleSchoolContext
      )
    );
    setViewMode('edit');
    flashNotice(
      t(
        `አዲስ ባዶ የ5 ረድፍ "${meta.labelAm}" ማዘዣ ቅጽ ተከፍቷል።`,
        `Opened a fresh 5-row blank ${meta.labelEn} voucher.`
      )
    );
  };

  const handleDuplicateForm = () => {
    const now = new Date().toISOString();
    setDraft((prev) => ({
      ...prev,
      id: 0,
      voucherNo: suggestVoucherNo(
        forms,
        prev.academicYear || currentYear,
        prev.expenseType || 'teacher_payment',
        isBibleSchoolContext
      ),
      syncedToFinance: false,
      linkedFinanceId: undefined,
      createdAt: now,
      updatedAt: now
    }));
    setViewMode('edit');
    flashNotice(t('ቅጹ ተባዝቶ ለአዲስ መዝገብ ተዘጋጅቷል።', 'Form duplicated as a new draft.'));
  };

  const handleSaveVoucher = () => {
    const now = new Date().toISOString();
    const curType: ExpenseOrderType = draft.expenseType || 'teacher_payment';
    const meta = getExpenseOrderMeta(curType);
    const normalizedRows = draft.rows.map((r, idx) => ({
      ...r,
      serialNo: idx + 1,
      expenseCategory:
        r.expenseCategory || (curType === 'teacher_payment' ? undefined : meta.rowCategoryLabel)
    }));

    const finalVoucher: BibleSchoolPaymentFormRecord = {
      ...draft,
      id: draft.id > 0 ? draft.id : generateUniqueId(),
      formId: 'birbir-bible-school-payment-form',
      expenseType: curType,
      voucherNo:
        draft.voucherNo.trim() ||
        suggestVoucherNo(forms, draft.academicYear || currentYear, curType, isBibleSchoolContext),
      academicYear: draft.academicYear || currentYear,
      serviceSector: draft.serviceSector.trim() || defaultServiceSector,
      rows: normalizedRows,
      updatedAt: now
    };

    const exists = forms.some((f) => f.id === finalVoucher.id);
    const nextForms = exists
      ? forms.map((f) => (f.id === finalVoucher.id ? finalVoucher : f))
      : [finalVoucher, ...forms];

    onSaveForms(nextForms);
    setDraft(finalVoucher);
    flashNotice(
      t(
        `የ${meta.labelAm} ቅጽ "${finalVoucher.voucherNo}" በተሳካ ሁኔታ ተቀምጧል።`,
        `Voucher "${finalVoucher.voucherNo}" saved.`
      )
    );
  };

  const handleDeleteSavedVoucher = (id: number) => {
    const next = forms.filter((f) => f.id !== id);
    onSaveForms(next);
    if (draft.id === id) {
      if (next[0]) {
        loadFormIntoEditor(next[0]);
      } else {
        setDraft(
          createDraftVoucher(
            currentYear,
            next,
            defaultServiceSector,
            activeExpenseType,
            isBibleSchoolContext
          )
        );
      }
    }
    flashNotice(t('የተቀመጠው ቅጽ ተሰርዟል።', 'Saved voucher deleted.'));
  };

  const updateRowField = (
    rowId: string,
    patch: Partial<BibleSchoolPaymentFormRow>
  ) => {
    setDraft((prev) => {
      const curType: ExpenseOrderType = prev.expenseType || 'teacher_payment';
      const isTeacher = curType === 'teacher_payment';

      return {
        ...prev,
        rows: prev.rows.map((r) => {
          if (r.id !== rowId) return r;
          const nextRow = { ...r, ...patch };

          if (patch.teacherName !== undefined && !nextRow.gender) {
            const matchedTeacher = teachers.find(
              (tr) => tr.name.trim() === patch.teacherName?.trim()
            );
            const matchedMember = !matchedTeacher
              ? churchMembers.find((m) => m.name.trim() === patch.teacherName?.trim())
              : undefined;
            if (matchedTeacher?.gender) nextRow.gender = matchedTeacher.gender;
            else if (matchedMember?.gender) nextRow.gender = matchedMember.gender;
          }

          // Quantity * Unit Price auto-calculator for non-teacher expense orders
          if (!isTeacher && (patch.quantity !== undefined || patch.unitPrice !== undefined)) {
            const qty = Number(nextRow.quantity) || 0;
            const unitP = Number(nextRow.unitPrice) || 0;
            if (qty > 0 && unitP > 0) {
              const { birr, santim } = splitCurrencyToBirrSantim(qty * unitP);
              nextRow.birr = birr;
              nextRow.santim = santim;
              if (
                !nextRow.teachingStartDate &&
                (!nextRow.teachingPeriod.trim() || nextRow.teachingPeriod.includes('×'))
              ) {
                nextRow.teachingPeriod = `${qty} × ${unitP.toLocaleString()} ብር`;
              }
            }
          }

          if (isTeacher && patch.subjectType !== undefined) {
            const val = patch.subjectType.trim();
            const rowTeacher = teachers.find(
              (tr) => tr.name.trim() === nextRow.teacherName.trim()
            );
            const exactPrefixed = courses.find((c) => formatCourseOptionLabel(c) === val);
            const matchedCourse =
              exactPrefixed ||
              courses.find((c) => {
                const rawLabel = c.courseCode ? `${c.courseCode} - ${c.title}` : c.title;
                if (rawLabel !== val && c.title !== val) return false;
                if (rowTeacher?.programScope === 'diploma') {
                  return c.program === 'diploma' || c.program === 'both';
                }
                return true;
              }) ||
              courses.find((c) => {
                const rawLabel = c.courseCode ? `${c.courseCode} - ${c.title}` : c.title;
                return rawLabel === val || c.title === val;
              });

            if (matchedCourse) {
              if (!nextRow.teachingPeriod.trim() && matchedCourse.schedule) {
                nextRow.teachingPeriod = matchedCourse.schedule;
              }
              const resolvedProgram: 'degree' | 'diploma' =
                matchedCourse.program === 'diploma'
                  ? 'diploma'
                  : matchedCourse.program === 'degree'
                  ? 'degree'
                  : val.startsWith('ድፕሎማ') || rowTeacher?.programScope === 'diploma'
                  ? 'diploma'
                  : 'degree';

              const basis =
                resolvedProgram === 'diploma'
                  ? effectiveRates.diplomaBasis
                  : effectiveRates.degreeBasis;
              const rate =
                resolvedProgram === 'diploma'
                  ? effectiveRates.diplomaRate
                  : effectiveRates.degreeRate;
              const credits = Math.max(0, Number(matchedCourse.creditHours) || 3);
              const feeAmount = basis === 'per_credit' ? rate * credits : rate;
              if (feeAmount > 0) {
                const { birr, santim } = splitCurrencyToBirrSantim(feeAmount);
                nextRow.birr = birr;
                nextRow.santim = santim;
              }
            } else if (val.startsWith('ድፕሎማ -') || val.startsWith('ድግሪ -')) {
              const isDip = val.startsWith('ድፕሎማ -');
              const basis = isDip ? effectiveRates.diplomaBasis : effectiveRates.degreeBasis;
              const rate = isDip ? effectiveRates.diplomaRate : effectiveRates.degreeRate;
              const feeAmount = basis === 'per_credit' ? rate * 3 : rate;
              if (feeAmount > 0) {
                const { birr, santim } = splitCurrencyToBirrSantim(feeAmount);
                nextRow.birr = birr;
                nextRow.santim = santim;
              }
            }
          }
          return nextRow;
        })
      };
    });
  };

  const openTeachingDateRangeModal = (row: BibleSchoolPaymentFormRow) => {
    const start = row.teachingStartDate || '';
    const end = row.teachingEndDate || '';
    const focusDual =
      formatDualDate(start || end) || formatDualDate(getTodayIsoDate())!;
    setDateRangeRowId(row.id);
    setRangeStartIso(start);
    setRangeEndIso(end);
    setRangePickingTarget(start && !end ? 'end' : 'start');
    setCalEthYear(focusDual.eth.year);
    setCalEthMonth(focusDual.eth.month);
    setIncludeGregInRange(false);
  };

  const syncCalendarMonthFromIso = (iso: string) => {
    const dual = formatDualDate(iso);
    if (dual) {
      setCalEthYear(dual.eth.year);
      setCalEthMonth(dual.eth.month);
    }
  };

  const stepEthiopianMonth = (delta: number) => {
    let nextMonth = calEthMonth + delta;
    let nextYear = calEthYear;
    if (nextMonth > 13) {
      nextMonth = 1;
      nextYear += 1;
    } else if (nextMonth < 1) {
      nextMonth = 13;
      nextYear -= 1;
    }
    setCalEthYear(nextYear);
    setCalEthMonth(nextMonth);
  };

  const handleCalendarDaySelect = (dayIso: string) => {
    if (rangePickingTarget === 'start') {
      setRangeStartIso(dayIso);
      if (rangeEndIso && dayIso > rangeEndIso) {
        setRangeEndIso('');
      }
      setRangePickingTarget('end');
      return;
    }
    if (!rangeStartIso) {
      setRangeStartIso(dayIso);
      setRangePickingTarget('end');
      return;
    }
    if (dayIso < rangeStartIso) {
      setRangeEndIso(rangeStartIso);
      setRangeStartIso(dayIso);
    } else {
      setRangeEndIso(dayIso);
    }
  };

  const handleApplyTeachingDateRange = () => {
    if (!dateRangeRowId) return;
    if (!rangeStartIso && !rangeEndIso) {
      updateRowField(dateRangeRowId, {
        teachingStartDate: undefined,
        teachingEndDate: undefined
      });
      setDateRangeRowId(null);
      return;
    }
    const rawA = rangeStartIso || rangeEndIso;
    const rawB = rangeEndIso || rangeStartIso;
    const [normStart, normEnd] = rawA <= rawB ? [rawA, rawB] : [rawB, rawA];
    const formatted = formatTeachingPeriodRange(
      normStart,
      normEnd,
      includeGregInRange
    );
    updateRowField(dateRangeRowId, {
      teachingPeriod: formatted,
      teachingStartDate: normStart,
      teachingEndDate: normEnd
    });
    setDateRangeRowId(null);
  };

  const calendarMonthCells = useMemo(() => {
    const daysCount = getEthiopianDaysInMonth(calEthYear, calEthMonth);
    const firstGreg = ethiopianToGregorian(calEthYear, calEthMonth, 1);
    const leadingBlanks = getWeekdayIndexMon0(
      firstGreg.year,
      firstGreg.month,
      firstGreg.day
    );
    const cells: (
      | {
          ethDay: number;
          iso: string;
          gregDay: number;
          gregMonth: number;
        }
      | null
    )[] = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysCount; d++) {
      const g = ethiopianToGregorian(calEthYear, calEthMonth, d);
      const iso = ethiopianToIso(calEthYear, calEthMonth, d);
      cells.push({
        ethDay: d,
        iso,
        gregDay: g.day,
        gregMonth: g.month
      });
    }
    return cells;
  }, [calEthYear, calEthMonth]);

  const normalizedModalRange = useMemo(() => {
    if (!rangeStartIso && !rangeEndIso) {
      return { start: '', end: '' };
    }
    if (rangeStartIso && rangeEndIso) {
      return rangeStartIso <= rangeEndIso
        ? { start: rangeStartIso, end: rangeEndIso }
        : { start: rangeEndIso, end: rangeStartIso };
    }
    const single = rangeStartIso || rangeEndIso;
    return { start: single, end: single };
  }, [rangeStartIso, rangeEndIso]);

  const activeRangeModalRow = useMemo(
    () => draft.rows.find((r) => r.id === dateRangeRowId) || null,
    [draft.rows, dateRangeRowId]
  );

  const todayIsoForCalendar = useMemo(() => getTodayIsoDate(), []);

  const handleAddRow = () => {
    setDraft((prev) => {
      const curType: ExpenseOrderType = prev.expenseType || 'teacher_payment';
      const meta = getExpenseOrderMeta(curType);
      return {
        ...prev,
        rows: [
          ...prev.rows,
          {
            id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            serialNo: prev.rows.length + 1,
            expenseCategory: curType === 'teacher_payment' ? '' : meta.rowCategoryLabel,
            teacherName: '',
            gender: '',
            subjectType: '',
            teachingPeriod: '',
            quantity: null,
            unitLabel: '',
            unitPrice: null,
            birr: null,
            santim: null,
            receiverName: ''
          }
        ]
      };
    });
  };

  const handleRemoveRow = (rowId: string) => {
    setDraft((prev) => {
      const curType: ExpenseOrderType = prev.expenseType || 'teacher_payment';
      const meta = getExpenseOrderMeta(curType);
      const remaining = prev.rows.filter((r) => r.id !== rowId);
      const ensured =
        remaining.length > 0
          ? remaining
          : createBlankRows(1, curType === 'teacher_payment' ? '' : meta.rowCategoryLabel);
      return {
        ...prev,
        rows: ensured.map((r, i) => ({ ...r, serialNo: i + 1 }))
      };
    });
  };

  const updateFooterSignatory = (
    id: 'prepared_by' | 'approved_by' | 'paid_by',
    patch: Partial<BibleSchoolPaymentFormSignatory>
  ) => {
    setDraft((prev) => ({
      ...prev,
      footerSignatories: prev.footerSignatories.map((sig) =>
        sig.id === id ? { ...sig, ...patch } : sig
      )
    }));
  };

  const handleImportTeacherPayments = () => {
    if (selectedImportPaymentIds.length === 0) return;
    const picked = teacherPayments.filter((tp) => selectedImportPaymentIds.includes(tp.id));
    if (picked.length === 0) return;

    const importedRows: BibleSchoolPaymentFormRow[] = picked.map((tp, idx) => {
      const matchedTeacher = teachers.find(
        (tr) => tr.id === tp.teacherId || tr.name.trim() === tp.teacherName.trim()
      );
      const amt = tp.paidAmount > 0 ? tp.paidAmount : tp.totalAmount;
      const { birr, santim } = splitCurrencyToBirrSantim(amt);
      const semLabel =
        tp.semester === 'sem1'
          ? '1ኛ ሰሚስተር'
          : tp.semester === 'sem2'
          ? '2ኛ ሰሚስተር'
          : 'ክረምት / ልዩ';
      const baseCourse = tp.courseCode ? `${tp.courseCode} - ${tp.courseTitle}` : tp.courseTitle;
      const progPrefix = tp.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ';
      return {
        id: `imp_${tp.id}_${Date.now()}_${idx}`,
        serialNo: idx + 1,
        expenseCategory: 'የመምህራን ክፍያ',
        teacherName: tp.teacherName,
        gender: matchedTeacher?.gender || '',
        subjectType: `${progPrefix} - ${baseCourse}`,
        teachingPeriod: `${tp.academicYear} ${semLabel} (${tp.creditHours} ክሬዲት)`,
        birr,
        santim,
        receiverName: tp.teacherName,
        sourceTeacherPaymentId: tp.id
      };
    });

    const nonEmptyExisting = draft.rows.filter(
      (r) =>
        r.teacherName.trim() ||
        r.subjectType.trim() ||
        r.birr !== null ||
        r.receiverName.trim()
    );

    const combined = [...nonEmptyExisting, ...importedRows];
    while (combined.length < DEFAULT_BLANK_ROWS_COUNT) {
      combined.push(...createBlankRows(1));
    }

    setDraft((prev) => ({
      ...prev,
      expenseType: 'teacher_payment',
      paymentReason:
        prev.paymentReason.trim() ||
        `የመምህራን የኮርስ ማስተማር ክፍያ (${prev.academicYear || currentYear} ዓ/ም)`,
      rows: combined.map((r, i) => ({ ...r, serialNo: i + 1 }))
    }));

    setShowImportPayoutsModal(false);
    setSelectedImportPaymentIds([]);
    flashNotice(
      t(
        `${importedRows.length} የመምህራን ክፍያዎች ወደ ቅጹ ውስጥ ገብተዋል።`,
        `Imported ${importedRows.length} teacher course payouts into the form.`
      )
    );
  };

  const handleSyncVoucherToFinance = () => {
    if (totals.decimalTotal <= 0) {
      flashNotice(t('ወደ ወጪ መዝገብ ለማስገባት የብር መጠን ያስገቡ።', 'Enter an amount before syncing to finance.'));
      return;
    }

    const reasonTitle =
      draft.paymentReason.trim() || activeTypeMeta.defaultReason;
    const itemSummaries = draft.rows
      .filter((r) => r.teacherName.trim() || r.subjectType.trim() || (r.birr ?? 0) > 0)
      .map((r) => r.subjectType.trim() || r.teacherName.trim())
      .filter(Boolean)
      .slice(0, 4)
      .join('፣ ');

    const distinctCats = Array.from(
      new Set(
        draft.rows
          .filter((r) => (r.birr ?? 0) > 0 || r.subjectType.trim())
          .map((r) => (r.expenseCategory || '').trim())
          .filter(Boolean)
      )
    );
    const resolvedFinanceCategory = isTeacherVoucher
      ? activeTypeMeta.financeCategory
      : distinctCats.length === 1
      ? `${distinctCats[0]} (የወጪ ማዘዣ)`
      : activeTypeMeta.financeCategory;

    onAddFinanceEntry({
      date: draft.voucherDate || getTodayIsoDate(),
      type: 'ወጪ',
      category: resolvedFinanceCategory,
      description: `${reasonTitle}${itemSummaries ? ` (${itemSummaries})` : ''}`,
      amount: totals.decimalTotal,
      receiptOrRef: draft.voucherNo,
      recordedBy: draft.footerSignatories.find((s) => s.id === 'prepared_by')?.name || undefined
    });

    const now = new Date().toISOString();
    const updated: BibleSchoolPaymentFormRecord = {
      ...draft,
      id: draft.id > 0 ? draft.id : generateUniqueId(),
      syncedToFinance: true,
      updatedAt: now
    };
    const exists = forms.some((f) => f.id === updated.id);
    onSaveForms(
      exists ? forms.map((f) => (f.id === updated.id ? updated : f)) : [updated, ...forms]
    );
    setDraft(updated);
    flashNotice(
      t(
        `${totals.decimalTotal.toLocaleString()} ብር (${resolvedFinanceCategory}) ወደ ወጪ መዝገብ ገብቷል።`,
        `${totals.decimalTotal.toLocaleString()} ETB recorded in the expense ledger.`
      )
    );
  };

  const handleExportExcel = () => {
    const sheetTitle = isTeacherVoucher
      ? isBibleSchoolContext
        ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የክፍያ ቅጽ'
        : 'የብርብር ከተማ ቃ/ሕ/ቤ የክፍያ ቅጽ'
      : isBibleSchoolContext
      ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የወጪ ማዘዣ ቅጽ'
      : 'የብርብር ከተማ ቃ/ሕ/ቤ የወጪ ማዘዣ ቅጽ';

    const tableHeaders = isTeacherVoucher
      ? ['ተ.ቁ', 'የመምህሩ ስም', 'ፆታ', 'የትምህርት ዓይነት', 'ያስተማረበት ጊዜ', 'ብር', 'ሣ', 'ተቀባይ ስምና ፊርማ']
      : ['ተ.ቁ', 'የተቀባይ / የአቅራቢ ስም', 'የወጪው ዓይነት', 'የወጪው ዝርዝር / መግለጫ', 'ብዛት / ቀን (ጊዜ)', 'ብር', 'ሣ', 'ተቀባይ ስምና ፊርማ'];

    const aoa: (string | number)[][] = [
      [sheetTitle],
      [`የ ${draft.serviceSector || '__________________'} አገልግሎት ዘርፍ`, '', '', `የወጪው ዓይነት፦ ${activeTypeMeta.labelAm}`, `ቁጥር፦ ${draft.voucherNo}`, `ዘመን፦ ${draft.academicYear}`],
      [`${isTeacherVoucher ? 'የክፍያው ምክንያት፦' : 'የወጪው ምክንያት / ዓላማ፦'} ${draft.paymentReason || ''}`],
      [],
      tableHeaders,
      ...draft.rows.map((r, i) => [
        i + 1,
        r.teacherName,
        isTeacherVoucher ? r.gender : r.expenseCategory || activeTypeMeta.rowCategoryLabel,
        r.subjectType,
        r.teachingPeriod,
        r.birr ?? '',
        r.santim !== null && r.santim !== undefined ? String(r.santim).padStart(2, '0') : '',
        r.receiverName
      ]),
      [
        '',
        '',
        '',
        '',
        'ድምር',
        totals.birr ?? '',
        totals.santim !== null ? String(totals.santim).padStart(2, '0') : '',
        ''
      ],
      [],
      ...draft.footerSignatories.map((s) => [s.roleLabel, `ስም፦ ${s.name}`, `ቀን፦ ${s.date}`])
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'የወጪ_ማዘዣ_ቅጽ');
    XLSX.writeFile(wb, `${draft.voucherNo || 'የወጪ_ማዘዣ_ቅጽ'}.xlsx`);
  };

  const handleExportPdf = async (
    blankForm: boolean,
    orientationOverride?: 'landscape' | 'portrait'
  ) => {
    if (pdfExportMode) return;
    const activeOrientation = orientationOverride || pdfOrientation;
    const mode: 'filled' | 'blank' = blankForm ? 'blank' : 'filled';
    setPdfExportMode(mode);
    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      const targetEl = pdfVoucherPaperRef.current || voucherPaperRef.current;
      if (!targetEl) {
        throw new Error('Voucher paper preview is not ready.');
      }
      const orientationSuffix =
        activeOrientation === 'portrait' ? 'ፖርትሬት' : 'ላንድስኬፕ';
      const baseName = blankForm
        ? `${activeTypeMeta.labelAm}_ባዶ_የወጪ_ማዘዣ_ቅጽ_${draft.academicYear || currentYear}`
        : `${draft.voucherNo || `${activeTypeMeta.labelAm}_የወጪ_ማዘዣ_ቅጽ_${currentYear}`}`;

      await exportElementAsPdf({
        element: targetEl,
        fileName: `${baseName}_${orientationSuffix}`,
        orientation: activeOrientation,
        padding: activeOrientation === 'portrait' ? 10 : 12,
        marginMm: 8
      });
      flashNotice(
        blankForm
          ? t(
              `ባዶ የ${activeTypeMeta.labelAm} ቅጽ በPDF (${orientationSuffix}) ወርዷል።`,
              `Blank voucher downloaded as ${activeOrientation} PDF.`
            )
          : t(
              `የ${activeTypeMeta.labelAm} ቅጽ በPDF (${orientationSuffix}) ወርዷል።`,
              `Voucher downloaded as ${activeOrientation} PDF.`
            )
      );
    } catch {
      flashNotice(
        t('PDF በማውረድ ላይ ችግር አጋጥሟል። እባክዎ ድጋሚ ይሞክሩ።', 'Failed to export PDF. Please try again.')
      );
    } finally {
      setPdfExportMode(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar & Saved Vouchers Strip */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              {isBibleSchoolContext
                ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የክፍያ እና የወጪ ማዘዣ ቅጽ'
                : 'የብርብር ከተማ ቃ/ሕ/ቤ የወጪ ማዘዣ እና የክፍያ ቅጽ'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ለመምህራን ክፍያ፣ ለዕቃ ግዥ፣ ለትራንስፖርት፣ ለውሎ አበል፣ ለመስተንግዶ፣ ለእጅ ኪራይ እና ለሌሎችም ወጪዎች ማዘዣ መሙያ፣ መፈረሚያ እና ማውረጃ ቅጽ።
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                  viewMode === 'edit'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>መሙያ ቅጽ</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('paper')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                  viewMode === 'paper'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>የወረቀት እይታ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleStartNewBlankForm()}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>አዲስ ቅጽ ({activeTypeMeta.labelAm})</span>
            </button>

            {teacherPayments.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedImportPaymentIds([]);
                  setShowImportPayoutsModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>ከመምህራን ክፍያ አምጣ</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveVoucher}
              className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{draft.id > 0 ? 'ቅጹን አዘምን' : 'ቅጹን አስቀምጥ'}</span>
            </button>
          </div>
        </div>

        {/* Expense Order Type Selector Strip (የወጪ ማዘዣ ዓይነት መምረጫ) */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-700">
              የክፍያ / የወጪ ማዘዣ ዓይነት ይምረጡ፦
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              ንቁ ቅጽ፦ {activeTypeMeta.labelAm}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {EXPENSE_ORDER_TYPES.map((item) => {
              const isActive = activeExpenseType === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleChangeExpenseType(item.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.labelAm}
                </button>
              );
            })}
          </div>
        </div>

        {/* Export & Ledger Sync Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-rose-50/70 border border-rose-200">
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-white border border-rose-200"
                role="group"
                aria-label="የPDF ገጽ አቀማመጥ"
              >
                <button
                  type="button"
                  disabled={pdfExportMode !== null}
                  onClick={() => setPdfOrientation('landscape')}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap transition ${
                    pdfOrientation === 'landscape'
                      ? 'bg-rose-800 text-white'
                      : 'text-rose-900 hover:bg-rose-50'
                  }`}
                >
                  ላንድስኬፕ
                </button>
                <button
                  type="button"
                  disabled={pdfExportMode !== null}
                  onClick={() => setPdfOrientation('portrait')}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap transition ${
                    pdfOrientation === 'portrait'
                      ? 'bg-rose-800 text-white'
                      : 'text-rose-900 hover:bg-rose-50'
                  }`}
                >
                  ፖርትሬት
                </button>
              </div>
              <button
                type="button"
                disabled={pdfExportMode !== null}
                onClick={() => {
                  void handleExportPdf(false);
                }}
                className="px-3 py-1 rounded-lg bg-rose-800 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {pdfExportMode === 'filled' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>PDF አውርድ</span>
              </button>
              <button
                type="button"
                disabled={pdfExportMode !== null}
                onClick={() => {
                  void handleExportPdf(true);
                }}
                className="px-2.5 py-1 rounded-lg border border-rose-300 bg-white hover:bg-rose-100 disabled:opacity-60 text-rose-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {pdfExportMode === 'blank' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>ባዶ ቅጽ (PDF)</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                void exportVoucherToWord(draft, {
                  blankForm: false,
                  isBibleSchoolContext
                });
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-900 hover:bg-indigo-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Word አውርድ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void exportVoucherToWord(draft, {
                  blankForm: true,
                  isBibleSchoolContext
                });
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ባዶ ቅጽ (Word)</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <ExportPhotoButton
              targetRef={voucherPaperRef}
              fileName={draft.voucherNo || `የወጪ_ማዘዣ_ቅጽ_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              variant="secondary"
              compact
            />
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>አትም</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {draft.id > 0 && (
              <button
                type="button"
                onClick={handleDuplicateForm}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>ቅጹን አባዛ</span>
              </button>
            )}
            <button
              type="button"
              disabled={draft.syncedToFinance || totals.decimalTotal <= 0}
              onClick={handleSyncVoucherToFinance}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                draft.syncedToFinance
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                  : 'bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white cursor-pointer'
              }`}
            >
              {draft.syncedToFinance ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ወደ ወጪ መዝገብ ገብቷል</span>
                </>
              ) : (
                <>
                  <Landmark className="w-3.5 h-3.5" />
                  <span>ወደ ወጪ መዝገብ አስገባ</span>
                </>
              )}
            </button>
            {onNavigateToFinanceLedger && (
              <button
                type="button"
                onClick={onNavigateToFinanceLedger}
                className="text-xs font-bold text-blue-800 hover:underline cursor-pointer whitespace-nowrap"
              >
                የገቢና ወጪ መዝገብ እይ →
              </button>
            )}
          </div>
        </div>

        {/* Saved Vouchers History Selector */}
        {sortedForms.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold text-slate-500">
                የተቀመጡ የክፍያና የወጪ ማዘዣ ቅጾች ({filteredSavedForms.length}/{sortedForms.length})
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSavedTypeFilter('all')}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                    savedTypeFilter === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ሁሉም
                </button>
                {EXPENSE_ORDER_TYPES.filter((et) =>
                  sortedForms.some(
                    (f) => (f.expenseType || 'teacher_payment') === et.key
                  )
                ).map((et) => (
                  <button
                    key={et.key}
                    type="button"
                    onClick={() => setSavedTypeFilter(et.key)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                      savedTypeFilter === et.key
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {et.labelAm}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {filteredSavedForms.map((item) => {
                const isSelected = draft.id === item.id;
                const itemTotal = computeBirrSantimTotals(item.rows).decimalTotal;
                const itemMeta = getExpenseOrderMeta(item.expenseType || 'teacher_payment');
                return (
                  <div
                    key={item.id}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-stone-50 text-slate-800 border-slate-200 hover:bg-stone-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadFormIntoEditor(item)}
                      className="text-left font-bold cursor-pointer flex items-center gap-2"
                    >
                      <span className={isSelected ? 'text-amber-300' : 'text-blue-900'}>
                        {itemMeta.labelAm}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.voucherNo}</span>
                      <span aria-hidden="true">·</span>
                      <span className="max-w-[160px] truncate">
                        {item.paymentReason || item.serviceSector || 'የወጪ ማዘዣ'}
                      </span>
                      {itemTotal > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums font-extrabold">
                            {itemTotal.toLocaleString()} ብር
                          </span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedVoucher(item.id)}
                      className={`p-0.5 rounded hover:bg-rose-500/20 cursor-pointer ${
                        isSelected ? 'text-rose-300' : 'text-rose-600'
                      }`}
                      title="ሰርዝ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {feedbackMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}
      </section>

      {/* Archival Institutional Paper Sheet */}
      <section className="bg-stone-100/80 border border-stone-200 rounded-2xl p-3 sm:p-6 overflow-x-auto print:bg-white print:border-0 print:p-0">
        <div
          ref={voucherPaperRef}
          className="bg-white mx-auto max-w-[1040px] min-w-[780px] p-6 sm:p-8 text-slate-950 shadow-sm print:shadow-none print:max-w-none print:w-full"
        >
          {/* Church Logo & Official Form Header */}
          <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between gap-4">
            <ChurchLogoBadge className="w-16 h-16 rounded-2xl shrink-0" />
            <div className="flex-1 text-center space-y-1">
              <div className="text-xs font-extrabold text-blue-950">
                የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-950">
                {isTeacherVoucher
                  ? isBibleSchoolContext
                    ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የክፍያ ቅጽ'
                    : 'የብርብር ከተማ ቃ/ሕ/ቤ የክፍያ ቅጽ'
                  : isBibleSchoolContext
                  ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የወጪ ማዘዣ ቅጽ'
                  : 'የብርብር ከተማ ቃ/ሕ/ቤ የወጪ ማዘዣ ቅጽ'}
              </h2>
              <div className="text-xs text-slate-600 tabular-nums">
                ዘመን፦ {draft.academicYear} ዓ/ም
                {!isTeacherVoucher && ` · የወጪው ዓይነት፦ ${activeTypeMeta.labelAm}`}
                {draft.voucherDate && ` · ቀን፦ ${formatDualDateText(draft.voucherDate)}`}
              </div>
            </div>
            <div className="hidden sm:block w-16 shrink-0" aria-hidden="true" />
          </div>

          {/* Header Fields: Service Sector, Date & Payment/Expense Reason */}
          <div className="py-4 space-y-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-3 font-bold text-slate-900">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span>የ</span>
                {viewMode === 'edit' ? (
                  <input
                    type="text"
                    value={draft.serviceSector}
                    onChange={(e) => setDraft((p) => ({ ...p, serviceSector: e.target.value }))}
                    placeholder={defaultServiceSector}
                    className="min-w-[230px] sm:min-w-[280px] border-b-2 border-slate-900 px-2 py-0.5 font-extrabold text-slate-950 bg-stone-50/70 focus:bg-white focus:outline-none text-center"
                  />
                ) : (
                  <span className="min-w-[230px] border-b-2 border-slate-900 px-3 py-0.5 font-extrabold text-center inline-block">
                    {draft.serviceSector || '\u00A0'}
                  </span>
                )}
                <span>አገልግሎት ዘርፍ</span>
              </div>

              {viewMode === 'edit' && (
                <div className="flex items-center gap-2 text-xs print:hidden">
                  <span className="font-bold text-slate-600">የቅጹ ቀን፦</span>
                  <div className="w-48">
                    <DualDateInput
                      value={draft.voucherDate || ''}
                      onChange={(val) => setDraft((p) => ({ ...p, voucherDate: val }))}
                      compact
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-2 font-bold text-slate-900">
              <span className="shrink-0">
                {isTeacherVoucher ? 'የክፍያው ምክንያት፦' : 'የወጪው ምክንያት / ዓላማ፦'}
              </span>
              {viewMode === 'edit' ? (
                <input
                  type="text"
                  value={draft.paymentReason}
                  onChange={(e) => setDraft((p) => ({ ...p, paymentReason: e.target.value }))}
                  placeholder={
                    isTeacherVoucher
                      ? 'ምሳሌ፦ የ1ኛ ሰሚስተር የመምህራን ኮርስ ክፍያ...'
                      : `ምሳሌ፦ ${activeTypeMeta.defaultReason}...`
                  }
                  className="flex-1 min-w-[260px] border-b-2 border-slate-900 px-2 py-0.5 font-extrabold text-slate-950 bg-stone-50/70 focus:bg-white focus:outline-none"
                />
              ) : (
                <span className="flex-1 min-w-[260px] border-b-2 border-slate-900 px-2 py-0.5 font-extrabold inline-block">
                  {draft.paymentReason || '\u00A0'}
                </span>
              )}
            </div>
          </div>

          {/* 2-Tier Payment & Expense Order Table */}
          <div className="mt-2">
            <table className="w-full border-collapse border-2 border-slate-900 text-xs">
              <thead>
                <tr className="bg-stone-100 text-slate-950 font-extrabold text-center">
                  <th rowSpan={2} className="border border-slate-900 px-2 py-2 w-11">
                    ተ.ቁ
                  </th>
                  <th rowSpan={2} className="border border-slate-900 px-2.5 py-2 min-w-[155px]">
                    {isTeacherVoucher ? 'የመምህሩ ስም' : 'የተቀባይ / የአቅራቢ ስም'}
                  </th>
                  <th
                    rowSpan={2}
                    className={`border border-slate-900 px-2 py-2 ${
                      isTeacherVoucher ? 'w-14' : 'w-28'
                    }`}
                  >
                    {isTeacherVoucher ? 'ፆታ' : 'የወጪው ዓይነት'}
                  </th>
                  <th rowSpan={2} className="border border-slate-900 px-2.5 py-2 min-w-[165px]">
                    {isTeacherVoucher ? 'የትምህርት ዓይነት' : 'የወጪው ዝርዝር / መግለጫ'}
                  </th>
                  <th rowSpan={2} className="border border-slate-900 px-2.5 py-2 min-w-[140px]">
                    {isTeacherVoucher ? 'ያስተማረበት ጊዜ' : 'ብዛት / ቀን (ጊዜ)'}
                  </th>
                  <th colSpan={2} className="border border-slate-900 px-2 py-1.5">
                    የብር መጠን
                  </th>
                  <th rowSpan={2} className="border border-slate-900 px-2.5 py-2 min-w-[170px]">
                    ተቀባይ ስምና ፊርማ
                  </th>
                  {viewMode === 'edit' && (
                    <th rowSpan={2} className="border border-slate-900 px-1.5 py-2 w-10 print:hidden">
                      አንሳ
                    </th>
                  )}
                </tr>
                <tr className="bg-stone-100 text-slate-950 font-extrabold text-center">
                  <th className="border border-slate-900 px-2 py-1 w-24">ብር</th>
                  <th className="border border-slate-900 px-2 py-1 w-14">ሣ</th>
                </tr>
              </thead>
              <tbody>
                {draft.rows.map((row, idx) => (
                  <tr key={row.id} className="h-10 align-middle">
                    <td className="border border-slate-900 px-2 py-1.5 text-center font-bold tabular-nums">
                      {idx + 1}
                    </td>

                    <td className="border border-slate-900 px-1.5 py-1">
                      {viewMode === 'edit' ? (
                        <input
                          type="text"
                          list="bs-payment-teacher-names"
                          value={row.teacherName}
                          onChange={(e) =>
                            updateRowField(row.id, { teacherName: e.target.value })
                          }
                          placeholder={isTeacherVoucher ? 'ስም...' : 'የተቀባይ / አቅራቢ ስም...'}
                          className="w-full px-1.5 py-1 text-xs font-semibold text-slate-950 bg-transparent focus:bg-amber-50/40 focus:outline-none rounded"
                        />
                      ) : (
                        <span className="px-1 font-semibold">{row.teacherName}</span>
                      )}
                    </td>

                    <td className="border border-slate-900 px-1 py-1 text-center">
                      {isTeacherVoucher ? (
                        viewMode === 'edit' ? (
                          <select
                            value={row.gender}
                            onChange={(e) => updateRowField(row.id, { gender: e.target.value })}
                            className="w-full px-1 py-1 text-xs font-bold text-slate-900 bg-transparent focus:outline-none text-center cursor-pointer"
                          >
                            <option value=""> </option>
                            <option value="ወ">ወ</option>
                            <option value="ሴ">ሴ</option>
                          </select>
                        ) : (
                          <span className="font-bold">{row.gender}</span>
                        )
                      ) : viewMode === 'edit' ? (
                        <input
                          type="text"
                          list="bs-expense-category-options"
                          value={row.expenseCategory ?? activeTypeMeta.rowCategoryLabel}
                          onChange={(e) =>
                            updateRowField(row.id, { expenseCategory: e.target.value })
                          }
                          placeholder="ምድብ..."
                          className="w-full px-1.5 py-1 text-xs font-bold text-slate-900 bg-transparent focus:bg-amber-50/40 focus:outline-none rounded text-center"
                        />
                      ) : (
                        <span className="font-bold text-[11px]">
                          {row.expenseCategory || activeTypeMeta.rowCategoryLabel}
                        </span>
                      )}
                    </td>

                    <td className="border border-slate-900 px-1.5 py-1">
                      {viewMode === 'edit' ? (
                        <input
                          type="text"
                          list={
                            isTeacherVoucher
                              ? 'bs-payment-course-titles'
                              : 'bs-expense-item-suggestions'
                          }
                          value={row.subjectType}
                          onChange={(e) =>
                            updateRowField(row.id, { subjectType: e.target.value })
                          }
                          placeholder={activeTypeMeta.itemPlaceholder}
                          className="w-full px-1.5 py-1 text-xs font-medium text-slate-950 bg-transparent focus:bg-amber-50/40 focus:outline-none rounded"
                        />
                      ) : (
                        <span className="px-1">{row.subjectType}</span>
                      )}
                    </td>

                    <td className="border border-slate-900 px-1.5 py-1">
                      {viewMode === 'edit' ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={row.teachingPeriod}
                              onChange={(e) =>
                                updateRowField(row.id, { teachingPeriod: e.target.value })
                              }
                              placeholder={
                                isTeacherVoucher
                                  ? 'ከየት ቀን እስከ የት...'
                                  : 'ብዛት ወይም ከየት እስከ የት...'
                              }
                              className="w-full min-w-0 px-1.5 py-1 text-xs font-medium text-slate-950 bg-transparent focus:bg-amber-50/40 focus:outline-none rounded"
                            />
                            <button
                              type="button"
                              onClick={() => openTeachingDateRangeModal(row)}
                              title="ከየት ቀን እስከ የት ቀን ከካላንደር ምረጥ"
                              aria-label="ከየት ቀን እስከ የት ቀን ከካላንደር ምረጥ"
                              className={`p-1 rounded border shrink-0 cursor-pointer transition print:hidden ${
                                row.teachingStartDate
                                  ? 'border-blue-400 bg-blue-50 text-blue-900 hover:bg-blue-100'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <Calendar className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {!isTeacherVoucher && (
                            <div className="flex items-center gap-1 text-[10px] text-slate-500 print:hidden">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={row.quantity ?? ''}
                                onChange={(e) =>
                                  updateRowField(row.id, {
                                    quantity:
                                      e.target.value === ''
                                        ? null
                                        : Math.max(0, Number(e.target.value) || 0)
                                  })
                                }
                                placeholder="ብዛት"
                                title="ብዛት / ቀን"
                                className="w-12 px-1 py-0.5 border border-slate-200 rounded bg-slate-50 text-slate-800 font-mono text-center tabular-nums"
                              />
                              <span>×</span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={row.unitPrice ?? ''}
                                onChange={(e) =>
                                  updateRowField(row.id, {
                                    unitPrice:
                                      e.target.value === ''
                                        ? null
                                        : Math.max(0, Number(e.target.value) || 0)
                                  })
                                }
                                placeholder="የአንዱ ዋጋ"
                                title="የአንዱ ዋጋ (ብር)"
                                className="w-16 px-1 py-0.5 border border-slate-200 rounded bg-slate-50 text-slate-800 font-mono text-right tabular-nums"
                              />
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="px-1">{row.teachingPeriod}</span>
                      )}
                    </td>

                    <td className="border border-slate-900 px-1.5 py-1 text-right tabular-nums">
                      {viewMode === 'edit' ? (
                        <input
                          type="number"
                          min="0"
                          value={row.birr ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            updateRowField(row.id, {
                              birr: raw === '' ? null : Math.max(0, Math.floor(Number(raw) || 0))
                            });
                          }}
                          className="w-full px-1.5 py-1 text-right font-mono font-bold text-slate-950 bg-transparent focus:bg-amber-50/40 focus:outline-none rounded tabular-nums"
                        />
                      ) : (
                        <span className="font-mono font-bold tabular-nums px-1">
                          {row.birr !== null && row.birr !== undefined
                            ? row.birr.toLocaleString()
                            : ''}
                        </span>
                      )}
                    </td>

                    <td className="border border-slate-900 px-1 py-1 text-center tabular-nums">
                      {viewMode === 'edit' ? (
                        <input
                          type="number"
                          min="0"
                          max="99"
                          value={row.santim ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            updateRowField(row.id, {
                              santim:
                                raw === ''
                                  ? null
                                  : Math.min(99, Math.max(0, Math.floor(Number(raw) || 0)))
                            });
                          }}
                          className="w-full px-1 py-1 text-center font-mono font-bold text-slate-950 bg-transparent focus:bg-amber-50/40 focus:outline-none rounded tabular-nums"
                        />
                      ) : (
                        <span className="font-mono font-bold tabular-nums">
                          {row.santim !== null && row.santim !== undefined
                            ? String(row.santim).padStart(2, '0')
                            : ''}
                        </span>
                      )}
                    </td>

                    <td className="border border-slate-900 px-2 py-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          {viewMode === 'edit' ? (
                            <input
                              type="text"
                              value={row.receiverName}
                              onChange={(e) =>
                                updateRowField(row.id, { receiverName: e.target.value })
                              }
                              placeholder="ተቀባይ ስም..."
                              className="w-full px-1 py-0.5 text-xs font-semibold text-slate-950 bg-transparent focus:bg-amber-50/40 focus:outline-none rounded"
                            />
                          ) : (
                            row.receiverName && (
                              <div className="text-xs font-semibold">{row.receiverName}</div>
                            )
                          )}
                          {row.receiverSignatureDataUrl && (
                            <img
                              src={row.receiverSignatureDataUrl}
                              alt="የተቀባይ ፊርማ"
                              referrerPolicy="no-referrer"
                              className="h-6 max-w-[110px] object-contain"
                            />
                          )}
                        </div>
                        {viewMode === 'edit' && (
                          <div className="flex items-center gap-1 shrink-0 print:hidden">
                            <button
                              type="button"
                              onClick={() => setSigPadTarget({ kind: 'row', rowId: row.id })}
                              className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                              title="በመስመር ላይ ፊርማ ጨምር"
                            >
                              <PenTool className="w-3 h-3" />
                            </button>
                            {row.receiverSignatureDataUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateRowField(row.id, { receiverSignatureDataUrl: '' })
                                }
                                className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="ፊርማ አጽዳ"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {viewMode === 'edit' && (
                      <td className="border border-slate-900 px-1 py-1 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.id)}
                          className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="ረድፉን አንሳ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}

                {/* Total Row: ድምር */}
                <tr className="bg-stone-100 font-extrabold text-slate-950 h-10">
                  <td
                    colSpan={5}
                    className="border border-slate-900 px-4 py-2 text-right text-sm tracking-wide"
                  >
                    ድምር
                  </td>
                  <td className="border border-slate-900 px-2 py-2 text-right font-mono text-sm tabular-nums">
                    {totals.birr !== null ? totals.birr.toLocaleString() : ''}
                  </td>
                  <td className="border border-slate-900 px-2 py-2 text-center font-mono text-sm tabular-nums">
                    {totals.santim !== null ? String(totals.santim).padStart(2, '0') : ''}
                  </td>
                  <td className="border border-slate-900 px-2 py-2" />
                  {viewMode === 'edit' && (
                    <td className="border border-slate-900 px-1 py-2 print:hidden" />
                  )}
                </tr>
              </tbody>
            </table>

            {viewMode === 'edit' && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 print:hidden">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ረድፍ ጨምር</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        rows: createBlankRows(
                          DEFAULT_BLANK_ROWS_COUNT,
                          isTeacherVoucher ? '' : activeTypeMeta.rowCategoryLabel
                        )
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ወደ 5 ባዶ ረድፍ መልስ</span>
                  </button>
                </div>
                {totals.decimalTotal > 0 && (
                  <div className="text-xs font-extrabold text-slate-800 tabular-nums">
                    ጠቅላላ {isTeacherVoucher ? 'ክፍያ' : 'ወጪ'}፦ {totals.decimalTotal.toLocaleString()} ብር
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3-Column Footer Signatories */}
          <div className="mt-8 pt-4 grid grid-cols-3 gap-6 text-xs">
            {draft.footerSignatories.map((sig) => (
              <div key={sig.id} className="space-y-3">
                <div className="text-sm font-extrabold text-slate-950">
                  {sig.roleLabel}
                </div>

                <div className="flex items-end gap-1.5">
                  <span className="w-11 font-bold text-slate-700 shrink-0">ስም፦</span>
                  {viewMode === 'edit' ? (
                    <input
                      type="text"
                      value={sig.name}
                      onChange={(e) =>
                        updateFooterSignatory(sig.id, { name: e.target.value })
                      }
                      placeholder="ሙሉ ስም..."
                      className="flex-1 min-w-0 border-b border-slate-900 px-1 py-0.5 font-bold text-slate-950 bg-transparent focus:outline-none"
                    />
                  ) : (
                    <span className="flex-1 border-b border-slate-900 px-1 font-bold min-h-[20px] inline-block">
                      {sig.name || '\u00A0'}
                    </span>
                  )}
                </div>

                <div className="flex items-end gap-1.5">
                  <span className="w-11 font-bold text-slate-700 shrink-0">ፊርማ፦</span>
                  <div className="flex-1 border-b border-slate-900 min-h-[24px] flex items-end justify-between gap-1 pb-0.5">
                    {sig.signatureDataUrl ? (
                      <img
                        src={sig.signatureDataUrl}
                        alt={`${sig.roleLabel} ፊርማ`}
                        referrerPolicy="no-referrer"
                        className="h-6 max-w-[130px] object-contain"
                      />
                    ) : (
                      <span>{'\u00A0'}</span>
                    )}
                    {viewMode === 'edit' && (
                      <div className="flex items-center gap-1 shrink-0 print:hidden">
                        <button
                          type="button"
                          onClick={() => setSigPadTarget({ kind: 'footer', id: sig.id })}
                          className="px-1.5 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <PenTool className="w-2.5 h-2.5" />
                          <span>{sig.signatureDataUrl ? 'ቀይር' : 'ፈርም'}</span>
                        </button>
                        {sig.signatureDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateFooterSignatory(sig.id, { signatureDataUrl: '' })
                            }
                            className="p-0.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            title="ፊርማ አጽዳ"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-end gap-1.5">
                  <span className="w-11 font-bold text-slate-700 shrink-0">ቀን፦</span>
                  {viewMode === 'edit' ? (
                    <div className="flex-1 min-w-0">
                      <DualDateInput
                        value={sig.date}
                        onChange={(val) => updateFooterSignatory(sig.id, { date: val })}
                        compact
                      />
                    </div>
                  ) : (
                    <span className="flex-1 border-b border-slate-900 px-1 font-semibold min-h-[20px] inline-block tabular-nums">
                      {sig.date ? formatDualDateText(sig.date) : '\u00A0'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Autocomplete Datalists */}
      <datalist id="bs-payment-teacher-names">
        {teacherNameSuggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <datalist id="bs-payment-course-titles">
        {courseSuggestions.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="bs-expense-category-options">
        {EXPENSE_ORDER_TYPES.filter((et) => et.key !== 'general_mixed').map((et) => (
          <option key={et.key} value={et.rowCategoryLabel} />
        ))}
      </datalist>
      <datalist id="bs-expense-item-suggestions">
        {expenseItemSuggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>

      {/* Import from Teacher Course Payouts Modal */}
      {showImportPayoutsModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 print:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-5 space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  ከመምህራን የኮርስ ክፍያ መዝገብ ወደ ክፍያ ቅጽ አምጣ
                </h4>
                <p className="text-[11px] text-slate-500">
                  በቅጹ ላይ እንዲካተቱ የሚፈልጓቸውን የመምህራን ክፍያዎች ይምረጡ።
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportPayoutsModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-2 pr-1">
              {teacherPayments.map((tp) => {
                const checked = selectedImportPaymentIds.includes(tp.id);
                const amt = tp.paidAmount > 0 ? tp.paidAmount : tp.totalAmount;
                return (
                  <label
                    key={tp.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition text-xs ${
                      checked
                        ? 'bg-amber-50 border-amber-400'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedImportPaymentIds((prev) =>
                            prev.includes(tp.id)
                              ? prev.filter((id) => id !== tp.id)
                              : [...prev, tp.id]
                          )
                        }
                        className="w-4 h-4 rounded border-slate-300"
                      />
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 truncate">
                          {tp.teacherName} — {tp.courseTitle}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {tp.academicYear} · {tp.creditHours} ክሬዲት · {tp.paymentStatus}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono font-extrabold text-slate-900 tabular-nums shrink-0">
                      {amt.toLocaleString()} ብር
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedImportPaymentIds(
                    selectedImportPaymentIds.length === teacherPayments.length
                      ? []
                      : teacherPayments.map((p) => p.id)
                  )
                }
                className="text-xs font-bold text-blue-800 hover:underline cursor-pointer"
              >
                {selectedImportPaymentIds.length === teacherPayments.length
                  ? 'ሁሉንም አንሳ'
                  : 'ሁሉንም ምረጥ'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportPayoutsModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ሰርዝ
                </button>
                <button
                  type="button"
                  disabled={selectedImportPaymentIds.length === 0}
                  onClick={handleImportTeacherPayments}
                  className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
                >
                  የተመረጡትን ({selectedImportPaymentIds.length}) አስገባ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Signature Pad Modal for Footer Signatories or Row Receiver */}
      {sigPadTarget && (
        <SignaturePadModal
          isOpen
          requireDrawnSignature
          subtitle={`${
            isTeacherVoucher ? 'የክፍያ ቅጽ' : `የወጪ ማዘዣ ቅጽ (${activeTypeMeta.labelAm})`
          } · ${draft.voucherNo}`}
          title={
            sigPadTarget.kind === 'footer'
              ? `${
                  draft.footerSignatories.find((s) => s.id === sigPadTarget.id)?.roleLabel ||
                  'ፈራሚ'
                } — ፊርማ`
              : 'ተቀባይ ስምና ፊርማ'
          }
          initialSignerName={
            sigPadTarget.kind === 'footer'
              ? draft.footerSignatories.find((s) => s.id === sigPadTarget.id)?.name || ''
              : draft.rows.find((r) => r.id === sigPadTarget.rowId)?.receiverName ||
                draft.rows.find((r) => r.id === sigPadTarget.rowId)?.teacherName ||
                ''
          }
          initialSignedDate={
            sigPadTarget.kind === 'footer'
              ? draft.footerSignatories.find((s) => s.id === sigPadTarget.id)?.date || ''
              : undefined
          }
          initialSignatureDataUrl={
            sigPadTarget.kind === 'footer'
              ? draft.footerSignatories.find((s) => s.id === sigPadTarget.id)
                  ?.signatureDataUrl || undefined
              : draft.rows.find((r) => r.id === sigPadTarget.rowId)
                  ?.receiverSignatureDataUrl || undefined
          }
          onClose={() => setSigPadTarget(null)}
          onSave={(payload) => {
            if (sigPadTarget.kind === 'footer') {
              updateFooterSignatory(sigPadTarget.id, {
                name: payload.signerName,
                date: payload.signedAt,
                signatureDataUrl: payload.signatureDataUrl || ''
              });
            } else {
              updateRowField(sigPadTarget.rowId, {
                receiverName: payload.signerName,
                receiverSignatureDataUrl: payload.signatureDataUrl || ''
              });
            }
            setSigPadTarget(null);
          }}
        />
      )}

      {/* Calendar Date-Range Picker Modal for Teaching Period (ከየት ቀን እስከ የት) */}
      {dateRangeRowId && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4 print:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-4 sm:p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-900" />
                  <span>
                    {isTeacherVoucher
                      ? 'ያስተማረበት ጊዜ — ከካላንደር መምረጫ (ከየት ቀን እስከ የት ቀን)'
                      : 'የወጪ / የአገልግሎት ጊዜ — ከካላንደር መምረጫ (ከየት ቀን እስከ የት ቀን)'}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {activeRangeModalRow
                    ? `ረድፍ ${activeRangeModalRow.serialNo}${
                        activeRangeModalRow.teacherName
                          ? ` · ${activeRangeModalRow.teacherName}`
                          : ''
                      }${
                        activeRangeModalRow.subjectType
                          ? ` (${activeRangeModalRow.subjectType})`
                          : ''
                      }`
                    : 'መነሻ እና መጨረሻ ቀን ከካላንደሩ ላይ ይምረጡ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDateRangeRowId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Start & End Date Target Cards + Direct DualDateInput */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                onClick={() => setRangePickingTarget('start')}
                className={`rounded-xl border p-3 space-y-2 cursor-pointer transition ${
                  rangePickingTarget === 'start'
                    ? 'border-blue-900 bg-blue-50/70 ring-1 ring-blue-900/20'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950">
                    1. ከየት ቀን (መነሻ)
                  </span>
                  {rangePickingTarget === 'start' && (
                    <span className="text-[10px] font-extrabold text-blue-800">
                      በካላንደር ላይ ይምረጡ
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-slate-800 min-h-[18px] tabular-nums">
                  {rangeStartIso
                    ? formatDualDateText(rangeStartIso)
                    : 'ቀን አልተመረጠም'}
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <DualDateInput
                    value={rangeStartIso}
                    onChange={(val) => {
                      setRangeStartIso(val);
                      syncCalendarMonthFromIso(val);
                    }}
                    compact
                  />
                </div>
              </div>

              <div
                onClick={() => setRangePickingTarget('end')}
                className={`rounded-xl border p-3 space-y-2 cursor-pointer transition ${
                  rangePickingTarget === 'end'
                    ? 'border-blue-900 bg-blue-50/70 ring-1 ring-blue-900/20'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950">
                    2. እስከ የት ቀን (መጨረሻ)
                  </span>
                  {rangePickingTarget === 'end' && (
                    <span className="text-[10px] font-extrabold text-blue-800">
                      በካላንደር ላይ ይምረጡ
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-slate-800 min-h-[18px] tabular-nums">
                  {rangeEndIso
                    ? formatDualDateText(rangeEndIso)
                    : 'ቀን አልተመረጠም'}
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <DualDateInput
                    value={rangeEndIso}
                    onChange={(val) => {
                      setRangeEndIso(val);
                      syncCalendarMonthFromIso(val);
                    }}
                    compact
                  />
                </div>
              </div>
            </div>

            {/* Monthly Dual Calendar Grid (Ethiopian + Gregorian) */}
            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepEthiopianMonth(-1)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    aria-label="ቀዳሚ ወር"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <select
                    aria-label="የኢትዮጵያ ወር"
                    value={calEthMonth}
                    onChange={(e) => setCalEthMonth(parseInt(e.target.value, 10))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-extrabold text-slate-900 cursor-pointer"
                  >
                    {ETHIOPIAN_MONTHS_AM.map((mName, idx) => (
                      <option key={mName} value={idx + 1}>
                        {idx + 1}. {mName}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="የኢትዮጵያ ዓመት"
                    type="number"
                    min={1900}
                    max={2150}
                    value={calEthYear}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val) && val >= 1900 && val <= 2150) {
                        setCalEthYear(val);
                      }
                    }}
                    className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-extrabold text-slate-900 text-center tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => stepEthiopianMonth(1)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    aria-label="ቀጣይ ወር"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-600">
                    {rangePickingTarget === 'start'
                      ? 'መነሻ ቀን (ከየት ቀን) ይንኩ'
                      : 'መጨረሻ ቀን (እስከ የት ቀን) ይንኩ'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const tDual = formatDualDate(todayIsoForCalendar)!;
                      setCalEthYear(tDual.eth.year);
                      setCalEthMonth(tDual.eth.month);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer"
                  >
                    ዛሬ
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS_MON_TO_SUN_SHORT_AM.map((wd) => (
                  <div
                    key={wd}
                    className="py-1 text-[11px] font-extrabold text-slate-500 border-b border-slate-100"
                  >
                    {wd}
                  </div>
                ))}

                {calendarMonthCells.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx}`} className="h-11" />;
                  }
                  const isStart =
                    normalizedModalRange.start !== '' &&
                    cell.iso === normalizedModalRange.start;
                  const isEnd =
                    normalizedModalRange.end !== '' &&
                    cell.iso === normalizedModalRange.end;
                  const isInRange =
                    normalizedModalRange.start !== '' &&
                    normalizedModalRange.end !== '' &&
                    cell.iso > normalizedModalRange.start &&
                    cell.iso < normalizedModalRange.end;
                  const isToday = cell.iso === todayIsoForCalendar;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handleCalendarDaySelect(cell.iso)}
                      className={`h-11 rounded-lg border px-1 py-0.5 flex flex-col items-center justify-center transition cursor-pointer tabular-nums relative ${
                        isStart || isEnd
                          ? 'bg-blue-900 text-white border-blue-900 font-extrabold shadow-xs'
                          : isInRange
                          ? 'bg-blue-100 text-blue-950 border-blue-300 font-bold'
                          : 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200 font-semibold'
                      } ${isToday && !isStart && !isEnd ? 'ring-1 ring-amber-500' : ''}`}
                    >
                      <span className="text-xs leading-tight">{cell.ethDay}</span>
                      <span
                        className={`text-[9px] leading-tight ${
                          isStart || isEnd ? 'text-amber-200' : 'text-slate-400'
                        }`}
                      >
                        {cell.gregDay}/{cell.gregMonth}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Formatted Range Preview & Options */}
            <div className="rounded-xl border border-slate-200 bg-stone-50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-600">
                  በቅጹ ላይ የሚሞላ ጽሑፍ፦
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeGregInRange}
                    onChange={(e) => setIncludeGregInRange(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300"
                  />
                  <span>የግርጎሪያን ቀንም አብሮ ይካተት</span>
                </label>
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-950 bg-white border border-slate-200 rounded-lg px-3 py-2 min-h-[34px]">
                {normalizedModalRange.start
                  ? formatTeachingPeriodRange(
                      normalizedModalRange.start,
                      normalizedModalRange.end,
                      includeGregInRange
                    )
                  : 'ከካላንደሩ ላይ መነሻ እና መጨረሻ ቀን ይምረጡ...'}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setRangeStartIso('');
                  setRangeEndIso('');
                  setRangePickingTarget('start');
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
              >
                ቀኖችን አጽዳ
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDateRangeRowId(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ሰርዝ
                </button>
                <button
                  type="button"
                  onClick={handleApplyTeachingDateRange}
                  className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  ወደ ቅጹ አስገባ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Offscreen Clean A4 Paper Sheet Renderer for Crisp Filled & Blank PDF Downloads */}
      {pdfExportMode !== null && (
        <div
          className="fixed -left-[12000px] top-0 pointer-events-none"
          aria-hidden="true"
        >
          {(() => {
            const isBlank = pdfExportMode === 'blank';
            const isPortrait = pdfOrientation === 'portrait';
            const pdfRows = isBlank
              ? createBlankRows(
                  DEFAULT_BLANK_ROWS_COUNT,
                  isTeacherVoucher ? '' : activeTypeMeta.rowCategoryLabel
                )
              : draft.rows.length > 0
              ? draft.rows
              : createBlankRows(
                  DEFAULT_BLANK_ROWS_COUNT,
                  isTeacherVoucher ? '' : activeTypeMeta.rowCategoryLabel
                );
            const pdfTotals = isBlank
              ? { birr: null, santim: null }
              : computeBirrSantimTotals(pdfRows);
            const pdfSignatories =
              draft.footerSignatories.length === 3
                ? draft.footerSignatories
                : createDefaultSignatories();

            const pdfTitle = isTeacherVoucher
              ? isBibleSchoolContext
                ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የክፍያ ቅጽ'
                : 'የብርብር ከተማ ቃ/ሕ/ቤ የክፍያ ቅጽ'
              : isBibleSchoolContext
              ? 'የብርብር ከተማ ቃ/ሕ/ቤ/መጽ/ቅዱስ ት/ቤት የወጪ ማዘዣ ቅጽ'
              : 'የብርብር ከተማ ቃ/ሕ/ቤ የወጪ ማዘዣ ቅጽ';

            return (
              <div
                ref={pdfVoucherPaperRef}
                className={`bg-white text-slate-950 ${
                  isPortrait ? 'w-[780px] p-6' : 'w-[1040px] p-8'
                }`}
              >
                <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between gap-4">
                  <ChurchLogoBadge
                    className={`${
                      isPortrait ? 'w-14 h-14' : 'w-16 h-16'
                    } rounded-2xl shrink-0`}
                  />
                  <div className="flex-1 text-center space-y-1">
                    <div className="text-xs font-extrabold text-blue-950">
                      የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ
                    </div>
                    <h2
                      className={`${
                        isPortrait ? 'text-lg' : 'text-xl'
                      } font-extrabold tracking-tight text-slate-950`}
                    >
                      {pdfTitle}
                    </h2>
                    <div className="text-xs text-slate-600 tabular-nums">
                      ዘመን፦ {draft.academicYear || currentYear} ዓ/ም
                      {!isTeacherVoucher && ` · የወጪው ዓይነት፦ ${activeTypeMeta.labelAm}`}
                      {!isBlank &&
                        draft.voucherDate &&
                        ` · ቀን፦ ${formatDualDateText(draft.voucherDate)}`}
                    </div>
                  </div>
                  <div className={`${isPortrait ? 'w-14' : 'w-16'} shrink-0`} />
                </div>

                <div className={`${isPortrait ? 'py-3 space-y-2.5 text-xs' : 'py-4 space-y-3 text-sm'}`}>
                  <div className="flex items-baseline gap-1.5 font-bold text-slate-900">
                    <span>የ</span>
                    <span
                      className={`${
                        isPortrait ? 'min-w-[210px]' : 'min-w-[280px]'
                      } border-b-2 border-slate-900 px-3 py-0.5 font-extrabold text-center inline-block`}
                    >
                      {isBlank ? '\u00A0' : draft.serviceSector || '\u00A0'}
                    </span>
                    <span>አገልግሎት ዘርፍ</span>
                  </div>
                  <div className="flex items-baseline gap-2 font-bold text-slate-900">
                    <span className="shrink-0">
                      {isTeacherVoucher ? 'የክፍያው ምክንያት፦' : 'የወጪው ምክንያት / ዓላማ፦'}
                    </span>
                    <span className="flex-1 border-b-2 border-slate-900 px-2 py-0.5 font-extrabold inline-block">
                      {isBlank ? '\u00A0' : draft.paymentReason || '\u00A0'}
                    </span>
                  </div>
                </div>

                <div className="mt-2">
                  <table
                    className={`w-full border-collapse border-2 border-slate-900 ${
                      isPortrait ? 'text-[11px]' : 'text-xs'
                    }`}
                  >
                    <thead>
                      <tr className="bg-stone-100 text-slate-950 font-extrabold text-center">
                        <th
                          rowSpan={2}
                          className={`border border-slate-900 px-1.5 py-2 ${
                            isPortrait ? 'w-9' : 'w-11'
                          }`}
                        >
                          ተ.ቁ
                        </th>
                        <th
                          rowSpan={2}
                          className={`border border-slate-900 px-2 py-2 ${
                            isPortrait ? 'min-w-[115px]' : 'min-w-[155px]'
                          }`}
                        >
                          {isTeacherVoucher ? 'የመምህሩ ስም' : 'የተቀባይ / የአቅራቢ ስም'}
                        </th>
                        <th
                          rowSpan={2}
                          className={`border border-slate-900 px-1.5 py-2 ${
                            isTeacherVoucher
                              ? isPortrait
                                ? 'w-10'
                                : 'w-14'
                              : isPortrait
                              ? 'w-20'
                              : 'w-28'
                          }`}
                        >
                          {isTeacherVoucher ? 'ፆታ' : 'የወጪው ዓይነት'}
                        </th>
                        <th
                          rowSpan={2}
                          className={`border border-slate-900 px-2 py-2 ${
                            isPortrait ? 'min-w-[110px]' : 'min-w-[160px]'
                          }`}
                        >
                          {isTeacherVoucher ? 'የትምህርት ዓይነት' : 'የወጪው ዝርዝር / መግለጫ'}
                        </th>
                        <th
                          rowSpan={2}
                          className={`border border-slate-900 px-2 py-2 ${
                            isPortrait ? 'min-w-[100px]' : 'min-w-[140px]'
                          }`}
                        >
                          {isTeacherVoucher ? 'ያስተማረበት ጊዜ' : 'ብዛት / ቀን (ጊዜ)'}
                        </th>
                        <th colSpan={2} className="border border-slate-900 px-2 py-1.5">
                          የብር መጠን
                        </th>
                        <th
                          rowSpan={2}
                          className={`border border-slate-900 px-2 py-2 ${
                            isPortrait ? 'min-w-[115px]' : 'min-w-[170px]'
                          }`}
                        >
                          ተቀባይ ስምና ፊርማ
                        </th>
                      </tr>
                      <tr className="bg-stone-100 text-slate-950 font-extrabold text-center">
                        <th
                          className={`border border-slate-900 px-1.5 py-1 ${
                            isPortrait ? 'w-16' : 'w-24'
                          }`}
                        >
                          ብር
                        </th>
                        <th
                          className={`border border-slate-900 px-1 py-1 ${
                            isPortrait ? 'w-10' : 'w-14'
                          }`}
                        >
                          ሣ
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pdfRows.map((row, idx) => (
                        <tr key={row.id} className="h-10 align-middle">
                          <td className="border border-slate-900 px-1.5 py-1.5 text-center font-bold tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-900 px-2 py-1 font-semibold">
                            {isBlank ? '' : row.teacherName}
                          </td>
                          <td className="border border-slate-900 px-1 py-1 text-center font-bold">
                            {isBlank
                              ? ''
                              : isTeacherVoucher
                              ? row.gender
                              : row.expenseCategory || activeTypeMeta.rowCategoryLabel}
                          </td>
                          <td className="border border-slate-900 px-2 py-1">
                            {isBlank ? '' : row.subjectType}
                          </td>
                          <td className="border border-slate-900 px-2 py-1">
                            {isBlank ? '' : row.teachingPeriod}
                          </td>
                          <td className="border border-slate-900 px-1.5 py-1 text-right font-mono font-bold tabular-nums">
                            {!isBlank && row.birr !== null && row.birr !== undefined
                              ? row.birr.toLocaleString()
                              : ''}
                          </td>
                          <td className="border border-slate-900 px-1 py-1 text-center font-mono font-bold tabular-nums">
                            {!isBlank && row.santim !== null && row.santim !== undefined
                              ? String(row.santim).padStart(2, '0')
                              : ''}
                          </td>
                          <td className="border border-slate-900 px-2 py-1">
                            {!isBlank && (
                              <div className="space-y-0.5">
                                {row.receiverName && (
                                  <div className="font-semibold">{row.receiverName}</div>
                                )}
                                {row.receiverSignatureDataUrl && (
                                  <img
                                    src={row.receiverSignatureDataUrl}
                                    alt="የተቀባይ ፊርማ"
                                    referrerPolicy="no-referrer"
                                    className="h-6 max-w-[100px] object-contain"
                                  />
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-stone-100 font-extrabold text-slate-950 h-10">
                        <td
                          colSpan={5}
                          className="border border-slate-900 px-4 py-2 text-right text-sm tracking-wide"
                        >
                          ድምር
                        </td>
                        <td className="border border-slate-900 px-1.5 py-2 text-right font-mono text-sm tabular-nums">
                          {pdfTotals.birr !== null ? pdfTotals.birr.toLocaleString() : ''}
                        </td>
                        <td className="border border-slate-900 px-1 py-2 text-center font-mono text-sm tabular-nums">
                          {pdfTotals.santim !== null
                            ? String(pdfTotals.santim).padStart(2, '0')
                            : ''}
                        </td>
                        <td className="border border-slate-900 px-2 py-2" />
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div
                  className={`${
                    isPortrait ? 'mt-6 pt-4 gap-4 text-[11px]' : 'mt-8 pt-4 gap-6 text-xs'
                  } grid grid-cols-3`}
                >
                  {pdfSignatories.map((sig) => (
                    <div key={sig.id} className="space-y-3">
                      <div className="text-sm font-extrabold text-slate-950">
                        {sig.roleLabel}
                      </div>
                      <div className="flex items-end gap-1.5">
                        <span className="w-11 font-bold text-slate-700 shrink-0">ስም፦</span>
                        <span className="flex-1 border-b border-slate-900 px-1 font-bold min-h-[20px] inline-block">
                          {isBlank ? '\u00A0' : sig.name || '\u00A0'}
                        </span>
                      </div>
                      <div className="flex items-end gap-1.5">
                        <span className="w-11 font-bold text-slate-700 shrink-0">ፊርማ፦</span>
                        <span className="flex-1 border-b border-slate-900 min-h-[20px] flex items-end pb-0.5">
                          {!isBlank && sig.signatureDataUrl ? (
                            <img
                              src={sig.signatureDataUrl}
                              alt={`${sig.roleLabel} ፊርማ`}
                              referrerPolicy="no-referrer"
                              className="h-6 max-w-[130px] object-contain"
                            />
                          ) : (
                            '\u00A0'
                          )}
                        </span>
                      </div>
                      <div className="flex items-end gap-1.5">
                        <span className="w-11 font-bold text-slate-700 shrink-0">ቀን፦</span>
                        <span className="flex-1 border-b border-slate-900 px-1 font-semibold min-h-[20px] inline-block tabular-nums">
                          {isBlank
                            ? '\u00A0'
                            : sig.date
                            ? formatDualDateText(sig.date)
                            : '\u00A0'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
