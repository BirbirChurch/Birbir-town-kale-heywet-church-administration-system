import {
  AnnualPlanItem,
  AppData,
  DepartmentActivityRecord,
  DepartmentFinanceRecord,
  EvangelismFiscalMonthKey,
  MissionaryQuarterlyReportRecord,
  MinistrySubmission,
  OrgUnitId
} from '../types';
import { CHURCH_ORG_UNITS, getOrgUnitById } from '../constants/churchStructure';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { mapToOfficialChapel } from './amharicSearchAndChapel';
import { formatDualDateText } from './ethiopianDate';
import { detectEthiopianQuarterFromDate } from './planExecutionRollup';
import { getPlanDoneForPeriod, getPlanTargetForPeriod, PlanPeriodKey } from './planParser';

export type ExecutivePeriodScope = 'all' | 'year' | 'h1' | 'h2' | 'q1' | 'q2' | 'q3' | 'q4';

export interface ExecutivePeriodMeta {
  scope: ExecutivePeriodScope;
  labelAm: string;
  labelEn: string;
  shortAm: string;
  shortEn: string;
}

export const EXECUTIVE_PERIOD_OPTIONS: ExecutivePeriodMeta[] = [
  { scope: 'all', labelAm: 'ሁሉንም (የሁሉም ጊዜ / ጠቅላላ)', labelEn: 'All Periods (Cumulative)', shortAm: 'ሁሉንም', shortEn: 'All' },
  { scope: 'year', labelAm: 'የዓመቱ ሙሉ ሪፖርት (ሐምሌ–ሰኔ)', labelEn: 'Annual Report (Hamle–Sene)', shortAm: 'የዓመቱ', shortEn: 'Annual' },
  { scope: 'h1', labelAm: '1ኛ ግማሽ ዓመት (ሐምሌ–ታኅሣሥ)', labelEn: '1st Half-Year (Hamle–Tahsas)', shortAm: '1ኛ ግማሽ ዓመት', shortEn: 'H1' },
  { scope: 'h2', labelAm: '2ኛ ግማሽ ዓመት (ጥር–ሰኔ)', labelEn: '2nd Half-Year (Tir–Sene)', shortAm: '2ኛ ግማሽ ዓመት', shortEn: 'H2' },
  { scope: 'q1', labelAm: '1ኛ ሩብ ዓመት (ሐምሌ–መስከረም)', labelEn: 'Q1 (Hamle–Meskerem)', shortAm: '1ኛ ሩብ ዓመት', shortEn: 'Q1' },
  { scope: 'q2', labelAm: '2ኛ ሩብ ዓመት (ጥቅምት–ታኅሣሥ)', labelEn: 'Q2 (Tikimt–Tahsas)', shortAm: '2ኛ ሩብ ዓመት', shortEn: 'Q2' },
  { scope: 'q3', labelAm: '3ኛ ሩብ ዓመት (ጥር–መጋቢት)', labelEn: 'Q3 (Tir–Megabit)', shortAm: '3ኛ ሩብ ዓመት', shortEn: 'Q3' },
  { scope: 'q4', labelAm: '4ኛ ሩብ ዓመት (ሚያዝያ–ሰኔ)', labelEn: 'Q4 (Miyazya–Sene)', shortAm: '4ኛ ሩብ ዓመት', shortEn: 'Q4' }
];

export const getExecutivePeriodLabel = (
  scope: ExecutivePeriodScope,
  year: string,
  lang: 'am' | 'en' = 'am'
): string => {
  const found = EXECUTIVE_PERIOD_OPTIONS.find((o) => o.scope === scope) || EXECUTIVE_PERIOD_OPTIONS[0];
  if (scope === 'all') {
    return lang === 'en' ? `${found.labelEn}` : `${found.labelAm}`;
  }
  return lang === 'en' ? `${year} E.C. — ${found.labelEn}` : `የ${year} ዓ/ም — ${found.labelAm}`;
};

const PERIOD_MONTHS_MAP: Record<ExecutivePeriodScope, EvangelismFiscalMonthKey[]> = {
  all: ['hamle', 'nehase', 'meskerem', 'tikimt', 'hidar', 'tahsas', 'tir', 'yekatit', 'megabit', 'miazia', 'ginbot', 'sene'],
  year: ['hamle', 'nehase', 'meskerem', 'tikimt', 'hidar', 'tahsas', 'tir', 'yekatit', 'megabit', 'miazia', 'ginbot', 'sene'],
  h1: ['hamle', 'nehase', 'meskerem', 'tikimt', 'hidar', 'tahsas'],
  h2: ['tir', 'yekatit', 'megabit', 'miazia', 'ginbot', 'sene'],
  q1: ['hamle', 'nehase', 'meskerem'],
  q2: ['tikimt', 'hidar', 'tahsas'],
  q3: ['tir', 'yekatit', 'megabit'],
  q4: ['miazia', 'ginbot', 'sene']
};

const sumMonthsForScope = (
  monthly: { [K in EvangelismFiscalMonthKey]?: number } | undefined,
  scope: ExecutivePeriodScope
): number => {
  if (!monthly) return 0;
  return PERIOD_MONTHS_MAP[scope].reduce((acc, mKey) => {
    const val = Number(monthly[mKey]) || 0;
    return acc + (val > 0 ? val : 0);
  }, 0);
};

export const matchesExecutivePeriodDate = (
  dateStr: string | undefined,
  scope: ExecutivePeriodScope,
  targetYear: string
): boolean => {
  if (scope === 'all') return true;
  const targetYearNum = parseInt(targetYear, 10) || 2019;
  const detected = detectEthiopianQuarterFromDate(dateStr);
  if (!detected) {
    // If date cannot be parsed cleanly, check if the target year string is explicitly in the date
    const raw = String(dateStr || '').trim();
    if (!raw) return scope === 'year';
    if (raw.includes(String(targetYearNum))) return scope === 'year';
    return false;
  }
  if (detected.fiscalPlanYear !== targetYearNum) {
    return false;
  }
  if (scope === 'year') return true;
  if (scope === 'h1' || scope === 'h2') return detected.halfYear === scope;
  return detected.quarter === scope;
};

const matchesSubmissionPeriod = (
  sub: MinistrySubmission,
  scope: ExecutivePeriodScope,
  targetYear: string
): boolean => {
  if (scope === 'all') return true;
  if (String(sub.year || '').trim() !== String(targetYear).trim()) return false;
  if (scope === 'year') return true;
  const pCode = (sub.periodCode || '').toLowerCase();
  if (pCode) {
    if (scope === 'h1') return pCode === 'h1' || pCode === 'half' || pCode === 'q1' || pCode === 'q2';
    if (scope === 'h2') return pCode === 'h2' || pCode === 'q3' || pCode === 'q4';
    return pCode === scope;
  }
  return matchesExecutivePeriodDate(sub.submittedAt, scope, targetYear);
};

export interface ExecutiveSectorRow {
  unitId: OrgUnitId;
  code: string;
  nameAm: string;
  nameEn: string;
  level: number;
  membersCount: number;
  leadersCount: number;
  plansCount: number;
  planTarget: number;
  planDone: number;
  executionPct: number;
  activitiesCount: number;
  activitiesCompleted: number;
  participantsCount: number;
  income: number;
  expense: number;
  balance: number;
  financeCount: number;
  specializedIncome: number;
  specializedExpense: number;
  submissionsCount: number;
}

export interface ExecutiveChapelRow {
  chapelName: string;
  churchMembersCount: number;
  churchChildrenCount: number;
  sundayStudentsCount: number;
  plansCount: number;
  planTarget: number;
  planDone: number;
  executionPct: number;
  evangelismCollection: number;
  childrenCollection: number;
  leadersCount: number;
}

export interface ExecutiveFinanceEntry {
  id: string;
  unitId: OrgUnitId;
  unitNameAm: string;
  date: string;
  type: 'ገቢ' | 'ወጪ';
  category: string;
  description: string;
  receiptOrRef: string;
  amount: number;
  sourceKind: 'ledger' | 'evangelism_collection' | 'children_collection' | 'compassion' | 'payroll';
}

export interface ExecutiveActivityEntry {
  id: string;
  unitId: OrgUnitId;
  unitNameAm: string;
  date: string;
  title: string;
  category: string;
  locationOrGroup: string;
  participantsCount: number;
  status: string;
  summary: string;
}

export interface ExecutivePlanTaskEntry {
  id: string;
  unitId: OrgUnitId;
  unitNameAm: string;
  chapelName?: string;
  task: string;
  unit: string;
  target: number;
  done: number;
  pct: number;
  role: string;
}

export interface ExecutiveSectorDetailBlock {
  row: ExecutiveSectorRow;
  plans: ExecutivePlanTaskEntry[];
  activities: ExecutiveActivityEntry[];
  finances: ExecutiveFinanceEntry[];
  submissions: MinistrySubmission[];
  missionaryReportsCount: number;
  hasAnyRecords: boolean;
}

export interface ExecutiveConsolidatedReport {
  generatedAtIso: string;
  generatedAtDisplay: string;
  year: string;
  periodScope: ExecutivePeriodScope;
  periodLabelAm: string;
  periodLabelEn: string;
  sectorRows: ExecutiveSectorRow[];
  sectorDetails: ExecutiveSectorDetailBlock[];
  chapelRows: ExecutiveChapelRow[];
  financeEntries: ExecutiveFinanceEntry[];
  activityEntries: ExecutiveActivityEntry[];
  planTaskEntries: ExecutivePlanTaskEntry[];
  submissions: MinistrySubmission[];
  missionaryReports: MissionaryQuarterlyReportRecord[];
  totals: {
    sectorsCount: number;
    chapelsCount: number;
    totalMembersInUnits: number;
    totalChurchMembers: number;
    totalChurchChildren: number;
    totalSundayStudents: number;
    totalPlansCount: number;
    totalPlanTarget: number;
    totalPlanDone: number;
    overallExecutionPct: number;
    totalActivities: number;
    completedActivities: number;
    inProgressActivities: number;
    plannedActivities: number;
    totalParticipants: number;
    ledgerIncome: number;
    ledgerExpense: number;
    evangelismCollections: number;
    childrenEvangCollections: number;
    compassionSupporterCollections: number;
    compassionAidDisbursed: number;
    totalCombinedIncome: number;
    totalCombinedExpense: number;
    netCombinedBalance: number;
    monthlyPayrollGross: number;
    monthlyPayrollNet: number;
    payrollEmployeesCount: number;
    totalSubmissions: number;
    approvedSubmissions: number;
    pendingSubmissions: number;
    totalOfficialLetters: number;
    totalMissionaryReports: number;
  };
}

const getPeriodMultiplierForAll = (plans: AnnualPlanItem[], scope: ExecutivePeriodScope): { target: number; done: number } => {
  const effectivePeriod: PlanPeriodKey = scope === 'all' ? 'year' : scope;
  let target = 0;
  let done = 0;
  plans.forEach((p) => {
    target += getPlanTargetForPeriod(p, effectivePeriod);
    done += getPlanDoneForPeriod(p, effectivePeriod);
  });
  return { target, done };
};

export function buildExecutiveConsolidatedReport(
  appData: AppData,
  year: string,
  scope: ExecutivePeriodScope,
  lang: 'am' | 'en' = 'am'
): ExecutiveConsolidatedReport {
  const deptMap = appData.departmentData || {};
  const chapels = appData.chapels && appData.chapels.length > 0 ? appData.chapels : DEFAULT_CHAPELS;
  const effectivePlanPeriod: PlanPeriodKey = scope === 'all' ? 'year' : scope;
  const studentsMap = appData.students?.[year] || {};
  const totalSundayStudents = Object.values(studentsMap).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );

  const financeEntries: ExecutiveFinanceEntry[] = [];
  const activityEntries: ExecutiveActivityEntry[] = [];
  const planTaskEntries: ExecutivePlanTaskEntry[] = [];
  const sectorRows: ExecutiveSectorRow[] = [];

  const filteredSubmissions = (appData.submissions || []).filter((s) =>
    matchesSubmissionPeriod(s, scope, year)
  );

  // Missionary reports filtered by period
  const sumQuarterMetrics = (m?: MissionaryQuarterlyReportRecord['q1']): number => {
    if (!m) return 0;
    return (
      (m.witnessed?.male || 0) + (m.witnessed?.female || 0) +
      (m.saved?.male || 0) + (m.saved?.female || 0) +
      (m.repented?.male || 0) + (m.repented?.female || 0) +
      (m.baptized?.male || 0) + (m.baptized?.female || 0) +
      (m.discipleship?.male || 0) + (m.discipleship?.female || 0)
    );
  };
  const allMissionaryReports = deptMap.evangelism?.missionaryReports || [];
  const filteredMissionaryReports = allMissionaryReports.filter((rep) => {
    if (scope === 'all') return true;
    if (String(rep.year || '') !== String(year)) return false;
    if (scope === 'year') return true;
    if (scope === 'h1') return sumQuarterMetrics(rep.q1) + sumQuarterMetrics(rep.q2) > 0;
    if (scope === 'h2') return sumQuarterMetrics(rep.q3) + sumQuarterMetrics(rep.q4) > 0;
    return sumQuarterMetrics(rep[scope]) > 0;
  });

  // Compute specialized Evangelism & Children monthly collections once
  const evangPayments = (deptMap.evangelism?.evangelismPaymentRecords || []).filter((r) =>
    scope === 'all' ? true : String(r.year || year) === String(year)
  );
  let evangelismCollections = 0;
  evangPayments.forEach((r) => {
    evangelismCollections += sumMonthsForScope(r.monthlyPayments, scope);
  });

  const childrenEvangRecords = (deptMap.children_ministry?.childrenEvangelismRecords || []).filter((r) =>
    scope === 'all' ? true : String(r.year || year) === String(year)
  );
  let childrenEvangCollections = 0;
  childrenEvangRecords.forEach((r) => {
    childrenEvangCollections += sumMonthsForScope(r.monthlyPayments, scope);
  });

  const childrenCompassionRecords = (deptMap.children_ministry?.childrenCompassionRecords || []).filter((r) =>
    scope === 'all' ? true : String(r.year || year) === String(year)
  );
  let compassionSupporterCollections = 0;
  let compassionAidDisbursed = 0;
  childrenCompassionRecords.forEach((r) => {
    const monthlySum = sumMonthsForScope(r.monthlyPayments, scope);
    const fallbackAmt = monthlySum > 0 ? monthlySum : Number(r.amount) || 0;
    if (r.role === 'supporter') {
      compassionSupporterCollections += fallbackAmt;
    } else if (r.role === 'permanent_beneficiary' || r.role === 'temporary_beneficiary') {
      compassionAidDisbursed += fallbackAmt;
    }
  });

  // Payroll summary from admin_finance
  const hrRecords = deptMap.admin_finance?.hrRecords || [];
  let monthlyPayrollGross = 0;
  let payrollEmployeesCount = 0;
  hrRecords.forEach((hr) => {
    const sal = Number(hr.monthlySalary || 0);
    if (sal > 0) {
      monthlyPayrollGross += sal;
      payrollEmployeesCount += 1;
    }
  });

  let ledgerIncomeTotal = 0;
  let ledgerExpenseTotal = 0;
  let totalActivities = 0;
  let completedActivities = 0;
  let inProgressActivities = 0;
  let plannedActivities = 0;
  let totalParticipants = 0;
  let totalPlansCount = 0;
  let totalPlanTarget = 0;
  let totalPlanDone = 0;
  let totalMembersInUnits = 0;

  CHURCH_ORG_UNITS.forEach((unit) => {
    const ws = deptMap[unit.id];
    const wsMembersCount =
      unit.id === 'children_ministry'
        ? (appData.churchChildren || []).length
        : unit.id === 'bible_school'
        ? (ws?.bibleSchoolStudents || []).length || (ws?.members || []).length
        : (ws?.members || []).length;
    const leadersCount = (ws?.leaders || []).length;
    totalMembersInUnits += wsMembersCount;

    // Collect plans for this sector
    let sectorPlans: AnnualPlanItem[] = [];
    if (unit.id === 'children_ministry') {
      sectorPlans = [...(appData.plans || []), ...(ws?.plans || [])];
    } else if (unit.id === 'chapels_dept') {
      const chapelPlansMap = ws?.chapelPlans || {};
      const allChapelTasks: AnnualPlanItem[] = [];
      Object.entries(chapelPlansMap).forEach(([cName, cList]) => {
        (cList || []).forEach((item) => {
          allChapelTasks.push(item);
          const t = getPlanTargetForPeriod(item, effectivePlanPeriod);
          const d = getPlanDoneForPeriod(item, effectivePlanPeriod);
          planTaskEntries.push({
            id: `${unit.id}_${cName}_${item.id}`,
            unitId: unit.id,
            unitNameAm: `${unit.name} — ${cName}`,
            chapelName: cName,
            task: item.task,
            unit: item.unit || 'በቁጥር',
            target: t,
            done: d,
            pct: t > 0 ? Math.round((d / t) * 100) : 0,
            role: item.role || cName
          });
        });
      });
      (ws?.plans || []).forEach((item) => {
        allChapelTasks.push(item);
        const t = getPlanTargetForPeriod(item, effectivePlanPeriod);
        const d = getPlanDoneForPeriod(item, effectivePlanPeriod);
        planTaskEntries.push({
          id: `${unit.id}_dept_${item.id}`,
          unitId: unit.id,
          unitNameAm: unit.name,
          task: item.task,
          unit: item.unit || 'በቁጥር',
          target: t,
          done: d,
          pct: t > 0 ? Math.round((d / t) * 100) : 0,
          role: item.role || 'የ10ሩ ቻፕሎች መምሪያ'
        });
      });
      sectorPlans = allChapelTasks;
    } else {
      sectorPlans = ws?.plans || [];
    }

    if (unit.id !== 'chapels_dept') {
      sectorPlans.forEach((item) => {
        const t = getPlanTargetForPeriod(item, effectivePlanPeriod);
        const d = getPlanDoneForPeriod(item, effectivePlanPeriod);
        planTaskEntries.push({
          id: `${unit.id}_${item.id}`,
          unitId: unit.id,
          unitNameAm: unit.name,
          task: item.task,
          unit: item.unit || 'በቁጥር',
          target: t,
          done: d,
          pct: t > 0 ? Math.round((d / t) * 100) : 0,
          role: item.role || ''
        });
      });
    }

    const { target: planTarget, done: planDone } = getPeriodMultiplierForAll(sectorPlans, scope);
    const executionPct = planTarget > 0 ? Math.round((planDone / planTarget) * 100) : 0;
    totalPlansCount += sectorPlans.length;
    totalPlanTarget += planTarget;
    totalPlanDone += planDone;

    // Activities
    const filteredActivities: DepartmentActivityRecord[] = (ws?.activities || []).filter((act) =>
      matchesExecutivePeriodDate(act.date, scope, year)
    );
    let unitCompleted = 0;
    let unitParticipants = 0;
    filteredActivities.forEach((act) => {
      totalActivities += 1;
      const pCount = Number(act.participantsCount) || 0;
      unitParticipants += pCount;
      totalParticipants += pCount;
      if (act.status === 'ተጠናቋል') {
        unitCompleted += 1;
        completedActivities += 1;
      } else if (act.status === 'በሂደት ላይ') {
        inProgressActivities += 1;
      } else {
        plannedActivities += 1;
      }
      activityEntries.push({
        id: `${unit.id}_act_${act.id}`,
        unitId: unit.id,
        unitNameAm: unit.name,
        date: act.date || '',
        title: act.title,
        category: act.category || 'አጠቃላይ',
        locationOrGroup: act.locationOrGroup || '',
        participantsCount: pCount,
        status: act.status,
        summary: act.summary || ''
      });
    });

    // Finances
    const filteredFinances: DepartmentFinanceRecord[] = (ws?.finances || []).filter((fin) =>
      matchesExecutivePeriodDate(fin.date, scope, year)
    );
    let unitIncome = 0;
    let unitExpense = 0;
    filteredFinances.forEach((fin) => {
      const amt = Number(fin.amount) || 0;
      if (fin.type === 'ገቢ') {
        unitIncome += amt;
        ledgerIncomeTotal += amt;
      } else {
        unitExpense += amt;
        ledgerExpenseTotal += amt;
      }
      financeEntries.push({
        id: `${unit.id}_fin_${fin.id}`,
        unitId: unit.id,
        unitNameAm: unit.name,
        date: fin.date || '',
        type: fin.type,
        category: fin.category || 'አጠቃላይ',
        description: fin.description || '',
        receiptOrRef: fin.receiptOrRef || '',
        amount: amt,
        sourceKind: 'ledger'
      });
    });

    // Specialized cashflows per sector (shown both separately & in combined totals)
    let specializedIncome = 0;
    let specializedExpense = 0;
    if (unit.id === 'evangelism') {
      specializedIncome = evangelismCollections;
    } else if (unit.id === 'children_ministry') {
      specializedIncome = childrenEvangCollections + compassionSupporterCollections;
      specializedExpense = compassionAidDisbursed;
    }

    const unitCombinedIncome = unitIncome + specializedIncome;
    const unitCombinedExpense = unitExpense + specializedExpense;

    const unitSubmissions = filteredSubmissions.filter((s) => s.senderUnitId === unit.id).length;

    sectorRows.push({
      unitId: unit.id,
      code: unit.code,
      nameAm: unit.name,
      nameEn: unit.shortDesc || unit.name,
      level: unit.level,
      membersCount: wsMembersCount,
      leadersCount,
      plansCount: sectorPlans.length,
      planTarget,
      planDone,
      executionPct,
      activitiesCount: filteredActivities.length,
      activitiesCompleted: unitCompleted,
      participantsCount: unitParticipants,
      income: unitCombinedIncome,
      expense: unitCombinedExpense,
      balance: unitCombinedIncome - unitCombinedExpense,
      financeCount: filteredFinances.length,
      specializedIncome,
      specializedExpense,
      submissionsCount: unitSubmissions
    });
  });

  // Append synthetic consolidated specialized finance rows so Finance Ledger shows the full picture cleanly
  if (evangelismCollections > 0) {
    financeEntries.push({
      id: 'spec_evangelism_collections',
      unitId: 'evangelism',
      unitNameAm: getOrgUnitById('evangelism')?.name || 'ወንጌል እና ሚስዮን ዘርፍ',
      date: `${year} ዓ/ም`,
      type: 'ገቢ',
      category: 'የወንጌል አባላት ተሳትፎ ክፍያ (ሐምሌ–ሰኔ)',
      description: `ከ${evangPayments.length} የወንጌል አባላት ቅጽ የተሰበሰበ (${getExecutivePeriodLabel(scope, year, 'am')})`,
      receiptOrRef: 'EVG-COL',
      amount: evangelismCollections,
      sourceKind: 'evangelism_collection'
    });
  }
  if (childrenEvangCollections > 0) {
    financeEntries.push({
      id: 'spec_children_evangelism_collections',
      unitId: 'children_ministry',
      unitNameAm: getOrgUnitById('children_ministry')?.name || 'የልጆች አገልግሎት ዘርፍ',
      date: `${year} ዓ/ም`,
      type: 'ገቢ',
      category: 'በልጆች የወንጌል አባልነት ተሳትፎ ክፍያ',
      description: `ከልጆች አገልግሎት ወንጌል ተሳትፎ መሰብሰቢያ የተገኘ`,
      receiptOrRef: 'CHD-EVG',
      amount: childrenEvangCollections,
      sourceKind: 'children_collection'
    });
  }
  if (compassionSupporterCollections > 0) {
    financeEntries.push({
      id: 'spec_children_compassion_income',
      unitId: 'children_ministry',
      unitNameAm: getOrgUnitById('children_ministry')?.name || 'የልጆች አገልግሎት ዘርፍ',
      date: `${year} ዓ/ም`,
      type: 'ገቢ',
      category: 'በልጆች የፍቅርና ርኅራሄ (ከለጋሾች ገቢ)',
      description: `በልጆች አገልግሎት ከፍቅርና ርኅራሄ ደጋፊዎች የተሰበሰበ`,
      receiptOrRef: 'CHD-CMP-IN',
      amount: compassionSupporterCollections,
      sourceKind: 'compassion'
    });
  }
  if (compassionAidDisbursed > 0) {
    financeEntries.push({
      id: 'spec_children_compassion_expense',
      unitId: 'children_ministry',
      unitNameAm: getOrgUnitById('children_ministry')?.name || 'የልጆች አገልግሎት ዘርፍ',
      date: `${year} ዓ/ም`,
      type: 'ወጪ',
      category: 'በልጆች የፍቅርና ርኅራሄ (ለተረጂ ልጆች ድጋፍ)',
      description: `ለቋሚና ጊዜያዊ ተረጂ ልጆች የተደረገ ድጋፍ`,
      receiptOrRef: 'CHD-CMP-OUT',
      amount: compassionAidDisbursed,
      sourceKind: 'compassion'
    });
  }

  // Sort finance & activities newest-first
  financeEntries.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  activityEntries.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  // Build All 10 Chapels breakdown
  const chapelPlansMap = deptMap.chapels_dept?.chapelPlans || {};
  const chapelLeaders = deptMap.chapels_dept?.chapelLeaders || [];
  const chapelRows: ExecutiveChapelRow[] = chapels.map((cName) => {
    const normTarget = mapToOfficialChapel(cName);
    const chMembers = (appData.churchMembers || []).filter(
      (m) => mapToOfficialChapel(m.chapel || '') === normTarget
    ).length;
    const chChildren = (appData.churchChildren || []).filter(
      (c) => mapToOfficialChapel(c.chapel || '') === normTarget
    ).length;
    const chStudents = Object.values(studentsMap).reduce((sum, list) => {
      if (!Array.isArray(list)) return sum;
      return (
        sum +
        list.filter((st) => st.chapel && mapToOfficialChapel(st.chapel) === normTarget).length
      );
    }, 0);
    const cPlans = chapelPlansMap[cName] || [];
    const { target, done } = getPeriodMultiplierForAll(cPlans, scope);
    const evgSum = evangPayments
      .filter((r) => mapToOfficialChapel(r.chapel || '') === normTarget)
      .reduce((acc, r) => acc + sumMonthsForScope(r.monthlyPayments, scope), 0);
    const chEvgSum = childrenEvangRecords
      .filter((r) => mapToOfficialChapel(r.chapel || '') === normTarget)
      .reduce((acc, r) => acc + sumMonthsForScope(r.monthlyPayments, scope), 0);
    const chLeaders = chapelLeaders.filter(
      (l) => mapToOfficialChapel(l.chapel || '') === normTarget
    ).length;

    return {
      chapelName: cName,
      churchMembersCount: chMembers,
      churchChildrenCount: chChildren,
      sundayStudentsCount: chStudents,
      plansCount: cPlans.length,
      planTarget: target,
      planDone: done,
      executionPct: target > 0 ? Math.round((done / target) * 100) : 0,
      evangelismCollection: evgSum,
      childrenCollection: chEvgSum,
      leadersCount: chLeaders
    };
  });

  const totalCombinedIncome =
    ledgerIncomeTotal + evangelismCollections + childrenEvangCollections + compassionSupporterCollections;
  const totalCombinedExpense = ledgerExpenseTotal + compassionAidDisbursed;

  const approvedSubmissions = filteredSubmissions.filter(
    (s) =>
      s.status === 'approved_spiritual' ||
      s.status === 'forwarded_to_admin' ||
      s.status === 'acknowledged_by_admin' ||
      s.status === 'forwarded_to_elders' ||
      s.status === 'approved_by_elders' ||
      s.status === 'endorsed_for_assembly'
  ).length;
  const pendingSubmissions = filteredSubmissions.filter(
    (s) => s.status === 'pending_spiritual' || s.status === 'forwarded_to_elders'
  ).length;

  const filteredLetters = (appData.officialLetters || []).filter((ltr) =>
    matchesExecutivePeriodDate(ltr.issueDate || ltr.createdAt, scope, year)
  );

  const nowIso = new Date().toISOString();

  // Build per-sector detail blocks preserving exact CHURCH_ORG_UNITS order
  const sectorDetails: ExecutiveSectorDetailBlock[] = sectorRows.map((row) => {
    const plans = planTaskEntries.filter((p) => p.unitId === row.unitId);
    const activities = activityEntries.filter((a) => a.unitId === row.unitId);
    const finances = financeEntries.filter((f) => f.unitId === row.unitId);
    const subs = filteredSubmissions
      .filter((s) => s.senderUnitId === row.unitId)
      .slice()
      .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)));
    const missionaryReportsCount =
      row.unitId === 'evangelism' ? filteredMissionaryReports.length : 0;
    const hasAnyRecords =
      plans.length > 0 ||
      activities.length > 0 ||
      finances.length > 0 ||
      subs.length > 0 ||
      missionaryReportsCount > 0;

    return {
      row,
      plans,
      activities,
      finances,
      submissions: subs,
      missionaryReportsCount,
      hasAnyRecords
    };
  });

  return {
    generatedAtIso: nowIso,
    generatedAtDisplay: formatDualDateText(nowIso, 'am'),
    year,
    periodScope: scope,
    periodLabelAm: getExecutivePeriodLabel(scope, year, 'am'),
    periodLabelEn: getExecutivePeriodLabel(scope, year, 'en'),
    sectorRows,
    sectorDetails,
    chapelRows,
    financeEntries,
    activityEntries,
    planTaskEntries,
    submissions: filteredSubmissions,
    missionaryReports: filteredMissionaryReports,
    totals: {
      sectorsCount: sectorRows.length,
      chapelsCount: chapelRows.length,
      totalMembersInUnits,
      totalChurchMembers: (appData.churchMembers || []).length,
      totalChurchChildren: (appData.churchChildren || []).length,
      totalSundayStudents,
      totalPlansCount,
      totalPlanTarget,
      totalPlanDone,
      overallExecutionPct:
        totalPlanTarget > 0 ? Math.round((totalPlanDone / totalPlanTarget) * 100) : 0,
      totalActivities,
      completedActivities,
      inProgressActivities,
      plannedActivities,
      totalParticipants,
      ledgerIncome: ledgerIncomeTotal,
      ledgerExpense: ledgerExpenseTotal,
      evangelismCollections,
      childrenEvangCollections,
      compassionSupporterCollections,
      compassionAidDisbursed,
      totalCombinedIncome,
      totalCombinedExpense,
      netCombinedBalance: totalCombinedIncome - totalCombinedExpense,
      monthlyPayrollGross,
      monthlyPayrollNet: monthlyPayrollGross * 0.82,
      payrollEmployeesCount,
      totalSubmissions: filteredSubmissions.length,
      approvedSubmissions,
      pendingSubmissions,
      totalOfficialLetters: filteredLetters.length,
      totalMissionaryReports: filteredMissionaryReports.length
    }
  };
}
