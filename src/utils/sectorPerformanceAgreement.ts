import * as XLSX from 'xlsx';
import {
  AnnualPlanItem,
  ChurchHRRecord,
  DepartmentWorkspaceData,
  OrgUnitId,
  SectorPerformanceAgreementData,
  UnitLeaderRecord
} from '../types';
import {
  CHURCH_ORG_UNITS,
  OrgUnitDefinition,
  getOrgUnitById
} from '../constants/churchStructure';
import { ensureQuartersOnPlan } from './planParser';
import { sumPlanLogsByQuarter } from './planExecutionRollup';
import { ensureChapelMasterAnnualPlans } from './spiritualMasterPlan';
import { AgreementPeriodKey } from './chapelPerformanceAgreement';
import { stripEthiopianHonorificTitles } from './hrMemberMatcher';

export const NON_CHAPEL_SECTOR_UNITS: OrgUnitDefinition[] = CHURCH_ORG_UNITS.filter(
  (u) => u.id !== 'chapels_dept'
);

const MINISTER_STATUS_INACTIVE = [
  'በትምህርት ላይ',
  'ጡረታ',
  'አገልግሎት ያቆመ',
  'ያቆመ',
  'ለቀቀ'
];

export const isEvangelistOrPastorHRRecord = (rec: ChurchHRRecord): boolean => {
  if (!rec) return false;
  const st = String(rec.status || '').trim();
  if (MINISTER_STATUS_INACTIVE.some((s) => st.includes(s))) return false;
  if (rec.category === 'admin_staff') return false;
  const haystack = [
    rec.name || '',
    rec.roleTitle || '',
    ...(rec.roleTitles || [])
  ]
    .join(' ')
    .toLowerCase();
  return (
    haystack.includes('መጋቢ') ||
    haystack.includes('ወንጌላዊ') ||
    haystack.includes('ወ/ዊ') ||
    haystack.includes('ፓስተር')
  );
};

export const isEvangelistOrPastorLeaderRecord = (ldr: UnitLeaderRecord): boolean => {
  if (!ldr) return false;
  const st = String(ldr.status || '').trim();
  if (st && st !== 'ንቁ' && st !== 'በአገልግሎት ላይ') return false;
  const haystack = `${ldr.name || ''} ${ldr.roleTitle || ''}`.toLowerCase();
  return (
    haystack.includes('መጋቢ') ||
    haystack.includes('ወንጌላዊ') ||
    haystack.includes('ወ/ዊ') ||
    haystack.includes('ፓስተር')
  );
};

export const SECTOR_AGREEMENT_FORM_TITLE =
  'ወንጌላዊ እና መጋቢ በተመደቡባቸው ዘርፎች የተደረገ የውጤት ግብ ስምምነት እና የዕቅድ አፈጻጸም ሪፖርት';

const UNIT_HR_KEYWORDS: Record<OrgUnitId, string[]> = {
  general_assembly: ['ጠቅላላ ጉባኤ', 'general assembly'],
  auditor: ['ኦዲተር', 'ኦዲት', 'auditor', 'audit'],
  elders_council: ['ሽማግሌ', 'ሰብሳቢ', 'ስራ አስፈጻሚ', 'elders'],
  office: ['ጽ/ቤት', 'ጸሐፊ', 'office'],
  spiritual_council: ['መንፈሳዊ ዘርፍ', 'መንፈሳዊ ትምህርቶች', 'መንፈሳዊ', 'ዋና መጋቢ', 'ጸሎት', 'spiritual'],
  chapels_dept: ['ቻፕል', 'ዕጩ መሐል አጥቢያ'],
  evangelism: ['ወንጌል', 'ወንጌል ማህበረተኛ', 'ሚሽነሪ', 'ዕጩ መሐል አጥቢያ', 'evangel'],
  deacons: ['ዲያቆን', 'ዲያቆናት', 'deacon'],
  women_ministry: ['የሴቶች አገልግሎት', 'የሴቶች ዘርፍ', 'women'],
  youth_ministry: ['ወጣቶች', 'መ.ቅ.ህ.ማ', 'youth'],
  children_ministry: ['ልጆች', 'ሰንበት', 'children'],
  love_compassion: ['ፍቅር', 'ርኅራኄ', 'compassion'],
  bible_school: ['መጽሐፍ ቅዱስ', 'ርዕሰ መምህር', 'ኤማሁስ', 'ቢ.ቲ.ሰ.ፒ', 'btcp', 'bible'],
  rehoboth_school: ['ርሆቦት ትምህርት', 'ርኆቦት ትምህርት', 'rehoboth'],
  men_fellowship: ['የወንዶች ህብረት', 'ወንዶች', 'men'],
  women_fellowship: ['የሴቶች ህብረት', 'የባለትዳር'],
  youth_children_dev_et1004: ['et-1004', 'et1004', 'ህጻናት ልማት', 'ኢት 1004'],
  holistic_community: ['ሁለንተናዊ', 'ማህበረሰብ', 'holistic'],
  development: ['ልማት ዘርፍ', 'development'],
  admin_finance: ['አስተዳደር', 'ፋይናንስ', 'admin', 'finance']
};

export interface SectorAgreementComputedRow {
  planId: number;
  planIdStr: string;
  code: string;
  task: string;
  unit: string;
  role: string;
  annualGoalStr: string;
  annualGoalNum: number;
  isCustomGoal: boolean;
  annualPlanNum: number;
  h1PlanNum: number;
  h2PlanNum: number;
  q1PlanNum: number;
  q2PlanNum: number;
  q3PlanNum: number;
  q4PlanNum: number;
  annualExecNum: number;
  h1ExecNum: number;
  h2ExecNum: number;
  q1ExecNum: number;
  q2ExecNum: number;
  q3ExecNum: number;
  q4ExecNum: number;
  annualPct: number | null;
  h1Pct: number | null;
  h2Pct: number | null;
  q1Pct: number | null;
  q2Pct: number | null;
  q3Pct: number | null;
  q4Pct: number | null;
  remarks: string;
}

export interface SectorAgreementPeriodSummary {
  unitId: OrgUnitId;
  unitCode: string;
  unitName: string;
  leaderName: string;
  leaderHrId?: number;
  planCount: number;
  executedItemsCount: number;
  totalAnnualGoal: number;
  totalAnnualPlan: number;
  totalAnnualExec: number;
  annualAvgPct: number;
  h1AvgPct: number;
  h2AvgPct: number;
  q1AvgPct: number;
  q2AvgPct: number;
  q3AvgPct: number;
  q4AvgPct: number;
  signOffCount: number;
  hasLeaderSigned: boolean;
  hasSpiritualSigned: boolean;
  hasAdminSigned: boolean;
}

const calcSafePct = (execNum: number, targetNum: number): number | null => {
  if (targetNum <= 0) return null;
  if (execNum <= 0) return 0;
  return Math.min(100, Math.round((execNum / targetNum) * 100));
};

const avgNonNull = (nums: (number | null)[]): number => {
  const valid = nums.filter((n): n is number => n !== null);
  if (valid.length === 0) return 0;
  return Math.round(valid.reduce((s, n) => s + n, 0) / valid.length);
};

const parseFirstNumber = (raw: string | undefined): number | null => {
  const s = String(raw ?? '').trim().replace(/,/g, '');
  if (!s) return null;
  const m = s.match(/\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
};

/**
 * Pulls live AnnualPlanItem[] for a given non-chapel sector and filters by currentYear
 * (preserving legacy year-less plans so existing plan entries are immediately included).
 */
export const resolveSectorPlansForYear = (
  unitId: OrgUnitId,
  departmentDataMap: { [unitId: string]: DepartmentWorkspaceData },
  childrenPlans: AnnualPlanItem[] = [],
  year: string = '2019'
): AnnualPlanItem[] => {
  const ws = departmentDataMap[unitId];
  let sourcePlans: AnnualPlanItem[] = [];

  if (unitId === 'children_ministry') {
    sourcePlans = childrenPlans;
  } else if (unitId === 'spiritual_council') {
    const unit = getOrgUnitById(unitId);
    sourcePlans = ensureChapelMasterAnnualPlans(
      ws?.plans || [],
      year,
      unit?.name || 'መንፈሳዊ ዘርፍ',
      ws?.spiritualMasterPlansByYear?.[year]
    );
  } else {
    sourcePlans = ws?.plans || [];
  }

  return sourcePlans
    .filter((p) => !year || !p.year || String(p.year) === String(year))
    .map(ensureQuartersOnPlan);
};

export const findSectorCoordinatorHRRecords = (
  unitId: OrgUnitId,
  hrRecords: ChurchHRRecord[] = [],
  unitLeaders: UnitLeaderRecord[] = []
): {
  matchedForSector: ChurchHRRecord[];
  allCandidates: ChurchHRRecord[];
  fallbackLeaderName: string;
  fallbackLeaderRole: string;
} => {
  const unit = getOrgUnitById(unitId);
  const keywords = UNIT_HR_KEYWORDS[unitId] || [];
  const unitNameLower = (unit?.name || '').toLowerCase();

  const activeOnlyLeaders = unitLeaders.filter(
    (l) => !l.status || l.status === 'ንቁ' || l.status === 'በአገልግሎት ላይ'
  );
  const leaderPool = activeOnlyLeaders.length > 0 ? activeOnlyLeaders : unitLeaders;
  const activeLeader =
    leaderPool.find(
      (l) =>
        (l.roleTitle || '').includes('ዋና ሰብሳቢ') ||
        (l.roleTitle || '').includes('ዘርፍ መሪ') ||
        (l.roleTitle || '').includes('መሪ /')
    ) ||
    leaderPool.find(
      (l) =>
        (l.roleTitle || '').includes('ሰብሳቢ') ||
        (l.roleTitle || '').includes('አስተባባሪ') ||
        (l.roleTitle || '').includes('ኃላፊ') ||
        (l.roleTitle || '').includes('መሪ') ||
        (l.roleTitle || '').includes('ርዕሰ')
    ) ||
    leaderPool[0];

  const activeLeaderStripped = activeLeader
    ? stripEthiopianHonorificTitles(activeLeader.name)
    : '';

  const rawMatched = hrRecords.filter((r) => {
    const haystacks = [
      ...(r.departments || []),
      r.department || '',
      ...(r.roleTitles || []),
      r.roleTitle || ''
    ]
      .join(' ')
      .toLowerCase();

    if (!haystacks.trim()) return false;
    if (unitNameLower && haystacks.includes(unitNameLower)) return true;
    return keywords.some((kw) => haystacks.includes(kw.toLowerCase()));
  });

  const categoryRank = (cat: ChurchHRRecord['category']) =>
    cat === 'full_time_minister' ? 0 : cat === 'admin_staff' ? 1 : 2;

  const matchedForSector = [...rawMatched].sort((a, b) => {
    if (activeLeaderStripped) {
      const aMatchesLeader = stripEthiopianHonorificTitles(a.name) === activeLeaderStripped ? 0 : 1;
      const bMatchesLeader = stripEthiopianHonorificTitles(b.name) === activeLeaderStripped ? 0 : 1;
      if (aMatchesLeader !== bMatchesLeader) return aMatchesLeader - bMatchesLeader;
    }
    return categoryRank(a.category) - categoryRank(b.category);
  });

  const matchedIds = new Set(matchedForSector.map((r) => r.id));
  const sortedAll = [
    ...matchedForSector,
    ...hrRecords.filter((r) => !matchedIds.has(r.id))
  ];

  return {
    matchedForSector,
    allCandidates: sortedAll,
    fallbackLeaderName: activeLeader?.name || '',
    fallbackLeaderRole: activeLeader?.roleTitle || ''
  };
};

/**
 * Only non-chapel sectors where an Evangelist (ወንጌላዊ/ወንጌላዊት) or Pastor (መጋቢ)
 * is actively assigned are eligible for Sector Performance Agreements.
 */
export const isSectorEligibleForAgreement = (
  unitId: OrgUnitId,
  hrRecords: ChurchHRRecord[] = [],
  unitLeaders: UnitLeaderRecord[] = []
): boolean => {
  if (unitId === 'chapels_dept' || unitId === 'elders_council') return false;
  const { matchedForSector } = findSectorCoordinatorHRRecords(
    unitId,
    hrRecords,
    unitLeaders
  );
  if (matchedForSector.some(isEvangelistOrPastorHRRecord)) return true;
  if (unitLeaders.some(isEvangelistOrPastorLeaderRecord)) return true;
  return false;
};

export const getAgreementEligibleSectorUnits = (
  departmentDataMap: { [unitId: string]: DepartmentWorkspaceData } = {}
): OrgUnitDefinition[] => {
  const hrRecords = departmentDataMap.admin_finance?.hrRecords || [];
  return NON_CHAPEL_SECTOR_UNITS.filter((u) =>
    isSectorEligibleForAgreement(
      u.id,
      hrRecords,
      departmentDataMap[u.id]?.leaders || []
    )
  );
};

export const ensureSectorAgreementData = (
  existing: SectorPerformanceAgreementData | undefined,
  unitId: OrgUnitId,
  year: string,
  hrRecords: ChurchHRRecord[] = [],
  unitLeaders: UnitLeaderRecord[] = []
): SectorPerformanceAgreementData => {
  const { matchedForSector, fallbackLeaderName } = findSectorCoordinatorHRRecords(
    unitId,
    hrRecords,
    unitLeaders
  );
  const autoHr = matchedForSector[0];
  const existingSignOff = existing?.signOff || {};

  const fallbackMatchesAutoHr =
    Boolean(fallbackLeaderName && autoHr) &&
    stripEthiopianHonorificTitles(fallbackLeaderName) ===
      stripEthiopianHonorificTitles(autoHr?.name);

  const preferRosterLeader =
    Boolean(fallbackLeaderName) &&
    (unitId === 'elders_council' ||
      unitId === 'admin_finance' ||
      !autoHr ||
      (autoHr.category !== 'full_time_minister' && !fallbackMatchesAutoHr));

  const resolvedHr =
    existingSignOff.leaderHrId !== undefined
      ? hrRecords.find((r) => r.id === existingSignOff.leaderHrId) || autoHr
      : preferRosterLeader && !fallbackMatchesAutoHr
      ? undefined
      : autoHr;

  return {
    year,
    unitId,
    rowGoalOverrides: existing?.rowGoalOverrides || {},
    rowRemarks: existing?.rowRemarks || {},
    signOff: {
      leaderHrId: existingSignOff.leaderHrId ?? resolvedHr?.id,
      leaderName:
        existingSignOff.leaderName ||
        (preferRosterLeader ? fallbackLeaderName : resolvedHr?.name || fallbackLeaderName) ||
        '',
      leaderSignature: existingSignOff.leaderSignature || '',
      leaderDate: existingSignOff.leaderDate || '',
      spiritualName: existingSignOff.spiritualName || '',
      spiritualSignature: existingSignOff.spiritualSignature || '',
      spiritualDate: existingSignOff.spiritualDate || '',
      adminName: existingSignOff.adminName || '',
      adminSignature: existingSignOff.adminSignature || '',
      adminDate: existingSignOff.adminDate || ''
    },
    updatedAt: existing?.updatedAt,
    updatedBy: existing?.updatedBy
  };
};

export const buildSectorAgreementRows = (
  unitPlans: AnnualPlanItem[],
  agreementData?: SectorPerformanceAgreementData
): SectorAgreementComputedRow[] => {
  const goalOverrides = agreementData?.rowGoalOverrides || {};
  const remarksMap = agreementData?.rowRemarks || {};

  return unitPlans.map((raw, idx) => {
    const p = ensureQuartersOnPlan(raw);
    const planIdStr = String(p.id);
    const q1PlanNum = Math.max(0, Number(p.q1Plan) || 0);
    const q2PlanNum = Math.max(0, Number(p.q2Plan) || 0);
    const q3PlanNum = Math.max(0, Number(p.q3Plan) || 0);
    const q4PlanNum = Math.max(0, Number(p.q4Plan) || 0);
    const h1PlanNum = q1PlanNum + q2PlanNum;
    const h2PlanNum = q3PlanNum + q4PlanNum;
    const annualPlanNum =
      Math.max(0, Number(p.yearPlan) || 0) || h1PlanNum + h2PlanNum;

    const logTotals = sumPlanLogsByQuarter(p.executionLogs || []);
    const q1ExecNum = Math.max(0, Number(p.q1Done) || 0, logTotals.q1);
    const q2ExecNum = Math.max(0, Number(p.q2Done) || 0, logTotals.q2);
    const q3ExecNum = Math.max(0, Number(p.q3Done) || 0, logTotals.q3);
    const q4ExecNum = Math.max(0, Number(p.q4Done) || 0, logTotals.q4);
    const h1ExecNum = q1ExecNum + q2ExecNum;
    const h2ExecNum = q3ExecNum + q4ExecNum;
    const annualExecNum = h1ExecNum + h2ExecNum;

    const overrideRaw = String(goalOverrides[planIdStr] ?? '').trim();
    const parsedOverride = parseFirstNumber(overrideRaw);
    const isCustomGoal = overrideRaw !== '' && parsedOverride !== null;
    const annualGoalNum = isCustomGoal ? parsedOverride! : annualPlanNum;
    const annualGoalStr = isCustomGoal ? overrideRaw : String(annualPlanNum);

    return {
      planId: p.id,
      planIdStr,
      code: p.itemCode ? String(p.itemCode) : String(idx + 1),
      task: p.task,
      unit: p.unit || 'በቁጥር',
      role: p.role || '',
      annualGoalStr,
      annualGoalNum,
      isCustomGoal,
      annualPlanNum,
      h1PlanNum,
      h2PlanNum,
      q1PlanNum,
      q2PlanNum,
      q3PlanNum,
      q4PlanNum,
      annualExecNum,
      h1ExecNum,
      h2ExecNum,
      q1ExecNum,
      q2ExecNum,
      q3ExecNum,
      q4ExecNum,
      annualPct: calcSafePct(annualExecNum, annualGoalNum),
      h1Pct: calcSafePct(h1ExecNum, h1PlanNum),
      h2Pct: calcSafePct(h2ExecNum, h2PlanNum),
      q1Pct: calcSafePct(q1ExecNum, q1PlanNum),
      q2Pct: calcSafePct(q2ExecNum, q2PlanNum),
      q3Pct: calcSafePct(q3ExecNum, q3PlanNum),
      q4Pct: calcSafePct(q4ExecNum, q4PlanNum),
      remarks: remarksMap[planIdStr] || ''
    };
  });
};

export const computeSectorAgreementSummary = (params: {
  unitId: OrgUnitId;
  year: string;
  unitPlans: AnnualPlanItem[];
  agreementData: SectorPerformanceAgreementData;
}): SectorAgreementPeriodSummary => {
  const { unitId, unitPlans, agreementData } = params;
  const unit = getOrgUnitById(unitId);
  const rows = buildSectorAgreementRows(unitPlans, agreementData);

  const annualPcts = rows.map((r) => r.annualPct);
  const h1Pcts = rows.map((r) => r.h1Pct);
  const h2Pcts = rows.map((r) => r.h2Pct);
  const q1Pcts = rows.map((r) => r.q1Pct);
  const q2Pcts = rows.map((r) => r.q2Pct);
  const q3Pcts = rows.map((r) => r.q3Pct);
  const q4Pcts = rows.map((r) => r.q4Pct);

  const executedItemsCount = rows.filter((r) => r.annualExecNum > 0).length;
  const totalAnnualGoal = rows.reduce((s, r) => s + r.annualGoalNum, 0);
  const totalAnnualPlan = rows.reduce((s, r) => s + r.annualPlanNum, 0);
  const totalAnnualExec = rows.reduce((s, r) => s + r.annualExecNum, 0);

  const hasLeaderSigned = Boolean(
    agreementData.signOff?.leaderName?.trim() &&
      (agreementData.signOff?.leaderSignature?.trim() ||
        agreementData.signOff?.leaderDate?.trim())
  );
  const hasSpiritualSigned = Boolean(
    agreementData.signOff?.spiritualName?.trim() &&
      (agreementData.signOff?.spiritualSignature?.trim() ||
        agreementData.signOff?.spiritualDate?.trim())
  );
  const hasAdminSigned = Boolean(
    agreementData.signOff?.adminName?.trim() &&
      (agreementData.signOff?.adminSignature?.trim() ||
        agreementData.signOff?.adminDate?.trim())
  );

  return {
    unitId,
    unitCode: unit?.code || '',
    unitName: unit?.name || unitId,
    leaderName: agreementData.signOff?.leaderName || '',
    leaderHrId: agreementData.signOff?.leaderHrId,
    planCount: rows.length,
    executedItemsCount,
    totalAnnualGoal,
    totalAnnualPlan,
    totalAnnualExec,
    annualAvgPct: avgNonNull(annualPcts),
    h1AvgPct: avgNonNull(h1Pcts),
    h2AvgPct: avgNonNull(h2Pcts),
    q1AvgPct: avgNonNull(q1Pcts),
    q2AvgPct: avgNonNull(q2Pcts),
    q3AvgPct: avgNonNull(q3Pcts),
    q4AvgPct: avgNonNull(q4Pcts),
    signOffCount:
      (hasLeaderSigned ? 1 : 0) +
      (hasSpiritualSigned ? 1 : 0) +
      (hasAdminSigned ? 1 : 0),
    hasLeaderSigned,
    hasSpiritualSigned,
    hasAdminSigned
  };
};

export const exportSectorPerformanceAgreementExcel = (params: {
  unitLabel: string;
  year: string;
  period: AgreementPeriodKey;
  rows: SectorAgreementComputedRow[];
  agreementData: SectorPerformanceAgreementData;
}) => {
  const { unitLabel, year, period, rows, agreementData } = params;
  const aoa: (string | number)[][] = [
    [SECTOR_AGREEMENT_FORM_TITLE],
    [
      `ዘርፍ/ክፍል፦ ${unitLabel} | ዘመን፦ ${year} ዓ.ም | የዘርፍ አስተባባሪ/ኃላፊ፦ ${
        agreementData.signOff?.leaderName || '________'
      }`
    ],
    []
  ];

  // Column ordering strictly: Annual → Half-Year (H1, H2) → Quarterly (Q1..Q4)
  if (period === 'year') {
    aoa.push([
      'ተ.ቁ',
      'የሚከናወኑ ተግባራት',
      'መለኪያ',
      'የዓመቱ ግብ',
      'የዘርፉ ዓመታዊ ዕቅድ',
      'የዓመት ክንውን',
      'የዓመቱ (%)',
      '1ኛ ግማሽ ዕቅድ',
      '1ኛ ግማሽ ክንውን',
      '1ኛ ግማሽ (%)',
      '2ኛ ግማሽ ዕቅድ',
      '2ኛ ግማሽ ክንውን',
      '2ኛ ግማሽ (%)',
      '1ኛ ሩብ ዕቅድ',
      '1ኛ ሩብ ክንውን',
      '2ኛ ሩብ ዕቅድ',
      '2ኛ ሩብ ክንውን',
      '3ኛ ሩብ ዕቅድ',
      '3ኛ ሩብ ክንውን',
      '4ኛ ሩብ ዕቅድ',
      '4ኛ ሩብ ክንውን',
      'ማብራሪያ'
    ]);
  } else if (period === 'h1' || period === 'h2') {
    const label = period === 'h1' ? '1ኛ ግማሽ' : '2ኛ ግማሽ';
    const qA = period === 'h1' ? '1ኛ ሩብ' : '3ኛ ሩብ';
    const qB = period === 'h1' ? '2ኛ ሩብ' : '4ኛ ሩብ';
    aoa.push([
      'ተ.ቁ',
      'የሚከናወኑ ተግባራት',
      'መለኪያ',
      'የዓመቱ ግብ',
      `${label} ዕቅድ`,
      `${label} ክንውን`,
      `${label} (%)`,
      `${qA} ዕቅድ`,
      `${qA} ክንውን`,
      `${qB} ዕቅድ`,
      `${qB} ክንውን`,
      'ማብራሪያ'
    ]);
  } else {
    const qLabel =
      period === 'q1'
        ? '1ኛ ሩብ'
        : period === 'q2'
        ? '2ኛ ሩብ'
        : period === 'q3'
        ? '3ኛ ሩብ'
        : '4ኛ ሩብ';
    aoa.push([
      'ተ.ቁ',
      'የሚከናወኑ ተግባራት',
      'መለኪያ',
      'የዓመቱ ግብ',
      'የዘርፉ ዓመታዊ ዕቅድ',
      'የዓመቱ (%)',
      `${qLabel} ዕቅድ`,
      `${qLabel} ክንውን`,
      `${qLabel} (%)`,
      'ማብራሪያ'
    ]);
  }

  rows.forEach((r) => {
    if (period === 'year') {
      aoa.push([
        r.code,
        r.task,
        r.unit,
        r.annualGoalNum,
        r.annualPlanNum,
        r.annualExecNum,
        r.annualPct !== null ? `${r.annualPct}%` : '—',
        r.h1PlanNum,
        r.h1ExecNum,
        r.h1Pct !== null ? `${r.h1Pct}%` : '—',
        r.h2PlanNum,
        r.h2ExecNum,
        r.h2Pct !== null ? `${r.h2Pct}%` : '—',
        r.q1PlanNum,
        r.q1ExecNum,
        r.q2PlanNum,
        r.q2ExecNum,
        r.q3PlanNum,
        r.q3ExecNum,
        r.q4PlanNum,
        r.q4ExecNum,
        r.remarks
      ]);
    } else if (period === 'h1') {
      aoa.push([
        r.code,
        r.task,
        r.unit,
        r.annualGoalNum,
        r.h1PlanNum,
        r.h1ExecNum,
        r.h1Pct !== null ? `${r.h1Pct}%` : '—',
        r.q1PlanNum,
        r.q1ExecNum,
        r.q2PlanNum,
        r.q2ExecNum,
        r.remarks
      ]);
    } else if (period === 'h2') {
      aoa.push([
        r.code,
        r.task,
        r.unit,
        r.annualGoalNum,
        r.h2PlanNum,
        r.h2ExecNum,
        r.h2Pct !== null ? `${r.h2Pct}%` : '—',
        r.q3PlanNum,
        r.q3ExecNum,
        r.q4PlanNum,
        r.q4ExecNum,
        r.remarks
      ]);
    } else {
      const qPlan =
        period === 'q1'
          ? r.q1PlanNum
          : period === 'q2'
          ? r.q2PlanNum
          : period === 'q3'
          ? r.q3PlanNum
          : r.q4PlanNum;
      const qExec =
        period === 'q1'
          ? r.q1ExecNum
          : period === 'q2'
          ? r.q2ExecNum
          : period === 'q3'
          ? r.q3ExecNum
          : r.q4ExecNum;
      const qPct =
        period === 'q1'
          ? r.q1Pct
          : period === 'q2'
          ? r.q2Pct
          : period === 'q3'
          ? r.q3Pct
          : r.q4Pct;
      aoa.push([
        r.code,
        r.task,
        r.unit,
        r.annualGoalNum,
        r.annualPlanNum,
        r.annualPct !== null ? `${r.annualPct}%` : '—',
        qPlan,
        qExec,
        qPct !== null ? `${qPct}%` : '—',
        r.remarks
      ]);
    }
  });

  aoa.push([]);
  aoa.push([
    'የዘርፉ አስተባባሪ/ኃላፊ፦',
    agreementData.signOff?.leaderName || '______________',
    'ፊርማ፦',
    agreementData.signOff?.leaderSignature || '______________',
    'ቀን፦',
    agreementData.signOff?.leaderDate || '______________'
  ]);
  aoa.push([
    'መንፈሳዊ ዘርፍ፦',
    agreementData.signOff?.spiritualName || '______________',
    'ፊርማ፦',
    agreementData.signOff?.spiritualSignature || '______________',
    'ቀን፦',
    agreementData.signOff?.spiritualDate || '______________'
  ]);
  aoa.push([
    'አስተዳደርና ፋይናንስ ዘርፍ፦',
    agreementData.signOff?.adminName || '______________',
    'ፊርማ፦',
    agreementData.signOff?.adminSignature || '______________',
    'ቀን፦',
    agreementData.signOff?.adminDate || '______________'
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'የዘርፍ_ግብ_ስምምነት');
  XLSX.writeFile(wb, `የዘርፍ_ግብ_ስምምነት_${unitLabel}_${year}.xlsx`);
};

export const exportAllSectorsPerformanceExcel = (params: {
  year: string;
  summaries: SectorAgreementPeriodSummary[];
}) => {
  const { year, summaries } = params;
  const aoa: (string | number)[][] = [
    [`ወንጌላዊ እና መጋቢ የተመደቡባቸው ዘርፎች የ${year} ዓ.ም የግብ ስምምነትና አፈጻጸም ማጠቃለያ`],
    [],
    [
      'ኮድ',
      'ዘርፍ / ክፍል',
      'ኃላፊ / አስተባባሪ',
      'የዕቅድ ተግባራት ብዛት',
      'የዓመቱ ግብ ድምር',
      'የዓመቱ ክንውን ድምር',
      'የዓመቱ (%)',
      '1ኛ ግማሽ (%)',
      '2ኛ ግማሽ (%)',
      '1ኛ ሩብ (%)',
      '2ኛ ሩብ (%)',
      '3ኛ ሩብ (%)',
      '4ኛ ሩብ (%)',
      'ፊርማዎች (ከ3)'
    ],
    ...summaries.map((s) => [
      s.unitCode,
      s.unitName,
      s.leaderName || '—',
      s.planCount,
      s.totalAnnualGoal,
      s.totalAnnualExec,
      `${s.annualAvgPct}%`,
      `${s.h1AvgPct}%`,
      `${s.h2AvgPct}%`,
      `${s.q1AvgPct}%`,
      `${s.q2AvgPct}%`,
      `${s.q3AvgPct}%`,
      `${s.q4AvgPct}%`,
      `${s.signOffCount}/3`
    ])
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'የዘርፎች_ማጠቃለያ');
  XLSX.writeFile(wb, `የሁሉም_ዘርፎች_ግብ_ስምምነት_ማጠቃለያ_${year}.xlsx`);
};
