import {
  BibleSchoolCourseRecord,
  BibleSchoolSemesterKey,
  BibleSchoolStudentRecord,
  BibleSchoolTeacherCoursePaymentRecord,
  BibleSchoolTeacherCourseRateConfig,
  BibleSchoolTeacherRecord,
  ChurchHRRecord,
  ChurchMember
} from '../types';
import { normalizeAmharicSearchText } from './amharicSearchAndChapel';
import {
  buildBibleSchoolAssessmentSummary,
  inferBibleSchoolCourseCategory,
  normalizeCourseInstructorName
} from '../constants/bibleSchoolDefaultCourses';
import { generateUniqueId } from './idGenerator';
import {
  escapeCsvField,
  normHeader,
  normalizeGender,
  normalizeProgram,
  normalizeScholarship,
  normalizeSemester,
  normalizeStudentStatus,
  normalizeStudyMode,
  normalizeYearLevel,
  parseCleanMoney,
  ParsedBibleSchoolStudentCandidate,
  resolveChapelFromInput,
  StudentImportDefaults,
  triggerBlobDownload
} from './bibleSchoolStudentImport';

export interface ParsedBibleSchoolTeacherCandidate {
  rowNumber: number;
  record: BibleSchoolTeacherRecord;
  matchedExistingId?: number;
  matchedSourceLabel?: string;
  warnings: string[];
}

export interface ParsedBibleSchoolCourseCandidate {
  rowNumber: number;
  record: BibleSchoolCourseRecord;
  matchedExistingId?: number;
  warnings: string[];
}

export interface TeacherImportDefaults {
  programScope: 'degree' | 'diploma' | 'both';
  qualification: string;
  employmentType: string;
  status: string;
  chapel: string;
}

export interface CourseImportDefaults {
  program: 'degree' | 'diploma' | 'both';
  yearLevel: string;
  semester: BibleSchoolSemesterKey;
  creditHours: number;
  category: string;
  status: string;
}

const stripJsonCommentsAndBom = (raw: string): string =>
  String(raw || '').replace(/^\uFEFF/, '').trim();

const extractFlexibleItemsFromJson = (
  rawJsonText: string,
  preferredKeys: string[]
): { items: unknown[]; error?: string } => {
  const cleaned = stripJsonCommentsAndBom(rawJsonText);
  if (!cleaned) {
    return { items: [], error: 'empty' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { items: [], error: 'invalid_json' };
  }

  if (Array.isArray(parsed)) {
    return { items: parsed };
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    for (const key of preferredKeys) {
      if (Array.isArray(obj[key])) {
        return { items: obj[key] as unknown[] };
      }
    }
    for (const val of Object.values(obj)) {
      if (Array.isArray(val)) {
        return { items: val };
      }
    }
    return { items: [obj] };
  }

  return { items: [], error: 'unsupported_shape' };
};

const pickObjField = (
  obj: Record<string, unknown>,
  aliases: string[]
): string => {
  const normalizedEntries = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    normalizedEntries.set(normHeader(k), v);
  }
  for (const alias of aliases) {
    if (obj[alias] !== undefined && obj[alias] !== null && String(obj[alias]).trim() !== '') {
      return String(obj[alias]).trim();
    }
    const found = normalizedEntries.get(normHeader(alias));
    if (found !== undefined && found !== null && String(found).trim() !== '') {
      return String(found).trim();
    }
  }
  return '';
};

const pickObjArrayOrStringField = (
  obj: Record<string, unknown>,
  aliases: string[]
): string => {
  const normalizedEntries = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    normalizedEntries.set(normHeader(k), v);
  }
  for (const alias of aliases) {
    const direct = obj[alias];
    const matched = direct !== undefined ? direct : normalizedEntries.get(normHeader(alias));
    if (Array.isArray(matched)) {
      const joined = matched.map((x) => String(x ?? '').trim()).filter(Boolean).join('፣ ');
      if (joined) return joined;
    } else if (matched !== undefined && matched !== null && String(matched).trim() !== '') {
      return String(matched).trim();
    }
  }
  return '';
};

export const downloadJsonFile = (data: unknown, filename: string) => {
  const jsonText = JSON.stringify(data, null, 2);
  const blob = new Blob(['\uFEFF' + jsonText], {
    type: 'application/json;charset=utf-8;'
  });
  triggerBlobDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
};

// ==================== 1. STUDENTS JSON PARSER & EXPORT ====================

export const parseBibleSchoolStudentsFromJson = (params: {
  rawJsonText: string;
  defaults: StudentImportDefaults;
  chapelList: string[];
  churchMembers: ChurchMember[];
  existingStudents: BibleSchoolStudentRecord[];
}): { candidates: ParsedBibleSchoolStudentCandidate[]; error?: string } => {
  const { rawJsonText, defaults, chapelList, churchMembers, existingStudents } = params;
  const extracted = extractFlexibleItemsFromJson(rawJsonText, [
    'students',
    'bibleSchoolStudents',
    'ተማሪዎች',
    'data',
    'items',
    'records',
    'roster',
    'list'
  ]);

  if (extracted.error === 'empty') {
    return { candidates: [] };
  }
  if (extracted.error) {
    return { candidates: [], error: extracted.error };
  }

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

  const candidates: ParsedBibleSchoolStudentCandidate[] = [];
  const baseId = generateUniqueId();
  let autoCodeCounter = existingStudents.length + 1;
  const seenKeysInBatch = new Set<string>();
  const todayIso = new Date().toISOString().split('T')[0];

  extracted.items.forEach((rawItem, idx) => {
    let name = '';
    let obj: Record<string, unknown> = {};

    if (typeof rawItem === 'string') {
      name = rawItem.trim();
    } else if (rawItem && typeof rawItem === 'object') {
      obj = rawItem as Record<string, unknown>;
      const baseName = pickObjField(obj, [
        'name',
        'fullName',
        'studentName',
        'ሙሉ ስም',
        'የተማሪ ስም',
        'የተማሪ ሙሉ ስም',
        'ስም',
        'firstName'
      ]);
      const fatherName = pickObjField(obj, ['fatherName', 'middleName', 'የአባት ስም']);
      name = [baseName, fatherName]
        .filter((part, i, arr) => part && (i === 0 || !arr[0].includes(part)))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    const normName = normalizeAmharicSearchText(name);
    if (!name || !normName || name === '-') return;

    const matchedMember = memberByName.get(normName);

    const rawCode = pickObjField(obj, ['studentCode', 'code', 'መለያ ቁጥር', 'መለያ', 'id']);
    const rawGender = pickObjField(obj, ['gender', 'sex', 'ጾታ']);
    const rawAge = pickObjField(obj, ['age', 'ዕድሜ', 'እድሜ']);
    const rawPhone = pickObjField(obj, ['phone', 'tel', 'mobile', 'ስልክ']);
    const rawChapel = pickObjField(obj, ['chapel', 'ቻፕል', 'ህብረት']);
    const rawProgram = pickObjField(obj, ['program', 'track', 'ፕሮግራም', 'የትምህርት ፕሮግራም']);
    const rawYearLevel = pickObjField(obj, ['yearLevel', 'level', 'ደረጃ', 'ደረጃ / ዓመት']);
    const rawAcadYear = pickObjField(obj, ['academicYear', 'acadYear', 'year', 'ዓ/ም', 'ዓመት']);
    const rawSemester = pickObjField(obj, ['semester', 'sem', 'ሰሚስተር']);
    const rawStudyMode = pickObjField(obj, ['studyMode', 'schedule', 'shift', 'መርሐግብር', 'መርሃግብር']);
    const rawDecided = pickObjField(obj, [
      'decidedFeeOverride',
      'decidedFee',
      'tuition',
      'የተወሰነ ክፍያ',
      'የተወሰነ ክፍያ (ብር)'
    ]);
    const rawPaid = pickObjField(obj, [
      'paidAmount',
      'paid',
      'amountPaid',
      'የተከፈለ',
      'የተከፈለ (ብር)'
    ]);
    const rawReceipt = pickObjField(obj, ['receiptNumber', 'receipt', 'ደረሰኝ ቁጥር', 'ደረሰኝ']);
    const rawPayDate = pickObjField(obj, ['paymentDate', 'የክፍያ ቀን']);
    const rawScholarship = pickObjField(obj, [
      'scholarshipStatus',
      'scholarship',
      'feeStatus',
      'የክፍያ ሁኔታ',
      'የክፍያ ምድብ'
    ]);
    const rawStatus = pickObjField(obj, ['status', 'ሁኔታ']);
    const rawNotes = pickObjField(obj, ['notes', 'note', 'remark', 'ማስታወሻ']);

    const program = normalizeProgram(rawProgram, '', defaults.program);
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

    const phone = rawPhone && rawPhone !== '-' ? rawPhone : matchedMember?.phone || undefined;
    const chapel =
      rawChapel && rawChapel !== '-'
        ? resolveChapelFromInput(rawChapel, chapelList, defaults.chapel)
        : matchedMember?.chapel || defaults.chapel || undefined;

    const studentCode =
      rawCode && rawCode !== '-'
        ? rawCode
        : `BS-${program === 'degree' ? 'DEG' : 'DIP'}-${String(autoCodeCounter++).padStart(3, '0')}`;

    const decidedFeeOverride = parseCleanMoney(rawDecided);
    const paidAmount = parseCleanMoney(rawPaid) ?? 0;

    const compositeKey = `${normName}|${program}|${academicYear}|${semester}`;
    const existingMatch =
      (rawCode && rawCode !== '-' ? existingByCode.get(rawCode.toLowerCase()) : undefined) ||
      existingByComposite.get(compositeKey);

    const warnings: string[] = [];
    if (seenKeysInBatch.has(compositeKey)) {
      warnings.push('በJSON ውስጥ ተደጋጋሚ ስም');
    }
    seenKeysInBatch.add(compositeKey);

    const record: BibleSchoolStudentRecord = {
      id: existingMatch?.id ?? baseId + candidates.length + 1,
      studentCode,
      linkedMemberId: matchedMember?.id,
      memberCode: matchedMember?.memberCode,
      name,
      gender,
      age: rawAge && rawAge !== '-' ? rawAge : undefined,
      phone,
      chapel,
      program,
      yearLevel,
      academicYear,
      semester,
      studyMode,
      decidedFeeOverride,
      paidAmount,
      receiptNumber: rawReceipt && rawReceipt !== '-' ? rawReceipt : undefined,
      paymentDate: paidAmount > 0 ? rawPayDate || todayIso : undefined,
      scholarshipStatus,
      status,
      enrolledDate: todayIso,
      notes: rawNotes && rawNotes !== '-' ? rawNotes : undefined
    };

    candidates.push({
      rowNumber: idx + 1,
      record,
      matchedExistingId: existingMatch?.id,
      matchedMemberName: matchedMember?.name,
      warnings
    });
  });

  return { candidates };
};

export const exportBibleSchoolStudentsJson = (
  students: BibleSchoolStudentRecord[],
  currentYear: string
) => {
  downloadJsonFile(
    {
      school: 'Birbir Kale Heywot Church Bible School',
      exportedAt: new Date().toISOString(),
      academicYear: currentYear,
      totalCount: students.length,
      students
    },
    `የመጽሐፍ_ቅዱስ_ትቤት_ተማሪዎች_${currentYear}.json`
  );
};

export const downloadBibleSchoolStudentSampleJson = (
  currentYear: string,
  defaultChapel: string
) => {
  const sample = {
    academicYear: currentYear,
    students: [
      {
        studentCode: 'BS-DEG-001',
        name: 'አበበ ከበደ ታደሰ',
        gender: 'ወ',
        age: 26,
        phone: '0911223344',
        chapel: defaultChapel || 'ኤልሮኢ ቻፕል',
        program: 'ድግሪ',
        yearLevel: '1ኛ ዓመት',
        academicYear: currentYear,
        semester: '1ኛ ሰሚስተር',
        studyMode: 'ቀን (Regular)',
        decidedFeeOverride: 2000,
        paidAmount: 1000,
        receiptNumber: 'REC-1041',
        scholarshipStatus: 'መደበኛ ከፋይ',
        status: 'ንቁ (በመማር ላይ)',
        notes: ''
      },
      {
        studentCode: 'BS-DIP-001',
        name: 'ሰላማዊት ተስፋዬ ገብሬ',
        gender: 'ሴ',
        age: 23,
        phone: '0922334455',
        chapel: defaultChapel || 'ሻሎም ቻፕል',
        program: 'ድፕሎማ',
        yearLevel: '2ኛ ዓመት',
        academicYear: currentYear,
        semester: '1ኛ ሰሚስተር',
        studyMode: 'ማታ (Evening)',
        decidedFeeOverride: 1500,
        paidAmount: 1500,
        receiptNumber: 'REC-1042',
        scholarshipStatus: 'መደበኛ ከፋይ',
        status: 'ንቁ (በመማር ላይ)',
        notes: 'ሙሉ ክፍያ ተጠናቋል'
      }
    ]
  };
  downloadJsonFile(sample, `የመጽሐፍ_ቅዱስ_ትቤት_ተማሪዎች_ናሙና_${currentYear}.json`);
};

// ==================== 2. TEACHERS RECEIVERS (JSON + EXCEL/CSV) ====================

const normalizeProgramScope = (
  raw: string,
  fallback: 'degree' | 'diploma' | 'both'
): 'degree' | 'diploma' | 'both' => {
  const s = normalizeAmharicSearchText(raw).toLowerCase();
  if (!s) return fallback;
  const hasDeg = s.includes('ድግሪ') || s.includes('ዲግሪ') || s.includes('degree');
  const hasDip = s.includes('ድፕሎማ') || s.includes('ዲፕሎማ') || s.includes('diploma');
  if ((hasDeg && hasDip) || s.includes('ሁለቱም') || s.includes('both') || s === 'all') {
    return 'both';
  }
  if (hasDip) return 'diploma';
  if (hasDeg) return 'degree';
  return fallback;
};

const normalizeTeacherStatus = (raw: string, fallback: string): string => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('እረፍት') || s.includes('leave')) return 'በእረፍት';
  if (s.includes('ተጠናቀቀ') || s.includes('ended') || s.includes('inactive') || s.includes('retired')) {
    return 'የተጠናቀቀ';
  }
  if (s.includes('ንቁ') || s.includes('active')) return 'ንቁ';
  return raw.trim();
};

const buildTeacherCandidate = (params: {
  rowNumber: number;
  name: string;
  genderRaw: string;
  phoneRaw: string;
  emailRaw: string;
  chapelRaw: string;
  qualRaw: string;
  scopeRaw: string;
  coursesRaw: string;
  empTypeRaw: string;
  compRaw: string;
  startDateRaw: string;
  expRaw: string;
  bioRaw: string;
  statusRaw: string;
  defaults: TeacherImportDefaults;
  chapelList: string[];
  memberByName: Map<string, ChurchMember>;
  hrByName: Map<string, ChurchHRRecord>;
  existingByName: Map<string, BibleSchoolTeacherRecord>;
  seenBatch: Set<string>;
  nextId: number;
}): ParsedBibleSchoolTeacherCandidate | null => {
  const {
    rowNumber,
    name,
    genderRaw,
    phoneRaw,
    emailRaw,
    chapelRaw,
    qualRaw,
    scopeRaw,
    coursesRaw,
    empTypeRaw,
    compRaw,
    startDateRaw,
    expRaw,
    bioRaw,
    statusRaw,
    defaults,
    chapelList,
    memberByName,
    hrByName,
    existingByName,
    seenBatch,
    nextId
  } = params;

  const trimmed = name.trim();
  const normName = normalizeAmharicSearchText(trimmed);
  if (!trimmed || !normName || trimmed === '-') return null;

  const matchedMember = memberByName.get(normName);
  const matchedHr = hrByName.get(normName);
  const existingMatch = existingByName.get(normName);

  const warnings: string[] = [];
  if (seenBatch.has(normName)) {
    warnings.push('በዝርዝሩ ውስጥ ተደጋጋሚ ስም');
  }
  seenBatch.add(normName);

  const gender: 'ወ' | 'ሴ' = genderRaw
    ? normalizeGender(genderRaw)
    : matchedMember?.gender === 'ሴ' || matchedHr?.gender === 'ሴ'
      ? 'ሴ'
      : 'ወ';

  const phone =
    (phoneRaw && phoneRaw !== '-' ? phoneRaw : matchedMember?.phone || matchedHr?.phone || '') || undefined;
  const chapel =
    chapelRaw && chapelRaw !== '-'
      ? resolveChapelFromInput(chapelRaw, chapelList, defaults.chapel)
      : matchedMember?.chapel || defaults.chapel || undefined;

  const monthlyComp = parseCleanMoney(compRaw);
  const matchedSourceLabel = matchedHr
    ? 'HR አገልጋይ'
    : matchedMember
      ? matchedMember.chapel || 'የቤ/ክ አባል'
      : undefined;

  const record: BibleSchoolTeacherRecord = {
    id: existingMatch?.id ?? nextId,
    linkedMemberId: matchedMember?.id ?? existingMatch?.linkedMemberId,
    memberCode: matchedMember?.memberCode ?? existingMatch?.memberCode,
    name: trimmed,
    gender,
    phone,
    email: emailRaw && emailRaw !== '-' ? emailRaw : undefined,
    chapel,
    qualification: (qualRaw && qualRaw !== '-' ? qualRaw : matchedHr?.educationLevel || defaults.qualification),
    programScope: normalizeProgramScope(scopeRaw, defaults.programScope),
    coursesTaught: (coursesRaw && coursesRaw !== '-' ? coursesRaw : '-'),
    employmentType: (empTypeRaw && empTypeRaw !== '-' ? empTypeRaw : defaults.employmentType),
    monthlyCompensation: monthlyComp,
    startDate: startDateRaw && startDateRaw !== '-' ? startDateRaw : undefined,
    serviceExperienceYears: expRaw && expRaw !== '-' ? expRaw : undefined,
    bio: bioRaw && bioRaw !== '-' ? bioRaw : undefined,
    status: normalizeTeacherStatus(statusRaw, defaults.status),
    photoDataUrl: existingMatch?.photoDataUrl ?? matchedMember?.photoDataUrl ?? matchedHr?.photoDataUrl,
    photoStorageKey: existingMatch?.photoStorageKey ?? matchedMember?.photoStorageKey
  };

  return {
    rowNumber,
    record,
    matchedExistingId: existingMatch?.id,
    matchedSourceLabel,
    warnings
  };
};

export const parseBibleSchoolTeachersFromJson = (params: {
  rawJsonText: string;
  defaults: TeacherImportDefaults;
  chapelList: string[];
  churchMembers: ChurchMember[];
  hrRecords: ChurchHRRecord[];
  existingTeachers: BibleSchoolTeacherRecord[];
}): { candidates: ParsedBibleSchoolTeacherCandidate[]; error?: string } => {
  const { rawJsonText, defaults, chapelList, churchMembers, hrRecords, existingTeachers } = params;
  const extracted = extractFlexibleItemsFromJson(rawJsonText, [
    'teachers',
    'instructors',
    'bibleSchoolTeachers',
    'መምህራን',
    'data',
    'items',
    'records',
    'list'
  ]);

  if (extracted.error === 'empty') return { candidates: [] };
  if (extracted.error) return { candidates: [], error: extracted.error };

  const memberByName = new Map<string, ChurchMember>();
  churchMembers.forEach((m) => {
    const k = normalizeAmharicSearchText(m.name);
    if (k && !memberByName.has(k)) memberByName.set(k, m);
  });

  const hrByName = new Map<string, ChurchHRRecord>();
  hrRecords.forEach((h) => {
    const k = normalizeAmharicSearchText(h.name);
    if (k && !hrByName.has(k)) hrByName.set(k, h);
  });

  const existingByName = new Map<string, BibleSchoolTeacherRecord>();
  existingTeachers.forEach((t) => {
    const k = normalizeAmharicSearchText(t.name);
    if (k) existingByName.set(k, t);
  });

  const seenBatch = new Set<string>();
  const baseId = generateUniqueId();
  const candidates: ParsedBibleSchoolTeacherCandidate[] = [];

  extracted.items.forEach((rawItem, idx) => {
    let name = '';
    let obj: Record<string, unknown> = {};
    if (typeof rawItem === 'string') {
      name = rawItem.trim();
    } else if (rawItem && typeof rawItem === 'object') {
      obj = rawItem as Record<string, unknown>;
      name = pickObjField(obj, ['name', 'fullName', 'teacherName', 'instructorName', 'ሙሉ ስም', 'የመምህር ስም', 'ስም']);
    }

    const built = buildTeacherCandidate({
      rowNumber: idx + 1,
      name,
      genderRaw: pickObjField(obj, ['gender', 'sex', 'ጾታ']),
      phoneRaw: pickObjField(obj, ['phone', 'tel', 'mobile', 'ስልክ']),
      emailRaw: pickObjField(obj, ['email', 'ኢሜይል']),
      chapelRaw: pickObjField(obj, ['chapel', 'ቻፕል']),
      qualRaw: pickObjField(obj, ['qualification', 'education', 'degree', 'የትምህርት ደረጃ']),
      scopeRaw: pickObjField(obj, ['programScope', 'program', 'የሚያስተምሩበት ፕሮግራም', 'ፕሮግራም']),
      coursesRaw: pickObjArrayOrStringField(obj, [
        'coursesTaught',
        'courses',
        'subjects',
        'የሚያስተምሯቸው ትምህርቶች',
        'ትምህርቶች',
        'ኮርሶች'
      ]),
      empTypeRaw: pickObjField(obj, ['employmentType', 'type', 'የቅጥር ሁኔታ', 'ቅጥር']),
      compRaw: pickObjField(obj, ['monthlyCompensation', 'compensation', 'salary', 'ወርሃዊ አበል/ደመወዝ (ብር)', 'አበል', 'ደመወዝ']),
      startDateRaw: pickObjField(obj, ['startDate', 'የጀመሩበት ቀን']),
      expRaw: pickObjField(obj, ['serviceExperienceYears', 'experience', 'የአገልግሎት ዘመን']),
      bioRaw: pickObjField(obj, ['bio', 'notes', 'የትምህርትና የአገልግሎት ታሪክ']),
      statusRaw: pickObjField(obj, ['status', 'ሁኔታ']),
      defaults,
      chapelList,
      memberByName,
      hrByName,
      existingByName,
      seenBatch,
      nextId: baseId + candidates.length + 1
    });
    if (built) candidates.push(built);
  });

  return { candidates };
};

export const parseBibleSchoolTeachersFromRows = (params: {
  rows: string[][];
  defaults: TeacherImportDefaults;
  chapelList: string[];
  churchMembers: ChurchMember[];
  hrRecords: ChurchHRRecord[];
  existingTeachers: BibleSchoolTeacherRecord[];
}): ParsedBibleSchoolTeacherCandidate[] => {
  const { rows, defaults, chapelList, churchMembers, hrRecords, existingTeachers } = params;
  if (rows.length === 0) return [];

  let headerIdx = -1;
  let bestScore = 0;
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    let score = 0;
    for (const cell of rows[r] || []) {
      const h = normHeader(cell);
      if (
        h.includes('ስም') ||
        h.includes('name') ||
        h.includes('ትምህርት') ||
        h.includes('course') ||
        h.includes('qualification') ||
        h.includes('ስልክ') ||
        h.includes('phone')
      ) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      headerIdx = r;
    }
  }

  const hasHeader = bestScore >= 2 && headerIdx >= 0;
  const col = {
    name: -1,
    gender: -1,
    phone: -1,
    email: -1,
    chapel: -1,
    qual: -1,
    scope: -1,
    courses: -1,
    emp: -1,
    comp: -1,
    exp: -1,
    status: -1,
    bio: -1
  };

  if (hasHeader) {
    (rows[headerIdx] || []).forEach((raw, i) => {
      const h = normHeader(raw);
      if (!h) return;
      if (col.name === -1 && (h.includes('ስም') || h.includes('name') || h.includes('instructor') || h.includes('teacher'))) {
        col.name = i;
      } else if (col.gender === -1 && (h.includes('ጾታ') || h.includes('gender') || h === 'sex')) {
        col.gender = i;
      } else if (col.qual === -1 && (h.includes('የትምህርትደረጃ') || h.includes('qualification') || h.includes('education'))) {
        col.qual = i;
      } else if (col.scope === -1 && (h.includes('ፕሮግራም') || h.includes('program') || h.includes('scope'))) {
        col.scope = i;
      } else if (col.courses === -1 && (h.includes('የሚያስተምር') || h.includes('ትምህርቶች') || h.includes('ኮርስ') || h.includes('course') || h.includes('subject'))) {
        col.courses = i;
      } else if (col.emp === -1 && (h.includes('ቅጥር') || h.includes('employment') || h.includes('type'))) {
        col.emp = i;
      } else if (col.comp === -1 && (h.includes('አበል') || h.includes('ደመወዝ') || h.includes('compensation') || h.includes('salary'))) {
        col.comp = i;
      } else if (col.exp === -1 && (h.includes('ዘመን') || h.includes('experience'))) {
        col.exp = i;
      } else if (col.phone === -1 && (h.includes('ስልክ') || h.includes('phone') || h.includes('tel'))) {
        col.phone = i;
      } else if (col.email === -1 && (h.includes('ኢሜይል') || h.includes('email'))) {
        col.email = i;
      } else if (col.chapel === -1 && (h.includes('ቻፕል') || h.includes('chapel'))) {
        col.chapel = i;
      } else if (col.status === -1 && (h.includes('ሁኔታ') || h.includes('status'))) {
        col.status = i;
      } else if (col.bio === -1 && (h.includes('ታሪክ') || h.includes('bio') || h.includes('note'))) {
        col.bio = i;
      }
    });
  } else {
    const first = rows[0] || [];
    const looksNum = /^\d+$/.test((first[0] || '').trim());
    col.name = looksNum && first.length > 1 ? 1 : 0;
    col.courses = first.length > col.name + 1 ? col.name + 1 : -1;
    col.phone = first.length > col.name + 2 ? col.name + 2 : -1;
  }

  if (col.name < 0) return [];

  const memberByName = new Map<string, ChurchMember>();
  churchMembers.forEach((m) => {
    const k = normalizeAmharicSearchText(m.name);
    if (k && !memberByName.has(k)) memberByName.set(k, m);
  });

  const hrByName = new Map<string, ChurchHRRecord>();
  hrRecords.forEach((h) => {
    const k = normalizeAmharicSearchText(h.name);
    if (k && !hrByName.has(k)) hrByName.set(k, h);
  });

  const existingByName = new Map<string, BibleSchoolTeacherRecord>();
  existingTeachers.forEach((t) => {
    const k = normalizeAmharicSearchText(t.name);
    if (k) existingByName.set(k, t);
  });

  const seenBatch = new Set<string>();
  const baseId = generateUniqueId();
  const candidates: ParsedBibleSchoolTeacherCandidate[] = [];
  const startRow = hasHeader ? headerIdx + 1 : 0;
  const get = (r: string[], i: number) => (i >= 0 && i < r.length ? String(r[i] ?? '').trim() : '');

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r] || [];
    const rawName = get(row, col.name);
    if (!rawName || rawName.includes('ምንም መምህር') || rawName.startsWith('ጠቅላላ')) continue;

    const built = buildTeacherCandidate({
      rowNumber: r + 1,
      name: rawName,
      genderRaw: get(row, col.gender),
      phoneRaw: get(row, col.phone),
      emailRaw: get(row, col.email),
      chapelRaw: get(row, col.chapel),
      qualRaw: get(row, col.qual),
      scopeRaw: get(row, col.scope),
      coursesRaw: get(row, col.courses),
      empTypeRaw: get(row, col.emp),
      compRaw: get(row, col.comp),
      startDateRaw: '',
      expRaw: get(row, col.exp),
      bioRaw: get(row, col.bio),
      statusRaw: get(row, col.status),
      defaults,
      chapelList,
      memberByName,
      hrByName,
      existingByName,
      seenBatch,
      nextId: baseId + candidates.length + 1
    });
    if (built) candidates.push(built);
  }

  return candidates;
};

export const exportBibleSchoolTeachersJson = (
  teachers: BibleSchoolTeacherRecord[],
  currentYear: string
) => {
  const sanitized = teachers.map(({ photoDataUrl: _p, ...rest }) => rest);
  downloadJsonFile(
    {
      school: 'Birbir Kale Heywot Church Bible School',
      exportedAt: new Date().toISOString(),
      academicYear: currentYear,
      totalCount: sanitized.length,
      teachers: sanitized
    },
    `የመጽሐፍ_ቅዱስ_ትቤት_መምህራን_${currentYear}.json`
  );
};

export const downloadBibleSchoolTeacherSampleJson = (
  currentYear: string,
  defaultChapel: string
) => {
  downloadJsonFile(
    {
      teachers: [
        {
          name: 'መጋቢ ዳዊት ተስፋዬ',
          gender: 'ወ',
          qualification: 'ማስተርስ (M.Th / M.Div / M.A.)',
          programScope: 'both',
          coursesTaught: 'ስልታዊ ነገረ መለኮት፣ የስብከት ዘዴ (Homiletics)',
          employmentType: 'ቋሚ መምህር',
          monthlyCompensation: 8500,
          serviceExperienceYears: '10 ዓመት',
          phone: '0911445566',
          email: 'dawit@example.org',
          chapel: defaultChapel || 'ኤልሮኢ ቻፕል',
          status: 'ንቁ'
        },
        {
          name: 'ወ/ሮ ራሄል ሳሙኤል',
          gender: 'ሴ',
          qualification: 'ባችለር ድግሪ (B.Th / B.A.)',
          programScope: 'diploma',
          coursesTaught: 'የአዲስ ኪዳን ጥናት፣ የክርስቲያን ሥነ-ምግባር',
          employmentType: 'ተጋባዥ መምህር',
          monthlyCompensation: 4500,
          serviceExperienceYears: '6 ዓመት',
          phone: '0922556677',
          chapel: defaultChapel || 'ሻሎም ቻፕል',
          status: 'ንቁ'
        }
      ]
    },
    `የመጽሐፍ_ቅዱስ_ትቤት_መምህራን_ናሙና_${currentYear}.json`
  );
};

export const downloadBibleSchoolTeacherSampleExcel = async (
  currentYear: string,
  defaultChapel: string
) => {
  const XLSX = await import('xlsx');
  const rows = [
    {
      'ሙሉ ስም': 'መጋቢ ዳዊት ተስፋዬ',
      'ጾታ': 'ወ',
      'የትምህርት ደረጃ': 'ማስተርስ (M.Th / M.Div / M.A.)',
      'የሚያስተምሩበት ፕሮግራም': 'ድግሪና ድፕሎማ',
      'የሚያስተምሯቸው ትምህርቶች': 'ስልታዊ ነገረ መለኮት፣ የስብከት ዘዴ',
      'የቅጥር ሁኔታ': 'ቋሚ መምህር',
      'ወርሃዊ አበል/ደመወዝ (ብር)': 8500,
      'የአገልግሎት ዘመን': '10 ዓመት',
      'ስልክ': '0911445566',
      'ኢሜይል': 'dawit@example.org',
      'ቻፕል': defaultChapel || 'ኤልሮኢ ቻፕል',
      'ሁኔታ': 'ንቁ'
    },
    {
      'ሙሉ ስም': 'ወ/ሮ ራሄል ሳሙኤል',
      'ጾታ': 'ሴ',
      'የትምህርት ደረጃ': 'ባችለር ድግሪ (B.Th / B.A.)',
      'የሚያስተምሩበት ፕሮግራም': 'ድፕሎማ',
      'የሚያስተምሯቸው ትምህርቶች': 'የአዲስ ኪዳን ጥናት',
      'የቅጥር ሁኔታ': 'ተጋባዥ መምህር',
      'ወርሃዊ አበል/ደመወዝ (ብር)': 4500,
      'የአገልግሎት ዘመን': '6 ዓመት',
      'ስልክ': '0922556677',
      'ኢሜይል': 'rahel@example.org',
      'ቻፕል': defaultChapel || 'ሻሎም ቻፕል',
      'ሁኔታ': 'ንቁ'
    }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'መምህራን_ናሙና');
  XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_መምህራን_ናሙና_${currentYear}.xlsx`);
};

export const downloadBibleSchoolTeacherSampleCsv = (
  currentYear: string,
  defaultChapel: string
) => {
  const headers = [
    'ሙሉ ስም',
    'ጾታ',
    'የትምህርት ደረጃ',
    'የሚያስተምሩበት ፕሮግራም',
    'የሚያስተምሯቸው ትምህርቶች',
    'የቅጥር ሁኔታ',
    'ወርሃዊ አበል/ደመወዝ (ብር)',
    'ስልክ',
    'ቻፕል',
    'ሁኔታ'
  ];
  const rows = [
    [
      'መጋቢ ዳዊት ተስፋዬ',
      'ወ',
      'ማስተርስ (M.Th / M.Div / M.A.)',
      'ድግሪና ድፕሎማ',
      'ስልታዊ ነገረ መለኮት፣ የስብከት ዘዴ',
      'ቋሚ መምህር',
      8500,
      '0911445566',
      defaultChapel || 'ኤልሮኢ ቻፕል',
      'ንቁ'
    ]
  ];
  const lines = [
    headers.map(escapeCsvField).join(','),
    ...rows.map((r) => r.map(escapeCsvField).join(','))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;'
  });
  triggerBlobDownload(blob, `የመጽሐፍ_ቅዱስ_ትቤት_መምህራን_ናሙና_${currentYear}.csv`);
};

// ==================== 3. COURSES / SUBJECT TYPES RECEIVERS (JSON + EXCEL/CSV) ====================

const normalizeCourseStatus = (raw: string, fallback: string): string => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('የታገደ') || s.includes('inactive') || s.includes('archived') || s.includes('suspended')) {
    return 'ለጊዜው የቆመ';
  }
  if (s.includes('ንቁ') || s.includes('active')) return 'ንቁ (በመሰጠት ላይ)';
  return raw.trim();
};

const buildCourseCandidate = (params: {
  rowNumber: number;
  sourceIdRaw?: string;
  codeRaw: string;
  titleRaw: string;
  titleEnRaw: string;
  programRaw: string;
  yearLevelRaw: string;
  academicYearRaw?: string;
  semesterRaw: string;
  scheduleRaw?: string;
  creditsRaw: string;
  instructorRaw: string;
  categoryRaw: string;
  descRaw: string;
  remarksRaw?: string;
  assessmentSummaryRaw?: string;
  enrolledRaw?: string;
  gradedRaw?: string;
  missingRaw?: string;
  statusRaw: string;
  defaults: CourseImportDefaults;
  existingBySourceId: Map<string, BibleSchoolCourseRecord>;
  existingByComposite: Map<string, BibleSchoolCourseRecord>;
  seenBatch: Set<string>;
  nextId: number;
}): ParsedBibleSchoolCourseCandidate | null => {
  const {
    rowNumber,
    sourceIdRaw = '',
    codeRaw,
    titleRaw,
    titleEnRaw,
    programRaw,
    yearLevelRaw,
    academicYearRaw = '',
    semesterRaw,
    scheduleRaw = '',
    creditsRaw,
    instructorRaw,
    categoryRaw,
    descRaw,
    remarksRaw = '',
    assessmentSummaryRaw = '',
    enrolledRaw = '',
    gradedRaw = '',
    missingRaw = '',
    statusRaw,
    defaults,
    existingBySourceId,
    existingByComposite,
    seenBatch,
    nextId
  } = params;

  const title = titleRaw.trim();
  const normTitle = normalizeAmharicSearchText(title);
  if (!title || !normTitle || title === '-') return null;

  const program = normalizeProgramScope(programRaw, defaults.program);
  const semester =
    semesterRaw && semesterRaw !== '-'
      ? normalizeSemester(semesterRaw, defaults.semester)
      : defaults.semester;
  const academicYear =
    academicYearRaw && academicYearRaw !== '-' ? academicYearRaw.trim() : undefined;
  const sourceId = sourceIdRaw.trim() || undefined;
  const codeTrimmed = codeRaw.trim();
  const courseCode = codeTrimmed && codeTrimmed !== '-' ? codeTrimmed : undefined;

  const compositeKeyFull = `${normTitle}|${program}|${academicYear || ''}|${semester || ''}`;
  const compositeKeyNoYear = `${normTitle}|${program}|${semester || ''}`;
  const existingMatch =
    (sourceId ? existingBySourceId.get(sourceId) : undefined) ||
    existingByComposite.get(compositeKeyFull) ||
    (!academicYear ? existingByComposite.get(compositeKeyNoYear) : undefined);

  const batchKey = sourceId
    ? `src:${sourceId}`
    : `${normTitle}|${program}|${academicYear || ''}|${semester || ''}`;
  const warnings: string[] = [];
  if (seenBatch.has(batchKey)) {
    warnings.push('በዝርዝሩ ውስጥ ተደጋጋሚ ትምህርት');
  }
  seenBatch.add(batchKey);

  const creditsNum = parseCleanMoney(creditsRaw);
  const creditHours = creditsNum !== undefined && creditsNum > 0 ? creditsNum : defaults.creditHours;

  const enrolledNum = enrolledRaw !== '' ? Number(enrolledRaw) : NaN;
  const gradedNum = gradedRaw !== '' ? Number(gradedRaw) : NaN;
  const missingNum = missingRaw !== '' ? Number(missingRaw) : NaN;
  const schedule = scheduleRaw && scheduleRaw !== '-' ? scheduleRaw.trim() : undefined;
  const assessmentSummary = assessmentSummaryRaw.trim() || undefined;
  const remarks = remarksRaw && remarksRaw !== '-' ? remarksRaw.trim() : undefined;
  const cleanedInstructor = normalizeCourseInstructorName(instructorRaw);
  const resolvedCategory =
    categoryRaw && categoryRaw !== '-'
      ? categoryRaw.trim()
      : inferBibleSchoolCourseCategory(title) || defaults.category;
  const builtDescription =
    descRaw && descRaw !== '-'
      ? descRaw.trim()
      : schedule || assessmentSummary
        ? `${schedule ? `መርሐግብር፦ ${schedule}` : ''}${schedule && assessmentSummary ? ' | ' : ''}${assessmentSummary ? `ምዘና፦ ${assessmentSummary}` : ''}`
        : undefined;

  const record: BibleSchoolCourseRecord = {
    id: existingMatch?.id ?? nextId,
    sourceId,
    courseCode,
    title,
    titleEn: titleEnRaw && titleEnRaw !== '-' ? titleEnRaw : undefined,
    program,
    yearLevel:
      yearLevelRaw && yearLevelRaw !== '-'
        ? normalizeYearLevel(yearLevelRaw, defaults.yearLevel)
        : defaults.yearLevel,
    academicYear,
    semester,
    schedule,
    creditHours,
    instructorName: cleanedInstructor,
    category: resolvedCategory,
    description: builtDescription,
    remarks,
    assessmentSummary,
    enrolledStudentCount: Number.isFinite(enrolledNum) ? enrolledNum : undefined,
    gradedStudentCount: Number.isFinite(gradedNum) ? gradedNum : undefined,
    missingGradeCount: Number.isFinite(missingNum) ? missingNum : undefined,
    status: normalizeCourseStatus(statusRaw, defaults.status),
    updatedAt: new Date().toISOString()
  };

  return {
    rowNumber,
    record,
    matchedExistingId: existingMatch?.id,
    warnings
  };
};

export const parseBibleSchoolCoursesFromJson = (params: {
  rawJsonText: string;
  defaults: CourseImportDefaults;
  existingCourses: BibleSchoolCourseRecord[];
}): { candidates: ParsedBibleSchoolCourseCandidate[]; error?: string } => {
  const { rawJsonText, defaults, existingCourses } = params;
  const cleaned = stripJsonCommentsAndBom(rawJsonText);
  if (!cleaned) return { candidates: [] };

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(cleaned);
  } catch {
    return { candidates: [], error: 'invalid_json' };
  }

  let itemsWithForcedProgram: { item: unknown; forcedProgram?: string }[] = [];

  if (
    parsedRaw &&
    typeof parsedRaw === 'object' &&
    !Array.isArray(parsedRaw)
  ) {
    const obj = parsedRaw as Record<string, unknown>;
    const groupKeys: { keys: string[]; program: 'degree' | 'diploma' | 'both' }[] = [
      { keys: ['degree', 'degreeCourses', 'ድግሪ', 'የድግሪ'], program: 'degree' },
      { keys: ['diploma', 'diplomaCourses', 'ድፕሎማ', 'የድፕሎማ'], program: 'diploma' },
      { keys: ['both', 'shared', 'common', 'ሁለቱም'], program: 'both' }
    ];
    let matchedGrouped = false;
    groupKeys.forEach((grp) => {
      for (const k of grp.keys) {
        if (Array.isArray(obj[k])) {
          matchedGrouped = true;
          (obj[k] as unknown[]).forEach((it) => {
            itemsWithForcedProgram.push({ item: it, forcedProgram: grp.program });
          });
        }
      }
    });
    if (!matchedGrouped) {
      const extracted = extractFlexibleItemsFromJson(rawJsonText, [
        'courses',
        'subjects',
        'bibleSchoolCourses',
        'የትምህርት_ዓይነቶች',
        'የትምህርት ዓይነቶች',
        'ትምህርቶች',
        'data',
        'items',
        'records',
        'list'
      ]);
      if (extracted.error) return { candidates: [], error: extracted.error };
      itemsWithForcedProgram = extracted.items.map((item) => ({ item }));
    }
  } else {
    const extracted = extractFlexibleItemsFromJson(rawJsonText, [
      'courses',
      'subjects',
      'bibleSchoolCourses',
      'የትምህርት_ዓይነቶች',
      'የትምህርት ዓይነቶች',
      'ትምህርቶች',
      'data',
      'items',
      'records',
      'list'
    ]);
    if (extracted.error) return { candidates: [], error: extracted.error };
    itemsWithForcedProgram = extracted.items.map((item) => ({ item }));
  }

  const existingBySourceId = new Map<string, BibleSchoolCourseRecord>();
  const existingByComposite = new Map<string, BibleSchoolCourseRecord>();
  existingCourses.forEach((c) => {
    if (c.sourceId) {
      existingBySourceId.set(c.sourceId.trim(), c);
    }
    const nt = normalizeAmharicSearchText(c.title);
    if (nt) {
      existingByComposite.set(
        `${nt}|${c.program}|${String(c.academicYear || '').trim()}|${c.semester || ''}`,
        c
      );
      const noYearKey = `${nt}|${c.program}|${c.semester || ''}`;
      if (!existingByComposite.has(noYearKey)) existingByComposite.set(noYearKey, c);
    }
  });

  const rootAcadYear =
    parsedRaw && typeof parsedRaw === 'object' && !Array.isArray(parsedRaw)
      ? String((parsedRaw as Record<string, unknown>).academicYear || '').trim()
      : '';

  const seenBatch = new Set<string>();
  const baseId = generateUniqueId();
  const candidates: ParsedBibleSchoolCourseCandidate[] = [];

  itemsWithForcedProgram.forEach(({ item: rawItem, forcedProgram }, idx) => {
    let title = '';
    let obj: Record<string, unknown> = {};
    if (typeof rawItem === 'string') {
      title = rawItem.trim();
    } else if (rawItem && typeof rawItem === 'object') {
      obj = rawItem as Record<string, unknown>;
      title = pickObjField(obj, [
        'title',
        'courseTitle',
        'courseName',
        'subjectName',
        'subject',
        'name',
        'የትምህርት ዓይነት',
        'የኮርሱ ስም',
        'ርዕስ',
        'ስም'
      ]);
    }

    const assessmentConfigObj =
      obj.assessmentConfig && typeof obj.assessmentConfig === 'object'
        ? (obj.assessmentConfig as Record<string, unknown>)
        : undefined;
    const assessmentSummaryRaw =
      pickObjField(obj, ['assessmentSummary']) ||
      buildBibleSchoolAssessmentSummary(obj.assessmentItems || assessmentConfigObj?.items) ||
      '';

    const built = buildCourseCandidate({
      rowNumber: idx + 1,
      sourceIdRaw: pickObjField(obj, ['sourceId', 'id']),
      codeRaw: pickObjField(obj, ['courseCode', 'code', 'የኮርስ ኮድ', 'ኮድ', 'መለያ']),
      titleRaw: title,
      titleEnRaw: pickObjField(obj, ['titleEn', 'englishTitle', 'nameEn']),
      programRaw: pickObjField(obj, ['program', 'track', 'ፕሮግራም']) || forcedProgram || '',
      yearLevelRaw: pickObjField(obj, ['yearLevel', 'level', 'ደረጃ']),
      academicYearRaw:
        pickObjField(obj, ['academicYear', 'acadYear', 'year', 'ዓ/ም', 'ዓመት']) || rootAcadYear,
      semesterRaw: pickObjField(obj, ['semester', 'sem', 'ሰሚስተር']),
      scheduleRaw: pickObjField(obj, ['schedule', 'መርሐግብር', 'መርሃግብር', 'ጊዜ']),
      creditsRaw: pickObjField(obj, ['creditHours', 'credits', 'credit', 'ክሬዲት']),
      instructorRaw: pickObjField(obj, ['instructorName', 'teacherName', 'instructor', 'teacher', 'መምህር']),
      categoryRaw: pickObjField(obj, ['category', 'field', 'department', 'ምድብ']),
      descRaw: pickObjField(obj, ['description', 'notes', 'summary', 'መግለጫ', 'ማስታወሻ']),
      remarksRaw: pickObjField(obj, ['remarks', 'remark']),
      assessmentSummaryRaw,
      enrolledRaw: pickObjField(obj, ['enrolledStudentCount', 'enrolled']),
      gradedRaw: pickObjField(obj, ['gradedStudentCount', 'graded']),
      missingRaw: pickObjField(obj, ['missingGradeCount', 'missing']),
      statusRaw: pickObjField(obj, ['status', 'ሁኔታ']),
      defaults,
      existingBySourceId,
      existingByComposite,
      seenBatch,
      nextId: baseId + candidates.length + 1
    });
    if (built) candidates.push(built);
  });

  return { candidates };
};

export const parseBibleSchoolCoursesFromRows = (params: {
  rows: string[][];
  defaults: CourseImportDefaults;
  existingCourses: BibleSchoolCourseRecord[];
}): ParsedBibleSchoolCourseCandidate[] => {
  const { rows, defaults, existingCourses } = params;
  if (rows.length === 0) return [];

  let headerIdx = -1;
  let bestScore = 0;
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    let score = 0;
    for (const cell of rows[r] || []) {
      const h = normHeader(cell);
      if (
        h.includes('ትምህርት') ||
        h.includes('ኮርስ') ||
        h.includes('title') ||
        h.includes('course') ||
        h.includes('subject') ||
        h.includes('credit') ||
        h.includes('ክሬዲት') ||
        h.includes('code') ||
        h.includes('ኮድ')
      ) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      headerIdx = r;
    }
  }

  const hasHeader = bestScore >= 2 && headerIdx >= 0;
  const col = {
    code: -1,
    title: -1,
    titleEn: -1,
    program: -1,
    yearLevel: -1,
    semester: -1,
    credits: -1,
    instructor: -1,
    category: -1,
    desc: -1,
    status: -1
  };

  if (hasHeader) {
    (rows[headerIdx] || []).forEach((raw, i) => {
      const h = normHeader(raw);
      if (!h) return;
      if (col.code === -1 && (h.includes('ኮድ') || h.includes('code') || h.includes('መለያ'))) {
        col.code = i;
      } else if (col.titleEn === -1 && (h.includes('english') || h === 'titleen')) {
        col.titleEn = i;
      } else if (
        col.title === -1 &&
        (h.includes('የትምህርትዓይነት') ||
          h.includes('የኮርሱስም') ||
          h.includes('ርዕስ') ||
          h.includes('title') ||
          h.includes('course') ||
          h.includes('subject') ||
          h.includes('name') ||
          h.includes('ስም'))
      ) {
        col.title = i;
      } else if (col.program === -1 && (h.includes('ፕሮግራም') || h.includes('program'))) {
        col.program = i;
      } else if (col.yearLevel === -1 && (h.includes('ደረጃ') || h.includes('level'))) {
        col.yearLevel = i;
      } else if (col.semester === -1 && (h.includes('ሰሚስተር') || h.includes('semester'))) {
        col.semester = i;
      } else if (col.credits === -1 && (h.includes('ክሬዲት') || h.includes('credit'))) {
        col.credits = i;
      } else if (col.instructor === -1 && (h.includes('መምህር') || h.includes('instructor') || h.includes('teacher'))) {
        col.instructor = i;
      } else if (col.category === -1 && (h.includes('ምድብ') || h.includes('category'))) {
        col.category = i;
      } else if (col.desc === -1 && (h.includes('መግለጫ') || h.includes('ማስታወሻ') || h.includes('desc') || h.includes('note'))) {
        col.desc = i;
      } else if (col.status === -1 && (h.includes('ሁኔታ') || h.includes('status'))) {
        col.status = i;
      }
    });
  } else {
    const first = rows[0] || [];
    const looksNum = /^\d+$/.test((first[0] || '').trim());
    col.title = looksNum && first.length > 1 ? 1 : 0;
    col.program = first.length > col.title + 1 ? col.title + 1 : -1;
    col.credits = first.length > col.title + 2 ? col.title + 2 : -1;
  }

  if (col.title < 0) return [];

  const existingBySourceId = new Map<string, BibleSchoolCourseRecord>();
  const existingByComposite = new Map<string, BibleSchoolCourseRecord>();
  existingCourses.forEach((c) => {
    if (c.sourceId) {
      existingBySourceId.set(c.sourceId.trim(), c);
    }
    const nt = normalizeAmharicSearchText(c.title);
    if (nt) {
      existingByComposite.set(
        `${nt}|${c.program}|${String(c.academicYear || '').trim()}|${c.semester || ''}`,
        c
      );
      const noYearKey = `${nt}|${c.program}|${c.semester || ''}`;
      if (!existingByComposite.has(noYearKey)) existingByComposite.set(noYearKey, c);
    }
  });

  const seenBatch = new Set<string>();
  const baseId = generateUniqueId();
  const candidates: ParsedBibleSchoolCourseCandidate[] = [];
  const startRow = hasHeader ? headerIdx + 1 : 0;
  const get = (r: string[], i: number) => (i >= 0 && i < r.length ? String(r[i] ?? '').trim() : '');

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r] || [];
    const rawTitle = get(row, col.title);
    if (!rawTitle || rawTitle.includes('ምንም የትምህርት') || rawTitle.startsWith('ጠቅላላ')) continue;

    const built = buildCourseCandidate({
      rowNumber: r + 1,
      codeRaw: get(row, col.code),
      titleRaw: rawTitle,
      titleEnRaw: get(row, col.titleEn),
      programRaw: get(row, col.program),
      yearLevelRaw: get(row, col.yearLevel),
      semesterRaw: get(row, col.semester),
      creditsRaw: get(row, col.credits),
      instructorRaw: get(row, col.instructor),
      categoryRaw: get(row, col.category),
      descRaw: get(row, col.desc),
      statusRaw: get(row, col.status),
      defaults,
      existingBySourceId,
      existingByComposite,
      seenBatch,
      nextId: baseId + candidates.length + 1
    });
    if (built) candidates.push(built);
  }

  return candidates;
};

export const exportBibleSchoolCoursesJson = (
  courses: BibleSchoolCourseRecord[],
  currentYear: string
) => {
  downloadJsonFile(
    {
      school: 'Birbir Kale Heywot Church Bible School',
      exportedAt: new Date().toISOString(),
      academicYear: currentYear,
      totalCount: courses.length,
      courses
    },
    `የመጽሐፍ_ቅዱስ_ትቤት_የትምህርት_ዓይነቶች_${currentYear}.json`
  );
};

export const downloadBibleSchoolCourseSampleJson = (currentYear: string) => {
  downloadJsonFile(
    {
      courses: [
        {
          courseCode: 'THEO-101',
          title: 'መግቢያ ለስልታዊ ነገረ መለኮት',
          titleEn: 'Introduction to Systematic Theology',
          program: 'degree',
          yearLevel: '1ኛ ዓመት',
          semester: 'sem1',
          creditHours: 3,
          category: 'ነገረ መለኮት (Theology)',
          instructorName: 'መጋቢ ዳዊት ተስፋዬ',
          status: 'ንቁ (በመሰጠት ላይ)',
          description: 'መሰረታዊ የመጽሐፍ ቅዱስ አስተምህሮና የእምነት መሠረቶች'
        },
        {
          courseCode: 'BIB-102',
          title: 'የብሉይ ኪዳን ጥናት (ክፍል 1)',
          titleEn: 'Old Testament Survey I',
          program: 'both',
          yearLevel: '1ኛ ዓመት',
          semester: 'sem1',
          creditHours: 3,
          category: 'የመጽሐፍ ቅዱስ ጥናት',
          instructorName: 'ወ/ሮ ራሄል ሳሙኤል',
          status: 'ንቁ (በመሰጠት ላይ)',
          description: 'ከዘፍጥረት እስከ አስቴር ያሉ መጻሕፍት አጠቃላይ ዳሰሳ'
        },
        {
          courseCode: 'MIN-201',
          title: 'የስብከት ዘዴ (Homiletics)',
          titleEn: 'Biblical Preaching & Homiletics',
          program: 'diploma',
          yearLevel: '2ኛ ዓመት',
          semester: 'sem2',
          creditHours: 2,
          category: 'ተግባራዊ አገልግሎት',
          instructorName: 'መጋቢ ዳዊት ተስፋዬ',
          status: 'ንቁ (በመሰጠት ላይ)'
        }
      ]
    },
    `የመጽሐፍ_ቅዱስ_ትቤት_የትምህርት_ዓይነቶች_ናሙና_${currentYear}.json`
  );
};

export const downloadBibleSchoolCourseSampleExcel = async (currentYear: string) => {
  const XLSX = await import('xlsx');
  const rows = [
    {
      'የኮርስ ኮድ': 'THEO-101',
      'የትምህርት ዓይነት': 'መግቢያ ለስልታዊ ነገረ መለኮት',
      'English Title': 'Introduction to Systematic Theology',
      'ፕሮግራም': 'ድግሪ',
      'ደረጃ': '1ኛ ዓመት',
      'ሰሚስተር': '1ኛ ሰሚስተር',
      'ክሬዲት': 3,
      'ምድብ': 'ነገረ መለኮት (Theology)',
      'መምህር': 'መጋቢ ዳዊት ተስፋዬ',
      'ሁኔታ': 'ንቁ (በመሰጠት ላይ)',
      'መግለጫ': 'መሰረታዊ የመጽሐፍ ቅዱስ አስተምህሮ'
    },
    {
      'የኮርስ ኮድ': 'BIB-102',
      'የትምህርት ዓይነት': 'የብሉይ ኪዳን ጥናት (ክፍል 1)',
      'English Title': 'Old Testament Survey I',
      'ፕሮግራም': 'ድግሪና ድፕሎማ',
      'ደረጃ': '1ኛ ዓመት',
      'ሰሚስተር': '1ኛ ሰሚስተር',
      'ክሬዲት': 3,
      'ምድብ': 'የመጽሐፍ ቅዱስ ጥናት',
      'መምህር': 'ወ/ሮ ራሄል ሳሙኤል',
      'ሁኔታ': 'ንቁ (በመሰጠት ላይ)',
      'መግለጫ': 'ከዘፍጥረት እስከ አስቴር'
    }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'የትምህርት_ዓይነቶች_ናሙና');
  XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_የትምህርት_ዓይነቶች_ናሙና_${currentYear}.xlsx`);
};

export const downloadBibleSchoolCourseSampleCsv = (currentYear: string) => {
  const headers = [
    'የኮርስ ኮድ',
    'የትምህርት ዓይነት',
    'ፕሮግራም',
    'ደረጃ',
    'ሰሚስተር',
    'ክሬዲት',
    'ምድብ',
    'መምህር',
    'ሁኔታ'
  ];
  const rows = [
    [
      'THEO-101',
      'መግቢያ ለስልታዊ ነገረ መለኮት',
      'ድግሪ',
      '1ኛ ዓመት',
      '1ኛ ሰሚስተር',
      3,
      'ነገረ መለኮት (Theology)',
      'መጋቢ ዳዊት ተስፋዬ',
      'ንቁ (በመሰጠት ላይ)'
    ]
  ];
  const lines = [
    headers.map(escapeCsvField).join(','),
    ...rows.map((r) => r.map(escapeCsvField).join(','))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;'
  });
  triggerBlobDownload(blob, `የመጽሐፍ_ቅዱስ_ትቤት_የትምህርት_ዓይነቶች_ናሙና_${currentYear}.csv`);
};

export const getBibleSchoolCourseSampleJsonText = (): string =>
  JSON.stringify(
    {
      courses: [
        {
          courseCode: 'THEO-101',
          title: 'መግቢያ ለስልታዊ ነገረ መለኮት',
          titleEn: 'Introduction to Systematic Theology',
          program: 'degree',
          yearLevel: '1ኛ ዓመት',
          semester: 'sem1',
          creditHours: 3,
          category: 'ነገረ መለኮት (Theology)',
          instructorName: 'መጋቢ ዳዊት ተስፋዬ',
          status: 'ንቁ (በመሰጠት ላይ)'
        },
        {
          courseCode: 'BIB-102',
          title: 'የብሉይ ኪዳን ጥናት (ክፍል 1)',
          titleEn: 'Old Testament Survey I',
          program: 'both',
          yearLevel: '1ኛ ዓመት',
          semester: 'sem1',
          creditHours: 3,
          category: 'የመጽሐፍ ቅዱስ ጥናት (Biblical Studies)',
          instructorName: 'ወ/ሮ ራሄል ሳሙኤል',
          status: 'ንቁ (በመሰጠት ላይ)'
        },
        {
          courseCode: 'MIN-201',
          title: 'የስብከት ዘዴ (Homiletics)',
          titleEn: 'Biblical Preaching & Homiletics',
          program: 'diploma',
          yearLevel: '2ኛ ዓመት',
          semester: 'sem2',
          creditHours: 2,
          category: 'ተግባራዊ አገልግሎት (Practical Ministry)',
          status: 'ንቁ (በመሰጠት ላይ)'
        }
      ]
    },
    null,
    2
  );

// ==================== 4. TEACHER COURSE PAYMENTS JSON EXPORT ====================

export const exportBibleSchoolTeacherPaymentsJson = (
  payments: BibleSchoolTeacherCoursePaymentRecord[],
  rateConfig: BibleSchoolTeacherCourseRateConfig | undefined,
  currentYear: string
) => {
  downloadJsonFile(
    {
      school: 'Birbir Kale Heywot Church Bible School',
      exportedAt: new Date().toISOString(),
      academicYear: currentYear,
      rateSchedule: rateConfig || null,
      totalCount: payments.length,
      totalPaid: payments.reduce((sum, p) => sum + (Number(p.paidAmount) || 0), 0),
      payments
    },
    `የመጽሐፍ_ቅዱስ_ትቤት_የመምህራን_ኮርስ_ክፍያ_${currentYear}.json`
  );
};

