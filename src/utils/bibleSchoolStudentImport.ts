import {
  BibleSchoolProgram,
  BibleSchoolSemesterKey,
  BibleSchoolStudentRecord,
  ChurchMember
} from '../types';
import {
  mapToOfficialChapelStrict,
  normalizeAmharicSearchText
} from './amharicSearchAndChapel';
import { generateUniqueId } from './idGenerator';

export interface StudentSpreadsheetSheet {
  name: string;
  rows: string[][];
}

export interface StudentColumnMapping {
  headerRowIndex: number;
  hasHeader: boolean;
  codeIdx: number;
  nameIdx: number;
  fatherNameIdx: number;
  genderIdx: number;
  ageIdx: number;
  phoneIdx: number;
  chapelIdx: number;
  programIdx: number;
  yearLevelIdx: number;
  academicYearIdx: number;
  semesterIdx: number;
  studyModeIdx: number;
  decidedFeeIdx: number;
  paidAmountIdx: number;
  receiptIdx: number;
  paymentDateIdx: number;
  scholarshipIdx: number;
  statusIdx: number;
  notesIdx: number;
}

export interface ParsedBibleSchoolStudentCandidate {
  rowNumber: number;
  record: BibleSchoolStudentRecord;
  matchedExistingId?: number;
  matchedMemberName?: string;
  warnings: string[];
}

export interface StudentImportDefaults {
  academicYear: string;
  program: BibleSchoolProgram;
  semester: BibleSchoolSemesterKey;
  yearLevel: string;
  studyMode: string;
  chapel: string;
  scholarshipStatus: string;
  status: string;
}

const stripBom = (text: string) => text.replace(/^\uFEFF/, '');

const detectCsvDelimiter = (text: string): string => {
  const sampleLines = stripBom(text)
    .split(/\r?\n/)
    .slice(0, 6)
    .filter((l) => l.trim().length > 0);
  const candidates = [',', ';', '\t'];
  let bestDelim = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    let score = 0;
    for (const line of sampleLines) {
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (!inQuotes && ch === delim) {
          score++;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestDelim = delim;
    }
  }
  return bestDelim;
};

export const parseDelimitedTextToRows = (rawText: string): string[][] => {
  const text = stripBom(rawText);
  if (!text.trim()) return [];
  const delim = detectCsvDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (next === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  return rows;
};

export const readStudentSpreadsheetFile = async (
  file: File
): Promise<{ sheets: StudentSpreadsheetSheet[]; defaultSheetName: string }> => {
  const lower = file.name.toLowerCase();
  const isCsvLike =
    lower.endsWith('.csv') ||
    lower.endsWith('.tsv') ||
    lower.endsWith('.txt') ||
    file.type.includes('csv') ||
    file.type.includes('text/plain');

  if (isCsvLike) {
    const text = await file.text();
    const rows = parseDelimitedTextToRows(text);
    return {
      sheets: [{ name: file.name, rows }],
      defaultSheetName: file.name
    };
  }

  const buffer = await file.arrayBuffer();
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array', raw: false });

  const sheets: StudentSpreadsheetSheet[] = [];
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name];
    if (!sheet) continue;
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false
    });
    const rows = rawRows
      .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : []))
      .filter((r) => r.some((cell) => cell !== ''));
    if (rows.length > 0) {
      sheets.push({ name, rows });
    }
  }

  if (sheets.length === 0) {
    return { sheets: [], defaultSheetName: '' };
  }

  // Prefer the combined 'ሁሉም_ተማሪዎች' sheet if present with real rows so Degree & Diploma students
  // exported earlier aren't missed or read from an empty sub-sheet.
  const combinedSheet = sheets.find(
    (s) =>
      s.name.includes('ሁሉም') &&
      s.rows.length > 1 &&
      !s.rows.some((r) => r.join(' ').includes('ምንም ተማሪ የለም'))
  );
  const firstMeaningful =
    sheets.find(
      (s) =>
        s.rows.length > 1 &&
        !s.rows.slice(0, 2).some((r) => r.join(' ').includes('ምንም '))
    ) || sheets[0];

  return {
    sheets,
    defaultSheetName: (combinedSheet || firstMeaningful).name
  };
};

export const normHeader = (h: string) =>
  String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-_/().:]+/g, '');

export const detectBibleSchoolStudentColumns = (rows: string[][]): StudentColumnMapping => {
  const empty: StudentColumnMapping = {
    headerRowIndex: -1,
    hasHeader: false,
    codeIdx: -1,
    nameIdx: -1,
    fatherNameIdx: -1,
    genderIdx: -1,
    ageIdx: -1,
    phoneIdx: -1,
    chapelIdx: -1,
    programIdx: -1,
    yearLevelIdx: -1,
    academicYearIdx: -1,
    semesterIdx: -1,
    studyModeIdx: -1,
    decidedFeeIdx: -1,
    paidAmountIdx: -1,
    receiptIdx: -1,
    paymentDateIdx: -1,
    scholarshipIdx: -1,
    statusIdx: -1,
    notesIdx: -1
  };

  if (rows.length === 0) return empty;

  let bestRowIdx = -1;
  let bestScore = 0;

  const limit = Math.min(rows.length, 15);
  for (let r = 0; r < limit; r++) {
    const row = rows[r] || [];
    let score = 0;
    for (const cell of row) {
      const h = normHeader(cell);
      if (!h) continue;
      if (
        h.includes('ስም') ||
        h.includes('name') ||
        h.includes('student') ||
        h.includes('ጾታ') ||
        h.includes('gender') ||
        h.includes('sex') ||
        h.includes('ስልክ') ||
        h.includes('phone') ||
        h.includes('ፕሮግራም') ||
        h.includes('program') ||
        h.includes('ቻፕል') ||
        h.includes('chapel') ||
        h.includes('ሰሚስተር') ||
        h.includes('semester') ||
        h.includes('መለያ') ||
        h.includes('code') ||
        h.includes('ክፍያ') ||
        h.includes('paid') ||
        h.includes('fee')
      ) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
    }
  }

  if (bestScore < 2 || bestRowIdx < 0) {
    // Fallback without explicit headers
    const first = rows[0] || [];
    const looksLikeIndex = /^\d+$/.test((first[0] || '').trim());
    const guessNameIdx = looksLikeIndex && first.length > 1 ? 1 : 0;
    return {
      ...empty,
      headerRowIndex: -1,
      hasHeader: false,
      nameIdx: guessNameIdx,
      genderIdx: first.length > guessNameIdx + 1 ? guessNameIdx + 1 : -1,
      phoneIdx: first.length > guessNameIdx + 2 ? guessNameIdx + 2 : -1
    };
  }

  const headers = rows[bestRowIdx] || [];
  const mapping: StudentColumnMapping = {
    ...empty,
    headerRowIndex: bestRowIdx,
    hasHeader: true
  };

  headers.forEach((rawCell, i) => {
    const h = normHeader(rawCell);
    if (!h) return;

    if (
      mapping.codeIdx === -1 &&
      (h.includes('መለያ') ||
        h.includes('studentcode') ||
        h.includes('studentid') ||
        h === 'code' ||
        h === 'id')
    ) {
      mapping.codeIdx = i;
    } else if (
      mapping.fatherNameIdx === -1 &&
      (h.includes('የአባት') || h.includes('fathername') || h.includes('lastname') || h.includes('middlename'))
    ) {
      mapping.fatherNameIdx = i;
    } else if (
      mapping.nameIdx === -1 &&
      (h === 'ሙሉስም' ||
        h === 'የተማሪስም' ||
        h === 'የተማሪሙሉስም' ||
        h === 'ስም' ||
        h === 'fullname' ||
        h === 'studentname' ||
        h === 'name' ||
        h === 'firstname' ||
        h.includes('ስም'))
    ) {
      mapping.nameIdx = i;
    } else if (mapping.genderIdx === -1 && (h.includes('ጾታ') || h.includes('gender') || h === 'sex')) {
      mapping.genderIdx = i;
    } else if (mapping.ageIdx === -1 && (h.includes('ዕድሜ') || h.includes('እድሜ') || h === 'age')) {
      mapping.ageIdx = i;
    } else if (
      mapping.phoneIdx === -1 &&
      (h.includes('ስልክ') || h.includes('phone') || h.includes('tel') || h.includes('mobile'))
    ) {
      mapping.phoneIdx = i;
    } else if (
      mapping.chapelIdx === -1 &&
      (h.includes('ቻፕል') || h.includes('chapel') || h.includes('ህብረት'))
    ) {
      mapping.chapelIdx = i;
    } else if (
      mapping.programIdx === -1 &&
      (h.includes('ፕሮግራም') || h.includes('program') || h.includes('ትምህርትዓይነት') || h.includes('track'))
    ) {
      mapping.programIdx = i;
    } else if (
      mapping.yearLevelIdx === -1 &&
      (h.includes('ደረጃ') || h.includes('yearlevel') || h === 'level' || h === 'ዓመት' || h === 'year')
    ) {
      mapping.yearLevelIdx = i;
    } else if (
      mapping.academicYearIdx === -1 &&
      (h === 'ዓም' || h.includes('academicyear') || h.includes('acadyear') || h.includes('የትምህርትዓ'))
    ) {
      mapping.academicYearIdx = i;
    } else if (
      mapping.semesterIdx === -1 &&
      (h.includes('ሰሚስተር') || h.includes('semester') || h === 'sem')
    ) {
      mapping.semesterIdx = i;
    } else if (
      mapping.studyModeIdx === -1 &&
      (h.includes('መርሐግብር') || h.includes('መርሃግብር') || h.includes('studymode') || h.includes('schedule') || h.includes('shift'))
    ) {
      mapping.studyModeIdx = i;
    } else if (
      mapping.decidedFeeIdx === -1 &&
      (h.includes('የተወሰነ') || h.includes('decided') || h.includes('tuitionfee') || h.includes('feeoverride'))
    ) {
      mapping.decidedFeeIdx = i;
    } else if (
      mapping.paidAmountIdx === -1 &&
      (h.includes('የተከፈለ') || h.includes('paid') || h.includes('amountpaid'))
    ) {
      mapping.paidAmountIdx = i;
    } else if (
      mapping.receiptIdx === -1 &&
      (h.includes('ደረሰኝ') || h.includes('receipt'))
    ) {
      mapping.receiptIdx = i;
    } else if (
      mapping.paymentDateIdx === -1 &&
      (h.includes('የክፍያቀን') || h.includes('paymentdate'))
    ) {
      mapping.paymentDateIdx = i;
    } else if (
      mapping.scholarshipIdx === -1 &&
      (h.includes('ነጻ') ||
        h.includes('scholarship') ||
        h.includes('የክፍያሁኔታ') ||
        h.includes('የክፍያምድብ') ||
        h.includes('feestatus'))
    ) {
      mapping.scholarshipIdx = i;
    } else if (
      mapping.statusIdx === -1 &&
      (h === 'ሁኔታ' || h.includes('የተማሪሁኔታ') || h === 'status' || h.includes('enrollmentstatus'))
    ) {
      mapping.statusIdx = i;
    } else if (
      mapping.notesIdx === -1 &&
      (h.includes('ማስታወሻ') || h.includes('note') || h.includes('remark') || h.includes('comment'))
    ) {
      mapping.notesIdx = i;
    }
  });

  return mapping;
};

export const normalizeGender = (raw: string): 'ወ' | 'ሴ' => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return 'ወ';
  if (s === 'ሴ' || s.startsWith('ሴ') || s === 'f' || s === 'female' || s.includes('fem')) {
    return 'ሴ';
  }
  return 'ወ';
};

export const normalizeProgram = (
  raw: string,
  sheetName: string,
  fallback: BibleSchoolProgram
): BibleSchoolProgram => {
  const s = normalizeAmharicSearchText(raw).toLowerCase();
  if (s) {
    if (s.includes('ድፕሎማ') || s.includes('ዲፕሎማ') || s.includes('diploma') || s === 'dip') {
      return 'diploma';
    }
    if (s.includes('ድግሪ') || s.includes('ዲግሪ') || s.includes('degree') || s === 'ba' || s === 'bth' || s === 'deg') {
      return 'degree';
    }
  }
  const sheetNorm = normalizeAmharicSearchText(sheetName).toLowerCase();
  if (sheetNorm.includes('ድፕሎማ') || sheetNorm.includes('ዲፕሎማ') || sheetNorm.includes('diploma')) {
    return 'diploma';
  }
  if (sheetNorm.includes('ድግሪ') || sheetNorm.includes('ዲግሪ') || sheetNorm.includes('degree')) {
    return 'degree';
  }
  return fallback;
};

export const normalizeSemester = (raw: string, fallback: BibleSchoolSemesterKey): BibleSchoolSemesterKey => {
  const s = normalizeAmharicSearchText(raw).toLowerCase();
  if (!s) return fallback;
  if (s.includes('ክረምት') || s.includes('ልዩ') || s.includes('summer') || s.includes('special')) {
    return 'summer';
  }
  if (s.includes('2') || s.includes('ሁለት') || s.includes('sem2')) {
    return 'sem2';
  }
  if (s.includes('1') || s.includes('አንድ') || s.includes('sem1')) {
    return 'sem1';
  }
  return fallback;
};

export const normalizeYearLevel = (raw: string, fallback: string): string => {
  const s = String(raw || '').trim();
  if (!s) return fallback;
  const low = s.toLowerCase();
  if (low.includes('ተከታታይ') || low.includes('ልዩ') || low.includes('special')) return 'ተከታታይ / ልዩ';
  if (low.includes('4')) return '4ኛ ዓመት';
  if (low.includes('3')) return '3ኛ ዓመት';
  if (low.includes('2')) return '2ኛ ዓመት';
  if (low.includes('1')) return '1ኛ ዓመት';
  return s;
};

export const normalizeStudyMode = (raw: string, fallback: string): string => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('ማታ') || s.includes('evening') || s.includes('night')) return 'ማታ (Evening)';
  if (s.includes('ቅዳሜ') || s.includes('እሁድ') || s.includes('weekend')) return 'ቅዳሜና እሁድ (Weekend)';
  if (s.includes('ቀን') || s.includes('regular') || s.includes('day')) return 'ቀን (Regular)';
  return raw.trim();
};

export const normalizeScholarship = (raw: string, fallback: string): string => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('ሙሉ') || s.includes('full') || s === 'scholarship' || s === 'free' || s === 'ነጻ') {
    return 'ሙሉ ነጻ (Scholarship)';
  }
  if (s.includes('ግማሽ') || s.includes('50') || s.includes('half')) {
    return 'ግማሽ ነጻ (50%)';
  }
  if (s.includes('መደበኛ') || s.includes('regular') || s.includes('paying')) {
    return 'መደበኛ ከፋይ';
  }
  return raw.trim();
};

export const normalizeStudentStatus = (raw: string, fallback: string): string => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('ተመረቀ') || s.includes('grad')) return 'የተመረቀ';
  if (s.includes('እረፍት') || s.includes('leave') || s.includes('pause')) return 'በእረፍት';
  if (s.includes('ተቋረጠ') || s.includes('drop') || s.includes('withdraw')) return 'የተቋረጠ';
  if (s.includes('ንቁ') || s.includes('active')) return 'ንቁ (በመማር ላይ)';
  return raw.trim();
};

export const parseCleanMoney = (raw: string): number | undefined => {
  const cleaned = String(raw || '')
    .replace(/,/g, '')
    .replace(/[^\d.-]/g, '')
    .trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n);
};

export const resolveChapelFromInput = (raw: string, chapelList: string[], fallback: string): string => {
  const cleaned = String(raw || '').trim();
  if (!cleaned || cleaned === '-') return fallback;
  const norm = normalizeAmharicSearchText(cleaned);
  const direct = chapelList.find((c) => normalizeAmharicSearchText(c) === norm);
  if (direct) return direct;
  const partial = chapelList.find(
    (c) =>
      normalizeAmharicSearchText(c).includes(norm) ||
      norm.includes(normalizeAmharicSearchText(c))
  );
  if (partial) return partial;
  const mappedStrict = mapToOfficialChapelStrict(cleaned);
  if (mappedStrict && chapelList.includes(mappedStrict)) {
    // Verify strict guess wasn't just default fallback [0] when unrelated text was entered
    if (norm.includes(normalizeAmharicSearchText(mappedStrict))) {
      return mappedStrict;
    }
  }
  return cleaned;
};

export const parseBibleSchoolStudentRows = (params: {
  rows: string[][];
  sheetName: string;
  mapping: StudentColumnMapping;
  defaults: StudentImportDefaults;
  chapelList: string[];
  churchMembers: ChurchMember[];
  existingStudents: BibleSchoolStudentRecord[];
}): ParsedBibleSchoolStudentCandidate[] => {
  const {
    rows,
    sheetName,
    mapping,
    defaults,
    chapelList,
    churchMembers,
    existingStudents
  } = params;

  const startRow = mapping.hasHeader ? mapping.headerRowIndex + 1 : 0;
  if (startRow >= rows.length || mapping.nameIdx < 0) return [];

  const memberByName = new Map<string, ChurchMember>();
  for (const m of churchMembers) {
    const key = normalizeAmharicSearchText(m.name);
    if (key && !memberByName.has(key)) {
      memberByName.set(key, m);
    }
  }

  const existingByCode = new Map<string, BibleSchoolStudentRecord>();
  const existingByComposite = new Map<string, BibleSchoolStudentRecord>();
  for (const s of existingStudents) {
    if (s.studentCode && s.studentCode !== '-') {
      existingByCode.set(s.studentCode.trim().toLowerCase(), s);
    }
    const comp = `${normalizeAmharicSearchText(s.name)}|${s.program}|${s.academicYear}|${s.semester}`;
    existingByComposite.set(comp, s);
  }

  const results: ParsedBibleSchoolStudentCandidate[] = [];
  const baseId = generateUniqueId();
  let autoCodeCounter = existingStudents.length + 1;
  const seenKeysInBatch = new Set<string>();
  const todayIso = new Date().toISOString().split('T')[0];

  const getCell = (row: string[], idx: number) =>
    idx >= 0 && idx < row.length ? String(row[idx] ?? '').trim() : '';

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => !c.trim())) continue;

    const firstName = getCell(row, mapping.nameIdx);
    const fatherName = getCell(row, mapping.fatherNameIdx);
    const combinedName = [firstName, fatherName].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

    if (
      !combinedName ||
      combinedName === '-' ||
      combinedName.includes('ምንም ተማሪ የለም') ||
      combinedName.includes('ምንም የድግሪ') ||
      combinedName.includes('ምንም የድፕሎማ') ||
      combinedName.startsWith('ጠቅላላ')
    ) {
      continue;
    }

    const normName = normalizeAmharicSearchText(combinedName);
    if (!normName) continue;

    const warnings: string[] = [];
    const matchedMember = memberByName.get(normName);

    const rawCode = getCell(row, mapping.codeIdx);
    const rawGender = getCell(row, mapping.genderIdx);
    const rawAge = getCell(row, mapping.ageIdx);
    const rawPhone = getCell(row, mapping.phoneIdx);
    const rawChapel = getCell(row, mapping.chapelIdx);
    const rawProgram = getCell(row, mapping.programIdx);
    const rawYearLevel = getCell(row, mapping.yearLevelIdx);
    const rawAcadYear = getCell(row, mapping.academicYearIdx);
    const rawSemester = getCell(row, mapping.semesterIdx);
    const rawStudyMode = getCell(row, mapping.studyModeIdx);
    const rawDecided = getCell(row, mapping.decidedFeeIdx);
    const rawPaid = getCell(row, mapping.paidAmountIdx);
    const rawReceipt = getCell(row, mapping.receiptIdx);
    const rawPayDate = getCell(row, mapping.paymentDateIdx);
    const rawScholarship = getCell(row, mapping.scholarshipIdx);
    const rawStatus = getCell(row, mapping.statusIdx);
    const rawNotes = getCell(row, mapping.notesIdx);

    const program = normalizeProgram(rawProgram, sheetName, defaults.program);
    const semester = normalizeSemester(rawSemester, defaults.semester);
    const academicYear = rawAcadYear && rawAcadYear !== '-' ? rawAcadYear : defaults.academicYear;
    const yearLevel = normalizeYearLevel(rawYearLevel, defaults.yearLevel);
    const studyMode = normalizeStudyMode(rawStudyMode, defaults.studyMode);
    const scholarshipStatus = normalizeScholarship(rawScholarship, defaults.scholarshipStatus);
    const status = normalizeStudentStatus(rawStatus, defaults.status);

    const gender: 'ወ' | 'ሴ' = rawGender
      ? normalizeGender(rawGender)
      : matchedMember?.gender === 'ሴ'
        ? 'ሴ'
        : 'ወ';

    const phoneClean =
      rawPhone && rawPhone !== '-' ? rawPhone : matchedMember?.phone || '';
    const chapel = rawChapel && rawChapel !== '-'
      ? resolveChapelFromInput(rawChapel, chapelList, defaults.chapel)
      : matchedMember?.chapel || defaults.chapel;

    const studentCode =
      rawCode && rawCode !== '-'
        ? rawCode
        : `BS-${program === 'degree' ? 'DEG' : 'DIP'}-${String(autoCodeCounter++).padStart(3, '0')}`;

    const decidedOverride = parseCleanMoney(rawDecided);
    const paidAmount = parseCleanMoney(rawPaid) ?? 0;

    const compositeKey = `${normName}|${program}|${academicYear}|${semester}`;
    const existingMatch =
      (rawCode && rawCode !== '-' ? existingByCode.get(rawCode.toLowerCase()) : undefined) ||
      existingByComposite.get(compositeKey);

    if (seenKeysInBatch.has(compositeKey)) {
      warnings.push('በፋይሉ ውስጥ ተደጋጋሚ ስም');
    }
    seenKeysInBatch.add(compositeKey);

    const record: BibleSchoolStudentRecord = {
      id: existingMatch?.id ?? baseId + results.length + 1,
      studentCode,
      linkedMemberId: matchedMember?.id,
      name: combinedName,
      gender,
      age: rawAge && rawAge !== '-' ? rawAge : undefined,
      phone: phoneClean || undefined,
      chapel: chapel || undefined,
      program,
      yearLevel,
      academicYear,
      semester,
      studyMode,
      decidedFeeOverride: decidedOverride,
      paidAmount,
      receiptNumber: rawReceipt && rawReceipt !== '-' ? rawReceipt : undefined,
      paymentDate: paidAmount > 0 ? rawPayDate || todayIso : undefined,
      scholarshipStatus,
      status,
      enrolledDate: todayIso,
      notes: rawNotes && rawNotes !== '-' ? rawNotes : undefined
    };

    results.push({
      rowNumber: r + 1,
      record,
      matchedExistingId: existingMatch?.id,
      matchedMemberName: matchedMember?.name,
      warnings
    });
  }

  return results;
};

export const escapeCsvField = (val: unknown): string => {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const triggerBlobDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const exportBibleSchoolStudentsCsv = (
  students: BibleSchoolStudentRecord[],
  resolveDecidedFee: (s: BibleSchoolStudentRecord) => number,
  filename: string
) => {
  const headers = [
    'ተ.ቁ',
    'መለያ ቁጥር',
    'ሙሉ ስም',
    'ጾታ',
    'ዕድሜ',
    'ስልክ',
    'ቻፕል',
    'ፕሮግራም',
    'ደረጃ / ዓመት',
    'ዓ/ም',
    'ሰሚስተር',
    'መርሐግብር',
    'የተወሰነ ክፍያ (ብር)',
    'የተከፈለ (ብር)',
    'ቀሪ ዕዳ (ብር)',
    'ደረሰኝ ቁጥር',
    'የክፍያ ሁኔታ',
    'ሁኔታ',
    'ማስታወሻ'
  ];

  const semLabel = (s: BibleSchoolSemesterKey) =>
    s === 'sem1' ? '1ኛ ሰሚስተር' : s === 'sem2' ? '2ኛ ሰሚስተር' : 'ክረምት / ልዩ';

  const lines = [headers.map(escapeCsvField).join(',')];
  students.forEach((st, idx) => {
    const decided = resolveDecidedFee(st);
    const paid = Number(st.paidAmount) || 0;
    const bal = Math.max(0, decided - paid);
    lines.push(
      [
        idx + 1,
        st.studentCode || '',
        st.name,
        st.gender,
        st.age ?? '',
        st.phone || '',
        st.chapel || '',
        st.program === 'degree' ? 'ድግሪ' : 'ድፕሎማ',
        st.yearLevel,
        st.academicYear,
        semLabel(st.semester),
        st.studyMode || '',
        decided,
        paid,
        bal,
        st.receiptNumber || '',
        st.scholarshipStatus || 'መደበኛ ከፋይ',
        st.status,
        st.notes || ''
      ]
        .map(escapeCsvField)
        .join(',')
    );
  });

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;'
  });
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
};

const getSampleRows = (currentYear: string, defaultChapel: string) => [
  {
    'መለያ ቁጥር': 'BS-DEG-001',
    'ሙሉ ስም': 'አበበ ከበደ ታደሰ',
    'ጾታ': 'ወ',
    'ዕድሜ': '26',
    'ስልክ': '0911223344',
    'ቻፕል': defaultChapel || 'ኤልሮኢ ቻፕል',
    'ፕሮግራም': 'ድግሪ',
    'ደረጃ / ዓመት': '1ኛ ዓመት',
    'ዓ/ም': currentYear,
    'ሰሚስተር': '1ኛ ሰሚስተር',
    'መርሐግብር': 'ቀን (Regular)',
    'የተወሰነ ክፍያ (ብር)': 2000,
    'የተከፈለ (ብር)': 1000,
    'ደረሰኝ ቁጥር': 'REC-1041',
    'የክፍያ ሁኔታ': 'መደበኛ ከፋይ',
    'ሁኔታ': 'ንቁ (በመማር ላይ)',
    'ማስታወሻ': ''
  },
  {
    'መለያ ቁጥር': 'BS-DIP-001',
    'ሙሉ ስም': 'ሰላማዊት ተስፋዬ ገብሬ',
    'ጾታ': 'ሴ',
    'ዕድሜ': '23',
    'ስልክ': '0922334455',
    'ቻፕል': defaultChapel || 'ሻሎም ቻፕል',
    'ፕሮግራም': 'ድፕሎማ',
    'ደረጃ / ዓመት': '2ኛ ዓመት',
    'ዓ/ም': currentYear,
    'ሰሚስተር': '1ኛ ሰሚስተር',
    'መርሐግብር': 'ማታ (Evening)',
    'የተወሰነ ክፍያ (ብር)': 1500,
    'የተከፈለ (ብር)': 1500,
    'ደረሰኝ ቁጥር': 'REC-1042',
    'የክፍያ ሁኔታ': 'መደበኛ ከፋይ',
    'ሁኔታ': 'ንቁ (በመማር ላይ)',
    'ማስታወሻ': 'ሙሉ ክፍያ ተጠናቋል'
  }
];

export const downloadBibleSchoolSampleCsv = (currentYear: string, defaultChapel: string) => {
  const sample = getSampleRows(currentYear, defaultChapel);
  const headers = Object.keys(sample[0]);
  const lines = [
    headers.map(escapeCsvField).join(','),
    ...sample.map((row) => headers.map((h) => escapeCsvField((row as Record<string, unknown>)[h])).join(','))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;'
  });
  triggerBlobDownload(blob, `የመጽሐፍ_ቅዱስ_ትቤት_ተማሪዎች_ናሙና_${currentYear}.csv`);
};

export const downloadBibleSchoolSampleExcel = async (
  currentYear: string,
  defaultChapel: string
) => {
  const XLSX = await import('xlsx');
  const sample = getSampleRows(currentYear, defaultChapel);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, 'ተማሪዎች_ናሙና');
  XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_ተማሪዎች_ናሙና_${currentYear}.xlsx`);
};
