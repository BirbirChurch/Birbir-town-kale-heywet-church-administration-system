import React, { useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Wallet,
  UserCheck,
  Plus,
  Search,
  Download,
  Printer,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  FileSpreadsheet,
  Phone,
  Mail,
  BookOpen,
  Calendar,
  Award,
  Eye,
  LayoutGrid,
  List,
  Upload,
  AlertCircle,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  FileJson,
  Calculator,
  Copy,
  FileText,
  Landmark
} from 'lucide-react';
import {
  BibleSchoolCourseRecord,
  BibleSchoolPaymentFormRecord,
  BibleSchoolProgram,
  BibleSchoolSemesterFeeDecision,
  BibleSchoolSemesterKey,
  BibleSchoolStudentEligibilityCategory,
  BibleSchoolStudentRecord,
  BibleSchoolTeacherCoursePaymentRecord,
  BibleSchoolTeacherCourseRateConfig,
  BibleSchoolTeacherPayBasis,
  BibleSchoolTeacherRecord,
  BibleSchoolUpperDistributionConfig,
  ChurchHRRecord,
  ChurchMember,
  DepartmentFinanceRecord
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { generateUniqueId } from '../utils/idGenerator';
import { normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';
import { PersonPhotoField, PersonPhotoValue } from './PersonPhotoField';
import { PersonAvatarBadge } from './PersonAvatarBadge';
import { DualDateInput, DualDateBadge } from './DualDate';
import { ExportPhotoButton } from './ExportPhotoButton';
import {
  StudentSpreadsheetSheet,
  StudentColumnMapping,
  StudentImportDefaults,
  readStudentSpreadsheetFile,
  detectBibleSchoolStudentColumns,
  parseBibleSchoolStudentRows,
  exportBibleSchoolStudentsCsv,
  downloadBibleSchoolSampleCsv,
  downloadBibleSchoolSampleExcel
} from '../utils/bibleSchoolStudentImport';
import {
  CourseImportDefaults,
  TeacherImportDefaults,
  downloadBibleSchoolCourseSampleCsv,
  downloadBibleSchoolCourseSampleExcel,
  downloadBibleSchoolCourseSampleJson,
  downloadBibleSchoolStudentSampleJson,
  downloadBibleSchoolTeacherSampleCsv,
  downloadBibleSchoolTeacherSampleExcel,
  downloadBibleSchoolTeacherSampleJson,
  exportBibleSchoolCoursesJson,
  exportBibleSchoolStudentsJson,
  exportBibleSchoolTeacherPaymentsJson,
  exportBibleSchoolTeachersJson,
  getBibleSchoolCourseSampleJsonText,
  parseBibleSchoolCoursesFromJson,
  parseBibleSchoolCoursesFromRows,
  parseBibleSchoolStudentsFromJson,
  parseBibleSchoolTeachersFromJson,
  parseBibleSchoolTeachersFromRows
} from '../utils/bibleSchoolJsonAndBulkImport';

import { BibleSchoolUpperSplitPanel } from './BibleSchoolUpperSplitPanel';
import {
  BibleSchoolPaymentFormPanel,
  PaymentFormExternalSeed
} from './BibleSchoolPaymentFormPanel';
import {
  buildUpperStructureReports,
  ensureUpperDistributionConfig,
  getEligibilityLabelAm,
  getEligibilityLabelEn
} from '../utils/bibleSchoolUpperStructureSplit';

export type BibleSchoolActiveMode =
  | 'students'
  | 'fee_decisions'
  | 'teachers'
  | 'courses'
  | 'teacher_payments'
  | 'payment_form'
  | 'upper_split';

interface BibleSchoolWorkspacePanelProps {
  mode: BibleSchoolActiveMode;
  currentYear: string;
  students: BibleSchoolStudentRecord[];
  feeDecisions: BibleSchoolSemesterFeeDecision[];
  teachers: BibleSchoolTeacherRecord[];
  courses?: BibleSchoolCourseRecord[];
  teacherRates?: BibleSchoolTeacherCourseRateConfig;
  teacherPayments?: BibleSchoolTeacherCoursePaymentRecord[];
  paymentForms?: BibleSchoolPaymentFormRecord[];
  upperDistribution?: BibleSchoolUpperDistributionConfig;
  finances: DepartmentFinanceRecord[];
  churchMembers: ChurchMember[];
  hrRecords?: ChurchHRRecord[];
  chapelList: string[];
  compactTables?: boolean;
  onSaveStudents: (next: BibleSchoolStudentRecord[]) => void;
  onSaveFeeDecisions: (next: BibleSchoolSemesterFeeDecision[]) => void;
  onSaveTeachers: (next: BibleSchoolTeacherRecord[]) => void;
  onSaveCourses?: (next: BibleSchoolCourseRecord[]) => void;
  onSaveTeacherRates?: (next: BibleSchoolTeacherCourseRateConfig) => void;
  onSaveTeacherPayments?: (next: BibleSchoolTeacherCoursePaymentRecord[]) => void;
  onSavePaymentForms?: (next: BibleSchoolPaymentFormRecord[]) => void;
  onSaveUpperDistribution?: (next: BibleSchoolUpperDistributionConfig) => void;
  onAddFinanceEntry: (entry: Omit<DepartmentFinanceRecord, 'id'>) => void;
  onNavigateToFinanceLedger?: () => void;
  onNavigateMode?: (target: BibleSchoolActiveMode) => void;
  paymentFormSeed?: PaymentFormExternalSeed | null;
}

const SEMESTER_OPTIONS: { key: BibleSchoolSemesterKey; labelAm: string; labelEn: string }[] = [
  { key: 'sem1', labelAm: '1ኛ ሰሚስተር', labelEn: 'Semester 1' },
  { key: 'sem2', labelAm: '2ኛ ሰሚስተር', labelEn: 'Semester 2' },
  { key: 'summer', labelAm: 'ክረምት / ልዩ', labelEn: 'Summer / Special' }
];

const PROGRAM_OPTIONS: { key: BibleSchoolProgram; labelAm: string; labelEn: string }[] = [
  { key: 'degree', labelAm: 'የድግሪ ፕሮግራም (Degree)', labelEn: 'Degree Program' },
  { key: 'diploma', labelAm: 'የድፕሎማ ፕሮግራም (Diploma)', labelEn: 'Diploma Program' }
];

const YEAR_LEVEL_OPTIONS = ['1ኛ ዓመት', '2ኛ ዓመት', '3ኛ ዓመት', '4ኛ ዓመት', 'ተከታታይ / ልዩ'];
const STUDY_MODES = ['ቀን (Regular)', 'ማታ (Evening)', 'ቅዳሜና እሁድ (Weekend)'];
const SCHOLARSHIP_STATUSES = [
  'መደበኛ ከፋይ',
  'ግማሽ ነጻ (50%)',
  'ሙሉ ነጻ (Scholarship)',
  'በት/ቤት ስፖንሰር (School Sponsored)'
];
const STUDENT_STATUSES = [
  'ንቁ (በመማር ላይ)',
  'የተመረቀ',
  'በእረፍት',
  'የተቋረጠ',
  'ውዝድሮ (Withdrawal)'
];

const TEACHER_QUALIFICATIONS = [
  'ዶክትሬት (PhD / D.Min)',
  'ማስተርስ (M.Th / M.Div / M.A.)',
  'ባችለር ድግሪ (B.Th / B.A.)',
  'ድፕሎማ (Bible Diploma)',
  'ሰርተፊኬት (Certificate)'
];
const TEACHER_EMPLOYMENT_TYPES = ['ቋሚ መምህር', 'ተጋባዥ መምህር', 'በፈቃደኝነት አገልጋይ'];
const TEACHER_STATUSES = ['ንቁ', 'በእረፍት', 'የተጠናቀቀ'];

const COURSE_CATEGORIES = [
  'የመጽሐፍ ቅዱስ ጥናት (Biblical Studies)',
  'ነገረ መለኮት (Theology)',
  'ተግባራዊ አገልግሎት (Practical Ministry)',
  'የቤተክርስቲያን ታሪክ (Church History)',
  'ክርስቲያናዊ ሥነ-ምግባርና ምክር',
  'የቋንቋና ጥናት ዘዴ (Languages & Research)'
];
const COURSE_STATUSES = ['ንቁ (በመሰጠት ላይ)', 'ለጊዜው የቆመ'];

const getSemesterLabel = (key: BibleSchoolSemesterKey, lang: 'am' | 'en') => {
  const found = SEMESTER_OPTIONS.find((s) => s.key === key) || SEMESTER_OPTIONS[0];
  return lang === 'en' ? found.labelEn : found.labelAm;
};

const getProgramShort = (p: BibleSchoolProgram, lang: 'am' | 'en') =>
  p === 'degree' ? (lang === 'en' ? 'Degree' : 'ድግሪ') : lang === 'en' ? 'Diploma' : 'ድፕሎማ';

export const BibleSchoolWorkspacePanel: React.FC<BibleSchoolWorkspacePanelProps> = ({
  mode,
  currentYear,
  students,
  feeDecisions,
  teachers,
  courses = [],
  teacherRates,
  teacherPayments = [],
  paymentForms = [],
  upperDistribution,
  finances,
  churchMembers,
  hrRecords = [],
  chapelList,
  compactTables = false,
  onSaveStudents,
  onSaveFeeDecisions,
  onSaveTeachers,
  onSaveCourses,
  onSaveTeacherRates,
  onSaveTeacherPayments,
  onSavePaymentForms,
  onSaveUpperDistribution,
  onAddFinanceEntry,
  onNavigateToFinanceLedger,
  onNavigateMode,
  paymentFormSeed = null
}) => {
  const { lang, t, chapelLabel } = useLanguage();
  const rowPad = compactTables ? 'py-2' : 'py-2.5';
  const [localPaymentFormSeed, setLocalPaymentFormSeed] =
    useState<PaymentFormExternalSeed | null>(null);

  const effectivePaymentFormSeed = useMemo(() => {
    if (!localPaymentFormSeed) return paymentFormSeed;
    if (!paymentFormSeed) return localPaymentFormSeed;
    return localPaymentFormSeed.requestId >= paymentFormSeed.requestId
      ? localPaymentFormSeed
      : paymentFormSeed;
  }, [localPaymentFormSeed, paymentFormSeed]);

  // ==================== SHARED FEE DECISION RESOLVER ====================
  const resolveDecidedFeeForStudent = (st: BibleSchoolStudentRecord): number => {
    if (
      st.scholarshipStatus === 'ሙሉ ነጻ (Scholarship)' ||
      st.scholarshipStatus === 'በት/ቤት ስፖንሰር (School Sponsored)' ||
      st.eligibilityCategory === 'SCHOOL_SPONSORED' ||
      st.eligibilityCategory === 'FREE_SCHOLARSHIP'
    ) {
      return 0;
    }
    if (typeof st.decidedFeeOverride === 'number' && !Number.isNaN(st.decidedFeeOverride)) {
      return Math.max(0, st.decidedFeeOverride);
    }
    const matchingDecision =
      feeDecisions.find(
        (d) =>
          String(d.year) === String(st.academicYear || currentYear) &&
          d.semester === st.semester &&
          d.program === st.program
      ) ||
      feeDecisions.find(
        (d) => d.semester === st.semester && d.program === st.program
      ) ||
      feeDecisions.find((d) => d.program === st.program);

    const baseTotal = matchingDecision
      ? (Number(matchingDecision.tuitionAmount) || 0) +
        (Number(matchingDecision.registrationFee) || 0) +
        (Number(matchingDecision.bookAndExamFee) || 0)
      : 0;
    if (st.scholarshipStatus === 'ግማሽ ነጻ (50%)') {
      return Math.round(baseTotal * 0.5);
    }
    return baseTotal;
  };

  // ==================== 1. DEGREE & DIPLOMA STUDENTS STATE ====================
  const studentsRef = useRef<HTMLDivElement>(null);
  const [programFilter, setProgramFilter] = useState<'all' | BibleSchoolProgram>('all');
  const [semesterFilter, setSemesterFilter] = useState<'all' | BibleSchoolSemesterKey>('all');
  const [studentChapelFilter, setStudentChapelFilter] = useState<string>('all');
  const [studentPaymentFilter, setStudentPaymentFilter] = useState<
    'all' | 'has_balance' | 'paid_full' | 'partial' | 'unpaid'
  >('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Add/Edit Student Modal
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
  const [stName, setStName] = useState('');
  const [stCode, setStCode] = useState('');
  const [stLinkedMemberId, setStLinkedMemberId] = useState<number | undefined>(undefined);
  const [stGender, setStGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [stAge, setStAge] = useState('');
  const [stPhone, setStPhone] = useState('');
  const [stChapel, setStChapel] = useState(chapelList[0] || '');
  const [stProgram, setStProgram] = useState<BibleSchoolProgram>('degree');
  const [stYearLevel, setStYearLevel] = useState(YEAR_LEVEL_OPTIONS[0]);
  const [stAcademicYear, setStAcademicYear] = useState(currentYear);
  const [stSemester, setStSemester] = useState<BibleSchoolSemesterKey>('sem1');
  const [stStudyMode, setStStudyMode] = useState(STUDY_MODES[0]);
  const [stScholarship, setStScholarship] = useState(SCHOLARSHIP_STATUSES[0]);
  const [stFeeOverride, setStFeeOverride] = useState('');
  const [stPaidAmount, setStPaidAmount] = useState('0');
  const [stRegFeePaid, setStRegFeePaid] = useState('');
  const [stOtherFeePaid, setStOtherFeePaid] = useState('');
  const [stReceipt, setStReceipt] = useState('');
  const [stPaymentDate, setStPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [stStatus, setStStatus] = useState(STUDENT_STATUSES[0]);
  const [stEligibilityCategory, setStEligibilityCategory] = useState<'' | BibleSchoolStudentEligibilityCategory>('');
  const [stNotes, setStNotes] = useState('');
  const [stAlsoSyncToFinance, setStAlsoSyncToFinance] = useState(false);

  const upperSplitQuickSummary = useMemo(
    () =>
      buildUpperStructureReports(
        students,
        ensureUpperDistributionConfig(upperDistribution, currentYear),
        currentYear,
        feeDecisions
      ).grandTotals,
    [students, upperDistribution, currentYear, feeDecisions]
  );

  // Quick Payment Modal & Inline 1-Click Payment Controls
  const [payingStudent, setPayingStudent] = useState<BibleSchoolStudentRecord | null>(null);
  const [payAddAmount, setPayAddAmount] = useState('');
  const [payCustomFeeTotal, setPayCustomFeeTotal] = useState('');
  const [payReceiptNo, setPayReceiptNo] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [paySyncLedger, setPaySyncLedger] = useState(true);
  const [inlinePayStudentId, setInlinePayStudentId] = useState<number | null>(null);
  const [inlinePayAmount, setInlinePayAmount] = useState('');
  const payAmountInputRef = useRef<HTMLInputElement>(null);

  // JSON / CSV / Excel Student Import Modal
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importSourceKind, setImportSourceKind] = useState<'sheet' | 'json'>('json');
  const [studentJsonInput, setStudentJsonInput] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState('');
  const [isImportDragging, setIsImportDragging] = useState(false);
  const [importSheets, setImportSheets] = useState<StudentSpreadsheetSheet[]>([]);
  const [selectedImportSheet, setSelectedImportSheet] = useState('');
  const [columnMapping, setColumnMapping] = useState<StudentColumnMapping | null>(null);
  const [showColumnMapper, setShowColumnMapper] = useState(false);
  const [importMode, setImportMode] = useState<'skip_duplicates' | 'update_existing' | 'replace_all'>('skip_duplicates');
  const [syncImportPaidToFinance, setSyncImportPaidToFinance] = useState(false);
  const [excludedCandidateRows, setExcludedCandidateRows] = useState<number[]>([]);
  const [importDefaults, setImportDefaults] = useState<StudentImportDefaults>(() => ({
    academicYear: currentYear,
    program: 'degree',
    semester: 'sem1',
    yearLevel: YEAR_LEVEL_OPTIONS[0],
    studyMode: STUDY_MODES[0],
    chapel: chapelList[0] || '',
    scholarshipStatus: SCHOLARSHIP_STATUSES[0],
    status: STUDENT_STATUSES[0]
  }));

  const memberSuggestions = useMemo(() => {
    const q = normalizeAmharicSearchText(stName);
    if (!q || q.length < 2) return [];
    return churchMembers
      .filter((m) => normalizeAmharicSearchText(m.name).includes(q))
      .slice(0, 7);
  }, [stName, churchMembers]);

  const filteredStudents = useMemo(() => {
    const q = normalizeAmharicSearchText(studentSearch);
    return students.filter((st) => {
      if (programFilter !== 'all' && st.program !== programFilter) return false;
      if (semesterFilter !== 'all' && st.semester !== semesterFilter) return false;
      if (studentChapelFilter !== 'all' && (st.chapel || '') !== studentChapelFilter) return false;

      if (studentPaymentFilter !== 'all') {
        const decided = resolveDecidedFeeForStudent(st);
        const paid = Number(st.paidAmount) || 0;
        const bal = Math.max(0, decided - paid);
        const isFree = st.scholarshipStatus === 'ሙሉ ነጻ (Scholarship)';
        if (studentPaymentFilter === 'has_balance' && (isFree || bal <= 0)) return false;
        if (studentPaymentFilter === 'paid_full' && !(isFree || (decided > 0 && bal === 0))) {
          return false;
        }
        if (studentPaymentFilter === 'partial' && (isFree || paid <= 0 || bal <= 0)) return false;
        if (studentPaymentFilter === 'unpaid' && (isFree || paid > 0 || decided <= 0)) return false;
      }

      if (q) {
        const hay = `${normalizeAmharicSearchText(st.name)} ${normalizeAmharicSearchText(st.studentCode || '')} ${normalizeAmharicSearchText(st.phone || '')} ${normalizeAmharicSearchText(st.chapel || '')}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, programFilter, semesterFilter, studentChapelFilter, studentPaymentFilter, studentSearch, feeDecisions, currentYear]);

  const filteredStudentTotals = useMemo(() => {
    let decidedSum = 0;
    let paidSum = 0;
    let balanceSum = 0;
    filteredStudents.forEach((st) => {
      const d = resolveDecidedFeeForStudent(st);
      const p = Number(st.paidAmount) || 0;
      decidedSum += d;
      paidSum += p;
      balanceSum += Math.max(0, d - p);
    });
    return { decidedSum, paidSum, balanceSum };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredStudents, feeDecisions, currentYear]);

  const studentStats = useMemo(() => {
    let degreeTotal = 0;
    let degreeMale = 0;
    let degreeFemale = 0;
    let diplomaTotal = 0;
    let diplomaMale = 0;
    let diplomaFemale = 0;
    let totalDecidedFee = 0;
    let totalPaid = 0;
    let withBalanceCount = 0;
    let paidFullCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    students.forEach((st) => {
      const isF = st.gender === 'ሴ';
      if (st.program === 'degree') {
        degreeTotal += 1;
        if (isF) degreeFemale += 1;
        else degreeMale += 1;
      } else {
        diplomaTotal += 1;
        if (isF) diplomaFemale += 1;
        else diplomaMale += 1;
      }
      const d = resolveDecidedFeeForStudent(st);
      const p = Number(st.paidAmount) || 0;
      const b = Math.max(0, d - p);
      const isFree = st.scholarshipStatus === 'ሙሉ ነጻ (Scholarship)';
      totalDecidedFee += d;
      totalPaid += p;

      if (isFree || (d > 0 && b === 0)) {
        paidFullCount += 1;
      } else if (b > 0) {
        withBalanceCount += 1;
        if (p > 0) partialCount += 1;
        else unpaidCount += 1;
      }
    });

    const remaining = Math.max(0, totalDecidedFee - totalPaid);
    const pct = totalDecidedFee > 0 ? Math.min(100, Math.round((totalPaid / totalDecidedFee) * 100)) : 0;

    return {
      degreeTotal,
      degreeMale,
      degreeFemale,
      diplomaTotal,
      diplomaMale,
      diplomaFemale,
      totalStudents: students.length,
      totalDecidedFee,
      totalPaid,
      remaining,
      pct,
      withBalanceCount,
      paidFullCount,
      partialCount,
      unpaidCount
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, feeDecisions, currentYear]);

  const openAddStudentModal = (defaultProgram: BibleSchoolProgram = 'degree') => {
    setEditingStudentId(null);
    setStName('');
    setStCode(`BS-${defaultProgram === 'degree' ? 'DEG' : 'DIP'}-${String(students.length + 1).padStart(3, '0')}`);
    setStLinkedMemberId(undefined);
    setStGender('ወ');
    setStAge('');
    setStPhone('');
    setStChapel(chapelList[0] || '');
    setStProgram(defaultProgram);
    setStYearLevel(YEAR_LEVEL_OPTIONS[0]);
    setStAcademicYear(currentYear);
    setStSemester(semesterFilter === 'all' ? 'sem1' : semesterFilter);
    setStStudyMode(STUDY_MODES[0]);
    setStScholarship(SCHOLARSHIP_STATUSES[0]);
    setStFeeOverride('');
    setStPaidAmount('0');
    setStRegFeePaid('');
    setStOtherFeePaid('');
    setStReceipt('');
    setStPaymentDate(new Date().toISOString().split('T')[0]);
    setStStatus(STUDENT_STATUSES[0]);
    setStEligibilityCategory('');
    setStNotes('');
    setStAlsoSyncToFinance(false);
    setIsStudentModalOpen(true);
  };

  const openEditStudentModal = (st: BibleSchoolStudentRecord) => {
    setEditingStudentId(st.id);
    setStName(st.name);
    setStCode(st.studentCode || '');
    setStLinkedMemberId(st.linkedMemberId);
    setStGender(st.gender === 'ሴ' ? 'ሴ' : 'ወ');
    setStAge(st.age ? String(st.age) : '');
    setStPhone(st.phone || '');
    setStChapel(st.chapel || '');
    setStProgram(st.program);
    setStYearLevel(st.yearLevel || YEAR_LEVEL_OPTIONS[0]);
    setStAcademicYear(st.academicYear || currentYear);
    setStSemester(st.semester || 'sem1');
    setStStudyMode(st.studyMode || STUDY_MODES[0]);
    setStScholarship(st.scholarshipStatus || SCHOLARSHIP_STATUSES[0]);
    setStFeeOverride(
      typeof st.decidedFeeOverride === 'number' ? String(st.decidedFeeOverride) : ''
    );
    setStPaidAmount(String(st.paidAmount || 0));
    setStRegFeePaid(
      typeof st.registrationFeePaid === 'number' ? String(st.registrationFeePaid) : ''
    );
    setStOtherFeePaid(typeof st.otherFeePaid === 'number' ? String(st.otherFeePaid) : '');
    setStReceipt(st.receiptNumber || '');
    setStPaymentDate(st.paymentDate || new Date().toISOString().split('T')[0]);
    setStStatus(st.status || STUDENT_STATUSES[0]);
    setStEligibilityCategory(st.eligibilityCategory || '');
    setStNotes(st.notes || '');
    setStAlsoSyncToFinance(false);
    setIsStudentModalOpen(true);
  };

  const handleSaveStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stName.trim()) return;
    const paidNum = Math.max(0, Number(stPaidAmount) || 0);
    const regFeePaidNum =
      stRegFeePaid.trim() !== '' ? Math.max(0, Number(stRegFeePaid) || 0) : undefined;
    const otherFeePaidNum =
      stOtherFeePaid.trim() !== '' ? Math.max(0, Number(stOtherFeePaid) || 0) : undefined;
    const overrideNum = stFeeOverride.trim() !== '' ? Math.max(0, Number(stFeeOverride) || 0) : undefined;

    const record: BibleSchoolStudentRecord = {
      id: editingStudentId ?? generateUniqueId(),
      studentCode: stCode.trim() || undefined,
      linkedMemberId: stLinkedMemberId,
      name: stName.trim(),
      gender: stGender,
      age: stAge.trim() || undefined,
      phone: stPhone.trim() || undefined,
      chapel: stChapel.trim() || undefined,
      program: stProgram,
      yearLevel: stYearLevel,
      academicYear: stAcademicYear.trim() || currentYear,
      semester: stSemester,
      studyMode: stStudyMode,
      decidedFeeOverride: overrideNum,
      paidAmount: paidNum,
      registrationFeePaid: regFeePaidNum,
      otherFeePaid: otherFeePaidNum,
      receiptNumber: stReceipt.trim() || undefined,
      paymentDate: paidNum > 0 ? stPaymentDate : undefined,
      scholarshipStatus: stScholarship,
      status: stStatus,
      eligibilityCategory: stEligibilityCategory || undefined,
      enrolledDate: new Date().toISOString().split('T')[0],
      notes: stNotes.trim() || undefined
    };

    if (editingStudentId !== null) {
      onSaveStudents(students.map((s) => (s.id === editingStudentId ? record : s)));
      setFeedbackBanner(t(`✓ የተማሪ "${record.name}" መረጃ ተዘምኗል።`, `✓ Updated student "${record.name}".`));
    } else {
      onSaveStudents([record, ...students]);
      if (stAlsoSyncToFinance && paidNum > 0) {
        onAddFinanceEntry({
          date: stPaymentDate || new Date().toISOString().split('T')[0],
          type: 'ገቢ',
          category: 'የምዝገባና ወርሃዊ ክፍያ',
          description: `${getProgramShort(stProgram, 'am')} ተማሪ ${record.name} (${getSemesterLabel(stSemester, 'am')}) ክፍያ`,
          amount: paidNum,
          receiptOrRef: stReceipt.trim() || record.studentCode || ''
        });
      }
      setFeedbackBanner(t(`✓ ተማሪ "${record.name}" ተመዝግቧል።`, `✓ Added student "${record.name}".`));
    }
    setIsStudentModalOpen(false);
    setTimeout(() => setFeedbackBanner(''), 4000);
  };

  const openQuickPayModalForStudent = (
    st: BibleSchoolStudentRecord,
    initialPreset?: 'full' | 'half' | 'custom'
  ) => {
    const decided = resolveDecidedFeeForStudent(st);
    const paid = Number(st.paidAmount) || 0;
    const bal = Math.max(0, decided - paid);
    const halfTarget = Math.round(decided * 0.5);
    const halfIncrement =
      decided > 0
        ? paid < halfTarget
          ? halfTarget - paid
          : Math.round(bal * 0.5)
        : 0;

    setPayingStudent(st);
    setPayCustomFeeTotal(
      typeof st.decidedFeeOverride === 'number'
        ? String(st.decidedFeeOverride)
        : decided > 0
        ? String(decided)
        : ''
    );
    if (initialPreset === 'half' && halfIncrement > 0) {
      setPayAddAmount(String(halfIncrement));
    } else if (initialPreset === 'custom') {
      setPayAddAmount('');
    } else {
      setPayAddAmount(bal > 0 ? String(bal) : '');
    }
    setPayReceiptNo('');
    setPayDate(new Date().toISOString().split('T')[0]);
    setPaySyncLedger(true);
    if (initialPreset === 'custom') {
      setTimeout(() => payAmountInputRef.current?.focus(), 60);
    }
  };

  const handleOneClickStudentPayment = (
    st: BibleSchoolStudentRecord,
    mode: 'full' | 'half' | 'custom',
    customAmount?: number
  ) => {
    const decided = resolveDecidedFeeForStudent(st);
    const paid = Number(st.paidAmount) || 0;
    const bal = Math.max(0, decided - paid);

    if ((mode === 'full' || mode === 'half') && decided <= 0) {
      openQuickPayModalForStudent(st, mode);
      return;
    }

    let addAmt = 0;
    if (mode === 'full') {
      if (bal <= 0) {
        setFeedbackBanner(
          t(
            `✓ ${st.name} ሙሉ ክፍያውን ከዚህ በፊት ጨርሷል (ቀሪ 0 ብር)።`,
            `✓ ${st.name} has already paid in full.`
          )
        );
        setTimeout(() => setFeedbackBanner(''), 3500);
        return;
      }
      addAmt = bal;
    } else if (mode === 'half') {
      if (bal <= 0) return;
      const halfTotal = Math.round(decided * 0.5);
      addAmt = paid < halfTotal ? halfTotal - paid : Math.round(bal * 0.5);
      if (addAmt <= 0) addAmt = bal;
    } else {
      addAmt = Math.max(0, Number(customAmount) || 0);
      if (addAmt <= 0) return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const updatedPaid = paid + addAmt;
    const newBalance = Math.max(0, decided - updatedPaid);

    onSaveStudents(
      students.map((s) =>
        s.id === st.id
          ? {
              ...s,
              paidAmount: updatedPaid,
              paymentDate: todayStr
            }
          : s
      )
    );

    onAddFinanceEntry({
      date: todayStr,
      type: 'ገቢ',
      category: 'የምዝገባና ወርሃዊ ክፍያ',
      description: `${getProgramShort(st.program, 'am')} ተማሪ ${st.name} — ${getSemesterLabel(st.semester, 'am')} (${
        mode === 'full' ? 'ሙሉ ክፍያ' : mode === 'half' ? 'ግማሽ ክፍያ' : 'የተወሰነ ክፍያ'
      })`,
      amount: addAmt,
      receiptOrRef: st.studentCode || ''
    });

    setInlinePayStudentId(null);
    setInlinePayAmount('');
    setFeedbackBanner(
      t(
        `✓ ለ${st.name} ${addAmt.toLocaleString()} ብር (${
          mode === 'full' ? 'ሙሉ' : mode === 'half' ? 'ግማሽ' : 'የተወሰነ'
        }) ተመዝግቧል · ቀሪ ${newBalance.toLocaleString()} ብር።`,
        `✓ Recorded ${addAmt.toLocaleString()} ETB for ${st.name} · Remaining: ${newBalance.toLocaleString()} ETB.`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 4500);
  };

  const handleConfirmQuickPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingStudent) return;
    const addAmt = Number(payAddAmount) || 0;
    if (addAmt <= 0) return;

    const currentDecided = resolveDecidedFeeForStudent(payingStudent);
    const parsedOverride =
      payCustomFeeTotal.trim() !== '' && Number(payCustomFeeTotal) >= 0
        ? Number(payCustomFeeTotal)
        : undefined;
    const nextOverride =
      parsedOverride !== undefined && parsedOverride !== currentDecided
        ? parsedOverride
        : payingStudent.decidedFeeOverride;

    const effectiveDecided =
      nextOverride !== undefined ? nextOverride : currentDecided;
    const updatedPaid = (Number(payingStudent.paidAmount) || 0) + addAmt;
    const remainingAfter = Math.max(0, effectiveDecided - updatedPaid);

    onSaveStudents(
      students.map((s) =>
        s.id === payingStudent.id
          ? {
              ...s,
              decidedFeeOverride: nextOverride,
              paidAmount: updatedPaid,
              receiptNumber: payReceiptNo.trim() || s.receiptNumber,
              paymentDate: payDate || s.paymentDate
            }
          : s
      )
    );

    if (paySyncLedger) {
      onAddFinanceEntry({
        date: payDate || new Date().toISOString().split('T')[0],
        type: 'ገቢ',
        category: 'የምዝገባና ወርሃዊ ክፍያ',
        description: `${getProgramShort(payingStudent.program, 'am')} ተማሪ ${payingStudent.name} — ${getSemesterLabel(payingStudent.semester, 'am')} ክፍያ`,
        amount: addAmt,
        receiptOrRef: payReceiptNo.trim() || payingStudent.studentCode || ''
      });
    }

    setFeedbackBanner(
      t(
        `✓ ለ${payingStudent.name} ${addAmt.toLocaleString()} ብር ክፍያ ተመዝግቧል · ቀሪ ${remainingAfter.toLocaleString()} ብር${paySyncLedger ? ' (ወደ ገቢ መዝገብም ገብቷል)' : ''}።`,
        `✓ Recorded ${addAmt.toLocaleString()} ETB payment for ${payingStudent.name} · Remaining: ${remainingAfter.toLocaleString()} ETB.`
      )
    );
    setPayingStudent(null);
    setPayAddAmount('');
    setPayCustomFeeTotal('');
    setPayReceiptNo('');
    setTimeout(() => setFeedbackBanner(''), 4500);
  };

  const handleExportStudentsExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const mapRows = (list: BibleSchoolStudentRecord[]) =>
      list.map((st, idx) => {
        const decided = resolveDecidedFeeForStudent(st);
        const paid = Number(st.paidAmount) || 0;
        const bal = Math.max(0, decided - paid);
        return {
          'ተ.ቁ': idx + 1,
          'መለያ ቁጥር': st.studentCode || '-',
          'ሙሉ ስም': st.name,
          'ጾታ': st.gender,
          'ስልክ': st.phone || '-',
          'ቻፕል': st.chapel || '-',
          'ፕሮግራም': getProgramShort(st.program, 'am'),
          'ደረጃ / ዓመት': st.yearLevel,
          'ዓ/ም': st.academicYear,
          'ሰሚስተር': getSemesterLabel(st.semester, 'am'),
          'የተወሰነ ክፍያ (ብር)': decided,
          'የተከፈለ (ብር)': paid,
          'ቀሪ ዕዳ (ብር)': bal,
          'ደረሰኝ ቁጥር': st.receiptNumber || '-',
          'የክፍያ ሁኔታ': st.scholarshipStatus || 'መደበኛ ከፋይ',
          'ሁኔታ': st.status
        };
      });

    const degreeRows = mapRows(filteredStudents.filter((s) => s.program === 'degree'));
    const diplomaRows = mapRows(filteredStudents.filter((s) => s.program === 'diploma'));
    const allRows = mapRows(filteredStudents);

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(allRows.length ? allRows : [{ መልዕክት: 'ምንም ተማሪ የለም' }]),
      'ሁሉም_ተማሪዎች'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(degreeRows.length ? degreeRows : [{ መልዕክት: 'ምንም የድግሪ ተማሪ የለም' }]),
      'የድግሪ_ተማሪዎች'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(diplomaRows.length ? diplomaRows : [{ መልዕክት: 'ምንም የድፕሎማ ተማሪ የለም' }]),
      'የድፕሎማ_ተማሪዎች'
    );

    XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_ድግሪና_ድፕሎማ_ተማሪዎች_${currentYear}.xlsx`);
  };

  const handleExportStudentsCsv = () => {
    exportBibleSchoolStudentsCsv(
      filteredStudents,
      resolveDecidedFeeForStudent,
      `የመጽሐፍ_ቅዱስ_ትቤት_ተማሪዎች_${currentYear}.csv`
    );
  };

  const activeImportSheet = useMemo(
    () => importSheets.find((s) => s.name === selectedImportSheet) || importSheets[0] || null,
    [importSheets, selectedImportSheet]
  );

  const jsonParsedResult = useMemo(() => {
    if (importSourceKind !== 'json') return { candidates: [] as ReturnType<typeof parseBibleSchoolStudentRows>, error: undefined };
    return parseBibleSchoolStudentsFromJson({
      rawJsonText: studentJsonInput,
      defaults: importDefaults,
      chapelList,
      churchMembers,
      existingStudents: students
    });
  }, [importSourceKind, studentJsonInput, importDefaults, chapelList, churchMembers, students]);

  const parsedImportCandidates = useMemo(() => {
    if (importSourceKind === 'json') {
      return jsonParsedResult.candidates;
    }
    if (!activeImportSheet || !columnMapping) return [];
    return parseBibleSchoolStudentRows({
      rows: activeImportSheet.rows,
      sheetName: activeImportSheet.name,
      mapping: columnMapping,
      defaults: importDefaults,
      chapelList,
      churchMembers,
      existingStudents: students
    });
  }, [importSourceKind, jsonParsedResult, activeImportSheet, columnMapping, importDefaults, chapelList, churchMembers, students]);

  const selectedImportCandidates = useMemo(() => {
    const excludedSet = new Set(excludedCandidateRows);
    return parsedImportCandidates.filter((c) => !excludedSet.has(c.rowNumber));
  }, [parsedImportCandidates, excludedCandidateRows]);

  const openStudentImportModal = (initialKind: 'json' | 'sheet' = 'json') => {
    setImportSourceKind(initialKind);
    setStudentJsonInput('');
    setImportFileName('');
    setImportError('');
    setImportLoading(false);
    setIsImportDragging(false);
    setImportSheets([]);
    setSelectedImportSheet('');
    setColumnMapping(null);
    setShowColumnMapper(false);
    setImportMode('skip_duplicates');
    setSyncImportPaidToFinance(false);
    setExcludedCandidateRows([]);
    setImportDefaults({
      academicYear: currentYear,
      program: programFilter === 'all' ? 'degree' : programFilter,
      semester: semesterFilter === 'all' ? 'sem1' : semesterFilter,
      yearLevel: YEAR_LEVEL_OPTIONS[0],
      studyMode: STUDY_MODES[0],
      chapel: studentChapelFilter !== 'all' ? studentChapelFilter : chapelList[0] || '',
      scholarshipStatus: SCHOLARSHIP_STATUSES[0],
      status: STUDENT_STATUSES[0]
    });
    setIsImportModalOpen(true);
  };

  const handleStudentImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImportLoading(true);
    setImportError('');
    setImportFileName(file.name);
    setExcludedCandidateRows([]);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json') || file.type.includes('json')) {
        const text = await file.text();
        setImportSourceKind('json');
        setStudentJsonInput(text);
        setImportSheets([]);
        setColumnMapping(null);
        const check = parseBibleSchoolStudentsFromJson({
          rawJsonText: text,
          defaults: importDefaults,
          chapelList,
          churchMembers,
          existingStudents: students
        });
        if (check.error) {
          setImportError(
            t(
              'የJSON ቅርጸቱ ትክክል አይደለም። እባክዎ ትክክለኛ JSON ፋይል መሆኑን ያረጋግጡ።',
              'Invalid JSON format. Please verify the JSON file structure.'
            )
          );
        } else if (check.candidates.length === 0) {
          setImportError(
            t(
              'በJSON ፋይሉ ውስጥ ምንም የተማሪ ስም አልተገኘም።',
              'No valid student entries were found inside this JSON file.'
            )
          );
        }
        return;
      }

      setImportSourceKind('sheet');
      const { sheets, defaultSheetName } = await readStudentSpreadsheetFile(file);
      if (sheets.length === 0) {
        setImportSheets([]);
        setSelectedImportSheet('');
        setColumnMapping(null);
        setImportError(
          t(
            'በተመረጠው ፋይል ውስጥ ምንም መረጃ አልተገኘም። እባክዎ ትክክለኛ JSON, CSV ወይም Excel ፋይል ይምረጡ።',
            'No data rows were found in the selected file. Please check the JSON, CSV or Excel file.'
          )
        );
        return;
      }

      const targetSheet = sheets.find((s) => s.name === defaultSheetName) || sheets[0];
      const detected = detectBibleSchoolStudentColumns(targetSheet.rows);
      setImportSheets(sheets);
      setSelectedImportSheet(targetSheet.name);
      setColumnMapping(detected);
      if (detected.nameIdx === -1) {
        setShowColumnMapper(true);
      }
    } catch (err) {
      console.error('Bible school student import error:', err);
      setImportSheets([]);
      setColumnMapping(null);
      setImportError(
        t(
          'ፋይሉን ማንበብ አልተቻለም። እባክዎ ፋይሉ .json, .xlsx, .xls, .csv ወይም .tsv መሆኑን ያረጋግጡ።',
          'Could not read this file. Please ensure it is a valid .json, .xlsx, .xls, .csv, or .tsv file.'
        )
      );
    } finally {
      setImportLoading(false);
    }
  };

  const handleImportSheetSwitch = (sheetName: string) => {
    setSelectedImportSheet(sheetName);
    setExcludedCandidateRows([]);
    const found = importSheets.find((s) => s.name === sheetName);
    if (found) {
      const detected = detectBibleSchoolStudentColumns(found.rows);
      setColumnMapping(detected);
      if (detected.nameIdx === -1) {
        setShowColumnMapper(true);
      }
    }
  };

  const toggleImportCandidateRow = (rowNumber: number) => {
    setExcludedCandidateRows((prev) =>
      prev.includes(rowNumber) ? prev.filter((r) => r !== rowNumber) : [...prev, rowNumber]
    );
  };

  const handleConfirmStudentImport = () => {
    if (selectedImportCandidates.length === 0) return;

    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    let nextStudents: BibleSchoolStudentRecord[] = [];
    let importedPaidSum = 0;

    if (importMode === 'replace_all') {
      nextStudents = selectedImportCandidates.map((c) => {
        importedPaidSum += Number(c.record.paidAmount) || 0;
        return c.record;
      });
      addedCount = nextStudents.length;
    } else if (importMode === 'update_existing') {
      const updatesById = new Map<number, BibleSchoolStudentRecord>();
      const newRecords: BibleSchoolStudentRecord[] = [];

      selectedImportCandidates.forEach((c) => {
        if (c.matchedExistingId !== undefined) {
          updatesById.set(c.matchedExistingId, {
            ...c.record,
            id: c.matchedExistingId
          });
          updatedCount += 1;
          importedPaidSum += Number(c.record.paidAmount) || 0;
        } else {
          newRecords.push(c.record);
          addedCount += 1;
          importedPaidSum += Number(c.record.paidAmount) || 0;
        }
      });

      const updatedExisting = students.map((st) =>
        updatesById.has(st.id) ? updatesById.get(st.id)! : st
      );
      nextStudents = [...newRecords, ...updatedExisting];
    } else {
      // skip_duplicates
      const newRecords: BibleSchoolStudentRecord[] = [];
      selectedImportCandidates.forEach((c) => {
        if (c.matchedExistingId !== undefined) {
          skippedCount += 1;
        } else {
          newRecords.push(c.record);
          addedCount += 1;
          importedPaidSum += Number(c.record.paidAmount) || 0;
        }
      });
      nextStudents = [...newRecords, ...students];
    }

    onSaveStudents(nextStudents);

    if (syncImportPaidToFinance && importedPaidSum > 0) {
      onAddFinanceEntry({
        date: new Date().toISOString().split('T')[0],
        type: 'ገቢ',
        category: 'የምዝገባና ወርሃዊ ክፍያ',
        description: `በCSV/Excel የገቡ ${addedCount + updatedCount} ተማሪዎች ክፍያ (${importFileName || 'Import'})`,
        amount: importedPaidSum,
        receiptOrRef: importFileName || 'BULK-IMPORT'
      });
    }

    setIsImportModalOpen(false);
    setFeedbackBanner(
      t(
        `✓ ከ${importFileName || 'ፋይሉ'} ${addedCount} አዲስ ተማሪዎች ገብተዋል${
          updatedCount > 0 ? `፣ ${updatedCount} ተዘምነዋል` : ''
        }${skippedCount > 0 ? ` (${skippedCount} ተመሳሳይ ተዘሏል)` : ''}።`,
        `✓ Imported ${addedCount} new students${
          updatedCount > 0 ? `, updated ${updatedCount}` : ''
        }${skippedCount > 0 ? ` (${skippedCount} duplicates skipped)` : ''}.`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 5500);
  };

  // ==================== 2. SEMESTER FEE DECISIONS STATE ====================
  const feeDecisionsRef = useRef<HTMLDivElement>(null);
  const [isFeeModalOpen, setIsFeeModalOpen] = useState(false);
  const [editingFeeId, setEditingFeeId] = useState<number | null>(null);
  const [fdYear, setFdYear] = useState(currentYear);
  const [fdSemester, setFdSemester] = useState<BibleSchoolSemesterKey>('sem1');
  const [fdProgram, setFdProgram] = useState<BibleSchoolProgram>('degree');
  const [fdTuition, setFdTuition] = useState('1500');
  const [fdRegFee, setFdRegFee] = useState('200');
  const [fdBookFee, setFdBookFee] = useState('300');
  const [fdDueDate, setFdDueDate] = useState('');
  const [fdRef, setFdRef] = useState('');
  const [fdApprovedBy, setFdApprovedBy] = useState('የመጽሐፍ ቅዱስ ት/ቤት ቦርድና መንፈሳዊ ዘርፍ');
  const [fdNotes, setFdNotes] = useState('');

  const openAddFeeDecisionModal = (presetProgram?: BibleSchoolProgram, presetSemester?: BibleSchoolSemesterKey) => {
    setEditingFeeId(null);
    setFdYear(currentYear);
    setFdSemester(presetSemester || 'sem1');
    setFdProgram(presetProgram || 'degree');
    setFdTuition(presetProgram === 'diploma' ? '1000' : '1500');
    setFdRegFee('200');
    setFdBookFee('300');
    setFdDueDate('');
    setFdRef(`BS-FEE-${currentYear}-${feeDecisions.length + 1}`);
    setFdApprovedBy('የመጽሐፍ ቅዱስ ት/ቤት ቦርድና መንፈሳዊ ዘርፍ');
    setFdNotes('');
    setIsFeeModalOpen(true);
  };

  const openEditFeeDecisionModal = (fd: BibleSchoolSemesterFeeDecision) => {
    setEditingFeeId(fd.id);
    setFdYear(fd.year);
    setFdSemester(fd.semester);
    setFdProgram(fd.program);
    setFdTuition(String(fd.tuitionAmount || 0));
    setFdRegFee(String(fd.registrationFee || 0));
    setFdBookFee(String(fd.bookAndExamFee || 0));
    setFdDueDate(fd.dueDate || '');
    setFdRef(fd.decisionRef || '');
    setFdApprovedBy(fd.approvedBy || '');
    setFdNotes(fd.decisionNotes || '');
    setIsFeeModalOpen(true);
  };

  const handleSaveFeeDecisionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const record: BibleSchoolSemesterFeeDecision = {
      id: editingFeeId ?? generateUniqueId(),
      year: fdYear.trim() || currentYear,
      semester: fdSemester,
      semesterLabel: getSemesterLabel(fdSemester, 'am'),
      program: fdProgram,
      tuitionAmount: Math.max(0, Number(fdTuition) || 0),
      registrationFee: Math.max(0, Number(fdRegFee) || 0),
      bookAndExamFee: Math.max(0, Number(fdBookFee) || 0),
      dueDate: fdDueDate || undefined,
      decisionRef: fdRef.trim() || undefined,
      approvedBy: fdApprovedBy.trim() || undefined,
      decisionNotes: fdNotes.trim() || undefined,
      updatedAt: new Date().toISOString()
    };

    if (editingFeeId !== null) {
      onSaveFeeDecisions(feeDecisions.map((d) => (d.id === editingFeeId ? record : d)));
    } else {
      onSaveFeeDecisions([record, ...feeDecisions]);
    }
    setIsFeeModalOpen(false);
    setFeedbackBanner(
      t(
        `✓ የ${record.year} ዓ/ም (${getSemesterLabel(record.semester, 'am')} · ${getProgramShort(record.program, 'am')}) የክፍያ ውሳኔ ተቀምጧል።`,
        `✓ Saved semester fee decision for ${record.year}.`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 4000);
  };

  const handleExportFeeDecisionsExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = feeDecisions.map((d, i) => {
      const total =
        (Number(d.tuitionAmount) || 0) +
        (Number(d.registrationFee) || 0) +
        (Number(d.bookAndExamFee) || 0);
      return {
        'ተ.ቁ': i + 1,
        'ዓ/ም': d.year,
        'ሰሚስተር': getSemesterLabel(d.semester, 'am'),
        'ፕሮግራም': getProgramShort(d.program, 'am'),
        'የትምህርት ክፍያ (ብር)': d.tuitionAmount || 0,
        'የምዝገባ ክፍያ (ብር)': d.registrationFee || 0,
        'የመጽሐፍ/ፈተና ክፍያ (ብር)': d.bookAndExamFee || 0,
        'ጠቅላላ የተወሰነ ክፍያ (ብር)': total,
        'የመጨረሻ ቀን': d.dueDate || '-',
        'የውሳኔ ቁጥር': d.decisionRef || '-',
        'ያጸደቀው አካል': d.approvedBy || '-',
        'ዝርዝር ውሳኔ': d.decisionNotes || '-'
      };
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.length ? rows : [{ መልዕክት: 'ምንም ውሳኔ አልተመዘገበም' }]),
      'የሰሚስተር_ክፍያ_ውሳኔ'
    );
    XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_የሰሚስተር_ክፍያ_ውሳኔ_${currentYear}.xlsx`);
  };

  // ==================== 3. BIBLE SCHOOL TEACHERS PROFILE STATE ====================
  const teachersRef = useRef<HTMLDivElement>(null);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherProgramFilter, setTeacherProgramFilter] = useState<'all' | 'degree' | 'diploma' | 'both'>('all');
  const [teacherViewMode, setTeacherViewMode] = useState<'cards' | 'table'>('cards');
  const [viewingTeacher, setViewingTeacher] = useState<BibleSchoolTeacherRecord | null>(null);

  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<number | null>(null);
  const [tName, setTName] = useState('');
  const [tLinkedMemberId, setTLinkedMemberId] = useState<number | undefined>(undefined);
  const [tGender, setTGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [tPhone, setTPhone] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tChapel, setTChapel] = useState('');
  const [tQual, setTQual] = useState(TEACHER_QUALIFICATIONS[2]);
  const [tProgScope, setTProgScope] = useState<'degree' | 'diploma' | 'both'>('both');
  const [tCourses, setTCourses] = useState('');
  const [tEmpType, setTEmpType] = useState(TEACHER_EMPLOYMENT_TYPES[0]);
  const [tComp, setTComp] = useState('');
  const [tStartDate, setTStartDate] = useState('');
  const [tExpYears, setTExpYears] = useState('');
  const [tBio, setTBio] = useState('');
  const [tStatus, setTStatus] = useState(TEACHER_STATUSES[0]);
  const [tPhoto, setTPhoto] = useState<PersonPhotoValue | undefined>(undefined);

  const teacherMemberSuggestions = useMemo(() => {
    const q = normalizeAmharicSearchText(tName);
    if (!q || q.length < 2) return [];
    const hrMatches = hrRecords
      .filter((h) => normalizeAmharicSearchText(h.name).includes(q))
      .slice(0, 4)
      .map((h) => ({
        key: `hr_${h.id}`,
        linkedMemberId: undefined as number | undefined,
        name: h.name,
        gender: h.gender === 'ሴ' ? ('ሴ' as const) : ('ወ' as const),
        phone: h.phone || '',
        chapel: '',
        qualification: h.educationLevel || '',
        photoDataUrl: h.photoDataUrl,
        sourceLabel: 'HR አገልጋይ'
      }));
    const memMatches = churchMembers
      .filter((m) => normalizeAmharicSearchText(m.name).includes(q))
      .slice(0, 5)
      .map((m) => ({
        key: `mem_${m.id}`,
        linkedMemberId: m.id,
        name: m.name,
        gender: m.gender === 'ሴ' ? ('ሴ' as const) : ('ወ' as const),
        phone: m.phone || '',
        chapel: m.chapel || '',
        qualification: m.educationLevel || '',
        photoDataUrl: m.photoDataUrl,
        sourceLabel: m.chapel || 'የቤ/ክ አባል'
      }));
    return [...hrMatches, ...memMatches].slice(0, 7);
  }, [tName, churchMembers, hrRecords]);

  const filteredTeachers = useMemo(() => {
    const q = normalizeAmharicSearchText(teacherSearch);
    return teachers.filter((bt) => {
      if (teacherProgramFilter !== 'all' && bt.programScope !== teacherProgramFilter) return false;
      if (q) {
        const hay = `${normalizeAmharicSearchText(bt.name)} ${normalizeAmharicSearchText(bt.coursesTaught || '')} ${normalizeAmharicSearchText(bt.qualification || '')} ${normalizeAmharicSearchText(bt.phone || '')}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teachers, teacherProgramFilter, teacherSearch]);

  const openAddTeacherModal = () => {
    setEditingTeacherId(null);
    setTName('');
    setTLinkedMemberId(undefined);
    setTGender('ወ');
    setTPhone('');
    setTEmail('');
    setTChapel('');
    setTQual(TEACHER_QUALIFICATIONS[2]);
    setTProgScope('both');
    setTCourses('');
    setTEmpType(TEACHER_EMPLOYMENT_TYPES[0]);
    setTComp('');
    setTStartDate('');
    setTExpYears('');
    setTBio('');
    setTStatus(TEACHER_STATUSES[0]);
    setTPhoto(undefined);
    setIsTeacherModalOpen(true);
  };

  const openEditTeacherModal = (bt: BibleSchoolTeacherRecord) => {
    setEditingTeacherId(bt.id);
    setTName(bt.name);
    setTLinkedMemberId(bt.linkedMemberId);
    setTGender(bt.gender === 'ሴ' ? 'ሴ' : 'ወ');
    setTPhone(bt.phone || '');
    setTEmail(bt.email || '');
    setTChapel(bt.chapel || '');
    setTQual(bt.qualification || TEACHER_QUALIFICATIONS[2]);
    setTProgScope(bt.programScope || 'both');
    setTCourses(bt.coursesTaught || '');
    setTEmpType(bt.employmentType || TEACHER_EMPLOYMENT_TYPES[0]);
    setTComp(bt.monthlyCompensation ? String(bt.monthlyCompensation) : '');
    setTStartDate(bt.startDate || '');
    setTExpYears(bt.serviceExperienceYears || '');
    setTBio(bt.bio || '');
    setTStatus(bt.status || TEACHER_STATUSES[0]);
    setTPhoto(
      bt.photoDataUrl || bt.photoStorageKey
        ? {
            photoDataUrl: bt.photoDataUrl,
            photoStorageKey: bt.photoStorageKey,
            photoName: bt.photoName,
            photoUpdatedAt: bt.photoUpdatedAt
          }
        : undefined
    );
    setIsTeacherModalOpen(true);
  };

  const handleSaveTeacherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    const record: BibleSchoolTeacherRecord = {
      id: editingTeacherId ?? generateUniqueId(),
      linkedMemberId: tLinkedMemberId,
      name: tName.trim(),
      gender: tGender,
      phone: tPhone.trim() || undefined,
      email: tEmail.trim() || undefined,
      chapel: tChapel.trim() || undefined,
      qualification: tQual,
      programScope: tProgScope,
      coursesTaught: tCourses.trim() || '-',
      employmentType: tEmpType,
      monthlyCompensation: tComp ? Math.max(0, Number(tComp) || 0) : undefined,
      startDate: tStartDate || undefined,
      serviceExperienceYears: tExpYears.trim() || undefined,
      bio: tBio.trim() || undefined,
      status: tStatus,
      photoDataUrl: tPhoto?.photoDataUrl,
      photoStorageKey: tPhoto?.photoStorageKey,
      photoName: tPhoto?.photoName,
      photoUpdatedAt: tPhoto?.photoUpdatedAt
    };

    if (editingTeacherId !== null) {
      onSaveTeachers(teachers.map((item) => (item.id === editingTeacherId ? record : item)));
      setFeedbackBanner(t(`✓ የመምህር "${record.name}" ፕሮፋይል ተዘምኗል።`, `✓ Updated teacher "${record.name}".`));
    } else {
      onSaveTeachers([record, ...teachers]);
      setFeedbackBanner(t(`✓ መምህር "${record.name}" ተመዝግቧል።`, `✓ Added teacher "${record.name}".`));
    }
    setIsTeacherModalOpen(false);
    setTimeout(() => setFeedbackBanner(''), 4000);
  };

  const handleExportTeachersExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = filteredTeachers.map((bt, idx) => ({
      'ተ.ቁ': idx + 1,
      'ሙሉ ስም': bt.name,
      'ጾታ': bt.gender,
      'የትምህርት ደረጃ': bt.qualification,
      'የሚያስተምሩበት ፕሮግራም':
        bt.programScope === 'both' ? 'ድግሪና ድፕሎማ' : bt.programScope === 'degree' ? 'ድግሪ' : 'ድፕሎማ',
      'የሚያስተምሯቸው ትምህርቶች': bt.coursesTaught,
      'የቅጥር ሁኔታ': bt.employmentType,
      'ወርሃዊ አበል/ደመወዝ (ብር)': bt.monthlyCompensation || 0,
      'የአገልግሎት ዘመን': bt.serviceExperienceYears || '-',
      'ስልክ': bt.phone || '-',
      'ኢሜይል': bt.email || '-',
      'ቻፕል': bt.chapel || '-',
      'ሁኔታ': bt.status
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.length ? rows : [{ መልዕክት: 'ምንም መምህር የለም' }]),
      'የትምህርት_ቤት_መምህራን'
    );
    XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_መምህራን_ፕሮፋይል_${currentYear}.xlsx`);
  };

  // ==================== 3B. TEACHERS BULK RECEIVER (JSON / EXCEL / CSV) ====================
  const teacherImportInputRef = useRef<HTMLInputElement>(null);
  const [isTeacherImportOpen, setIsTeacherImportOpen] = useState(false);
  const [teacherImportKind, setTeacherImportKind] = useState<'json' | 'sheet'>('json');
  const [teacherJsonInput, setTeacherJsonInput] = useState('');
  const [teacherImportFileName, setTeacherImportFileName] = useState('');
  const [teacherImportLoading, setTeacherImportLoading] = useState(false);
  const [teacherImportError, setTeacherImportError] = useState('');
  const [teacherImportRows, setTeacherImportRows] = useState<string[][]>([]);
  const [teacherImportMode, setTeacherImportMode] = useState<'skip_duplicates' | 'update_existing' | 'replace_all'>('skip_duplicates');
  const [excludedTeacherRows, setExcludedTeacherRows] = useState<number[]>([]);
  const [teacherImportDefaults, setTeacherImportDefaults] = useState<TeacherImportDefaults>(() => ({
    programScope: 'both',
    qualification: TEACHER_QUALIFICATIONS[2],
    employmentType: TEACHER_EMPLOYMENT_TYPES[0],
    status: TEACHER_STATUSES[0],
    chapel: chapelList[0] || ''
  }));

  const parsedTeacherJsonResult = useMemo(() => {
    if (teacherImportKind !== 'json') return { candidates: [], error: undefined };
    return parseBibleSchoolTeachersFromJson({
      rawJsonText: teacherJsonInput,
      defaults: teacherImportDefaults,
      chapelList,
      churchMembers,
      hrRecords,
      existingTeachers: teachers
    });
  }, [teacherImportKind, teacherJsonInput, teacherImportDefaults, chapelList, churchMembers, hrRecords, teachers]);

  const parsedTeacherCandidates = useMemo(() => {
    if (teacherImportKind === 'json') return parsedTeacherJsonResult.candidates;
    if (teacherImportRows.length === 0) return [];
    return parseBibleSchoolTeachersFromRows({
      rows: teacherImportRows,
      defaults: teacherImportDefaults,
      chapelList,
      churchMembers,
      hrRecords,
      existingTeachers: teachers
    });
  }, [teacherImportKind, parsedTeacherJsonResult, teacherImportRows, teacherImportDefaults, chapelList, churchMembers, hrRecords, teachers]);

  const selectedTeacherCandidates = useMemo(() => {
    const excluded = new Set(excludedTeacherRows);
    return parsedTeacherCandidates.filter((c) => !excluded.has(c.rowNumber));
  }, [parsedTeacherCandidates, excludedTeacherRows]);

  const openTeacherImportModal = (initialKind: 'json' | 'sheet' = 'json') => {
    setTeacherImportKind(initialKind);
    setTeacherJsonInput('');
    setTeacherImportFileName('');
    setTeacherImportError('');
    setTeacherImportLoading(false);
    setTeacherImportRows([]);
    setTeacherImportMode('skip_duplicates');
    setExcludedTeacherRows([]);
    setTeacherImportDefaults({
      programScope: teacherProgramFilter === 'all' ? 'both' : teacherProgramFilter,
      qualification: TEACHER_QUALIFICATIONS[2],
      employmentType: TEACHER_EMPLOYMENT_TYPES[0],
      status: TEACHER_STATUSES[0],
      chapel: chapelList[0] || ''
    });
    setIsTeacherImportOpen(true);
  };

  const handleTeacherImportFile = async (file: File | undefined) => {
    if (!file) return;
    setTeacherImportLoading(true);
    setTeacherImportError('');
    setTeacherImportFileName(file.name);
    setExcludedTeacherRows([]);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json') || file.type.includes('json')) {
        const text = await file.text();
        setTeacherImportKind('json');
        setTeacherJsonInput(text);
        setTeacherImportRows([]);
        const check = parseBibleSchoolTeachersFromJson({
          rawJsonText: text,
          defaults: teacherImportDefaults,
          chapelList,
          churchMembers,
          hrRecords,
          existingTeachers: teachers
        });
        if (check.error) {
          setTeacherImportError(
            t('የJSON ቅርጸቱ ትክክል አይደለም።', 'Invalid JSON format.')
          );
        } else if (check.candidates.length === 0) {
          setTeacherImportError(
            t('በJSON ፋይሉ ውስጥ ምንም የመምህር ስም አልተገኘም።', 'No valid instructor entries found.')
          );
        }
        return;
      }

      setTeacherImportKind('sheet');
      const { sheets, defaultSheetName } = await readStudentSpreadsheetFile(file);
      const target = sheets.find((s) => s.name === defaultSheetName) || sheets[0];
      if (!target || target.rows.length === 0) {
        setTeacherImportRows([]);
        setTeacherImportError(
          t('በፋይሉ ውስጥ ምንም የመምህራን መረጃ አልተገኘም።', 'No instructor data rows found in file.')
        );
        return;
      }
      setTeacherImportRows(target.rows);
    } catch (err) {
      console.error('Teacher import error:', err);
      setTeacherImportError(
        t(
          'ፋይሉን ማንበብ አልተቻለም። .json, .xlsx, .xls ወይም .csv ይጠቀሙ።',
          'Could not read file. Use .json, .xlsx, .xls, or .csv.'
        )
      );
    } finally {
      setTeacherImportLoading(false);
    }
  };

  const handleConfirmTeacherImport = () => {
    if (selectedTeacherCandidates.length === 0) return;
    let added = 0;
    let updated = 0;
    let skipped = 0;
    let nextTeachers: BibleSchoolTeacherRecord[] = [];

    if (teacherImportMode === 'replace_all') {
      nextTeachers = selectedTeacherCandidates.map((c) => c.record);
      added = nextTeachers.length;
    } else if (teacherImportMode === 'update_existing') {
      const updatesById = new Map<number, BibleSchoolTeacherRecord>();
      const newRecs: BibleSchoolTeacherRecord[] = [];
      selectedTeacherCandidates.forEach((c) => {
        if (c.matchedExistingId !== undefined) {
          updatesById.set(c.matchedExistingId, { ...c.record, id: c.matchedExistingId });
          updated += 1;
        } else {
          newRecs.push(c.record);
          added += 1;
        }
      });
      nextTeachers = [...newRecs, ...teachers.map((tItem) => updatesById.get(tItem.id) || tItem)];
    } else {
      const newRecs: BibleSchoolTeacherRecord[] = [];
      selectedTeacherCandidates.forEach((c) => {
        if (c.matchedExistingId !== undefined) {
          skipped += 1;
        } else {
          newRecs.push(c.record);
          added += 1;
        }
      });
      nextTeachers = [...newRecs, ...teachers];
    }

    onSaveTeachers(nextTeachers);
    setIsTeacherImportOpen(false);
    setFeedbackBanner(
      t(
        `✓ ${added} አዲስ መምህራን ገብተዋል${updated > 0 ? `፣ ${updated} ተዘምነዋል` : ''}${skipped > 0 ? ` (${skipped} ነባሮች ተዘለዋል)` : ''}።`,
        `✓ Imported ${added} new instructors${updated > 0 ? `, updated ${updated}` : ''}${skipped > 0 ? ` (${skipped} skipped)` : ''}.`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 5000);
  };

  // ==================== 4. BIBLE SCHOOL COURSES / SUBJECT TYPES STATE ====================
  const coursesRef = useRef<HTMLDivElement>(null);
  const [courseSearch, setCourseSearch] = useState('');
  const [courseProgramFilter, setCourseProgramFilter] = useState<'all' | 'degree' | 'diploma' | 'both'>('all');
  const [courseSemesterFilter, setCourseSemesterFilter] = useState<'all' | BibleSchoolSemesterKey>('all');
  const [courseYearFilter, setCourseYearFilter] = useState<string>('all');

  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [cCode, setCCode] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cTitleEn, setCTitleEn] = useState('');
  const [cProgram, setCProgram] = useState<'degree' | 'diploma' | 'both'>('degree');
  const [cYearLevel, setCYearLevel] = useState(YEAR_LEVEL_OPTIONS[0]);
  const [cAcademicYear, setCAcademicYear] = useState(currentYear);
  const [cSemester, setCSemester] = useState<BibleSchoolSemesterKey>('sem1');
  const [cSchedule, setCSchedule] = useState('');
  const [cCredits, setCCredits] = useState('3');
  const [cCategory, setCCategory] = useState(COURSE_CATEGORIES[0]);
  const [cInstructor, setCInstructor] = useState('');
  const [cStatus, setCStatus] = useState(COURSE_STATUSES[0]);
  const [cDescription, setCDescription] = useState('');

  // Course Bulk Receiver (JSON / Excel / CSV)
  const courseImportInputRef = useRef<HTMLInputElement>(null);
  const [isCourseImportOpen, setIsCourseImportOpen] = useState(false);
  const [courseImportKind, setCourseImportKind] = useState<'json' | 'sheet'>('json');
  const [courseJsonInput, setCourseJsonInput] = useState('');
  const [courseImportFileName, setCourseImportFileName] = useState('');
  const [courseImportLoading, setCourseImportLoading] = useState(false);
  const [courseImportError, setCourseImportError] = useState('');
  const [courseImportRows, setCourseImportRows] = useState<string[][]>([]);
  const [courseImportMode, setCourseImportMode] = useState<'skip_duplicates' | 'update_existing' | 'replace_all'>('skip_duplicates');
  const [excludedCourseRows, setExcludedCourseRows] = useState<number[]>([]);
  const [courseImportDefaults, setCourseImportDefaults] = useState<CourseImportDefaults>(() => ({
    program: 'degree',
    yearLevel: YEAR_LEVEL_OPTIONS[0],
    semester: 'sem1',
    creditHours: 3,
    category: COURSE_CATEGORIES[0],
    status: COURSE_STATUSES[0]
  }));

  const saveCoursesSafe = (next: BibleSchoolCourseRecord[]) => {
    if (onSaveCourses) onSaveCourses(next);
  };

  const courseYearOptions = useMemo(
    () =>
      Array.from(
        new Set(courses.map((c) => String(c.academicYear || '').trim()).filter(Boolean))
      ).sort((a, b) => b.localeCompare(a)),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = normalizeAmharicSearchText(courseSearch);
    return courses.filter((c) => {
      if (courseProgramFilter !== 'all' && c.program !== courseProgramFilter) return false;
      if (courseSemesterFilter !== 'all' && c.semester !== courseSemesterFilter) return false;
      if (courseYearFilter !== 'all' && String(c.academicYear || '').trim() !== courseYearFilter) {
        return false;
      }
      if (q) {
        const hay = `${normalizeAmharicSearchText(c.title)} ${normalizeAmharicSearchText(c.titleEn || '')} ${normalizeAmharicSearchText(c.courseCode || '')} ${normalizeAmharicSearchText(c.sourceId || '')} ${normalizeAmharicSearchText(c.category || '')} ${normalizeAmharicSearchText(c.instructorName || '')} ${normalizeAmharicSearchText(c.schedule || '')} ${normalizeAmharicSearchText(c.academicYear || '')}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, courseProgramFilter, courseSemesterFilter, courseYearFilter, courseSearch]);

  const courseStats = useMemo(() => {
    const degree = courses.filter((c) => c.program === 'degree').length;
    const diploma = courses.filter((c) => c.program === 'diploma').length;
    const both = courses.filter((c) => c.program === 'both').length;
    const totalCredits = courses.reduce((acc, c) => acc + (Number(c.creditHours) || 0), 0);
    return { total: courses.length, degree, diploma, both, totalCredits };
  }, [courses]);

  const openAddCourseModal = (presetProgram: 'degree' | 'diploma' | 'both' = 'degree') => {
    setEditingCourseId(null);
    setCCode(`CRS-${presetProgram === 'degree' ? 'DEG' : presetProgram === 'diploma' ? 'DIP' : 'ALL'}-${String(courses.length + 1).padStart(3, '0')}`);
    setCTitle('');
    setCTitleEn('');
    setCProgram(presetProgram);
    setCYearLevel(YEAR_LEVEL_OPTIONS[0]);
    setCAcademicYear(courseYearFilter === 'all' ? currentYear : courseYearFilter);
    setCSemester('sem1');
    setCSchedule('');
    setCCredits('3');
    setCCategory(COURSE_CATEGORIES[0]);
    setCInstructor('');
    setCStatus(COURSE_STATUSES[0]);
    setCDescription('');
    setIsCourseModalOpen(true);
  };

  const openEditCourseModal = (c: BibleSchoolCourseRecord) => {
    setEditingCourseId(c.id);
    setCCode(c.courseCode || '');
    setCTitle(c.title);
    setCTitleEn(c.titleEn || '');
    setCProgram(c.program || 'degree');
    setCYearLevel(c.yearLevel || YEAR_LEVEL_OPTIONS[0]);
    setCAcademicYear(c.academicYear || currentYear);
    setCSemester(c.semester || 'sem1');
    setCSchedule(c.schedule || '');
    setCCredits(c.creditHours ? String(c.creditHours) : '3');
    setCCategory(c.category || COURSE_CATEGORIES[0]);
    setCInstructor(c.instructorName || '');
    setCStatus(c.status || COURSE_STATUSES[0]);
    setCDescription(c.description || '');
    setIsCourseModalOpen(true);
  };

  const handleSaveCourseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim()) return;
    const prevCourse =
      editingCourseId !== null ? courses.find((item) => item.id === editingCourseId) : undefined;
    const record: BibleSchoolCourseRecord = {
      ...(prevCourse || {}),
      id: editingCourseId ?? generateUniqueId(),
      courseCode: cCode.trim() || undefined,
      title: cTitle.trim(),
      titleEn: cTitleEn.trim() || undefined,
      program: cProgram,
      yearLevel: cYearLevel,
      academicYear: cAcademicYear.trim() || undefined,
      semester: cSemester,
      schedule: cSchedule.trim() || undefined,
      creditHours: Math.max(0, Number(cCredits) || 0) || undefined,
      category: cCategory,
      instructorName: cInstructor.trim() || undefined,
      description: cDescription.trim() || undefined,
      status: cStatus,
      updatedAt: new Date().toISOString()
    };

    if (editingCourseId !== null) {
      saveCoursesSafe(courses.map((item) => (item.id === editingCourseId ? record : item)));
      setFeedbackBanner(t(`✓ የትምህርት ዓይነት "${record.title}" ተዘምኗል።`, `✓ Updated course "${record.title}".`));
    } else {
      saveCoursesSafe([record, ...courses]);
      setFeedbackBanner(t(`✓ የትምህርት ዓይነት "${record.title}" ተመዝግቧል።`, `✓ Added course "${record.title}".`));
    }
    setIsCourseModalOpen(false);
    setTimeout(() => setFeedbackBanner(''), 4000);
  };

  const handleExportCoursesExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = filteredCourses.map((c, idx) => ({
      'ተ.ቁ': idx + 1,
      'የኮርስ ኮድ': c.courseCode || c.sourceId || '-',
      'የትምህርት ዓይነት': c.title,
      'English Title': c.titleEn || '-',
      'ፕሮግራም':
        c.program === 'both' ? 'ድግሪና ድፕሎማ' : c.program === 'degree' ? 'ድግሪ' : 'ድፕሎማ',
      'ዓ/ም': c.academicYear || '-',
      'ደረጃ': c.yearLevel || '-',
      'ሰሚስተር': c.semester ? getSemesterLabel(c.semester, 'am') : '-',
      'መርሐግብር': c.schedule || '-',
      'ክሬዲት': c.creditHours || 0,
      'ምድብ': c.category || '-',
      'መምህር': c.instructorName || 'አልተመደበም',
      'ተማሪዎች (ውጤት/ጠቅላላ)':
        c.enrolledStudentCount !== undefined
          ? `${c.gradedStudentCount ?? 0}/${c.enrolledStudentCount}`
          : '-',
      'ሁኔታ': c.status,
      'መግለጫ': c.description || '-'
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.length ? rows : [{ መልዕክት: 'ምንም የትምህርት ዓይነት የለም' }]),
      'የትምህርት_ዓይነቶች'
    );
    XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_የትምህርት_ዓይነቶች_${currentYear}.xlsx`);
  };

  const parsedCourseJsonResult = useMemo(() => {
    if (courseImportKind !== 'json') return { candidates: [], error: undefined };
    return parseBibleSchoolCoursesFromJson({
      rawJsonText: courseJsonInput,
      defaults: courseImportDefaults,
      existingCourses: courses
    });
  }, [courseImportKind, courseJsonInput, courseImportDefaults, courses]);

  const parsedCourseCandidates = useMemo(() => {
    if (courseImportKind === 'json') return parsedCourseJsonResult.candidates;
    if (courseImportRows.length === 0) return [];
    return parseBibleSchoolCoursesFromRows({
      rows: courseImportRows,
      defaults: courseImportDefaults,
      existingCourses: courses
    });
  }, [courseImportKind, parsedCourseJsonResult, courseImportRows, courseImportDefaults, courses]);

  const selectedCourseCandidates = useMemo(() => {
    const excluded = new Set(excludedCourseRows);
    return parsedCourseCandidates.filter((c) => !excluded.has(c.rowNumber));
  }, [parsedCourseCandidates, excludedCourseRows]);

  const openCourseImportModal = (initialKind: 'json' | 'sheet' = 'json') => {
    setCourseImportKind(initialKind);
    setCourseJsonInput('');
    setCourseImportFileName('');
    setCourseImportError('');
    setCourseImportLoading(false);
    setCourseImportRows([]);
    setCourseImportMode('skip_duplicates');
    setExcludedCourseRows([]);
    setCourseImportDefaults({
      program: courseProgramFilter === 'all' ? 'degree' : courseProgramFilter,
      yearLevel: YEAR_LEVEL_OPTIONS[0],
      semester: courseSemesterFilter === 'all' ? 'sem1' : courseSemesterFilter,
      creditHours: 3,
      category: COURSE_CATEGORIES[0],
      status: COURSE_STATUSES[0]
    });
    setIsCourseImportOpen(true);
  };

  const handleCourseImportFile = async (file: File | undefined) => {
    if (!file) return;
    setCourseImportLoading(true);
    setCourseImportError('');
    setCourseImportFileName(file.name);
    setExcludedCourseRows([]);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json') || file.type.includes('json')) {
        const text = await file.text();
        setCourseImportKind('json');
        setCourseJsonInput(text);
        setCourseImportRows([]);
        const check = parseBibleSchoolCoursesFromJson({
          rawJsonText: text,
          defaults: courseImportDefaults,
          existingCourses: courses
        });
        if (check.error) {
          setCourseImportError(t('የJSON ቅርጸቱ ትክክል አይደለም።', 'Invalid JSON format.'));
        } else if (check.candidates.length === 0) {
          setCourseImportError(
            t('በJSON ፋይሉ ውስጥ ምንም የትምህርት ዓይነት አልተገኘም።', 'No valid course items found.')
          );
        }
        return;
      }

      setCourseImportKind('sheet');
      const { sheets, defaultSheetName } = await readStudentSpreadsheetFile(file);
      const target = sheets.find((s) => s.name === defaultSheetName) || sheets[0];
      if (!target || target.rows.length === 0) {
        setCourseImportRows([]);
        setCourseImportError(
          t('በፋይሉ ውስጥ ምንም የትምህርት ዓይነቶች መረጃ አልተገኘም።', 'No course rows found in file.')
        );
        return;
      }
      setCourseImportRows(target.rows);
    } catch (err) {
      console.error('Course import error:', err);
      setCourseImportError(
        t(
          'ፋይሉን ማንበብ አልተቻለም። .json, .xlsx, .xls ወይም .csv ይጠቀሙ።',
          'Could not read file. Use .json, .xlsx, .xls, or .csv.'
        )
      );
    } finally {
      setCourseImportLoading(false);
    }
  };

  const handleConfirmCourseImport = () => {
    if (selectedCourseCandidates.length === 0) return;
    let added = 0;
    let updated = 0;
    let skipped = 0;
    let nextCourses: BibleSchoolCourseRecord[] = [];

    if (courseImportMode === 'replace_all') {
      nextCourses = selectedCourseCandidates.map((c) => c.record);
      added = nextCourses.length;
    } else if (courseImportMode === 'update_existing') {
      const updatesById = new Map<number, BibleSchoolCourseRecord>();
      const newRecs: BibleSchoolCourseRecord[] = [];
      selectedCourseCandidates.forEach((c) => {
        if (c.matchedExistingId !== undefined) {
          updatesById.set(c.matchedExistingId, { ...c.record, id: c.matchedExistingId });
          updated += 1;
        } else {
          newRecs.push(c.record);
          added += 1;
        }
      });
      nextCourses = [...newRecs, ...courses.map((cItem) => updatesById.get(cItem.id) || cItem)];
    } else {
      const newRecs: BibleSchoolCourseRecord[] = [];
      selectedCourseCandidates.forEach((c) => {
        if (c.matchedExistingId !== undefined) {
          skipped += 1;
        } else {
          newRecs.push(c.record);
          added += 1;
        }
      });
      nextCourses = [...newRecs, ...courses];
    }

    saveCoursesSafe(nextCourses);
    setIsCourseImportOpen(false);
    setFeedbackBanner(
      t(
        `✓ ${added} አዲስ የትምህርት ዓይነቶች ገብተዋል${updated > 0 ? `፣ ${updated} ተዘምነዋል` : ''}${skipped > 0 ? ` (${skipped} ነባሮች ተዘለዋል)` : ''}።`,
        `✓ Imported ${added} new courses${updated > 0 ? `, updated ${updated}` : ''}${skipped > 0 ? ` (${skipped} skipped)` : ''}.`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 5000);
  };

  // ==================== 5. TEACHER COURSE PAYMENTS & DEGREE/DIPLOMA RATES STATE ====================
  const teacherPaymentsRef = useRef<HTMLDivElement>(null);
  const [rateDegreeBasis, setRateDegreeBasis] = useState<BibleSchoolTeacherPayBasis>(
    teacherRates?.degreeBasis || 'per_course'
  );
  const [rateDegreeAmount, setRateDegreeAmount] = useState<string>(
    String(teacherRates?.degreeRate ?? 2500)
  );
  const [rateDiplomaBasis, setRateDiplomaBasis] = useState<BibleSchoolTeacherPayBasis>(
    teacherRates?.diplomaBasis || 'per_course'
  );
  const [rateDiplomaAmount, setRateDiplomaAmount] = useState<string>(
    String(teacherRates?.diplomaRate ?? 1800)
  );
  const [rateApprovedBy, setRateApprovedBy] = useState<string>(
    teacherRates?.approvedBy || 'የመጽሐፍ ቅዱስ ት/ቤት ቦርድና አስተዳደር'
  );
  const [rateNotes, setRateNotes] = useState<string>(teacherRates?.notes || '');

  const resolvedRateConfig: BibleSchoolTeacherCourseRateConfig = useMemo(
    () => ({
      year: currentYear,
      degreeBasis: teacherRates?.degreeBasis || rateDegreeBasis,
      degreeRate:
        teacherRates?.degreeRate !== undefined
          ? Number(teacherRates.degreeRate)
          : Math.max(0, Number(rateDegreeAmount) || 0),
      diplomaBasis: teacherRates?.diplomaBasis || rateDiplomaBasis,
      diplomaRate:
        teacherRates?.diplomaRate !== undefined
          ? Number(teacherRates.diplomaRate)
          : Math.max(0, Number(rateDiplomaAmount) || 0),
      approvedBy: teacherRates?.approvedBy || rateApprovedBy,
      notes: teacherRates?.notes || rateNotes
    }),
    [
      currentYear,
      teacherRates,
      rateDegreeBasis,
      rateDegreeAmount,
      rateDiplomaBasis,
      rateDiplomaAmount,
      rateApprovedBy,
      rateNotes
    ]
  );

  const handleSaveRatesSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextConfig: BibleSchoolTeacherCourseRateConfig = {
      year: currentYear,
      degreeBasis: rateDegreeBasis,
      degreeRate: Math.max(0, Number(rateDegreeAmount) || 0),
      diplomaBasis: rateDiplomaBasis,
      diplomaRate: Math.max(0, Number(rateDiplomaAmount) || 0),
      approvedBy: rateApprovedBy.trim() || undefined,
      notes: rateNotes.trim() || undefined,
      updatedAt: new Date().toISOString()
    };
    if (onSaveTeacherRates) onSaveTeacherRates(nextConfig);
    setFeedbackBanner(
      t(
        `✓ የመምህራን ኮርስ ክፍያ ተመን ተቀምጧል (ድግሪ፦ ${nextConfig.degreeRate.toLocaleString()} ብር · ድፕሎማ፦ ${nextConfig.diplomaRate.toLocaleString()} ብር)።`,
        `✓ Saved course teaching rate schedule (Degree: ${nextConfig.degreeRate.toLocaleString()} ETB · Diploma: ${nextConfig.diplomaRate.toLocaleString()} ETB).`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 4500);
  };

  const [payProgramFilter, setPayProgramFilter] = useState<'all' | BibleSchoolProgram>('all');
  const [paySemesterFilter, setPaySemesterFilter] = useState<'all' | BibleSchoolSemesterKey>('all');
  const [payStatusFilter, setPayStatusFilter] = useState<'all' | 'ተከፍሏል' | 'በከፊል ተከፍሏል' | 'ያልተከፈለ'>('all');
  const [paySearch, setPaySearch] = useState('');

  const [isTeacherPayModalOpen, setIsTeacherPayModalOpen] = useState(false);
  const [editingTeacherPayId, setEditingTeacherPayId] = useState<number | null>(null);
  const [tpTeacherId, setTpTeacherId] = useState<number | undefined>(undefined);
  const [tpTeacherName, setTpTeacherName] = useState('');
  const [tpCourseId, setTpCourseId] = useState<number | undefined>(undefined);
  const [tpCourseCode, setTpCourseCode] = useState('');
  const [tpCourseTitle, setTpCourseTitle] = useState('');
  const [tpProgram, setTpProgram] = useState<BibleSchoolProgram>('degree');
  const [tpAcademicYear, setTpAcademicYear] = useState(currentYear);
  const [tpSemester, setTpSemester] = useState<BibleSchoolSemesterKey>('sem1');
  const [tpCredits, setTpCredits] = useState('3');
  const [tpBasis, setTpBasis] = useState<BibleSchoolTeacherPayBasis>('per_course');
  const [tpRateUsed, setTpRateUsed] = useState('2500');
  const [tpBonus, setTpBonus] = useState('0');
  const [tpPaidAmount, setTpPaidAmount] = useState('2500');
  const [tpPayDate, setTpPayDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [tpMethod, setTpMethod] = useState('ጥሬ ገንዘብ (Cash)');
  const [tpVoucherNo, setTpVoucherNo] = useState('');
  const [tpNotes, setTpNotes] = useState('');
  const [tpSyncFinance, setTpSyncFinance] = useState(true);

  const tpCalculatedPreview = useMemo(() => {
    const cr = Math.max(0, Number(tpCredits) || 0);
    const rate = Math.max(0, Number(tpRateUsed) || 0);
    const bonus = Number(tpBonus) || 0;
    const base = tpBasis === 'per_credit' ? cr * rate : rate;
    const total = Math.max(0, base + bonus);
    return { base, total };
  }, [tpCredits, tpRateUsed, tpBasis, tpBonus]);

  const applyProgramRateToModal = (prog: BibleSchoolProgram, creditsStr: string) => {
    const basis = prog === 'degree' ? resolvedRateConfig.degreeBasis : resolvedRateConfig.diplomaBasis;
    const rate = prog === 'degree' ? resolvedRateConfig.degreeRate : resolvedRateConfig.diplomaRate;
    const cr = Math.max(0, Number(creditsStr) || 0);
    const calc = basis === 'per_credit' ? rate * cr : rate;
    setTpProgram(prog);
    setTpBasis(basis);
    setTpRateUsed(String(rate));
    setTpPaidAmount(String(calc));
  };

  const openTeacherCoursePaymentModal = (opts?: {
    teacher?: BibleSchoolTeacherRecord;
    course?: BibleSchoolCourseRecord;
    existing?: BibleSchoolTeacherCoursePaymentRecord;
  }) => {
    if (opts?.existing) {
      const ex = opts.existing;
      setEditingTeacherPayId(ex.id);
      setTpTeacherId(ex.teacherId);
      setTpTeacherName(ex.teacherName);
      setTpCourseId(ex.courseId);
      setTpCourseCode(ex.courseCode || '');
      setTpCourseTitle(ex.courseTitle);
      setTpProgram(ex.program);
      setTpAcademicYear(ex.academicYear || currentYear);
      setTpSemester(ex.semester);
      setTpCredits(String(ex.creditHours || 3));
      setTpBasis(ex.payBasis);
      setTpRateUsed(String(ex.rateUsed || 0));
      setTpBonus(String(ex.bonusOrAdjustment || 0));
      setTpPaidAmount(String(ex.paidAmount || 0));
      setTpPayDate(ex.paymentDate || new Date().toISOString().split('T')[0]);
      setTpMethod(ex.paymentMethod || 'ጥሬ ገንዘብ (Cash)');
      setTpVoucherNo(ex.receiptOrVoucherNo || '');
      setTpNotes(ex.notes || '');
      setTpSyncFinance(!ex.financeSynced);
      setIsTeacherPayModalOpen(true);
      return;
    }

    setEditingTeacherPayId(null);
    const chosenTeacher =
      opts?.teacher ||
      (opts?.course?.instructorName
        ? teachers.find((bt) => bt.name === opts.course?.instructorName)
        : undefined);
    const chosenCourse = opts?.course;
    const inferredProgram: BibleSchoolProgram =
      chosenCourse?.program === 'diploma'
        ? 'diploma'
        : chosenCourse?.program === 'degree'
          ? 'degree'
          : chosenTeacher?.programScope === 'diploma'
            ? 'diploma'
            : 'degree';
    const creditsStr = String(chosenCourse?.creditHours || 3);
    const basis =
      inferredProgram === 'degree' ? resolvedRateConfig.degreeBasis : resolvedRateConfig.diplomaBasis;
    const rate =
      inferredProgram === 'degree' ? resolvedRateConfig.degreeRate : resolvedRateConfig.diplomaRate;
    const calc = basis === 'per_credit' ? rate * (Number(creditsStr) || 0) : rate;

    setTpTeacherId(chosenTeacher?.id);
    setTpTeacherName(chosenTeacher?.name || chosenCourse?.instructorName || '');
    setTpCourseId(chosenCourse?.id);
    setTpCourseCode(chosenCourse?.courseCode || '');
    setTpCourseTitle(chosenCourse?.title || '');
    setTpProgram(inferredProgram);
    setTpAcademicYear(chosenCourse?.academicYear || currentYear);
    setTpSemester(chosenCourse?.semester || 'sem1');
    setTpCredits(creditsStr);
    setTpBasis(basis);
    setTpRateUsed(String(rate));
    setTpBonus('0');
    setTpPaidAmount(String(calc));
    setTpPayDate(new Date().toISOString().split('T')[0]);
    setTpMethod('ጥሬ ገንዘብ (Cash)');
    setTpVoucherNo(`PV-BS-${currentYear}-${teacherPayments.length + 1}`);
    setTpNotes('');
    setTpSyncFinance(true);
    setIsTeacherPayModalOpen(true);
  };

  const handleSaveTeacherPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tpTeacherName.trim() || !tpCourseTitle.trim()) return;

    const credits = Math.max(0, Number(tpCredits) || 0);
    const rateUsed = Math.max(0, Number(tpRateUsed) || 0);
    const bonus = Number(tpBonus) || 0;
    const calculatedAmount = tpBasis === 'per_credit' ? credits * rateUsed : rateUsed;
    const totalAmount = Math.max(0, calculatedAmount + bonus);
    const paidAmount = Math.max(0, Number(tpPaidAmount) || 0);
    const paymentStatus: 'ተከፍሏል' | 'በከፊል ተከፍሏል' | 'ያልተከፈለ' =
      paidAmount >= totalAmount && totalAmount > 0
        ? 'ተከፍሏል'
        : paidAmount > 0
          ? 'በከፊል ተከፍሏል'
          : 'ያልተከፈለ';

    const prevRecord =
      editingTeacherPayId !== null
        ? teacherPayments.find((p) => p.id === editingTeacherPayId)
        : undefined;
    const alreadySynced = Boolean(prevRecord?.financeSynced);
    const shouldSyncExpense = tpSyncFinance && paidAmount > 0 && !alreadySynced;

    const record: BibleSchoolTeacherCoursePaymentRecord = {
      id: editingTeacherPayId ?? generateUniqueId(),
      teacherId: tpTeacherId,
      teacherName: tpTeacherName.trim(),
      courseId: tpCourseId,
      courseCode: tpCourseCode.trim() || undefined,
      courseTitle: tpCourseTitle.trim(),
      program: tpProgram,
      academicYear: tpAcademicYear.trim() || currentYear,
      semester: tpSemester,
      creditHours: credits,
      payBasis: tpBasis,
      rateUsed,
      calculatedAmount,
      bonusOrAdjustment: bonus || undefined,
      totalAmount,
      paidAmount,
      paymentStatus,
      paymentDate: tpPayDate || new Date().toISOString().split('T')[0],
      paymentMethod: tpMethod,
      receiptOrVoucherNo: tpVoucherNo.trim() || undefined,
      financeSynced: alreadySynced || shouldSyncExpense,
      notes: tpNotes.trim() || undefined,
      updatedAt: new Date().toISOString()
    };

    const nextList =
      editingTeacherPayId !== null
        ? teacherPayments.map((p) => (p.id === editingTeacherPayId ? record : p))
        : [record, ...teacherPayments];

    if (onSaveTeacherPayments) onSaveTeacherPayments(nextList);

    if (shouldSyncExpense) {
      onAddFinanceEntry({
        date: record.paymentDate,
        type: 'ወጪ',
        category: 'የመምህራን ኮርስ ክፍያ',
        description: `${record.teacherName} — ${record.courseTitle} (${getProgramShort(record.program, 'am')} · ${getSemesterLabel(record.semester, 'am')}${record.receiptOrVoucherNo ? ` · ሰነድ ${record.receiptOrVoucherNo}` : ''})`,
        amount: paidAmount,
        recordedBy: 'የመጽሐፍ ቅዱስ ት/ቤት'
      });
    }

    setIsTeacherPayModalOpen(false);
    setFeedbackBanner(
      t(
        `✓ ለመምህር "${record.teacherName}" (${record.courseTitle}) ${record.paidAmount.toLocaleString()} ብር ክፍያ ተመዝግቧል${shouldSyncExpense ? ' እና ወደ ፋይናንስ ወጪ መዝገብ ተላልፏል' : ''}።`,
        `✓ Recorded ${record.paidAmount.toLocaleString()} ETB payout for "${record.teacherName}" (${record.courseTitle}).`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 5000);
  };

  const handleQuickSettleTeacherPayment = (rec: BibleSchoolTeacherCoursePaymentRecord) => {
    const remaining = Math.max(0, (Number(rec.totalAmount) || 0) - (Number(rec.paidAmount) || 0));
    if (remaining <= 0) return;
    const today = new Date().toISOString().split('T')[0];
    const updated: BibleSchoolTeacherCoursePaymentRecord = {
      ...rec,
      paidAmount: rec.totalAmount,
      paymentStatus: 'ተከፍሏል',
      paymentDate: today,
      financeSynced: true,
      updatedAt: new Date().toISOString()
    };
    if (onSaveTeacherPayments) {
      onSaveTeacherPayments(teacherPayments.map((p) => (p.id === rec.id ? updated : p)));
    }
    onAddFinanceEntry({
      date: today,
      type: 'ወጪ',
      category: 'የመምህራን ኮርስ ክፍያ',
      description: `${rec.teacherName} — ${rec.courseTitle} (${getProgramShort(rec.program, 'am')} ቀሪ ክፍያ)`,
      amount: remaining,
      recordedBy: 'የመጽሐፍ ቅዱስ ት/ቤት'
    });
    setFeedbackBanner(
      t(
        `✓ ለ"${rec.teacherName}" ቀሪ ${remaining.toLocaleString()} ብር ተከፍሎ ወደ ፋይናንስ መዝገብ ገብቷል።`,
        `✓ Paid remaining ${remaining.toLocaleString()} ETB for "${rec.teacherName}".`
      )
    );
    setTimeout(() => setFeedbackBanner(''), 4500);
  };

  const filteredTeacherPayments = useMemo(() => {
    const q = normalizeAmharicSearchText(paySearch);
    return teacherPayments.filter((p) => {
      if (payProgramFilter !== 'all' && p.program !== payProgramFilter) return false;
      if (paySemesterFilter !== 'all' && p.semester !== paySemesterFilter) return false;
      if (payStatusFilter !== 'all' && p.paymentStatus !== payStatusFilter) return false;
      if (q) {
        const hay = `${normalizeAmharicSearchText(p.teacherName)} ${normalizeAmharicSearchText(p.courseTitle)} ${normalizeAmharicSearchText(p.courseCode || '')} ${normalizeAmharicSearchText(p.receiptOrVoucherNo || '')}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teacherPayments, payProgramFilter, paySemesterFilter, payStatusFilter, paySearch]);

  const teacherPaymentStats = useMemo(() => {
    let totalDue = 0;
    let totalPaid = 0;
    let degreePaid = 0;
    let diplomaPaid = 0;
    teacherPayments.forEach((p) => {
      const tot = Number(p.totalAmount) || 0;
      const pd = Number(p.paidAmount) || 0;
      totalDue += tot;
      totalPaid += pd;
      if (p.program === 'degree') degreePaid += pd;
      else diplomaPaid += pd;
    });
    return {
      count: teacherPayments.length,
      totalDue,
      totalPaid,
      remaining: Math.max(0, totalDue - totalPaid),
      degreePaid,
      diplomaPaid
    };
  }, [teacherPayments]);

  const handleExportTeacherPaymentsExcel = async () => {
    const XLSX = await import('xlsx');
    const rows = filteredTeacherPayments.map((p, idx) => ({
      'ተ.ቁ': idx + 1,
      'ዓ/ም': p.academicYear,
      'ሰሚስተር': getSemesterLabel(p.semester, 'am'),
      'የመምህር ስም': p.teacherName,
      'የኮርስ ኮድ': p.courseCode || '-',
      'ያስተማሩት ኮርስ': p.courseTitle,
      'ፕሮግራም': getProgramShort(p.program, 'am'),
      'ክሬዲት ሰዓት': p.creditHours,
      'የክፍያ መለኪያ': p.payBasis === 'per_credit' ? 'በክሬዲት ሰዓት' : 'በኮርስ',
      'ተመን (ብር)': p.rateUsed,
      'ተጨማሪ/ማስተካከያ (ብር)': p.bonusOrAdjustment || 0,
      'ጠቅላላ ክፍያ (ብር)': p.totalAmount,
      'የተከፈለ (ብር)': p.paidAmount,
      'ቀሪ (ብር)': Math.max(0, p.totalAmount - p.paidAmount),
      'ሁኔታ': p.paymentStatus,
      'የክፍያ ቀን': p.paymentDate,
      'የክፍያ መንገድ': p.paymentMethod || '-',
      'ደረሰኝ / ሰነድ ቁጥር': p.receiptOrVoucherNo || '-'
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows.length ? rows : [{ መልዕክት: 'ምንም የመምህራን ኮርስ ክፍያ የለም' }]),
      'የመምህራን_ኮርስ_ክፍያ'
    );
    XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_የመምህራን_ኮርስ_ክፍያ_${currentYear}.xlsx`);
  };

  // ==================== FINANCE QUICK RECONCILIATION STRIP ====================
  const ledgerSummary = useMemo(() => {
    let inc = 0;
    let exp = 0;
    finances.forEach((f) => {
      const amt = Number(f.amount) || 0;
      if (f.type === 'ገቢ') inc += amt;
      else exp += amt;
    });
    return { inc, exp, bal: inc - exp };
  }, [finances]);

  return (
    <div className="space-y-5 min-w-0 max-w-full">
      {feedbackBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-950 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* ===================== MODE 1: DEGREE & DIPLOMA STUDENTS ===================== */}
      {mode === 'students' && (
        <div ref={studentsRef} className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-blue-900" />
                  <span>
                    {t(
                      'የድግሪ እና የድፕሎማ ተማሪዎች ስም ዝርዝርና የሰሚስተር ክፍያ ክትትል',
                      'Degree & Diploma Students Roster and Tuition Tracking'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'የመጽሐፍ ቅዱስ ትምህርት ቤት ድግሪ እና ድፕሎማ ተማሪዎች መዝገብ ከቤተክርስቲያን ቋት ጋር የተገናኘ',
                    'Manage Bible School Degree & Diploma students with automated semester fee reconciliation'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => openAddStudentModal('degree')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('የድግሪ ተማሪ ጨምር', 'Add Degree Student')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddStudentModal('diploma')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('የድፕሎማ ተማሪ ጨምር', 'Add Diploma Student')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openStudentImportModal('json')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>{t('JSON / CSV / Excel መቀበያ', 'Import JSON / CSV / Excel')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBibleSchoolStudentsJson(filteredStudents, currentYear)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportStudentsExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('Excel', 'Excel')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportStudentsCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <ExportPhotoButton
                  targetRef={studentsRef}
                  fileName={`የመጽሐፍ_ቅዱስ_ተማሪዎች_${currentYear}`}
                  labelAm="በፎቶ (PNG)"
                  labelEn="Photo (PNG)"
                  variant="secondary"
                  compact
                />
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('የድግሪ ተማሪዎች (Degree)', 'Degree Students')}</div>
                <div className="text-xl font-extrabold text-blue-950 tabular-nums mt-0.5">
                  {studentStats.degreeTotal.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
                  {t('ወንድ', 'M')} {studentStats.degreeMale} · {t('ሴት', 'F')} {studentStats.degreeFemale}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('የድፕሎማ ተማሪዎች (Diploma)', 'Diploma Students')}</div>
                <div className="text-xl font-extrabold text-amber-900 tabular-nums mt-0.5">
                  {studentStats.diplomaTotal.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
                  {t('ወንድ', 'M')} {studentStats.diplomaMale} · {t('ሴት', 'F')} {studentStats.diplomaFemale}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('የተሰበሰበ የሰሚስተር ክፍያ', 'Collected Tuition')}</div>
                <div className="text-xl font-extrabold text-emerald-800 tabular-nums mt-0.5">
                  {studentStats.totalPaid.toLocaleString()} {t('ብር', 'ETB')}
                </div>
                <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
                  {t('ከተወሰነው', 'of')} {studentStats.totalDecidedFee.toLocaleString()} {t('ብር', 'ETB')} ({studentStats.pct}%)
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('ቀሪ ያልተከፈለ / የትቤቱ ገቢ ሚዛን', 'Remaining Due / School Ledger')}</div>
                <div className="text-xl font-extrabold text-rose-700 tabular-nums mt-0.5">
                  {studentStats.remaining.toLocaleString()} {t('ብር', 'ETB')}
                </div>
                <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
                  {onNavigateToFinanceLedger ? (
                    <button
                      type="button"
                      onClick={onNavigateToFinanceLedger}
                      className="text-blue-800 hover:underline font-bold cursor-pointer"
                    >
                      {t(
                        `የገቢና ወጪ መዝገብ ቀሪ፦ ${ledgerSummary.bal.toLocaleString()} ብር →`,
                        `Ledger Bal: ${ledgerSummary.bal.toLocaleString()} ETB →`
                      )}
                    </button>
                  ) : (
                    <span>{t(`ጠቅላላ ተማሪ፦ ${studentStats.totalStudents}`, `Total: ${studentStats.totalStudents}`)}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-2 print:hidden">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    { id: 'all', label: t(`ሁሉም (${students.length})`, `All (${students.length})`) },
                    { id: 'degree', label: t(`ድግሪ (${studentStats.degreeTotal})`, `Degree (${studentStats.degreeTotal})`) },
                    { id: 'diploma', label: t(`ድፕሎማ (${studentStats.diplomaTotal})`, `Diploma (${studentStats.diplomaTotal})`) }
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setProgramFilter(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                      programFilter === item.id
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value as 'all' | BibleSchoolSemesterKey)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="all">{t('ሁሉም ሰሚስተሮች', 'All Semesters')}</option>
                {SEMESTER_OPTIONS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {lang === 'en' ? s.labelEn : s.labelAm}
                  </option>
                ))}
              </select>

              <select
                value={studentChapelFilter}
                onChange={(e) => setStudentChapelFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
              >
                <option value="all">{t('ሁሉም ቻፕሎች', 'All Chapels')}</option>
                {chapelList.map((ch) => (
                  <option key={ch} value={ch}>
                    {chapelLabel(ch)}
                  </option>
                ))}
              </select>

              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={t('በስም፣ በመለያ ቁጥር ወይም በስልክ ፈልግ...', 'Search by name, code, or phone...')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
                />
              </div>
            </div>

            {/* Payment Status & Remaining Balance ("ቀሪውንም ማያ") Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 print:hidden">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'all',
                      label: t(`ሁሉም (${students.length})`, `All (${students.length})`),
                      activeCls: 'bg-slate-900 text-white border-slate-900'
                    },
                    {
                      id: 'has_balance',
                      label: t(
                        `ቀሪውን ማያ · ቀሪ ያለባቸው (${studentStats.withBalanceCount})`,
                        `Remaining Due (${studentStats.withBalanceCount})`
                      ),
                      activeCls: 'bg-rose-700 text-white border-rose-700'
                    },
                    {
                      id: 'paid_full',
                      label: t(
                        `ሙሉ ከፍለዋል (${studentStats.paidFullCount})`,
                        `Paid Full (${studentStats.paidFullCount})`
                      ),
                      activeCls: 'bg-emerald-700 text-white border-emerald-700'
                    },
                    {
                      id: 'partial',
                      label: t(
                        `ግማሽ / በከፊል (${studentStats.partialCount})`,
                        `Half / Partial (${studentStats.partialCount})`
                      ),
                      activeCls: 'bg-amber-600 text-white border-amber-600'
                    },
                    {
                      id: 'unpaid',
                      label: t(
                        `ያልከፈሉ (${studentStats.unpaidCount})`,
                        `Unpaid (${studentStats.unpaidCount})`
                      ),
                      activeCls: 'bg-slate-700 text-white border-slate-700'
                    }
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStudentPaymentFilter(item.id)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap tabular-nums ${
                      studentPaymentFilter === item.id
                        ? item.activeCls
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-[11px] font-bold tabular-nums bg-stone-50 border border-slate-200 rounded-lg px-2.5 py-1">
                <span className="text-slate-600">
                  {t('የተመረጡት የተከፈለ፦', 'Paid:')}{' '}
                  <strong className="text-emerald-700">
                    {filteredStudentTotals.paidSum.toLocaleString()} ብር
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span className="text-slate-600">
                  {t('ጠቅላላ ቀሪ፦', 'Total Remaining:')}{' '}
                  <strong
                    className={
                      filteredStudentTotals.balanceSum > 0
                        ? 'text-rose-700 font-extrabold'
                        : 'text-emerald-700 font-extrabold'
                    }
                  >
                    {filteredStudentTotals.balanceSum.toLocaleString()} ብር
                  </strong>
                </span>
              </div>
            </div>

            {/* Students Mobile/Tablet Card View (fits 100% inside viewport) */}
            <div className="lg:hidden space-y-2.5">
              {filteredStudents.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500 space-y-2">
                  <p className="font-bold">
                    {t(
                      'እስካሁን የተመዘገበ የድግሪ ወይም የድፕሎማ ተማሪ የለም።',
                      'No Degree or Diploma students registered yet.'
                    )}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAddStudentModal('degree')}
                      className="px-3 py-1.5 rounded-lg bg-blue-900 text-white text-xs font-bold cursor-pointer"
                    >
                      {t('+ የድግሪ ተማሪ መዝግብ', '+ Add Degree Student')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openAddStudentModal('diploma')}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
                    >
                      {t('+ የድፕሎማ ተማሪ መዝግብ', '+ Add Diploma Student')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openStudentImportModal('json')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <FileJson className="w-3 h-3" />
                      <span>{t('በJSON / CSV / Excel አስገባ', 'Import JSON / CSV / Excel')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                filteredStudents.map((st, idx) => {
                  const decided = resolveDecidedFeeForStudent(st);
                  const paid = Number(st.paidAmount) || 0;
                  const bal = Math.max(0, decided - paid);
                  const isFree = st.scholarshipStatus === 'ሙሉ ነጻ (Scholarship)';
                  return (
                    <div key={st.id} className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 break-words">
                            {idx + 1}. {st.name}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-x-2">
                            {st.studentCode && <span className="font-mono">{st.studentCode}</span>}
                            <span>{st.gender}</span>
                            {st.chapel && <span>{chapelLabel(st.chapel)}</span>}
                            {st.phone && <span className="font-mono">{st.phone}</span>}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold shrink-0 ${
                            st.program === 'degree'
                              ? 'bg-blue-50 text-blue-900 border border-blue-200'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {getProgramShort(st.program, lang)} · {st.yearLevel}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-2 border border-slate-100 tabular-nums">
                        <div>
                          <div className="text-[10px] text-slate-500">{t('የተወሰነ', 'Decided')}</div>
                          <div className="font-bold text-slate-900">
                            {isFree ? t('ነጻ', 'Free') : `${decided.toLocaleString()} ብር`}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">{t('የተከፈለ', 'Paid')}</div>
                          <div className="font-bold text-emerald-700">{paid.toLocaleString()} ብር</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">{t('ቀሪ', 'Balance')}</div>
                          <div className={`font-extrabold ${bal === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {bal.toLocaleString()} ብር
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1.5 border-t border-slate-100 print:hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px] text-slate-600">
                            {getSemesterLabel(st.semester, lang)} · {st.academicYear} ·{' '}
                            <span className="font-bold">{st.status}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {!isFree && bal > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOneClickStudentPayment(st, 'full')}
                                  className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                                  title={t('በአንድ ጠቅታ ሙሉ ከፍለዋል ብሎ መዝግብ', '1-Click Paid in Full')}
                                >
                                  {t('ሙሉ ከፍለዋል', 'Paid Full')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOneClickStudentPayment(st, 'half')}
                                  className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-extrabold cursor-pointer"
                                  title={t('በአንድ ጠቅታ ግማሽ (50%) ከፍሏል ብሎ መዝግብ', '1-Click Paid Half')}
                                >
                                  {t('ግማሽ ከፍሏል', 'Paid Half')}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (inlinePayStudentId === st.id) {
                                  setInlinePayStudentId(null);
                                  setInlinePayAmount('');
                                } else {
                                  setInlinePayStudentId(st.id);
                                  setInlinePayAmount(bal > 0 ? String(bal) : '');
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-[11px] font-bold cursor-pointer"
                            >
                              {t('የተወሰነ ብር', 'Custom')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openQuickPayModalForStudent(st)}
                              className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold cursor-pointer"
                            >
                              {t('ክፍያ', 'Pay')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditStudentModal(st)}
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
                              title={t('አርትዕ', 'Edit')}
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSaveStudents(students.filter((item) => item.id !== st.id))}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer"
                              title={t('ሰርዝ', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {inlinePayStudentId === st.id && (
                          <div className="flex flex-wrap items-center gap-1.5 bg-blue-50/70 border border-blue-200 rounded-lg p-2">
                            <input
                              type="number"
                              min="1"
                              value={inlinePayAmount}
                              onChange={(e) => setInlinePayAmount(e.target.value)}
                              placeholder={t('የተወሰነ ብር...', 'Amount...')}
                              className="w-28 px-2 py-1 rounded border border-blue-300 bg-white font-mono font-bold text-slate-900 tabular-nums"
                            />
                            <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                              {t('ቀሪ፦', 'Rem:')}{' '}
                              <strong className="text-rose-700">
                                {Math.max(
                                  0,
                                  decided - (paid + (Number(inlinePayAmount) || 0))
                                ).toLocaleString()}{' '}
                                ብር
                              </strong>
                            </span>
                            <button
                              type="button"
                              disabled={!inlinePayAmount || Number(inlinePayAmount) <= 0}
                              onClick={() =>
                                handleOneClickStudentPayment(
                                  st,
                                  'custom',
                                  Number(inlinePayAmount)
                                )
                              }
                              className="ml-auto px-2.5 py-1 rounded bg-blue-900 disabled:opacity-45 text-white font-extrabold cursor-pointer"
                            >
                              {t('መዝግብ', 'Save')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInlinePayStudentId(null);
                                setInlinePayAmount('');
                              }}
                              className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Students Desktop Table (Sticky Actions & Responsive Fit) */}
            <div className="hidden lg:block overflow-x-auto max-w-full border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">#</th>
                    <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">{t('መለያ', 'Code')}</th>
                    <th className="px-2.5 py-2.5 font-bold">{t('የተማሪ ሙሉ ስም', 'Full Name')}</th>
                    <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">{t('ጾታ', 'Sex')}</th>
                    <th className="px-2.5 py-2.5 font-bold">{t('ፕሮግራም / ሰሚስተር', 'Program & Sem')}</th>
                    <th className="px-2.5 py-2.5 font-bold text-right whitespace-nowrap">{t('የተወሰነ', 'Decided')}</th>
                    <th className="px-2.5 py-2.5 font-bold text-right whitespace-nowrap">{t('የተከፈለ', 'Paid')}</th>
                    <th className="px-2.5 py-2.5 font-bold text-right whitespace-nowrap">{t('ቀሪ', 'Balance')}</th>
                    <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">{t('ሁኔታ', 'Status')}</th>
                    <th className="px-2.5 py-2.5 font-bold text-right sticky right-0 bg-slate-900 print:hidden">{t('ተግባራት', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                        <div className="space-y-2">
                          <p className="font-bold">
                            {t(
                              'እስካሁን የተመዘገበ የድግሪ ወይም የድፕሎማ ተማሪ የለም።',
                              'No Degree or Diploma students registered yet.'
                            )}
                          </p>
                          <div className="flex justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => openAddStudentModal('degree')}
                              className="px-3 py-1.5 rounded-lg bg-blue-900 text-white text-xs font-bold cursor-pointer"
                            >
                              {t('+ የድግሪ ተማሪ መዝግብ', '+ Add Degree Student')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openAddStudentModal('diploma')}
                              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
                            >
                              {t('+ የድፕሎማ ተማሪ መዝግብ', '+ Add Diploma Student')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openStudentImportModal('json')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                            >
                              <FileJson className="w-3 h-3" />
                              <span>{t('በJSON / CSV / Excel አስገባ', 'Import JSON / CSV / Excel')}</span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st, idx) => {
                      const decided = resolveDecidedFeeForStudent(st);
                      const paid = Number(st.paidAmount) || 0;
                      const bal = Math.max(0, decided - paid);
                      const isFree = st.scholarshipStatus === 'ሙሉ ነጻ (Scholarship)';
                      return (
                        <tr key={st.id} className="hover:bg-slate-50 group">
                          <td className={`px-2.5 ${rowPad} tabular-nums text-slate-500`}>{idx + 1}</td>
                          <td className={`px-2.5 ${rowPad} font-mono text-[11px] text-slate-700 whitespace-nowrap`}>
                            {st.studentCode || '-'}
                          </td>
                          <td className={`px-2.5 ${rowPad}`}>
                            <div className="font-bold text-slate-900">{st.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {st.chapel ? chapelLabel(st.chapel) : ''}
                              {st.chapel && st.phone ? ' · ' : ''}
                              {st.phone || ''}
                            </div>
                          </td>
                          <td className={`px-2.5 ${rowPad} font-bold text-slate-700`}>{st.gender}</td>
                          <td className={`px-2.5 ${rowPad}`}>
                            <div
                              className={`font-extrabold ${
                                st.program === 'degree' ? 'text-blue-900' : 'text-amber-800'
                              }`}
                            >
                              {getProgramShort(st.program, lang)} · {st.yearLevel}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {getSemesterLabel(st.semester, lang)} · {st.academicYear}
                            </div>
                          </td>
                          <td className={`px-2.5 ${rowPad} text-right tabular-nums font-bold text-slate-800 whitespace-nowrap`}>
                            {isFree ? (
                              <span className="text-emerald-700">{t('ነጻ', 'Free')}</span>
                            ) : (
                              `${decided.toLocaleString()} ብር`
                            )}
                          </td>
                          <td className={`px-2.5 ${rowPad} text-right tabular-nums font-bold text-emerald-700 whitespace-nowrap`}>
                            {paid.toLocaleString()} ብር
                          </td>
                          <td
                            className={`px-2.5 ${rowPad} text-right tabular-nums font-extrabold whitespace-nowrap ${
                              bal === 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {bal.toLocaleString()} ብር
                          </td>
                          <td className={`px-2.5 ${rowPad}`}>
                            <div className="text-[11px] font-bold text-slate-800">{st.status}</div>
                            <div
                              className={`text-[10px] font-bold ${
                                isFree || bal === 0
                                  ? 'text-emerald-700'
                                  : paid > 0
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {isFree
                                ? t('ሙሉ ነጻ', 'Scholarship')
                                : bal === 0 && decided > 0
                                ? t('ሙሉ ከፍሏል', 'Paid in Full')
                                : paid > 0
                                ? t('በከፊል የከፈለ', 'Partial')
                                : decided === 0
                                ? t('ውሳኔ አልተሞላም', 'No Fee Set')
                                : t('አልከፈለም', 'Unpaid')}
                            </div>
                          </td>
                          <td className={`px-2.5 ${rowPad} text-right sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100 print:hidden`}>
                            {inlinePayStudentId === st.id ? (
                              <div className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 rounded-lg px-1.5 py-1">
                                <input
                                  type="number"
                                  min="1"
                                  autoFocus
                                  value={inlinePayAmount}
                                  onChange={(e) => setInlinePayAmount(e.target.value)}
                                  placeholder="ብር..."
                                  className="w-20 px-1.5 py-0.5 rounded border border-blue-300 bg-white font-mono font-bold text-slate-900 text-right tabular-nums"
                                />
                                <span
                                  className="text-[10px] font-bold text-rose-700 whitespace-nowrap tabular-nums"
                                  title={t('ከክፍያ በኋላ ቀሪ', 'Remaining after payment')}
                                >
                                  {t('ቀሪ', 'Rem')}:{' '}
                                  {Math.max(
                                    0,
                                    decided - (paid + (Number(inlinePayAmount) || 0))
                                  ).toLocaleString()}
                                </span>
                                <button
                                  type="button"
                                  disabled={!inlinePayAmount || Number(inlinePayAmount) <= 0}
                                  onClick={() =>
                                    handleOneClickStudentPayment(
                                      st,
                                      'custom',
                                      Number(inlinePayAmount)
                                    )
                                  }
                                  className="px-2 py-0.5 rounded bg-blue-900 disabled:opacity-45 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                                >
                                  {t('አስገባ', 'Add')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlinePayStudentId(null);
                                    setInlinePayAmount('');
                                  }}
                                  className="p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                                  title={t('ተው', 'Cancel')}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                {!isFree && bal > 0 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleOneClickStudentPayment(st, 'full')}
                                      className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                                      title={t(
                                        `በአንድ ጠቅታ ሙሉ (${bal.toLocaleString()} ብር) መዝግብ`,
                                        '1-Click Paid in Full'
                                      )}
                                    >
                                      {t('ሙሉ', 'Full')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleOneClickStudentPayment(st, 'half')}
                                      className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                                      title={t('በአንድ ጠቅታ ግማሽ (50%) መዝግብ', '1-Click Paid Half')}
                                    >
                                      {t('ግማሽ', 'Half')}
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlinePayStudentId(st.id);
                                    setInlinePayAmount(bal > 0 ? String(bal) : '');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-900 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                                  title={t('የተወሰነ ብር በቀጥታ መጻፊያ', 'Enter custom Birr amount')}
                                >
                                  {t('የተወሰነ', 'Custom')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openQuickPayModalForStudent(st)}
                                  className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                                  title={t('ሙሉ የክፍያ መመዝገቢያ (ደረሰኝና ቀን)', 'Full Payment Modal')}
                                >
                                  {t('ክፍያ', 'Pay')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditStudentModal(st)}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                                  title={t('አርትዕ', 'Edit')}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSaveStudents(students.filter((item) => item.id !== st.id))
                                  }
                                  className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                                  title={t('ሰርዝ', 'Delete')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredStudents.length > 0 && (
                  <tfoot className="bg-stone-100 border-t-2 border-slate-300 font-extrabold text-slate-900 text-xs">
                    <tr>
                      <td colSpan={5} className="px-2.5 py-2.5 text-right">
                        {t(
                          `ጠቅላላ (${filteredStudents.length} ተማሪዎች)፦`,
                          `Total (${filteredStudents.length} students):`
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {filteredStudentTotals.decidedSum.toLocaleString()} ብር
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums text-emerald-800 whitespace-nowrap">
                        {filteredStudentTotals.paidSum.toLocaleString()} ብር
                      </td>
                      <td
                        className={`px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap ${
                          filteredStudentTotals.balanceSum > 0
                            ? 'text-rose-700'
                            : 'text-emerald-800'
                        }`}
                      >
                        {filteredStudentTotals.balanceSum.toLocaleString()} ብር
                      </td>
                      <td colSpan={2} className="px-2.5 py-2.5 text-[11px] text-slate-600 font-bold">
                        {filteredStudentTotals.balanceSum > 0
                          ? t('ቀሪ የሚጠበቅ ክፍያ', 'Remaining Balance Due')
                          : t('ሁሉም ተከፍሏል', 'All Paid')}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODE 2: SEMESTER FEE DECISIONS ===================== */}
      {mode === 'fee_decisions' && (
        <div ref={feeDecisionsRef} className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-blue-900" />
                  <span>
                    {t(
                      'የሰሚስተሩ ክፍያ ውሳኔ (ለድግሪ እና ለድፕሎማ)',
                      'Semester Fee Decisions (Degree & Diploma Tuition Policy)'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'በየሰሚስተሩ ለድግሪ እና ለድፕሎማ ተማሪዎች የሚወሰነውን የትምህርት፣ የምዝገባ እና የመጽሐፍ/ፈተና ክፍያ በግልጽ ይመዝግቡ። ውሳኔው ከተማሪዎች ዕዳ ስሌት ጋር በቀጥታ ይያያዛል።',
                    'Record official per-semester fee schedules approved for Degree and Diploma students; automatically computes every student’s balance.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => openAddFeeDecisionModal('degree')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('የድግሪ ክፍያ ውሳኔ ጨምር', 'Add Degree Decision')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddFeeDecisionModal('diploma')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('የድፕሎማ ክፍያ ውሳኔ ጨምር', 'Add Diploma Decision')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportFeeDecisionsExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{t('Excel', 'Excel')}</span>
                </button>
                <ExportPhotoButton
                  targetRef={feeDecisionsRef}
                  fileName={`የሰሚስተሩ_ክፍያ_ውሳኔ_${currentYear}`}
                  labelAm="በፎቶ (PNG)"
                  labelEn="Photo (PNG)"
                  variant="secondary"
                  compact
                />
              </div>
            </div>

            {/* Decisions Responsive Card Layout (Mobile, Tablet & Compact Screens) */}
            <div className="lg:hidden space-y-3">
              {feeDecisions.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                  <p className="font-bold">
                    {t(
                      'እስካሁን የሰሚስተሩ ክፍያ ውሳኔ አልተመዘገበም። ከላይ ባሉት አዝራሮች የድግሪና የድፕሎማ ክፍያ ውሳኔ ይመዝግቡ።',
                      'No semester fee decisions recorded yet.'
                    )}
                  </p>
                </div>
              ) : (
                feeDecisions.map((fd) => {
                  const total =
                    (Number(fd.tuitionAmount) || 0) +
                    (Number(fd.registrationFee) || 0) +
                    (Number(fd.bookAndExamFee) || 0);
                  const matchedStudents = students.filter(
                    (s) =>
                      s.program === fd.program &&
                      s.semester === fd.semester &&
                      String(s.academicYear || currentYear) === String(fd.year)
                  );
                  const collectedInDecision = matchedStudents.reduce(
                    (acc, s) => acc + (Number(s.paidAmount) || 0),
                    0
                  );
                  return (
                    <div
                      key={fd.id}
                      className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                                fd.program === 'degree'
                                  ? 'bg-blue-50 text-blue-900 border border-blue-200'
                                  : 'bg-amber-50 text-amber-900 border border-amber-200'
                              }`}
                            >
                              {getProgramShort(fd.program, lang)}
                            </span>
                            <span className="font-extrabold text-slate-900">
                              {fd.year} ዓ/ም · {getSemesterLabel(fd.semester, lang)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {t(`${matchedStudents.length} ተማሪዎች`, `${matchedStudents.length} students`)}
                            {fd.decisionRef ? ` · ${fd.decisionRef}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 print:hidden shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditFeeDecisionModal(fd)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-900 font-bold cursor-pointer"
                            title={t('አርትዕ', 'Edit')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>{t('አርትዕ', 'Edit')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSaveFeeDecisions(feeDecisions.filter((d) => d.id !== fd.id))
                            }
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                            title={t('ሰርዝ', 'Delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-100 rounded-xl p-2.5 tabular-nums">
                        <div>
                          <div className="text-[10px] text-slate-500">{t('የትምህርት ክፍያ', 'Tuition')}</div>
                          <div className="font-bold text-slate-800">{(fd.tuitionAmount || 0).toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">{t('ምዝገባ', 'Reg. Fee')}</div>
                          <div className="font-bold text-slate-800">{(fd.registrationFee || 0).toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">{t('መጽሐፍ/ፈተና', 'Book/Exam')}</div>
                          <div className="font-bold text-slate-800">{(fd.bookAndExamFee || 0).toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">{t('ጠቅላላ ውሳኔ', 'Total Decided')}</div>
                          <div className="font-extrabold text-blue-950">{total.toLocaleString()} {t('ብር', 'ETB')}</div>
                          <div className="text-[10px] font-semibold text-emerald-700">
                            {t('የተሰበሰበ፦', 'Paid:')} {collectedInDecision.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {(fd.dueDate || fd.approvedBy || fd.decisionNotes) && (
                        <div className="text-[11px] text-slate-600 space-y-1 pt-1 border-t border-slate-100">
                          {fd.dueDate && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-700">{t('የመጨረሻ ቀን፦', 'Due:')}</span>
                              <DualDateBadge value={fd.dueDate} mode="inline" />
                            </div>
                          )}
                          {fd.approvedBy && (
                            <div className="break-words">
                              <span className="font-bold text-slate-700">{t('ያጸደቀው፦ ', 'Approved by: ')}</span>
                              <span>{fd.approvedBy}</span>
                            </div>
                          )}
                          {fd.decisionNotes && (
                            <div className="text-slate-600 break-words">{fd.decisionNotes}</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Decisions Desktop Table (Compact 6-column Screen-Fit Layout with Sticky Actions) */}
            <div className="hidden lg:block overflow-x-auto max-w-full border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">{t('ዓ/ም እና ሰሚስተር', 'Year & Semester')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('ፕሮግራም', 'Program')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('የክፍያ ዝርዝር (ብር)', 'Fee Breakdown')}</th>
                    <th className="px-3 py-2.5 font-bold text-right">{t('ጠቅላላ እና የተሰበሰበ', 'Total & Collected')}</th>
                    <th className="px-3 py-2.5 font-bold">{t('ውሳኔ ቁጥር፣ ቀን እና ያጸደቀው', 'Ref, Due Date & Approval')}</th>
                    <th className="px-3 py-2.5 font-bold text-right sticky right-0 bg-slate-900 print:hidden">{t('ተግባር', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {feeDecisions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        <div className="space-y-2">
                          <p className="font-bold">
                            {t(
                              'እስካሁን የሰሚስተሩ ክፍያ ውሳኔ አልተመዘገበም። ከላይ ባሉት አዝራሮች የድግሪና የድፕሎማ ክፍያ ውሳኔ ይመዝግቡ።',
                              'No semester fee decisions recorded yet.'
                            )}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    feeDecisions.map((fd) => {
                      const total =
                        (Number(fd.tuitionAmount) || 0) +
                        (Number(fd.registrationFee) || 0) +
                        (Number(fd.bookAndExamFee) || 0);
                      const matchedStudents = students.filter(
                        (s) =>
                          s.program === fd.program &&
                          s.semester === fd.semester &&
                          String(s.academicYear || currentYear) === String(fd.year)
                      );
                      const collectedInDecision = matchedStudents.reduce(
                        (acc, s) => acc + (Number(s.paidAmount) || 0),
                        0
                      );
                      return (
                        <tr key={fd.id} className="hover:bg-slate-50 group">
                          <td className={`px-3 ${rowPad} align-top`}>
                            <div className="font-extrabold tabular-nums text-slate-900">{fd.year} ዓ/ም</div>
                            <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                              {getSemesterLabel(fd.semester, lang)}
                            </div>
                          </td>
                          <td className={`px-3 ${rowPad} align-top`}>
                            <span
                              className={`inline-block font-extrabold ${
                                fd.program === 'degree' ? 'text-blue-900' : 'text-amber-800'
                              }`}
                            >
                              {getProgramShort(fd.program, lang)}
                            </span>
                            <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                              {t(`${matchedStudents.length} ተማሪ`, `${matchedStudents.length} students`)}
                            </div>
                          </td>
                          <td className={`px-3 ${rowPad} align-top tabular-nums text-[11px] text-slate-700 space-y-0.5`}>
                            <div>{t('ትምህርት፦', 'Tuition:')} <span className="font-bold text-slate-900">{(fd.tuitionAmount || 0).toLocaleString()}</span></div>
                            <div>{t('ምዝገባ፦', 'Reg:')} <span className="font-bold text-slate-900">{(fd.registrationFee || 0).toLocaleString()}</span> · {t('መጽሐፍ፦', 'Book:')} <span className="font-bold text-slate-900">{(fd.bookAndExamFee || 0).toLocaleString()}</span></div>
                          </td>
                          <td className={`px-3 ${rowPad} align-top text-right tabular-nums`}>
                            <div className="font-extrabold text-blue-950">
                              {total.toLocaleString()} {t('ብር', 'ETB')}
                            </div>
                            <div className="text-[10px] font-semibold text-emerald-700 mt-0.5">
                              {t('የተሰበሰበ፦', 'Paid:')} {collectedInDecision.toLocaleString()}
                            </div>
                          </td>
                          <td className={`px-3 ${rowPad} align-top max-w-xs`}>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {fd.decisionRef && <span className="font-mono text-[11px] text-slate-700">{fd.decisionRef}</span>}
                              {fd.dueDate && <DualDateBadge value={fd.dueDate} mode="inline" />}
                            </div>
                            <div className="font-bold text-slate-800 mt-0.5 break-words">{fd.approvedBy || '-'}</div>
                            {fd.decisionNotes && (
                              <div className="text-[11px] text-slate-600 mt-0.5 break-words">{fd.decisionNotes}</div>
                            )}
                          </td>
                          <td className={`px-3 ${rowPad} align-top text-right sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100 print:hidden`}>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditFeeDecisionModal(fd)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-900 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                title={t('አርትዕ', 'Edit')}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>{t('አርትዕ', 'Edit')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSaveFeeDecisions(feeDecisions.filter((d) => d.id !== fd.id))
                                }
                                className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                                title={t('ሰርዝ', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Linked Teacher Course Payment Rates Summary Card */}
            <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold text-slate-900">
                  {t(
                    'የመምህራን ኮርስ ማስተማሪያ ክፍያ ተመን (ለድግሪ እና ለድፕሎማ)',
                    'Instructor Course Teaching Payment Rates (Degree & Diploma)'
                  )}
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  {t('ድግሪ፦', 'Degree:')}{' '}
                  <strong className="text-blue-950">
                    {resolvedRateConfig.degreeRate.toLocaleString()} {t('ብር', 'ETB')}
                  </strong>{' '}
                  ({resolvedRateConfig.degreeBasis === 'per_credit' ? t('በ1 ክሬዲት', 'per credit') : t('በ1 ኮርስ', 'per course')})
                  {' · '}
                  {t('ድፕሎማ፦', 'Diploma:')}{' '}
                  <strong className="text-amber-900">
                    {resolvedRateConfig.diplomaRate.toLocaleString()} {t('ብር', 'ETB')}
                  </strong>{' '}
                  ({resolvedRateConfig.diplomaBasis === 'per_credit' ? t('በ1 ክሬዲት', 'per credit') : t('በ1 ኮርስ', 'per course')})
                </div>
              </div>
              {onNavigateMode && (
                <button
                  type="button"
                  onClick={() => onNavigateMode('teacher_payments')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap print:hidden"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>{t('የመምህራን ክፍያ ተመንና መክፈያ ክፈት', 'Open Teacher Rates & Payouts')}</span>
                </button>
              )}
            </div>

            {/* Linked Dynamic Upper-Structure Split (%) Summary Card */}
            <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold text-slate-900">
                  {t(
                    'የላይኛው መዋቅር ተለዋዋጭ ፐርሰንታዊ ክፍፍል (ዋና መምሪያ እና ቀጠና)',
                    'Dynamic Upper-Structure Revenue Split (Head Office & Zonal)'
                  )}
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  {t('ዋና ጽ/ቤት፦', 'Head Office:')}{' '}
                  <strong className="text-blue-950">
                    {upperSplitQuickSummary.headOfficeAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })} {t('ብር', 'ETB')}
                  </strong>
                  {' · '}
                  {t('ቀጠና፦', 'Zonal Office:')}{' '}
                  <strong className="text-indigo-900">
                    {upperSplitQuickSummary.zonalOfficeAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })} {t('ብር', 'ETB')}
                  </strong>
                  {' · '}
                  {t('ት/ቤቱ ቀሪ፦', 'School Retained:')}{' '}
                  <strong className="text-emerald-800">
                    {upperSplitQuickSummary.schoolRetainedAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })} {t('ብር', 'ETB')}
                  </strong>
                  {' · '}
                  <span className="text-slate-500">
                    {t(
                      `ከ${upperSplitQuickSummary.eligibleStudents} ከፋይ ተማሪዎች (${upperSplitQuickSummary.excludedStudents} ተገለዋል · ምዝገባ/ሌላ 100% ለት/ቤቱ${upperSplitQuickSummary.excludedNonTuitionTotal > 0 ? `፦ ${upperSplitQuickSummary.excludedNonTuitionTotal.toLocaleString()} ብር` : ''})`,
                      `${upperSplitQuickSummary.eligibleStudents} paying (${upperSplitQuickSummary.excludedStudents} excluded · reg/other 100% school${upperSplitQuickSummary.excludedNonTuitionTotal > 0 ? `: ${upperSplitQuickSummary.excludedNonTuitionTotal.toLocaleString()} ETB` : ''})`
                    )}
                  </span>
                </div>
              </div>
              {onNavigateMode && (
                <button
                  type="button"
                  onClick={() => onNavigateMode('upper_split')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap print:hidden"
                >
                  <Landmark className="w-3.5 h-3.5" />
                  <span>{t('የላይኛው መዋቅር ክፍፍል (%) ክፈት', 'Open Upper Split (%)')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODE 3: BIBLE SCHOOL TEACHERS PROFILE ===================== */}
      {mode === 'teachers' && (
        <div ref={teachersRef} className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-blue-900" />
                  <span>
                    {t(
                      'የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን ፕሮፋይል',
                      'Bible School Instructors Profile Directory'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'የመምህራን የትምህርት ደረጃ፣ የሚያስተምሯቸው ኮርሶች፣ ፕሮግራም (ድግሪ/ድፕሎማ)፣ ፎቶ እና ሙሉ የአገልግሎት ፕሮፋይል',
                    'Full academic credentials, assigned courses, Degree/Diploma teaching scope, photos & instructor profiles'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={openAddTeacherModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('አዲስ መምህር ጨምር', 'Add Instructor Profile')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openTeacherImportModal('json')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>{t('JSON / Excel / CSV መቀበያ', 'Import JSON / Excel / CSV')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBibleSchoolTeachersJson(filteredTeachers, currentYear)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportTeachersExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('Excel', 'Excel')}</span>
                </button>
                <div className="flex items-center gap-0.5 bg-slate-100 rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => setTeacherViewMode('cards')}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      teacherViewMode === 'cards' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
                    }`}
                    title={t('በካርድ እይታ', 'Card View')}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTeacherViewMode('table')}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      teacherViewMode === 'table' ? 'bg-white text-blue-900 shadow-xs' : 'text-slate-600'
                    }`}
                    title={t('በሠንጠረዥ እይታ', 'Table View')}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ExportPhotoButton
                  targetRef={teachersRef}
                  fileName={`የመጽሐፍ_ቅዱስ_ትቤት_መምህራን_${currentYear}`}
                  labelAm="በፎቶ (PNG)"
                  labelEn="Photo (PNG)"
                  variant="secondary"
                  compact
                />
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 print:hidden">
              <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    { id: 'all', label: t(`ሁሉም (${teachers.length})`, `All (${teachers.length})`) },
                    { id: 'degree', label: t('ለድግሪ ብቻ', 'Degree Only') },
                    { id: 'diploma', label: t('ለድፕሎማ ብቻ', 'Diploma Only') },
                    { id: 'both', label: t('ለሁለቱም', 'Both Programs') }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTeacherProgramFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      teacherProgramFilter === tab.id
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder={t('መምህር፣ ኮርስ ወይም የትምህርት ደረጃ ፈልግ...', 'Search instructor, course, degree...')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
                />
              </div>
            </div>

            {/* Instructors Content */}
            {filteredTeachers.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500 space-y-3">
                <p className="font-bold">
                  {t('እስካሁን የመጽሐፍ ቅዱስ ትምህርት ቤት መምህር አልተመዘገበም።', 'No instructors registered yet.')}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={openAddTeacherModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('የመጀመሪያውን መምህር ፕሮፋይል ፍጠር', 'Add First Instructor Profile')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openTeacherImportModal('json')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-700 text-white font-bold cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('በJSON / Excel / CSV አስገባ', 'Import JSON / Excel / CSV')}</span>
                  </button>
                </div>
              </div>
            ) : teacherViewMode === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredTeachers.map((bt) => (
                  <div
                    key={bt.id}
                    className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <PersonAvatarBadge
                          name={bt.name}
                          gender={bt.gender}
                          photoDataUrl={bt.photoDataUrl}
                          photoStorageKey={bt.photoStorageKey}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-extrabold text-slate-900 break-words leading-snug">{bt.name}</h4>
                          <div className="text-[11px] font-bold text-blue-900 mt-0.5 break-words leading-snug">
                            {bt.qualification}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {bt.employmentType} · {bt.status}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                        <div>
                          <span className="text-slate-500 font-semibold">{t('ፕሮግራም፦ ', 'Program: ')}</span>
                          <span className="font-bold text-slate-900">
                            {bt.programScope === 'both'
                              ? t('ድግሪ እና ድፕሎማ', 'Degree & Diploma')
                              : getProgramShort(bt.programScope, lang)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">{t('ትምህርቶች፦ ', 'Courses: ')}</span>
                          <span className="font-semibold text-slate-800">{bt.coursesTaught}</span>
                        </div>
                        {(bt.phone || bt.email) && (
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-0.5">
                            {bt.phone && (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Phone className="w-3 h-3" />
                                {bt.phone}
                              </span>
                            )}
                            {bt.email && (
                              <span className="inline-flex items-center gap-1 break-words leading-snug">
                                <Mail className="w-3 h-3" />
                                {bt.email}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 print:hidden">
                      <button
                        type="button"
                        onClick={() => setViewingTeacher(bt)}
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-blue-900 hover:underline cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('ሙሉ ፕሮፋይል እይ', 'View Profile')}</span>
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openTeacherCoursePaymentModal({ teacher: bt })}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                          title={t('ኮርስ ያስተማሩበትን ክፈል', 'Pay Course Honorarium')}
                        >
                          <Wallet className="w-3 h-3" />
                          <span>{t('ክፈል', 'Pay')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditTeacherModal(bt)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                          title={t('አርትዕ', 'Edit')}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveTeachers(teachers.filter((item) => item.id !== bt.id))}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title={t('ሰርዝ', 'Delete')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto max-w-full border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-900 text-white">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">#</th>
                      <th className="px-3 py-2.5 font-bold">{t('የመምህር ስም', 'Instructor')}</th>
                      <th className="px-3 py-2.5 font-bold">{t('የትምህርት ደረጃ', 'Qualification')}</th>
                      <th className="px-3 py-2.5 font-bold">{t('ፕሮግራም', 'Program')}</th>
                      <th className="px-3 py-2.5 font-bold">{t('የሚያስተምሯቸው ትምህርቶች', 'Courses')}</th>
                      <th className="px-3 py-2.5 font-bold">{t('ቅጥር / አበል', 'Type & Pay')}</th>
                      <th className="px-3 py-2.5 font-bold">{t('ስልክ / ኢሜይል', 'Contact')}</th>
                      <th className="px-3 py-2.5 font-bold text-right sticky right-0 bg-slate-900 print:hidden">{t('ተግባር', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredTeachers.map((bt, idx) => (
                      <tr key={bt.id} className="hover:bg-slate-50 group">
                        <td className={`px-3 ${rowPad} tabular-nums text-slate-500`}>{idx + 1}</td>
                        <td className={`px-3 ${rowPad}`}>
                          <div className="flex items-center gap-2">
                            <PersonAvatarBadge
                              name={bt.name}
                              gender={bt.gender}
                              photoDataUrl={bt.photoDataUrl}
                              photoStorageKey={bt.photoStorageKey}
                              size="sm"
                            />
                            <div>
                              <div className="font-bold text-slate-900">{bt.name}</div>
                              <div className="text-[10px] text-slate-500">{bt.gender} · {bt.status}</div>
                            </div>
                          </div>
                        </td>
                        <td className={`px-3 ${rowPad} font-bold text-blue-900`}>{bt.qualification}</td>
                        <td className={`px-3 ${rowPad} font-semibold text-slate-800 whitespace-nowrap`}>
                          {bt.programScope === 'both'
                            ? t('ድግሪና ድፕሎማ', 'Both')
                            : getProgramShort(bt.programScope, lang)}
                        </td>
                        <td className={`px-3 ${rowPad} text-slate-700 max-w-xs`}>{bt.coursesTaught}</td>
                        <td className={`px-3 ${rowPad} tabular-nums`}>
                          <div className="font-semibold text-slate-800">{bt.employmentType}</div>
                          {bt.monthlyCompensation ? (
                            <div className="text-[11px] text-emerald-700 font-bold">
                              {bt.monthlyCompensation.toLocaleString()} ብር
                            </div>
                          ) : null}
                        </td>
                        <td className={`px-3 ${rowPad}`}>
                          <div className="font-mono text-[11px] text-slate-700">{bt.phone || '-'}</div>
                          {bt.email && <div className="text-[10px] text-slate-500">{bt.email}</div>}
                        </td>
                        <td className={`px-3 ${rowPad} text-right sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100 print:hidden`}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openTeacherCoursePaymentModal({ teacher: bt })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              title={t('ኮርስ ያስተማሩበትን ክፈል', 'Pay Course Honorarium')}
                            >
                              <Wallet className="w-3 h-3" />
                              <span>{t('ክፈል', 'Pay')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewingTeacher(bt)}
                              className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-800 cursor-pointer"
                              title={t('ፕሮፋይል እይ', 'View Profile')}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTeacherModal(bt)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                              title={t('አርትዕ', 'Edit')}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSaveTeachers(teachers.filter((item) => item.id !== bt.id))}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                              title={t('ሰርዝ', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODE 4: BIBLE SCHOOL COURSES / SUBJECT TYPES ===================== */}
      {mode === 'courses' && (
        <div ref={coursesRef} className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-blue-900" />
                  <span>
                    {t(
                      'የመጽሐፍ ቅዱስ ትምህርት ቤት የትምህርት ዓይነቶች (Courses & Subjects)',
                      'Bible School Courses & Curriculum Catalog'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'ለድግሪ እና ለድፕሎማ ፕሮግራሞች የሚሰጡ የትምህርት ዓይነቶች ዝርዝር፣ ኮድ፣ ክሬዲት እና የተመደቡ መምህራን — በJSON፣ Excel ወይም CSV መቀበያ',
                    'Manage Degree & Diploma subjects, course codes, credit hours, and assigned instructors via JSON, Excel, or CSV'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => openAddCourseModal('degree')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('አዲስ የትምህርት ዓይነት ጨምር', 'Add Course')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCourseImportModal('json')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>{t('የኮርስ ዓይነቶች JSON መቀበያ', 'Courses JSON Receiver')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBibleSchoolCoursesJson(filteredCourses, currentYear)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCoursesExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <ExportPhotoButton
                  targetRef={coursesRef}
                  fileName={`የመጽሐፍ_ቅዱስ_ትቤት_የትምህርት_ዓይነቶች_${currentYear}`}
                  labelAm="በፎቶ (PNG)"
                  labelEn="Photo (PNG)"
                  variant="secondary"
                  compact
                />
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('ጠቅላላ የትምህርት ዓይነቶች', 'Total Courses')}</div>
                <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {courseStats.total.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {t('የሁለቱም ፕሮግራም፦', 'Shared:')} {courseStats.both}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('የድግሪ ትምህርቶች (Degree)', 'Degree Courses')}</div>
                <div className="text-xl font-extrabold text-blue-950 tabular-nums mt-0.5">
                  {courseStats.degree.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {t('ድግሪ + የጋራ፦', 'Incl. Shared:')} {courseStats.degree + courseStats.both}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('የድፕሎማ ትምህርቶች (Diploma)', 'Diploma Courses')}</div>
                <div className="text-xl font-extrabold text-amber-900 tabular-nums mt-0.5">
                  {courseStats.diploma.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {t('ድፕሎማ + የጋራ፦', 'Incl. Shared:')} {courseStats.diploma + courseStats.both}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('ጠቅላላ የክሬዲት ሰዓት', 'Total Credit Hours')}</div>
                <div className="text-xl font-extrabold text-emerald-800 tabular-nums mt-0.5">
                  {courseStats.totalCredits.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {t('የተመዘገቡ መምህራን፦', 'Instructors:')} {teachers.length}
                </div>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      { id: 'all', label: t(`ሁሉም (${courses.length})`, `All (${courses.length})`) },
                      { id: 'degree', label: t('ድግሪ', 'Degree') },
                      { id: 'diploma', label: t('ድፕሎማ', 'Diploma') },
                      { id: 'both', label: t('ለሁለቱም', 'Both') }
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCourseProgramFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        courseProgramFilter === tab.id
                          ? 'bg-blue-900 text-white'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <select
                  value={courseSemesterFilter}
                  onChange={(e) => setCourseSemesterFilter(e.target.value as 'all' | BibleSchoolSemesterKey)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value="all">{t('ሁሉም ሰሚስተሮች', 'All Semesters')}</option>
                  {SEMESTER_OPTIONS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {lang === 'en' ? s.labelEn : s.labelAm}
                    </option>
                  ))}
                </select>
                {courseYearOptions.length > 0 && (
                  <select
                    value={courseYearFilter}
                    onChange={(e) => setCourseYearFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold tabular-nums"
                  >
                    <option value="all">{t('ሁሉም ዓ/ም', 'All Academic Years')}</option>
                    {courseYearOptions.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr} {t('ዓ/ም', 'E.C.')}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder={t('የትምህርት ዓይነት፣ ኮድ፣ ምድብ ወይም መምህር ፈልግ...', 'Search course, code, category, instructor...')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
                />
              </div>
            </div>

            {/* Courses Empty State / Mobile Cards / Desktop Table */}
            {filteredCourses.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500 space-y-3">
                <p className="font-bold">
                  {t(
                    'እስካሁን የትምህርት ዓይነት አልተመዘገበም። በእጅ ይጨምሩ ወይም በJSON / Excel / CSV ይቀበሉ።',
                    'No courses registered yet. Add manually or import via JSON / Excel / CSV.'
                  )}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAddCourseModal('degree')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('የመጀመሪያውን ትምህርት መዝግብ', 'Add First Course')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCourseImportModal('json')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-700 text-white font-bold cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('በJSON / Excel / CSV አስገባ', 'Import JSON / Excel / CSV')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="lg:hidden space-y-2.5">
                  {filteredCourses.map((c, idx) => (
                    <div key={c.id} className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 break-words">
                            {idx + 1}. {c.title}
                          </div>
                          {c.titleEn && <div className="text-[11px] text-slate-500">{c.titleEn}</div>}
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {c.courseCode || c.sourceId ? `${c.courseCode || c.sourceId} · ` : ''}
                            {c.program === 'both' ? t('ድግሪና ድፕሎማ', 'Both') : getProgramShort(c.program, lang)}
                            {c.academicYear ? ` · ${c.academicYear} ዓ/ም` : ''}
                            {c.semester ? ` · ${getSemesterLabel(c.semester, lang)}` : ''}
                            {c.creditHours ? ` · ${c.creditHours} ${t('ክሬዲት', 'Cr')}` : ''}
                          </div>
                          {c.schedule && (
                            <div className="text-[11px] text-slate-600 mt-0.5">{c.schedule}</div>
                          )}
                        </div>
                        <span className="text-[11px] font-bold text-slate-700 shrink-0">{c.status}</span>
                      </div>
                      {(c.category || c.instructorName || c.enrolledStudentCount !== undefined) && (
                        <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            {c.category && <span>{c.category}</span>}
                            {c.category && (c.instructorName || c.remarks) && <span> · </span>}
                            {c.instructorName ? (
                              <span className="font-bold text-blue-900">
                                {t('መምህር፦ ', 'Instructor: ')}{c.instructorName}
                              </span>
                            ) : (
                              <span className="font-bold text-amber-700">{t('መምህር አልተመደበም', 'Unassigned')}</span>
                            )}
                          </div>
                          {c.enrolledStudentCount !== undefined && (
                            <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                              {t('ውጤት፦', 'Graded:')} {c.gradedStudentCount ?? 0}/{c.enrolledStudentCount}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex justify-end gap-1.5 pt-1 border-t border-slate-100 print:hidden">
                        <button
                          type="button"
                          onClick={() => openTeacherCoursePaymentModal({ course: c })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold cursor-pointer"
                        >
                          <Wallet className="w-3 h-3" />
                          <span>{t('ለመምህር ክፈል', 'Pay Teacher')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCourseModal(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>{t('አርትዕ', 'Edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => saveCoursesSafe(courses.filter((item) => item.id !== c.id))}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer"
                          title={t('ሰርዝ', 'Delete')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden lg:block overflow-x-auto max-w-full border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-900 text-white">
                      <tr>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">#</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">{t('ኮድ / መለያ', 'Code / ID')}</th>
                        <th className="px-3 py-2.5 font-bold">{t('የትምህርት ዓይነት / ምድብ', 'Course Title & Schedule')}</th>
                        <th className="px-3 py-2.5 font-bold">{t('ፕሮግራም / ዓ/ም', 'Program & Term')}</th>
                        <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ክሬዲት', 'Credits')}</th>
                        <th className="px-3 py-2.5 font-bold">{t('መምህር', 'Instructor')}</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">{t('ሁኔታ / ውጤት', 'Status & Grading')}</th>
                        <th className="px-3 py-2.5 font-bold text-right sticky right-0 bg-slate-900 print:hidden">{t('ተግባር', 'Actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredCourses.map((c, idx) => (
                        <tr key={c.id} className="hover:bg-slate-50 group">
                          <td className={`px-3 ${rowPad} tabular-nums text-slate-500`}>{idx + 1}</td>
                          <td className={`px-3 ${rowPad} font-mono text-[11px] text-slate-700 whitespace-nowrap`}>
                            {c.courseCode || c.sourceId || '-'}
                          </td>
                          <td className={`px-3 ${rowPad}`}>
                            <div className="font-bold text-slate-900">{c.title}</div>
                            <div className="text-[11px] text-slate-500">
                              {c.titleEn ? `${c.titleEn}` : ''}
                              {c.titleEn && c.category ? ' · ' : ''}
                              {c.category || ''}
                            </div>
                            {c.schedule && (
                              <div className="text-[10px] text-indigo-800 font-semibold mt-0.5">
                                {c.schedule}
                              </div>
                            )}
                          </td>
                          <td className={`px-3 ${rowPad} whitespace-nowrap`}>
                            <div
                              className={`font-extrabold ${
                                c.program === 'degree'
                                  ? 'text-blue-900'
                                  : c.program === 'diploma'
                                    ? 'text-amber-800'
                                    : 'text-indigo-900'
                              }`}
                            >
                              {c.program === 'both'
                                ? t('ድግሪና ድፕሎማ', 'Both Programs')
                                : getProgramShort(c.program, lang)}
                              {c.academicYear ? ` · ${c.academicYear}` : c.yearLevel ? ` · ${c.yearLevel}` : ''}
                            </div>
                            {c.semester && (
                              <div className="text-[10px] text-slate-500">{getSemesterLabel(c.semester, lang)}</div>
                            )}
                          </td>
                          <td className={`px-3 ${rowPad} text-right tabular-nums font-bold text-slate-800 whitespace-nowrap`}>
                            {c.creditHours ? `${c.creditHours}` : '-'}
                          </td>
                          <td className={`px-3 ${rowPad} font-semibold text-slate-800`}>
                            {c.instructorName ? (
                              c.instructorName
                            ) : (
                              <span className="text-amber-700 font-bold text-[11px]">
                                {t('አልተመደበም', 'Unassigned')}
                              </span>
                            )}
                          </td>
                          <td className={`px-3 ${rowPad} text-[11px] whitespace-nowrap`}>
                            <div className="font-bold text-slate-700">{c.status}</div>
                            {c.enrolledStudentCount !== undefined && (
                              <div className="text-[10px] text-slate-500 tabular-nums">
                                {t('ውጤት፦', 'Graded:')} {c.gradedStudentCount ?? 0}/{c.enrolledStudentCount}
                              </div>
                            )}
                          </td>
                          <td className={`px-3 ${rowPad} text-right sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100 print:hidden`}>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openTeacherCoursePaymentModal({ course: c })}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                title={t('ለመምህር የኮርስ ክፍያ ክፈል', 'Pay Instructor for Course')}
                              >
                                <Wallet className="w-3 h-3" />
                                <span>{t('ክፈል', 'Pay')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditCourseModal(c)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                                title={t('አርትዕ', 'Edit')}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => saveCoursesSafe(courses.filter((item) => item.id !== c.id))}
                                className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                                title={t('ሰርዝ', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODE 5: TEACHER COURSE PAYMENTS & DEGREE/DIPLOMA RATES ===================== */}
      {mode === 'teacher_payments' && (
        <div ref={teacherPaymentsRef} className="space-y-5">
          {/* Rate Schedule Form: Degree vs Diploma */}
          <form
            onSubmit={handleSaveRatesSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-blue-900" />
                  <span>
                    {t(
                      'ለመምህራን ኮርስ ያስተማሩበት ክፍያ ተመን (ለድግሪ እና ለድፕሎማ)',
                      'Course Teaching Rate Schedule (Degree & Diploma)'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'አንድ መምህር የድግሪ ወይም የድፕሎማ ኮርስ ሲያስተምር ምን ያህል ብር እንደሚከፈል እዚህ ይሙሉ። ክፍያ ሲከፍሉ ተመኑ በራስ-ሰር ይሰላል።',
                    'Set how much instructors are paid for Degree and Diploma courses (per course or per credit hour). Payouts calculate automatically.'
                  )}
                </p>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 print:hidden"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('የድግሪና ድፕሎማ ተመን አስቀምጥ', 'Save Degree & Diploma Rates')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Degree Rate Box */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-blue-950">
                    {t('የድግሪ ፕሮግራም (Degree Program)', 'Degree Program Payout')}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {t('ምሳሌ (3 ክሬዲት)፦', '3-Cr Preview:')}{' '}
                    <span className="text-slate-900">
                      {(rateDegreeBasis === 'per_credit'
                        ? (Number(rateDegreeAmount) || 0) * 3
                        : Number(rateDegreeAmount) || 0
                      ).toLocaleString()}{' '}
                      {t('ብር', 'ETB')}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('ለድግሪ ምን ያህል ይከፈላል? (ብር)', 'Degree Amount (ETB)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={rateDegreeAmount}
                      onChange={(e) => setRateDegreeAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-extrabold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('የክፍያ ስሌት ዘዴ', 'Rate Basis')}
                    </label>
                    <select
                      value={rateDegreeBasis}
                      onChange={(e) => setRateDegreeBasis(e.target.value as BibleSchoolTeacherPayBasis)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold text-slate-800"
                    >
                      <option value="per_course">{t('በ1 ኮርስ (Per Course)', 'Per Course')}</option>
                      <option value="per_credit">{t('በ1 ክሬዲት ሰዓት (Per Credit Hr)', 'Per Credit Hour')}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Diploma Rate Box */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-amber-900">
                    {t('የድፕሎማ ፕሮግራም (Diploma Program)', 'Diploma Program Payout')}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {t('ምሳሌ (3 ክሬዲት)፦', '3-Cr Preview:')}{' '}
                    <span className="text-slate-900">
                      {(rateDiplomaBasis === 'per_credit'
                        ? (Number(rateDiplomaAmount) || 0) * 3
                        : Number(rateDiplomaAmount) || 0
                      ).toLocaleString()}{' '}
                      {t('ብር', 'ETB')}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('ለድፕሎማ ምን ያህል ይከፈላል? (ብር)', 'Diploma Amount (ETB)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={rateDiplomaAmount}
                      onChange={(e) => setRateDiplomaAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-extrabold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('የክፍያ ስሌት ዘዴ', 'Rate Basis')}
                    </label>
                    <select
                      value={rateDiplomaBasis}
                      onChange={(e) => setRateDiplomaBasis(e.target.value as BibleSchoolTeacherPayBasis)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold text-slate-800"
                    >
                      <option value="per_course">{t('በ1 ኮርስ (Per Course)', 'Per Course')}</option>
                      <option value="per_credit">{t('በ1 ክሬዲት ሰዓት (Per Credit Hr)', 'Per Credit Hour')}</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t('ተመኑን ያጸደቀው አካል', 'Approved By')}
                </label>
                <input
                  type="text"
                  value={rateApprovedBy}
                  onChange={(e) => setRateApprovedBy(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t('የውሳኔ / የክፍያ ማብራሪያ', 'Policy Notes')}
                </label>
                <input
                  type="text"
                  value={rateNotes}
                  onChange={(e) => setRateNotes(e.target.value)}
                  placeholder={t('ለምሳሌ፦ በቦርድ ውሳኔ ቁጥር ... የጸደቀ የመምህራን ክፍያ', 'Optional rate approval note...')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
                />
              </div>
            </div>
          </form>

          {/* Payout Ledger & History */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-700" />
                  <span>
                    {t(
                      'ለመምህራን ኮርስ ያስተማሩበት ክፍያ መክፈያ መዝገብ',
                      'Instructor Course Teaching Payments Ledger'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'መምህራን ያስተማሩትን ኮርስ በመምረጥ ክፍያ ይፈጽሙ፤ የተከፈለው በራስ-ሰር ወደ መጽሐፍ ቅዱስ ት/ቤት ወጪ መዝገብ ይገባል።',
                    'Pay instructors per course taught across Degree & Diploma; payouts sync directly as Bible School expenses.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                {onNavigateMode && (
                  <button
                    type="button"
                    onClick={() => onNavigateMode('payment_form')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('የክፍያ / የወጪ ማዘዣ ቅጽ', 'Payment & Expense Order Form')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openTeacherCoursePaymentModal()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('ለመምህር ኮርስ ክፍያ ክፈል', 'Pay Instructor for Course')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportBibleSchoolTeacherPaymentsJson(
                      filteredTeacherPayments,
                      resolvedRateConfig,
                      currentYear
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportTeacherPaymentsExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <ExportPhotoButton
                  targetRef={teacherPaymentsRef}
                  fileName={`የመምህራን_ኮርስ_ክፍያ_${currentYear}`}
                  labelAm="በፎቶ (PNG)"
                  labelEn="Photo (PNG)"
                  variant="secondary"
                  compact
                />
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('ጠቅላላ የተከፈለ', 'Total Paid')}</div>
                <div className="text-xl font-extrabold text-emerald-800 tabular-nums mt-0.5">
                  {teacherPaymentStats.totalPaid.toLocaleString()} {t('ብር', 'ETB')}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {t('የክፍያ መዝገቦች፦', 'Records:')} {teacherPaymentStats.count}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('የድግሪ ኮርሶች ክፍያ', 'Degree Payouts')}</div>
                <div className="text-xl font-extrabold text-blue-950 tabular-nums mt-0.5">
                  {teacherPaymentStats.degreePaid.toLocaleString()} {t('ብር', 'ETB')}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {t('ተመን፦', 'Rate:')} {resolvedRateConfig.degreeRate.toLocaleString()}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('የድፕሎማ ኮርሶች ክፍያ', 'Diploma Payouts')}</div>
                <div className="text-xl font-extrabold text-amber-900 tabular-nums mt-0.5">
                  {teacherPaymentStats.diplomaPaid.toLocaleString()} {t('ብር', 'ETB')}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {t('ተመን፦', 'Rate:')} {resolvedRateConfig.diplomaRate.toLocaleString()}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-bold text-slate-500">{t('ያልተከፈለ / ቀሪ', 'Remaining Unpaid')}</div>
                <div className="text-xl font-extrabold text-rose-700 tabular-nums mt-0.5">
                  {teacherPaymentStats.remaining.toLocaleString()} {t('ብር', 'ETB')}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {t('ጠቅላላ የሚገባ፦', 'Total Payable:')} {teacherPaymentStats.totalDue.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      { id: 'all', label: t(`ሁሉም (${teacherPayments.length})`, `All (${teacherPayments.length})`) },
                      { id: 'degree', label: t('ድግሪ', 'Degree') },
                      { id: 'diploma', label: t('ድፕሎማ', 'Diploma') }
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPayProgramFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        payProgramFilter === tab.id ? 'bg-blue-900 text-white' : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <select
                  value={paySemesterFilter}
                  onChange={(e) => setPaySemesterFilter(e.target.value as 'all' | BibleSchoolSemesterKey)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value="all">{t('ሁሉም ሰሚስተሮች', 'All Semesters')}</option>
                  {SEMESTER_OPTIONS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {lang === 'en' ? s.labelEn : s.labelAm}
                    </option>
                  ))}
                </select>
                <select
                  value={payStatusFilter}
                  onChange={(e) =>
                    setPayStatusFilter(e.target.value as 'all' | 'ተከፍሏል' | 'በከፊል ተከፍሏል' | 'ያልተከፈለ')
                  }
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value="all">{t('ሁሉም ሁኔታ', 'All Statuses')}</option>
                  <option value="ተከፍሏል">{t('ተከፍሏል', 'Paid')}</option>
                  <option value="በከፊል ተከፍሏል">{t('በከፊል ተከፍሏል', 'Partial')}</option>
                  <option value="ያልተከፈለ">{t('ያልተከፈለ', 'Unpaid')}</option>
                </select>
              </div>
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={paySearch}
                  onChange={(e) => setPaySearch(e.target.value)}
                  placeholder={t('መምህር፣ ኮርስ ወይም ደረሰኝ ፈልግ...', 'Search instructor, course, voucher...')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
                />
              </div>
            </div>

            {/* Payouts Empty State / Cards / Table */}
            {filteredTeacherPayments.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500 space-y-3">
                <p className="font-bold">
                  {t(
                    'እስካሁን ለመምህራን የተከፈለ የኮርስ ክፍያ አልተመዘገበም። ከላይ ባለው አዝራር መምህሩ ያስተማሩትን ኮርስ መርጠው ክፍያ ይመዝግቡ።',
                    'No instructor course payments recorded yet.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => openTeacherCoursePaymentModal()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('የመጀመሪያውን የመምህር ኮርስ ክፍያ ክፈል', 'Record First Course Payout')}</span>
                </button>
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="lg:hidden space-y-2.5">
                  {filteredTeacherPayments.map((p, idx) => {
                    const rem = Math.max(0, (Number(p.totalAmount) || 0) - (Number(p.paidAmount) || 0));
                    return (
                      <div key={p.id} className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900">
                              {idx + 1}. {p.teacherName}
                            </div>
                            <div className="text-[11px] font-bold text-blue-900 mt-0.5">
                              {p.courseCode ? `${p.courseCode} · ` : ''}
                              {p.courseTitle}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {getProgramShort(p.program, lang)} · {getSemesterLabel(p.semester, lang)} · {p.creditHours} {t('ክሬዲት', 'Cr')}
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-extrabold shrink-0 ${
                              p.paymentStatus === 'ተከፍሏል'
                                ? 'text-emerald-700'
                                : p.paymentStatus === 'በከፊል ተከፍሏል'
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                            }`}
                          >
                            {p.paymentStatus}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-2 tabular-nums">
                          <div>
                            <div className="text-[10px] text-slate-500">{t('ጠቅላላ', 'Total')}</div>
                            <div className="font-bold text-slate-900">{p.totalAmount.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500">{t('የተከፈለ', 'Paid')}</div>
                            <div className="font-extrabold text-emerald-700">{p.paidAmount.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500">{t('ቀሪ', 'Balance')}</div>
                            <div className="font-bold text-rose-700">{rem.toLocaleString()}</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 print:hidden">
                          <DualDateBadge value={p.paymentDate} mode="inline" />
                          <div className="flex items-center gap-1">
                            {rem > 0 && (
                              <button
                                type="button"
                                onClick={() => handleQuickSettleTeacherPayment(p)}
                                className="px-2 py-1 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                {t('ሙሉ ክፈል', 'Pay Rest')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openTeacherCoursePaymentModal({ existing: p })}
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
                              title={t('አርትዕ', 'Edit')}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (onSaveTeacherPayments) {
                                  onSaveTeacherPayments(teacherPayments.filter((item) => item.id !== p.id));
                                }
                              }}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer"
                              title={t('ሰርዝ', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden lg:block overflow-x-auto max-w-full border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-900 text-white">
                      <tr>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">#</th>
                        <th className="px-3 py-2.5 font-bold">{t('መምህር', 'Instructor')}</th>
                        <th className="px-3 py-2.5 font-bold">{t('ያስተማሩት ኮርስ', 'Course Taught')}</th>
                        <th className="px-3 py-2.5 font-bold">{t('ፕሮግራም / ሰሚስተር', 'Program & Sem')}</th>
                        <th className="px-3 py-2.5 font-bold text-right">{t('ክሬዲት × ተመን', 'Credits × Rate')}</th>
                        <th className="px-3 py-2.5 font-bold text-right">{t('ክፍያ / ሁኔታ', 'Payout & Status')}</th>
                        <th className="px-3 py-2.5 font-bold">{t('ቀን / ሰነድ', 'Date & Voucher')}</th>
                        <th className="px-3 py-2.5 font-bold text-right sticky right-0 bg-slate-900 print:hidden">{t('ተግባር', 'Actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredTeacherPayments.map((p, idx) => {
                        const rem = Math.max(0, (Number(p.totalAmount) || 0) - (Number(p.paidAmount) || 0));
                        return (
                          <tr key={p.id} className="hover:bg-slate-50 group">
                            <td className={`px-3 ${rowPad} tabular-nums text-slate-500`}>{idx + 1}</td>
                            <td className={`px-3 ${rowPad} font-bold text-slate-900`}>{p.teacherName}</td>
                            <td className={`px-3 ${rowPad}`}>
                              <div className="font-bold text-slate-900">{p.courseTitle}</div>
                              {p.courseCode && (
                                <div className="font-mono text-[10px] text-slate-500">{p.courseCode}</div>
                              )}
                            </td>
                            <td className={`px-3 ${rowPad}`}>
                              <div
                                className={`font-extrabold ${
                                  p.program === 'degree' ? 'text-blue-900' : 'text-amber-800'
                                }`}
                              >
                                {getProgramShort(p.program, lang)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {p.academicYear} · {getSemesterLabel(p.semester, lang)}
                              </div>
                            </td>
                            <td className={`px-3 ${rowPad} text-right tabular-nums text-[11px] text-slate-700 whitespace-nowrap`}>
                              <div>
                                {p.payBasis === 'per_credit'
                                  ? `${p.creditHours} × ${p.rateUsed.toLocaleString()}`
                                  : `${p.rateUsed.toLocaleString()} / ${t('ኮርስ', 'course')}`}
                              </div>
                              {p.bonusOrAdjustment ? (
                                <div className="text-[10px] text-indigo-700">
                                  +{p.bonusOrAdjustment.toLocaleString()}
                                </div>
                              ) : null}
                            </td>
                            <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                              <div className="font-extrabold text-emerald-800">
                                {p.paidAmount.toLocaleString()} / {p.totalAmount.toLocaleString()} {t('ብር', 'ETB')}
                              </div>
                              <div
                                className={`text-[10px] font-bold ${
                                  p.paymentStatus === 'ተከፍሏል'
                                    ? 'text-emerald-700'
                                    : p.paymentStatus === 'በከፊል ተከፍሏል'
                                      ? 'text-amber-700'
                                      : 'text-rose-700'
                                }`}
                              >
                                {p.paymentStatus}
                                {rem > 0 ? ` (${t('ቀሪ', 'Bal')} ${rem.toLocaleString()})` : ''}
                              </div>
                            </td>
                            <td className={`px-3 ${rowPad} text-[11px] text-slate-600`}>
                              <DualDateBadge value={p.paymentDate} mode="inline" />
                              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                                {p.receiptOrVoucherNo || p.paymentMethod || '-'}
                              </div>
                            </td>
                            <td className={`px-3 ${rowPad} text-right sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100 print:hidden`}>
                              <div className="inline-flex items-center gap-1">
                                {rem > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickSettleTeacherPayment(p)}
                                    className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                  >
                                    {t('ሙሉ ክፈል', 'Pay')}
                                  </button>
                                )}
                                {onNavigateMode && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLocalPaymentFormSeed({
                                        requestId: Date.now(),
                                        teacherPayment: p,
                                        expenseType: 'teacher_payment'
                                      });
                                      onNavigateMode('payment_form');
                                    }}
                                    className="px-2 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                    title={t('ለዚህ ክፍያ ማዘዣ ቅጽ አዘጋጅ', 'Open Payment Voucher for this payout')}
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span>{t('ቅጽ', 'Form')}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openTeacherCoursePaymentModal({ existing: p })}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                                  title={t('አርትዕ', 'Edit')}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onSaveTeacherPayments) {
                                      onSaveTeacherPayments(teacherPayments.filter((item) => item.id !== p.id));
                                    }
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                                  title={t('ሰርዝ', 'Delete')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODE 6: DYNAMIC UPPER STRUCTURE SPLIT (%) ===================== */}
      {mode === 'upper_split' && (
        <BibleSchoolUpperSplitPanel
          currentYear={currentYear}
          students={students}
          feeDecisions={feeDecisions}
          upperDistribution={upperDistribution}
          compactTables={compactTables}
          onSaveUpperDistribution={(next) => onSaveUpperDistribution?.(next)}
          onUpdateStudentEligibility={(studentId, nextCategory) => {
            onSaveStudents(
              students.map((s) =>
                s.id === studentId ? { ...s, eligibilityCategory: nextCategory } : s
              )
            );
            setFeedbackBanner(
              t(
                `✓ የተማሪው የክፍፍል ምድብ ወደ "${getEligibilityLabelAm(nextCategory)}" ተዘምኗል።`,
                `✓ Student eligibility updated to "${getEligibilityLabelEn(nextCategory)}".`
              )
            );
            setTimeout(() => setFeedbackBanner(''), 3500);
          }}
          onAddFinanceEntry={onAddFinanceEntry}
        />
      )}

      {/* ===================== MODE 7: OFFICIAL PAYMENT & EXPENSE ORDER FORM VOUCHER ===================== */}
      {mode === 'payment_form' && (
        <BibleSchoolPaymentFormPanel
          currentYear={currentYear}
          forms={paymentForms}
          teachers={teachers}
          courses={courses}
          teacherPayments={teacherPayments}
          teacherRates={resolvedRateConfig}
          churchMembers={churchMembers}
          externalSeed={effectivePaymentFormSeed}
          onSaveForms={(next) => onSavePaymentForms?.(next)}
          onAddFinanceEntry={onAddFinanceEntry}
          onNavigateToFinanceLedger={onNavigateToFinanceLedger}
        />
      )}

      {/* ===================== MODAL: ADD/EDIT STUDENT ===================== */}
      {isStudentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="text-sm font-extrabold">
                {editingStudentId !== null
                  ? t('የተማሪ መረጃ አርትዕ', 'Edit Bible School Student')
                  : t('አዲስ የድግሪ / የድፕሎማ ተማሪ መዝግብ', 'Register Degree / Diploma Student')}
              </h4>
              <button
                type="button"
                onClick={() => setIsStudentModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStudentSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 relative">
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የተማሪ ሙሉ ስም * (ከቤ/ክ ቋት መምረጥ ይችላሉ)', 'Student Full Name * (searches Church Registry)')}
                  </label>
                  <input
                    type="text"
                    required
                    value={stName}
                    onChange={(e) => {
                      setStName(e.target.value);
                      setStLinkedMemberId(undefined);
                    }}
                    placeholder={t('ስም ይጻፉ...', 'Enter student full name...')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-bold"
                  />
                  {memberSuggestions.length > 0 && stLinkedMemberId === undefined && (
                    <div className="mt-1 border border-blue-200 rounded-xl bg-white divide-y divide-slate-100 max-h-40 overflow-y-auto shadow-md">
                      {memberSuggestions.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setStName(m.name);
                            setStLinkedMemberId(m.id);
                            setStGender(m.gender === 'ሴ' ? 'ሴ' : 'ወ');
                            if (m.phone) setStPhone(m.phone);
                            if (m.age) setStAge(String(m.age));
                            if (m.chapel) setStChapel(m.chapel);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-blue-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="font-bold text-slate-900">{m.name}</span>
                          <span className="text-[11px] text-slate-500">
                            {m.chapel} · {m.memberCode || ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('መለያ ቁጥር', 'Student Code')}</label>
                  <input
                    type="text"
                    value={stCode}
                    onChange={(e) => setStCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ፕሮግራም *', 'Program *')}</label>
                  <select
                    value={stProgram}
                    onChange={(e) => setStProgram(e.target.value as BibleSchoolProgram)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {PROGRAM_OPTIONS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {lang === 'en' ? p.labelEn : p.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ደረጃ / ዓመት', 'Year Level')}</label>
                  <select
                    value={stYearLevel}
                    onChange={(e) => setStYearLevel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {YEAR_LEVEL_OPTIONS.map((yl) => (
                      <option key={yl} value={yl}>
                        {yl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሰሚስተር', 'Semester')}</label>
                  <select
                    value={stSemester}
                    onChange={(e) => setStSemester(e.target.value as BibleSchoolSemesterKey)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {SEMESTER_OPTIONS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {lang === 'en' ? s.labelEn : s.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የትምህርት ዓ/ም', 'Acad. Year')}</label>
                  <input
                    type="text"
                    value={stAcademicYear}
                    onChange={(e) => setStAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ጾታ', 'Gender')}</label>
                  <select
                    value={stGender}
                    onChange={(e) => setStGender(e.target.value === 'ሴ' ? 'ሴ' : 'ወ')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    <option value="ወ">{t('ወንድ (ወ)', 'Male (ወ)')}</option>
                    <option value="ሴ">{t('ሴት (ሴ)', 'Female (ሴ)')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ስልክ', 'Phone')}</label>
                  <input
                    type="text"
                    value={stPhone}
                    onChange={(e) => setStPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ቻፕል', 'Chapel')}</label>
                  <select
                    value={stChapel}
                    onChange={(e) => setStChapel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="">{t('— ይምረጡ —', '— Select —')}</option>
                    {chapelList.map((ch) => (
                      <option key={ch} value={ch}>
                        {chapelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('መርሐግብር', 'Schedule')}</label>
                  <select
                    value={stStudyMode}
                    onChange={(e) => setStStudyMode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    {STUDY_MODES.map((sm) => (
                      <option key={sm} value={sm}>
                        {sm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የክፍያ ምድብ / ነጻ', 'Fee Status')}</label>
                  <select
                    value={stScholarship}
                    onChange={(e) => setStScholarship(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {SCHOLARSHIP_STATUSES.map((ss) => (
                      <option key={ss} value={ss}>
                        {ss}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ልዩ የተወሰነ ክፍያ (ባዶ ከተተወ ከውሳኔው ይወስዳል)', 'Custom Fee Override (Optional)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stFeeOverride}
                    onChange={(e) => setStFeeOverride(e.target.value)}
                    placeholder={t('በሰሚስተሩ ውሳኔ መሰረት', 'Uses Semester Decision')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="font-bold text-slate-700">
                      {t('እስካሁን የተከፈለ (ብር)', 'Paid Amount (ETB)')}
                    </label>
                    {(() => {
                      const modalFeeVal =
                        stScholarship === 'ሙሉ ነጻ (Scholarship)'
                          ? 0
                          : stFeeOverride.trim() !== ''
                          ? Math.max(0, Number(stFeeOverride) || 0)
                          : resolveDecidedFeeForStudent({
                              id: editingStudentId || 0,
                              name: stName,
                              gender: stGender,
                              program: stProgram,
                              yearLevel: stYearLevel,
                              academicYear: stAcademicYear,
                              semester: stSemester,
                              studyMode: stStudyMode,
                              scholarshipStatus: stScholarship,
                              paidAmount: 0,
                              status: stStatus
                            });
                      const currentPaidVal = Math.max(0, Number(stPaidAmount) || 0);
                      const modalRemVal = Math.max(0, modalFeeVal - currentPaidVal);
                      return (
                        <div className="flex items-center gap-1">
                          {modalFeeVal > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => setStPaidAmount(String(modalFeeVal))}
                                className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer"
                              >
                                {t('ሙሉ', 'Full')}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setStPaidAmount(String(Math.round(modalFeeVal * 0.5)))
                                }
                                className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-extrabold cursor-pointer"
                              >
                                {t('ግማሽ', 'Half')}
                              </button>
                            </>
                          )}
                          <span
                            className={`text-[10px] font-extrabold tabular-nums ${
                              modalRemVal > 0 ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {t('ቀሪ፦', 'Rem:')} {modalRemVal.toLocaleString()} ብር
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                  <input
                    type="number"
                    min="0"
                    value={stPaidAmount}
                    onChange={(e) => setStPaidAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold text-emerald-800"
                  />
                </div>
              </div>

              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3 space-y-2">
                <div className="text-[11px] font-bold text-emerald-950">
                  {t(
                    'የምዝገባና ሌላ ክፍያ መለያ (አማራጭ — 100% ለት/ቤቱ፣ ለላይኛው መዋቅር አይካተትም)',
                    'Optional Reg/Other Fee Breakdown (100% School, Excluded from Upper Split)'
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('የምዝገባ ክፍያ (ብር)', 'Registration Fee Paid (ETB)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stRegFeePaid}
                      onChange={(e) => setStRegFeePaid(e.target.value)}
                      placeholder={t('ባዶ ከሆነ ከሴሚስተር ውሳኔ ይቀነሳል', 'Auto-deduct from semester rule')}
                      className="w-full px-3 py-1.5 border border-emerald-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('መጽሐፍ/ፈተና/ሌላ ክፍያ (ብር)', 'Book/Exam/Other Fee Paid (ETB)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stOtherFeePaid}
                      onChange={(e) => setStOtherFeePaid(e.target.value)}
                      placeholder={t('ባዶ ከሆነ ከሴሚስተር ውሳኔ ይቀነሳል', 'Auto-deduct from semester rule')}
                      className="w-full px-3 py-1.5 border border-emerald-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ደረሰኝ ቁጥር', 'Receipt No.')}</label>
                  <input
                    type="text"
                    value={stReceipt}
                    onChange={(e) => setStReceipt(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የተማሪ ሁኔታ', 'Status')}</label>
                  <select
                    value={stStatus}
                    onChange={(e) => setStStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {STUDENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የክፍያ ቀን', 'Payment Date')}</label>
                  <DualDateInput value={stPaymentDate} onChange={setStPaymentDate} />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t(
                    'የላይኛው መዋቅር ክፍፍል ብቁነት (Upper-Structure Split Eligibility)',
                    'Upper-Structure Revenue Split Eligibility'
                  )}
                </label>
                <select
                  value={stEligibilityCategory}
                  onChange={(e) =>
                    setStEligibilityCategory(
                      e.target.value as '' | BibleSchoolStudentEligibilityCategory
                    )
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                >
                  <option value="">
                    {t(
                      'በተማሪው ሁኔታ መሰረት በራስ-ሰር (Auto from Fee/Student Status)',
                      'Auto-detect from Fee Status & Student Status'
                    )}
                  </option>
                  <option value="ACTIVE_PAYING">
                    {t(
                      'ACTIVE_PAYING — መደበኛ ከፋይ (በክፍፍል ስሌት ውስጥ ይካተታል)',
                      'ACTIVE_PAYING — Paying Student (Included in Split)'
                    )}
                  </option>
                  <option value="SCHOOL_SPONSORED">
                    {t(
                      'SCHOOL_SPONSORED — በት/ቤት ስፖንሰር (ከላይኛው መዋቅር ክፍፍል ይገለላል)',
                      'SCHOOL_SPONSORED — School Sponsored (Excluded)'
                    )}
                  </option>
                  <option value="FREE_SCHOLARSHIP">
                    {t(
                      'FREE_SCHOLARSHIP — ሙሉ ነጻ ስኮላርሺፕ (ከክፍፍል ይገለላል)',
                      'FREE_SCHOLARSHIP — Free Scholarship (Excluded)'
                    )}
                  </option>
                  <option value="DROPOUT">
                    {t(
                      'DROPOUT — ያቋረጠ (ከክፍፍል ይገለላል)',
                      'DROPOUT — Dropout (Excluded)'
                    )}
                  </option>
                  <option value="WITHDRAWAL">
                    {t(
                      'WITHDRAWAL — ውዝድሮ (ከክፍፍል ይገለላል)',
                      'WITHDRAWAL — Withdrawal (Excluded)'
                    )}
                  </option>
                </select>
              </div>

              {editingStudentId === null && Number(stPaidAmount) > 0 && (
                <label className="inline-flex items-center gap-2 font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl cursor-pointer w-full">
                  <input
                    type="checkbox"
                    checked={stAlsoSyncToFinance}
                    onChange={(e) => setStAlsoSyncToFinance(e.target.checked)}
                  />
                  <span>
                    {t(
                      'ይህን ክፍያ ወደ ትምህርት ቤቱ የገቢ እና ወጪ መዝገብ (Finance) በቀጥታ መዝግብ',
                      'Also record this tuition payment directly into Bible School Finance Ledger'
                    )}
                  </span>
                </label>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ማስታወሻ', 'Notes')}</label>
                <input
                  type="text"
                  value={stNotes}
                  onChange={(e) => setStNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsStudentModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer"
                >
                  {editingStudentId !== null ? t('አዘምን', 'Save Changes') : t('መዝግብ', 'Register Student')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: QUICK PAYMENT ===================== */}
      {payingStudent && (() => {
        const baseDecided = resolveDecidedFeeForStudent(payingStudent);
        const modalDecided =
          payCustomFeeTotal.trim() !== '' && !Number.isNaN(Number(payCustomFeeTotal))
            ? Math.max(0, Number(payCustomFeeTotal))
            : baseDecided;
        const alreadyPaid = Number(payingStudent.paidAmount) || 0;
        const currentRemaining = Math.max(0, modalDecided - alreadyPaid);
        const halfTarget = Math.round(modalDecided * 0.5);
        const halfPayIncrement =
          modalDecided > 0
            ? alreadyPaid < halfTarget
              ? halfTarget - alreadyPaid
              : Math.round(currentRemaining * 0.5)
            : 0;
        const typedAmt = Math.max(0, Number(payAddAmount) || 0);
        const projectedPaid = alreadyPaid + typedAmt;
        const projectedRemaining = Math.max(0, modalDecided - projectedPaid);

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4">
            <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden">
              <div className="bg-emerald-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between shrink-0">
                <h4 className="text-sm font-extrabold">
                  {t('የሰሚስተር ክፍያ መመዝገቢያ', 'Record Semester Fee Payment')}
                </h4>
                <button
                  type="button"
                  onClick={() => setPayingStudent(null)}
                  className="p-1 rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleConfirmQuickPayment} className="p-4 sm:p-5 space-y-3 text-xs overflow-y-auto">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div>
                    <div className="font-extrabold text-slate-900 text-sm">{payingStudent.name}</div>
                    <div className="text-slate-600 mt-0.5">
                      {getProgramShort(payingStudent.program, lang)} · {getSemesterLabel(payingStudent.semester, lang)} · {payingStudent.academicYear}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 tabular-nums">
                    <div>
                      <div className="text-[10px] text-slate-500 font-bold">{t('የተወሰነ', 'Decided Fee')}</div>
                      <div className="font-extrabold text-slate-900">{modalDecided.toLocaleString()} ብር</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-bold">{t('የተከፈለ', 'Paid')}</div>
                      <div className="font-extrabold text-emerald-700">{alreadyPaid.toLocaleString()} ብር</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-bold">{t('አሁን ቀሪ', 'Remaining')}</div>
                      <div className={`font-extrabold ${currentRemaining > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {currentRemaining.toLocaleString()} ብር
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-semibold">
                    {t(
                      'ማሳሰቢያ፦ የመመዘገቢያ እና ሌላ ክፍያ (መጽሐፍ/ፈተና) 100% ለት/ቤቱ ነው፤ ለላይኛው መዋቅር ክፍፍል የሚካተተው የተማሪ የትምህርት ክፍያ ብቻ ነው።',
                      'Note: Registration and other fees (books/exams) stay 100% with the school. Only student tuition counts toward upper-structure splits.'
                    )}
                  </div>
                </div>

                {/* 1-Click Presets: ሙሉ ከፍለዋል / ግማሽ ከፍሏል / የተወሰነ ብር */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-700">
                    {t('በአንድ ጠቅታ የክፍያ ምርጫ፦', 'One-Click Payment Presets:')}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={currentRemaining <= 0}
                      onClick={() => setPayAddAmount(String(currentRemaining))}
                      className={`px-2 py-2 rounded-xl border text-center font-extrabold cursor-pointer transition disabled:opacity-45 tabular-nums ${
                        currentRemaining > 0 && typedAmt === currentRemaining
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                      }`}
                    >
                      <div>{t('ሙሉ ከፍለዋል', 'Paid Full')}</div>
                      <div className="text-[10px] opacity-85">
                        {currentRemaining.toLocaleString()} ብር
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={halfPayIncrement <= 0}
                      onClick={() => setPayAddAmount(String(halfPayIncrement))}
                      className={`px-2 py-2 rounded-xl border text-center font-extrabold cursor-pointer transition disabled:opacity-45 tabular-nums ${
                        halfPayIncrement > 0 && typedAmt === halfPayIncrement
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
                      }`}
                    >
                      <div>{t('ግማሽ ከፍሏል', 'Paid Half')}</div>
                      <div className="text-[10px] opacity-85">
                        {halfPayIncrement.toLocaleString()} ብር
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPayAddAmount('');
                        setTimeout(() => payAmountInputRef.current?.focus(), 20);
                      }}
                      className="px-2 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-center font-extrabold cursor-pointer transition"
                    >
                      <div>{t('የተወሰነ ብር', 'Custom')}</div>
                      <div className="text-[10px] opacity-85">{t('በእጅ መጻፊያ', 'Type Amount')}</div>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የሚከፈለው የብር መጠን (መጻፊያ) *', 'Payment Amount (ETB) *')}
                  </label>
                  <input
                    ref={payAmountInputRef}
                    type="number"
                    required
                    min="1"
                    value={payAddAmount}
                    onChange={(e) => setPayAddAmount(e.target.value)}
                    placeholder={t('የብር መጠን ይጻፉ...', 'Enter ETB amount...')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-extrabold text-sm text-emerald-800 tabular-nums"
                  />
                </div>

                {baseDecided === 0 && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('ጠቅላላ የተወሰነ ክፍያ (ቀሪ ለማስላት - አማራጭ)', 'Total Decided Fee (for Remaining Balance - Optional)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={payCustomFeeTotal}
                      onChange={(e) => setPayCustomFeeTotal(e.target.value)}
                      placeholder={t('ምሳሌ፦ 2000', 'e.g. 2000')}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50 font-mono tabular-nums"
                    />
                  </div>
                )}

                {/* Live Remaining Balance Preview ("ቀሪውንም ማያ") */}
                <div
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 tabular-nums ${
                    projectedRemaining === 0 && modalDecided > 0
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50/70 border-rose-200 text-rose-950'
                  }`}
                >
                  <div>
                    <div className="text-[10px] font-bold opacity-80">
                      {t('ከዚህ ክፍያ በኋላ ቀሪውን ማያ፦', 'Remaining After This Payment:')}
                    </div>
                    <div className="font-extrabold text-sm">
                      {projectedRemaining === 0 && modalDecided > 0
                        ? t('✓ ሙሉ ከፍለዋል (0 ብር ቀሪ)', '✓ Paid in Full (0 ETB Left)')
                        : `${projectedRemaining.toLocaleString()} ብር ቀሪ`}
                    </div>
                  </div>
                  <div className="text-right text-[11px] font-bold">
                    <div>{t('ጠቅላላ የተከፈለ፦', 'New Paid:')}</div>
                    <div className="font-extrabold text-emerald-800">
                      {projectedPaid.toLocaleString()} ብር
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ደረሰኝ ቁጥር', 'Receipt No.')}</label>
                    <input
                      type="text"
                      value={payReceiptNo}
                      onChange={(e) => setPayReceiptNo(e.target.value)}
                      placeholder="REC-..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('የክፍያ ቀን', 'Date')}</label>
                    <DualDateInput value={payDate} onChange={setPayDate} />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={paySyncLedger}
                    onChange={(e) => setPaySyncLedger(e.target.checked)}
                  />
                  <span>{t('ወደ ትምህርት ቤቱ የገቢ መዝገብም በራስ-ሰር አስገባ', 'Automatically add to Income Ledger')}</span>
                </label>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setPayingStudent(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                  >
                    {t('ተው', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
                  >
                    {t('ክፍያ አረጋግጥ', 'Confirm Payment')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ===================== MODAL: ADD/EDIT SEMESTER FEE DECISION ===================== */}
      {isFeeModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between shrink-0">
              <h4 className="text-sm font-extrabold">
                {editingFeeId !== null
                  ? t('የሰሚስተሩ ክፍያ ውሳኔ አርትዕ', 'Edit Semester Fee Decision')
                  : t('አዲስ የሰሚስተር ክፍያ ውሳኔ መዝግብ', 'Record Semester Fee Decision')}
              </h4>
              <button
                type="button"
                onClick={() => setIsFeeModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFeeDecisionSubmit} className="p-4 sm:p-5 space-y-3.5 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ዓ/ም', 'Year')}</label>
                  <input
                    type="text"
                    required
                    value={fdYear}
                    onChange={(e) => setFdYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሰሚስተር', 'Semester')}</label>
                  <select
                    value={fdSemester}
                    onChange={(e) => setFdSemester(e.target.value as BibleSchoolSemesterKey)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {SEMESTER_OPTIONS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {lang === 'en' ? s.labelEn : s.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ፕሮግራም', 'Program')}</label>
                  <select
                    value={fdProgram}
                    onChange={(e) => setFdProgram(e.target.value as BibleSchoolProgram)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {PROGRAM_OPTIONS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {lang === 'en' ? p.labelEn : p.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የትምህርት ክፍያ (ብር)', 'Tuition Fee')}</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={fdTuition}
                    onChange={(e) => setFdTuition(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የምዝገባ ክፍያ (ብር)', 'Reg. Fee')}</label>
                  <input
                    type="number"
                    min="0"
                    value={fdRegFee}
                    onChange={(e) => setFdRegFee(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('መጽሐፍ / ፈተና (ብር)', 'Books / Exam')}</label>
                  <input
                    type="number"
                    min="0"
                    value={fdBookFee}
                    onChange={(e) => setFdBookFee(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 flex items-center justify-between">
                <span className="font-bold text-blue-950">{t('ጠቅላላ የሰሚስተሩ ውሳኔ ድምር፦', 'Total Semester Decision:')}</span>
                <span className="text-base font-extrabold text-blue-950 tabular-nums">
                  {((Number(fdTuition) || 0) + (Number(fdRegFee) || 0) + (Number(fdBookFee) || 0)).toLocaleString()}{' '}
                  {t('ብር', 'ETB')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የውሳኔ ቁጥር', 'Decision Ref No.')}</label>
                  <input
                    type="text"
                    value={fdRef}
                    onChange={(e) => setFdRef(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የመጨረሻ የክፍያ ቀን', 'Payment Due Date')}</label>
                  <DualDateInput value={fdDueDate} onChange={setFdDueDate} />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ውሳኔውን ያጸደቀው አካል', 'Approved By')}</label>
                <input
                  type="text"
                  value={fdApprovedBy}
                  onChange={(e) => setFdApprovedBy(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የውሳኔ ዝርዝር / መመሪያ', 'Decision Notes & Scholarship Policy')}</label>
                <textarea
                  rows={2}
                  value={fdNotes}
                  onChange={(e) => setFdNotes(e.target.value)}
                  placeholder={t('ለምሳሌ፦ በ2 ክፍፍል የሚከፈል፣ ለሙሉ ጊዜ አገልጋዮች 50% ቅናሽ...', 'Installments, discount rules, etc.')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFeeModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer"
                >
                  {t('ውሳኔውን አስቀምጥ', 'Save Decision')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: ADD/EDIT TEACHER PROFILE ===================== */}
      {isTeacherModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="text-sm font-extrabold">
                {editingTeacherId !== null
                  ? t('የትምህርት ቤት መምህር ፕሮፋይል አርትዕ', 'Edit Bible School Teacher Profile')
                  : t('አዲስ የትምህርት ቤት መምህር ፕሮፋይል መዝግብ', 'Add Bible School Teacher Profile')}
              </h4>
              <button
                type="button"
                onClick={() => setIsTeacherModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTeacherSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <PersonPhotoField
                storagePrefix="bible_school_teacher"
                personId={editingTeacherId ?? (tName || 'new')}
                name={tName}
                value={tPhoto || {}}
                onChange={setTPhoto}
                compact
                labelAm="የመምህሩ ፎቶ (Photo)"
                labelEn="Instructor Photo"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የመምህሩ ሙሉ ስም * (ከቋት / ከHR መምረጥ ይችላሉ)', 'Instructor Full Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={tName}
                    onChange={(e) => {
                      setTName(e.target.value);
                      setTLinkedMemberId(undefined);
                    }}
                    placeholder={t('ሙሉ ስም...', 'Enter full name...')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-bold"
                  />
                  {teacherMemberSuggestions.length > 0 && tLinkedMemberId === undefined && (
                    <div className="mt-1 border border-blue-200 rounded-xl bg-white divide-y divide-slate-100 max-h-36 overflow-y-auto shadow-md">
                      {teacherMemberSuggestions.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => {
                            setTName(s.name);
                            if ('linkedMemberId' in s && s.linkedMemberId) {
                              setTLinkedMemberId(s.linkedMemberId);
                            }
                            setTGender(s.gender);
                            if (s.phone) setTPhone(s.phone);
                            if (s.chapel) setTChapel(s.chapel);
                            if (s.photoDataUrl) {
                              setTPhoto({ photoDataUrl: s.photoDataUrl });
                            }
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-blue-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="font-bold text-slate-900">{s.name}</span>
                          <span className="text-[10px] text-slate-500">{s.sourceLabel}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ጾታ', 'Gender')}</label>
                  <select
                    value={tGender}
                    onChange={(e) => setTGender(e.target.value === 'ሴ' ? 'ሴ' : 'ወ')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    <option value="ወ">{t('ወንድ (ወ)', 'Male (ወ)')}</option>
                    <option value="ሴ">{t('ሴት (ሴ)', 'Female (ሴ)')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የትምህርት ደረጃ *', 'Qualification *')}</label>
                  <select
                    value={tQual}
                    onChange={(e) => setTQual(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {TEACHER_QUALIFICATIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የሚያስተምሩበት ፕሮግራም', 'Program Scope')}</label>
                  <select
                    value={tProgScope}
                    onChange={(e) => setTProgScope(e.target.value as 'degree' | 'diploma' | 'both')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    <option value="both">{t('ለሁለቱም (ድግሪና ድፕሎማ)', 'Both Degree & Diploma')}</option>
                    <option value="degree">{t('ለድግሪ ብቻ (Degree)', 'Degree Only')}</option>
                    <option value="diploma">{t('ለድፕሎማ ብቻ (Diploma)', 'Diploma Only')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የቅጥር / አገልግሎት ሁኔታ', 'Employment Type')}</label>
                  <select
                    value={tEmpType}
                    onChange={(e) => setTEmpType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {TEACHER_EMPLOYMENT_TYPES.map((et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t('የሚያስተምሯቸው ትምህርቶች / ኮርሶች *', 'Assigned Courses / Subjects *')}
                </label>
                <input
                  type="text"
                  required
                  value={tCourses}
                  onChange={(e) => setTCourses(e.target.value)}
                  placeholder={t('ምሳሌ፦ ስልታዊ ነገረ መለኮት፣ የአዲስ ኪዳን ጥናት፣ የስብከት ዘዴ (Homiletics)...', 'e.g., Systematic Theology, New Testament Survey...')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
                {courses.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-500">
                      {t('ከትምህርት ዓይነቶች ጨምር፦', 'Quick-add from Courses:')}
                    </span>
                    {courses.slice(0, 8).map((crs) => (
                      <button
                        key={crs.id}
                        type="button"
                        onClick={() => {
                          const cur = tCourses.trim();
                          if (cur.includes(crs.title)) return;
                          setTCourses(cur ? `${cur}፣ ${crs.title}` : crs.title);
                        }}
                        className="px-2 py-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-[10px] font-bold text-slate-700 cursor-pointer"
                      >
                        + {crs.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ስልክ', 'Phone')}</label>
                  <input
                    type="text"
                    value={tPhone}
                    onChange={(e) => setTPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ኢሜይል', 'Email')}</label>
                  <input
                    type="email"
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ወርሃዊ አበል/ደመወዝ', 'Compensation')}</label>
                  <input
                    type="number"
                    min="0"
                    value={tComp}
                    onChange={(e) => setTComp(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የአገልግሎት ዘመን', 'Experience')}</label>
                  <input
                    type="text"
                    value={tExpYears}
                    onChange={(e) => setTExpYears(e.target.value)}
                    placeholder={t('ለምሳሌ 8 ዓመት', 'e.g., 8 yrs')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ቻፕል', 'Chapel')}</label>
                  <select
                    value={tChapel}
                    onChange={(e) => setTChapel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="">{t('— ይምረጡ —', '— Select —')}</option>
                    {chapelList.map((ch) => (
                      <option key={ch} value={ch}>
                        {chapelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የጀመሩበት ቀን', 'Start Date')}</label>
                  <DualDateInput value={tStartDate} onChange={setTStartDate} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሁኔታ', 'Status')}</label>
                  <select
                    value={tStatus}
                    onChange={(e) => setTStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {TEACHER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የትምህርትና የአገልግሎት ታሪክ (Bio)', 'Academic & Ministry Bio')}</label>
                <textarea
                  rows={3}
                  value={tBio}
                  onChange={(e) => setTBio(e.target.value)}
                  placeholder={t('የተማሩበት ሴሚናሪ / ኮሌጅ፣ የቀድሞ አገልግሎት እና ልዩ ብቃቶች...', 'Seminary graduated from, teaching experience, etc.')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsTeacherModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer"
                >
                  {editingTeacherId !== null ? t('አዘምን', 'Save Changes') : t('መምህሩን መዝግብ', 'Save Profile')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: VIEW & PRINT TEACHER FULL PROFILE ===================== */}
      {viewingTeacher && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between shrink-0 print:hidden">
              <h4 className="text-sm font-extrabold flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-300" />
                <span>{t('የመምህር ሙሉ ፕሮፋይል', 'Instructor Full Profile')}</span>
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t('አትም', 'Print')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingTeacher(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="flex items-center gap-4 pb-4 border-b border-slate-200">
                <PersonAvatarBadge
                  name={viewingTeacher.name}
                  gender={viewingTeacher.gender}
                  photoDataUrl={viewingTeacher.photoDataUrl}
                  photoStorageKey={viewingTeacher.photoStorageKey}
                  size="lg"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold text-slate-900 break-words">{viewingTeacher.name}</h3>
                  <div className="font-bold text-blue-900 mt-0.5">{viewingTeacher.qualification}</div>
                  <div className="text-slate-500 mt-0.5">
                    {viewingTeacher.employmentType} · {viewingTeacher.status}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-slate-500 font-semibold">{t('የሚያስተምሩበት ፕሮግራም', 'Program Scope')}</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {viewingTeacher.programScope === 'both'
                      ? t('ለድግሪ እና ለድፕሎማ', 'Degree & Diploma')
                      : getProgramShort(viewingTeacher.programScope, lang)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold">{t('የአገልግሎት ዘመን', 'Experience')}</div>
                  <div className="font-bold text-slate-900 mt-0.5">{viewingTeacher.serviceExperienceYears || '-'}</div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold">{t('ስልክ', 'Phone')}</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">{viewingTeacher.phone || '-'}</div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold">{t('ኢሜይል', 'Email')}</div>
                  <div className="font-bold text-slate-900 mt-0.5">{viewingTeacher.email || '-'}</div>
                </div>
                {viewingTeacher.chapel && (
                  <div>
                    <div className="text-slate-500 font-semibold">{t('ቻፕል', 'Chapel')}</div>
                    <div className="font-bold text-slate-900 mt-0.5">{chapelLabel(viewingTeacher.chapel)}</div>
                  </div>
                )}
                {viewingTeacher.monthlyCompensation ? (
                  <div>
                    <div className="text-slate-500 font-semibold">{t('ወርሃዊ አበል/ደመወዝ', 'Compensation')}</div>
                    <div className="font-bold text-emerald-800 tabular-nums mt-0.5">
                      {viewingTeacher.monthlyCompensation.toLocaleString()} {t('ብር', 'ETB')}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-slate-500 font-semibold flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{t('የሚያስተምሯቸው ትምህርቶች', 'Assigned Courses')}</span>
                </div>
                <div className="font-bold text-slate-900 mt-1">{viewingTeacher.coursesTaught}</div>
              </div>

              {viewingTeacher.bio && (
                <div className="pt-3 border-t border-slate-100">
                  <div className="text-slate-500 font-semibold">{t('የትምህርትና የአገልግሎት ታሪክ', 'Academic & Ministry Bio')}</div>
                  <p className="text-slate-700 leading-relaxed mt-1 whitespace-pre-wrap">{viewingTeacher.bio}</p>
                </div>
              )}

              {viewingTeacher.startDate && (
                <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-slate-500">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{t('የጀመሩበት ቀን፦', 'Started:')}</span>
                  <DualDateBadge value={viewingTeacher.startDate} mode="inline" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: JSON, CSV & EXCEL BULK STUDENT RECEIVER ===================== */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="bg-indigo-950 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="break-words leading-snug">
                    {t(
                      'የመጽሐፍ ቅዱስ ትምህርት ቤት ተማሪዎች ስም ዝርዝር መቀበያ (JSON / CSV / Excel)',
                      'Bible School Student Roster Receiver (JSON, CSV & Excel)'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-indigo-200 mt-0.5 break-words leading-snug">
                  {t(
                    'የድግሪ እና የድፕሎማ ተማሪዎችን ዝርዝር በJSON (.json ወይም Paste) እንዲሁም በExcel/CSV (.xlsx, .csv) አረጋግጠው ይቀበሉ',
                    'Import Degree & Diploma student lists via JSON (.json upload or paste) or Excel / CSV'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-indigo-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
              {/* Source Switcher: JSON vs CSV/Excel */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setImportSourceKind('json');
                      setImportError('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      importSourceKind === 'json'
                        ? 'bg-indigo-900 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('JSON መቀበያ (ፋይል ወይም Paste)', 'JSON Receiver (File or Paste)')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportSourceKind('sheet');
                      setImportError('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      importSourceKind === 'sheet'
                        ? 'bg-indigo-900 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('CSV / Excel ፋይል', 'CSV / Excel File')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolStudentSampleJson(currentYear, chapelList[0] || '')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('JSON ናሙና', 'JSON Sample')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolSampleExcel(currentYear, chapelList[0] || '')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('Excel ናሙና', 'Excel Sample')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolSampleCsv(currentYear, chapelList[0] || '')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('CSV ናሙና', 'CSV Sample')}</span>
                  </button>
                </div>
              </div>

              {/* Hidden shared file input accepting JSON, CSV & Excel */}
              <input
                ref={importFileInputRef}
                type="file"
                accept=".json,.xlsx,.xls,.xlsm,.xlsb,.ods,.csv,.tsv,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleStudentImportFile(file);
                }}
              />

              {importSourceKind === 'json' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsImportDragging(true);
                    }}
                    onDragLeave={() => setIsImportDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsImportDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) void handleStudentImportFile(file);
                    }}
                    onClick={() => importFileInputRef.current?.click()}
                    className={`lg:col-span-4 border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition ${
                      isImportDragging
                        ? 'border-indigo-600 bg-indigo-50'
                        : 'border-slate-300 bg-slate-50/70 hover:border-indigo-500 hover:bg-indigo-50/40'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center mb-2">
                      <FileJson className="w-5 h-5" />
                    </div>
                    <div className="font-extrabold text-slate-900">
                      {importLoading
                        ? t('JSON በመነበብ ላይ...', 'Reading JSON...')
                        : importFileName
                          ? importFileName
                          : t('.json ፋይል ይምረጡ ወይም ጎትተው ይጣሉ', 'Click or drop .json file')}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      {t(
                        'Array ([...]), { "students": [...] }, ወይም የስም ዝርዝር JSON ይደገፋል',
                        'Supports [...], { "students": [...] }, or plain name arrays'
                      )}
                    </p>
                  </div>

                  <div className="lg:col-span-8 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-extrabold text-slate-800">
                        {t('ወይም JSON ጽሑፍ እዚህ ይለጥፉ (Paste JSON)', 'Or paste Student Roster JSON below')}
                      </label>
                      {studentJsonInput && (
                        <button
                          type="button"
                          onClick={() => {
                            setStudentJsonInput('');
                            setImportFileName('');
                            setImportError('');
                          }}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          {t('አጽዳ', 'Clear')}
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={5}
                      value={studentJsonInput}
                      onChange={(e) => {
                        setStudentJsonInput(e.target.value);
                        setImportError('');
                        setExcludedCandidateRows([]);
                      }}
                      placeholder={`[\n  { "name": "አበበ ከበደ", "gender": "ወ", "program": "ድግሪ", "semester": "1ኛ ሰሚስተር", "phone": "0911223344", "paidAmount": 1000 }\n]`}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-mono text-[11px] leading-relaxed"
                    />
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsImportDragging(true);
                  }}
                  onDragLeave={() => setIsImportDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsImportDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleStudentImportFile(file);
                  }}
                  onClick={() => importFileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition ${
                    isImportDragging
                      ? 'border-indigo-600 bg-indigo-50'
                      : 'border-slate-300 bg-slate-50/70 hover:border-indigo-500 hover:bg-indigo-50/40'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center mb-2">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="font-extrabold text-slate-900">
                    {importLoading
                      ? t('ፋይሉ በመነበብ ላይ ነው...', 'Reading spreadsheet file...')
                      : importFileName
                        ? t(`የተመረጠ ፋይል፦ ${importFileName}`, `Selected: ${importFileName}`)
                        : t(
                            'CSV ወይም Excel ፋይል እዚህ ጎትተው ይጣሉ ወይም ለመምረጥ ይጫኑ',
                            'Drag & drop CSV / Excel file here or click to browse'
                          )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {t(
                      'የሚደገፉ ፋይሎች፦ .xlsx, .xls, .csv, .tsv, .json (አማርኛ UTF-8 ሙሉ በሙሉ ይደግፋል)',
                      'Supported formats: .xlsx, .xls, .csv, .tsv, .json (Full Amharic UTF-8 support)'
                    )}
                  </div>
                </div>
              )}

              {(importError || (importSourceKind === 'json' && jsonParsedResult.error)) && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 flex items-start gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>
                    {importError ||
                      t(
                        'የገባው JSON ትክክለኛ አይደለም። እባክዎ ቅንፎችን እና ኮማዎችን ያረጋግጡ።',
                        'Invalid JSON syntax. Please check brackets, quotes, and commas.'
                      )}
                  </span>
                </div>
              )}

              {/* Sheet & Fallback Defaults */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-slate-900">
                    {t(
                      'ነባሪ የምዝገባ ቅንብሮች (በፋይሉ ውስጥ ያልተጠቀሱ ዓምዶች ካሉ)',
                      'Default Enrollment Fallbacks (Used when columns are omitted in file)'
                    )}
                  </div>
                  {importSheets.length > 1 && (
                    <div className="flex items-center gap-2">
                      <label className="font-bold text-slate-700">{t('Sheet / ገጽ፦', 'Sheet:')}</label>
                      <select
                        value={selectedImportSheet}
                        onChange={(e) => handleImportSheetSwitch(e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-900"
                      >
                        {importSheets.map((s) => (
                          <option key={s.name} value={s.name}>
                            {s.name} ({s.rows.length})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {t('ነባሪ ፕሮግራም', 'Default Program')}
                    </label>
                    <select
                      value={importDefaults.program}
                      onChange={(e) =>
                        setImportDefaults((p) => ({ ...p, program: e.target.value as BibleSchoolProgram }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                    >
                      {PROGRAM_OPTIONS.map((po) => (
                        <option key={po.key} value={po.key}>
                          {getProgramShort(po.key, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {t('ነባሪ ሰሚስተር', 'Default Semester')}
                    </label>
                    <select
                      value={importDefaults.semester}
                      onChange={(e) =>
                        setImportDefaults((p) => ({ ...p, semester: e.target.value as BibleSchoolSemesterKey }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                    >
                      {SEMESTER_OPTIONS.map((so) => (
                        <option key={so.key} value={so.key}>
                          {lang === 'en' ? so.labelEn : so.labelAm}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {t('የትምህርት ዓ/ም', 'Acad. Year')}
                    </label>
                    <input
                      type="text"
                      value={importDefaults.academicYear}
                      onChange={(e) =>
                        setImportDefaults((p) => ({ ...p, academicYear: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {t('ነባሪ ደረጃ', 'Default Level')}
                    </label>
                    <select
                      value={importDefaults.yearLevel}
                      onChange={(e) =>
                        setImportDefaults((p) => ({ ...p, yearLevel: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                    >
                      {YEAR_LEVEL_OPTIONS.map((yl) => (
                        <option key={yl} value={yl}>
                          {yl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {t('ነባሪ ቻፕል', 'Default Chapel')}
                    </label>
                    <select
                      value={importDefaults.chapel}
                      onChange={(e) =>
                        setImportDefaults((p) => ({ ...p, chapel: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                    >
                      <option value="">{t('— ባዶ —', '— None —')}</option>
                      {chapelList.map((ch) => (
                        <option key={ch} value={ch}>
                          {chapelLabel(ch)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      {t('ነባሪ መርሐግብር', 'Study Mode')}
                    </label>
                    <select
                      value={importDefaults.studyMode}
                      onChange={(e) =>
                        setImportDefaults((p) => ({ ...p, studyMode: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                    >
                      {STUDY_MODES.map((sm) => (
                        <option key={sm} value={sm}>
                          {sm}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Sheet & Column Mapping + Parsed Results (for JSON OR Sheet) */}
              {(importSourceKind === 'json'
                ? parsedImportCandidates.length > 0
                : Boolean(activeImportSheet && columnMapping)) && (
                <>
                  {/* Collapsible Column Mapping (Spreadsheet mode only) */}
                  {importSourceKind === 'sheet' && activeImportSheet && columnMapping && (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowColumnMapper((v) => !v)}
                      className="w-full px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200/70 flex items-center justify-between font-bold text-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-700" />
                        <span>
                          {t(
                            'የዓምዶች ማዛመጃ (Column Mapping) — ካስፈለገ ያስተካክሉ',
                            'Column Mapping (Auto-detected — adjust if needed)'
                          )}
                        </span>
                      </span>
                      {showColumnMapper ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </button>

                    {showColumnMapper && (
                      <div className="p-3.5 bg-white grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 border-t border-slate-200">
                        {(
                          [
                            { key: 'nameIdx', label: t('ሙሉ ስም *', 'Full Name *') },
                            { key: 'fatherNameIdx', label: t('የአባት ስም (ተጨማሪ)', 'Father Name') },
                            { key: 'codeIdx', label: t('መለያ ቁጥር', 'Student Code') },
                            { key: 'genderIdx', label: t('ጾታ', 'Gender') },
                            { key: 'phoneIdx', label: t('ስልክ', 'Phone') },
                            { key: 'chapelIdx', label: t('ቻፕል', 'Chapel') },
                            { key: 'programIdx', label: t('ፕሮግራም (ድግሪ/ድፕሎማ)', 'Program') },
                            { key: 'yearLevelIdx', label: t('ደረጃ / ዓመት', 'Year Level') },
                            { key: 'semesterIdx', label: t('ሰሚስተር', 'Semester') },
                            { key: 'academicYearIdx', label: t('ዓ/ም', 'Acad. Year') },
                            { key: 'studyModeIdx', label: t('መርሐግብር', 'Study Mode') },
                            { key: 'decidedFeeIdx', label: t('የተወሰነ ክፍያ', 'Decided Fee') },
                            { key: 'paidAmountIdx', label: t('የተከፈለ ብር', 'Paid Amount') },
                            { key: 'receiptIdx', label: t('ደረሰኝ ቁጥር', 'Receipt No.') },
                            { key: 'statusIdx', label: t('ሁኔታ', 'Status') }
                          ] as const
                        ).map((field) => {
                          const headerSampleRow =
                            columnMapping.hasHeader && columnMapping.headerRowIndex >= 0
                              ? activeImportSheet.rows[columnMapping.headerRowIndex] || []
                              : activeImportSheet.rows[0] || [];
                          const maxCols = Math.max(
                            headerSampleRow.length,
                            activeImportSheet.rows[1]?.length || 0
                          );
                          return (
                            <div key={field.key}>
                              <label className="block text-[10px] font-bold text-slate-600 mb-1 break-words leading-snug">
                                {field.label}
                              </label>
                              <select
                                value={columnMapping[field.key]}
                                onChange={(e) => {
                                  const nextVal = Number(e.target.value);
                                  setColumnMapping((prev) =>
                                    prev ? { ...prev, [field.key]: nextVal } : prev
                                  );
                                }}
                                className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold"
                              >
                                <option value={-1}>{t('— አልተመረጠም —', '— None —')}</option>
                                {Array.from({ length: maxCols }).map((_, idx) => (
                                  <option key={idx} value={idx}>
                                    {t(`ዓምድ ${idx + 1}`, `Col ${idx + 1}`)}
                                    {headerSampleRow[idx] ? `: ${headerSampleRow[idx].slice(0, 22)}` : ''}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    </div>
                  )}

                  {/* Summary Stats & Import Mode Options */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold text-indigo-800">{t('የተነበቡ ተማሪዎች', 'Parsed Students')}</div>
                      <div className="text-lg font-extrabold text-indigo-950 tabular-nums">
                        {parsedImportCandidates.length}
                      </div>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold text-blue-800">{t('ድግሪ / ድፕሎማ', 'Degree / Diploma')}</div>
                      <div className="text-sm font-extrabold text-blue-950 tabular-nums mt-0.5">
                        {selectedImportCandidates.filter((c) => c.record.program === 'degree').length} /{' '}
                        {selectedImportCandidates.filter((c) => c.record.program === 'diploma').length}
                      </div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold text-emerald-800">{t('ከአባላት ቋት የተዛመዱ', 'Matched Members')}</div>
                      <div className="text-lg font-extrabold text-emerald-950 tabular-nums">
                        {selectedImportCandidates.filter((c) => Boolean(c.matchedMemberName)).length}
                      </div>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      <div className="text-[10px] font-bold text-amber-800">{t('ቀድመው የተመዘገቡ', 'Existing Matches')}</div>
                      <div className="text-lg font-extrabold text-amber-950 tabular-nums">
                        {selectedImportCandidates.filter((c) => c.matchedExistingId !== undefined).length}
                      </div>
                    </div>
                    <div className="bg-slate-100 border border-slate-200 rounded-xl p-2.5 col-span-2 sm:col-span-1">
                      <div className="text-[10px] font-bold text-slate-600">{t('ጠቅላላ የተከፈለ', 'Total Paid')}</div>
                      <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                        {selectedImportCandidates
                          .reduce((acc, c) => acc + (Number(c.record.paidAmount) || 0), 0)
                          .toLocaleString()}{' '}
                        {t('ብር', 'ETB')}
                      </div>
                    </div>
                  </div>

                  {/* Handling Existing Students + Finance Ledger Toggle */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-800">{t('የአመዘጋገብ ሁኔታ፦', 'Import Strategy:')}</span>
                      {(
                        [
                          {
                            id: 'skip_duplicates',
                            label: t('አዲሶችን ብቻ ጨምር (ነባሮችን ዝለል)', 'Add New Only (Skip Existing)')
                          },
                          {
                            id: 'update_existing',
                            label: t('አዲሶችን ጨምር እና ነባሮችን አዘምን', 'Add New & Update Existing')
                          },
                          {
                            id: 'replace_all',
                            label: t('ነባሩን ዝርዝር ሙሉ በሙሉ ተካ', 'Replace Entire Roster')
                          }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setImportMode(opt.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition ${
                            importMode === opt.id
                              ? 'bg-indigo-900 text-white border-indigo-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {selectedImportCandidates.some((c) => (Number(c.record.paidAmount) || 0) > 0) && (
                      <label className="inline-flex items-center gap-2 font-bold text-emerald-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={syncImportPaidToFinance}
                          onChange={(e) => setSyncImportPaidToFinance(e.target.checked)}
                        />
                        <span>
                          {t(
                            'በዚህ ፋይል ውስጥ ያለውን የተከፈለ ክፍያ ወደ ትምህርት ቤቱ የገቢ መዝገብ (Finance Ledger) አስገባ',
                            'Also record imported tuition payments as a batch entry in Bible School Finance Ledger'
                          )}
                        </span>
                      </label>
                    )}
                  </div>

                  {/* Preview Table / Mobile Cards */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-extrabold text-slate-900">
                        {t(
                          `ቅድመ-ዕይታ (${selectedImportCandidates.length} / ${parsedImportCandidates.length} ተመርጠዋል)`,
                          `Preview (${selectedImportCandidates.length} / ${parsedImportCandidates.length} selected)`
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExcludedCandidateRows([])}
                          className="text-[11px] font-bold text-indigo-800 hover:underline cursor-pointer"
                        >
                          {t('ሁሉንም ምረጥ', 'Select All')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExcludedCandidateRows(parsedImportCandidates.map((c) => c.rowNumber))
                          }
                          className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                        >
                          {t('ሁሉንም አንሳ', 'Deselect All')}
                        </button>
                      </div>
                    </div>

                    {parsedImportCandidates.length === 0 ? (
                      <div className="border border-dashed border-slate-300 rounded-xl p-6 text-center text-slate-500 font-bold">
                        {t(
                          'በተመረጠው ገጽ ውስጥ ትክክለኛ የተማሪ ስም አልተገኘም። እባክዎ ከላይ ያለውን "የዓምዶች ማዛመጃ" ይመልከቱ።',
                          'No valid student names detected. Please verify the Column Mapping panel above.'
                        )}
                      </div>
                    ) : (
                      <>
                        {/* Mobile cards */}
                        <div className="md:hidden space-y-2 max-h-64 overflow-y-auto pr-1">
                          {parsedImportCandidates.map((c) => {
                            const isSelected = !excludedCandidateRows.includes(c.rowNumber);
                            const st = c.record;
                            return (
                              <div
                                key={c.rowNumber}
                                onClick={() => toggleImportCandidateRow(c.rowNumber)}
                                className={`border rounded-xl p-2.5 cursor-pointer space-y-1 ${
                                  isSelected
                                    ? 'bg-white border-indigo-300'
                                    : 'bg-slate-50 border-slate-200 opacity-60'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <label
                                    className="flex items-center gap-2 font-extrabold text-slate-900 min-w-0 cursor-pointer"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => toggleImportCandidateRow(c.rowNumber)}
                                    />
                                    <span className="break-words leading-snug">{st.name}</span>
                                  </label>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                                      st.program === 'degree'
                                        ? 'bg-blue-50 text-blue-900'
                                        : 'bg-amber-50 text-amber-900'
                                    }`}
                                  >
                                    {getProgramShort(st.program, lang)}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-2">
                                  <span>{st.gender}</span>
                                  {st.chapel && <span>{chapelLabel(st.chapel)}</span>}
                                  <span>{getSemesterLabel(st.semester, lang)}</span>
                                  <span className="font-mono font-bold text-emerald-700">
                                    {(st.paidAmount || 0).toLocaleString()} {t('ብር', 'ETB')}
                                  </span>
                                </div>
                                {(c.matchedExistingId || c.matchedMemberName) && (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {c.matchedMemberName && (
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                                        {t('ከአባላት ተዛምዷል', 'Member Match')}
                                      </span>
                                    )}
                                    {c.matchedExistingId && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                        {t('ቀድሞ የተመዘገበ', 'Already Exists')}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop compact preview table */}
                        <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                          <div className="max-h-64 overflow-y-auto overflow-x-auto">
                            <table className="w-full text-left border-collapse text-[11px]">
                              <thead className="bg-slate-900 text-white sticky top-0 z-10">
                                <tr>
                                  <th className="px-2.5 py-2 w-8">#</th>
                                  <th className="px-2.5 py-2">{t('ሙሉ ስም', 'Full Name')}</th>
                                  <th className="px-2 py-2">{t('ጾታ', 'Sex')}</th>
                                  <th className="px-2 py-2">{t('ቻፕል / ስልክ', 'Chapel & Phone')}</th>
                                  <th className="px-2 py-2">{t('ፕሮግራም / ደረጃ', 'Program & Level')}</th>
                                  <th className="px-2 py-2 text-right">{t('የተከፈለ', 'Paid')}</th>
                                  <th className="px-2.5 py-2">{t('ማዛመጃ', 'Match Status')}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 bg-white">
                                {parsedImportCandidates.map((c) => {
                                  const isSelected = !excludedCandidateRows.includes(c.rowNumber);
                                  const st = c.record;
                                  return (
                                    <tr
                                      key={c.rowNumber}
                                      className={`${isSelected ? 'hover:bg-slate-50' : 'opacity-50 bg-slate-50'}`}
                                    >
                                      <td className="px-2.5 py-2">
                                        <input
                                          type="checkbox"
                                          checked={isSelected}
                                          onChange={() => toggleImportCandidateRow(c.rowNumber)}
                                        />
                                      </td>
                                      <td className="px-2.5 py-2">
                                        <div className="font-bold text-slate-900">{st.name}</div>
                                        {st.studentCode && (
                                          <div className="font-mono text-[10px] text-slate-500">
                                            {st.studentCode}
                                          </div>
                                        )}
                                      </td>
                                      <td className="px-2 py-2 font-bold">{st.gender}</td>
                                      <td className="px-2 py-2 text-slate-600">
                                        <div>{st.chapel ? chapelLabel(st.chapel) : '-'}</div>
                                        {st.phone && <div className="font-mono text-[10px]">{st.phone}</div>}
                                      </td>
                                      <td className="px-2 py-2">
                                        <span
                                          className={`font-extrabold ${
                                            st.program === 'degree' ? 'text-blue-900' : 'text-amber-800'
                                          }`}
                                        >
                                          {getProgramShort(st.program, lang)} · {st.yearLevel}
                                        </span>
                                        <div className="text-[10px] text-slate-500">
                                          {getSemesterLabel(st.semester, lang)} · {st.academicYear}
                                        </div>
                                      </td>
                                      <td className="px-2 py-2 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                                        {(st.paidAmount || 0).toLocaleString()} {t('ብር', 'ETB')}
                                      </td>
                                      <td className="px-2.5 py-2">
                                        <div className="flex flex-wrap gap-1">
                                          {c.matchedExistingId ? (
                                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                              {t('ቀድሞ አለ', 'Existing')}
                                            </span>
                                          ) : (
                                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 font-bold text-[10px]">
                                              {t('አዲስ', 'New')}
                                            </span>
                                          )}
                                          {c.matchedMemberName && (
                                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold text-[10px]">
                                              {t('አባል', 'Member')}
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
              <div className="text-slate-600 font-semibold">
                {selectedImportCandidates.length > 0
                  ? t(
                      `${selectedImportCandidates.length} ተማሪዎች ለምዝገባ ተዘጋጅተዋል።`,
                      `${selectedImportCandidates.length} students ready to import.`
                    )
                  : t(
                      'ለመቀበል JSON ይለጥፉ/ይምረጡ ወይም CSV/Excel ፋይል ይምረጡ።',
                      'Paste/upload JSON or select a CSV/Excel file to continue.'
                    )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={selectedImportCandidates.length === 0 || importLoading}
                  onClick={handleConfirmStudentImport}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {t(
                      `ተማሪዎቹን ተቀበል (${selectedImportCandidates.length})`,
                      `Accept & Enroll (${selectedImportCandidates.length})`
                    )}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: BULK TEACHER RECEIVER (JSON / EXCEL / CSV) ===================== */}
      {isTeacherImportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="bg-indigo-950 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    {t(
                      'የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን መቀበያ (JSON / Excel / CSV)',
                      'Bible School Instructors Receiver (JSON / Excel / CSV)'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-indigo-200 mt-0.5">
                  {t(
                    'የመምህራንን ስም ዝርዝር፣ የትምህርት ደረጃ እና የሚያስተምሯቸውን ትምህርቶች በJSON ወይም በExcel/CSV አረጋግጠው ይቀበሉ',
                    'Import instructor profiles, degrees, and courses from JSON, Excel, or CSV'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTeacherImportOpen(false)}
                className="p-1.5 rounded-lg hover:bg-indigo-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherImportKind('json');
                      setTeacherImportError('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      teacherImportKind === 'json' ? 'bg-indigo-900 text-white' : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('JSON መቀበያ', 'JSON Receiver')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherImportKind('sheet');
                      setTeacherImportError('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      teacherImportKind === 'sheet' ? 'bg-indigo-900 text-white' : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('Excel / CSV ፋይል', 'Excel / CSV File')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolTeacherSampleJson(currentYear, chapelList[0] || '')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('JSON ናሙና', 'JSON Sample')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolTeacherSampleExcel(currentYear, chapelList[0] || '')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('Excel ናሙና', 'Excel Sample')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolTeacherSampleCsv(currentYear, chapelList[0] || '')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('CSV ናሙና', 'CSV Sample')}</span>
                  </button>
                </div>
              </div>

              <input
                ref={teacherImportInputRef}
                type="file"
                accept=".json,.xlsx,.xls,.csv,.tsv,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleTeacherImportFile(file);
                }}
              />

              {teacherImportKind === 'json' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <button
                    type="button"
                    onClick={() => teacherImportInputRef.current?.click()}
                    className="lg:col-span-4 border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-4 bg-slate-50/70 flex flex-col items-center justify-center text-center cursor-pointer"
                  >
                    <FileJson className="w-6 h-6 text-indigo-700 mb-1.5" />
                    <span className="font-extrabold text-slate-900">
                      {teacherImportFileName || t('.json ፋይል ይምረጡ', 'Choose .json File')}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1">
                      {t('Array ወይም { "teachers": [...] }', 'Array or { "teachers": [...] }')}
                    </span>
                  </button>
                  <div className="lg:col-span-8 space-y-1.5">
                    <label className="block font-extrabold text-slate-800">
                      {t('ወይም የመምህራን JSON እዚህ ይለጥፉ (Paste JSON)', 'Or paste Instructors JSON')}
                    </label>
                    <textarea
                      rows={5}
                      value={teacherJsonInput}
                      onChange={(e) => {
                        setTeacherJsonInput(e.target.value);
                        setTeacherImportError('');
                        setExcludedTeacherRows([]);
                      }}
                      placeholder={`[\n  { "name": "መጋቢ ዳዊት ተስፋዬ", "qualification": "ማስተርስ", "programScope": "both", "coursesTaught": "ስልታዊ ነገረ መለኮት", "phone": "0911445566" }\n]`}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-mono text-[11px]"
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => teacherImportInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-5 bg-slate-50/70 flex flex-col items-center justify-center text-center cursor-pointer"
                >
                  <Upload className="w-6 h-6 text-indigo-700 mb-1.5" />
                  <span className="font-extrabold text-slate-900">
                    {teacherImportLoading
                      ? t('በመነበብ ላይ...', 'Reading file...')
                      : teacherImportFileName || t('Excel ወይም CSV ፋይል ይምረጡ (.xlsx, .csv)', 'Select Excel or CSV file')}
                  </span>
                </button>
              )}

              {(teacherImportError || (teacherImportKind === 'json' && parsedTeacherJsonResult.error)) && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 flex items-start gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>
                    {teacherImportError || t('የገባው JSON ትክክለኛ አይደለም።', 'Invalid JSON format.')}
                  </span>
                </div>
              )}

              {/* Defaults */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ ፕሮግራም', 'Default Scope')}</label>
                  <select
                    value={teacherImportDefaults.programScope}
                    onChange={(e) =>
                      setTeacherImportDefaults((p) => ({
                        ...p,
                        programScope: e.target.value as 'degree' | 'diploma' | 'both'
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    <option value="both">{t('ለሁለቱም', 'Both')}</option>
                    <option value="degree">{t('ድግሪ', 'Degree')}</option>
                    <option value="diploma">{t('ድፕሎማ', 'Diploma')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ የት/ደረጃ', 'Default Qualification')}</label>
                  <select
                    value={teacherImportDefaults.qualification}
                    onChange={(e) =>
                      setTeacherImportDefaults((p) => ({ ...p, qualification: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    {TEACHER_QUALIFICATIONS.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ ቅጥር', 'Employment')}</label>
                  <select
                    value={teacherImportDefaults.employmentType}
                    onChange={(e) =>
                      setTeacherImportDefaults((p) => ({ ...p, employmentType: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    {TEACHER_EMPLOYMENT_TYPES.map((et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ ሁኔታ', 'Status')}</label>
                  <select
                    value={teacherImportDefaults.status}
                    onChange={(e) =>
                      setTeacherImportDefaults((p) => ({ ...p, status: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    {TEACHER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {parsedTeacherCandidates.length > 0 && (
                <>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-800">{t('የአመዘጋገብ ሁኔታ፦', 'Import Strategy:')}</span>
                    {(
                      [
                        { id: 'skip_duplicates', label: t('አዲሶችን ብቻ ጨምር', 'Add New Only') },
                        { id: 'update_existing', label: t('አዲሶችን ጨምርና ነባሮችን አዘምን', 'Add & Update Existing') },
                        { id: 'replace_all', label: t('ነባሩን ዝርዝር ተካ', 'Replace All') }
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTeacherImportMode(opt.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border ${
                          teacherImportMode === opt.id
                            ? 'bg-indigo-900 text-white border-indigo-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="max-h-60 overflow-y-auto overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead className="bg-slate-900 text-white sticky top-0">
                          <tr>
                            <th className="px-2.5 py-2 w-8">#</th>
                            <th className="px-2.5 py-2">{t('የመምህር ስም', 'Name')}</th>
                            <th className="px-2 py-2">{t('የትምህርት ደረጃ', 'Qualification')}</th>
                            <th className="px-2 py-2">{t('ፕሮግራም', 'Scope')}</th>
                            <th className="px-2 py-2">{t('ትምህርቶች', 'Courses')}</th>
                            <th className="px-2.5 py-2">{t('ሁኔታ', 'Match')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {parsedTeacherCandidates.map((c) => {
                            const checked = !excludedTeacherRows.includes(c.rowNumber);
                            const bt = c.record;
                            return (
                              <tr key={c.rowNumber} className={checked ? 'hover:bg-slate-50' : 'opacity-50 bg-slate-50'}>
                                <td className="px-2.5 py-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setExcludedTeacherRows((prev) =>
                                        prev.includes(c.rowNumber)
                                          ? prev.filter((r) => r !== c.rowNumber)
                                          : [...prev, c.rowNumber]
                                      )
                                    }
                                  />
                                </td>
                                <td className="px-2.5 py-2 font-bold text-slate-900">
                                  {bt.name}
                                  {bt.phone && <div className="font-mono text-[10px] text-slate-500">{bt.phone}</div>}
                                </td>
                                <td className="px-2 py-2 text-blue-900 font-semibold">{bt.qualification}</td>
                                <td className="px-2 py-2 font-semibold">
                                  {bt.programScope === 'both'
                                    ? t('ሁለቱም', 'Both')
                                    : getProgramShort(bt.programScope, lang)}
                                </td>
                                <td className="px-2 py-2 text-slate-700">{bt.coursesTaught}</td>
                                <td className="px-2.5 py-2">
                                  <span className="font-bold text-[10px] text-indigo-800">
                                    {c.matchedExistingId ? t('ቀድሞ አለ', 'Existing') : t('አዲስ', 'New')}
                                  </span>
                                  {c.matchedSourceLabel && (
                                    <div className="text-[10px] text-emerald-700 font-semibold">
                                      {c.matchedSourceLabel}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
              <div className="text-slate-600 font-semibold">
                {selectedTeacherCandidates.length > 0
                  ? t(
                      `${selectedTeacherCandidates.length} መምህራን ለመቀበል ተዘጋጅተዋል።`,
                      `${selectedTeacherCandidates.length} instructors ready.`
                    )
                  : t('JSON ይለጥፉ ወይም ፋይል ይምረጡ።', 'Paste JSON or select a file.')}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsTeacherImportOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={selectedTeacherCandidates.length === 0 || teacherImportLoading}
                  onClick={handleConfirmTeacherImport}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t(`መምህራኑን ተቀበል (${selectedTeacherCandidates.length})`, `Accept (${selectedTeacherCandidates.length})`)}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: ADD/EDIT COURSE ===================== */}
      {isCourseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="text-sm font-extrabold">
                {editingCourseId !== null
                  ? t('የትምህርት ዓይነት አርትዕ', 'Edit Course')
                  : t('አዲስ የትምህርት ዓይነት መዝግብ', 'Add Bible School Course')}
              </h4>
              <button
                type="button"
                onClick={() => setIsCourseModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCourseSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የትምህርት ዓይነት ስም (በአማርኛ) *', 'Course Title *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={cTitle}
                    onChange={(e) => setCTitle(e.target.value)}
                    placeholder={t('ለምሳሌ፦ ስልታዊ ነገረ መለኮት', 'e.g., Systematic Theology')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የኮርስ ኮድ', 'Course Code')}</label>
                  <input
                    type="text"
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value)}
                    placeholder="THEO-101"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('በእንግሊዝኛ (አማራጭ)', 'English Title (Optional)')}</label>
                  <input
                    type="text"
                    value={cTitleEn}
                    onChange={(e) => setCTitleEn(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ምድብ / ዘርፍ', 'Category')}</label>
                  <select
                    value={cCategory}
                    onChange={(e) => setCCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {COURSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ፕሮግራም', 'Program')}</label>
                  <select
                    value={cProgram}
                    onChange={(e) => setCProgram(e.target.value as 'degree' | 'diploma' | 'both')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    <option value="degree">{t('ድግሪ', 'Degree')}</option>
                    <option value="diploma">{t('ድፕሎማ', 'Diploma')}</option>
                    <option value="both">{t('ለሁለቱም', 'Both')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ደረጃ', 'Level')}</label>
                  <select
                    value={cYearLevel}
                    onChange={(e) => setCYearLevel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {YEAR_LEVEL_OPTIONS.map((yl) => (
                      <option key={yl} value={yl}>
                        {yl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሰሚስተር', 'Semester')}</label>
                  <select
                    value={cSemester}
                    onChange={(e) => setCSemester(e.target.value as BibleSchoolSemesterKey)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {SEMESTER_OPTIONS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {lang === 'en' ? s.labelEn : s.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ክሬዲት ሰዓት', 'Credit Hours')}</label>
                  <input
                    type="number"
                    min="0"
                    value={cCredits}
                    onChange={(e) => setCCredits(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የትምህርት ዓ/ም', 'Academic Year')}</label>
                  <input
                    type="text"
                    value={cAcademicYear}
                    onChange={(e) => setCAcademicYear(e.target.value)}
                    placeholder="2019"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('መርሐግብር / ጊዜ', 'Schedule / Dates')}</label>
                  <input
                    type="text"
                    value={cSchedule}
                    onChange={(e) => setCSchedule(e.target.value)}
                    placeholder={t('ለምሳሌ፦ መስከረም 11 – 25/2019', 'e.g., Meskerem 11 – 25/2019')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የተመደበ መምህር', 'Assigned Instructor')}</label>
                  <input
                    type="text"
                    value={cInstructor}
                    onChange={(e) => setCInstructor(e.target.value)}
                    placeholder={t('የመምህር ስም...', 'Instructor name...')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                  {teachers.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {teachers.slice(0, 5).map((bt) => (
                        <button
                          key={bt.id}
                          type="button"
                          onClick={() => setCInstructor(bt.name)}
                          className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-blue-50 text-[10px] font-semibold text-slate-700 cursor-pointer"
                        >
                          {bt.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሁኔታ', 'Status')}</label>
                  <select
                    value={cStatus}
                    onChange={(e) => setCStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {COURSE_STATUSES.map((cs) => (
                      <option key={cs} value={cs}>
                        {cs}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('መግለጫ (Syllabus / Notes)', 'Description')}</label>
                <textarea
                  rows={2}
                  value={cDescription}
                  onChange={(e) => setCDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCourseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer"
                >
                  {editingCourseId !== null ? t('አዘምን', 'Save Changes') : t('መዝግብ', 'Save Course')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: BULK COURSE RECEIVER (JSON / EXCEL / CSV) ===================== */}
      {isCourseImportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="bg-indigo-950 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    {t(
                      'የትምህርት ዓይነቶች መቀበያ (JSON / Excel / CSV)',
                      'Bible School Courses Receiver (JSON / Excel / CSV)'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-indigo-200 mt-0.5">
                  {t(
                    'የድግሪ እና የድፕሎማ የትምህርት ዓይነቶችን፣ ኮዶችን እና ክሬዲት ሰዓቶችን በJSON ወይም በExcel/CSV ይቀበሉ',
                    'Import Degree & Diploma courses, codes, and credit hours via JSON, Excel, or CSV'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCourseImportOpen(false)}
                className="p-1.5 rounded-lg hover:bg-indigo-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCourseImportKind('json');
                      setCourseImportError('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      courseImportKind === 'json' ? 'bg-indigo-900 text-white' : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('JSON መቀበያ', 'JSON Receiver')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCourseImportKind('sheet');
                      setCourseImportError('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      courseImportKind === 'sheet' ? 'bg-indigo-900 text-white' : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('Excel / CSV ፋይል', 'Excel / CSV File')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolCourseSampleJson(currentYear)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>{t('JSON ናሙና', 'JSON Sample')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolCourseSampleExcel(currentYear)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('Excel ናሙና', 'Excel Sample')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBibleSchoolCourseSampleCsv(currentYear)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('CSV ናሙና', 'CSV Sample')}</span>
                  </button>
                </div>
              </div>

              <input
                ref={courseImportInputRef}
                type="file"
                accept=".json,.xlsx,.xls,.csv,.tsv,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleCourseImportFile(file);
                }}
              />

              {courseImportKind === 'json' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <button
                    type="button"
                    onClick={() => courseImportInputRef.current?.click()}
                    className="lg:col-span-4 border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-4 bg-slate-50/70 flex flex-col items-center justify-center text-center cursor-pointer"
                  >
                    <FileJson className="w-6 h-6 text-indigo-700 mb-1.5" />
                    <span className="font-extrabold text-slate-900">
                      {courseImportFileName || t('.json ፋይል ይምረጡ', 'Choose .json File')}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1">
                      {t('Array ወይም { "courses": [...] }', 'Array or { "courses": [...] }')}
                    </span>
                  </button>
                  <div className="lg:col-span-8 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block font-extrabold text-slate-800">
                        {t('ወይም የትምህርት/ኮርስ ዓይነቶች JSON እዚህ ይለጥፉ (Paste JSON)', 'Or paste Courses JSON')}
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              setCourseImportLoading(true);
                              setCourseImportError('');
                              const res = await fetch('/assets/aistudio/birbir_courses_data_2026-12-12_071e719c.json');
                              if (!res.ok) throw new Error('Failed to load catalog JSON');
                              const rawText = await res.text();
                              setCourseJsonInput(rawText);
                              setCourseImportFileName('birbir_courses_data_2026-12-12_071e719c.json');
                              setExcludedCourseRows([]);
                            } catch {
                              setCourseImportError(
                                t('የብርብር ኮርሶች JSON ፋይልን መጫን አልተቻለም።', 'Could not load Birbir courses JSON file.')
                              );
                            } finally {
                              setCourseImportLoading(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold cursor-pointer"
                        >
                          <FileJson className="w-3 h-3" />
                          <span>{t('የብርብር 2018/2019 ኮርሶች (30)', 'Load Birbir 2018/2019 JSON')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCourseJsonInput(getBibleSchoolCourseSampleJsonText());
                            setCourseImportError('');
                            setExcludedCourseRows([]);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-900 text-[11px] font-bold cursor-pointer"
                        >
                          <FileJson className="w-3 h-3" />
                          <span>{t('ናሙና JSON አስገባ', 'Load Sample JSON')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const text = courseJsonInput.trim() || getBibleSchoolCourseSampleJsonText();
                            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                              void navigator.clipboard.writeText(text);
                              setFeedbackBanner(t('✓ የኮርስ ዓይነቶች JSON ተቀድቷል።', '✓ Copied Courses JSON.'));
                              setTimeout(() => setFeedbackBanner(''), 3000);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{t('ቅዳ', 'Copy')}</span>
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={5}
                      value={courseJsonInput}
                      onChange={(e) => {
                        setCourseJsonInput(e.target.value);
                        setCourseImportError('');
                        setExcludedCourseRows([]);
                      }}
                      placeholder={`[\n  { "courseCode": "THEO-101", "title": "መግቢያ ለስልታዊ ነገረ መለኮት", "program": "degree", "creditHours": 3, "instructorName": "መጋቢ ዳዊት ተስፋዬ" }\n]\n// ወይም { "degree": ["..."], "diploma": ["..."] }`}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-mono text-[11px]"
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => courseImportInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-5 bg-slate-50/70 flex flex-col items-center justify-center text-center cursor-pointer"
                >
                  <Upload className="w-6 h-6 text-indigo-700 mb-1.5" />
                  <span className="font-extrabold text-slate-900">
                    {courseImportLoading
                      ? t('በመነበብ ላይ...', 'Reading file...')
                      : courseImportFileName || t('Excel ወይም CSV ፋይል ይምረጡ (.xlsx, .csv)', 'Select Excel or CSV file')}
                  </span>
                </button>
              )}

              {(courseImportError || (courseImportKind === 'json' && parsedCourseJsonResult.error)) && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 flex items-start gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>
                    {courseImportError || t('የገባው JSON ትክክለኛ አይደለም።', 'Invalid JSON format.')}
                  </span>
                </div>
              )}

              {/* Defaults */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ ፕሮግራም', 'Default Program')}</label>
                  <select
                    value={courseImportDefaults.program}
                    onChange={(e) =>
                      setCourseImportDefaults((p) => ({
                        ...p,
                        program: e.target.value as 'degree' | 'diploma' | 'both'
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    <option value="degree">{t('ድግሪ', 'Degree')}</option>
                    <option value="diploma">{t('ድፕሎማ', 'Diploma')}</option>
                    <option value="both">{t('ለሁለቱም', 'Both')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ ደረጃ', 'Default Level')}</label>
                  <select
                    value={courseImportDefaults.yearLevel}
                    onChange={(e) =>
                      setCourseImportDefaults((p) => ({ ...p, yearLevel: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    {YEAR_LEVEL_OPTIONS.map((yl) => (
                      <option key={yl} value={yl}>
                        {yl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ ሰሚስተር', 'Default Semester')}</label>
                  <select
                    value={courseImportDefaults.semester}
                    onChange={(e) =>
                      setCourseImportDefaults((p) => ({
                        ...p,
                        semester: e.target.value as BibleSchoolSemesterKey
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    {SEMESTER_OPTIONS.map((so) => (
                      <option key={so.key} value={so.key}>
                        {lang === 'en' ? so.labelEn : so.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('ነባሪ ክሬዲት', 'Default Credits')}</label>
                  <input
                    type="number"
                    min="1"
                    value={courseImportDefaults.creditHours}
                    onChange={(e) =>
                      setCourseImportDefaults((p) => ({
                        ...p,
                        creditHours: Math.max(1, Number(e.target.value) || 3)
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono font-bold"
                  />
                </div>
              </div>

              {parsedCourseCandidates.length > 0 && (
                <>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-800">{t('የአመዘጋገብ ሁኔታ፦', 'Import Strategy:')}</span>
                    {(
                      [
                        { id: 'skip_duplicates', label: t('አዲሶችን ብቻ ጨምር', 'Add New Only') },
                        { id: 'update_existing', label: t('አዲሶችን ጨምርና ነባሮችን አዘምን', 'Add & Update Existing') },
                        { id: 'replace_all', label: t('ነባሩን ዝርዝር ተካ', 'Replace All') }
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCourseImportMode(opt.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border ${
                          courseImportMode === opt.id
                            ? 'bg-indigo-900 text-white border-indigo-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="max-h-60 overflow-y-auto overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead className="bg-slate-900 text-white sticky top-0">
                          <tr>
                            <th className="px-2.5 py-2 w-8">#</th>
                            <th className="px-2.5 py-2">{t('ኮድ', 'Code')}</th>
                            <th className="px-2.5 py-2">{t('የትምህርት ዓይነት', 'Course Title')}</th>
                            <th className="px-2 py-2">{t('ፕሮግራም', 'Program')}</th>
                            <th className="px-2 py-2 text-right">{t('ክሬዲት', 'Cr')}</th>
                            <th className="px-2 py-2">{t('መምህር', 'Instructor')}</th>
                            <th className="px-2.5 py-2">{t('ሁኔታ', 'Match')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {parsedCourseCandidates.map((c) => {
                            const checked = !excludedCourseRows.includes(c.rowNumber);
                            const crs = c.record;
                            return (
                              <tr key={c.rowNumber} className={checked ? 'hover:bg-slate-50' : 'opacity-50 bg-slate-50'}>
                                <td className="px-2.5 py-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setExcludedCourseRows((prev) =>
                                        prev.includes(c.rowNumber)
                                          ? prev.filter((r) => r !== c.rowNumber)
                                          : [...prev, c.rowNumber]
                                      )
                                    }
                                  />
                                </td>
                                <td className="px-2.5 py-2 font-mono text-slate-600">
                                  {crs.courseCode || crs.sourceId || '-'}
                                </td>
                                <td className="px-2.5 py-2 font-bold text-slate-900">
                                  {crs.title}
                                  {(crs.schedule || crs.category) && (
                                    <div className="text-[10px] text-slate-500 font-normal">
                                      {crs.schedule ? `${crs.schedule}${crs.category ? ' · ' : ''}` : ''}
                                      {crs.category || ''}
                                    </div>
                                  )}
                                </td>
                                <td className="px-2 py-2 font-semibold">
                                  <div>
                                    {crs.program === 'both'
                                      ? t('ሁለቱም', 'Both')
                                      : getProgramShort(crs.program, lang)}
                                  </div>
                                  {crs.academicYear && (
                                    <div className="text-[10px] text-slate-500 font-normal tabular-nums">
                                      {crs.academicYear} · {crs.semester ? getSemesterLabel(crs.semester, lang) : ''}
                                    </div>
                                  )}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums font-bold">{crs.creditHours || '-'}</td>
                                <td className="px-2 py-2 text-slate-700">
                                  {crs.instructorName || t('አልተመደበም', 'Unassigned')}
                                </td>
                                <td className="px-2.5 py-2 font-bold text-[10px] text-indigo-800">
                                  {c.matchedExistingId ? t('ቀድሞ አለ', 'Existing') : t('አዲስ', 'New')}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
              <div className="text-slate-600 font-semibold">
                {selectedCourseCandidates.length > 0
                  ? t(
                      `${selectedCourseCandidates.length} የትምህርት ዓይነቶች ለመቀበል ተዘጋጅተዋል።`,
                      `${selectedCourseCandidates.length} courses ready.`
                    )
                  : t('JSON ይለጥፉ ወይም ፋይል ይምረጡ።', 'Paste JSON or select a file.')}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCourseImportOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={selectedCourseCandidates.length === 0 || courseImportLoading}
                  onClick={handleConfirmCourseImport}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t(`ትምህርቶቹን ተቀበል (${selectedCourseCandidates.length})`, `Accept (${selectedCourseCandidates.length})`)}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ===================== MODAL: PAY INSTRUCTOR FOR COURSE ===================== */}
      {isTeacherPayModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="text-sm font-extrabold flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-400" />
                <span>
                  {editingTeacherPayId !== null
                    ? t('የመምህር ኮርስ ክፍያ አርትዕ', 'Edit Instructor Course Payment')
                    : t('ለመምህር ኮርስ ያስተማሩበትን ክፍያ ክፈል', 'Pay Instructor for Course Taught')}
                </span>
              </h4>
              <button
                type="button"
                onClick={() => setIsTeacherPayModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTeacherPaymentSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የመምህር ስም *', 'Instructor Name *')}
                  </label>
                  {teachers.length > 0 && (
                    <select
                      value={tpTeacherId ?? ''}
                      onChange={(e) => {
                        const tid = Number(e.target.value);
                        const found = teachers.find((bt) => bt.id === tid);
                        if (found) {
                          setTpTeacherId(found.id);
                          setTpTeacherName(found.name);
                          if (found.programScope === 'diploma') {
                            applyProgramRateToModal('diploma', tpCredits);
                          } else if (found.programScope === 'degree') {
                            applyProgramRateToModal('degree', tpCredits);
                          }
                        } else {
                          setTpTeacherId(undefined);
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold mb-1.5"
                    >
                      <option value="">{t('-- ከተመዘገቡ መምህራን ይምረጡ --', '-- Pick Registered Instructor --')}</option>
                      {teachers.map((bt) => (
                        <option key={bt.id} value={bt.id}>
                          {bt.name} ({bt.qualification})
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    required
                    value={tpTeacherName}
                    onChange={(e) => setTpTeacherName(e.target.value)}
                    placeholder={t('የመምህር ሙሉ ስም...', 'Instructor full name...')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ያስተማሩት ኮርስ / የትምህርት ዓይነት *', 'Course Taught *')}
                  </label>
                  {courses.length > 0 && (
                    <select
                      value={tpCourseId ?? ''}
                      onChange={(e) => {
                        const cid = Number(e.target.value);
                        const found = courses.find((c) => c.id === cid);
                        if (found) {
                          setTpCourseId(found.id);
                          setTpCourseCode(found.courseCode || '');
                          setTpCourseTitle(found.title);
                          const nextCredits = String(found.creditHours || 3);
                          setTpCredits(nextCredits);
                          if (found.semester) setTpSemester(found.semester);
                          const nextProg: BibleSchoolProgram =
                            found.program === 'diploma' ? 'diploma' : 'degree';
                          applyProgramRateToModal(nextProg, nextCredits);
                        } else {
                          setTpCourseId(undefined);
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold mb-1.5"
                    >
                      <option value="">{t('-- ከተመዘገቡ ኮርሶች ይምረጡ --', '-- Pick Registered Course --')}</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.program === 'both' ? t('ድግሪና ድፕሎማ', 'Both') : getProgramShort(c.program, lang)} - {c.courseCode ? `[${c.courseCode}] ` : ''}{c.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={tpCourseCode}
                      onChange={(e) => setTpCourseCode(e.target.value)}
                      placeholder={t('ኮድ', 'Code')}
                      className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white font-mono"
                    />
                    <input
                      type="text"
                      required
                      value={tpCourseTitle}
                      onChange={(e) => setTpCourseTitle(e.target.value)}
                      placeholder={t('የኮርስ ስም...', 'Course title...')}
                      className="col-span-2 px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ፕሮግራም *', 'Program *')}</label>
                  <select
                    value={tpProgram}
                    onChange={(e) =>
                      applyProgramRateToModal(e.target.value as BibleSchoolProgram, tpCredits)
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-extrabold"
                  >
                    <option value="degree">{t('ድግሪ (Degree)', 'Degree')}</option>
                    <option value="diploma">{t('ድፕሎማ (Diploma)', 'Diploma')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ዓ/ም', 'Year')}</label>
                  <input
                    type="text"
                    value={tpAcademicYear}
                    onChange={(e) => setTpAcademicYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሰሚስተር', 'Semester')}</label>
                  <select
                    value={tpSemester}
                    onChange={(e) => setTpSemester(e.target.value as BibleSchoolSemesterKey)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {SEMESTER_OPTIONS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {lang === 'en' ? s.labelEn : s.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ክሬዲት ሰዓት', 'Credits')}</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={tpCredits}
                    onChange={(e) => {
                      const nextCr = e.target.value;
                      setTpCredits(nextCr);
                      if (tpBasis === 'per_credit') {
                        const calc = (Math.max(0, Number(nextCr) || 0) * Math.max(0, Number(tpRateUsed) || 0)) + (Number(tpBonus) || 0);
                        setTpPaidAmount(String(Math.max(0, calc)));
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('የክፍያ ስሌት ዘዴ', 'Basis')}</label>
                    <select
                      value={tpBasis}
                      onChange={(e) => {
                        const nextB = e.target.value as BibleSchoolTeacherPayBasis;
                        setTpBasis(nextB);
                        const cr = Math.max(0, Number(tpCredits) || 0);
                        const r = Math.max(0, Number(tpRateUsed) || 0);
                        const calc = (nextB === 'per_credit' ? cr * r : r) + (Number(tpBonus) || 0);
                        setTpPaidAmount(String(Math.max(0, calc)));
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                    >
                      <option value="per_course">{t('በ1 ኮርስ', 'Per Course')}</option>
                      <option value="per_credit">{t('በ1 ክሬዲት ሰዓት', 'Per Credit Hour')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('ተመን (ብር)', 'Rate (ETB)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={tpRateUsed}
                      onChange={(e) => {
                        const nextR = e.target.value;
                        setTpRateUsed(nextR);
                        const cr = Math.max(0, Number(tpCredits) || 0);
                        const r = Math.max(0, Number(nextR) || 0);
                        const calc = (tpBasis === 'per_credit' ? cr * r : r) + (Number(tpBonus) || 0);
                        setTpPaidAmount(String(Math.max(0, calc)));
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('ተጨማሪ / ማስተካከያ (ብር)', 'Bonus / Adjustment')}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={tpBonus}
                      onChange={(e) => setTpBonus(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs tabular-nums">
                  <span className="text-slate-600 font-semibold">
                    {t('የተሰላው ጠቅላላ ክፍያ፦', 'Total Payable:')}{' '}
                    <strong className="text-blue-950 text-sm">
                      {tpCalculatedPreview.total.toLocaleString()} {t('ብር', 'ETB')}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTpPaidAmount(String(tpCalculatedPreview.total))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 font-bold cursor-pointer"
                  >
                    {t('ሙሉውን መጠን ሙላ', 'Fill Full Amount')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('አሁን የሚከፈል መጠን (ብር) *', 'Paid Amount (ETB) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={tpPaidAmount}
                    onChange={(e) => setTpPaidAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-emerald-50 font-mono font-extrabold text-emerald-950"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የክፍያ ቀን', 'Payment Date')}</label>
                  <DualDateInput value={tpPayDate} onChange={setTpPayDate} compact />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የክፍያ መንገድ', 'Method')}</label>
                  <select
                    value={tpMethod}
                    onChange={(e) => setTpMethod(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    <option value="ጥሬ ገንዘብ (Cash)">{t('ጥሬ ገንዘብ (Cash)', 'Cash')}</option>
                    <option value="የባንክ ዝውውር (Bank)">{t('የባንክ ዝውውር (Bank)', 'Bank Transfer')}</option>
                    <option value="ቴሌብር / ሞባይል">{t('ቴሌብር / ሞባይል', 'Telebirr / Mobile')}</option>
                    <option value="ቼክ (Cheque)">{t('ቼክ (Cheque)', 'Cheque')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የወጪ ሰነድ / ደረሰኝ ቁጥር', 'Voucher / Receipt No')}</label>
                  <input
                    type="text"
                    value={tpVoucherNo}
                    onChange={(e) => setTpVoucherNo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ማስታወሻ', 'Notes')}</label>
                  <input
                    type="text"
                    value={tpNotes}
                    onChange={(e) => setTpNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={tpSyncFinance}
                  onChange={(e) => setTpSyncFinance(e.target.checked)}
                />
                <span>
                  {t(
                    'ክፍያው ወደ መጽሐፍ ቅዱስ ት/ቤት የገቢና ወጪ መዝገብ («ወጪ») በራስ-ሰር ይመዝገብ',
                    'Automatically record payout as an Expense in the Bible School Finance Ledger'
                  )}
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsTeacherPayModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{editingTeacherPayId !== null ? t('ክፍያውን አዘምን', 'Update Payout') : t('ክፍያውን መዝግብ', 'Save & Record Payout')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
