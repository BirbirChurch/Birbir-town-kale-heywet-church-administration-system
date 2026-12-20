import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calculator,
  CheckCircle2,
  Copy,
  Edit2,
  FileJson,
  FileSpreadsheet,
  Landmark,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  X
} from 'lucide-react';
import {
  BibleSchoolSemesterFeeDecision,
  BibleSchoolSemesterKey,
  BibleSchoolSemesterUpperSplitRule,
  BibleSchoolStudentEligibilityCategory,
  BibleSchoolStudentRecord,
  BibleSchoolUpperDistributionConfig,
  DepartmentFinanceRecord
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';
import { generateUniqueId } from '../utils/idGenerator';
import { ExportPhotoButton } from './ExportPhotoButton';
import {
  DEFAULT_UPPER_BENEFICIARIES,
  buildUpperStructureReports,
  ensureUpperDistributionConfig,
  exportUpperStructureSplitExcel,
  exportUpperStructureSplitJson,
  getEligibilityLabelAm,
  getEligibilityLabelEn,
  getUpperSplitSampleJsonText,
  parseUpperSplitConfigFromJson
} from '../utils/bibleSchoolUpperStructureSplit';

interface BibleSchoolUpperSplitPanelProps {
  currentYear: string;
  students: BibleSchoolStudentRecord[];
  feeDecisions?: BibleSchoolSemesterFeeDecision[];
  upperDistribution?: BibleSchoolUpperDistributionConfig;
  compactTables?: boolean;
  onSaveUpperDistribution: (next: BibleSchoolUpperDistributionConfig) => void;
  onUpdateStudentEligibility?: (
    studentId: number,
    nextCategory: BibleSchoolStudentEligibilityCategory
  ) => void;
  onAddFinanceEntry: (entry: Omit<DepartmentFinanceRecord, 'id'>) => void;
}

const SEMESTER_OPTIONS: { key: BibleSchoolSemesterKey; labelAm: string; labelEn: string }[] = [
  { key: 'sem1', labelAm: '1ኛ ሴሚስተር', labelEn: 'Semester 1' },
  { key: 'sem2', labelAm: '2ኛ ሴሚስተር', labelEn: 'Semester 2' },
  { key: 'summer', labelAm: 'ክረምት / ልዩ', labelEn: 'Summer / Special' }
];

const getSemesterLabel = (key: BibleSchoolSemesterKey, lang: 'am' | 'en') => {
  const found = SEMESTER_OPTIONS.find((s) => s.key === key) || SEMESTER_OPTIONS[0];
  return lang === 'en' ? found.labelEn : found.labelAm;
};

export const BibleSchoolUpperSplitPanel: React.FC<BibleSchoolUpperSplitPanelProps> = ({
  currentYear,
  students,
  feeDecisions,
  upperDistribution,
  compactTables = false,
  onSaveUpperDistribution,
  onUpdateStudentEligibility,
  onAddFinanceEntry
}) => {
  const { lang, t } = useLanguage();
  const panelRef = useRef<HTMLDivElement>(null);
  const rowPad = compactTables ? 'py-2' : 'py-2.5';

  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [reportViewTab, setReportViewTab] = useState<'both' | 'combined' | 'separate' | 'audit'>('both');
  const [auditYearFilter, setAuditYearFilter] = useState<string>('all');
  const [auditSemesterFilter, setAuditSemesterFilter] = useState<'all' | BibleSchoolSemesterKey>('all');
  const [auditProgramFilter, setAuditProgramFilter] = useState<'all' | 'diploma' | 'degree'>('all');
  const [auditEligibilityFilter, setAuditEligibilityFilter] = useState<'all' | 'eligible' | 'excluded'>('all');
  const [auditSearch, setAuditSearch] = useState('');

  // Semester Rule Modal State
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleYear, setRuleYear] = useState(currentYear);
  const [ruleSemester, setRuleSemester] = useState<BibleSchoolSemesterKey>('sem1');
  const [ruleDipHo, setRuleDipHo] = useState('13');
  const [ruleDipZo, setRuleDipZo] = useState('7');
  const [ruleDegHo, setRuleDegHo] = useState('23');
  const [ruleDegZo, setRuleDegZo] = useState('8');
  const [ruleRef, setRuleRef] = useState('');
  const [ruleApprovedBy, setRuleApprovedBy] = useState('የመጽሐፍ ቅዱስ ት/ቤት ቦርድና ሽማግሌዎች');
  const [ruleNotes, setRuleNotes] = useState('');

  // Beneficiaries & Defaults Modal State
  const [isDefaultsModalOpen, setIsDefaultsModalOpen] = useState(false);
  const [defHeadName, setDefHeadName] = useState(DEFAULT_UPPER_BENEFICIARIES.headOfficeNameAm);
  const [defZonalName, setDefZonalName] = useState(DEFAULT_UPPER_BENEFICIARIES.zonalOfficeNameAm);
  const [defDipHo, setDefDipHo] = useState('13');
  const [defDipZo, setDefDipZo] = useState('7');
  const [defDegHo, setDefDegHo] = useState('23');
  const [defDegZo, setDefDegZo] = useState('8');

  // JSON Receiver Modal State
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [jsonError, setJsonError] = useState('');

  const reportBundle = useMemo(
    () => buildUpperStructureReports(students, upperDistribution, currentYear, feeDecisions),
    [students, upperDistribution, currentYear, feeDecisions]
  );

  const { config, separateByProgram, combinedSemesterTotals, studentAuditRows, grandTotals } =
    reportBundle;

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    combinedSemesterTotals.forEach((c) => set.add(c.academicYear));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [combinedSemesterTotals]);

  const filteredAuditRows = useMemo(() => {
    const q = normalizeAmharicSearchText(auditSearch);
    return studentAuditRows.filter((row) => {
      if (auditYearFilter !== 'all' && String(row.student.academicYear) !== auditYearFilter) {
        return false;
      }
      if (auditSemesterFilter !== 'all' && row.student.semester !== auditSemesterFilter) {
        return false;
      }
      if (auditProgramFilter !== 'all' && row.student.program !== auditProgramFilter) {
        return false;
      }
      if (auditEligibilityFilter === 'eligible' && !row.eligible) return false;
      if (auditEligibilityFilter === 'excluded' && row.eligible) return false;
      if (q) {
        const hay = `${normalizeAmharicSearchText(row.student.name)} ${normalizeAmharicSearchText(row.student.studentCode || '')} ${normalizeAmharicSearchText(row.student.chapel || '')}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    studentAuditRows,
    auditYearFilter,
    auditSemesterFilter,
    auditProgramFilter,
    auditEligibilityFilter,
    auditSearch
  ]);

  const notify = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(''), 5000);
  };

  // ==================== SEMESTER RULE HANDLERS ====================

  const openAddRuleModal = (presetYear?: string, presetSemester?: BibleSchoolSemesterKey) => {
    const targetYear = presetYear || currentYear;
    const targetSem = presetSemester || 'sem1';
    const existing = config.semesterRules.find(
      (r) => String(r.academicYear) === String(targetYear) && r.semester === targetSem
    );
    if (existing) {
      openEditRuleModal(existing);
      return;
    }
    setEditingRuleId(null);
    setRuleYear(targetYear);
    setRuleSemester(targetSem);
    setRuleDipHo(String(config.defaultProgramRules.diploma.headOfficePct));
    setRuleDipZo(String(config.defaultProgramRules.diploma.zonalOfficePct));
    setRuleDegHo(String(config.defaultProgramRules.degree.headOfficePct));
    setRuleDegZo(String(config.defaultProgramRules.degree.zonalOfficePct));
    setRuleRef(`UPPER-${targetYear}-${targetSem.toUpperCase()}`);
    setRuleApprovedBy('የመጽሐፍ ቅዱስ ት/ቤት ቦርድና ሽማግሌዎች');
    setRuleNotes('');
    setIsRuleModalOpen(true);
  };

  const openEditRuleModal = (rule: BibleSchoolSemesterUpperSplitRule) => {
    setEditingRuleId(rule.id);
    setRuleYear(rule.academicYear);
    setRuleSemester(rule.semester);
    setRuleDipHo(String(rule.diploma.headOfficePct));
    setRuleDipZo(String(rule.diploma.zonalOfficePct));
    setRuleDegHo(String(rule.degree.headOfficePct));
    setRuleDegZo(String(rule.degree.zonalOfficePct));
    setRuleRef(rule.decisionRef || '');
    setRuleApprovedBy(rule.approvedBy || '');
    setRuleNotes(rule.notes || '');
    setIsRuleModalOpen(true);
  };

  const handleSaveRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dipHo = Math.max(0, Math.min(100, Number(ruleDipHo) || 0));
    const dipZo = Math.max(0, Math.min(100 - dipHo, Number(ruleDipZo) || 0));
    const degHo = Math.max(0, Math.min(100, Number(ruleDegHo) || 0));
    const degZo = Math.max(0, Math.min(100 - degHo, Number(ruleDegZo) || 0));

    const yr = ruleYear.trim() || currentYear;
    const duplicate = config.semesterRules.find(
      (r) =>
        String(r.academicYear) === yr &&
        r.semester === ruleSemester &&
        r.id !== editingRuleId
    );

    const nextRule: BibleSchoolSemesterUpperSplitRule = {
      id: editingRuleId ?? duplicate?.id ?? generateUniqueId(),
      academicYear: yr,
      semester: ruleSemester,
      semesterNameAm: getSemesterLabel(ruleSemester, 'am'),
      allowPercentageDecision: true,
      diploma: { headOfficePct: dipHo, zonalOfficePct: dipZo },
      degree: { headOfficePct: degHo, zonalOfficePct: degZo },
      decisionRef: ruleRef.trim() || undefined,
      approvedBy: ruleApprovedBy.trim() || undefined,
      notes: ruleNotes.trim() || undefined,
      updatedAt: new Date().toISOString()
    };

    const existingList = config.semesterRules.filter(
      (r) => r.id !== nextRule.id && !(String(r.academicYear) === yr && r.semester === ruleSemester)
    );

    const nextConfig: BibleSchoolUpperDistributionConfig = {
      ...ensureUpperDistributionConfig(upperDistribution, currentYear),
      semesterRules: [nextRule, ...existingList]
    };
    onSaveUpperDistribution(nextConfig);
    setIsRuleModalOpen(false);
    notify(
      t(
        `✓ የ${yr} ዓ/ም (${getSemesterLabel(ruleSemester, 'am')}) የላይኛው መዋቅር ፐርሰንት ውሳኔ ተቀምጧል፤ ያለፉ ሴሚስተሮች ተጠብቀዋል።`,
        `✓ Saved ${yr} ${getSemesterLabel(ruleSemester, 'en')} percentage rule; historical semesters preserved.`
      )
    );
  };

  const handleDeleteRule = (ruleId: number) => {
    const nextConfig: BibleSchoolUpperDistributionConfig = {
      ...ensureUpperDistributionConfig(upperDistribution, currentYear),
      semesterRules: config.semesterRules.filter((r) => r.id !== ruleId)
    };
    onSaveUpperDistribution(nextConfig);
    notify(t('✓ የሴሚስተሩ ልዩ ውሳኔ ተሰርዟል (ነባሪ % ተመልሷል)።', '✓ Removed custom semester rule.'));
  };

  // ==================== DEFAULTS & BENEFICIARIES HANDLERS ====================

  const openDefaultsModal = () => {
    setDefHeadName(config.beneficiaries.headOfficeNameAm);
    setDefZonalName(config.beneficiaries.zonalOfficeNameAm);
    setDefDipHo(String(config.defaultProgramRules.diploma.headOfficePct));
    setDefDipZo(String(config.defaultProgramRules.diploma.zonalOfficePct));
    setDefDegHo(String(config.defaultProgramRules.degree.headOfficePct));
    setDefDegZo(String(config.defaultProgramRules.degree.zonalOfficePct));
    setIsDefaultsModalOpen(true);
  };

  const handleSaveDefaultsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dipHo = Math.max(0, Math.min(100, Number(defDipHo) || 0));
    const dipZo = Math.max(0, Math.min(100 - dipHo, Number(defDipZo) || 0));
    const degHo = Math.max(0, Math.min(100, Number(defDegHo) || 0));
    const degZo = Math.max(0, Math.min(100 - degHo, Number(defDegZo) || 0));

    const nextConfig: BibleSchoolUpperDistributionConfig = {
      ...ensureUpperDistributionConfig(upperDistribution, currentYear),
      beneficiaries: {
        ...config.beneficiaries,
        headOfficeNameAm: defHeadName.trim() || DEFAULT_UPPER_BENEFICIARIES.headOfficeNameAm,
        zonalOfficeNameAm: defZonalName.trim() || DEFAULT_UPPER_BENEFICIARIES.zonalOfficeNameAm
      },
      defaultProgramRules: {
        diploma: { headOfficePct: dipHo, zonalOfficePct: dipZo },
        degree: { headOfficePct: degHo, zonalOfficePct: degZo }
      }
    };
    onSaveUpperDistribution(nextConfig);
    setIsDefaultsModalOpen(false);
    notify(
      t(
        '✓ የተቀባይ ጽ/ቤቶች ስምና ነባሪ የድግሪ/ድፕሎማ ፐርሰንት ተቀምጧል።',
        '✓ Saved beneficiaries & default program percentage rules.'
      )
    );
  };

  // ==================== REMIT TO FINANCE LEDGER ====================

  const isRemittedForPeriod = (
    year: string,
    sem: BibleSchoolSemesterKey,
    beneficiary: 'head_office' | 'zonal_office'
  ) =>
    (config.remittances || []).some(
      (r) =>
        String(r.academicYear) === String(year) &&
        r.semester === sem &&
        r.beneficiary === beneficiary
    );

  const handleRecordRemittanceToFinance = (
    year: string,
    sem: BibleSchoolSemesterKey,
    beneficiary: 'head_office' | 'zonal_office',
    amount: number
  ) => {
    if (amount <= 0) return;
    const today = new Date().toISOString().split('T')[0];
    const beneficiaryName =
      beneficiary === 'head_office'
        ? config.beneficiaries.headOfficeNameAm
        : config.beneficiaries.zonalOfficeNameAm;

    const newRemit = {
      id: generateUniqueId(),
      academicYear: year,
      semester: sem,
      beneficiary,
      amount,
      remittedDate: today,
      financeSynced: true
    };

    const nextConfig: BibleSchoolUpperDistributionConfig = {
      ...ensureUpperDistributionConfig(upperDistribution, currentYear),
      remittances: [newRemit, ...(config.remittances || [])]
    };
    onSaveUpperDistribution(nextConfig);

    onAddFinanceEntry({
      date: today,
      type: 'ወጪ',
      category: 'የላይኛው መዋቅር ፐርሰንት ድርሻ',
      description: `${beneficiaryName} — ${year} ዓ/ም ${getSemesterLabel(sem, 'am')} (ድግሪና ድፕሎማ ድምር)`,
      amount,
      recordedBy: 'የመጽሐፍ ቅዱስ ት/ቤት'
    });

    notify(
      t(
        `✓ ለ${beneficiaryName} ${amount.toLocaleString()} ብር መላኩ ተመዝግቦ ወደ ት/ቤቱ ወጪ መዝገብ ገብቷል።`,
        `✓ Recorded ${amount.toLocaleString()} ETB remittance to Finance Ledger.`
      )
    );
  };

  // ==================== JSON IMPORT HANDLER ====================

  const parsedJsonCheck = useMemo(() => {
    if (!jsonInputText.trim()) return null;
    return parseUpperSplitConfigFromJson(jsonInputText, upperDistribution, currentYear);
  }, [jsonInputText, upperDistribution, currentYear]);

  const handleImportJsonConfirm = () => {
    if (!parsedJsonCheck || parsedJsonCheck.error || !parsedJsonCheck.config) {
      setJsonError(t('የገባው JSON ቅርጸት ትክክል አይደለም።', 'Invalid JSON configuration format.'));
      return;
    }
    onSaveUpperDistribution(parsedJsonCheck.config);
    setIsJsonModalOpen(false);
    setJsonInputText('');
    setJsonError('');
    notify(
      t(
        '✓ የላይኛው መዋቅር % ሕግጋት እና የሴሚስተር ውሳኔዎች በJSON ተቀብለው ተቀምጠዋል።',
        '✓ Imported upper-structure percentage rules via JSON.'
      )
    );
  };

  return (
    <div ref={panelRef} className="space-y-5 min-w-0 max-w-full">
      {feedbackBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-950 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* ===================== 1. HEADER & ACTION BAR ===================== */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Landmark className="w-5 h-5 text-blue-900" />
              <span>
                {t(
                  'ለላይኛው መዋቅር የሚከፈል ፐርሰንታዊ ክፍፍል (Dynamic Payment Split)',
                  'Upper-Structure Dynamic Revenue Split (% per Semester)'
                )}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                'በየሴሚስተሩ ከነቁ ከፋይ ተማሪዎች (ACTIVE_PAYING) ከተከፈለው የትምህርት ክፍያ (Tuition) ላይ ብቻ የሚሰላ — የመመዘገቢያ ገንዘብ፣ መጽሐፍ/ፈተና እና ሌላ ማንኛውም ገቢ አይካተትም (100% ለትምህርት ቤቱ ነው)። በት/ቤት ስፖንሰር፣ ነጻ ስኮላርሺፕ፣ ያቋረጡ እና ውዝድሮ ተማሪዎች ሙሉ በሙሉ ይገለላሉ።',
                'Calculated dynamically on ACTIVE_PAYING student tuition payments ONLY. Registration fees, book/exam fees, and all other income are excluded (100% retained by the school). Sponsored, Free Scholarship, Dropout & Withdrawal students are excluded.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => openAddRuleModal(currentYear, 'sem1')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('የሴሚስተር % ውሳኔ ሙላ', 'Set Semester % Rule')}</span>
            </button>
            <button
              type="button"
              onClick={openDefaultsModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>{t('ተቀባዮችና ነባሪ %', 'Beneficiaries & Defaults')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setJsonError('');
                setIsJsonModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>{t('JSON መቀበያ', 'JSON Receiver')}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportUpperStructureSplitJson(
                  config,
                  separateByProgram,
                  combinedSemesterTotals,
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
              onClick={() =>
                exportUpperStructureSplitExcel({
                  config,
                  separateByProgram,
                  combinedSemesterTotals,
                  studentAuditRows,
                  currentYear
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <ExportPhotoButton
              targetRef={panelRef}
              fileName={`የላይኛው_መዋቅር_ክፍፍል_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
        </div>

        {/* 4 KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-slate-500 line-clamp-1" title={config.beneficiaries.headOfficeNameAm}>
              {config.beneficiaries.headOfficeNameAm}
            </div>
            <div className="text-xl font-extrabold text-blue-950 tabular-nums mt-1">
              {grandTotals.headOfficeAmount.toLocaleString()} {t('ብር', 'ETB')}
            </div>
            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {t('ነባሪ፦ ድፕሎማ', 'Default: Dip')} {config.defaultProgramRules.diploma.headOfficePct}% ·{' '}
              {t('ድግሪ', 'Deg')} {config.defaultProgramRules.degree.headOfficePct}%
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-slate-500 line-clamp-1" title={config.beneficiaries.zonalOfficeNameAm}>
              {config.beneficiaries.zonalOfficeNameAm}
            </div>
            <div className="text-xl font-extrabold text-indigo-900 tabular-nums mt-1">
              {grandTotals.zonalOfficeAmount.toLocaleString()} {t('ብር', 'ETB')}
            </div>
            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {t('ነባሪ፦ ድፕሎማ', 'Default: Dip')} {config.defaultProgramRules.diploma.zonalOfficePct}% ·{' '}
              {t('ድግሪ', 'Deg')} {config.defaultProgramRules.degree.zonalOfficePct}%
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-slate-500">
              {t('ጠቅላላ ለላይኛው መዋቅር (ዋና + ቀጠና)', 'Total Upper Structure Split')}
            </div>
            <div className="text-xl font-extrabold text-amber-800 tabular-nums mt-1">
              {grandTotals.totalUpperStructureAmount.toLocaleString()} {t('ብር', 'ETB')}
            </div>
            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {t('ድምር %፦ ድፕሎማ', 'Total %: Dip')}{' '}
              {config.defaultProgramRules.diploma.headOfficePct +
                config.defaultProgramRules.diploma.zonalOfficePct}
              % · {t('ድግሪ', 'Deg')}{' '}
              {config.defaultProgramRules.degree.headOfficePct +
                config.defaultProgramRules.degree.zonalOfficePct}
              %
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-slate-500">
              {t('ለትምህርት ቤቱ የቀረ (School Retained)', 'School Retained Net')}
            </div>
            <div className="text-xl font-extrabold text-emerald-800 tabular-nums mt-1">
              {grandTotals.schoolRetainedAmount.toLocaleString()} {t('ብር', 'ETB')}
            </div>
            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {t('ከትምህርት', 'Tuition')} {grandTotals.schoolRetainedFromTuition.toLocaleString()}
              {grandTotals.excludedNonTuitionTotal > 0
                ? ` + ${t('ምዝገባ/ሌላ', 'Reg/Other')} ${grandTotals.excludedNonTuitionTotal.toLocaleString()}`
                : ''}{' '}
              · {t('ከፋይ', 'Elig.')} {grandTotals.eligibleStudents}
            </div>
          </div>
        </div>

        {/* Eligibility & Historical Preservation Notice Strip */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-[11px] text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong className="text-slate-900">{t('የስሌት ሕግ፦', 'Rule:')}</strong>{' '}
            {t(
              'የመመዘገቢያ ክፍያ እና ሌላ ማንኛውም ገቢ (መጽሐፍ/ፈተና) ለላይኛው መዋቅር አይካተትም — ሁሌም 100% ለትምህርት ቤቱ ነው። ስሌቱ የሚከናወነው በንቁ ከፋይ ተማሪዎች (ACTIVE_PAYING) የትምህርት ክፍያ (Tuition) ላይ ብቻ ነው።',
              'Registration fees and all other non-tuition income (books/exams/other) NEVER enter upper-structure splits — 100% belongs to the school. Only ACTIVE_PAYING student tuition is split.'
            )}
          </div>
          <div className="font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {t('የትምህርት ክፍያ መሠረት፦', 'Tuition Split Base:')}{' '}
            {grandTotals.eligiblePaidTotal.toLocaleString()} {t('ብር', 'ETB')}
            {grandTotals.excludedNonTuitionTotal > 0 && (
              <span className="text-emerald-800 ml-2">
                ({t('የተቀነሰ ምዝገባ/ሌላ፦', 'Excl. Reg/Other:')}{' '}
                {grandTotals.excludedNonTuitionTotal.toLocaleString()} {t('ብር', 'ETB')})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ===================== 2. PER-SEMESTER PERCENTAGE DECISIONS ===================== */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-blue-900" />
              <span>
                {t(
                  'የየሴሚስተሩ የተወሰነ ፐርሰንት (%) ውሳኔዎች (Historical Semesters Preserved)',
                  'Per-Semester Upper Structure Percentage Decisions'
                )}
              </span>
            </h4>
            <p className="text-[11px] text-slate-500">
              {t(
                'የአዲስ ሴሚስተር % ውሳኔ ሲቀይሩ የቀድሞዎቹ ሴሚስተሮች ስሌት አይነካም። ለእያንዳንዱ ሴሚስተር ልዩ ፐርሰንት ካልተመዘገበ ነባሪው (ድፕሎማ 13%+7%=20% · ድግሪ 23%+8%=31%) ይሰራል።',
                'Each semester stores its own historical rates. Semesters without an explicit override use the school defaults (Diploma 13%+7%=20%, Degree 23%+8%=31%).'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 print:hidden">
            {SEMESTER_OPTIONS.map((sem) => (
              <button
                key={sem.key}
                type="button"
                onClick={() => openAddRuleModal(currentYear, sem.key)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-[11px] font-bold text-slate-800 cursor-pointer whitespace-nowrap"
              >
                + {currentYear} {lang === 'en' ? sem.labelEn : sem.labelAm}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-w-full border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="px-3 py-2 font-bold whitespace-nowrap">{t('ዓ/ም እና ሴሚስተር', 'Year & Semester')}</th>
                <th className="px-3 py-2 font-bold">{t('የድፕሎማ % (ዋና + ቀጠና = ድምር · ት/ቤት)', 'Diploma % (Head + Zonal = Total · School)')}</th>
                <th className="px-3 py-2 font-bold">{t('የድግሪ % (ዋና + ቀጠና = ድምር · ት/ቤት)', 'Degree % (Head + Zonal = Total · School)')}</th>
                <th className="px-3 py-2 font-bold">{t('ማጣቀሻ / ያጸደቀው', 'Ref & Approval')}</th>
                <th className="px-3 py-2 font-bold text-right sticky right-0 bg-slate-900 print:hidden">{t('ተግባር', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {config.semesterRules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-4 text-center text-slate-500">
                    {t(
                      'እስካሁን ልዩ የሴሚስተር % ውሳኔ አልተመዘገበም፤ ነባሪው የድፕሎማ (20%) እና የድግሪ (31%) ሕግ እየሰራ ነው።',
                      'No semester overrides recorded yet; default rates (Diploma 20%, Degree 31%) apply.'
                    )}
                  </td>
                </tr>
              ) : (
                config.semesterRules.map((sr) => {
                  const dipTot = sr.diploma.headOfficePct + sr.diploma.zonalOfficePct;
                  const degTot = sr.degree.headOfficePct + sr.degree.zonalOfficePct;
                  return (
                    <tr key={sr.id} className="hover:bg-slate-50 group">
                      <td className={`px-3 ${rowPad} font-extrabold text-slate-900 whitespace-nowrap tabular-nums`}>
                        {sr.academicYear} ዓ/ም · {getSemesterLabel(sr.semester, lang)}
                      </td>
                      <td className={`px-3 ${rowPad} tabular-nums`}>
                        <span className="font-bold text-amber-900">
                          {sr.diploma.headOfficePct}% + {sr.diploma.zonalOfficePct}% = {dipTot}%
                        </span>{' '}
                        <span className="text-slate-500">
                          ({t('ት/ቤት', 'School')} {100 - dipTot}%)
                        </span>
                      </td>
                      <td className={`px-3 ${rowPad} tabular-nums`}>
                        <span className="font-bold text-blue-900">
                          {sr.degree.headOfficePct}% + {sr.degree.zonalOfficePct}% = {degTot}%
                        </span>{' '}
                        <span className="text-slate-500">
                          ({t('ት/ቤት', 'School')} {100 - degTot}%)
                        </span>
                      </td>
                      <td className={`px-3 ${rowPad} text-[11px] text-slate-600`}>
                        {sr.decisionRef && <span className="font-mono mr-2">{sr.decisionRef}</span>}
                        <span>{sr.approvedBy || sr.notes || '-'}</span>
                      </td>
                      <td className={`px-3 ${rowPad} text-right sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100 print:hidden`}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditRuleModal(sr)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                            title={t('አርትዕ', 'Edit')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRule(sr.id)}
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
      </div>

      {/* ===================== 3. REPORTING VIEWS SWITCHER ===================== */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 print:hidden">
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { id: 'both', label: t('የተጣመረ እና በፕሮግራም (ሁለቱም)', 'Combined & Separate Views') },
                { id: 'combined', label: t('የተጣመረ ሴሚስተር ድምር', 'Combined Semester Total') },
                { id: 'separate', label: t('በፕሮግራም የተለየ (ድፕሎማ/ድግሪ)', 'Separate by Program') },
                { id: 'audit', label: t(`የተማሪዎች ዝርዝር ኦዲት (${studentAuditRows.length})`, `Student Audit (${studentAuditRows.length})`) }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReportViewTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                  reportViewTab === tab.id ? 'bg-blue-900 text-white' : 'text-slate-700 hover:bg-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="text-[11px] font-semibold text-slate-500">
            {t('ስሌቱ በቀጥታ ከተማሪዎች ክፍያ ጋር የተገናኘ ነው', 'Live calculation from student payments')}
          </div>
        </div>

        {/* VIEW A: COMBINED SEMESTER TOTAL (aggregate_beneficiaries: true) */}
        {(reportViewTab === 'both' || reportViewTab === 'combined') && (
          <div className="space-y-3">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-900" />
                <span>
                  {t(
                    '1. የሁለቱም ፕሮግራሞች (ድፕሎማ + ድግሪ) የተጣመረ የሴሚስተር ድምር',
                    '1. Combined Semester Total (Diploma + Degree Aggregated)'
                  )}
                </span>
              </h4>
              <p className="text-[11px] text-slate-500">
                {t(
                  'ለዋናው ጽ/ቤት እና ለደቡብ ምዕራብ ቀጠና ማስተባበሪያ በየሴሚስተሩ የሚተላለፍ ጠቅላላ ድምር',
                  'Aggregated transfer amounts per semester for Head Office & South-West Zonal Office'
                )}
              </p>
            </div>

            <div className="overflow-x-auto max-w-full border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="px-3 py-2.5 font-bold whitespace-nowrap">{t('ዓ/ም እና ሴሚስተር', 'Semester')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ከፋይ / የተገለሉ', 'Eligible / Excl.')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('የትምህርት ክፍያ (መሠረት)', 'Tuition Base')}</th>
                    <th className="px-3 py-2.5 font-bold text-right">
                      <div>{t('ዋና ቃለ ሕይወት ጽ/ቤት', 'Head Office')}</div>
                    </th>
                    <th className="px-3 py-2.5 font-bold text-right">
                      <div>{t('ደቡብ ምዕራብ ቀጠና', 'Zonal Office')}</div>
                    </th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ጠቅላላ የላይኛው መዋቅር', 'Total Upper')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ለት/ቤቱ የቀረ (ጠቅላላ)', 'School Total')}</th>
                    <th className="px-3 py-2.5 font-bold text-right sticky right-0 bg-slate-900 print:hidden">{t('ማስተላለፊያ', 'Remit')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {combinedSemesterTotals.map((c) => {
                    const hoRemitted = isRemittedForPeriod(c.academicYear, c.semester, 'head_office');
                    const zoRemitted = isRemittedForPeriod(c.academicYear, c.semester, 'zonal_office');
                    return (
                      <tr key={c.key} className="hover:bg-slate-50 group">
                        <td className={`px-3 ${rowPad} whitespace-nowrap`}>
                          <div className="font-extrabold text-slate-900 tabular-nums">
                            {c.academicYear} ዓ/ም · {getSemesterLabel(c.semester, lang)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {c.hasCustomSemesterRule
                              ? t('በሴሚስተር ውሳኔ %', 'Custom semester %')
                              : t('ነባሪ %', 'Default %')}
                          </div>
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                          <span className="font-bold text-emerald-700">{c.eligibleStudents}</span>
                          <span className="text-slate-400"> / </span>
                          <span className="font-semibold text-rose-600">{c.excludedStudents}</span>
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                          <div className="font-bold text-slate-900">
                            {c.eligiblePaidTotal.toLocaleString()} {t('ብር', 'ETB')}
                          </div>
                          {c.excludedNonTuitionTotal > 0 && (
                            <div className="text-[10px] text-emerald-700">
                              {t('ምዝገባ/ሌላ ተቀንሷል፦', 'Excl. reg/other:')} -{c.excludedNonTuitionTotal.toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                          <div className="font-extrabold text-blue-950">
                            {c.headOfficeAmount.toLocaleString()} {t('ብር', 'ETB')}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {t('ድፕ', 'Dip')} {c.diploma.headOfficeAmount.toLocaleString()} + {t('ድግ', 'Deg')}{' '}
                            {c.degree.headOfficeAmount.toLocaleString()}
                          </div>
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                          <div className="font-extrabold text-indigo-900">
                            {c.zonalOfficeAmount.toLocaleString()} {t('ብር', 'ETB')}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {t('ድፕ', 'Dip')} {c.diploma.zonalOfficeAmount.toLocaleString()} + {t('ድግ', 'Deg')}{' '}
                            {c.degree.zonalOfficeAmount.toLocaleString()}
                          </div>
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums font-extrabold text-amber-800 whitespace-nowrap`}>
                          {c.totalUpperStructureAmount.toLocaleString()} {t('ብር', 'ETB')}
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                          <div className="font-extrabold text-emerald-800">
                            {c.schoolRetainedAmount.toLocaleString()} {t('ብር', 'ETB')}
                          </div>
                          {c.excludedNonTuitionTotal > 0 && (
                            <div className="text-[10px] text-slate-500">
                              {c.schoolRetainedFromTuition.toLocaleString()} + {c.excludedNonTuitionTotal.toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td className={`px-3 ${rowPad} text-right sticky right-0 bg-white group-hover:bg-slate-50 border-l border-slate-100 print:hidden`}>
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            <button
                              type="button"
                              disabled={c.headOfficeAmount <= 0 || hoRemitted}
                              onClick={() =>
                                handleRecordRemittanceToFinance(
                                  c.academicYear,
                                  c.semester,
                                  'head_office',
                                  c.headOfficeAmount
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                                hoRemitted
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                  : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 disabled:opacity-40'
                              }`}
                            >
                              <Send className="w-2.5 h-2.5" />
                              <span>{hoRemitted ? t('ዋና ተላከ', 'HO Sent') : t('ለዋና ላክ', 'Remit HO')}</span>
                            </button>
                            <button
                              type="button"
                              disabled={c.zonalOfficeAmount <= 0 || zoRemitted}
                              onClick={() =>
                                handleRecordRemittanceToFinance(
                                  c.academicYear,
                                  c.semester,
                                  'zonal_office',
                                  c.zonalOfficeAmount
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                                zoRemitted
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 disabled:opacity-40'
                              }`}
                            >
                              <Send className="w-2.5 h-2.5" />
                              <span>{zoRemitted ? t('ቀጠና ተላከ', 'ZO Sent') : t('ለቀጠና ላክ', 'Remit ZO')}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {combinedSemesterTotals.length > 1 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-extrabold text-slate-900 tabular-nums">
                    <tr>
                      <td className="px-3 py-2.5">{t('ጠቅላላ ድምር', 'Grand Total')}</td>
                      <td className="px-3 py-2.5 text-right">
                        {grandTotals.eligibleStudents} / {grandTotals.excludedStudents}
                      </td>
                      <td className="px-3 py-2.5 text-right">{grandTotals.eligiblePaidTotal.toLocaleString()} {t('ብር', 'ETB')}</td>
                      <td className="px-3 py-2.5 text-right text-blue-950">{grandTotals.headOfficeAmount.toLocaleString()} {t('ብር', 'ETB')}</td>
                      <td className="px-3 py-2.5 text-right text-indigo-900">{grandTotals.zonalOfficeAmount.toLocaleString()} {t('ብር', 'ETB')}</td>
                      <td className="px-3 py-2.5 text-right text-amber-800">{grandTotals.totalUpperStructureAmount.toLocaleString()} {t('ብር', 'ETB')}</td>
                      <td className="px-3 py-2.5 text-right text-emerald-800">{grandTotals.schoolRetainedAmount.toLocaleString()} {t('ብር', 'ETB')}</td>
                      <td className="px-3 py-2.5 print:hidden" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {/* VIEW B: SEPARATE BY PROGRAM (group_by: ["semester_id", "program_level"]) */}
        {(reportViewTab === 'both' || reportViewTab === 'separate') && (
          <div className="space-y-3 pt-2">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-700" />
                <span>
                  {t(
                    '2. በፕሮግራም (ድፕሎማ እና ድግሪ) የተለየ የየሴሚስተሩ ክፍፍል',
                    '2. Separate Breakdown by Program (Diploma vs Degree per Semester)'
                  )}
                </span>
              </h4>
              <p className="text-[11px] text-slate-500">
                {t(
                  'ድፕሎማ (13% + 7% = 20% | ት/ቤት 80%) እና ድግሪ (23% + 8% = 31% | ት/ቤት 69%) ተለይተው የሚታዩበት ሠንጠረዥ',
                  'Individual program breakdown showing Diploma and Degree rates, eligible students, and split amounts'
                )}
              </p>
            </div>

            <div className="overflow-x-auto max-w-full border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="px-3 py-2.5 font-bold whitespace-nowrap">{t('ዓ/ም እና ሴሚስተር', 'Semester')}</th>
                    <th className="px-3 py-2.5 font-bold whitespace-nowrap">{t('ፕሮግራም', 'Program')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ብቁ / የተገለሉ', 'Eligible / Excl.')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('የትምህርት ክፍያ (መሠረት)', 'Tuition Base')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ዋናው ጽ/ቤት (% · ብር)', 'Head Office')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ቀጠና (% · ብር)', 'Zonal Office')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ጠቅላላ ላይኛው (% · ብር)', 'Upper Total')}</th>
                    <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">{t('ለት/ቤቱ (% · ጠቅላላ ብር)', 'School Total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {separateByProgram.map((r) => (
                    <tr key={r.key} className="hover:bg-slate-50">
                      <td className={`px-3 ${rowPad} font-bold text-slate-900 whitespace-nowrap tabular-nums`}>
                        {r.academicYear} ዓ/ም · {getSemesterLabel(r.semester, lang)}
                      </td>
                      <td className={`px-3 ${rowPad} whitespace-nowrap`}>
                        <span
                          className={`font-extrabold ${
                            r.program === 'degree' ? 'text-blue-900' : 'text-amber-800'
                          }`}
                        >
                          {r.program === 'degree' ? t('ድግሪ (Degree)', 'Degree') : t('ድፕሎማ (Diploma)', 'Diploma')}
                        </span>
                      </td>
                      <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                        <span className="font-bold text-emerald-700">{r.eligibleStudents}</span>
                        <span className="text-slate-400"> / </span>
                        <span className="font-semibold text-rose-600">{r.excludedStudents}</span>
                      </td>
                      <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                        <div className="font-bold text-slate-900">
                          {r.eligiblePaidTotal.toLocaleString()} {t('ብር', 'ETB')}
                        </div>
                        {r.excludedNonTuitionTotal > 0 && (
                          <div className="text-[10px] text-emerald-700">
                            {t('ምዝገባ/ሌላ፦', 'Reg/Other:')} -{r.excludedNonTuitionTotal.toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                        <span className="text-[11px] text-slate-500 mr-1.5">{r.headOfficePct}% ·</span>
                        <strong className="text-blue-950">{r.headOfficeAmount.toLocaleString()}</strong>
                      </td>
                      <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                        <span className="text-[11px] text-slate-500 mr-1.5">{r.zonalOfficePct}% ·</span>
                        <strong className="text-indigo-900">{r.zonalOfficeAmount.toLocaleString()}</strong>
                      </td>
                      <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                        <span className="text-[11px] text-slate-500 mr-1.5">{r.totalUpperStructurePct}% ·</span>
                        <strong className="text-amber-800">{r.totalUpperStructureAmount.toLocaleString()}</strong>
                      </td>
                      <td className={`px-3 ${rowPad} text-right tabular-nums whitespace-nowrap`}>
                        <span className="text-[11px] text-slate-500 mr-1.5">{r.schoolRetainedPct}% ·</span>
                        <strong className="text-emerald-800">{r.schoolRetainedAmount.toLocaleString()}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW C: STUDENT-LEVEL AUDIT & ELIGIBILITY OVERRIDE */}
        {reportViewTab === 'audit' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={auditYearFilter}
                  onChange={(e) => setAuditYearFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value="all">{t('ሁሉም ዓ/ም', 'All Years')}</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} ዓ/ም
                    </option>
                  ))}
                </select>
                <select
                  value={auditSemesterFilter}
                  onChange={(e) => setAuditSemesterFilter(e.target.value as 'all' | BibleSchoolSemesterKey)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value="all">{t('ሁሉም ሴሚስተር', 'All Semesters')}</option>
                  {SEMESTER_OPTIONS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {lang === 'en' ? s.labelEn : s.labelAm}
                    </option>
                  ))}
                </select>
                <select
                  value={auditProgramFilter}
                  onChange={(e) => setAuditProgramFilter(e.target.value as 'all' | 'diploma' | 'degree')}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value="all">{t('ድግሪ እና ድፕሎማ', 'Both Programs')}</option>
                  <option value="diploma">{t('ድፕሎማ', 'Diploma')}</option>
                  <option value="degree">{t('ድግሪ', 'Degree')}</option>
                </select>
                <select
                  value={auditEligibilityFilter}
                  onChange={(e) =>
                    setAuditEligibilityFilter(e.target.value as 'all' | 'eligible' | 'excluded')
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                >
                  <option value="all">{t('ሁሉም ተማሪዎች', 'All Eligibility')}</option>
                  <option value="eligible">{t('የተካተቱ (ACTIVE_PAYING)', 'Eligible Only')}</option>
                  <option value="excluded">{t('የተገለሉ (Excluded)', 'Excluded Only')}</option>
                </select>
              </div>
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder={t('ተማሪ ፈልግ...', 'Search student...')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-w-full border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="px-3 py-2 font-bold">#</th>
                    <th className="px-3 py-2 font-bold">{t('ተማሪ', 'Student')}</th>
                    <th className="px-3 py-2 font-bold">{t('ፕሮግራም / ሴሚስተር', 'Program & Sem')}</th>
                    <th className="px-3 py-2 font-bold">{t('የብቁነት ሁኔታ (Eligibility)', 'Eligibility Status')}</th>
                    <th className="px-3 py-2 font-bold text-right">{t('ጠቅላላ / ምዝገባ-ሌላ', 'Gross / Excl.')}</th>
                    <th className="px-3 py-2 font-bold text-right">{t('የትምህርት መሠረት', 'Tuition Base')}</th>
                    <th className="px-3 py-2 font-bold text-right">{t('ዋና ጽ/ቤት', 'Head Office')}</th>
                    <th className="px-3 py-2 font-bold text-right">{t('ቀጠና', 'Zonal')}</th>
                    <th className="px-3 py-2 font-bold text-right">{t('ለት/ቤቱ', 'School')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredAuditRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-500 font-bold">
                        {t('ምንም ተማሪ አልተገኘም።', 'No matching student payment records.')}
                      </td>
                    </tr>
                  ) : (
                    filteredAuditRows.map((a, idx) => (
                      <tr
                        key={a.student.id}
                        className={a.eligible ? 'hover:bg-slate-50' : 'bg-rose-50/30 text-slate-500'}
                      >
                        <td className={`px-3 ${rowPad} tabular-nums`}>{idx + 1}</td>
                        <td className={`px-3 ${rowPad}`}>
                          <div className="font-bold text-slate-900">{a.student.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {a.student.studentCode || '-'} · {a.student.status}
                          </div>
                        </td>
                        <td className={`px-3 ${rowPad} whitespace-nowrap`}>
                          <div
                            className={`font-extrabold ${
                              a.student.program === 'degree' ? 'text-blue-900' : 'text-amber-800'
                            }`}
                          >
                            {a.student.program === 'degree' ? t('ድግሪ', 'Degree') : t('ድፕሎማ', 'Diploma')}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {a.student.academicYear} · {getSemesterLabel(a.student.semester, lang)}
                          </div>
                        </td>
                        <td className={`px-3 ${rowPad}`}>
                          {onUpdateStudentEligibility ? (
                            <select
                              value={a.eligibilityCategory}
                              onChange={(e) =>
                                onUpdateStudentEligibility(
                                  a.student.id,
                                  e.target.value as BibleSchoolStudentEligibilityCategory
                                )
                              }
                              className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${
                                a.eligible
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : 'bg-rose-50 border-rose-200 text-rose-800'
                              }`}
                            >
                              <option value="ACTIVE_PAYING">{getEligibilityLabelAm('ACTIVE_PAYING')}</option>
                              <option value="SCHOOL_SPONSORED">{getEligibilityLabelAm('SCHOOL_SPONSORED')}</option>
                              <option value="FREE_SCHOLARSHIP">{getEligibilityLabelAm('FREE_SCHOLARSHIP')}</option>
                              <option value="DROPOUT">{getEligibilityLabelAm('DROPOUT')}</option>
                              <option value="WITHDRAWAL">{getEligibilityLabelAm('WITHDRAWAL')}</option>
                            </select>
                          ) : (
                            <span className="text-[11px] font-bold">
                              {lang === 'en'
                                ? getEligibilityLabelEn(a.eligibilityCategory)
                                : getEligibilityLabelAm(a.eligibilityCategory)}
                            </span>
                          )}
                          {!a.eligible && a.exclusionReasonAm && (
                            <div className="text-[10px] text-rose-600 mt-0.5">
                              {lang === 'en' ? a.exclusionReasonEn : a.exclusionReasonAm}
                            </div>
                          )}
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums`}>
                          <div className="font-bold text-slate-900">{a.paidAmount.toLocaleString()}</div>
                          {a.excludedNonTuitionAmount > 0 && (
                            <div className="text-[10px] text-emerald-700">
                              -{a.excludedNonTuitionAmount.toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums font-bold text-slate-900`}>
                          {a.tuitionBasisAmount.toLocaleString()}
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums font-bold text-blue-950`}>
                          {a.eligible ? a.headOfficeAmount.toLocaleString() : '0'}
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums font-bold text-indigo-900`}>
                          {a.eligible ? a.zonalOfficeAmount.toLocaleString() : '0'}
                        </td>
                        <td className={`px-3 ${rowPad} text-right tabular-nums font-bold text-emerald-800`}>
                          {a.schoolRetainedAmount.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ===================== MODAL: ADD / EDIT PER-SEMESTER % RULE ===================== */}
      {isRuleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="text-sm font-extrabold">
                {editingRuleId !== null
                  ? t('የሴሚስተር % ውሳኔ አርትዕ', 'Edit Semester % Split Rule')
                  : t('ለሴሚስተሩ የላይኛው መዋቅር % ውሳኔ ሙላ', 'Set Per-Semester Percentage Split Rule')}
              </h4>
              <button
                type="button"
                onClick={() => setIsRuleModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRuleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ዓ/ም *', 'Academic Year *')}</label>
                  <input
                    type="text"
                    required
                    value={ruleYear}
                    onChange={(e) => setRuleYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሴሚስተር *', 'Semester *')}</label>
                  <select
                    value={ruleSemester}
                    onChange={(e) => setRuleSemester(e.target.value as BibleSchoolSemesterKey)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  >
                    {SEMESTER_OPTIONS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {lang === 'en' ? s.labelEn : s.labelAm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Diploma % Inputs */}
              <div className="border border-slate-200 rounded-xl p-3.5 bg-amber-50/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-amber-900">{t('የድፕሎማ ፕሮግራም (Diploma %)', 'Diploma Program %')}</span>
                  <span className="font-bold text-slate-600 tabular-nums">
                    {t('ድምር ላይኛው፦', 'Upper:')}{' '}
                    {(Number(ruleDipHo) || 0) + (Number(ruleDipZo) || 0)}% · {t('ት/ቤት፦', 'School:')}{' '}
                    {Math.max(0, 100 - ((Number(ruleDipHo) || 0) + (Number(ruleDipZo) || 0)))}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ዋናው ጽ/ቤት (%)', 'Head Office (%)')}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={ruleDipHo}
                      onChange={(e) => setRuleDipHo(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ቀጠና ማስተባበሪያ (%)', 'Zonal Office (%)')}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={ruleDipZo}
                      onChange={(e) => setRuleDipZo(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Degree % Inputs */}
              <div className="border border-slate-200 rounded-xl p-3.5 bg-blue-50/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-blue-950">{t('የድግሪ ፕሮግራም (Degree %)', 'Degree Program %')}</span>
                  <span className="font-bold text-slate-600 tabular-nums">
                    {t('ድምር ላይኛው፦', 'Upper:')}{' '}
                    {(Number(ruleDegHo) || 0) + (Number(ruleDegZo) || 0)}% · {t('ት/ቤት፦', 'School:')}{' '}
                    {Math.max(0, 100 - ((Number(ruleDegHo) || 0) + (Number(ruleDegZo) || 0)))}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ዋናው ጽ/ቤት (%)', 'Head Office (%)')}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={ruleDegHo}
                      onChange={(e) => setRuleDegHo(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ቀጠና ማስተባበሪያ (%)', 'Zonal Office (%)')}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={ruleDegZo}
                      onChange={(e) => setRuleDegZo(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የውሳኔ ቁጥር', 'Decision Ref')}</label>
                  <input
                    type="text"
                    value={ruleRef}
                    onChange={(e) => setRuleRef(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ያጸደቀው አካል', 'Approved By')}</label>
                  <input
                    type="text"
                    value={ruleApprovedBy}
                    onChange={(e) => setRuleApprovedBy(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ማስታወሻ', 'Notes')}</label>
                <input
                  type="text"
                  value={ruleNotes}
                  onChange={(e) => setRuleNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRuleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer"
                >
                  {t('የሴሚስተሩን % ውሳኔ አስቀምጥ', 'Save Semester Rule')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: BENEFICIARIES & DEFAULTS ===================== */}
      {isDefaultsModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="text-sm font-extrabold">
                {t('የተቀባይ ጽ/ቤቶች ስምና ነባሪ % ሕግጋት', 'Beneficiaries & Default Program Percentages')}
              </h4>
              <button
                type="button"
                onClick={() => setIsDefaultsModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDefaultsSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የዋናው ጽ/ቤት ስም (HEAD_OFFICE)', 'Head Office Name')}</label>
                <input
                  type="text"
                  required
                  value={defHeadName}
                  onChange={(e) => setDefHeadName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የቀጠናው ጽ/ቤት ስም (ZONAL_OFFICE)', 'Zonal Office Name')}</label>
                <input
                  type="text"
                  required
                  value={defZonalName}
                  onChange={(e) => setDefZonalName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ነባሪ ድፕሎማ - ዋና %', 'Default Diploma Head %')}</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={defDipHo}
                    onChange={(e) => setDefDipHo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ነባሪ ድፕሎማ - ቀጠና %', 'Default Diploma Zonal %')}</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={defDipZo}
                    onChange={(e) => setDefDipZo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ነባሪ ድግሪ - ዋና %', 'Default Degree Head %')}</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={defDegHo}
                    onChange={(e) => setDefDegHo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ነባሪ ድግሪ - ቀጠና %', 'Default Degree Zonal %')}</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={defDegZo}
                    onChange={(e) => setDefDegZo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono font-bold"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDefaultsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer"
                >
                  {t('አስቀምጥ', 'Save Defaults')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: JSON RECEIVER FOR UPPER SPLIT CONFIG ===================== */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-indigo-950 text-white px-5 py-3.5 flex items-center justify-between">
              <h4 className="text-sm font-extrabold flex items-center gap-2">
                <FileJson className="w-4 h-4 text-amber-300" />
                <span>{t('የላይኛው መዋቅር % ክፍፍል JSON መቀበያ', 'Upper-Structure Split JSON Receiver')}</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsJsonModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-indigo-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  {t(
                    'የሴሚስተሮችን % ውሳኔ (Diploma / Degree) እና የተቀባዮችን JSON ይጫኑ ወይም ይለጥፉ',
                    'Upload or paste Upper-Structure Percentage Policy JSON'
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    ref={jsonFileInputRef}
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) {
                        const txt = await f.text();
                        setJsonInputText(txt);
                        setJsonError('');
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => jsonFileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                  >
                    {t('.json ፋይል ምረጥ', 'Choose .json File')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJsonInputText(getUpperSplitSampleJsonText(currentYear));
                      setJsonError('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-900 font-bold cursor-pointer"
                  >
                    {t('ናሙና JSON አስገባ', 'Load Sample')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const txt = jsonInputText.trim() || getUpperSplitSampleJsonText(currentYear);
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        void navigator.clipboard.writeText(txt);
                        notify(t('✓ JSON ተቀድቷል።', '✓ Copied JSON.'));
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{t('ቅዳ', 'Copy')}</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={jsonInputText}
                onChange={(e) => {
                  setJsonInputText(e.target.value);
                  setJsonError('');
                }}
                placeholder={getUpperSplitSampleJsonText(currentYear)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-mono text-[11px]"
              />

              {(jsonError || parsedJsonCheck?.error) && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{jsonError || t('የJSON ቅርጸቱ ትክክል አይደለም።', 'Invalid JSON format.')}</span>
                </div>
              )}

              {parsedJsonCheck?.config && !parsedJsonCheck.error && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-3 font-bold">
                  {t(
                    `✓ ዝግጁ ነው፦ ${parsedJsonCheck.config.semesterRules.length} የሴሚስተር ውሳኔ(ዎች)፣ ድፕሎማ (${parsedJsonCheck.config.defaultProgramRules.diploma.headOfficePct}%+${parsedJsonCheck.config.defaultProgramRules.diploma.zonalOfficePct}%)፣ ድግሪ (${parsedJsonCheck.config.defaultProgramRules.degree.headOfficePct}%+${parsedJsonCheck.config.defaultProgramRules.degree.zonalOfficePct}%)`,
                    `✓ Ready: ${parsedJsonCheck.config.semesterRules.length} semester rule(s) parsed.`
                  )}
                </div>
              )}
            </div>
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsJsonModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold cursor-pointer"
              >
                {t('ተው', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={!parsedJsonCheck?.config || Boolean(parsedJsonCheck?.error)}
                onClick={handleImportJsonConfirm}
                className="px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 disabled:opacity-40 text-white font-extrabold cursor-pointer"
              >
                {t('JSON ተቀበልና አስቀምጥ', 'Accept & Save JSON')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
