import {
  BibleSchoolProgram,
  BibleSchoolProgramPercentageRule,
  BibleSchoolSemesterKey,
  BibleSchoolSemesterUpperSplitRule,
  BibleSchoolStudentEligibilityCategory,
  BibleSchoolStudentRecord,
  BibleSchoolUpperDistributionConfig
} from '../types';
import { normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { downloadJsonFile } from './bibleSchoolJsonAndBulkImport';
import { generateUniqueId } from './idGenerator';

export const DEFAULT_UPPER_BENEFICIARIES = {
  headOfficeId: 'HEAD_OFFICE',
  headOfficeNameAm: 'ዋና ቃለ ሕይወት ቤተክርስቲያን አማርኛ መጽሐፍ ቅዱስ ማስተባበሪያ ጽ/ቤት',
  zonalOfficeId: 'ZONAL_OFFICE',
  zonalOfficeNameAm: 'ደቡብ ምዕራብ ቀጠና መጽሐፍ ቅዱስ ትምህርት ቤቶች ማስተባበሪያ'
};

export const DEFAULT_PROGRAM_UPPER_RULES: {
  diploma: BibleSchoolProgramPercentageRule;
  degree: BibleSchoolProgramPercentageRule;
} = {
  diploma: { headOfficePct: 13, zonalOfficePct: 7 },
  degree: { headOfficePct: 23, zonalOfficePct: 8 }
};

export const createDefaultUpperDistributionConfig = (
  currentYear: string
): BibleSchoolUpperDistributionConfig => ({
  calculationMode: 'dynamic_on_student_payment',
  preserveHistoricalSemesters: true,
  beneficiaries: { ...DEFAULT_UPPER_BENEFICIARIES },
  defaultProgramRules: {
    diploma: { ...DEFAULT_PROGRAM_UPPER_RULES.diploma },
    degree: { ...DEFAULT_PROGRAM_UPPER_RULES.degree }
  },
  semesterRules: [
    {
      id: generateUniqueId(),
      academicYear: currentYear,
      semester: 'sem1',
      semesterNameAm: '1ኛ ሰሚስተር',
      allowPercentageDecision: true,
      diploma: { ...DEFAULT_PROGRAM_UPPER_RULES.diploma },
      degree: { ...DEFAULT_PROGRAM_UPPER_RULES.degree },
      updatedAt: new Date().toISOString()
    }
  ],
  remittances: []
});

export const ensureUpperDistributionConfig = (
  config: BibleSchoolUpperDistributionConfig | undefined,
  currentYear: string
): BibleSchoolUpperDistributionConfig => {
  if (!config) return createDefaultUpperDistributionConfig(currentYear);
  return {
    calculationMode: 'dynamic_on_student_payment',
    preserveHistoricalSemesters: config.preserveHistoricalSemesters !== false,
    beneficiaries: {
      headOfficeId: config.beneficiaries?.headOfficeId || DEFAULT_UPPER_BENEFICIARIES.headOfficeId,
      headOfficeNameAm:
        config.beneficiaries?.headOfficeNameAm || DEFAULT_UPPER_BENEFICIARIES.headOfficeNameAm,
      zonalOfficeId: config.beneficiaries?.zonalOfficeId || DEFAULT_UPPER_BENEFICIARIES.zonalOfficeId,
      zonalOfficeNameAm:
        config.beneficiaries?.zonalOfficeNameAm || DEFAULT_UPPER_BENEFICIARIES.zonalOfficeNameAm
    },
    defaultProgramRules: {
      diploma: {
        headOfficePct: Number(config.defaultProgramRules?.diploma?.headOfficePct ?? 13),
        zonalOfficePct: Number(config.defaultProgramRules?.diploma?.zonalOfficePct ?? 7)
      },
      degree: {
        headOfficePct: Number(config.defaultProgramRules?.degree?.headOfficePct ?? 23),
        zonalOfficePct: Number(config.defaultProgramRules?.degree?.zonalOfficePct ?? 8)
      }
    },
    semesterRules: Array.isArray(config.semesterRules) ? config.semesterRules : [],
    remittances: Array.isArray(config.remittances) ? config.remittances : []
  };
};

// Exact TS interfaces matching user specification
export interface UpperSplitPaymentRecord {
  studentId: string;
  semesterId: string;
  programLevel: 'Diploma' | 'Degree';
  studentStatus: BibleSchoolStudentEligibilityCategory;
  paidAmount: number;
}

export interface UpperSplitSemesterRates {
  Diploma: { headOfficePct: number; zonalOfficePct: number };
  Degree: { headOfficePct: number; zonalOfficePct: number };
}

export interface CalculatedPaymentSplitResult {
  eligible: boolean;
  headOfficeAmount: number;
  zonalOfficeAmount: number;
  totalUpperStructureAmount: number;
  schoolRetainedAmount: number;
}

const roundMoney = (val: number): number => Math.round((Number(val) || 0) * 100) / 100;

export function calculatePaymentSplit(
  payment: UpperSplitPaymentRecord,
  semesterRates: UpperSplitSemesterRates
): CalculatedPaymentSplitResult {
  // 1. ስፖንሰር፣ ነጻ ስኮላርሺፕ፣ ያቋረጡ እና ውዝድሮ ተማሪዎችን ሙሉ በሙሉ ማግለል
  if (payment.studentStatus !== 'ACTIVE_PAYING' || payment.paidAmount <= 0) {
    return {
      eligible: false,
      headOfficeAmount: 0,
      zonalOfficeAmount: 0,
      totalUpperStructureAmount: 0,
      schoolRetainedAmount: 0
    };
  }

  // 2. ለሴሚስተሩ እና ለፕሮግራሙ የተወሰነውን ፐርሰንት መውሰድ
  const rates = semesterRates[payment.programLevel];
  const headOfficeAmount = roundMoney((payment.paidAmount * rates.headOfficePct) / 100);
  const zonalOfficeAmount = roundMoney((payment.paidAmount * rates.zonalOfficePct) / 100);
  const totalUpperStructureAmount = roundMoney(headOfficeAmount + zonalOfficeAmount);
  const schoolRetainedAmount = roundMoney(payment.paidAmount - totalUpperStructureAmount);

  return {
    eligible: true,
    headOfficeAmount,
    zonalOfficeAmount,
    totalUpperStructureAmount,
    schoolRetainedAmount
  };
}

export const classifyStudentEligibility = (
  student: BibleSchoolStudentRecord
): BibleSchoolStudentEligibilityCategory => {
  if (student.eligibilityCategory) {
    return student.eligibilityCategory;
  }

  const stNorm = normalizeAmharicSearchText(student.status || '').toLowerCase();
  const schNorm = normalizeAmharicSearchText(student.scholarshipStatus || '').toLowerCase();

  if (
    stNorm.includes('የተቋረጠ') ||
    stNorm.includes('ያቋረጠ') ||
    stNorm.includes('dropout') ||
    stNorm.includes('drop')
  ) {
    return 'DROPOUT';
  }

  if (
    stNorm.includes('ውዝድሮ') ||
    stNorm.includes('withdraw') ||
    stNorm.includes('የለቀቀ') ||
    stNorm.includes('በእረፍት') ||
    stNorm.includes('leave')
  ) {
    return 'WITHDRAWAL';
  }

  if (
    schNorm.includes('ስፖንሰር') ||
    schNorm.includes('sponsor') ||
    schNorm.includes('school_sponsored')
  ) {
    return 'SCHOOL_SPONSORED';
  }

  if (
    schNorm.includes('ሙሉ ነጻ') ||
    schNorm.includes('ስኮላርሺፕ') ||
    schNorm.includes('scholarship') ||
    schNorm.includes('free')
  ) {
    return 'FREE_SCHOLARSHIP';
  }

  return 'ACTIVE_PAYING';
};

export const getEligibilityLabelAm = (cat: BibleSchoolStudentEligibilityCategory): string => {
  switch (cat) {
    case 'ACTIVE_PAYING':
      return 'ንቁ ከፋይ (ይሰላል)';
    case 'SCHOOL_SPONSORED':
      return 'በት/ቤት ስፖንሰር (ተገልሏል)';
    case 'FREE_SCHOLARSHIP':
      return 'ሙሉ ነጻ / ስኮላርሺፕ (ተገልሏል)';
    case 'DROPOUT':
      return 'ያቋረጠ / Dropout (ተገልሏል)';
    case 'WITHDRAWAL':
      return 'ውዝድሮ / Withdrawal (ተገልሏል)';
  }
};

export const getEligibilityLabelEn = (cat: BibleSchoolStudentEligibilityCategory): string => {
  switch (cat) {
    case 'ACTIVE_PAYING':
      return 'Active Paying (Included)';
    case 'SCHOOL_SPONSORED':
      return 'School Sponsored (Excluded)';
    case 'FREE_SCHOLARSHIP':
      return 'Free Scholarship (Excluded)';
    case 'DROPOUT':
      return 'Dropout (Excluded)';
    case 'WITHDRAWAL':
      return 'Withdrawal (Excluded)';
  }
};

export const resolveSemesterUpperRates = (
  config: BibleSchoolUpperDistributionConfig,
  academicYear: string,
  semester: BibleSchoolSemesterKey
): {
  rule?: BibleSchoolSemesterUpperSplitRule;
  hasCustomRule: boolean;
  rates: UpperSplitSemesterRates;
} => {
  const exact = config.semesterRules.find(
    (r) => String(r.academicYear) === String(academicYear) && r.semester === semester
  );
  const diplomaRule = exact?.diploma || config.defaultProgramRules.diploma;
  const degreeRule = exact?.degree || config.defaultProgramRules.degree;

  return {
    rule: exact,
    hasCustomRule: Boolean(exact),
    rates: {
      Diploma: {
        headOfficePct: Number(diplomaRule.headOfficePct) || 0,
        zonalOfficePct: Number(diplomaRule.zonalOfficePct) || 0
      },
      Degree: {
        headOfficePct: Number(degreeRule.headOfficePct) || 0,
        zonalOfficePct: Number(degreeRule.zonalOfficePct) || 0
      }
    }
  };
};

export interface UpperProgramSplitReportRow {
  key: string;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  program: BibleSchoolProgram;
  hasCustomSemesterRule: boolean;
  headOfficePct: number;
  zonalOfficePct: number;
  totalUpperStructurePct: number;
  schoolRetainedPct: number;
  totalStudents: number;
  eligibleStudents: number;
  excludedStudents: number;
  excludedZeroPaid: number;
  excludedByStatus: Record<Exclude<BibleSchoolStudentEligibilityCategory, 'ACTIVE_PAYING'>, number>;
  eligiblePaidTotal: number;
  headOfficeAmount: number;
  zonalOfficeAmount: number;
  totalUpperStructureAmount: number;
  schoolRetainedAmount: number;
}

export interface UpperCombinedSemesterReportRow {
  key: string;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  hasCustomSemesterRule: boolean;
  totalStudents: number;
  eligibleStudents: number;
  excludedStudents: number;
  eligiblePaidTotal: number;
  headOfficeAmount: number;
  zonalOfficeAmount: number;
  totalUpperStructureAmount: number;
  schoolRetainedAmount: number;
  diploma: UpperProgramSplitReportRow;
  degree: UpperProgramSplitReportRow;
}

export interface UpperStudentAuditRow {
  student: BibleSchoolStudentRecord;
  eligibilityCategory: BibleSchoolStudentEligibilityCategory;
  eligible: boolean;
  exclusionReasonAm?: string;
  exclusionReasonEn?: string;
  appliedHeadOfficePct: number;
  appliedZonalOfficePct: number;
  appliedTotalUpperPct: number;
  appliedSchoolRetainedPct: number;
  paidAmount: number;
  headOfficeAmount: number;
  zonalOfficeAmount: number;
  totalUpperStructureAmount: number;
  schoolRetainedAmount: number;
}

const SEMESTER_ORDER: Record<BibleSchoolSemesterKey, number> = {
  sem1: 1,
  sem2: 2,
  summer: 3
};

export const buildUpperStructureReports = (
  students: BibleSchoolStudentRecord[],
  rawConfig: BibleSchoolUpperDistributionConfig | undefined,
  currentYear: string
) => {
  const config = ensureUpperDistributionConfig(rawConfig, currentYear);

  // Collect all unique (academicYear, semester) pairs from students & configured semester rules
  const periodMap = new Map<string, { academicYear: string; semester: BibleSchoolSemesterKey }>();
  students.forEach((st) => {
    const yr = String(st.academicYear || currentYear);
    const sem = st.semester || 'sem1';
    periodMap.set(`${yr}|${sem}`, { academicYear: yr, semester: sem });
  });
  config.semesterRules.forEach((r) => {
    const yr = String(r.academicYear || currentYear);
    const sem = r.semester || 'sem1';
    periodMap.set(`${yr}|${sem}`, { academicYear: yr, semester: sem });
  });
  if (periodMap.size === 0) {
    periodMap.set(`${currentYear}|sem1`, { academicYear: currentYear, semester: 'sem1' });
  }

  const periods = Array.from(periodMap.values()).sort((a, b) => {
    if (a.academicYear !== b.academicYear) {
      return b.academicYear.localeCompare(a.academicYear);
    }
    return (SEMESTER_ORDER[a.semester] || 9) - (SEMESTER_ORDER[b.semester] || 9);
  });

  const separateByProgram: UpperProgramSplitReportRow[] = [];
  const combinedSemesterTotals: UpperCombinedSemesterReportRow[] = [];
  const studentAuditRows: UpperStudentAuditRow[] = [];

  const grandTotals = {
    totalStudents: 0,
    eligibleStudents: 0,
    excludedStudents: 0,
    eligiblePaidTotal: 0,
    headOfficeAmount: 0,
    zonalOfficeAmount: 0,
    totalUpperStructureAmount: 0,
    schoolRetainedAmount: 0
  };

  for (const period of periods) {
    const { hasCustomRule, rates } = resolveSemesterUpperRates(
      config,
      period.academicYear,
      period.semester
    );

    const buildProgramRow = (prog: BibleSchoolProgram): UpperProgramSplitReportRow => {
      const rateKey = prog === 'diploma' ? 'Diploma' : 'Degree';
      const pctRule = rates[rateKey];
      const totalUpperPct = roundMoney(pctRule.headOfficePct + pctRule.zonalOfficePct);
      const schoolRetainedPct = roundMoney(100 - totalUpperPct);

      const groupStudents = students.filter(
        (st) =>
          String(st.academicYear || currentYear) === String(period.academicYear) &&
          (st.semester || 'sem1') === period.semester &&
          st.program === prog
      );

      let eligibleStudents = 0;
      let excludedStudents = 0;
      let excludedZeroPaid = 0;
      const excludedByStatus: Record<
        Exclude<BibleSchoolStudentEligibilityCategory, 'ACTIVE_PAYING'>,
        number
      > = {
        SCHOOL_SPONSORED: 0,
        FREE_SCHOLARSHIP: 0,
        DROPOUT: 0,
        WITHDRAWAL: 0
      };

      let eligiblePaidTotal = 0;
      let headOfficeAmount = 0;
      let zonalOfficeAmount = 0;
      let totalUpperStructureAmount = 0;
      let schoolRetainedAmount = 0;

      groupStudents.forEach((st) => {
        const eligibilityCategory = classifyStudentEligibility(st);
        const paidAmount = Math.max(0, Number(st.paidAmount) || 0);
        const split = calculatePaymentSplit(
          {
            studentId: String(st.id),
            semesterId: `${period.academicYear}-${period.semester}`,
            programLevel: rateKey,
            studentStatus: eligibilityCategory,
            paidAmount
          },
          rates
        );

        let exclusionReasonAm: string | undefined;
        let exclusionReasonEn: string | undefined;

        if (split.eligible) {
          eligibleStudents += 1;
          eligiblePaidTotal = roundMoney(eligiblePaidTotal + paidAmount);
          headOfficeAmount = roundMoney(headOfficeAmount + split.headOfficeAmount);
          zonalOfficeAmount = roundMoney(zonalOfficeAmount + split.zonalOfficeAmount);
          totalUpperStructureAmount = roundMoney(
            totalUpperStructureAmount + split.totalUpperStructureAmount
          );
          schoolRetainedAmount = roundMoney(schoolRetainedAmount + split.schoolRetainedAmount);
        } else {
          excludedStudents += 1;
          if (eligibilityCategory !== 'ACTIVE_PAYING') {
            excludedByStatus[eligibilityCategory] += 1;
            exclusionReasonAm = getEligibilityLabelAm(eligibilityCategory);
            exclusionReasonEn = getEligibilityLabelEn(eligibilityCategory);
          } else {
            excludedZeroPaid += 1;
            exclusionReasonAm = 'ክፍያ አልተፈጸመም (0 ብር)';
            exclusionReasonEn = 'No payment recorded (0 ETB)';
          }
        }

        studentAuditRows.push({
          student: st,
          eligibilityCategory,
          eligible: split.eligible,
          exclusionReasonAm,
          exclusionReasonEn,
          appliedHeadOfficePct: pctRule.headOfficePct,
          appliedZonalOfficePct: pctRule.zonalOfficePct,
          appliedTotalUpperPct: totalUpperPct,
          appliedSchoolRetainedPct: schoolRetainedPct,
          paidAmount,
          headOfficeAmount: split.headOfficeAmount,
          zonalOfficeAmount: split.zonalOfficeAmount,
          totalUpperStructureAmount: split.totalUpperStructureAmount,
          schoolRetainedAmount: split.schoolRetainedAmount
        });
      });

      return {
        key: `${period.academicYear}|${period.semester}|${prog}`,
        academicYear: period.academicYear,
        semester: period.semester,
        program: prog,
        hasCustomSemesterRule: hasCustomRule,
        headOfficePct: pctRule.headOfficePct,
        zonalOfficePct: pctRule.zonalOfficePct,
        totalUpperStructurePct: totalUpperPct,
        schoolRetainedPct,
        totalStudents: groupStudents.length,
        eligibleStudents,
        excludedStudents,
        excludedZeroPaid,
        excludedByStatus,
        eligiblePaidTotal,
        headOfficeAmount,
        zonalOfficeAmount,
        totalUpperStructureAmount,
        schoolRetainedAmount
      };
    };

    const diplomaRow = buildProgramRow('diploma');
    const degreeRow = buildProgramRow('degree');

    separateByProgram.push(diplomaRow, degreeRow);

    const combinedRow: UpperCombinedSemesterReportRow = {
      key: `${period.academicYear}|${period.semester}`,
      academicYear: period.academicYear,
      semester: period.semester,
      hasCustomSemesterRule: hasCustomRule,
      totalStudents: diplomaRow.totalStudents + degreeRow.totalStudents,
      eligibleStudents: diplomaRow.eligibleStudents + degreeRow.eligibleStudents,
      excludedStudents: diplomaRow.excludedStudents + degreeRow.excludedStudents,
      eligiblePaidTotal: roundMoney(diplomaRow.eligiblePaidTotal + degreeRow.eligiblePaidTotal),
      headOfficeAmount: roundMoney(diplomaRow.headOfficeAmount + degreeRow.headOfficeAmount),
      zonalOfficeAmount: roundMoney(diplomaRow.zonalOfficeAmount + degreeRow.zonalOfficeAmount),
      totalUpperStructureAmount: roundMoney(
        diplomaRow.totalUpperStructureAmount + degreeRow.totalUpperStructureAmount
      ),
      schoolRetainedAmount: roundMoney(
        diplomaRow.schoolRetainedAmount + degreeRow.schoolRetainedAmount
      ),
      diploma: diplomaRow,
      degree: degreeRow
    };

    combinedSemesterTotals.push(combinedRow);

    grandTotals.totalStudents += combinedRow.totalStudents;
    grandTotals.eligibleStudents += combinedRow.eligibleStudents;
    grandTotals.excludedStudents += combinedRow.excludedStudents;
    grandTotals.eligiblePaidTotal = roundMoney(
      grandTotals.eligiblePaidTotal + combinedRow.eligiblePaidTotal
    );
    grandTotals.headOfficeAmount = roundMoney(
      grandTotals.headOfficeAmount + combinedRow.headOfficeAmount
    );
    grandTotals.zonalOfficeAmount = roundMoney(
      grandTotals.zonalOfficeAmount + combinedRow.zonalOfficeAmount
    );
    grandTotals.totalUpperStructureAmount = roundMoney(
      grandTotals.totalUpperStructureAmount + combinedRow.totalUpperStructureAmount
    );
    grandTotals.schoolRetainedAmount = roundMoney(
      grandTotals.schoolRetainedAmount + combinedRow.schoolRetainedAmount
    );
  }

  return {
    config,
    separateByProgram,
    combinedSemesterTotals,
    studentAuditRows,
    grandTotals
  };
};

// ==================== JSON SPEC IMPORT & EXPORT ====================

const mapSemesterIdToKey = (raw: string): BibleSchoolSemesterKey => {
  const s = normalizeAmharicSearchText(raw).toLowerCase();
  if (s.includes('2') || s.includes('sem2') || s.includes('sem-2') || s.includes('ሁለተኛ')) {
    return 'sem2';
  }
  if (s.includes('sum') || s.includes('ክረምት') || s.includes('ልዩ')) {
    return 'summer';
  }
  return 'sem1';
};

export const parseUpperSplitConfigFromJson = (
  rawJsonText: string,
  existingConfig: BibleSchoolUpperDistributionConfig | undefined,
  currentYear: string
): { config?: BibleSchoolUpperDistributionConfig; error?: string } => {
  const cleaned = String(rawJsonText || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) return { error: 'empty' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { error: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: 'unsupported_shape' };
  }

  const obj = parsed as Record<string, unknown>;
  const base = ensureUpperDistributionConfig(existingConfig, currentYear);

  // Beneficiaries
  const ben = (obj.beneficiaries && typeof obj.beneficiaries === 'object'
    ? obj.beneficiaries
    : {}) as Record<string, unknown>;
  const ho = (ben.head_office && typeof ben.head_office === 'object'
    ? ben.head_office
    : {}) as Record<string, unknown>;
  const zo = (ben.zonal_office && typeof ben.zonal_office === 'object'
    ? ben.zonal_office
    : {}) as Record<string, unknown>;

  const beneficiaries = {
    headOfficeId: String(ho.id || base.beneficiaries.headOfficeId),
    headOfficeNameAm: String(
      ho.name_am || ben.headOfficeNameAm || base.beneficiaries.headOfficeNameAm
    ),
    zonalOfficeId: String(zo.id || base.beneficiaries.zonalOfficeId),
    zonalOfficeNameAm: String(
      zo.name_am || ben.zonalOfficeNameAm || base.beneficiaries.zonalOfficeNameAm
    )
  };

  // Default program rules
  const defRules = (obj.default_program_rules && typeof obj.default_program_rules === 'object'
    ? obj.default_program_rules
    : obj.defaultProgramRules && typeof obj.defaultProgramRules === 'object'
      ? obj.defaultProgramRules
      : {}) as Record<string, unknown>;

  const parseRuleObj = (
    rawRule: unknown,
    fallback: BibleSchoolProgramPercentageRule
  ): BibleSchoolProgramPercentageRule => {
    if (!rawRule || typeof rawRule !== 'object') return { ...fallback };
    const r = rawRule as Record<string, unknown>;
    const hoPct = Number(r.head_office_pct ?? r.headOfficePct ?? fallback.headOfficePct);
    const zoPct = Number(r.zonal_office_pct ?? r.zonalOfficePct ?? fallback.zonalOfficePct);
    return {
      headOfficePct: Number.isFinite(hoPct) ? Math.max(0, Math.min(100, hoPct)) : fallback.headOfficePct,
      zonalOfficePct: Number.isFinite(zoPct) ? Math.max(0, Math.min(100, zoPct)) : fallback.zonalOfficePct
    };
  };

  const defaultProgramRules = {
    diploma: parseRuleObj(defRules.Diploma ?? defRules.diploma, base.defaultProgramRules.diploma),
    degree: parseRuleObj(defRules.Degree ?? defRules.degree, base.defaultProgramRules.degree)
  };

  // Semesters array (preserving historical semesters)
  const preserveHistorical = obj.preserve_historical_semesters !== false;
  const mergedRules = preserveHistorical ? [...base.semesterRules] : [];

  const rawSemesters = Array.isArray(obj.semesters)
    ? obj.semesters
    : Array.isArray(obj.semesterRules)
      ? obj.semesterRules
      : [];

  rawSemesters.forEach((rawSem) => {
    if (!rawSem || typeof rawSem !== 'object') return;
    const s = rawSem as Record<string, unknown>;
    const semKey = mapSemesterIdToKey(
      String(s.semester || s.semester_id || s.semester_name_am || 'sem1')
    );
    const yr = String(s.academicYear || s.academic_year || s.year || currentYear);
    const pRules = (s.program_rules && typeof s.program_rules === 'object'
      ? s.program_rules
      : s) as Record<string, unknown>;

    const diploma = parseRuleObj(
      pRules.Diploma ?? pRules.diploma,
      defaultProgramRules.diploma
    );
    const degree = parseRuleObj(
      pRules.Degree ?? pRules.degree,
      defaultProgramRules.degree
    );

    const existingIdx = mergedRules.findIndex(
      (r) => String(r.academicYear) === yr && r.semester === semKey
    );

    const nextRule: BibleSchoolSemesterUpperSplitRule = {
      id: existingIdx >= 0 ? mergedRules[existingIdx].id : generateUniqueId(),
      academicYear: yr,
      semester: semKey,
      semesterNameAm: String(s.semester_name_am || s.semesterNameAm || ''),
      allowPercentageDecision: s.allow_percentage_decision !== false,
      diploma,
      degree,
      decisionRef: s.decisionRef ? String(s.decisionRef) : undefined,
      approvedBy: s.approvedBy ? String(s.approvedBy) : undefined,
      notes: s.notes ? String(s.notes) : undefined,
      updatedAt: new Date().toISOString()
    };

    if (existingIdx >= 0) {
      mergedRules[existingIdx] = nextRule;
    } else {
      mergedRules.push(nextRule);
    }
  });

  return {
    config: {
      calculationMode: 'dynamic_on_student_payment',
      preserveHistoricalSemesters: preserveHistorical,
      beneficiaries,
      defaultProgramRules,
      semesterRules: mergedRules,
      remittances: base.remittances || []
    }
  };
};

export const exportUpperStructureSplitJson = (
  config: BibleSchoolUpperDistributionConfig,
  separateByProgram: UpperProgramSplitReportRow[],
  combinedSemesterTotals: UpperCombinedSemesterReportRow[],
  currentYear: string
) => {
  const payload = {
    calculation_mode: 'dynamic_on_student_payment',
    hardcoded_amounts: false,
    percentage_scope: 'per_semester',
    preserve_historical_semesters: config.preserveHistoricalSemesters,
    beneficiaries: {
      head_office: {
        id: config.beneficiaries.headOfficeId,
        name_am: config.beneficiaries.headOfficeNameAm
      },
      zonal_office: {
        id: config.beneficiaries.zonalOfficeId,
        name_am: config.beneficiaries.zonalOfficeNameAm
      }
    },
    student_eligibility_rules: {
      include_statuses: ['ACTIVE_PAYING'],
      exclude_statuses: ['SCHOOL_SPONSORED', 'FREE_SCHOLARSHIP', 'DROPOUT', 'WITHDRAWAL'],
      excluded_student_calculation_behavior: 'IGNORE_COMPLETELY'
    },
    default_program_rules: {
      Diploma: {
        head_office_pct: config.defaultProgramRules.diploma.headOfficePct,
        zonal_office_pct: config.defaultProgramRules.diploma.zonalOfficePct,
        total_upper_structure_pct: roundMoney(
          config.defaultProgramRules.diploma.headOfficePct +
            config.defaultProgramRules.diploma.zonalOfficePct
        ),
        school_retained_pct: roundMoney(
          100 -
            (config.defaultProgramRules.diploma.headOfficePct +
              config.defaultProgramRules.diploma.zonalOfficePct)
        )
      },
      Degree: {
        head_office_pct: config.defaultProgramRules.degree.headOfficePct,
        zonal_office_pct: config.defaultProgramRules.degree.zonalOfficePct,
        total_upper_structure_pct: roundMoney(
          config.defaultProgramRules.degree.headOfficePct +
            config.defaultProgramRules.degree.zonalOfficePct
        ),
        school_retained_pct: roundMoney(
          100 -
            (config.defaultProgramRules.degree.headOfficePct +
              config.defaultProgramRules.degree.zonalOfficePct)
        )
      }
    },
    semesters: config.semesterRules.map((sr) => ({
      academic_year: sr.academicYear,
      semester_id: sr.semester === 'sem1' ? 'SEM-1' : sr.semester === 'sem2' ? 'SEM-2' : 'SUMMER',
      semester_name_am:
        sr.semesterNameAm ||
        (sr.semester === 'sem1'
          ? '1ኛ ሴሚስተር'
          : sr.semester === 'sem2'
            ? '2ኛ ሴሚስተር'
            : 'ክረምት / ልዩ'),
      allow_percentage_decision: sr.allowPercentageDecision,
      program_rules: {
        Diploma: {
          head_office_pct: sr.diploma.headOfficePct,
          zonal_office_pct: sr.diploma.zonalOfficePct,
          total_upper_structure_pct: roundMoney(
            sr.diploma.headOfficePct + sr.diploma.zonalOfficePct
          )
        },
        Degree: {
          head_office_pct: sr.degree.headOfficePct,
          zonal_office_pct: sr.degree.zonalOfficePct,
          total_upper_structure_pct: roundMoney(
            sr.degree.headOfficePct + sr.degree.zonalOfficePct
          )
        }
      }
    })),
    reporting_views: {
      separate_by_program: separateByProgram,
      combined_semester_total: combinedSemesterTotals.map((c) => ({
        academicYear: c.academicYear,
        semester: c.semester,
        totalStudents: c.totalStudents,
        eligibleStudents: c.eligibleStudents,
        excludedStudents: c.excludedStudents,
        eligiblePaidTotal: c.eligiblePaidTotal,
        headOfficeAmount: c.headOfficeAmount,
        zonalOfficeAmount: c.zonalOfficeAmount,
        totalUpperStructureAmount: c.totalUpperStructureAmount,
        schoolRetainedAmount: c.schoolRetainedAmount
      }))
    }
  };

  downloadJsonFile(payload, `የመጽሐፍ_ቅዱስ_ትቤት_የላይኛው_መዋቅር_ክፍፍል_${currentYear}.json`);
};

export const getUpperSplitSampleJsonText = (currentYear: string): string =>
  JSON.stringify(
    {
      calculation_mode: 'dynamic_on_student_payment',
      hardcoded_amounts: false,
      percentage_scope: 'per_semester',
      preserve_historical_semesters: true,
      beneficiaries: {
        head_office: {
          id: 'HEAD_OFFICE',
          name_am: DEFAULT_UPPER_BENEFICIARIES.headOfficeNameAm
        },
        zonal_office: {
          id: 'ZONAL_OFFICE',
          name_am: DEFAULT_UPPER_BENEFICIARIES.zonalOfficeNameAm
        }
      },
      default_program_rules: {
        Diploma: { head_office_pct: 13, zonal_office_pct: 7 },
        Degree: { head_office_pct: 23, zonal_office_pct: 8 }
      },
      semesters: [
        {
          academic_year: currentYear,
          semester_id: 'SEM-1',
          semester_name_am: '1ኛ ሴሚስተር',
          allow_percentage_decision: true,
          program_rules: {
            Diploma: { head_office_pct: 13, zonal_office_pct: 7 },
            Degree: { head_office_pct: 23, zonal_office_pct: 8 }
          }
        }
      ]
    },
    null,
    2
  );

export const exportUpperStructureSplitExcel = async (params: {
  config: BibleSchoolUpperDistributionConfig;
  separateByProgram: UpperProgramSplitReportRow[];
  combinedSemesterTotals: UpperCombinedSemesterReportRow[];
  studentAuditRows: UpperStudentAuditRow[];
  currentYear: string;
}) => {
  const { config, separateByProgram, combinedSemesterTotals, studentAuditRows, currentYear } = params;
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  const semName = (s: BibleSchoolSemesterKey) =>
    s === 'sem1' ? '1ኛ ሴሚስተር' : s === 'sem2' ? '2ኛ ሴሚስተር' : 'ክረምት / ልዩ';

  const combinedSheetRows = combinedSemesterTotals.map((c, idx) => ({
    'ተ.ቁ': idx + 1,
    'ዓ/ም': c.academicYear,
    'ሴሚስተር': semName(c.semester),
    'ጠቅላላ ተማሪ': c.totalStudents,
    'ከፋይ ተማሪ (Eligible)': c.eligibleStudents,
    'የተገለሉ (Sponsor/Dropout/Free)': c.excludedStudents,
    'ከተማሪዎች የተሰበሰበ (ብር)': c.eligiblePaidTotal,
    [config.beneficiaries.headOfficeNameAm]: c.headOfficeAmount,
    [config.beneficiaries.zonalOfficeNameAm]: c.zonalOfficeAmount,
    'ጠቅላላ ለላይኛው መዋቅር (ብር)': c.totalUpperStructureAmount,
    'ለት/ቤቱ የቀረ (ብር)': c.schoolRetainedAmount
  }));

  const separateSheetRows = separateByProgram.map((r, idx) => ({
    'ተ.ቁ': idx + 1,
    'ዓ/ም': r.academicYear,
    'ሴሚስተር': semName(r.semester),
    'ፕሮግራም': r.program === 'degree' ? 'ድግሪ (Degree)' : 'ድፕሎማ (Diploma)',
    'ከፋይ ተማሪ': r.eligibleStudents,
    'የተገለሉ': r.excludedStudents,
    'የተሰበሰበ (ብር)': r.eligiblePaidTotal,
    'የዋናው ጽ/ቤት %': `${r.headOfficePct}%`,
    'የዋናው ጽ/ቤት መጠን (ብር)': r.headOfficeAmount,
    'የቀጠና %': `${r.zonalOfficePct}%`,
    'የቀጠና መጠን (ብር)': r.zonalOfficeAmount,
    'ጠቅላላ የላይኛው %': `${r.totalUpperStructurePct}%`,
    'ጠቅላላ የላይኛው (ብር)': r.totalUpperStructureAmount,
    'ለት/ቤቱ %': `${r.schoolRetainedPct}%`,
    'ለት/ቤቱ የቀረ (ብር)': r.schoolRetainedAmount
  }));

  const studentSheetRows = studentAuditRows.map((a, idx) => ({
    'ተ.ቁ': idx + 1,
    'መለያ': a.student.studentCode || '-',
    'የተማሪ ስም': a.student.name,
    'ዓ/ም': a.student.academicYear,
    'ሴሚስተር': semName(a.student.semester),
    'ፕሮግራም': a.student.program === 'degree' ? 'ድግሪ' : 'ድፕሎማ',
    'የብቁነት ሁኔታ': getEligibilityLabelAm(a.eligibilityCategory),
    'የተካተተ?': a.eligible ? 'አዎ' : 'ተገልሏል (0)',
    'የተከፈለ (ብር)': a.paidAmount,
    'ለዋናው ጽ/ቤት (ብር)': a.headOfficeAmount,
    'ለቀጠና (ብር)': a.zonalOfficeAmount,
    'ጠቅላላ የላይኛው (ብር)': a.totalUpperStructureAmount,
    'ለት/ቤቱ የቀረ (ብር)': a.schoolRetainedAmount
  }));

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(combinedSheetRows.length ? combinedSheetRows : [{ መልዕክት: 'መረጃ የለም' }]),
    'የተጣመረ_ሴሚስተር_ድምር'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(separateSheetRows.length ? separateSheetRows : [{ መልዕክት: 'መረጃ የለም' }]),
    'በፕሮግራም_የተለየ'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(studentSheetRows.length ? studentSheetRows : [{ መልዕክት: 'መረጃ የለም' }]),
    'የተማሪ_ክፍፍል_ዝርዝር'
  );

  XLSX.writeFile(wb, `የመጽሐፍ_ቅዱስ_ትቤት_የላይኛው_መዋቅር_ክፍፍል_${currentYear}.xlsx`);
};
