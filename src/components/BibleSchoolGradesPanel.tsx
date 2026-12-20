import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Edit2,
  FileJson,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  Layers,
  List,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-react';
import {
  BibleSchoolCourseRecord,
  BibleSchoolProgram,
  BibleSchoolSemesterKey,
  BibleSchoolStudentGradeRecord,
  BibleSchoolStudentRecord
} from '../types';
import { normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';
import {
  buildGradeCategoryKey,
  computeLetterGradeFromScore,
  computeWeightedGpa,
  downloadAllCoursesGradeTemplateExcel,
  downloadAllCoursesGradeTemplateJson,
  downloadBibleSchoolGradesSampleJson,
  downloadCourseGradeTemplateExcel,
  downloadCourseGradeTemplateJson,
  exportBibleSchoolGradesExcel,
  exportBibleSchoolGradesJson,
  getBibleSchoolGradesSampleJsonText,
  getCourseGradeTemplateJsonText,
  getProgramLabelAm,
  getSemesterLabelAm,
  inferGradeStatus,
  letterGradeToPoint,
  parseBibleSchoolGradesFromExcelSheets,
  parseBibleSchoolGradesFromJson,
  readStudentSpreadsheetFile,
  type GradeImportDefaults,
  type ParseBibleSchoolGradesResult,
  type StudentSpreadsheetSheet
} from '../utils/bibleSchoolGradesImport';
import { generateUniqueId } from '../utils/idGenerator';

interface BibleSchoolGradesPanelProps {
  currentYear: string;
  grades: BibleSchoolStudentGradeRecord[];
  students: BibleSchoolStudentRecord[];
  courses: BibleSchoolCourseRecord[];
  compactTables?: boolean;
  onSaveGrades: (next: BibleSchoolStudentGradeRecord[]) => void;
}

type ViewMode = 'grouped' | 'student' | 'table';
type ImportMode = 'update_existing' | 'skip_duplicates' | 'replace_course' | 'replace_all';

const YEAR_LEVEL_OPTIONS = ['1ኛ ዓመት', '2ኛ ዓመት', '3ኛ ዓመት', '4ኛ ዓመት', 'ተከታታይ / ልዩ'];
const STATUS_OPTIONS: Array<BibleSchoolStudentGradeRecord['status']> = [
  'አልፏል',
  'ወድቋል',
  'ያልተሟላ',
  'በሂደት ላይ'
];

const getStatusBadgeClass = (status: string): string => {
  if (status === 'አልፏል') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'ወድቋል') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (status === 'ያልተሟላ') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-sky-50 text-sky-700 border-sky-200';
};

const getLetterBadgeClass = (letter: string): string => {
  const g = String(letter || '').toUpperCase();
  if (g.startsWith('A')) return 'bg-emerald-600 text-white';
  if (g.startsWith('B')) return 'bg-indigo-600 text-white';
  if (g.startsWith('C')) return 'bg-amber-500 text-white';
  if (g === 'D') return 'bg-orange-500 text-white';
  if (g === 'F') return 'bg-rose-600 text-white';
  return 'bg-slate-400 text-white';
};

const formatOptionalScore = (v: number | undefined): string =>
  v === undefined || v === null || !Number.isFinite(v) ? '—' : String(v);

const numOrUndef = (raw: string): number | undefined => {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
};

interface GradeFormState {
  id?: number;
  studentId?: number;
  studentCode: string;
  studentName: string;
  gender: string;
  program: BibleSchoolProgram;
  yearLevel: string;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  studyMode: string;
  courseId?: number;
  courseCode: string;
  courseTitle: string;
  creditHours: string;
  instructorName: string;
  continuousAssessment: string;
  midExam: string;
  assignmentScore: string;
  attendanceScore: string;
  finalExam: string;
  totalScore: string;
  letterGrade: string;
  gradePoint: string;
  status: string;
  remarks: string;
  manualTotalOverride: boolean;
}

const createEmptyForm = (currentYear: string): GradeFormState => ({
  studentCode: '',
  studentName: '',
  gender: 'ወ',
  program: 'degree',
  yearLevel: '1ኛ ዓመት',
  academicYear: currentYear || '2018',
  semester: 'sem1',
  studyMode: '',
  courseCode: '',
  courseTitle: '',
  creditHours: '3',
  instructorName: '',
  continuousAssessment: '',
  midExam: '',
  assignmentScore: '',
  attendanceScore: '',
  finalExam: '',
  totalScore: '',
  letterGrade: '',
  gradePoint: '',
  status: '',
  remarks: '',
  manualTotalOverride: false
});

export const BibleSchoolGradesPanel: React.FC<BibleSchoolGradesPanelProps> = ({
  currentYear,
  grades,
  students,
  courses,
  compactTables = false,
  onSaveGrades
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');
  const [searchQuery, setSearchQuery] = useState('');
  const [programFilter, setProgramFilter] = useState<'all' | BibleSchoolProgram>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [semesterFilter, setSemesterFilter] = useState<'all' | BibleSchoolSemesterKey>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [readinessFilter, setReadinessFilter] = useState<'all' | 'ready_empty' | 'has_grades'>('all');

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [expandedEmptyGroups, setExpandedEmptyGroups] = useState<Record<string, boolean>>({});
  const [expandedStudents, setExpandedStudents] = useState<Record<string, boolean>>({});
  const [confirmDeleteGradeId, setConfirmDeleteGradeId] = useState<number | null>(null);
  const [confirmDeleteGroupKey, setConfirmDeleteGroupKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // JSON / Excel Import modal state
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [importChannel, setImportChannel] = useState<'json' | 'excel'>('json');
  const [jsonText, setJsonText] = useState('');
  const [jsonFileName, setJsonFileName] = useState('');
  const [excelFileName, setExcelFileName] = useState('');
  const [excelSheets, setExcelSheets] = useState<StudentSpreadsheetSheet[]>([]);
  const [selectedSheetNames, setSelectedSheetNames] = useState<string[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [importMode, setImportMode] = useState<ImportMode>('update_existing');
  const [importDefaults, setImportDefaults] = useState<GradeImportDefaults>({
    program: 'degree',
    yearLevel: '1ኛ ዓመት',
    academicYear: currentYear || '2018',
    semester: 'sem1',
    courseCode: '',
    courseTitle: '',
    creditHours: 3,
    instructorName: '',
    studyMode: '',
    batchLabel: ''
  });
  const [parseResult, setParseResult] = useState<ParseBibleSchoolGradesResult | null>(null);
  const [excludedRowNumbers, setExcludedRowNumbers] = useState<Record<number, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const excelFileInputRef = useRef<HTMLInputElement | null>(null);

  // Single grade Add/Edit modal state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formState, setFormState] = useState<GradeFormState>(() => createEmptyForm(currentYear));
  const [formError, setFormError] = useState('');

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  };

  // Unique filter option lists (include ALL registered courses so every course is ready to filter & receive)
  const availableYears = useMemo(() => {
    const s = new Set<string>();
    courses.forEach((c) => c.academicYear && s.add(String(c.academicYear).trim()));
    grades.forEach((g) => g.academicYear && s.add(String(g.academicYear).trim()));
    if (currentYear) s.add(currentYear);
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [courses, grades, currentYear]);

  const availableLevels = useMemo(() => {
    const s = new Set<string>();
    courses.forEach((c) => c.yearLevel && s.add(c.yearLevel));
    grades.forEach((g) => g.yearLevel && s.add(g.yearLevel));
    YEAR_LEVEL_OPTIONS.forEach((l) => s.add(l));
    return Array.from(s);
  }, [courses, grades]);

  const availableCourses = useMemo(() => {
    const map = new Map<string, string>();
    courses.forEach((c) => {
      const code = c.courseCode || c.sourceId || '';
      const label = code ? `${code} — ${c.title}` : c.title;
      if (label) map.set(c.courseCode || c.title, label);
    });
    grades.forEach((g) => {
      const label = g.courseCode ? `${g.courseCode} — ${g.courseTitle}` : g.courseTitle;
      if (label && !map.has(g.courseCode || g.courseTitle)) {
        map.set(g.courseCode || g.courseTitle, label);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [courses, grades]);

  // Filtered grades
  const filteredGrades = useMemo(() => {
    const normQ = normalizeAmharicSearchText(searchQuery).toLowerCase().trim();
    return grades.filter((g) => {
      if (programFilter !== 'all' && g.program !== programFilter) return false;
      if (yearFilter !== 'all' && g.academicYear !== yearFilter) return false;
      if (semesterFilter !== 'all' && g.semester !== semesterFilter) return false;
      if (levelFilter !== 'all' && g.yearLevel !== levelFilter) return false;
      if (courseFilter !== 'all' && (g.courseCode || g.courseTitle) !== courseFilter) return false;
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (normQ) {
        const hay = normalizeAmharicSearchText(
          `${g.studentName} ${g.studentCode || ''} ${g.courseTitle} ${g.courseCode || ''} ${g.instructorName || ''} ${g.yearLevel} ${g.academicYear} ${g.letterGrade} ${g.status} ${g.remarks || ''}`
        ).toLowerCase();
        if (!hay.includes(normQ)) return false;
      }
      return true;
    });
  }, [grades, searchQuery, programFilter, yearFilter, semesterFilter, levelFilter, courseFilter, statusFilter]);

  // KPI metrics (based on filtered list so filters give live insights)
  const stats = useMemo(() => {
    const total = filteredGrades.length;
    const degreeCount = filteredGrades.filter((g) => g.program === 'degree').length;
    const diplomaCount = filteredGrades.filter((g) => g.program === 'diploma').length;
    const passed = filteredGrades.filter((g) => g.status === 'አልፏል').length;
    const failed = filteredGrades.filter((g) => g.status === 'ወድቋል').length;
    const incomplete = filteredGrades.filter(
      (g) => g.status === 'ያልተሟላ' || g.status === 'በሂደት ላይ'
    ).length;
    const scored = filteredGrades.filter(
      (g) => g.status !== 'ያልተሟላ' && Number.isFinite(g.totalScore)
    );
    const avg =
      scored.length > 0
        ? Math.round((scored.reduce((s, g) => s + Number(g.totalScore), 0) / scored.length) * 10) / 10
        : 0;
    const uniqueStudents = new Set(
      filteredGrades.map((g) => normalizeAmharicSearchText(g.studentCode || g.studentName).toLowerCase())
    ).size;
    const uniqueGroups = new Set(filteredGrades.map((g) => buildGradeCategoryKey(g))).size;
    return {
      total,
      degreeCount,
      diplomaCount,
      passed,
      failed,
      incomplete,
      avg,
      uniqueStudents,
      uniqueGroups
    };
  }, [filteredGrades]);

  // Build ready-to-receive slots for ALL registered courses + any extra grade groups
  const allCourseSlots = useMemo(() => {
    const matchedGradeIds = new Set<number>();
    const normStr = (v?: string) => normalizeAmharicSearchText(String(v || '')).toLowerCase().trim();

    interface SlotSeed {
      key: string;
      courseRecord?: BibleSchoolCourseRecord;
      program: BibleSchoolProgram;
      academicYear: string;
      semester: BibleSchoolSemesterKey;
      yearLevel: string;
      courseCode?: string;
      courseTitle: string;
      creditHours?: number;
      instructorName?: string;
      assessmentSummary?: string;
      schedule?: string;
      enrolledStudentCount?: number;
      historicalGradedCount?: number;
      items: BibleSchoolStudentGradeRecord[];
    }

    const slots: SlotSeed[] = [];

    const expandCourse = (c: BibleSchoolCourseRecord, prog: BibleSchoolProgram) => {
      const cYear = String(c.academicYear || currentYear || '2019').trim();
      const cSem: BibleSchoolSemesterKey = c.semester || 'sem1';
      const cLevel = c.yearLevel || '1ኛ ዓመት';
      const cCode = c.courseCode || undefined;
      const cTitleNorm = normStr(c.title);
      const cCodeNorm = normStr(c.courseCode);
      const key = buildGradeCategoryKey({
        program: prog,
        academicYear: cYear,
        semester: cSem,
        yearLevel: cLevel,
        courseCode: cCode,
        courseTitle: c.title
      });

      const items = grades.filter((g) => {
        if (matchedGradeIds.has(g.id)) return false;
        if (g.program !== prog) return false;
        if (g.courseId && g.courseId === c.id) {
          matchedGradeIds.add(g.id);
          return true;
        }
        const sameYear = String(g.academicYear || '').trim() === cYear;
        const sameSem = g.semester === cSem;
        const codeMatch = Boolean(cCodeNorm && normStr(g.courseCode) === cCodeNorm);
        const titleMatch = Boolean(cTitleNorm && normStr(g.courseTitle) === cTitleNorm);
        if (sameYear && sameSem && (codeMatch || titleMatch)) {
          matchedGradeIds.add(g.id);
          return true;
        }
        return false;
      });

      slots.push({
        key: `${key}__cid_${c.id}_${prog}`,
        courseRecord: c,
        program: prog,
        academicYear: cYear,
        semester: cSem,
        yearLevel: cLevel,
        courseCode: cCode || c.sourceId || undefined,
        courseTitle: c.title,
        creditHours: c.creditHours ?? 3,
        instructorName: c.instructorName,
        assessmentSummary: c.assessmentSummary,
        schedule: c.schedule,
        enrolledStudentCount: c.enrolledStudentCount,
        historicalGradedCount: c.gradedStudentCount,
        items
      });
    };

    for (const c of courses) {
      if (c.program === 'both') {
        expandCourse(c, 'degree');
        expandCourse(c, 'diploma');
      } else {
        expandCourse(c, c.program === 'diploma' ? 'diploma' : 'degree');
      }
    }

    // Any remaining imported grade records not matched to a registered course get their own group card
    const extraMap = new Map<string, BibleSchoolStudentGradeRecord[]>();
    for (const g of grades) {
      if (matchedGradeIds.has(g.id)) continue;
      const key = buildGradeCategoryKey(g);
      const arr = extraMap.get(key);
      if (arr) arr.push(g);
      else extraMap.set(key, [g]);
    }
    for (const [key, items] of extraMap.entries()) {
      const f = items[0];
      slots.push({
        key,
        program: f.program,
        academicYear: f.academicYear,
        semester: f.semester,
        yearLevel: f.yearLevel,
        courseCode: f.courseCode,
        courseTitle: f.courseTitle,
        creditHours: f.creditHours ?? 3,
        instructorName: f.instructorName,
        items
      });
    }

    return slots
      .map((slot) => {
        const sortedItems = [...slot.items].sort((a, b) =>
          a.studentName.localeCompare(b.studentName, 'am')
        );
        const passed = sortedItems.filter((i) => i.status === 'አልፏል').length;
        const failed = sortedItems.filter((i) => i.status === 'ወድቋል').length;
        const incomplete = sortedItems.filter(
          (i) => i.status === 'ያልተሟላ' || i.status === 'በሂደት ላይ'
        ).length;
        const avg =
          sortedItems.length > 0
            ? Math.round(
                (sortedItems.reduce((s, i) => s + (Number(i.totalScore) || 0), 0) /
                  sortedItems.length) *
                  10
              ) / 10
            : 0;
        const readiness: 'empty' | 'partial' | 'filled' =
          sortedItems.length === 0
            ? 'empty'
            : slot.enrolledStudentCount && sortedItems.length < slot.enrolledStudentCount
              ? 'partial'
              : 'filled';

        return {
          ...slot,
          items: sortedItems,
          passed,
          failed,
          incomplete,
          avg,
          readiness
        };
      })
      .sort((a, b) => {
        if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
        if (a.program !== b.program) return a.program.localeCompare(b.program);
        if (a.semester !== b.semester) return a.semester.localeCompare(b.semester);
        if (a.yearLevel !== b.yearLevel) return a.yearLevel.localeCompare(b.yearLevel);
        return a.courseTitle.localeCompare(b.courseTitle, 'am');
      });
  }, [courses, grades, currentYear]);

  // Filtered course slots (keeps empty ready-to-receive courses visible!)
  const filteredSlotsBeforeReadiness = useMemo(() => {
    const normQ = normalizeAmharicSearchText(searchQuery).toLowerCase().trim();
    return allCourseSlots.filter((slot) => {
      if (programFilter !== 'all' && slot.program !== programFilter) return false;
      if (yearFilter !== 'all' && slot.academicYear !== yearFilter) return false;
      if (semesterFilter !== 'all' && slot.semester !== semesterFilter) return false;
      if (levelFilter !== 'all' && slot.yearLevel !== levelFilter) return false;
      if (courseFilter !== 'all') {
        const slotCode = slot.courseCode || slot.courseTitle;
        const rawCode = slot.courseRecord?.courseCode || slot.courseTitle;
        if (slotCode !== courseFilter && rawCode !== courseFilter && slot.courseTitle !== courseFilter) {
          return false;
        }
      }
      if (statusFilter !== 'all') {
        if (!slot.items.some((g) => g.status === statusFilter)) return false;
      }
      if (normQ) {
        const courseHay = normalizeAmharicSearchText(
          `${slot.courseTitle} ${slot.courseCode || ''} ${slot.instructorName || ''} ${slot.yearLevel} ${slot.academicYear} ${getSemesterLabelAm(slot.semester)} ${getProgramLabelAm(slot.program)}`
        ).toLowerCase();
        const studentMatch = slot.items.some((g) =>
          normalizeAmharicSearchText(
            `${g.studentName} ${g.studentCode || ''} ${g.letterGrade} ${g.status} ${g.remarks || ''}`
          )
            .toLowerCase()
            .includes(normQ)
        );
        if (!courseHay.includes(normQ) && !studentMatch) return false;
      }
      return true;
    });
  }, [
    allCourseSlots,
    searchQuery,
    programFilter,
    yearFilter,
    semesterFilter,
    levelFilter,
    courseFilter,
    statusFilter
  ]);

  const readinessCounts = useMemo(() => {
    const total = filteredSlotsBeforeReadiness.length;
    const empty = filteredSlotsBeforeReadiness.filter((s) => s.items.length === 0).length;
    const filled = total - empty;
    return { total, empty, filled };
  }, [filteredSlotsBeforeReadiness]);

  const groupedSections = useMemo(() => {
    return filteredSlotsBeforeReadiness.filter((slot) => {
      if (readinessFilter === 'ready_empty') return slot.items.length === 0;
      if (readinessFilter === 'has_grades') return slot.items.length > 0;
      return true;
    });
  }, [filteredSlotsBeforeReadiness, readinessFilter]);

  // Student transcript grouping (with weighted GPA)
  const studentTranscripts = useMemo(() => {
    const map = new Map<string, BibleSchoolStudentGradeRecord[]>();
    for (const g of filteredGrades) {
      const key = `${g.program}|${normalizeAmharicSearchText(g.studentCode || g.studentName).toLowerCase()}`;
      const arr = map.get(key);
      if (arr) arr.push(g);
      else map.set(key, [g]);
    }
    return Array.from(map.entries())
      .map(([key, items]) => {
        const sorted = [...items].sort((a, b) => {
          if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
          if (a.semester !== b.semester) return a.semester.localeCompare(b.semester);
          return a.courseTitle.localeCompare(b.courseTitle, 'am');
        });
        const first = sorted[0];
        const gpaSummary = computeWeightedGpa(sorted);
        return {
          key,
          studentName: first.studentName,
          studentCode: first.studentCode,
          gender: first.gender,
          program: first.program,
          yearLevel: first.yearLevel,
          items: sorted,
          ...gpaSummary
        };
      })
      .sort((a, b) => b.gpa - a.gpa || a.studentName.localeCompare(b.studentName, 'am'));
  }, [filteredGrades]);

  // Run JSON parse preview
  const runJsonPreview = (
    textToParse: string,
    defaultsOverride?: GradeImportDefaults,
    fileNameOverride?: string
  ) => {
    const effectiveDefaults = defaultsOverride || importDefaults;
    const res = parseBibleSchoolGradesFromJson({
      rawJsonText: textToParse,
      defaults: effectiveDefaults,
      existingGrades: grades,
      students,
      courses,
      sourceFileName: fileNameOverride !== undefined ? fileNameOverride : jsonFileName || undefined
    });
    setParseResult(res);
    setExcludedRowNumbers({});
  };

  const handleJsonFileSelected = async (file: File) => {
    try {
      const text = await file.text();
      setJsonFileName(file.name);
      setJsonText(text);
      runJsonPreview(text, importDefaults, file.name);
    } catch {
      showToast('error', 'ፋይሉን ማንበብ አልተቻለም። እባክዎ ትክክለኛ የ.json ፋይል ይምረጡ።');
    }
  };

  const runExcelPreview = (
    sheetsToRead: StudentSpreadsheetSheet[],
    sheetNamesToRead: string[],
    defaultsOverride?: GradeImportDefaults,
    fileNameOverride?: string
  ) => {
    const effectiveDefaults = defaultsOverride || importDefaults;
    const res = parseBibleSchoolGradesFromExcelSheets({
      sheets: sheetsToRead,
      selectedSheetNames: sheetNamesToRead,
      defaults: effectiveDefaults,
      existingGrades: grades,
      students,
      courses,
      sourceFileName: fileNameOverride !== undefined ? fileNameOverride : excelFileName || undefined
    });
    setParseResult(res);
    setExcludedRowNumbers({});
  };

  const handleExcelFileSelected = async (file: File) => {
    try {
      const { sheets } = await readStudentSpreadsheetFile(file);
      if (sheets.length === 0) {
        setParseResult({
          candidates: [],
          groups: [],
          detectedFormat: 'multi_course_grouped',
          warnings: [],
          error: 'በኤክሴል ፋይሉ ውስጥ ምንም ዳታ ያለው Sheet አልተገኘም።'
        });
        return;
      }
      const autoSelected = sheets
        .filter(
          (s) =>
            !(
              sheets.length > 1 &&
              (s.name.includes('ማውጫ') ||
                s.name.includes('በኮርስ_ማጠቃለያ') ||
                s.name.includes('መመሪያ'))
            )
        )
        .map((s) => s.name);
      const effectiveSelection = autoSelected.length > 0 ? autoSelected : [sheets[0].name];
      setExcelFileName(file.name);
      setExcelSheets(sheets);
      setSelectedSheetNames(effectiveSelection);
      runExcelPreview(sheets, effectiveSelection, importDefaults, file.name);
    } catch {
      showToast('error', 'የኤክሴል ፋይሉን ማንበብ አልተቻለም። እባክዎ ትክክለኛ .xlsx/.xls/.csv ፋይል ይምረጡ።');
    }
  };

  const handleDownloadAllCoursesExcelTemplate = () => {
    const targetCourses = filteredSlotsBeforeReadiness
      .map((s) => s.courseRecord)
      .filter((c): c is BibleSchoolCourseRecord => Boolean(c));
    const listToExport =
      targetCourses.length > 0
        ? Array.from(new Map(targetCourses.map((c) => [c.id, c])).values())
        : courses;
    void downloadAllCoursesGradeTemplateExcel(
      listToExport,
      students,
      currentYear,
      yearFilter !== 'all' ? yearFilter : currentYear
    );
  };

  const handleConfirmJsonImport = () => {
    if (!parseResult || parseResult.candidates.length === 0) return;
    const selected = parseResult.candidates.filter((c) => !excludedRowNumbers[c.rowNumber]);
    if (selected.length === 0) {
      showToast('error', 'ቢያንስ አንድ የተማሪ ውጤት መምረጥ አለብዎት።');
      return;
    }

    let next: BibleSchoolStudentGradeRecord[] = [...grades];
    const incomingRecords = selected.map((c) => c.record);

    if (importMode === 'replace_all') {
      next = incomingRecords;
    } else if (importMode === 'replace_course') {
      const incomingGroupKeys = new Set(selected.map((c) => c.categoryKey));
      next = next.filter((g) => !incomingGroupKeys.has(buildGradeCategoryKey(g)));
      next = [...incomingRecords, ...next];
    } else if (importMode === 'skip_duplicates') {
      const existingIds = new Set(next.map((g) => g.id));
      const newOnly = selected
        .filter((c) => !c.matchedExistingId && !existingIds.has(c.record.id))
        .map((c) => c.record);
      next = [...newOnly, ...next];
    } else {
      // update_existing
      const byId = new Map<number, BibleSchoolStudentGradeRecord>();
      next.forEach((g) => byId.set(g.id, g));
      for (const c of selected) {
        if (c.matchedExistingId && byId.has(c.matchedExistingId)) {
          byId.set(c.matchedExistingId, { ...c.record, id: c.matchedExistingId });
        } else {
          byId.set(c.record.id, c.record);
        }
      }
      next = Array.from(byId.values());
    }

    onSaveGrades(next);
    setIsJsonModalOpen(false);
    setJsonText('');
    setJsonFileName('');
    setExcelFileName('');
    setExcelSheets([]);
    setSelectedSheetNames([]);
    setParseResult(null);
    setExcludedRowNumbers({});
    showToast(
      'success',
      `${selected.length} የተማሪ ውጤቶች በ${parseResult.groups.length} ምድቦች ተደራጅተው በተሳካ ሁኔታ ተቀምጠዋል!`
    );
  };

  // Single grade form helpers
  const recalcForm = (draft: GradeFormState): GradeFormState => {
    const parts = [
      numOrUndef(draft.continuousAssessment),
      numOrUndef(draft.midExam),
      numOrUndef(draft.assignmentScore),
      numOrUndef(draft.attendanceScore),
      numOrUndef(draft.finalExam)
    ].filter((v): v is number => v !== undefined);

    let totalNum: number | undefined;
    let totalScoreStr = draft.totalScore;
    if (!draft.manualTotalOverride && parts.length > 0) {
      totalNum = Math.round(parts.reduce((a, b) => a + b, 0) * 100) / 100;
      totalScoreStr = String(totalNum);
    } else {
      totalNum = numOrUndef(draft.totalScore);
    }

    if (totalNum === undefined) {
      return { ...draft, totalScore: totalScoreStr };
    }
    const letter = computeLetterGradeFromScore(totalNum);
    const gp = letterGradeToPoint(letter);
    const st = inferGradeStatus(letter, totalNum);
    return {
      ...draft,
      totalScore: totalScoreStr,
      letterGrade: letter,
      gradePoint: String(gp),
      status: st
    };
  };

  const openAddModal = (preset?: Partial<GradeFormState>) => {
    setFormError('');
    setFormState({ ...createEmptyForm(currentYear), ...preset });
    setIsFormModalOpen(true);
  };

  const openEditModal = (g: BibleSchoolStudentGradeRecord) => {
    setFormError('');
    setFormState({
      id: g.id,
      studentId: g.studentId,
      studentCode: g.studentCode || '',
      studentName: g.studentName,
      gender: g.gender || 'ወ',
      program: g.program,
      yearLevel: g.yearLevel,
      academicYear: g.academicYear,
      semester: g.semester,
      studyMode: g.studyMode || '',
      courseId: g.courseId,
      courseCode: g.courseCode || '',
      courseTitle: g.courseTitle,
      creditHours: g.creditHours !== undefined ? String(g.creditHours) : '3',
      instructorName: g.instructorName || '',
      continuousAssessment: g.continuousAssessment !== undefined ? String(g.continuousAssessment) : '',
      midExam: g.midExam !== undefined ? String(g.midExam) : '',
      assignmentScore: g.assignmentScore !== undefined ? String(g.assignmentScore) : '',
      attendanceScore: g.attendanceScore !== undefined ? String(g.attendanceScore) : '',
      finalExam: g.finalExam !== undefined ? String(g.finalExam) : '',
      totalScore: String(g.totalScore),
      letterGrade: g.letterGrade,
      gradePoint: g.gradePoint !== undefined ? String(g.gradePoint) : String(letterGradeToPoint(g.letterGrade)),
      status: g.status,
      remarks: g.remarks || '',
      manualTotalOverride: true
    });
    setIsFormModalOpen(true);
  };

  const handleSaveSingleGrade = (e: React.FormEvent) => {
    e.preventDefault();
    const sName = formState.studentName.trim();
    const cTitle = formState.courseTitle.trim();
    if (!sName) {
      setFormError('እባክዎ የተማሪውን ሙሉ ስም ያስገቡ።');
      return;
    }
    if (!cTitle) {
      setFormError('እባክዎ የኮርሱን ስም ያስገቡ።');
      return;
    }
    const totalNum = numOrUndef(formState.totalScore) ?? 0;
    const letter = (formState.letterGrade.trim() || computeLetterGradeFromScore(totalNum)).toUpperCase();
    const gp = numOrUndef(formState.gradePoint) ?? letterGradeToPoint(letter);
    const status = inferGradeStatus(letter, totalNum, formState.status);
    const nowIso = new Date().toISOString();

    const record: BibleSchoolStudentGradeRecord = {
      id: formState.id || generateUniqueId(),
      studentId: formState.studentId,
      studentCode: formState.studentCode.trim() || undefined,
      studentName: sName,
      gender: formState.gender || 'ወ',
      program: formState.program,
      yearLevel: formState.yearLevel || '1ኛ ዓመት',
      academicYear: formState.academicYear.trim() || currentYear,
      semester: formState.semester,
      studyMode: formState.studyMode.trim() || undefined,
      courseId: formState.courseId,
      courseCode: formState.courseCode.trim() || undefined,
      courseTitle: cTitle,
      creditHours: numOrUndef(formState.creditHours) ?? 3,
      instructorName: formState.instructorName.trim() || undefined,
      continuousAssessment: numOrUndef(formState.continuousAssessment),
      midExam: numOrUndef(formState.midExam),
      assignmentScore: numOrUndef(formState.assignmentScore),
      attendanceScore: numOrUndef(formState.attendanceScore),
      finalExam: numOrUndef(formState.finalExam),
      totalScore: Math.round(totalNum * 100) / 100,
      letterGrade: letter,
      gradePoint: gp,
      status,
      remarks: formState.remarks.trim() || undefined,
      recordedAt: formState.id ? grades.find((x) => x.id === formState.id)?.recordedAt || nowIso : nowIso,
      updatedAt: nowIso
    };

    const next = formState.id
      ? grades.map((g) => (g.id === formState.id ? record : g))
      : [record, ...grades];
    onSaveGrades(next);
    setIsFormModalOpen(false);
    showToast('success', formState.id ? 'የተማሪው ውጤት ተሻሽሏል።' : 'አዲስ የተማሪ ውጤት ተቀምጧል።');
  };

  const handleDeleteGrade = (id: number) => {
    onSaveGrades(grades.filter((g) => g.id !== id));
    setConfirmDeleteGradeId(null);
    showToast('success', 'ውጤቱ ተሰርዟል።');
  };

  const handleDeleteGroup = (groupKey: string) => {
    const targetSlot = allCourseSlots.find((s) => s.key === groupKey);
    const idSet = new Set(targetSlot ? targetSlot.items.map((i) => i.id) : []);
    const remaining =
      idSet.size > 0
        ? grades.filter((g) => !idSet.has(g.id))
        : grades.filter((g) => buildGradeCategoryKey(g) !== groupKey);
    const removedCount = grades.length - remaining.length;
    onSaveGrades(remaining);
    setConfirmDeleteGroupKey(null);
    showToast('success', `በምድቡ የነበሩ ${removedCount} ውጤቶች ተሰርዘዋል።`);
  };

  const openJsonModalForSlot = (
    slot: (typeof allCourseSlots)[number],
    preloadTemplate = false,
    channel: 'json' | 'excel' = 'json'
  ) => {
    const nextDefaults: GradeImportDefaults = {
      program: slot.program,
      yearLevel: slot.yearLevel,
      academicYear: slot.academicYear,
      semester: slot.semester,
      courseCode: slot.courseCode || '',
      courseTitle: slot.courseTitle,
      creditHours: slot.creditHours ?? 3,
      instructorName: slot.instructorName || '',
      studyMode: '',
      batchLabel: `${slot.courseTitle} (${slot.academicYear})`
    };
    setImportChannel(channel);
    setImportDefaults(nextDefaults);
    setParseResult(null);
    setExcludedRowNumbers({});
    setExcelSheets([]);
    setSelectedSheetNames([]);
    setExcelFileName('');
    if (channel === 'json' && preloadTemplate) {
      const courseForTpl: BibleSchoolCourseRecord = slot.courseRecord || {
        id: 0,
        title: slot.courseTitle,
        courseCode: slot.courseCode,
        program: slot.program,
        yearLevel: slot.yearLevel,
        academicYear: slot.academicYear,
        semester: slot.semester,
        creditHours: slot.creditHours,
        instructorName: slot.instructorName,
        assessmentSummary: slot.assessmentSummary,
        status: 'ንቁ'
      };
      const txt = getCourseGradeTemplateJsonText(courseForTpl, slot.program, students, currentYear);
      setJsonText(txt);
      setJsonFileName(`${slot.courseCode || slot.courseTitle}_template.json`);
    } else {
      setJsonText('');
      setJsonFileName('');
    }
    setIsJsonModalOpen(true);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setProgramFilter('all');
    setYearFilter('all');
    setSemesterFilter('all');
    setLevelFilter('all');
    setCourseFilter('all');
    setStatusFilter('all');
    setReadinessFilter('all');
  };

  const cellPad = compactTables ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2.5 text-xs sm:text-sm';

  const hasActiveFilters =
    Boolean(searchQuery) ||
    programFilter !== 'all' ||
    yearFilter !== 'all' ||
    semesterFilter !== 'all' ||
    levelFilter !== 'all' ||
    courseFilter !== 'all' ||
    statusFilter !== 'all' ||
    readinessFilter !== 'all';

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-900 via-slate-900 to-indigo-800 p-4 sm:p-5 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Award className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                የተማሪዎች ውጤት ማስቀመጫ (JSON & Excel መቀበያ)
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-indigo-100/90">
                ውጤቶችን በJSON ወይም በExcel/CSV ተቀብሎ በፕሮግራም (ድግሪ/ድፕሎማ)፣ ዓ/ም፣ ሰሚስተር፣ ደረጃ እና ኮርስ በየምድባቸው ያስቀምጣል፤ አማካይ እና GPA ያሰላል።
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setImportChannel('json');
                setParseResult(null);
                setExcludedRowNumbers({});
                setIsJsonModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-950 shadow-sm hover:bg-amber-300 transition cursor-pointer"
            >
              <FileJson className="h-4 w-4" />
              ውጤት JSON መቀበያ
            </button>
            <button
              type="button"
              onClick={() => {
                setImportChannel('excel');
                setParseResult(null);
                setExcludedRowNumbers({});
                setIsJsonModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-emerald-400 transition cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              ውጤት Excel መቀበያ
            </button>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs sm:text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/25 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              በእጅ ውጤት ጨምር
            </button>
            <button
              type="button"
              onClick={handleDownloadAllCoursesExcelTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 ring-1 ring-emerald-300/40 hover:bg-emerald-500/30 transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              የሁሉም ኮርሶች Excel ቅጽ ({readinessCounts.total})
            </button>
            <button
              type="button"
              onClick={() => {
                const targetCourses = filteredSlotsBeforeReadiness
                  .map((s) => s.courseRecord)
                  .filter((c): c is BibleSchoolCourseRecord => Boolean(c));
                const listToExport = targetCourses.length > 0 ? Array.from(new Map(targetCourses.map((c) => [c.id, c])).values()) : courses;
                if (listToExport.length === 0) {
                  downloadBibleSchoolGradesSampleJson('grouped', currentYear);
                } else {
                  downloadAllCoursesGradeTemplateJson(
                    listToExport,
                    students,
                    currentYear,
                    yearFilter !== 'all' ? yearFilter : currentYear
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/40 hover:bg-white/25 transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              የሁሉም ኮርሶች JSON ቅጽ ({readinessCounts.total})
            </button>
            <button
              type="button"
              disabled={grades.length === 0}
              onClick={() => exportBibleSchoolGradesJson(filteredGrades, currentYear)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-indigo-100 ring-1 ring-white/20 hover:bg-white/20 disabled:opacity-40 transition cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5" />
              JSON Export
            </button>
            <button
              type="button"
              disabled={grades.length === 0}
              onClick={() => void exportBibleSchoolGradesExcel(filteredGrades, currentYear)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/90 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40 transition cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel Export
            </button>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current/70 hover:text-current cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Cards (including All-Courses Readiness!) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-indigo-200 bg-white p-3 shadow-xs">
          <div className="text-[11px] font-medium text-indigo-700">የተዘጋጁ ኮርሶች</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-slate-900">{readinessCounts.total}</span>
            <span className="text-[11px] font-semibold text-emerald-700">
              ({readinessCounts.filled} ገብቷል)
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{
                width: `${readinessCounts.total > 0 ? Math.round((readinessCounts.filled / readinessCounts.total) * 100) : 0}%`
              }}
            />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="text-[11px] font-medium text-slate-500">ጠቅላላ ውጤቶች</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{stats.total}</div>
          <div className="text-[11px] text-slate-500">{stats.uniqueStudents} ተማሪ</div>
        </div>
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 shadow-xs">
          <div className="text-[11px] font-medium text-indigo-700">ድግሪ (Degree)</div>
          <div className="mt-1 text-xl font-bold text-indigo-900">
            {filteredSlotsBeforeReadiness.filter((s) => s.program === 'degree').length}
            <span className="ml-1 text-xs font-medium text-indigo-600">ኮርስ</span>
          </div>
          <div className="text-[11px] text-indigo-600/80">{stats.degreeCount} ውጤቶች</div>
        </div>
        <div className="rounded-xl border border-purple-100 bg-purple-50/50 p-3 shadow-xs">
          <div className="text-[11px] font-medium text-purple-700">ድፕሎማ (Diploma)</div>
          <div className="mt-1 text-xl font-bold text-purple-900">
            {filteredSlotsBeforeReadiness.filter((s) => s.program === 'diploma').length}
            <span className="ml-1 text-xs font-medium text-purple-600">ኮርስ</span>
          </div>
          <div className="text-[11px] text-purple-600/80">{stats.diplomaCount} ውጤቶች</div>
        </div>
        <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-3 shadow-xs">
          <div className="text-[11px] font-medium text-sky-700">አማካይ ውጤት</div>
          <div className="mt-1 text-xl font-bold text-sky-900">{stats.avg}%</div>
          <div className="text-[11px] text-sky-600/80">ከ 100 ነጥብ</div>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 shadow-xs">
          <div className="text-[11px] font-medium text-emerald-700">ያለፉ / የወደቁ</div>
          <div className="mt-1 text-xl font-bold text-emerald-800">
            {stats.passed}
            <span className="ml-1 text-sm font-semibold text-rose-600">/ {stats.failed}</span>
          </div>
          <div className="text-[11px] text-slate-600">ያልተሟላ: {stats.incomplete}</div>
        </div>
      </div>

      {/* Filters & View Mode Switcher */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* View mode tabs */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              በምድብ / ኮርስ ({groupedSections.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('student')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'student'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              በተማሪ / GPA ({studentTranscripts.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              ሙሉ ሠንጠረዥ ({filteredGrades.length})
            </button>
          </div>

          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ተማሪ፣ ኮርስ፣ መምህር፣ ኮድ ወይም ፊደል ፈልግ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs sm:text-sm focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {/* Category Filters */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value as 'all' | BibleSchoolProgram)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:outline-none"
          >
            <option value="all">ሁሉም ፕሮግራም</option>
            <option value="degree">ድግሪ (Degree)</option>
            <option value="diploma">ድፕሎማ (Diploma)</option>
          </select>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:outline-none"
          >
            <option value="all">ሁሉም ዓ/ም</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y} ዓ/ም
              </option>
            ))}
          </select>

          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value as 'all' | BibleSchoolSemesterKey)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:outline-none"
          >
            <option value="all">ሁሉም ሰሚስተር</option>
            <option value="sem1">1ኛ ሰሚስተር</option>
            <option value="sem2">2ኛ ሰሚስተር</option>
            <option value="summer">ክረምት / ልዩ</option>
          </select>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:outline-none"
          >
            <option value="all">ሁሉም ደረጃ</option>
            {availableLevels.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:outline-none"
          >
            <option value="all">ሁሉም ኮርሶች</option>
            {availableCourses.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="flex gap-1.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:outline-none"
            >
              <option value="all">ሁሉም ሁኔታ</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="ማጣሪያ አጽዳ"
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Readiness Filter Bar for Grouped View */}
        {viewMode === 'grouped' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReadinessFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  readinessFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                ሁሉም ኮርሶች ({readinessCounts.total})
              </button>
              <button
                type="button"
                onClick={() => setReadinessFilter('ready_empty')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  readinessFilter === 'ready_empty'
                    ? 'bg-amber-500 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                ውጤት ለመቀበል ዝግጁ ({readinessCounts.empty})
              </button>
              <button
                type="button"
                onClick={() => setReadinessFilter('has_grades')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  readinessFilter === 'has_grades'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                }`}
              >
                ውጤት የተሞላላቸው ({readinessCounts.filled})
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setCollapsedGroups({});
                  const allExp: Record<string, boolean> = {};
                  groupedSections.forEach((g) => {
                    if (g.items.length === 0) allExp[g.key] = true;
                  });
                  setExpandedEmptyGroups(allExp);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                ሁሉንም ክፈት
              </button>
              <button
                type="button"
                onClick={() => {
                  const allCol: Record<string, boolean> = {};
                  groupedSections.forEach((g) => {
                    if (g.items.length > 0) allCol[g.key] = true;
                  });
                  setCollapsedGroups(allCol);
                  setExpandedEmptyGroups({});
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                ሁሉንም ሰብስብ
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      {viewMode === 'grouped' ? (
        groupedSections.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {courses.length === 0 && grades.length === 0
                ? 'እስካሁን የተመዘገበ ኮርስ ወይም ውጤት የለም።'
                : 'ከማጣሪያው ጋር የሚዛመድ ኮርስ ወይም ውጤት አልተገኘም።'}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  ሁሉንም ማጣሪያዎች አጽዳ
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsJsonModalOpen(true)}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                በJSON ውጤት ጫን
              </button>
            </div>
          </div>
        ) : (
          /* VIEW 1: ALL COURSES READY-TO-RECEIVE & GROUPED BY CATEGORY */
          <div className="space-y-2.5">
            {grades.length === 0 && (
              <div className="flex flex-col gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <Layers className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
                  <span>
                    <strong>ሁሉም {allCourseSlots.length} የትምህርት ዓይነቶች የተማሪዎችን ውጤት ለመቀበል ዝግጁ ናቸው።</strong>{' '}
                    በየትኛውም ኮርስ ላይ <strong>«JSON ጫን»</strong> ወይም <strong>«ቅጽ»</strong> በመጫን ውጤቶችን በቀጥታ ማስገባት ይችላሉ።
                  </span>
                </div>
              </div>
            )}

            {groupedSections.map((group) => {
              const isEmpty = group.items.length === 0;
              const isCollapsed = isEmpty
                ? !expandedEmptyGroups[group.key]
                : Boolean(collapsedGroups[group.key]);

              return (
                <div
                  key={group.key}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition ${
                    isEmpty ? 'border-slate-200 hover:border-indigo-300' : 'border-emerald-200/80'
                  }`}
                >
                  <div
                    className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                      !isCollapsed ? 'border-b border-slate-200' : ''
                    } ${isEmpty ? 'bg-slate-50/60' : 'bg-emerald-50/40'}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isEmpty) {
                          setExpandedEmptyGroups((prev) => ({
                            ...prev,
                            [group.key]: !prev[group.key]
                          }));
                        } else {
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [group.key]: !prev[group.key]
                          }));
                        }
                      }}
                      className="flex items-start gap-2.5 text-left cursor-pointer min-w-0 flex-1"
                    >
                      <span className="mt-0.5 text-slate-500 shrink-0">
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              group.program === 'diploma'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            {group.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'}
                          </span>
                          <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {group.academicYear} ዓ/ም · {getSemesterLabelAm(group.semester)}
                          </span>
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            {group.yearLevel}
                          </span>
                          {isEmpty ? (
                            <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              ዝግጁ · ውጤት አልገባም
                            </span>
                          ) : group.readiness === 'partial' ? (
                            <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                              በመሞላት ላይ ({group.items.length}/{group.enrolledStudentCount})
                            </span>
                          ) : (
                            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              ውጤት ገብቷል ({group.items.length})
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold text-slate-900">
                          <BookOpen
                            className={`h-4 w-4 shrink-0 ${isEmpty ? 'text-slate-400' : 'text-indigo-600'}`}
                          />
                          {group.courseCode && (
                            <span className="font-mono text-xs text-indigo-700">
                              {group.courseCode}
                            </span>
                          )}
                          <span>{group.courseTitle}</span>
                          <span className="text-xs font-medium text-slate-500">
                            ({group.creditHours ?? 3} ክሬዲት)
                          </span>
                          {group.instructorName && (
                            <span className="text-xs font-medium text-slate-600">
                              · መምህር: {group.instructorName}
                            </span>
                          )}
                        </div>
                        {group.enrolledStudentCount !== undefined && isEmpty && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            የተመዘገቡ ተማሪዎች: {group.enrolledStudentCount}
                            {group.schedule ? ` · መርሐግብር: ${group.schedule}` : ''}
                            {group.historicalGradedCount !== undefined && group.historicalGradedCount > 0
                              ? ` · ቀደም ሲል የተመዘገበ: ${group.historicalGradedCount}/${group.enrolledStudentCount}`
                              : ''}
                          </div>
                        )}
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-0 shrink-0">
                      {!isEmpty && (
                        <>
                          <span className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700">
                            <Users className="inline h-3 w-3 mr-1" />
                            {group.items.length}
                          </span>
                          <span className="rounded-lg bg-sky-50 border border-sky-200 px-2 py-1 text-[11px] font-bold text-sky-800">
                            አማካይ {group.avg}%
                          </span>
                          <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                            አልፏል {group.passed}
                          </span>
                          {group.failed > 0 && (
                            <span className="rounded-lg bg-rose-50 border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700">
                              ወድቋል {group.failed}
                            </span>
                          )}
                          {group.incomplete > 0 && (
                            <span className="rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-semibold text-amber-700">
                              ያልተሟላ {group.incomplete}
                            </span>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => openJsonModalForSlot(group, false)}
                        title="ለዚህ ኮርስ JSON ውጤት ጫን"
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                      >
                        <Upload className="h-3 w-3" />
                        JSON ጫን
                      </button>

                      <button
                        type="button"
                        onClick={() => openJsonModalForSlot(group, false, 'excel')}
                        title="ለዚህ ኮርስ Excel/CSV ውጤት ጫን"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <FileSpreadsheet className="h-3 w-3" />
                        Excel ጫን
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const courseForTpl: BibleSchoolCourseRecord = group.courseRecord || {
                            id: 0,
                            title: group.courseTitle,
                            courseCode: group.courseCode,
                            program: group.program,
                            yearLevel: group.yearLevel,
                            academicYear: group.academicYear,
                            semester: group.semester,
                            creditHours: group.creditHours,
                            instructorName: group.instructorName,
                            assessmentSummary: group.assessmentSummary,
                            status: 'ንቁ'
                          };
                          void downloadCourseGradeTemplateExcel(
                            courseForTpl,
                            group.program,
                            students,
                            currentYear
                          );
                        }}
                        title="የዚህን ኮርስ የExcel ቅጽ አውርድ"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        Excel ቅጽ
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          openAddModal({
                            courseId: group.courseRecord?.id,
                            program: group.program,
                            academicYear: group.academicYear,
                            semester: group.semester,
                            yearLevel: group.yearLevel,
                            courseCode: group.courseCode || '',
                            courseTitle: group.courseTitle,
                            creditHours: String(group.creditHours ?? 3),
                            instructorName: group.instructorName || ''
                          })
                        }
                        title="በዚህ ምድብ ተማሪ ጨምር"
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                      >
                        + ውጤት
                      </button>

                      {!isEmpty &&
                        (confirmDeleteGroupKey === group.key ? (
                          <div className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2 py-1">
                            <span className="text-[11px] font-semibold text-rose-700">ይሰረዝ?</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteGroup(group.key)}
                              className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                            >
                              አዎ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGroupKey(null)}
                              className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 border cursor-pointer"
                            >
                              አይ
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGroupKey(group.key)}
                            title="የዚህን ምድብ ውጤቶች ሰርዝ"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>

                  {!isCollapsed && isEmpty && (
                    <div className="flex flex-col gap-3 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1 text-xs text-slate-600">
                        <div className="font-semibold text-slate-800">
                          ይህ ኮርስ የተማሪዎችን ውጤት ለመቀበል ሙሉ በሙሉ ዝግጁ ነው።
                        </div>
                        {group.assessmentSummary && (
                          <div>
                            <span className="font-medium text-slate-700">ምዘና:</span>{' '}
                            {group.assessmentSummary}
                          </div>
                        )}
                        {group.schedule && (
                          <div>
                            <span className="font-medium text-slate-700">መርሐግብር:</span>{' '}
                            {group.schedule}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const courseForTpl: BibleSchoolCourseRecord = group.courseRecord || {
                              id: 0,
                              title: group.courseTitle,
                              courseCode: group.courseCode,
                              program: group.program,
                              yearLevel: group.yearLevel,
                              academicYear: group.academicYear,
                              semester: group.semester,
                              creditHours: group.creditHours,
                              instructorName: group.instructorName,
                              assessmentSummary: group.assessmentSummary,
                              status: 'ንቁ'
                            };
                            downloadCourseGradeTemplateJson(
                              courseForTpl,
                              group.program,
                              students,
                              currentYear
                            );
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          JSON ቅጽ አውርድ
                        </button>
                        <button
                          type="button"
                          onClick={() => openJsonModalForSlot(group, true, 'json')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 cursor-pointer"
                        >
                          <FileJson className="h-3.5 w-3.5" />
                          የኮርሱን JSON ቅጽ በአርታኢ ክፈት
                        </button>
                      </div>
                    </div>
                  )}

                  {!isCollapsed && !isEmpty && (
                    <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
                          <th className="px-3 py-2 w-10">#</th>
                          <th className="px-3 py-2">መለያ</th>
                          <th className="px-3 py-2">የተማሪ ስም</th>
                          <th className="px-3 py-2 text-center">ጾታ</th>
                          <th className="px-3 py-2 text-right">ተከታታይ</th>
                          <th className="px-3 py-2 text-right">ሚድ</th>
                          <th className="px-3 py-2 text-right">አሳይመንት</th>
                          <th className="px-3 py-2 text-right">መገኘት</th>
                          <th className="px-3 py-2 text-right">ፋይናል</th>
                          <th className="px-3 py-2 text-right">ጠቅላላ</th>
                          <th className="px-3 py-2 text-center">ፊደል</th>
                          <th className="px-3 py-2 text-center">GP</th>
                          <th className="px-3 py-2">ሁኔታ</th>
                          <th className="px-3 py-2 text-right">ድርጊት</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {group.items.map((g, idx) => (
                          <tr key={g.id} className="hover:bg-indigo-50/30 transition-colors">
                            <td className={`${cellPad} text-slate-400`}>{idx + 1}</td>
                            <td className={`${cellPad} font-mono text-slate-600`}>
                              {g.studentCode || '—'}
                            </td>
                            <td className={`${cellPad} font-semibold text-slate-900`}>
                              {g.studentName}
                              {g.remarks && (
                                <div className="text-[11px] font-normal text-slate-500 truncate max-w-[200px]">
                                  {g.remarks}
                                </div>
                              )}
                            </td>
                            <td className={`${cellPad} text-center text-slate-600`}>
                              {g.gender || '—'}
                            </td>
                            <td className={`${cellPad} text-right text-slate-600`}>
                              {formatOptionalScore(g.continuousAssessment)}
                            </td>
                            <td className={`${cellPad} text-right text-slate-600`}>
                              {formatOptionalScore(g.midExam)}
                            </td>
                            <td className={`${cellPad} text-right text-slate-600`}>
                              {formatOptionalScore(g.assignmentScore)}
                            </td>
                            <td className={`${cellPad} text-right text-slate-600`}>
                              {formatOptionalScore(g.attendanceScore)}
                            </td>
                            <td className={`${cellPad} text-right text-slate-600`}>
                              {formatOptionalScore(g.finalExam)}
                            </td>
                            <td className={`${cellPad} text-right font-bold text-slate-900`}>
                              {g.totalScore}
                            </td>
                            <td className={`${cellPad} text-center`}>
                              <span
                                className={`inline-block min-w-[30px] rounded-md px-1.5 py-0.5 text-[11px] font-bold ${getLetterBadgeClass(
                                  g.letterGrade
                                )}`}
                              >
                                {g.letterGrade}
                              </span>
                            </td>
                            <td className={`${cellPad} text-center font-semibold text-slate-700`}>
                              {(g.gradePoint ?? letterGradeToPoint(g.letterGrade)).toFixed(2)}
                            </td>
                            <td className={cellPad}>
                              <span
                                className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(
                                  g.status
                                )}`}
                              >
                                {g.status}
                              </span>
                            </td>
                            <td className={`${cellPad} text-right`}>
                              {confirmDeleteGradeId === g.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteGrade(g.id)}
                                    className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                                  >
                                    ሰርዝ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteGradeId(null)}
                                    className="rounded border bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 cursor-pointer"
                                  >
                                    ተው
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(g)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                                    title="አስተካክል"
                                  >
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteGradeId(g.id)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    title="ሰርዝ"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        )
      ) : filteredGrades.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/30 p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            {grades.length === 0
              ? 'እስካሁን ውጤት አልገባም — በ«በምድብ / ኮርስ» ክፍል ሁሉም ኮርሶች ውጤት ለመቀበል ዝግጁ ናቸው።'
              : 'ከማጣሪያው ጋር የሚዛመድ ውጤት አልተገኘም።'}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className="rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 cursor-pointer"
            >
              ሁሉንም የተዘጋጁ ኮርሶች አሳይ
            </button>
            <button
              type="button"
              onClick={() => setIsJsonModalOpen(true)}
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              በJSON ውጤት ጫን
            </button>
          </div>
        </div>
      ) : viewMode === 'student' ? (
        /* VIEW 2: BY STUDENT TRANSCRIPT / GPA */
        <div className="space-y-2.5">
          {studentTranscripts.map((st) => {
            const isExpanded = Boolean(expandedStudents[st.key]);
            return (
              <div
                key={st.key}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedStudents((prev) => ({ ...prev, [st.key]: !prev[st.key] }))
                  }
                  className="flex w-full flex-col gap-2 px-4 py-3 text-left hover:bg-slate-50 transition sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-slate-400">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{st.studentName}</span>
                        {st.studentCode && (
                          <span className="font-mono text-xs text-slate-500">#{st.studentCode}</span>
                        )}
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            st.program === 'diploma'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}
                        >
                          {st.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'}
                        </span>
                        <span className="text-xs text-slate-500">{st.yearLevel}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {st.items.length} ኮርሶች · ጠቅላላ ክሬዲት: {st.totalCredits} · ያለፈው ክሬዲት: {st.earnedCredits}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-7 sm:pl-0">
                    <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-1 text-center">
                      <div className="text-[10px] font-semibold text-sky-700">አማካይ</div>
                      <div className="text-sm font-bold text-sky-900">{st.averageScore}%</div>
                    </div>
                    <div className="rounded-xl bg-indigo-600 px-3 py-1 text-center text-white">
                      <div className="text-[10px] font-medium text-indigo-100">GPA / 4.0</div>
                      <div className="text-sm font-bold">{st.gpa.toFixed(2)}</div>
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="overflow-x-auto border-t border-slate-200 bg-slate-50/40">
                    <table className="w-full min-w-[680px] text-left border-collapse">
                      <thead>
                        <tr className="text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
                          <th className="px-3 py-2">ዓ/ም & ሰሚስተር</th>
                          <th className="px-3 py-2">ኮድ</th>
                          <th className="px-3 py-2">የኮርስ ስም</th>
                          <th className="px-3 py-2 text-center">ክሬዲት</th>
                          <th className="px-3 py-2 text-right">ጠቅላላ</th>
                          <th className="px-3 py-2 text-center">ፊደል</th>
                          <th className="px-3 py-2 text-center">GP</th>
                          <th className="px-3 py-2">ሁኔታ</th>
                          <th className="px-3 py-2 text-right">አስተካክል</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {st.items.map((g) => (
                          <tr key={g.id} className="hover:bg-indigo-50/30">
                            <td className={`${cellPad} text-slate-600`}>
                              {g.academicYear} · {getSemesterLabelAm(g.semester)}
                            </td>
                            <td className={`${cellPad} font-mono text-slate-600`}>
                              {g.courseCode || '—'}
                            </td>
                            <td className={`${cellPad} font-semibold text-slate-900`}>
                              {g.courseTitle}
                            </td>
                            <td className={`${cellPad} text-center text-slate-600`}>
                              {g.creditHours ?? 3}
                            </td>
                            <td className={`${cellPad} text-right font-bold text-slate-900`}>
                              {g.totalScore}
                            </td>
                            <td className={`${cellPad} text-center`}>
                              <span
                                className={`inline-block min-w-[30px] rounded-md px-1.5 py-0.5 text-[11px] font-bold ${getLetterBadgeClass(
                                  g.letterGrade
                                )}`}
                              >
                                {g.letterGrade}
                              </span>
                            </td>
                            <td className={`${cellPad} text-center font-semibold text-slate-700`}>
                              {(g.gradePoint ?? letterGradeToPoint(g.letterGrade)).toFixed(2)}
                            </td>
                            <td className={cellPad}>
                              <span
                                className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(
                                  g.status
                                )}`}
                              >
                                {g.status}
                              </span>
                            </td>
                            <td className={`${cellPad} text-right`}>
                              <button
                                type="button"
                                onClick={() => openEditModal(g)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* VIEW 3: ALL FLAT TABLE */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
                  <th className="px-3 py-2.5 w-10">#</th>
                  <th className="px-3 py-2.5">ተማሪ</th>
                  <th className="px-3 py-2.5">ፕሮግራም & ደረጃ</th>
                  <th className="px-3 py-2.5">ዓ/ም & ሰሚስተር</th>
                  <th className="px-3 py-2.5">ኮርስ</th>
                  <th className="px-3 py-2.5 text-center">ክሬዲት</th>
                  <th className="px-3 py-2.5 text-right">ጠቅላላ</th>
                  <th className="px-3 py-2.5 text-center">ፊደል</th>
                  <th className="px-3 py-2.5 text-center">GP</th>
                  <th className="px-3 py-2.5">ሁኔታ</th>
                  <th className="px-3 py-2.5 text-right">ድርጊት</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrades.map((g, idx) => (
                  <tr key={g.id} className="hover:bg-indigo-50/30 transition-colors">
                    <td className={`${cellPad} text-slate-400`}>{idx + 1}</td>
                    <td className={cellPad}>
                      <div className="font-semibold text-slate-900">{g.studentName}</div>
                      {g.studentCode && (
                        <div className="font-mono text-[11px] text-slate-500">{g.studentCode}</div>
                      )}
                    </td>
                    <td className={cellPad}>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          g.program === 'diploma'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {g.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'}
                      </span>
                      <div className="mt-0.5 text-[11px] text-slate-600">{g.yearLevel}</div>
                    </td>
                    <td className={`${cellPad} text-slate-600`}>
                      <div>{g.academicYear} ዓ/ም</div>
                      <div className="text-[11px]">{getSemesterLabelAm(g.semester)}</div>
                    </td>
                    <td className={cellPad}>
                      <div className="font-semibold text-slate-800">{g.courseTitle}</div>
                      <div className="text-[11px] text-slate-500">
                        {g.courseCode || ''}
                        {g.instructorName ? ` · ${g.instructorName}` : ''}
                      </div>
                    </td>
                    <td className={`${cellPad} text-center text-slate-600`}>
                      {g.creditHours ?? 3}
                    </td>
                    <td className={`${cellPad} text-right font-bold text-slate-900`}>
                      {g.totalScore}
                    </td>
                    <td className={`${cellPad} text-center`}>
                      <span
                        className={`inline-block min-w-[30px] rounded-md px-1.5 py-0.5 text-[11px] font-bold ${getLetterBadgeClass(
                          g.letterGrade
                        )}`}
                      >
                        {g.letterGrade}
                      </span>
                    </td>
                    <td className={`${cellPad} text-center font-semibold text-slate-700`}>
                      {(g.gradePoint ?? letterGradeToPoint(g.letterGrade)).toFixed(2)}
                    </td>
                    <td className={cellPad}>
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(
                          g.status
                        )}`}
                      >
                        {g.status}
                      </span>
                    </td>
                    <td className={`${cellPad} text-right`}>
                      {confirmDeleteGradeId === g.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteGrade(g.id)}
                            className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                          >
                            ሰርዝ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGradeId(null)}
                            className="rounded border bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 cursor-pointer"
                          >
                            ተው
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(g)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGradeId(g.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* UNIFIED JSON & EXCEL RECEIVER MODAL */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                {importChannel === 'excel' ? (
                  <FileSpreadsheet className="h-5 w-5 text-emerald-400" />
                ) : (
                  <FileJson className="h-5 w-5 text-amber-400" />
                )}
                <div>
                  <h3 className="text-sm sm:text-base font-bold">
                    {importChannel === 'excel'
                      ? 'የተማሪዎች ውጤት Excel / CSV መቀበያ'
                      : 'የተማሪዎች ውጤት JSON መቀበያ'}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {importChannel === 'excel'
                      ? '.xlsx, .xls, .csv ወይም .tsv ፋይል (አንድ ወይም ብዙ Sheet) በአማርኛም ሆነ በእንግሊዝኛ ዓምዶች ይደገፋል'
                      : 'Flat Array፣ Wrapped Object ወይም በኮርስ የተመደበ Nested JSON ይደገፋል (በአማርኛም ሆነ በእንግሊዝኛ)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsJsonModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Channel Switcher Bar */}
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-5 py-2">
              <button
                type="button"
                onClick={() => {
                  setImportChannel('excel');
                  setParseResult(null);
                  setExcludedRowNumbers({});
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  importChannel === 'excel'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Excel / CSV መቀበያ
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportChannel('json');
                  setParseResult(null);
                  setExcludedRowNumbers({});
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  importChannel === 'json'
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                }`}
              >
                <FileJson className="h-3.5 w-3.5" />
                JSON መቀበያ
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Default fallback metadata */}
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-indigo-900">
                  ነባሪ ምድብ መረጃ (በፋይሉ ውስጥ ካልተገለጸ የሚያገለግል)
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">ፕሮግራም</label>
                    <select
                      value={importDefaults.program}
                      onChange={(e) => {
                        const next = { ...importDefaults, program: e.target.value as BibleSchoolProgram };
                        setImportDefaults(next);
                        if (importChannel === 'excel' && excelSheets.length > 0) {
                          runExcelPreview(excelSheets, selectedSheetNames, next);
                        } else if (importChannel === 'json' && jsonText.trim()) {
                          runJsonPreview(jsonText, next);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="degree">ድግሪ (Degree)</option>
                      <option value="diploma">ድፕሎማ (Diploma)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">ዓ/ም</label>
                    <input
                      type="text"
                      value={importDefaults.academicYear}
                      onChange={(e) => {
                        const next = { ...importDefaults, academicYear: e.target.value };
                        setImportDefaults(next);
                        if (importChannel === 'excel' && excelSheets.length > 0) {
                          runExcelPreview(excelSheets, selectedSheetNames, next);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">ሰሚስተር</label>
                    <select
                      value={importDefaults.semester}
                      onChange={(e) => {
                        const next = { ...importDefaults, semester: e.target.value as BibleSchoolSemesterKey };
                        setImportDefaults(next);
                        if (importChannel === 'excel' && excelSheets.length > 0) {
                          runExcelPreview(excelSheets, selectedSheetNames, next);
                        } else if (importChannel === 'json' && jsonText.trim()) {
                          runJsonPreview(jsonText, next);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="sem1">1ኛ ሰሚስተር</option>
                      <option value="sem2">2ኛ ሰሚስተር</option>
                      <option value="summer">ክረምት / ልዩ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">ደረጃ</label>
                    <select
                      value={importDefaults.yearLevel}
                      onChange={(e) => {
                        const next = { ...importDefaults, yearLevel: e.target.value };
                        setImportDefaults(next);
                        if (importChannel === 'excel' && excelSheets.length > 0) {
                          runExcelPreview(excelSheets, selectedSheetNames, next);
                        } else if (importChannel === 'json' && jsonText.trim()) {
                          runJsonPreview(jsonText, next);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {YEAR_LEVEL_OPTIONS.map((yl) => (
                        <option key={yl} value={yl}>
                          {yl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">ኮርስ ኮድ (አማራጭ)</label>
                    <input
                      type="text"
                      value={importDefaults.courseCode || ''}
                      onChange={(e) => setImportDefaults((p) => ({ ...p, courseCode: e.target.value }))}
                      placeholder="BIB101"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">የኮርስ ስም (አማራጭ)</label>
                    <input
                      type="text"
                      value={importDefaults.courseTitle || ''}
                      onChange={(e) => setImportDefaults((p) => ({ ...p, courseTitle: e.target.value }))}
                      placeholder="የብሉይ ኪዳን መግቢያ"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">መምህር (አማራጭ)</label>
                    <input
                      type="text"
                      value={importDefaults.instructorName || ''}
                      onChange={(e) => setImportDefaults((p) => ({ ...p, instructorName: e.target.value }))}
                      placeholder="የመምህር ስም"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">ማስገቢያ ሁኔታ</label>
                    <select
                      value={importMode}
                      onChange={(e) => setImportMode(e.target.value as ImportMode)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-800"
                    >
                      <option value="update_existing">ያለውን አሻሽል / አዲስ ጨምር</option>
                      <option value="skip_duplicates">ተደጋጋሚውን ዝለል</option>
                      <option value="replace_course">የሚገቡትን ኮርስ ምድቦች ተካ</option>
                      <option value="replace_all">ሁሉንም ነባር ውጤቶች ተካ</option>
                    </select>
                  </div>
                </div>
              </div>

              {importChannel === 'excel' ? (
                /* EXCEL / CSV CHANNEL */
                <div className="space-y-3">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) void handleExcelFileSelected(file);
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                      isDraggingFile
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-emerald-300 bg-emerald-50/40 hover:border-emerald-500'
                    }`}
                  >
                    <input
                      ref={excelFileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleExcelFileSelected(f);
                        e.target.value = '';
                      }}
                    />
                    <FileSpreadsheet className="h-9 w-9 text-emerald-600 mb-2" />
                    <div className="text-xs sm:text-sm font-bold text-slate-800">
                      የኤክሴል (.xlsx / .xls) ወይም .csv ፋይል እዚህ ይጎትቱ ወይም ይምረጡ
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 max-w-lg">
                      የአማርኛም ሆነ የእንግሊዝኛ ዓምድ ስሞችን (የተማሪ ስም፣ ኮርስ፣ ተከታታይ፣ ሚድ፣ አሳይመንት፣ መገኘት፣ ፋይናል፣ ጠቅላላ፣ ፊደል፣ ሁኔታ) ራስ-ሰር ያነባል።
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => excelFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Excel / CSV ፋይል ምረጥ
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadAllCoursesExcelTemplate}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        የሁሉም ኮርሶች Excel ቅጽ አውርድ
                      </button>
                      {importDefaults.courseTitle && (
                        <button
                          type="button"
                          onClick={() =>
                            void downloadCourseGradeTemplateExcel(
                              {
                                id: 0,
                                title: importDefaults.courseTitle || 'ኮርስ',
                                courseCode: importDefaults.courseCode,
                                program: importDefaults.program,
                                yearLevel: importDefaults.yearLevel,
                                academicYear: importDefaults.academicYear,
                                semester: importDefaults.semester,
                                creditHours: importDefaults.creditHours,
                                instructorName: importDefaults.instructorName,
                                status: 'ንቁ'
                              },
                              importDefaults.program,
                              students,
                              currentYear
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          የ«{importDefaults.courseTitle}» Excel ቅጽ
                        </button>
                      )}
                    </div>
                    {excelFileName && (
                      <div className="mt-2.5 text-xs font-medium text-emerald-800">
                        የተመረጠ ፋይል: <span className="font-mono font-bold">{excelFileName}</span>
                      </div>
                    )}
                  </div>

                  {/* Multi-sheet selector */}
                  {excelSheets.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-slate-800">
                          የኤክሴል Sheet ምርጫ ({selectedSheetNames.length} / {excelSheets.length} ተመርጧል)
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const all = excelSheets.map((s) => s.name);
                              setSelectedSheetNames(all);
                              runExcelPreview(excelSheets, all);
                            }}
                            className="text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                          >
                            ሁሉንም ምረጥ
                          </button>
                          <button
                            type="button"
                            onClick={() => runExcelPreview(excelSheets, selectedSheetNames)}
                            className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
                          >
                            ዳግም መርምር
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {excelSheets.map((sh) => {
                          const checked = selectedSheetNames.includes(sh.name);
                          return (
                            <label
                              key={sh.name}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs cursor-pointer transition ${
                                checked
                                  ? 'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold'
                                  : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? selectedSheetNames.filter((n) => n !== sh.name)
                                    : [...selectedSheetNames, sh.name];
                                  setSelectedSheetNames(next);
                                  runExcelPreview(excelSheets, next);
                                }}
                              />
                              <span>{sh.name}</span>
                              <span className="text-[10px] opacity-70">({sh.rows.length} ረድፍ)</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* JSON CHANNEL */
                <>
                  {/* Drop zone + Sample buttons */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) void handleJsonFileSelected(file);
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
                      isDraggingFile
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-slate-300 bg-slate-50 hover:border-indigo-400'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleJsonFileSelected(f);
                        e.target.value = '';
                      }}
                    />
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-800 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        .json ፋይል ምረጥ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const txt = getBibleSchoolGradesSampleJsonText('grouped', importDefaults.academicYear);
                          setJsonText(txt);
                          setJsonFileName('sample_grouped.json');
                          runJsonPreview(txt, importDefaults, 'sample_grouped.json');
                        }}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        በኮርስ የተመደበ ናሙና ጫን
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const txt = getBibleSchoolGradesSampleJsonText('flat', importDefaults.academicYear);
                          setJsonText(txt);
                          setJsonFileName('sample_flat.json');
                          runJsonPreview(txt, importDefaults, 'sample_flat.json');
                        }}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        ቀላል Array ናሙና ጫን
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBibleSchoolGradesSampleJson('grouped', importDefaults.academicYear)}
                        className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        ናሙና አውርድ
                      </button>
                    </div>
                    {jsonFileName && (
                      <div className="mt-2 text-xs font-medium text-indigo-700">
                        የተመረጠ ፋይል: <span className="font-mono">{jsonFileName}</span>
                      </div>
                    )}
                  </div>

                  {/* Paste JSON textarea */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700">
                        ወይም የJSON ውሂብ እዚህ ይለጥፉ:
                      </label>
                      <button
                        type="button"
                        onClick={() => runJsonPreview(jsonText)}
                        className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                      >
                        JSON መርምርና አሳይ (Preview)
                      </button>
                    </div>
                    <textarea
                      rows={7}
                      value={jsonText}
                      onChange={(e) => setJsonText(e.target.value)}
                      placeholder='[ { "studentName": "አበበ ከበደ", "program": "degree", "courseTitle": "የብሉይ ኪዳን መግቢያ", "totalScore": 87 } ]'
                      className="w-full rounded-xl border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {/* Parse Error */}
              {parseResult?.error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{parseResult.error}</span>
                </div>
              )}

              {/* Warnings */}
              {parseResult && parseResult.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                  {parseResult.warnings.map((w, i) => (
                    <div key={i}>• {w}</div>
                  ))}
                </div>
              )}

              {/* Grouped Preview */}
              {parseResult && parseResult.candidates.length > 0 && (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs sm:text-sm font-bold text-emerald-900">
                      <CheckCircle2 className="inline h-4 w-4 mr-1 text-emerald-600" />
                      {parseResult.candidates.length} ውጤቶች በ{parseResult.groups.length} ምድቦች ተገኝተዋል
                      <span className="ml-2 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 border">
                        ቅርጽ: {parseResult.detectedFormat}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-700">
                      የተመረጡ: {parseResult.candidates.filter((c) => !excludedRowNumbers[c.rowNumber]).length} /{' '}
                      {parseResult.candidates.length}
                    </div>
                  </div>

                  {/* Category chips */}
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {parseResult.groups.map((grp) => (
                      <div
                        key={grp.categoryKey}
                        className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              grp.program === 'diploma'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            {grp.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {grp.academicYear} · {getSemesterLabelAm(grp.semester)} · {grp.yearLevel}
                          </span>
                        </div>
                        <div className="mt-1 font-bold text-slate-900 truncate">
                          {grp.courseCode ? `${grp.courseCode} — ` : ''}
                          {grp.courseTitle}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          {grp.count} ተማሪ · አማካይ {grp.averageScore}%
                          {grp.instructorName ? ` · ${grp.instructorName}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Row preview table */}
                  <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[680px] text-left text-xs border-collapse">
                      <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-2.5 py-2 w-8">✓</th>
                          <th className="px-2.5 py-2">ተማሪ</th>
                          <th className="px-2.5 py-2">ምድብ</th>
                          <th className="px-2.5 py-2">ኮርስ</th>
                          <th className="px-2.5 py-2 text-right">ውጤት</th>
                          <th className="px-2.5 py-2 text-center">ፊደል</th>
                          <th className="px-2.5 py-2">ሁኔታ</th>
                          <th className="px-2.5 py-2">ማስታወሻ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parseResult.candidates.map((c) => {
                          const checked = !excludedRowNumbers[c.rowNumber];
                          return (
                            <tr
                              key={c.rowNumber}
                              className={checked ? 'bg-white' : 'bg-slate-50 opacity-50'}
                            >
                              <td className="px-2.5 py-1.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setExcludedRowNumbers((prev) => ({
                                      ...prev,
                                      [c.rowNumber]: !prev[c.rowNumber]
                                    }))
                                  }
                                />
                              </td>
                              <td className="px-2.5 py-1.5 font-semibold text-slate-900">
                                {c.record.studentName}
                                {c.matchedExistingId && (
                                  <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[10px] text-amber-800">
                                    ነባር
                                  </span>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-600">
                                {c.record.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'} · {c.record.yearLevel}
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-700">{c.record.courseTitle}</td>
                              <td className="px-2.5 py-1.5 text-right font-bold">{c.record.totalScore}</td>
                              <td className="px-2.5 py-1.5 text-center">
                                <span
                                  className={`inline-block min-w-[26px] rounded px-1 py-0.5 text-[10px] font-bold ${getLetterBadgeClass(
                                    c.record.letterGrade
                                  )}`}
                                >
                                  {c.record.letterGrade}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5">
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClass(
                                    c.record.status
                                  )}`}
                                >
                                  {c.record.status}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-[10px] text-slate-500">
                                {c.warnings.join(' · ') || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setIsJsonModalOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ዝጋ
              </button>
              <button
                type="button"
                disabled={
                  !parseResult ||
                  parseResult.candidates.filter((c) => !excludedRowNumbers[c.rowNumber]).length === 0
                }
                onClick={handleConfirmJsonImport}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                ውጤቶቹን በየምድባቸው አስቀምጥ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT SINGLE GRADE MODAL */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-xs">
          <form
            onSubmit={handleSaveSingleGrade}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-indigo-900 px-5 py-3.5 text-white">
              <h3 className="text-sm sm:text-base font-bold">
                {formState.id ? 'የተማሪ ውጤት አስተካክል' : 'አዲስ የተማሪ ውጤት መዝግብ'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="rounded-lg p-1 text-indigo-200 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {formError}
                </div>
              )}

              {/* Quick pick from existing students / courses */}
              {(students.length > 0 || courses.length > 0) && (
                <div className="grid gap-2 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  {students.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        ከነባር ተማሪዎች ምረጥ (አማራጭ)
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const s = students.find((x) => String(x.id) === e.target.value);
                          if (!s) return;
                          setFormState((p) => ({
                            ...p,
                            studentId: s.id,
                            studentCode: s.studentCode || p.studentCode,
                            studentName: s.name,
                            gender: s.gender || p.gender,
                            program: s.program || p.program,
                            yearLevel: s.yearLevel || p.yearLevel,
                            academicYear: s.academicYear || p.academicYear,
                            semester: s.semester || p.semester,
                            studyMode: s.studyMode || p.studyMode
                          }));
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">-- ተማሪ ይምረጡ --</option>
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'} · {s.yearLevel})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {courses.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                        ከነባር ኮርሶች ምረጥ (አማራጭ)
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const c = courses.find((x) => String(x.id) === e.target.value);
                          if (!c) return;
                          setFormState((p) => ({
                            ...p,
                            courseId: c.id,
                            courseCode: c.courseCode || p.courseCode,
                            courseTitle: c.title,
                            creditHours: c.creditHours !== undefined ? String(c.creditHours) : p.creditHours,
                            instructorName: c.instructorName || p.instructorName,
                            program: c.program === 'diploma' ? 'diploma' : c.program === 'degree' ? 'degree' : p.program,
                            yearLevel: c.yearLevel || p.yearLevel,
                            academicYear: c.academicYear || p.academicYear,
                            semester: c.semester || p.semester
                          }));
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">-- ኮርስ ይምረጡ --</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.courseCode ? `${c.courseCode} — ` : ''}
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Student & Category fields */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                    የተማሪ ሙሉ ስም *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.studentName}
                    onChange={(e) => setFormState((p) => ({ ...p, studentName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">መለያ ቁጥር</label>
                  <input
                    type="text"
                    value={formState.studentCode}
                    onChange={(e) => setFormState((p) => ({ ...p, studentCode: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">ፕሮግራም</label>
                  <select
                    value={formState.program}
                    onChange={(e) => setFormState((p) => ({ ...p, program: e.target.value as BibleSchoolProgram }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm"
                  >
                    <option value="degree">{getProgramLabelAm('degree')}</option>
                    <option value="diploma">{getProgramLabelAm('diploma')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">ደረጃ</label>
                  <select
                    value={formState.yearLevel}
                    onChange={(e) => setFormState((p) => ({ ...p, yearLevel: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm"
                  >
                    {YEAR_LEVEL_OPTIONS.map((yl) => (
                      <option key={yl} value={yl}>
                        {yl}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">ዓ/ም</label>
                    <input
                      type="text"
                      value={formState.academicYear}
                      onChange={(e) => setFormState((p) => ({ ...p, academicYear: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">ሰሚስተር</label>
                    <select
                      value={formState.semester}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, semester: e.target.value as BibleSchoolSemesterKey }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-1.5 py-1.5 text-xs"
                    >
                      <option value="sem1">1ኛ</option>
                      <option value="sem2">2ኛ</option>
                      <option value="summer">ክረምት</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Course fields */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">ኮርስ ኮድ</label>
                  <input
                    type="text"
                    value={formState.courseCode}
                    onChange={(e) => setFormState((p) => ({ ...p, courseCode: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">የኮርስ ስም *</label>
                  <input
                    type="text"
                    required
                    value={formState.courseTitle}
                    onChange={(e) => setFormState((p) => ({ ...p, courseTitle: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">ክሬዲት ሰዓት</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formState.creditHours}
                    onChange={(e) => setFormState((p) => ({ ...p, creditHours: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Score breakdown */}
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 space-y-2.5">
                <div className="text-xs font-bold text-indigo-900">የውጤት ዝርዝር (ሲሞሉ ጠቅላላ፣ ፊደል እና ሁኔታ ራስ-ሰር ይሰላል)</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(
                    [
                      ['continuousAssessment', 'ተከታታይ'],
                      ['midExam', 'ሚድ'],
                      ['assignmentScore', 'አሳይመንት'],
                      ['attendanceScore', 'መገኘት'],
                      ['finalExam', 'ፋይናል']
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">{label}</label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        max="100"
                        value={formState[field]}
                        onChange={(e) =>
                          setFormState((p) =>
                            recalcForm({
                              ...p,
                              [field]: e.target.value,
                              manualTotalOverride: false
                            })
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">ጠቅላላ (100)</label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      max="100"
                      value={formState.totalScore}
                      onChange={(e) =>
                        setFormState((p) =>
                          recalcForm({
                            ...p,
                            totalScore: e.target.value,
                            manualTotalOverride: true
                          })
                        )
                      }
                      className="w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-sm font-bold text-indigo-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">ፊደል (Letter)</label>
                    <input
                      type="text"
                      value={formState.letterGrade}
                      onChange={(e) => {
                        const lg = e.target.value.toUpperCase();
                        setFormState((p) => ({
                          ...p,
                          letterGrade: lg,
                          gradePoint: String(letterGradeToPoint(lg)),
                          status: inferGradeStatus(lg, numOrUndef(p.totalScore) ?? 0)
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">ነጥብ (GP)</label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      max="4"
                      value={formState.gradePoint}
                      onChange={(e) => setFormState((p) => ({ ...p, gradePoint: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-0.5">ሁኔታ</label>
                    <select
                      value={formState.status || 'አልፏል'}
                      onChange={(e) => setFormState((p) => ({ ...p, status: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">መምህር</label>
                  <input
                    type="text"
                    value={formState.instructorName}
                    onChange={(e) => setFormState((p) => ({ ...p, instructorName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">ማስታወሻ</label>
                  <input
                    type="text"
                    value={formState.remarks}
                    onChange={(e) => setFormState((p) => ({ ...p, remarks: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ተው
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-700 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-indigo-800 cursor-pointer"
              >
                {formState.id ? 'ለውጦችን አስቀምጥ' : 'ውጤቱን አስቀምጥ'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
