import {
  BibleSchoolCourseRecord,
  BibleSchoolProgram,
  BibleSchoolSemesterKey,
  BibleSchoolStudentGradeRecord,
  BibleSchoolStudentRecord
} from '../types';
import { normalizeAmharicSearchText } from './amharicSearchAndChapel';
import {
  normHeader,
  normalizeGender,
  normalizeProgram,
  normalizeSemester,
  normalizeStudyMode,
  normalizeYearLevel,
  readStudentSpreadsheetFile,
  triggerBlobDownload,
  type StudentSpreadsheetSheet
} from './bibleSchoolStudentImport';
import { generateUniqueId } from './idGenerator';

export interface GradeImportDefaults {
  program: BibleSchoolProgram;
  yearLevel: string;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  courseCode?: string;
  courseTitle?: string;
  creditHours?: number;
  instructorName?: string;
  studyMode?: string;
  batchLabel?: string;
}

export interface ParsedBibleSchoolGradeCandidate {
  rowNumber: number;
  record: BibleSchoolStudentGradeRecord;
  categoryKey: string;
  matchedExistingId?: number;
  matchedStudentName?: string;
  matchedCourseTitle?: string;
  warnings: string[];
}

export interface ParsedGradeGroupSummary {
  categoryKey: string;
  program: BibleSchoolProgram;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  yearLevel: string;
  courseCode?: string;
  courseTitle: string;
  creditHours?: number;
  instructorName?: string;
  count: number;
  averageScore: number;
}

export interface ParseBibleSchoolGradesResult {
  candidates: ParsedBibleSchoolGradeCandidate[];
  groups: ParsedGradeGroupSummary[];
  detectedFormat: 'flat_array' | 'wrapped_array' | 'course_grouped' | 'multi_course_grouped';
  warnings: string[];
  error?: string;
}

export const getProgramLabelAm = (program: BibleSchoolProgram): string =>
  program === 'diploma' ? 'ድፕሎማ (Diploma)' : 'ድግሪ (Degree)';

export const getSemesterLabelAm = (semester: BibleSchoolSemesterKey): string =>
  semester === 'sem1'
    ? '1ኛ ሰሚስተር'
    : semester === 'sem2'
      ? '2ኛ ሰሚስተር'
      : 'ክረምት / ልዩ';

export const computeLetterGradeFromScore = (score: number): string => {
  if (!Number.isFinite(score)) return 'I';
  if (score >= 90) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 75) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 65) return 'B-';
  if (score >= 60) return 'C+';
  if (score >= 50) return 'C';
  if (score >= 45) return 'C-';
  if (score >= 40) return 'D';
  return 'F';
};

export const letterGradeToPoint = (letter: string): number => {
  const norm = String(letter || '').trim().toUpperCase();
  switch (norm) {
    case 'A+':
    case 'A':
      return 4.0;
    case 'A-':
      return 3.75;
    case 'B+':
      return 3.5;
    case 'B':
      return 3.0;
    case 'B-':
      return 2.75;
    case 'C+':
      return 2.5;
    case 'C':
      return 2.0;
    case 'C-':
      return 1.75;
    case 'D':
      return 1.0;
    case 'F':
      return 0.0;
    default:
      return 0.0;
  }
};

export const inferGradeStatus = (
  letterGrade: string,
  totalScore: number,
  explicitStatus?: string
): BibleSchoolStudentGradeRecord['status'] => {
  const raw = String(explicitStatus || '').trim();
  const low = raw.toLowerCase();
  if (raw) {
    if (low.includes('pass') || raw.includes('አልፍ') || raw.includes('አልፏል') || raw.includes('ተሳክ')) {
      return 'አልፏል';
    }
    if (low.includes('fail') || raw.includes('ወድቅ') || raw.includes('ወድቋል')) {
      return 'ወድቋል';
    }
    if (low.includes('incomplete') || low === 'i' || low === 'ng' || raw.includes('ያልተሟላ') || raw.includes('አልተሟላ')) {
      return 'ያልተሟላ';
    }
    if (low.includes('progress') || low.includes('pending') || raw.includes('በሂደት')) {
      return 'በሂደት ላይ';
    }
  }
  const g = String(letterGrade || '').trim().toUpperCase();
  if (g === 'I' || g === 'NG' || g === 'W' || g === 'INC') return 'ያልተሟላ';
  if (g === 'F' || totalScore < 40) return 'ወድቋል';
  return 'አልፏል';
};

export const buildGradeCategoryKey = (
  grade: Pick<
    BibleSchoolStudentGradeRecord,
    'program' | 'academicYear' | 'semester' | 'yearLevel' | 'courseCode' | 'courseTitle'
  >
): string => {
  const codeOrTitle = normalizeAmharicSearchText(
    grade.courseCode || grade.courseTitle || 'course'
  ).toLowerCase();
  const yr = String(grade.academicYear || '').trim();
  const lvl = normalizeAmharicSearchText(grade.yearLevel || '').toLowerCase();
  return `${grade.program}__${yr}__${grade.semester}__${lvl}__${codeOrTitle}`;
};

export const computeWeightedGpa = (
  grades: BibleSchoolStudentGradeRecord[]
): { gpa: number; totalCredits: number; averageScore: number; earnedCredits: number } => {
  let weightedSum = 0;
  let totalCredits = 0;
  let earnedCredits = 0;
  let scoreSum = 0;
  let scoreCount = 0;

  for (const g of grades) {
    const isIncomplete = g.status === 'ያልተሟላ' || g.status === 'በሂደት ላይ';
    if (!isIncomplete && Number.isFinite(g.totalScore)) {
      scoreSum += g.totalScore;
      scoreCount += 1;
    }
    if (isIncomplete) continue;
    const ch = Number(g.creditHours) > 0 ? Number(g.creditHours) : 3;
    const gp = Number.isFinite(g.gradePoint)
      ? Number(g.gradePoint)
      : letterGradeToPoint(g.letterGrade);
    weightedSum += gp * ch;
    totalCredits += ch;
    if (g.status === 'አልፏል' || (g.letterGrade !== 'F' && g.totalScore >= 40)) {
      earnedCredits += ch;
    }
  }

  return {
    gpa: totalCredits > 0 ? Math.round((weightedSum / totalCredits) * 100) / 100 : 0,
    totalCredits,
    earnedCredits,
    averageScore: scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : 0
  };
};

const parseOptionalNumber = (raw: unknown): number | undefined => {
  if (raw === null || raw === undefined || raw === '') return undefined;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : undefined;
  const cleaned = String(raw).replace(/[,%\s]/g, '').trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
};

const pickValue = (obj: Record<string, unknown>, keys: string[]): unknown => {
  // Exact match first
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return obj[k];
    }
  }
  // Normalized header match fallback
  const objKeys = Object.keys(obj);
  const normalizedTargetKeys = new Set(keys.map((k) => normHeader(k)));
  for (const ok of objKeys) {
    const val = obj[ok];
    if (val === undefined || val === null || String(val).trim() === '') continue;
    if (normalizedTargetKeys.has(normHeader(ok))) return val;
  }
  return undefined;
};

const asRecord = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

const getStringField = (obj: Record<string, unknown>, keys: string[]): string => {
  const val = pickValue(obj, keys);
  return val === undefined || val === null ? '' : String(val).trim();
};

const stripJsonCommentsAndBom = (raw: string): string =>
  raw.replace(/^\uFEFF/, '').trim();

const makeGradeIdentityKey = (
  program: BibleSchoolProgram,
  academicYear: string,
  semester: BibleSchoolSemesterKey,
  courseKey: string,
  studentKey: string
): string => `${program}|${academicYear}|${semester}|${courseKey}|${studentKey}`;

const normalizeMatchText = (raw: string | undefined): string =>
  normalizeAmharicSearchText(String(raw || '')).toLowerCase().replace(/\s+/g, ' ').trim();

const resolveRowMeta = (
  row: Record<string, unknown>,
  parentMeta: Record<string, unknown> | null,
  defaults: GradeImportDefaults
) => {
  const readStr = (keys: string[]) =>
    getStringField(row, keys) || (parentMeta ? getStringField(parentMeta, keys) : '');
  const readNum = (keys: string[]) =>
    parseOptionalNumber(pickValue(row, keys)) ??
    (parentMeta ? parseOptionalNumber(pickValue(parentMeta, keys)) : undefined);

  const rawProgram = readStr(['program', 'ፕሮግራም', 'programType', 'department', 'ምድብ', 'ዘርፍ']);
  const rawYearLevel = readStr(['yearLevel', 'year_level', 'level', 'classYear', 'ደረጃ', 'ዓመት ደረጃ', 'የትምህርት ደረጃ', 'ክፍል']);
  const rawAcademicYear = readStr(['academicYear', 'academic_year', 'year', 'ዓመት', 'ዓ/ም', 'የትምህርት ዓመት']);
  const rawSemester = readStr(['semester', 'term', 'ሰሚስተር', 'ሴሚስተር', 'ክፍለ ጊዜ']);
  const rawStudyMode = readStr(['studyMode', 'study_mode', 'schedule', 'mode', 'መርሐግብር', 'የትምህርት ሁኔታ']);
  const rawCourseCode = readStr(['courseCode', 'course_code', 'code', 'subjectCode', 'የኮርስ ኮድ', 'ኮርስ ኮድ']);
  const rawCourseTitle = readStr(['courseTitle', 'course_title', 'courseName', 'course', 'subject', 'title', 'ኮርስ', 'የትምህርት ስም', 'የኮርስ ስም', 'ትምህርት']);
  const rawCreditHours = readNum(['creditHours', 'credit_hours', 'credits', 'credit', 'cr', 'ክሬዲት', 'ክሬዲት ሰዓት']);
  const rawInstructor = readStr(['instructorName', 'instructor', 'teacherName', 'teacher', 'lecturer', 'መምህር', 'የመምህር ስም', 'አስተማሪ']);
  const rawBatch = readStr(['batch', 'batchLabel', 'importedBatchLabel', 'groupName', 'ቡድን', 'ምድብ ስም']);

  const program = normalizeProgram(rawProgram, rawCourseTitle, defaults.program);
  const yearLevel = normalizeYearLevel(rawYearLevel, defaults.yearLevel || '1ኛ ዓመት');
  const academicYear = rawAcademicYear || defaults.academicYear;
  const semester = normalizeSemester(rawSemester, defaults.semester);
  const studyMode = normalizeStudyMode(rawStudyMode, defaults.studyMode || '');
  const courseCode = rawCourseCode || defaults.courseCode || '';
  const courseTitle = rawCourseTitle || defaults.courseTitle || '';
  const creditHours = rawCreditHours ?? defaults.creditHours;
  const instructorName = rawInstructor || defaults.instructorName || '';
  const importedBatchLabel = rawBatch || defaults.batchLabel || '';

  return {
    program,
    yearLevel,
    academicYear,
    semester,
    studyMode,
    courseCode,
    courseTitle,
    creditHours,
    instructorName,
    importedBatchLabel
  };
};

export const parseBibleSchoolGradesFromJson = (params: {
  rawJsonText: string;
  defaults: GradeImportDefaults;
  existingGrades: BibleSchoolStudentGradeRecord[];
  students: BibleSchoolStudentRecord[];
  courses: BibleSchoolCourseRecord[];
  sourceFileName?: string;
}): ParseBibleSchoolGradesResult => {
  const { rawJsonText, defaults, existingGrades, students, courses, sourceFileName } = params;
  const cleaned = stripJsonCommentsAndBom(rawJsonText);

  if (!cleaned) {
    return {
      candidates: [],
      groups: [],
      detectedFormat: 'flat_array',
      warnings: [],
      error: 'የJSON ጽሑፍ ባዶ ነው። እባክዎ ፋይል ይምረጡ ወይም JSON ይለጥፉ።'
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      candidates: [],
      groups: [],
      detectedFormat: 'flat_array',
      warnings: [],
      error: `ትክክለኛ JSON አይደለም፡ ${err instanceof Error ? err.message : 'Syntax error'}`
    };
  }

  const globalWarnings: string[] = [];
  let detectedFormat: ParseBibleSchoolGradesResult['detectedFormat'] = 'flat_array';
  const rawEntries: Array<{ row: Record<string, unknown>; parentMeta: Record<string, unknown> | null }> = [];

  const extractList = (obj: Record<string, unknown>, keys: string[]): unknown[] | null => {
    for (const k of keys) {
      if (Array.isArray(obj[k])) return obj[k] as unknown[];
    }
    return null;
  };

  if (Array.isArray(parsed)) {
    // Check if array contains course-grouped objects
    const hasNestedCourseGroups = parsed.some((item) => {
      const rec = asRecord(item);
      if (!rec) return false;
      return Boolean(
        extractList(rec, ['students', 'grades', 'results', 'studentResults', 'records', 'items', 'ተማሪዎች', 'ውጤቶች'])
      );
    });

    if (hasNestedCourseGroups) {
      detectedFormat = 'multi_course_grouped';
      for (const item of parsed) {
        const groupRec = asRecord(item);
        if (!groupRec) continue;
        const inner = extractList(groupRec, [
          'students',
          'grades',
          'results',
          'studentResults',
          'records',
          'items',
          'ተማሪዎች',
          'ውጤቶች'
        ]);
        if (inner) {
          for (const entry of inner) {
            const entryRec = asRecord(entry);
            if (entryRec) rawEntries.push({ row: entryRec, parentMeta: groupRec });
          }
        } else {
          rawEntries.push({ row: groupRec, parentMeta: null });
        }
      }
    } else {
      detectedFormat = 'flat_array';
      for (const item of parsed) {
        const rec = asRecord(item);
        if (rec) rawEntries.push({ row: rec, parentMeta: null });
      }
    }
  } else {
    const rootObj = asRecord(parsed);
    if (!rootObj) {
      return {
        candidates: [],
        groups: [],
        detectedFormat: 'flat_array',
        warnings: [],
        error: 'JSON array ወይም object መሆን አለበት።'
      };
    }

    const coursesArr = extractList(rootObj, [
      'courses',
      'groups',
      'sections',
      'classes',
      'batches',
      'ኮርሶች',
      'ምድቦች',
      'ቡድኖች'
    ]);

    if (coursesArr) {
      detectedFormat = 'multi_course_grouped';
      for (const c of coursesArr) {
        const courseRec = asRecord(c);
        if (!courseRec) continue;
        const mergedParent = { ...rootObj, ...courseRec };
        const inner = extractList(courseRec, [
          'students',
          'grades',
          'results',
          'studentResults',
          'studentGrades',
          'records',
          'items',
          'ተማሪዎች',
          'ውጤቶች'
        ]);
        if (inner) {
          for (const entry of inner) {
            const entryRec = asRecord(entry);
            if (entryRec) rawEntries.push({ row: entryRec, parentMeta: mergedParent });
          }
        }
      }
    } else {
      const flatArr = extractList(rootObj, [
        'grades',
        'results',
        'studentGrades',
        'studentResults',
        'records',
        'data',
        'items',
        'students',
        'ውጤቶች',
        'ተማሪዎች',
        'ዝርዝር'
      ]);

      if (flatArr) {
        const hasCourseMetaOnRoot = Boolean(
          getStringField(rootObj, ['courseTitle', 'course_title', 'courseName', 'course', 'courseCode', 'የኮርስ ስም', 'ኮርስ'])
        );
        detectedFormat = hasCourseMetaOnRoot ? 'course_grouped' : 'wrapped_array';
        for (const entry of flatArr) {
          const entryRec = asRecord(entry);
          if (entryRec) rawEntries.push({ row: entryRec, parentMeta: rootObj });
        }
      } else {
        // Single grade record object fallback
        rawEntries.push({ row: rootObj, parentMeta: null });
      }
    }
  }

  if (rawEntries.length === 0) {
    return {
      candidates: [],
      groups: [],
      detectedFormat,
      warnings: [],
      error: 'በJSON ውስጥ የተማሪ ውጤት ረድፎች አልተገኙም።'
    };
  }

  // Build quick lookup maps for students, courses, and existing grades
  const studentByCode = new Map<string, BibleSchoolStudentRecord>();
  const studentByName = new Map<string, BibleSchoolStudentRecord>();
  for (const s of students) {
    if (s.studentCode) studentByCode.set(normalizeMatchText(s.studentCode), s);
    if (s.name) studentByName.set(normalizeMatchText(s.name), s);
  }

  const courseByCode = new Map<string, BibleSchoolCourseRecord>();
  const courseByTitle = new Map<string, BibleSchoolCourseRecord>();
  for (const c of courses) {
    if (c.courseCode) courseByCode.set(normalizeMatchText(c.courseCode), c);
    if (c.title) courseByTitle.set(normalizeMatchText(c.title), c);
    if (c.titleEn) courseByTitle.set(normalizeMatchText(c.titleEn), c);
  }

  const existingByIdentity = new Map<string, BibleSchoolStudentGradeRecord>();
  for (const eg of existingGrades) {
    const cKey = normalizeMatchText(eg.courseCode || eg.courseTitle);
    const sKey = normalizeMatchText(eg.studentCode || eg.studentName);
    existingByIdentity.set(
      makeGradeIdentityKey(eg.program, eg.academicYear, eg.semester, cKey, sKey),
      eg
    );
    if (eg.studentName) {
      existingByIdentity.set(
        makeGradeIdentityKey(eg.program, eg.academicYear, eg.semester, normalizeMatchText(eg.courseTitle), normalizeMatchText(eg.studentName)),
        eg
      );
    }
  }

  const nowIso = new Date().toISOString();
  const candidates: ParsedBibleSchoolGradeCandidate[] = [];
  let skippedMissingName = 0;
  let skippedUnfilledTemplateRows = 0;

  rawEntries.forEach(({ row, parentMeta }, idx) => {
    const warnings: string[] = [];
    const studentNameRaw = getStringField(row, [
      'studentName',
      'student_name',
      'fullName',
      'full_name',
      'name',
      'student',
      'የተማሪ ስም',
      'ሙሉ ስም',
      'ስም',
      'ተማሪ'
    ]);
    const studentCodeRaw = getStringField(row, [
      'studentCode',
      'student_code',
      'idNumber',
      'rollNo',
      'regNo',
      'መለያ',
      'መለያ ቁጥር',
      'የተማሪ መለያ'
    ]);

    let matchedStudent: BibleSchoolStudentRecord | undefined;
    if (studentCodeRaw) matchedStudent = studentByCode.get(normalizeMatchText(studentCodeRaw));
    if (!matchedStudent && studentNameRaw) {
      matchedStudent = studentByName.get(normalizeMatchText(studentNameRaw));
    }

    const finalStudentName = studentNameRaw || matchedStudent?.name || '';
    if (!finalStudentName) {
      skippedMissingName++;
      return;
    }

    const meta = resolveRowMeta(row, parentMeta, defaults);

    let matchedCourse: BibleSchoolCourseRecord | undefined;
    if (meta.courseCode) matchedCourse = courseByCode.get(normalizeMatchText(meta.courseCode));
    if (!matchedCourse && meta.courseTitle) {
      matchedCourse = courseByTitle.get(normalizeMatchText(meta.courseTitle));
    }

    const courseTitle = meta.courseTitle || matchedCourse?.title || '';
    const courseCode = meta.courseCode || matchedCourse?.courseCode || undefined;

    if (!courseTitle) {
      warnings.push('የኮርስ ስም አልተጠቀሰም (ያልተመደበ ኮርስ ተብሎ ይቀመጣል)');
    }

    const effectiveProgram: BibleSchoolProgram =
      meta.program || matchedStudent?.program || (matchedCourse?.program === 'diploma' ? 'diploma' : defaults.program);
    const effectiveYearLevel =
      meta.yearLevel || matchedStudent?.yearLevel || matchedCourse?.yearLevel || defaults.yearLevel || '1ኛ ዓመት';
    const effectiveAcademicYear =
      meta.academicYear || matchedStudent?.academicYear || matchedCourse?.academicYear || defaults.academicYear;
    const effectiveSemester: BibleSchoolSemesterKey =
      meta.semester || matchedStudent?.semester || matchedCourse?.semester || defaults.semester;
    const effectiveCreditHours = meta.creditHours ?? matchedCourse?.creditHours ?? 3;
    const effectiveInstructor = meta.instructorName || matchedCourse?.instructorName || undefined;
    const effectiveStudyMode = meta.studyMode || matchedStudent?.studyMode || undefined;

    const rawGender = getStringField(row, ['gender', 'sex', 'ጾታ']);
    const gender = rawGender ? normalizeGender(rawGender) : matchedStudent?.gender || undefined;

    const continuousAssessment = parseOptionalNumber(
      pickValue(row, ['continuousAssessment', 'ca', 'quiz', 'classWork', 'ተከታታይ ግምገማ', 'ተከታታይ', 'ኩዊዝ'])
    );
    const midExam = parseOptionalNumber(
      pickValue(row, ['midExam', 'midterm', 'mid', 'ሚድ ፈተና', 'ሚድ', 'አጋማሽ ፈተና'])
    );
    const assignmentScore = parseOptionalNumber(
      pickValue(row, ['assignmentScore', 'assignment', 'assignments', 'project', 'paper', 'አሳይመንት', 'ሥራ', 'የቤት ሥራ'])
    );
    const attendanceScore = parseOptionalNumber(
      pickValue(row, ['attendanceScore', 'attendance', 'participation', 'መገኘት', 'ተሳትፎ'])
    );
    const finalExam = parseOptionalNumber(
      pickValue(row, ['finalExam', 'final', 'finalScore', 'ፋይናል', 'የመጨረሻ ፈተና', 'ማጠቃለያ ፈተና'])
    );

    const explicitTotal = parseOptionalNumber(
      pickValue(row, ['totalScore', 'total', 'score', 'mark', 'marks', 'result', 'ጠቅላላ', 'ድምር', 'ውጤት', 'ጠቅላላ ውጤት'])
    );

    const parts = [continuousAssessment, midExam, assignmentScore, attendanceScore, finalExam].filter(
      (n): n is number => n !== undefined
    );
    const computedSum = parts.length > 0 ? Math.round(parts.reduce((a, b) => a + b, 0) * 100) / 100 : undefined;

    const explicitLetterRaw = getStringField(row, ['letterGrade', 'letter_grade', 'grade', 'ፊደል', 'ደረጃ ፊደል', 'ግሬድ']);
    const explicitStatusRaw = getStringField(row, ['status', 'resultStatus', 'ሁኔታ', 'ውሳኔ']);

    // If a template row has no scores, no letter grade, and no status yet, skip it cleanly instead of recording bogus 0/F
    if (
      explicitTotal === undefined &&
      computedSum === undefined &&
      !explicitLetterRaw &&
      !explicitStatusRaw &&
      (detectedFormat === 'multi_course_grouped' || detectedFormat === 'course_grouped')
    ) {
      skippedUnfilledTemplateRows++;
      return;
    }

    let totalScore = explicitTotal ?? computedSum ?? 0;
    if (explicitTotal === undefined && computedSum === undefined) {
      warnings.push('የውጤት ቁጥር አልተገኘም (0 ተብሎ ተቀምጧል)');
    }
    if (totalScore < 0) {
      totalScore = 0;
      warnings.push('አሉታዊ ውጤት ወደ 0 ተስተካክሏል');
    } else if (totalScore > 100) {
      warnings.push(`ውጤት ከ100 ይበልጣል (${totalScore})`);
    }
    totalScore = Math.round(totalScore * 100) / 100;

    const explicitLetter = explicitLetterRaw;
    const letterGrade = explicitLetter ? explicitLetter.toUpperCase() : computeLetterGradeFromScore(totalScore);

    const explicitGP = parseOptionalNumber(pickValue(row, ['gradePoint', 'grade_point', 'gp', 'gpa', 'ነጥብ']));
    const gradePoint = explicitGP ?? letterGradeToPoint(letterGrade);

    const explicitStatus = explicitStatusRaw;
    const status = inferGradeStatus(letterGrade, totalScore, explicitStatus);

    const remarks = getStringField(row, ['remarks', 'remark', 'notes', 'note', 'comment', 'ማስታወሻ', 'አስተያየት']);

    const finalCourseTitle = courseTitle || 'ያልተመደበ ኮርስ';
    const finalStudentCode = studentCodeRaw || matchedStudent?.studentCode || undefined;

    const cKey = normalizeMatchText(courseCode || finalCourseTitle);
    const sKey = normalizeMatchText(finalStudentCode || finalStudentName);
    const existingMatch =
      existingByIdentity.get(
        makeGradeIdentityKey(effectiveProgram, effectiveAcademicYear, effectiveSemester, cKey, sKey)
      ) ||
      existingByIdentity.get(
        makeGradeIdentityKey(
          effectiveProgram,
          effectiveAcademicYear,
          effectiveSemester,
          normalizeMatchText(finalCourseTitle),
          normalizeMatchText(finalStudentName)
        )
      );

    const record: BibleSchoolStudentGradeRecord = {
      id: existingMatch?.id || generateUniqueId(),
      studentId: matchedStudent?.id,
      studentCode: finalStudentCode,
      studentName: finalStudentName,
      gender,
      program: effectiveProgram,
      yearLevel: effectiveYearLevel,
      academicYear: effectiveAcademicYear,
      semester: effectiveSemester,
      studyMode: effectiveStudyMode,
      courseId: matchedCourse?.id,
      courseCode,
      courseTitle: finalCourseTitle,
      creditHours: effectiveCreditHours,
      instructorName: effectiveInstructor,
      continuousAssessment,
      midExam,
      assignmentScore,
      attendanceScore,
      finalExam,
      totalScore,
      letterGrade,
      gradePoint,
      status,
      remarks: remarks || undefined,
      importedBatchLabel: meta.importedBatchLabel || undefined,
      sourceFileName: sourceFileName || undefined,
      recordedAt: existingMatch?.recordedAt || nowIso,
      updatedAt: nowIso
    };

    if (matchedStudent) {
      warnings.push(`ከተማሪ መዝገብ ተያይዟል`);
    }

    candidates.push({
      rowNumber: idx + 1,
      record,
      categoryKey: buildGradeCategoryKey(record),
      matchedExistingId: existingMatch?.id,
      matchedStudentName: matchedStudent?.name,
      matchedCourseTitle: matchedCourse?.title,
      warnings
    });
  });

  if (skippedMissingName > 0) {
    globalWarnings.push(`${skippedMissingName} ረድፎች የተማሪ ስም ስላልነበራቸው ታልፈዋል።`);
  }
  if (skippedUnfilledTemplateRows > 0) {
    globalWarnings.push(`${skippedUnfilledTemplateRows} ያልተሞሉ የቅጽ ረድፎች (ባዶ ውጤት) ታልፈዋል።`);
  }
  if (candidates.length === 0) {
    return {
      candidates: [],
      groups: [],
      detectedFormat,
      warnings: globalWarnings,
      error:
        skippedUnfilledTemplateRows > 0
          ? 'በፋይሉ ውስጥ የተሞሉ ውጤቶች አልተገኙም። እባክዎ የtotalScore ወይም የፈተና ነጥቦችን ሞልተው ይጫኑ።'
          : 'ትክክለኛ የተማሪ ስም ያላቸው ውጤቶች አልተገኙም።'
    };
  }

  // Group summary
  const groupMap = new Map<string, { items: BibleSchoolStudentGradeRecord[] }>();
  for (const c of candidates) {
    const existing = groupMap.get(c.categoryKey);
    if (existing) existing.items.push(c.record);
    else groupMap.set(c.categoryKey, { items: [c.record] });
  }

  const groups: ParsedGradeGroupSummary[] = Array.from(groupMap.entries()).map(([categoryKey, g]) => {
    const first = g.items[0];
    const avg =
      g.items.length > 0
        ? Math.round((g.items.reduce((acc, r) => acc + (Number(r.totalScore) || 0), 0) / g.items.length) * 10) / 10
        : 0;
    return {
      categoryKey,
      program: first.program,
      academicYear: first.academicYear,
      semester: first.semester,
      yearLevel: first.yearLevel,
      courseCode: first.courseCode,
      courseTitle: first.courseTitle,
      creditHours: first.creditHours,
      instructorName: first.instructorName,
      count: g.items.length,
      averageScore: avg
    };
  });

  return {
    candidates,
    groups,
    detectedFormat,
    warnings: globalWarnings
  };
};

export const getBibleSchoolGradesSampleJsonText = (
  mode: 'flat' | 'grouped',
  currentYear: string
): string => {
  if (mode === 'grouped') {
    const sample = {
      academicYear: currentYear || '2018',
      semester: 'sem1',
      program: 'degree',
      yearLevel: '1ኛ ዓመት',
      courses: [
        {
          courseCode: 'BIB101',
          courseTitle: 'የብሉይ ኪዳን መግቢያ',
          creditHours: 3,
          instructorName: 'መጋቢ ዳዊት ተስፋዬ',
          students: [
            {
              studentCode: 'BS-101',
              studentName: 'አበበ ከበደ',
              gender: 'ወ',
              continuousAssessment: 18,
              midExam: 22,
              assignmentScore: 13,
              finalExam: 34,
              totalScore: 87
            },
            {
              studentCode: 'BS-102',
              studentName: 'ሳራ መኮንን',
              gender: 'ሴ',
              continuousAssessment: 16,
              midExam: 20,
              assignmentScore: 14,
              finalExam: 31,
              totalScore: 81
            }
          ]
        },
        {
          program: 'diploma',
          yearLevel: '2ኛ ዓመት',
          courseCode: 'DIP204',
          courseTitle: 'የቤተክርስቲያን ታሪክ',
          creditHours: 3,
          instructorName: 'ወ/ሮ ትዕግሥት አለሙ',
          students: [
            {
              studentCode: 'DP-201',
              studentName: 'ዮናስ ገብረመድኅን',
              gender: 'ወ',
              midExam: 18,
              assignmentScore: 15,
              finalExam: 38,
              totalScore: 71,
              remarks: 'ጥሩ ተሳትፎ'
            }
          ]
        }
      ]
    };
    return JSON.stringify(sample, null, 2);
  }

  const flatSample = [
    {
      studentCode: 'BS-101',
      studentName: 'አበበ ከበደ',
      gender: 'ወ',
      program: 'degree',
      yearLevel: '1ኛ ዓመት',
      academicYear: currentYear || '2018',
      semester: 'sem1',
      courseCode: 'BIB101',
      courseTitle: 'የብሉይ ኪዳን መግቢያ',
      creditHours: 3,
      instructorName: 'መጋቢ ዳዊት ተስፋዬ',
      continuousAssessment: 18,
      midExam: 22,
      assignmentScore: 13,
      finalExam: 34,
      totalScore: 87,
      letterGrade: 'A',
      status: 'አልፏል'
    },
    {
      studentCode: 'DP-201',
      studentName: 'ዮናስ ገብረመድኅን',
      gender: 'ወ',
      program: 'diploma',
      yearLevel: '2ኛ ዓመት',
      academicYear: currentYear || '2018',
      semester: 'sem1',
      courseCode: 'DIP204',
      courseTitle: 'የቤተክርስቲያን ታሪክ',
      creditHours: 3,
      instructorName: 'ወ/ሮ ትዕግሥት አለሙ',
      midExam: 18,
      assignmentScore: 15,
      finalExam: 38,
      totalScore: 71,
      remarks: 'ጥሩ ተሳትፎ'
    }
  ];
  return JSON.stringify(flatSample, null, 2);
};

export const downloadBibleSchoolGradesSampleJson = (
  mode: 'flat' | 'grouped',
  currentYear: string
) => {
  const json = getBibleSchoolGradesSampleJsonText(mode, currentYear);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(
    blob,
    `bible_school_grades_sample_${mode}_${currentYear || '2018'}.json`
  );
};

export interface CourseTemplateStudentRow {
  studentCode: string;
  studentName: string;
  gender: string;
  continuousAssessment: number | null;
  midExam: number | null;
  assignmentScore: number | null;
  attendanceScore: number | null;
  finalExam: number | null;
  totalScore: number | null;
  remarks: string;
}

const getMatchingStudentsForCourse = (
  course: BibleSchoolCourseRecord,
  program: BibleSchoolProgram,
  students: BibleSchoolStudentRecord[],
  fallbackYear: string
): CourseTemplateStudentRow[] => {
  const cYear = String(course.academicYear || fallbackYear || '').trim();
  const cSem = course.semester || 'sem1';
  const cLevel = normalizeMatchText(course.yearLevel || '');

  // Strict match: same program + academicYear + semester + (yearLevel if set)
  let matched = students.filter((s) => {
    if (s.program !== program) return false;
    if (cYear && s.academicYear && String(s.academicYear).trim() !== cYear) return false;
    if (cSem && s.semester && s.semester !== cSem) return false;
    if (cLevel && s.yearLevel && normalizeMatchText(s.yearLevel) !== cLevel) return false;
    return true;
  });

  // Relaxed fallback: same program + yearLevel
  if (matched.length === 0) {
    matched = students.filter((s) => {
      if (s.program !== program) return false;
      if (cLevel && s.yearLevel && normalizeMatchText(s.yearLevel) !== cLevel) return false;
      return true;
    });
  }

  // Broad fallback: same program
  if (matched.length === 0) {
    matched = students.filter((s) => s.program === program);
  }

  if (matched.length === 0) {
    return [
      {
        studentCode: '',
        studentName: 'የተማሪ ሙሉ ስም እዚህ ይጻፉ',
        gender: 'ወ',
        continuousAssessment: null,
        midExam: null,
        assignmentScore: null,
        attendanceScore: null,
        finalExam: null,
        totalScore: null,
        remarks: ''
      }
    ];
  }

  return matched
    .sort((a, b) => a.name.localeCompare(b.name, 'am'))
    .map((s) => ({
      studentCode: s.studentCode || '',
      studentName: s.name,
      gender: s.gender || 'ወ',
      continuousAssessment: null,
      midExam: null,
      assignmentScore: null,
      attendanceScore: null,
      finalExam: null,
      totalScore: null,
      remarks: ''
    }));
};

export const buildCourseGradeTemplateObject = (
  course: BibleSchoolCourseRecord,
  program: BibleSchoolProgram,
  students: BibleSchoolStudentRecord[],
  fallbackYear: string
) => ({
  program,
  academicYear: course.academicYear || fallbackYear || '2019',
  semester: course.semester || 'sem1',
  yearLevel: course.yearLevel || '1ኛ ዓመት',
  courseCode: course.courseCode || course.sourceId || '',
  courseTitle: course.title,
  creditHours: course.creditHours ?? 3,
  instructorName: course.instructorName || '',
  assessmentHint: course.assessmentSummary || '',
  students: getMatchingStudentsForCourse(course, program, students, fallbackYear)
});

export const getCourseGradeTemplateJsonText = (
  course: BibleSchoolCourseRecord,
  program: BibleSchoolProgram,
  students: BibleSchoolStudentRecord[],
  fallbackYear: string
): string =>
  JSON.stringify(
    buildCourseGradeTemplateObject(course, program, students, fallbackYear),
    null,
    2
  );

export const downloadCourseGradeTemplateJson = (
  course: BibleSchoolCourseRecord,
  program: BibleSchoolProgram,
  students: BibleSchoolStudentRecord[],
  fallbackYear: string
) => {
  const json = getCourseGradeTemplateJsonText(course, program, students, fallbackYear);
  const safeCode = (course.courseCode || course.sourceId || course.title)
    .replace(/[^a-zA-Z0-9\u1200-\u137F_-]+/g, '_')
    .slice(0, 40);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(
    blob,
    `grades_${program}_${course.academicYear || fallbackYear}_${course.semester || 'sem1'}_${safeCode}.json`
  );
};

export const getAllCoursesGradeTemplateJsonText = (
  courses: BibleSchoolCourseRecord[],
  students: BibleSchoolStudentRecord[],
  fallbackYear: string
): string => {
  const courseEntries: ReturnType<typeof buildCourseGradeTemplateObject>[] = [];
  for (const c of courses) {
    if (c.program === 'both') {
      courseEntries.push(buildCourseGradeTemplateObject(c, 'degree', students, fallbackYear));
      courseEntries.push(buildCourseGradeTemplateObject(c, 'diploma', students, fallbackYear));
    } else {
      courseEntries.push(
        buildCourseGradeTemplateObject(c, c.program === 'diploma' ? 'diploma' : 'degree', students, fallbackYear)
      );
    }
  }
  const payload = {
    academicYear: fallbackYear || '2019',
    exportedAt: new Date().toISOString(),
    instructions:
      'ለእያንዳንዱ ኮርስ የተማሪዎችን ውጤት (continuousAssessment, midExam, assignmentScore, attendanceScore, finalExam ወይም totalScore) ይሙሉ። ባዶ (null) የተተዉ ረድፎች ሲጭኑ በራስ-ሰር ይታለፋሉ።',
    totalCourses: courseEntries.length,
    courses: courseEntries
  };
  return JSON.stringify(payload, null, 2);
};

export const downloadAllCoursesGradeTemplateJson = (
  courses: BibleSchoolCourseRecord[],
  students: BibleSchoolStudentRecord[],
  fallbackYear: string,
  fileTag?: string
) => {
  const json = getAllCoursesGradeTemplateJsonText(courses, students, fallbackYear);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(
    blob,
    `all_courses_grades_template_${fileTag || fallbackYear || 'all'}.json`
  );
};

export const exportBibleSchoolGradesJson = (
  grades: BibleSchoolStudentGradeRecord[],
  currentYear: string
) => {
  const payload = {
    exportedAt: new Date().toISOString(),
    academicYear: currentYear,
    totalRecords: grades.length,
    grades
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8'
  });
  triggerBlobDownload(blob, `bible_school_grades_${currentYear || 'all'}.json`);
};

export const exportBibleSchoolGradesExcel = async (
  grades: BibleSchoolStudentGradeRecord[],
  currentYear: string
) => {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const headers = [
    'ተ.ቁ',
    'መለያ ቁጥር',
    'የተማሪ ስም',
    'ጾታ',
    'ፕሮግራም',
    'ዓ/ም',
    'ሰሚስተር',
    'ደረጃ',
    'የኮርስ ኮድ',
    'የኮርስ ስም',
    'ክሬዲት',
    'መምህር',
    'ተከታታይ',
    'ሚድ',
    'አሳይመንት',
    'መገኘት',
    'ፋይናል',
    'ጠቅላላ (100)',
    'ፊደል',
    'ነጥብ (GP)',
    'ሁኔታ',
    'ማስታወሻ'
  ];

  const toRow = (g: BibleSchoolStudentGradeRecord, idx: number) => [
    idx + 1,
    g.studentCode || '-',
    g.studentName,
    g.gender || '-',
    getProgramLabelAm(g.program),
    g.academicYear,
    getSemesterLabelAm(g.semester),
    g.yearLevel,
    g.courseCode || '-',
    g.courseTitle,
    g.creditHours ?? 3,
    g.instructorName || '-',
    g.continuousAssessment ?? '',
    g.midExam ?? '',
    g.assignmentScore ?? '',
    g.attendanceScore ?? '',
    g.finalExam ?? '',
    g.totalScore,
    g.letterGrade,
    g.gradePoint ?? letterGradeToPoint(g.letterGrade),
    g.status,
    g.remarks || ''
  ];

  const buildSheet = (title: string, items: BibleSchoolStudentGradeRecord[]) =>
    XLSX.utils.aoa_to_sheet([[title], [], headers, ...items.map(toRow)]);

  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(`የመጽሐፍ ቅዱስ ት/ቤት — ጠቅላላ የተማሪዎች ውጤቶች (${currentYear} ዓ/ም)`, grades),
    'ጠቅላላ_ውጤቶች'
  );

  const degreeItems = grades.filter((g) => g.program === 'degree');
  if (degreeItems.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(`የድግሪ ተማሪዎች ውጤቶች (${currentYear} ዓ/ም)`, degreeItems),
      'ድግሪ'
    );
  }

  const diplomaItems = grades.filter((g) => g.program === 'diploma');
  if (diplomaItems.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(`የድፕሎማ ተማሪዎች ውጤቶች (${currentYear} ዓ/ም)`, diplomaItems),
      'ድፕሎማ'
    );
  }

  // Course summary sheet
  const groupMap = new Map<string, BibleSchoolStudentGradeRecord[]>();
  for (const g of grades) {
    const key = buildGradeCategoryKey(g);
    const arr = groupMap.get(key);
    if (arr) arr.push(g);
    else groupMap.set(key, [g]);
  }
  const summaryRows = [
    [`በኮርስና በምድብ ማጠቃለያ (${currentYear} ዓ/ም)`],
    [],
    ['ተ.ቁ', 'ፕሮግራም', 'ዓ/ም', 'ሰሚስተር', 'ደረጃ', 'የኮርስ ኮድ', 'የኮርስ ስም', 'ክሬዲት', 'መምህር', 'ተማሪዎች', 'አማካይ', 'ያለፉ', 'የወደቁ', 'ያልተሟሉ'],
    ...Array.from(groupMap.values()).map((items, idx) => {
      const f = items[0];
      const passed = items.filter((i) => i.status === 'አልፏል').length;
      const failed = items.filter((i) => i.status === 'ወድቋል').length;
      const inc = items.filter((i) => i.status === 'ያልተሟላ' || i.status === 'በሂደት ላይ').length;
      const avg =
        items.length > 0
          ? Math.round((items.reduce((s, i) => s + (Number(i.totalScore) || 0), 0) / items.length) * 10) / 10
          : 0;
      return [
        idx + 1,
        getProgramLabelAm(f.program),
        f.academicYear,
        getSemesterLabelAm(f.semester),
        f.yearLevel,
        f.courseCode || '-',
        f.courseTitle,
        f.creditHours ?? 3,
        f.instructorName || '-',
        items.length,
        avg,
        passed,
        failed,
        inc
      ];
    })
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'በኮርስ_ማጠቃለያ');

  XLSX.writeFile(wb, `bible_school_student_grades_${currentYear || 'all'}.xlsx`);
};

// ===================== EXCEL / CSV GRADES RECEIVER & TEMPLATES =====================

export { readStudentSpreadsheetFile, type StudentSpreadsheetSheet };

const EXCEL_HEADER_SYNONYMS: Record<string, string[]> = {
  studentCode: ['studentcode', 'student_code', 'studentid', 'idnumber', 'rollno', 'regno', 'መለያ', 'መለያቁጥር', 'የተማሪመለያ'],
  studentName: ['studentname', 'student_name', 'fullname', 'full_name', 'name', 'student', 'የተማሪስም', 'ሙሉስም', 'ስም', 'ተማሪ'],
  gender: ['gender', 'sex', 'ጾታ'],
  program: ['program', 'programtype', 'department', 'ፕሮግራም', 'ምድብ', 'ዘርፍ'],
  academicYear: ['academicyear', 'academic_year', 'year', 'ዓም', 'ዓ/ም', 'ዓመት', 'የትምህርትዓመት'],
  semester: ['semester', 'term', 'ሰሚስተር', 'ሴሚስተር', 'ክፍለጊዜ'],
  yearLevel: ['yearlevel', 'year_level', 'level', 'classyear', 'ደረጃ', 'ዓመትደረጃ', 'የትምህርትደረጃ', 'ክፍል'],
  studyMode: ['studymode', 'study_mode', 'schedule', 'mode', 'መርሐግብር', 'የትምህርትሁኔታ'],
  courseCode: ['coursecode', 'course_code', 'code', 'subjectcode', 'ኮርስኮድ', 'የኮርስኮድ'],
  courseTitle: ['coursetitle', 'course_title', 'coursename', 'course', 'subject', 'title', 'ኮርስ', 'የኮርስስም', 'የትምህርትስም', 'ትምህርት'],
  creditHours: ['credithours', 'credit_hours', 'credits', 'credit', 'cr', 'ክሬዲት', 'ክሬዲትሰዓት'],
  instructorName: ['instructorname', 'instructor', 'teachername', 'teacher', 'lecturer', 'መምህር', 'የመምህርስም', 'አስተማሪ'],
  continuousAssessment: ['continuousassessment', 'ca', 'quiz', 'classwork', 'ተከታታይ', 'ተከታታይግምገማ', 'ኩዊዝ', 'ክፍል1'],
  midExam: ['midexam', 'midterm', 'mid', 'ሚድ', 'ሚድፈተና', 'አጋማሽፈተና'],
  assignmentScore: ['assignmentscore', 'assignment', 'assignments', 'project', 'paper', 'አሳይመንት', 'የቤትሥራ', 'ሥራ'],
  attendanceScore: ['attendancescore', 'attendance', 'participation', 'መገኘት', 'ተሳትፎ', 'አተንዳንስ'],
  finalExam: ['finalexam', 'final', 'finalscore', 'ፋይናል', 'የመጨረሻፈተና', 'ማጠቃለያፈተና'],
  totalScore: ['totalscore', 'total', 'score', 'mark', 'marks', 'result', 'ጠቅላላ', 'ጠቅላላ(100)', 'ጠቅላላ100', 'ድምር', 'ውጤት', 'ጠቅላላውጤት'],
  letterGrade: ['lettergrade', 'letter_grade', 'grade', 'ፊደል', 'ደረጃፊደል', 'ግሬድ'],
  gradePoint: ['gradepoint', 'grade_point', 'gp', 'gpa', 'ነጥብ', 'ነጥብ(gp)', 'ነጥብgp'],
  status: ['status', 'resultstatus', 'ሁኔታ', 'ውሳኔ'],
  remarks: ['remarks', 'remark', 'notes', 'note', 'comment', 'ማስታወሻ', 'አስተያየት']
};

const normalizeHeaderToken = (raw: string): string =>
  normHeader(raw).replace(/[^a-z0-9\u1200-\u137F]/g, '');

const matchExcelHeaderKey = (rawHeader: string): string | null => {
  const tok = normalizeHeaderToken(rawHeader);
  if (!tok) return null;
  for (const [canonical, list] of Object.entries(EXCEL_HEADER_SYNONYMS)) {
    for (const syn of list) {
      if (tok === normalizeHeaderToken(syn)) return canonical;
    }
  }
  // Substring fallbacks for slightly embellished headers like "ጠቅላላ (100)" or "Student Full Name"
  if (tok.includes('የተማሪስም') || tok.includes('ሙሉስም') || tok.includes('studentname')) return 'studentName';
  if (tok.includes('መለያ') || tok.includes('studentcode')) return 'studentCode';
  if (tok.includes('ኮርስስም') || tok.includes('የትምህርትስም') || tok.includes('coursetitle') || tok.includes('coursename')) return 'courseTitle';
  if (tok.includes('ኮርስኮድ') || tok.includes('coursecode')) return 'courseCode';
  if (tok.includes('ጠቅላላ') || tok.includes('totalscore')) return 'totalScore';
  if (tok.includes('ተከታታይ')) return 'continuousAssessment';
  if (tok.includes('ሚድ') || tok.includes('midterm')) return 'midExam';
  if (tok.includes('አሳይመንት') || tok.includes('assignment')) return 'assignmentScore';
  if (tok.includes('መገኘት') || tok.includes('ተሳትፎ') || tok.includes('attendance')) return 'attendanceScore';
  if (tok.includes('ፋይናል') || tok.includes('final')) return 'finalExam';
  if (tok.includes('ፊደል') || tok.includes('lettergrade')) return 'letterGrade';
  if (tok.includes('ክሬዲት') || tok.includes('credit')) return 'creditHours';
  if (tok.includes('መምህር') || tok.includes('instructor') || tok.includes('teacher')) return 'instructorName';
  if (tok.includes('ፕሮግራም') || tok.includes('program')) return 'program';
  if (tok.includes('ሰሚስተር') || tok.includes('ሴሚስተር') || tok.includes('semester')) return 'semester';
  if (tok.includes('ማስታወሻ') || tok.includes('remark') || tok.includes('note')) return 'remarks';
  if (tok.includes('ሁኔታ') || tok.includes('status')) return 'status';
  if (tok.includes('ደረጃ') || tok.includes('yearlevel')) return 'yearLevel';
  return null;
};

const detectHeaderRowForGrades = (rows: string[][]): {
  headerRowIdx: number;
  columnMap: Map<number, string>;
} => {
  let bestIdx = 0;
  let bestScore = -1;
  let bestMap = new Map<number, string>();
  const scanLimit = Math.min(rows.length, 15);

  for (let r = 0; r < scanLimit; r++) {
    const row = rows[r];
    const map = new Map<number, string>();
    let score = 0;
    for (let c = 0; c < row.length; c++) {
      const key = matchExcelHeaderKey(row[c] || '');
      if (key && !Array.from(map.values()).includes(key)) {
        map.set(c, key);
        score += key === 'studentName' ? 5 : key === 'totalScore' || key === 'finalExam' ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = r;
      bestMap = map;
    }
  }
  return { headerRowIdx: bestIdx, columnMap: bestMap };
};

const inferMetaFromSheetBanner = (
  sheetName: string,
  bannerRows: string[][]
): Record<string, string> => {
  const meta: Record<string, string> = {};
  const combined = `${sheetName} ${bannerRows.map((r) => r.join(' ')).join(' ')}`;
  const normCombined = normalizeAmharicSearchText(combined).toLowerCase();

  if (normCombined.includes('ድፕሎማ') || normCombined.includes('ዲፕሎማ') || normCombined.includes('diploma')) {
    meta.program = 'diploma';
  } else if (normCombined.includes('ድግሪ') || normCombined.includes('ዲግሪ') || normCombined.includes('degree')) {
    meta.program = 'degree';
  }

  const yrMatch = combined.match(/\b(20\d{2})\b/);
  if (yrMatch) meta.academicYear = yrMatch[1];

  if (normCombined.includes('ክረምት') || normCombined.includes('summer')) meta.semester = 'summer';
  else if (normCombined.includes('2ኛ ሰሚስተር') || normCombined.includes('2ኛ ሴሚስተር') || normCombined.includes('sem2')) {
    meta.semester = 'sem2';
  } else if (normCombined.includes('1ኛ ሰሚስተር') || normCombined.includes('1ኛ ሴሚስተር') || normCombined.includes('sem1')) {
    meta.semester = 'sem1';
  }

  // Parse explicit "key: value" metadata rows above the header (used in our single-course Excel template!)
  for (const row of bannerRows) {
    for (let i = 0; i < row.length - 1; i++) {
      const k = normalizeHeaderToken(row[i] || '');
      const v = String(row[i + 1] || '').trim();
      if (!v) continue;
      if (k === 'ኮርስኮድ' || k === 'coursecode') meta.courseCode = v;
      if (k === 'የኮርስስም' || k === 'coursetitle' || k === 'ኮርስ') meta.courseTitle = v;
      if (k === 'መምህር' || k === 'instructor' || k === 'instructorname') meta.instructorName = v;
      if (k === 'ክሬዲት' || k === 'ክሬዲትሰዓት' || k === 'credithours') meta.creditHours = v;
      if (k === 'ፕሮግራም' || k === 'program') meta.program = v;
      if (k === 'ዓም' || k === 'ዓ/ም' || k === 'academicyear') meta.academicYear = v;
      if (k === 'ሰሚስተር' || k === 'ሴሚስተር' || k === 'semester') meta.semester = v;
      if (k === 'ደረጃ' || k === 'yearlevel') meta.yearLevel = v;
    }
  }

  return meta;
};

export const parseBibleSchoolGradesFromExcelSheets = (params: {
  sheets: StudentSpreadsheetSheet[];
  selectedSheetNames?: string[];
  defaults: GradeImportDefaults;
  existingGrades: BibleSchoolStudentGradeRecord[];
  students: BibleSchoolStudentRecord[];
  courses: BibleSchoolCourseRecord[];
  sourceFileName?: string;
}): ParseBibleSchoolGradesResult => {
  const {
    sheets,
    selectedSheetNames,
    defaults,
    existingGrades,
    students,
    courses,
    sourceFileName
  } = params;

  const targetSheets =
    selectedSheetNames && selectedSheetNames.length > 0
      ? sheets.filter((s) => selectedSheetNames.includes(s.name))
      : sheets;

  if (targetSheets.length === 0) {
    return {
      candidates: [],
      groups: [],
      detectedFormat: 'multi_course_grouped',
      warnings: [],
      error: 'የተመረጠ የኤክሴል Sheet አልተገኘም።'
    };
  }

  const courseGroupsPayload: Array<Record<string, unknown>> = [];
  const sheetWarnings: string[] = [];

  for (const sheet of targetSheets) {
    // Skip pure instruction/summary sheets automatically when reading multi-sheet workbooks
    if (
      targetSheets.length > 1 &&
      (sheet.name.includes('ማውጫ') || sheet.name.includes('በኮርስ_ማጠቃለያ') || sheet.name.includes('መመሪያ'))
    ) {
      continue;
    }
    if (!sheet.rows || sheet.rows.length < 2) {
      sheetWarnings.push(`"${sheet.name}" Sheet በቂ ረድፎች ስለሌለው ታልፏል።`);
      continue;
    }

    const { headerRowIdx, columnMap } = detectHeaderRowForGrades(sheet.rows);
    const matchedValues = new Set(columnMap.values());
    if (!matchedValues.has('studentName')) {
      sheetWarnings.push(`"${sheet.name}" Sheet ውስጥ «የተማሪ ስም» (studentName) ዓምድ አልተገኘም።`);
      continue;
    }

    const bannerMeta = inferMetaFromSheetBanner(sheet.name, sheet.rows.slice(0, headerRowIdx));
    const rowObjects: Array<Record<string, string>> = [];

    for (let r = headerRowIdx + 1; r < sheet.rows.length; r++) {
      const cells = sheet.rows[r];
      if (!cells || cells.every((c) => !String(c || '').trim())) continue;
      const obj: Record<string, string> = {};
      columnMap.forEach((key, colIdx) => {
        const val = String(cells[colIdx] ?? '').trim();
        if (val !== '' && val !== '-' && val !== '—') {
          obj[key] = val;
        }
      });
      if (!obj.studentName) continue;
      // Ignore repeated placeholder/header/summary rows
      const lowName = obj.studentName.toLowerCase();
      if (
        lowName === 'የተማሪ ስም' ||
        lowName === 'ሙሉ ስም' ||
        lowName === 'ጠቅላላ' ||
        lowName === 'አማካይ' ||
        lowName.includes('የተማሪ ሙሉ ስም እዚህ ይጻፉ')
      ) {
        continue;
      }
      rowObjects.push(obj);
    }

    if (rowObjects.length > 0) {
      courseGroupsPayload.push({
        ...bannerMeta,
        students: rowObjects
      });
    }
  }

  if (courseGroupsPayload.length === 0) {
    return {
      candidates: [],
      groups: [],
      detectedFormat: 'multi_course_grouped',
      warnings: sheetWarnings,
      error:
        'ከኤክሴል ፋይሉ ውስጥ የሚነበብ የተማሪ ውጤት ረድፍ አልተገኘም። እባክዎ የ«የተማሪ ስም» እና የውጤት ዓምዶች መኖራቸውን ያረጋግጡ።'
    };
  }

  const synthesized = parseBibleSchoolGradesFromJson({
    rawJsonText: JSON.stringify({ courses: courseGroupsPayload }),
    defaults,
    existingGrades,
    students,
    courses,
    sourceFileName
  });

  return {
    ...synthesized,
    warnings: [...sheetWarnings, ...synthesized.warnings]
  };
};

const EXCEL_TEMPLATE_HEADERS = [
  'ተ.ቁ',
  'መለያ ቁጥር',
  'የተማሪ ስም',
  'ጾታ',
  'ፕሮግራም',
  'ዓ/ም',
  'ሰሚስተር',
  'ደረጃ',
  'ኮርስ ኮድ',
  'የኮርስ ስም',
  'ክሬዲት',
  'መምህር',
  'ተከታታይ',
  'ሚድ',
  'አሳይመንት',
  'መገኘት',
  'ፋይናል',
  'ጠቅላላ (100)',
  'ፊደል',
  'ሁኔታ',
  'ማስታወሻ'
];

export const downloadCourseGradeTemplateExcel = async (
  course: BibleSchoolCourseRecord,
  program: BibleSchoolProgram,
  students: BibleSchoolStudentRecord[],
  fallbackYear: string
) => {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const tpl = buildCourseGradeTemplateObject(course, program, students, fallbackYear);
  const progAm = getProgramLabelAm(program);
  const semAm = getSemesterLabelAm(tpl.semester as BibleSchoolSemesterKey);

  const sheetRows: Array<Array<string | number>> = [
    [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የተማሪዎች ውጤት መቀበያ Excel ቅጽ`],
    ['የኮርስ ስም', tpl.courseTitle, 'ኮርስ ኮድ', tpl.courseCode, 'ክሬዲት', tpl.creditHours],
    ['ፕሮግራም', progAm, 'ዓ/ም', tpl.academicYear, 'ሰሚስተር', semAm],
    ['ደረጃ', tpl.yearLevel, 'መምህር', tpl.instructorName || '', 'ምዘና', tpl.assessmentHint || ''],
    [],
    EXCEL_TEMPLATE_HEADERS,
    ...tpl.students.map((st, idx) => [
      idx + 1,
      st.studentCode,
      st.studentName,
      st.gender,
      program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ',
      tpl.academicYear,
      semAm,
      tpl.yearLevel,
      tpl.courseCode,
      tpl.courseTitle,
      tpl.creditHours,
      tpl.instructorName,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      ''
    ])
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, 'ውጤት_ቅጽ');

  const guideRows = [
    ['የውጤት ደረጃ መመሪያ (Ethiopian Grading Scale)'],
    ['ውጤት (100)', 'ፊደል', 'ነጥብ (GP)', 'ሁኔታ'],
    ['90 - 100', 'A+', 4.0, 'አልፏል'],
    ['85 - 89', 'A', 4.0, 'አልፏል'],
    ['80 - 84', 'A-', 3.75, 'አልፏል'],
    ['75 - 79', 'B+', 3.5, 'አልፏል'],
    ['70 - 74', 'B', 3.0, 'አልፏል'],
    ['65 - 69', 'B-', 2.75, 'አልፏል'],
    ['60 - 64', 'C+', 2.5, 'አልፏል'],
    ['50 - 59', 'C', 2.0, 'አልፏል'],
    ['45 - 49', 'C-', 1.75, 'አልፏል'],
    ['40 - 44', 'D', 1.0, 'አልፏል'],
    ['< 40', 'F', 0.0, 'ወድቋል']
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(guideRows), 'መመሪያ');

  const safeCode = (tpl.courseCode || tpl.courseTitle)
    .replace(/[^a-zA-Z0-9\u1200-\u137F_-]+/g, '_')
    .slice(0, 36);
  XLSX.writeFile(wb, `grades_${program}_${tpl.academicYear}_${tpl.semester}_${safeCode}.xlsx`);
};

export const downloadAllCoursesGradeTemplateExcel = async (
  courses: BibleSchoolCourseRecord[],
  students: BibleSchoolStudentRecord[],
  fallbackYear: string,
  fileTag?: string
) => {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const expanded: Array<ReturnType<typeof buildCourseGradeTemplateObject>> = [];
  for (const c of courses) {
    if (c.program === 'both') {
      expanded.push(buildCourseGradeTemplateObject(c, 'degree', students, fallbackYear));
      expanded.push(buildCourseGradeTemplateObject(c, 'diploma', students, fallbackYear));
    } else {
      expanded.push(
        buildCourseGradeTemplateObject(
          c,
          c.program === 'diploma' ? 'diploma' : 'degree',
          students,
          fallbackYear
        )
      );
    }
  }

  // Sheet 1: Combined ready-to-fill sheet for ALL courses
  const allRows: Array<Array<string | number>> = [
    [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የሁሉም ኮርሶች የተማሪዎች ውጤት መቀበያ Excel ቅጽ (${fallbackYear || '2019'} ዓ/ም)`],
    ['መመሪያ፦ የውጤት ዓምዶችን (ተከታታይ፣ ሚድ፣ አሳይመንት፣ መገኘት፣ ፋይናል ወይም ጠቅላላ) ብቻ ይሙሉ። ባዶ የተተዉ ረድፎች ሲጭኑ በራስ-ሰር ይታለፋሉ።'],
    [],
    EXCEL_TEMPLATE_HEADERS
  ];
  let seq = 1;
  for (const tpl of expanded) {
    const semAm = getSemesterLabelAm(tpl.semester as BibleSchoolSemesterKey);
    const progAm = tpl.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ';
    for (const st of tpl.students) {
      allRows.push([
        seq++,
        st.studentCode,
        st.studentName,
        st.gender,
        progAm,
        tpl.academicYear,
        semAm,
        tpl.yearLevel,
        tpl.courseCode,
        tpl.courseTitle,
        tpl.creditHours,
        tpl.instructorName,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        ''
      ]);
    }
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(allRows), 'ጠቅላላ_ውጤት_ቅጽ');

  // Sheet 2: Course Index / Summary
  const indexRows = [
    [`የተዘጋጁ የትምህርት ዓይነቶች ማውጫ (${expanded.length} ኮርሶች)`],
    [],
    ['ተ.ቁ', 'ፕሮግራም', 'ዓ/ም', 'ሰሚስተር', 'ደረጃ', 'ኮርስ ኮድ', 'የኮርስ ስም', 'ክሬዲት', 'መምህር', 'ተማሪዎች (ቅጽ)', 'ምዘና'],
    ...expanded.map((tpl, idx) => [
      idx + 1,
      tpl.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ',
      tpl.academicYear,
      getSemesterLabelAm(tpl.semester as BibleSchoolSemesterKey),
      tpl.yearLevel,
      tpl.courseCode || '-',
      tpl.courseTitle,
      tpl.creditHours,
      tpl.instructorName || '-',
      tpl.students.length,
      tpl.assessmentHint || '-'
    ])
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(indexRows), 'ማውጫ');

  XLSX.writeFile(wb, `all_courses_grades_template_${fileTag || fallbackYear || 'all'}.xlsx`);
};

