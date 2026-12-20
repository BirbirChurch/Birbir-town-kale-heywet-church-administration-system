import {
  AnnualPlanItem,
  AppData,
  DepartmentWorkspaceData,
  OrgUnitId,
  Role,
  Teacher
} from '../types';
import { CHURCH_ORG_UNITS, getOrgUnitById } from '../constants/churchStructure';
import { mapToOfficialChapel, normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { transliterateAmharicToEnglish } from './amharicTransliterator';
import { buildUpperStructureReports } from './bibleSchoolUpperStructureSplit';

export type AiSearchCategory =
  | 'member'
  | 'child'
  | 'student'
  | 'leader'
  | 'teacher'
  | 'plan'
  | 'activity'
  | 'finance'
  | 'letter'
  | 'submission'
  | 'announcement'
  | 'hr'
  | 'asset'
  | 'bible_school'
  | 'bible_school_teacher'
  | 'bible_school_course'
  | 'bible_school_grade'
  | 'bible_school_payment'
  | 'evangelism'
  | 'compassion'
  | 'security'
  | 'unit';

export type AiSearchNavTarget =
  | { kind: 'unit'; unitId: OrgUnitId }
  | {
      kind: 'admin_view';
      view:
        | 'adminOverview'
        | 'churchOverviewStatsTab'
        | 'familyDirectoryTab'
        | 'planDispatchTab'
        | 'securityMonitorTab'
        | 'sectorGuidelinesFolderTab'
        | 'pinManageTab'
        | 'communityHubTab';
    }
  | { kind: 'family'; familyKey: string }
  | { kind: 'community_feed' }
  | { kind: 'children_portal'; subTab?: string }
  | { kind: 'youth_portal'; subTab?: string }
  | { kind: 'chapels_portal'; chapelName?: string; subTab?: string };

export interface AiSearchScopeInput {
  currentUserRole: Role | null;
  loggedInUnit: OrgUnitId | null;
  loggedInChapel: string | null;
  loggedInTeacher: Teacher | null;
}

export interface AiSearchScopeDescriptor {
  role: Role;
  isFullAdmin: boolean;
  canViewAllUnits: boolean;
  allowedUnitIds: OrgUnitId[];
  restrictedChapel: string | null;
  restrictedClass: string | null;
  canViewChurchMembers: boolean;
  memberFilter: 'all' | 'chapel' | 'youth' | 'women' | 'men' | 'none';
  canViewChurchChildren: boolean;
  canViewSundaySchool: boolean;
  canViewOfficialLetters: boolean;
  canViewSecurity: boolean;
  labelAm: string;
  labelEn: string;
  badgeAm: string;
  badgeEn: string;
  starterPromptsAm: string[];
  starterPromptsEn: string[];
}

export interface AiSearchRecord {
  id: string;
  category: AiSearchCategory;
  categoryLabelAm: string;
  categoryLabelEn: string;
  title: string;
  subtitle: string;
  details: string;
  unitId?: OrgUnitId;
  chapel?: string;
  className?: string;
  amount?: number;
  navTarget?: AiSearchNavTarget;
  /** Compact search index string (client-only, never sent to server). */
  _normBlob: string;
  /** Normalized title string for exact ranking. */
  _normTitle: string;
  /** Lazy Latin transliteration cache for English searches against Amharic names. */
  _latinBlob?: string;
}

export interface AiSearchClientPayloadItem {
  id: string;
  category: AiSearchCategory;
  title: string;
  subtitle: string;
  details: string;
  unitId?: string;
  chapel?: string;
  className?: string;
}

export interface AiSearchHighlight {
  label: string;
  value: string;
}

export interface AiSearchApiResponse {
  ok: boolean;
  answer?: string;
  highlights?: AiSearchHighlight[];
  matchedIds?: string[];
  followUpSuggestions?: string[];
  error?: string;
  source?: 'gemini' | 'unavailable' | 'error';
}

export interface BuiltScopedIndex {
  scope: AiSearchScopeDescriptor;
  records: AiSearchRecord[];
  summaryText: string;
  stats: Array<{ labelAm: string; labelEn: string; value: string }>;
}

export interface RankedSearchResult {
  matches: AiSearchRecord[];
  totalCount: number;
  isFullListQuery: boolean;
  detectedUnitIds: OrgUnitId[];
  detectedCategories: AiSearchCategory[];
  completeListText: string;
}

const ALL_UNIT_IDS: OrgUnitId[] = CHURCH_ORG_UNITS.map((u) => u.id);

function cleanStr(v: unknown, maxLen = 220): string {
  if (v === undefined || v === null) return '';
  return String(v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sumMonthly(monthly?: Record<string, number | string>): number {
  if (!monthly || typeof monthly !== 'object') return 0;
  let total = 0;
  for (const val of Object.values(monthly)) {
    const n = Number(val) || 0;
    if (n > 0) total += n;
  }
  return total;
}

function getPlanDone(p: AnnualPlanItem): number {
  return (
    (Number(p.q1Done) || 0) +
    (Number(p.q2Done) || 0) +
    (Number(p.q3Done) || 0) +
    (Number(p.q4Done) || 0)
  );
}

function isAgeInRange(ageRaw: number | string | undefined, min: number, max: number): boolean {
  const n = typeof ageRaw === 'number' ? ageRaw : parseFloat(String(ageRaw || ''));
  if (!Number.isFinite(n)) return false;
  return n >= min && n <= max;
}

function getEffectiveRoleUnit(scope: AiSearchScopeInput): OrgUnitId | null {
  if (scope.currentUserRole === 'children_coordinator' || scope.currentUserRole === 'teacher') {
    return 'children_ministry';
  }
  if (scope.currentUserRole === 'youth_coordinator') {
    return 'youth_ministry';
  }
  return scope.loggedInUnit;
}

export function describeUserSearchScope(scope: AiSearchScopeInput): AiSearchScopeDescriptor {
  const role: Role = scope.currentUserRole || 'teacher';
  const effectiveUnit = getEffectiveRoleUnit(scope);
  const restrictedChapel = scope.loggedInChapel
    ? mapToOfficialChapel(scope.loggedInChapel)
    : null;
  const restrictedClass =
    role === 'teacher' ? cleanStr(scope.loggedInTeacher?.assignedClass, 80) || null : null;

  if (role === 'admin') {
    return {
      role,
      isFullAdmin: true,
      canViewAllUnits: true,
      allowedUnitIds: ALL_UNIT_IDS,
      restrictedChapel: null,
      restrictedClass: null,
      canViewChurchMembers: true,
      memberFilter: 'all',
      canViewChurchChildren: true,
      canViewSundaySchool: true,
      canViewOfficialLetters: true,
      canViewSecurity: true,
      labelAm: 'ዋና አዲሚን — ሙሉ የቤተክርስቲያን መረጃ ፍለጋ',
      labelEn: 'Super Admin — Full System AI Search',
      badgeAm: 'ሙሉ ፍቃድ',
      badgeEn: 'Full Access',
      starterPromptsAm: [
        'የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን ስም ዝርዝር አምጣልኝ',
        'የቤተክርስቲያን ጠቅላላ አባላትና ገቢ/ወጪ ማጠቃለያ ስጠኝ',
        'የሽማግሌዎች ጉባኤ አባላትና መሪዎች ሙሉ ዝርዝር አሳይ',
        'የመጽሐፍ ቅዱስ ትምህርት ቤት የላይኛው መዋቅር ክፍፍል ስንት ነው?'
      ],
      starterPromptsEn: [
        'List all Bible School teachers',
        'Summarize total church members and income/expense',
        'Show full list of Elders Council members and leaders',
        'What is the Bible School upper-structure split summary?'
      ]
    };
  }

  if (restrictedChapel) {
    return {
      role,
      isFullAdmin: false,
      canViewAllUnits: false,
      allowedUnitIds: [],
      restrictedChapel,
      restrictedClass: null,
      canViewChurchMembers: true,
      memberFilter: 'chapel',
      canViewChurchChildren: true,
      canViewSundaySchool: true,
      canViewOfficialLetters: false,
      canViewSecurity: false,
      labelAm: `${restrictedChapel} — በቻፕልዎ ሥር ያለ መረጃ ብቻ`,
      labelEn: `${restrictedChapel} — Chapel-Scoped Data Only`,
      badgeAm: 'የቻፕል ፍቃድ',
      badgeEn: 'Chapel Scope',
      starterPromptsAm: [
        `የ${restrictedChapel} መሪዎች ሙሉ ስም ዝርዝር አምጣልኝ`,
        `በ${restrictedChapel} ስንት አባላትና ልጆች አሉ?`,
        `የ${restrictedChapel} የዕቅድ አፈጻጸም ማጠቃለያ ስጠኝ`,
        `በ${restrictedChapel} ስር ያሉ የሰንበት ተማሪዎችን ዝርዝር አሳይ`
      ],
      starterPromptsEn: [
        `List all leaders of ${restrictedChapel}`,
        `How many members and children are in ${restrictedChapel}?`,
        `Summarize ${restrictedChapel} plan execution`,
        `List Sunday school students in ${restrictedChapel}`
      ]
    };
  }

  if (role === 'teacher') {
    return {
      role,
      isFullAdmin: false,
      canViewAllUnits: false,
      allowedUnitIds: ['children_ministry'],
      restrictedChapel: null,
      restrictedClass,
      canViewChurchMembers: false,
      memberFilter: 'none',
      canViewChurchChildren: false,
      canViewSundaySchool: true,
      canViewOfficialLetters: false,
      canViewSecurity: false,
      labelAm: restrictedClass
        ? `መምህር — ${restrictedClass} ክፍል ብቻ`
        : 'መምህር — የራስዎ ክፍል ብቻ',
      labelEn: restrictedClass
        ? `Teacher — ${restrictedClass} Class Only`
        : 'Teacher — Assigned Class Only',
      badgeAm: 'የክፍል ፍቃድ',
      badgeEn: 'Class Scope',
      starterPromptsAm: [
        restrictedClass ? `የ${restrictedClass} ተማሪዎች ሙሉ ስም ዝርዝር አምጣልኝ` : 'የተማሪዎች ሙሉ ስም ዝርዝር አምጣልኝ',
        'ከፍተኛ ውጤት ያመጡ ተማሪዎች እነማን ናቸው?',
        'የቀሩ ተማሪዎች ሙሉ መዝገብ አሳይ',
        'አዳዲስ ማስታወቂያዎች ምን አሉ?'
      ],
      starterPromptsEn: [
        'Show full student list for my class',
        'Who are the top scoring students?',
        'Show absentee records for my class',
        'Any recent church announcements?'
      ]
    };
  }

  if (role === 'children_coordinator') {
    return {
      role,
      isFullAdmin: false,
      canViewAllUnits: false,
      allowedUnitIds: ['children_ministry'],
      restrictedChapel: null,
      restrictedClass: null,
      canViewChurchMembers: false,
      memberFilter: 'none',
      canViewChurchChildren: true,
      canViewSundaySchool: true,
      canViewOfficialLetters: false,
      canViewSecurity: false,
      labelAm: 'የልጆች አገልግሎት አስተባባሪ — የልጆች ዘርፍ መረጃ ብቻ',
      labelEn: 'Children Coordinator — Children Ministry Only',
      badgeAm: 'የልጆች ዘርፍ',
      badgeEn: 'Children Scope',
      starterPromptsAm: [
        'የሰንበት ትምህርት ቤት መምህራን ሙሉ ስም ዝርዝር አምጣልኝ',
        'የልጆች አገልግሎት ዕቅድ አፈጻጸም ስንት ነው?',
        'ከ0-14 ዓመት የተመዘገቡ ልጆች ስንት ናቸው?',
        'የልጆች ወንጌልና ርኅራሄ አገልግሎት ማጠቃለያ ስጠኝ'
      ],
      starterPromptsEn: [
        'List all Sunday school teachers',
        'Children ministry plan execution summary',
        'How many registered children aged 0-14?',
        'Summarize children evangelism and compassion'
      ]
    };
  }

  if (role === 'youth_coordinator' || effectiveUnit === 'youth_ministry') {
    return {
      role,
      isFullAdmin: false,
      canViewAllUnits: false,
      allowedUnitIds: ['youth_ministry'],
      restrictedChapel: null,
      restrictedClass: null,
      canViewChurchMembers: true,
      memberFilter: 'youth',
      canViewChurchChildren: false,
      canViewSundaySchool: false,
      canViewOfficialLetters: false,
      canViewSecurity: false,
      labelAm: 'የወጣቶች አገልግሎት — የወጣቶች ዘርፍ መረጃ ብቻ',
      labelEn: 'Youth Ministry — Youth Scope Only',
      badgeAm: 'የወጣቶች ዘርፍ',
      badgeEn: 'Youth Scope',
      starterPromptsAm: [
        'የወጣቶች መዘምራን ሙሉ ስም ዝርዝር አምጣልኝ',
        'የወጣቶች ዕቅድ አፈጻጸም ማጠቃለያ ስጠኝ',
        'የወጣቶች ገቢ እና ወጪ ስንት ነው?',
        'የወጣቶች መሪዎች ሙሉ ዝርዝር አሳይ'
      ],
      starterPromptsEn: [
        'List all youth choir members',
        'Summarize youth ministry plan execution',
        'Youth ministry income and expense totals',
        'List all youth ministry leaders'
      ]
    };
  }

  // Unit Leaders (hierarchical mirroring App.tsx canNavigateToUnit)
  const unitId: OrgUnitId = effectiveUnit || 'office';
  const unitDef = getOrgUnitById(unitId);
  const unitLabelAm = unitDef?.name || 'የተፈቀደው ዘርፍ';

  let allowedUnitIds: OrgUnitId[] = [unitId];
  let canViewAllUnits = false;
  let canViewChurchMembers = false;
  let memberFilter: AiSearchScopeDescriptor['memberFilter'] = 'none';
  let canViewChurchChildren = false;
  let canViewSundaySchool = false;
  let canViewOfficialLetters = false;
  let scopeNoteAm = `በ${unitLabelAm} ሥር ያለ መረጃ ብቻ`;
  let scopeNoteEn = `${unitLabelAm} — Scoped Only`;

  if (unitId === 'general_assembly') {
    allowedUnitIds = ALL_UNIT_IDS;
    canViewAllUnits = true;
    canViewChurchMembers = true;
    memberFilter = 'all';
    canViewChurchChildren = true;
    canViewSundaySchool = true;
    canViewOfficialLetters = true;
    scopeNoteAm = 'ጠቅላላ ጉባኤ — ከደህንነት/PIN በስተቀር ሁሉም ዘርፎች';
    scopeNoteEn = 'General Assembly — All Units (excluding Security/PINs)';
  } else if (unitId === 'elders_council') {
    allowedUnitIds = ALL_UNIT_IDS.filter((id) => id !== 'general_assembly' && id !== 'auditor');
    canViewChurchMembers = true;
    memberFilter = 'all';
    canViewChurchChildren = true;
    canViewSundaySchool = true;
    canViewOfficialLetters = true;
    scopeNoteAm = 'የሽማግሌዎች ጉባኤ — በሥሩ ያሉ ሁሉም ዘርፎች';
    scopeNoteEn = 'Elders Council — All Subordinate Units';
  } else if (unitId === 'office') {
    allowedUnitIds = ['office', 'holistic_community', 'development', 'admin_finance'];
    canViewChurchMembers = true;
    memberFilter = 'all';
    canViewChurchChildren = true;
    canViewOfficialLetters = true;
    scopeNoteAm = 'ጽሕፈት ቤት — ጽ/ቤት፣ ማሕበረሰብ፣ ልማትና አስተዳደር/ፋይናንስ';
    scopeNoteEn = 'Office — Office, Holistic, Development & Admin/Finance';
  } else if (unitId === 'holistic_community') {
    allowedUnitIds = ['holistic_community', 'development'];
    scopeNoteAm = 'ሁለንተናዊ ማሕበረሰብ — እና የልማት ዘርፍ ብቻ';
    scopeNoteEn = 'Holistic Community & Development Only';
  } else if (unitId === 'spiritual_council') {
    const childUnits = CHURCH_ORG_UNITS.filter((u) => u.parentId === 'spiritual_council').map(
      (u) => u.id
    );
    allowedUnitIds = ['spiritual_council', ...childUnits];
    canViewChurchChildren = true;
    canViewSundaySchool = true;
    canViewChurchMembers = true;
    memberFilter = 'all';
    scopeNoteAm = 'የመንፈሳዊ ዘርፍ ጉባኤ — በሥሩ ያሉ ሁሉም መንፈሳዊ ዘርፎች';
    scopeNoteEn = 'Spiritual Council — All Spiritual Units';
  } else if (unitId === 'women_ministry' || unitId === 'women_fellowship') {
    canViewChurchMembers = true;
    memberFilter = 'women';
  } else if (unitId === 'men_fellowship') {
    canViewChurchMembers = true;
    memberFilter = 'men';
  } else if (unitId === 'chapels_dept') {
    canViewChurchMembers = true;
    memberFilter = 'all';
    canViewChurchChildren = true;
    canViewSundaySchool = true;
  } else if (unitId === 'children_ministry') {
    canViewChurchChildren = true;
    canViewSundaySchool = true;
  } else if (unitId === 'admin_finance') {
    canViewOfficialLetters = true;
  }

  const starterPromptsAm =
    unitId === 'bible_school'
      ? [
          'የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን ስም ዝርዝር አምጣልኝ',
          'የመጽሐፍ ቅዱስ ት/ቤት ተማሪዎች ሙሉ ስም ዝርዝር አሳይ',
          'የላይኛው መዋቅር ክፍፍል (የተማሪ ትምህርት ክፍያ ብቻ) ስንት ነው?',
          'የመጽሐፍ ቅዱስ ት/ቤት ኮርሶች ሙሉ ዝርዝር አምጣልኝ'
        ]
      : unitId === 'admin_finance'
      ? [
          'የሰው ኃይል (HR) ሠራተኞች ሙሉ ስም ዝርዝር አምጣልኝ',
          'የቤተክርስቲያን ንብረቶች ሙሉ ዝርዝር ስጠኝ',
          'የአስተዳደርና ፋይናንስ ገቢ/ወጪ ማጠቃለያ ስጠኝ',
          'ያልተመለሱ ሪፖርቶችና ደብዳቤዎች ምን አሉ?'
        ]
      : [
          `የ${unitLabelAm} መሪዎችና አባላት ሙሉ ስም ዝርዝር አምጣልኝ`,
          `የ${unitLabelAm} የዕቅድ አፈጻጸም ማጠቃለያ ስጠኝ`,
          `በ${unitLabelAm} ሥር ያሉ ገቢና ወጪዎች ስንት ናቸው?`,
          'የቀረቡ ሪፖርቶችና አዳዲስ ማስታወቂያዎች ምን አሉ?'
        ];

  const starterPromptsEn =
    unitId === 'bible_school'
      ? [
          'List all Bible School teachers',
          'List all Bible School students',
          'Show upper-structure split summary (tuition only)',
          'List all Bible School courses'
        ]
      : [
          'List all leaders and members in my scope',
          'Summarize plan execution for allowed scope',
          'Total income and expenses in my scope',
          'Any pending submissions or recent notices?'
        ];

  return {
    role,
    isFullAdmin: false,
    canViewAllUnits,
    allowedUnitIds,
    restrictedChapel: null,
    restrictedClass: null,
    canViewChurchMembers,
    memberFilter,
    canViewChurchChildren,
    canViewSundaySchool,
    canViewOfficialLetters,
    canViewSecurity: false,
    labelAm: scopeNoteAm,
    labelEn: scopeNoteEn,
    badgeAm: allowedUnitIds.length > 1 ? `${allowedUnitIds.length} ዘርፎች` : 'የዘርፍ ፍቃድ',
    badgeEn: allowedUnitIds.length > 1 ? `${allowedUnitIds.length} Units` : 'Unit Scope',
    starterPromptsAm,
    starterPromptsEn
  };
}

function makeRecord(
  input: Omit<AiSearchRecord, '_normBlob' | '_normTitle' | '_latinBlob'>
): AiSearchRecord {
  const joined = [
    input.categoryLabelAm,
    input.categoryLabelEn,
    input.title,
    input.subtitle,
    input.details,
    input.chapel || '',
    input.className || ''
  ]
    .filter(Boolean)
    .join(' ');
  return {
    ...input,
    _normTitle: normalizeAmharicSearchText(input.title),
    _normBlob: normalizeAmharicSearchText(joined)
  };
}

function getUnitNavTarget(unitId: OrgUnitId): AiSearchNavTarget {
  if (unitId === 'children_ministry') return { kind: 'children_portal' };
  if (unitId === 'youth_ministry') return { kind: 'youth_portal' };
  if (unitId === 'chapels_dept') return { kind: 'chapels_portal' };
  return { kind: 'unit', unitId };
}

export function buildScopedSearchIndex(
  appData: AppData,
  scopeInput: AiSearchScopeInput,
  activeYear: string
): BuiltScopedIndex {
  const scope = describeUserSearchScope(scopeInput);
  const records: AiSearchRecord[] = [];
  const allowedSet = new Set<OrgUnitId>(scope.allowedUnitIds);
  const deptMap = appData.departmentData || {};
  const officialChapel = scope.restrictedChapel;

  const summaryLines: string[] = [];
  const stats: Array<{ labelAm: string; labelEn: string; value: string }> = [];
  summaryLines.push(`SCOPE: ${scope.labelAm} (${scope.labelEn}) | Active Year: ${activeYear}`);

  // 1. Church-wide announcements
  const announcements = appData.announcements || [];
  announcements.forEach((ann) => {
    records.push(
      makeRecord({
        id: `ann_${ann.id}`,
        category: 'announcement',
        categoryLabelAm: 'ማስታወቂያ',
        categoryLabelEn: 'Announcement',
        title: cleanStr(ann.title, 140),
        subtitle: `${cleanStr(ann.postedBy, 60)}${ann.category ? ` · ${ann.category}` : ''}`,
        details: cleanStr(ann.body, 220),
        navTarget: { kind: 'community_feed' }
      })
    );
  });
  if (announcements.length > 0) {
    summaryLines.push(`Announcements: ${announcements.length}`);
  }

  // 2. Scoped Org Units (ALL records indexed)
  let totalPlanTarget = 0;
  let totalPlanDone = 0;
  let totalIncome = 0;
  let totalExpense = 0;
  let totalLeadersCount = 0;

  const pushPlan = (
    id: string,
    unitId: OrgUnitId | undefined,
    unitName: string,
    p: AnnualPlanItem,
    chapelName?: string
  ) => {
    const target = Number(p.yearPlan) || 0;
    const done = getPlanDone(p);
    const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
    totalPlanTarget += target;
    totalPlanDone += done;
    records.push(
      makeRecord({
        id,
        category: 'plan',
        categoryLabelAm: 'ዕቅድና ክንውን',
        categoryLabelEn: 'Plan & Execution',
        title: cleanStr(p.task || 'ዕቅድ', 140),
        subtitle: `${chapelName ? `${chapelName} · ` : ''}${unitName} · ${done.toLocaleString()}/${target.toLocaleString()} (${pct}%)`,
        details: cleanStr(
          `መለኪያ: ${p.unit || '-'} | ሩብ1: ${p.q1Done || 0}/${p.q1Plan || 0} | ሩብ2: ${p.q2Done || 0}/${p.q2Plan || 0} | ሩብ3: ${p.q3Done || 0}/${p.q3Plan || 0} | ሩብ4: ${p.q4Done || 0}/${p.q4Plan || 0} | ኃላፊ: ${p.role || '-'} ${p.remarks ? `| ${p.remarks}` : ''}`,
          260
        ),
        unitId,
        chapel: chapelName,
        navTarget: chapelName
          ? { kind: 'chapels_portal', chapelName, subTab: 'plans' }
          : unitId
          ? getUnitNavTarget(unitId)
          : undefined
      })
    );
  };

  if (officialChapel) {
    const chapelWs = deptMap.chapels_dept;
    const cPlans = chapelWs?.chapelPlans?.[officialChapel] || [];
    cPlans.forEach((p, idx) =>
      pushPlan(`cplan_${officialChapel}_${p.id || idx}`, 'chapels_dept', officialChapel, p, officialChapel)
    );

    const cLeaders = (chapelWs?.chapelLeaders || []).filter(
      (l) => mapToOfficialChapel(l.chapel || '') === officialChapel
    );
    totalLeadersCount += cLeaders.length;
    cLeaders.forEach((l, idx) => {
      records.push(
        makeRecord({
          id: `cleader_${l.id || idx}`,
          category: 'leader',
          categoryLabelAm: 'የቻፕል መሪ',
          categoryLabelEn: 'Chapel Leader',
          title: cleanStr(l.name, 100),
          subtitle: `${officialChapel} · ${cleanStr(l.roleTitle || l.category || 'መሪ', 80)}`,
          details: cleanStr(`ስልክ: ${l.phone || '-'} | ሁኔታ: ${l.status || '-'} | ${l.notes || ''}`, 200),
          unitId: 'chapels_dept',
          chapel: officialChapel,
          navTarget: { kind: 'chapels_portal', chapelName: officialChapel, subTab: 'leaders' }
        })
      );
    });
  } else if (scope.role !== 'teacher') {
    for (const u of CHURCH_ORG_UNITS) {
      if (!allowedSet.has(u.id)) continue;
      const ws: DepartmentWorkspaceData | undefined = deptMap[u.id];

      records.push(
        makeRecord({
          id: `unit_${u.id}`,
          category: 'unit',
          categoryLabelAm: 'ዘርፍ / መምሪያ',
          categoryLabelEn: 'Ministry Unit',
          title: `[${u.code}] ${u.name}`,
          subtitle: cleanStr(u.shortDesc || 'የቤተክርስቲያን መዋቅር ዘርፍ', 120),
          details: `ኮድ: ${u.code} | ${u.supportsFinance ? 'ፋይናንስ አለው' : ''} | አባላት: ${(ws?.members || []).length} | መሪዎች: ${(ws?.leaders || []).length} | ዕቅዶች: ${(ws?.plans || []).length}`,
          unitId: u.id,
          navTarget: getUnitNavTarget(u.id)
        })
      );

      if (!ws) continue;

      if (u.id === 'children_ministry' && Array.isArray(appData.plans)) {
        appData.plans.forEach((p, idx) =>
          pushPlan(`ch_plan_${p.id || idx}`, u.id, u.name, p)
        );
      }
      if (u.id === 'chapels_dept' && ws.chapelPlans) {
        Object.entries(ws.chapelPlans).forEach(([cName, list]) => {
          (list || []).forEach((p, idx) =>
            pushPlan(`cp_${cName}_${p.id || idx}`, u.id, `${u.name} (${cName})`, p, cName)
          );
        });
      }
      (ws.plans || []).forEach((p, idx) =>
        pushPlan(`plan_${u.id}_${p.id || idx}`, u.id, u.name, p)
      );

      // Activities
      (ws.activities || []).forEach((a, idx) => {
        records.push(
          makeRecord({
            id: `act_${u.id}_${a.id || idx}`,
            category: 'activity',
            categoryLabelAm: 'ተግባር',
            categoryLabelEn: 'Activity',
            title: cleanStr(a.title || 'ተግባር', 120),
            subtitle: `${u.name} · ${cleanStr(a.date || '-', 40)} · ${cleanStr(a.status || '', 40)}`,
            details: cleanStr(
              `ተሳታፊ: ${a.participantsCount || 0} | ቦታ: ${a.locationOrGroup || '-'} | ${a.summary || ''}`,
              240
            ),
            unitId: u.id,
            navTarget: getUnitNavTarget(u.id)
          })
        );
      });

      // Finances
      (ws.finances || []).forEach((f, idx) => {
        const amt = Number(f.amount) || 0;
        const isInc = f.type === 'ገቢ';
        if (isInc) totalIncome += amt;
        else if (f.type === 'ወጪ') totalExpense += amt;
        records.push(
          makeRecord({
            id: `fin_${u.id}_${f.id || idx}`,
            category: 'finance',
            categoryLabelAm: isInc ? 'ገቢ' : 'ወጪ',
            categoryLabelEn: isInc ? 'Income' : 'Expense',
            title: `${cleanStr(f.type, 20)}: ${amt.toLocaleString()} ብር — ${cleanStr(f.category || '', 70)}`,
            subtitle: `${u.name} · ${cleanStr(f.date || '-', 40)}`,
            details: cleanStr(`${f.description || ''} | ${f.receiptOrRef || ''}`, 220),
            unitId: u.id,
            amount: amt,
            navTarget: getUnitNavTarget(u.id)
          })
        );
      });

      // Unit Leaders
      (ws.leaders || []).forEach((l, idx) => {
        totalLeadersCount += 1;
        records.push(
          makeRecord({
            id: `ldr_${u.id}_${l.id || idx}`,
            category: 'leader',
            categoryLabelAm: 'መሪ',
            categoryLabelEn: 'Leader',
            title: cleanStr(l.name, 100),
            subtitle: `${u.name} · ${cleanStr(l.roleTitle || 'መሪ', 80)}`,
            details: cleanStr(`ስልክ: ${l.phone || '-'} | ሁኔታ: ${l.status || '-'} | ${l.notes || ''}`, 200),
            unitId: u.id,
            navTarget: getUnitNavTarget(u.id)
          })
        );
      });

      // Historical Leaders
      (ws.historicalLeaders || []).forEach((hl, idx) => {
        records.push(
          makeRecord({
            id: `hldr_${u.id}_${hl.id || idx}`,
            category: 'leader',
            categoryLabelAm: 'የቀድሞ መሪ',
            categoryLabelEn: 'Historical Leader',
            title: cleanStr(hl.name, 100),
            subtitle: `${cleanStr(hl.sectorName || u.name, 70)} · ${cleanStr(hl.responsibility || '', 70)} (${hl.serviceYear || '-'})`,
            details: cleanStr(`ስልክ: ${hl.phone || '-'} | ቻፕል: ${hl.chapelName || '-'} | ሁኔታ: ${hl.status || '-'}`, 200),
            unitId: u.id,
            chapel: hl.chapelName,
            navTarget: getUnitNavTarget(u.id)
          })
        );
      });

      // Spiritual Movements
      (ws.spiritualMovements || []).forEach((mv, idx) => {
        records.push(
          makeRecord({
            id: `smv_${u.id}_${mv.id || idx}`,
            category: 'activity',
            categoryLabelAm: 'የአባላት እንቅስቃሴ',
            categoryLabelEn: 'Member Movement',
            title: cleanStr(mv.personName, 100),
            subtitle: `${u.name} · ${cleanStr(mv.category || '', 40)} · ${cleanStr(mv.eventDate || '-', 30)}`,
            details: cleanStr(`ቻፕል: ${mv.chapel || '-'} | ስልክ: ${mv.phone || '-'} | ቤተክርስቲያን: ${mv.churchName || '-'} | ባለቤት: ${mv.spouseName || '-'}`, 200),
            unitId: u.id,
            chapel: mv.chapel,
            navTarget: getUnitNavTarget(u.id)
          })
        );
      });

      // Chapel Leaders
      if (u.id === 'chapels_dept') {
        (ws.chapelLeaders || []).forEach((cl, idx) => {
          totalLeadersCount += 1;
          records.push(
            makeRecord({
              id: `cldr_${cl.id || idx}`,
              category: 'leader',
              categoryLabelAm: 'የቻፕል መሪ',
              categoryLabelEn: 'Chapel Leader',
              title: cleanStr(cl.name, 100),
              subtitle: `${cleanStr(cl.chapel || '-', 50)} · ${cleanStr(cl.roleTitle || cl.category || 'መሪ', 70)}`,
              details: cleanStr(`ስልክ: ${cl.phone || '-'} | ሁኔታ: ${cl.status || '-'}`, 180),
              unitId: 'chapels_dept',
              chapel: cl.chapel,
              navTarget: { kind: 'chapels_portal', chapelName: cl.chapel, subTab: 'leaders' }
            })
          );
        });
      }

      // Department members
      (ws.members || []).forEach((m, idx) => {
        records.push(
          makeRecord({
            id: `dm_${u.id}_${m.id || idx}`,
            category: 'member',
            categoryLabelAm: 'የዘርፍ አባል',
            categoryLabelEn: 'Unit Member',
            title: cleanStr(m.name, 100),
            subtitle: `${u.name} · ${cleanStr(m.roleOrClass || '', 70)}`,
            details: cleanStr(`ጾታ: ${m.gender || '-'} | ስልክ: ${m.phone || '-'} | ሁኔታ: ${m.status || '-'} | ${m.notes || ''}`, 220),
            unitId: u.id,
            navTarget: getUnitNavTarget(u.id)
          })
        );
      });

      // Expense order forms (generic per unit)
      (ws.expenseOrderForms || []).forEach((ef, idx) => {
        const sumBirr = (ef.rows || []).reduce((acc, r) => acc + (Number(r.birr) || 0), 0);
        records.push(
          makeRecord({
            id: `eof_${u.id}_${ef.id || idx}`,
            category: 'finance',
            categoryLabelAm: 'የወጪ ማዘዣ',
            categoryLabelEn: 'Expense Order',
            title: `ወጪ ማዘዣ ${cleanStr(ef.voucherNo || '', 40)}: ${sumBirr.toLocaleString()} ብር`,
            subtitle: `${u.name} · ${cleanStr(ef.voucherDate || ef.academicYear || '', 30)}`,
            details: cleanStr(ef.paymentReason || '', 200),
            unitId: u.id,
            amount: sumBirr,
            navTarget: getUnitNavTarget(u.id)
          })
        );
      });

      // Specialized: Admin HR & Assets
      if (u.id === 'admin_finance') {
        let payrollSum = 0;
        (ws.hrRecords || []).forEach((h, idx) => {
          const sal = Number(h.monthlySalary) || 0;
          payrollSum += sal;
          records.push(
            makeRecord({
              id: `hr_${h.id || idx}`,
              category: 'hr',
              categoryLabelAm: 'የሰው ኃይል (HR) ሠራተኛ',
              categoryLabelEn: 'HR Staff',
              title: cleanStr(h.name, 100),
              subtitle: `${cleanStr(h.roleTitle || '', 70)} · ${sal.toLocaleString()} ብር/ወር`,
              details: cleanStr(`ስልክ: ${h.phone || '-'} | ምድብ: ${h.category || '-'} | ዘርፍ: ${h.department || '-'} | ሁኔታ: ${h.status || '-'}`, 200),
              unitId: 'admin_finance',
              amount: sal,
              navTarget: { kind: 'unit', unitId: 'admin_finance' }
            })
          );
        });
        if ((ws.hrRecords || []).length > 0) {
          summaryLines.push(
            `Admin/Finance HR: ${(ws.hrRecords || []).length} staff, Total Monthly Payroll: ${payrollSum.toLocaleString()} ETB`
          );
        }
        (ws.assetRecords || []).forEach((a, idx) => {
          records.push(
            makeRecord({
              id: `ast_${a.id || idx}`,
              category: 'asset',
              categoryLabelAm: 'ንብረት',
              categoryLabelEn: 'Asset',
              title: cleanStr(a.name, 100),
              subtitle: `${cleanStr(a.category || '', 60)} · ብዛት: ${a.quantity || 1} · ${(Number(a.totalValue) || 0).toLocaleString()} ብር`,
              details: cleanStr(`ሁኔታ: ${a.conditionOrStatus || '-'} | ቦታ: ${a.location || '-'} | ኮድ: ${a.codeOrSerial || '-'}`, 200),
              unitId: 'admin_finance',
              navTarget: { kind: 'unit', unitId: 'admin_finance' }
            })
          );
        });
      }

      // Specialized: Youth Ministry
      if (u.id === 'youth_ministry') {
        const yChoir = ws.youthChoirMembers || [];
        const yWorship = ws.youthWorshipLeaders || [];
        const yDisc = ws.youthDiscipleshipMembers || [];
        yChoir.forEach((m, idx) =>
          records.push(
            makeRecord({
              id: `yc_${m.id || idx}`,
              category: 'member',
              categoryLabelAm: 'ወጣቶች መዘምራን',
              categoryLabelEn: 'Youth Choir',
              title: cleanStr(m.name, 100),
              subtitle: `ወጣቶች መዘምራን · ${cleanStr(m.group || '', 60)}`,
              details: cleanStr(`ስልክ: ${m.phone || '-'} | ጾታ: ${m.gender || '-'} | ዕድሜ: ${m.age || '-'}`, 180),
              unitId: 'youth_ministry',
              navTarget: { kind: 'youth_portal' }
            })
          )
        );
        yWorship.forEach((m, idx) =>
          records.push(
            makeRecord({
              id: `yw_${m.id || idx}`,
              category: 'leader',
              categoryLabelAm: 'የመዝሙር መሪ',
              categoryLabelEn: 'Worship Leader',
              title: cleanStr(m.name, 100),
              subtitle: `ወጣቶች · የመዝሙር መሪ ${m.group ? `(${m.group})` : ''}`,
              details: cleanStr(`ስልክ: ${m.phone || '-'} | ጾታ: ${m.gender || '-'}`, 160),
              unitId: 'youth_ministry',
              navTarget: { kind: 'youth_portal' }
            })
          )
        );
        yDisc.forEach((m, idx) =>
          records.push(
            makeRecord({
              id: `yd_${m.id || idx}`,
              category: 'member',
              categoryLabelAm: 'ወጣቶች ደቀመዛሙርት',
              categoryLabelEn: 'Youth Discipleship',
              title: cleanStr(m.name, 100),
              subtitle: `ወጣቶች · ${cleanStr(m.group || 'ደቀመዛሙርት', 60)}`,
              details: cleanStr(`ስልክ: ${m.phone || '-'} | ጾታ: ${m.gender || '-'}`, 160),
              unitId: 'youth_ministry',
              navTarget: { kind: 'youth_portal' }
            })
          )
        );
        if (yChoir.length || yWorship.length || yDisc.length) {
          summaryLines.push(
            `Youth Groups: Choir=${yChoir.length}, WorshipLeaders=${yWorship.length}, Discipleship=${yDisc.length}`
          );
        }
      }

      // Specialized: Evangelism
      if (u.id === 'evangelism') {
        let evPaySum = 0;
        (ws.evangelismPaymentRecords || []).forEach((r, idx) => {
          const paid = sumMonthly(r.monthlyPayments);
          evPaySum += paid;
          totalIncome += paid;
          records.push(
            makeRecord({
              id: `evp_${r.id || idx}`,
              category: 'evangelism',
              categoryLabelAm: 'የወንጌል ክፍያ',
              categoryLabelEn: 'Evangelism Payment',
              title: cleanStr(r.memberName, 100),
              subtitle: `${cleanStr(r.chapel || '-', 40)} · የተከፈለ: ${paid.toLocaleString()} ብር`,
              details: cleanStr(`ዓመታዊ ቃል: ${r.pledgedAmount || 0} ብር | ስልክ: ${r.phone || '-'}`, 180),
              unitId: 'evangelism',
              chapel: r.chapel,
              amount: paid,
              navTarget: { kind: 'unit', unitId: 'evangelism' }
            })
          );
        });
        const missList = ws.missionaryRecords || [];
        missList.forEach((m, idx) =>
          records.push(
            makeRecord({
              id: `mis_${m.id || idx}`,
              category: 'evangelism',
              categoryLabelAm: 'ሚስዮናዊ',
              categoryLabelEn: 'Missionary',
              title: cleanStr(m.name, 100),
              subtitle: `ቦታ: ${cleanStr(m.missionField || '-', 60)} · ${cleanStr(m.status || '', 30)}`,
              details: cleanStr(`ስልክ: ${m.phone || '-'} | ደመወዝ/ድጋፍ: ${m.monthlySupportAmount || 0} ብር | ክልል: ${m.scope || '-'}`, 200),
              unitId: 'evangelism',
              navTarget: { kind: 'unit', unitId: 'evangelism' }
            })
          )
        );
        (ws.missionaryReports || []).forEach((mr, idx) => {
          const w = (mr.q1.witnessed.male + mr.q1.witnessed.female) + (mr.q2.witnessed.male + mr.q2.witnessed.female) + (mr.q3.witnessed.male + mr.q3.witnessed.female) + (mr.q4.witnessed.male + mr.q4.witnessed.female);
          const sv = (mr.q1.saved.male + mr.q1.saved.female) + (mr.q2.saved.male + mr.q2.saved.female) + (mr.q3.saved.male + mr.q3.saved.female) + (mr.q4.saved.male + mr.q4.saved.female);
          records.push(
            makeRecord({
              id: `misr_${mr.id || idx}`,
              category: 'evangelism',
              categoryLabelAm: 'የሚስዮናዊ ሪፖርት',
              categoryLabelEn: 'Missionary Report',
              title: cleanStr(`${mr.missionaryName} (${mr.year})`, 100),
              subtitle: `ቦታ: ${cleanStr(mr.missionField || '-', 50)} · ምስክርነት: ${w} · የዳኑ: ${sv}`,
              details: cleanStr(mr.notes || '', 180),
              unitId: 'evangelism',
              navTarget: { kind: 'unit', unitId: 'evangelism' }
            })
          );
        });
        if (evPaySum > 0 || missList.length > 0) {
          summaryLines.push(
            `Evangelism: Missionaries=${missList.length}, Collected Payments=${evPaySum.toLocaleString()} ETB`
          );
        }
      }

      // Specialized: Bible School (DISTINCT categories for crystal-clear full-list queries!)
      if (u.id === 'bible_school') {
        const bsStudents = ws.bibleSchoolStudents || [];
        const bsTeachers = ws.bibleSchoolTeachers || [];
        const bsCourses = ws.bibleSchoolCourses || [];
        const bsGrades = ws.bibleSchoolGrades || [];
        const bsFeeDecs = ws.bibleSchoolFeeDecisions || [];
        const bsTeacherPays = ws.bibleSchoolTeacherPayments || [];
        const bsPayForms = ws.bibleSchoolPaymentForms || [];

        const bsReports = buildUpperStructureReports(
          bsStudents,
          ws.bibleSchoolUpperDistribution,
          activeYear,
          bsFeeDecs
        );
        bsReports.combinedSemesterTotals.forEach((rep) => {
          summaryLines.push(
            `BibleSchool UpperSplit [${rep.academicYear} ${rep.semester}]: Gross=${rep.grossCollectedTotal} ETB, ExcludedRegAndOther=${rep.excludedNonTuitionTotal} ETB (100% school), EligibleTuitionBase=${rep.eligiblePaidTotal} ETB, UpperTotal=${rep.totalUpperStructureAmount} ETB, SchoolRetained=${rep.schoolRetainedAmount} ETB`
          );
        });
        summaryLines.push(
          `BibleSchool Totals: Students=${bsStudents.length}, Teachers=${bsTeachers.length}, Courses=${bsCourses.length}, Grades=${bsGrades.length}, FeeDecisions=${bsFeeDecs.length}, TeacherPayments=${bsTeacherPays.length}`
        );

        bsTeachers.forEach((tc, idx) =>
          records.push(
            makeRecord({
              id: `bst_${tc.id || idx}`,
              category: 'bible_school_teacher',
              categoryLabelAm: 'የመጽሐፍ ቅዱስ ት/ቤት መምህር',
              categoryLabelEn: 'Bible School Teacher',
              title: cleanStr(tc.name, 100),
              subtitle: `የመጽሐፍ ቅዱስ ትምህርት ቤት መምህር · ${cleanStr(tc.qualification || tc.programScope || '', 70)}`,
              details: cleanStr(
                `ስልክ: ${tc.phone || '-'} | ጾታ: ${tc.gender || '-'} | ኮርሶች: ${tc.coursesTaught || '-'} | ቅጥር: ${tc.employmentType || '-'} | ሁኔታ: ${tc.status || '-'}`,
                220
              ),
              unitId: 'bible_school',
              chapel: tc.chapel,
              navTarget: { kind: 'unit', unitId: 'bible_school' }
            })
          )
        );

        bsStudents.forEach((st, idx) =>
          records.push(
            makeRecord({
              id: `bss_${st.id || idx}`,
              category: 'bible_school',
              categoryLabelAm: 'የመጽሐፍ ቅዱስ ት/ቤት ተማሪ',
              categoryLabelEn: 'Bible School Student',
              title: cleanStr(st.name, 100),
              subtitle: `${st.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'} · ${cleanStr(st.yearLevel || '', 30)} (${cleanStr(st.academicYear || '', 20)}) · ክፍያ: ${(Number(st.paidAmount) || 0).toLocaleString()} ብር`,
              details: cleanStr(
                `ስልክ: ${st.phone || '-'} | ሁኔታ: ${st.eligibilityCategory || st.status || '-'} | መመዝገቢያ: ${st.registrationFeePaid ?? '-'} | ሌላ: ${st.otherFeePaid ?? '-'} | ቻፕል: ${st.chapel || '-'}`,
                220
              ),
              unitId: 'bible_school',
              chapel: st.chapel,
              amount: Number(st.paidAmount) || 0,
              navTarget: { kind: 'unit', unitId: 'bible_school' }
            })
          )
        );

        bsCourses.forEach((c, idx) =>
          records.push(
            makeRecord({
              id: `bsc_${c.id || idx}`,
              category: 'bible_school_course',
              categoryLabelAm: 'የመጽሐፍ ቅዱስ ት/ቤት ኮርስ',
              categoryLabelEn: 'Bible School Course',
              title: cleanStr(`${c.courseCode ? `${c.courseCode} - ` : ''}${c.title}`, 120),
              subtitle: `${c.program === 'diploma' ? 'ድፕሎማ' : c.program === 'degree' ? 'ድግሪ' : 'ሁለቱም'} · ${c.creditHours || 0} ክሬዲት`,
              details: cleanStr(`ዓመት: ${c.academicYear || '-'} | ሰሚስተር: ${c.semester || '-'} | መምህር: ${c.instructorName || '-'} | ሁኔታ: ${c.status || '-'}`, 200),
              unitId: 'bible_school',
              navTarget: { kind: 'unit', unitId: 'bible_school' }
            })
          )
        );

        bsGrades.forEach((gr, idx) =>
          records.push(
            makeRecord({
              id: `bsg_${gr.id || idx}`,
              category: 'bible_school_grade',
              categoryLabelAm: 'የተማሪ ውጤት',
              categoryLabelEn: 'Student Grade',
              title: cleanStr(`${gr.studentName} — ${gr.courseTitle}: ${gr.totalScore} (${gr.letterGrade})`, 130),
              subtitle: `${gr.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'} · ${cleanStr(gr.yearLevel || '', 24)} · ${gr.academicYear} ${gr.semester} · ${gr.status}`,
              details: cleanStr(
                `መለያ: ${gr.studentCode || '-'} | ኮርስ ኮድ: ${gr.courseCode || '-'} | መምህር: ${gr.instructorName || '-'} | GP: ${gr.gradePoint ?? '-'} | ማስታወሻ: ${gr.remarks || '-'}`,
                220
              ),
              unitId: 'bible_school',
              navTarget: { kind: 'unit', unitId: 'bible_school' }
            })
          )
        );

        bsFeeDecs.forEach((fd, idx) =>
          records.push(
            makeRecord({
              id: `bsfd_${fd.id || idx}`,
              category: 'bible_school_payment',
              categoryLabelAm: 'የክፍያ ውሳኔ',
              categoryLabelEn: 'Fee Decision',
              title: `${fd.year} ${fd.semesterLabel || fd.semester} (${fd.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'}): ትምህርት ${(Number(fd.tuitionAmount) || 0).toLocaleString()} ብር`,
              subtitle: `መመዝገቢያ: ${(Number(fd.registrationFee) || 0).toLocaleString()} ብር · መጽሐፍ/ፈተና: ${(Number(fd.bookAndExamFee) || 0).toLocaleString()} ብር`,
              details: cleanStr(`ማጣቀሻ: ${fd.decisionRef || '-'} | ያጸደቀው: ${fd.approvedBy || '-'}`, 180),
              unitId: 'bible_school',
              navTarget: { kind: 'unit', unitId: 'bible_school' }
            })
          )
        );

        bsTeacherPays.forEach((tp, idx) =>
          records.push(
            makeRecord({
              id: `bstp_${tp.id || idx}`,
              category: 'bible_school_payment',
              categoryLabelAm: 'የመምህር ክፍያ',
              categoryLabelEn: 'Teacher Payment',
              title: `${cleanStr(tp.teacherName, 80)} — ${cleanStr(tp.courseTitle, 70)}`,
              subtitle: `${(Number(tp.paidAmount) || 0).toLocaleString()}/${(Number(tp.totalAmount) || 0).toLocaleString()} ብር · ${tp.paymentStatus}`,
              details: cleanStr(`ዓመት: ${tp.academicYear} | ሰሚስተር: ${tp.semester} | ቀን: ${tp.paymentDate || '-'}`, 180),
              unitId: 'bible_school',
              amount: Number(tp.paidAmount) || 0,
              navTarget: { kind: 'unit', unitId: 'bible_school' }
            })
          )
        );

        bsPayForms.forEach((pf, idx) => {
          const sumBirr = (pf.rows || []).reduce((acc, r) => acc + (Number(r.birr) || 0), 0);
          records.push(
            makeRecord({
              id: `bspf_${pf.id || idx}`,
              category: 'bible_school_payment',
              categoryLabelAm: 'የክፍያ ፎርም',
              categoryLabelEn: 'Payment Form',
              title: `ቫውቸር ${cleanStr(pf.voucherNo, 40)}: ${sumBirr.toLocaleString()} ብር`,
              subtitle: `${cleanStr(pf.serviceSector, 60)} · ${cleanStr(pf.voucherDate || pf.academicYear, 30)}`,
              details: cleanStr(pf.paymentReason || '', 200),
              unitId: 'bible_school',
              amount: sumBirr,
              navTarget: { kind: 'unit', unitId: 'bible_school' }
            })
          );
        });
      }

      // Specialized: Love & Compassion beneficiaries
      if (u.id === 'love_compassion') {
        (ws.beneficiaryRecords || []).forEach((b, idx) =>
          records.push(
            makeRecord({
              id: `ben_${b.id || idx}`,
              category: 'compassion',
              categoryLabelAm: 'ፍቅርና ርኅራሄ ተረጂ',
              categoryLabelEn: 'Beneficiary',
              title: cleanStr(b.name, 100),
              subtitle: `${cleanStr(b.aidCategory || '', 60)} · ${cleanStr(b.supportType === 'permanent' ? 'ቋሚ' : 'ጊዜያዊ', 20)} · ${cleanStr(b.status || '', 30)}`,
              details: cleanStr(`ድጋፍ: ${b.monthlyAidAmount || 0} ብር | ቻፕል: ${b.chapel || '-'} | ስልክ: ${b.phone || '-'}`, 180),
              unitId: 'love_compassion',
              chapel: b.chapel,
              navTarget: { kind: 'unit', unitId: 'love_compassion' }
            })
          )
        );
      }

      // Specialized: Children evangelism, compassion & academic awards
      if (u.id === 'children_ministry') {
        let chEvSum = 0;
        (ws.childrenEvangelismRecords || []).forEach((r, idx) => {
          const paid = sumMonthly(r.monthlyPayments);
          chEvSum += paid;
          if (paid > 0) {
            records.push(
              makeRecord({
                id: `chev_${r.id || idx}`,
                category: 'evangelism',
                categoryLabelAm: 'የልጆች ወንጌል ተሳትፎ',
                categoryLabelEn: 'Child Evangelism',
                title: cleanStr(r.childName, 100),
                subtitle: `${cleanStr(r.chapel || '-', 40)} · የተከፈለ: ${paid.toLocaleString()} ብር`,
                details: cleanStr(`ሁኔታ: ${r.status || '-'} | ወላጅ: ${r.parentName || '-'} | ስልክ: ${r.phone || '-'}`, 180),
                unitId: 'children_ministry',
                chapel: r.chapel,
                amount: paid,
                navTarget: { kind: 'children_portal' }
              })
            );
          }
        });
        let chCompInc = 0;
        let chCompExp = 0;
        (ws.childrenCompassionRecords || []).forEach((r, idx) => {
          const amt = sumMonthly(r.monthlyPayments) || Number(r.amount) || 0;
          if (r.role === 'supporter') chCompInc += amt;
          else chCompExp += amt;
          records.push(
            makeRecord({
              id: `chcm_${r.id || idx}`,
              category: 'compassion',
              categoryLabelAm: r.role === 'supporter' ? 'የልጆች ርኅራሄ ደጋፊ' : 'የልጆች ርኅራሄ ተረጂ',
              categoryLabelEn: 'Child Compassion',
              title: cleanStr(r.childName, 100),
              subtitle: `${cleanStr(r.chapel || '-', 40)} · ${amt.toLocaleString()} ብር`,
              details: cleanStr(`ስልክ: ${r.phone || '-'} | ${r.notes || ''}`, 180),
              unitId: 'children_ministry',
              chapel: r.chapel,
              amount: amt,
              navTarget: { kind: 'children_portal' }
            })
          );
        });
        (ws.childrenAcademicAwards || []).forEach((aw, idx) => {
          records.push(
            makeRecord({
              id: `chaw_${aw.id || idx}`,
              category: 'student',
              categoryLabelAm: 'የልጆች ሽልማት',
              categoryLabelEn: 'Academic Award',
              title: cleanStr(aw.studentName, 100),
              subtitle: `${cleanStr(aw.awardType, 50)} · ${cleanStr(aw.rankOrAverage, 40)} (${aw.year})`,
              details: cleanStr(`ክፍል: ${aw.schoolOrClass || '-'} | ሽልማት: ${aw.prizeGiven || '-'}`, 160),
              unitId: 'children_ministry',
              navTarget: { kind: 'children_portal' }
            })
          );
        });
        if (chEvSum > 0 || chCompInc > 0 || chCompExp > 0) {
          summaryLines.push(
            `ChildrenMinistry EvangelismPaid=${chEvSum.toLocaleString()} ETB, CompassionSupportIn=${chCompInc.toLocaleString()} ETB, CompassionAidOut=${chCompExp.toLocaleString()} ETB`
          );
          totalIncome += chEvSum + chCompInc;
          totalExpense += chCompExp;
        }
      }
    }
  }

  // 3. Church Members (strictly filtered to user's permitted subset!)
  if (scope.canViewChurchMembers && scope.memberFilter !== 'none') {
    const allMembers = appData.churchMembers || [];
    const scopedMembers = allMembers.filter((m) => {
      if (scope.memberFilter === 'all') return true;
      if (scope.memberFilter === 'chapel' && officialChapel) {
        return mapToOfficialChapel(m.chapel || '') === officialChapel;
      }
      if (scope.memberFilter === 'youth') {
        return Boolean(m.isYouth) || isAgeInRange(m.age, 15, 29);
      }
      if (scope.memberFilter === 'women') {
        return m.gender === 'ሴ' || Boolean(m.womenCategory);
      }
      if (scope.memberFilter === 'men') {
        return m.gender === 'ወ' && isAgeInRange(m.age, 18, 120);
      }
      return false;
    });

    const chapelCounts: Record<string, number> = {};
    let maleCount = 0;
    let femaleCount = 0;
    let youthCount = 0;
    let baptizedCount = 0;
    scopedMembers.forEach((m) => {
      const c = m.chapel ? mapToOfficialChapel(m.chapel) : 'ያልተገለጸ';
      chapelCounts[c] = (chapelCounts[c] || 0) + 1;
      if (m.gender === 'ወ') maleCount += 1;
      else if (m.gender === 'ሴ') femaleCount += 1;
      if (m.isYouth || isAgeInRange(m.age, 15, 29)) youthCount += 1;
      if (m.isBaptized) baptizedCount += 1;

      records.push(
        makeRecord({
          id: `mem_${m.id}`,
          category: 'member',
          categoryLabelAm: 'የቤተክርስቲያን አባል',
          categoryLabelEn: 'Church Member',
          title: cleanStr(m.name, 100),
          subtitle: `${cleanStr(m.chapel || '-', 40)} · ኮድ: ${cleanStr(m.memberCode || '-', 30)} · ${cleanStr(m.gender || '-', 10)} (${m.age ?? '-'})`,
          details: cleanStr(
            `ስልክ: ${m.phone || '-'} | መኖሪያ: ${m.residence || '-'} | ሥራ: ${m.occupation || '-'} | ትምህርት: ${m.educationLevel || '-'} | የቤተሰብ ኮድ: ${m.familyCode || '-'} | አገልግሎት: ${(m.serviceRoles || []).join(', ') || '-'}`,
            240
          ),
          chapel: m.chapel,
          navTarget:
            scope.isFullAdmin && m.familyCode
              ? { kind: 'family', familyKey: m.familyCode }
              : officialChapel
              ? { kind: 'chapels_portal', chapelName: officialChapel }
              : scope.isFullAdmin
              ? { kind: 'admin_view', view: 'familyDirectoryTab' }
              : undefined
        })
      );
    });

    summaryLines.push(
      `Scoped Church Members: ${scopedMembers.length} (Male=${maleCount}, Female=${femaleCount}, Youth 15-29=${youthCount}, Baptized=${baptizedCount})`
    );
    if (scope.memberFilter === 'all') {
      const topChapels = Object.entries(chapelCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k}:${v}`)
        .join(', ');
      if (topChapels) summaryLines.push(`Members by Chapel: ${topChapels}`);
    }
    stats.push({ labelAm: 'አባላት', labelEn: 'Members', value: scopedMembers.length.toLocaleString() });
  }

  // 4. Church Children (0-14)
  if (scope.canViewChurchChildren) {
    const scopedChildren = (appData.churchChildren || []).filter((c) => {
      if (officialChapel) return mapToOfficialChapel(c.chapel || '') === officialChapel;
      return true;
    });
    scopedChildren.forEach((c) => {
      records.push(
        makeRecord({
          id: `child_${c.id}`,
          category: 'child',
          categoryLabelAm: 'ልጅ (0-14)',
          categoryLabelEn: 'Child (0-14)',
          title: cleanStr(c.name, 100),
          subtitle: `${cleanStr(c.chapel || '-', 40)} · ዕድሜ: ${c.age ?? '-'} · ${cleanStr(c.gender || '-', 10)}`,
          details: cleanStr(
            `ወላጅ: ${c.parentName || '-'} | ስልክ: ${c.phone || '-'} | ሰንበት ክፍል: ${c.sundaySchoolClass || '-'} | ትምህርት: ${c.educationLevel || '-'}`,
            220
          ),
          chapel: c.chapel,
          navTarget: officialChapel
            ? { kind: 'chapels_portal', chapelName: officialChapel }
            : { kind: 'children_portal' }
        })
      );
    });
    summaryLines.push(`Scoped Children (0-14): ${scopedChildren.length}`);
    stats.push({ labelAm: 'ልጆች', labelEn: 'Children', value: scopedChildren.length.toLocaleString() });
  }

  // 5. Sunday School Students, Teachers, Choir, Spiritual, Absentees (strictly scoped!)
  if (scope.canViewSundaySchool) {
    const yearStudentsMap = appData.students?.[activeYear] || {};
    let sundayCount = 0;

    Object.entries(yearStudentsMap).forEach(([className, list]) => {
      if (scope.restrictedClass && className !== scope.restrictedClass) return;
      (list || []).forEach((st) => {
        if (officialChapel && mapToOfficialChapel(st.chapel || '') !== officialChapel) return;
        sundayCount += 1;
        const tot =
          typeof st.total === 'number'
            ? st.total
            : (st.m1 || 0) + (st.m2 || 0) + (st.m3 || 0) + (st.m4 || 0) + (st.m5 || 0) + (st.m6 || 0) + (st.m7 || 0);
        records.push(
          makeRecord({
            id: `stu_${className}_${st.id}`,
            category: 'student',
            categoryLabelAm: 'ሰንበት ተማሪ',
            categoryLabelEn: 'Sunday Student',
            title: cleanStr(st.name, 100),
            subtitle: `${className} · ድምር: ${tot}/100${st.rank ? ` (ደረጃ ${st.rank})` : ''}`,
            details: cleanStr(
              `ቻፕል: ${st.chapel || '-'} | ዕድሜ: ${st.age ?? '-'} | ጾታ: ${st.gender || '-'} | ወላጅ: ${st.parentName || '-'} | ስልክ: ${st.phone || '-'}`,
              220
            ),
            unitId: 'children_ministry',
            chapel: st.chapel,
            className,
            navTarget: officialChapel
              ? { kind: 'chapels_portal', chapelName: officialChapel }
              : { kind: 'children_portal' }
          })
        );
      });
    });

    // Sunday School Teachers, Choir & Spiritual (never expose teacher PIN!)
    if (scope.role !== 'teacher' && !officialChapel) {
      (appData.teachers || []).forEach((tc) => {
        records.push(
          makeRecord({
            id: `tch_${tc.id}`,
            category: 'teacher',
            categoryLabelAm: 'ሰንበት ት/ቤት መምህር',
            categoryLabelEn: 'Sunday Teacher',
            title: cleanStr(tc.name, 100),
            subtitle: `ሰንበት ትምህርት ቤት · ክፍል: ${cleanStr(tc.assignedClass || '-', 60)}${tc.assignedSubject ? ` · ${tc.assignedSubject}` : ''}`,
            details: cleanStr(`ስልክ: ${tc.phone || '-'}`, 120),
            unitId: 'children_ministry',
            navTarget: { kind: 'children_portal' }
          })
        );
      });
      (appData.choirMembers || []).forEach((cm, idx) => {
        records.push(
          makeRecord({
            id: `cchoir_${cm.id || idx}`,
            category: 'member',
            categoryLabelAm: 'የልጆች መዘምራን',
            categoryLabelEn: 'Children Choir',
            title: cleanStr(cm.name, 100),
            subtitle: `የልጆች መዘምራን · ${cleanStr(cm.group || '-', 50)}`,
            details: cleanStr(`ዕድሜ: ${cm.age ?? '-'} | ጾታ: ${cm.gender || '-'} | ስልክ: ${cm.phone || '-'}`, 160),
            unitId: 'children_ministry',
            navTarget: { kind: 'children_portal' }
          })
        );
      });
      (appData.spiritualMembers || []).forEach((sm, idx) => {
        records.push(
          makeRecord({
            id: `csp_${sm.id || idx}`,
            category: 'member',
            categoryLabelAm: 'መንፈሳዊ ቡድን አባል',
            categoryLabelEn: 'Spiritual Group Member',
            title: cleanStr(sm.name, 100),
            subtitle: `የልጆች መንፈሳዊ ቡድን · ${cleanStr(sm.group || '-', 50)}`,
            details: cleanStr(`ዕድሜ: ${sm.age ?? '-'} | ጾታ: ${sm.gender || '-'} | ትምህርት: ${sm.studyType || '-'}`, 160),
            unitId: 'children_ministry',
            navTarget: { kind: 'children_portal' }
          })
        );
      });
      summaryLines.push(
        `Sunday School: Teachers=${(appData.teachers || []).length}, Choir=${(appData.choirMembers || []).length}, Spiritual=${(appData.spiritualMembers || []).length}`
      );
    }

    // Absentees (scoped by class for teacher)
    const scopedAbsentees = (appData.attendance || []).filter((ab) => {
      if (scope.restrictedClass) return ab.className === scope.restrictedClass;
      return !officialChapel;
    });
    scopedAbsentees.forEach((ab) => {
      records.push(
        makeRecord({
          id: `abs_${ab.id}`,
          category: 'activity',
          categoryLabelAm: 'ቀሪ ተማሪ',
          categoryLabelEn: 'Absentee',
          title: `${cleanStr(ab.studentName, 100)} (${cleanStr(ab.date, 30)})`,
          subtitle: `${cleanStr(ab.className, 50)} · ${cleanStr(ab.reason || '', 80)}`,
          details: cleanStr(`ጾታ: ${ab.gender || '-'}`, 80),
          unitId: 'children_ministry',
          className: ab.className,
          navTarget: { kind: 'children_portal' }
        })
      );
    });

    summaryLines.push(`Sunday School Students (${activeYear}): ${sundayCount}`);
    stats.push({ labelAm: 'ሰንበት ተማሪ', labelEn: 'Students', value: sundayCount.toLocaleString() });
  }

  // 6. Submissions, Plan Dispatches, Official Letters & Page Correspondence (strictly scoped!)
  const scopedSubs = (appData.submissions || []).filter((s) => {
    if (scope.isFullAdmin) return true;
    if (officialChapel) {
      return Boolean(s.senderChapel && mapToOfficialChapel(s.senderChapel) === officialChapel);
    }
    if (scope.role === 'teacher') return false;
    return allowedSet.has(s.senderUnitId);
  });
  scopedSubs.forEach((s) => {
    records.push(
      makeRecord({
        id: `sub_${s.id}`,
        category: 'submission',
        categoryLabelAm: 'የቀረበ ሪፖርት/ሰነድ',
        categoryLabelEn: 'Submission',
        title: cleanStr(s.title, 120),
        subtitle: `${cleanStr(s.senderUnitName, 70)}${s.senderChapel ? ` (${s.senderChapel})` : ''} · ${cleanStr(s.status, 40)}`,
        details: cleanStr(s.content || '', 240),
        unitId: s.senderUnitId,
        chapel: s.senderChapel,
        navTarget: officialChapel
          ? { kind: 'chapels_portal', chapelName: officialChapel, subTab: 'submissions' }
          : getUnitNavTarget(s.senderUnitId)
      })
    );
  });
  if (scopedSubs.length > 0) {
    summaryLines.push(`Submissions in Scope: ${scopedSubs.length}`);
  }

  // Plan Dispatches
  (appData.planDispatches || []).forEach((disp) => {
    const allowed =
      scope.isFullAdmin ||
      (officialChapel
        ? disp.targetUnitId === 'chapels_dept' &&
          (!disp.targetChapel || mapToOfficialChapel(disp.targetChapel) === officialChapel)
        : scope.role !== 'teacher' && allowedSet.has(disp.targetUnitId));
    if (!allowed) return;
    records.push(
      makeRecord({
        id: `disp_${disp.id}`,
        category: 'submission',
        categoryLabelAm: 'የተላከ ዕቅድ',
        categoryLabelEn: 'Dispatched Plan',
        title: cleanStr(disp.title || `${disp.year} ዕቅድ`, 120),
        subtitle: `${cleanStr(disp.targetUnitName, 60)}${disp.targetChapel ? ` (${disp.targetChapel})` : ''} · ${disp.status} · ${(disp.plans || []).length} ተግባር`,
        details: cleanStr(`ላኪ: ${disp.sentByName || '-'} | ቀን: ${disp.sentAt || '-'}`, 180),
        unitId: disp.targetUnitId,
        chapel: disp.targetChapel,
        navTarget: scope.isFullAdmin
          ? { kind: 'admin_view', view: 'planDispatchTab' }
          : officialChapel
          ? { kind: 'chapels_portal', chapelName: officialChapel, subTab: 'plans' }
          : getUnitNavTarget(disp.targetUnitId)
      })
    );
  });

  if (scope.canViewOfficialLetters) {
    (appData.officialLetters || []).forEach((ltr, idx) => {
      records.push(
        makeRecord({
          id: `ltr_${ltr.id || idx}`,
          category: 'letter',
          categoryLabelAm: 'ይፋዊ ደብዳቤ',
          categoryLabelEn: 'Official Letter',
          title: cleanStr(ltr.letterSubjectLine || ltr.subjectName || 'ደብዳቤ', 140),
          subtitle: `ቁጥር: ${cleanStr(ltr.letterNumber || '-', 40)} · ${cleanStr(ltr.recipientOrToWhom || '-', 70)} · ${cleanStr(ltr.issueDate || '-', 30)}`,
          details: cleanStr(ltr.customBodyText || ltr.additionalNote || '', 220),
          navTarget: scope.isFullAdmin
            ? { kind: 'admin_view', view: 'adminOverview' }
            : { kind: 'unit', unitId: 'office' }
        })
      );
    });
  }

  // Page Correspondence Logs (strictly scoped by pageScopeKey or unit)
  if (scope.role !== 'teacher') {
    const corrLogs = appData.pageCorrespondenceLogs || {};
    Object.entries(corrLogs).forEach(([pageKey, list]) => {
      const allowedPage =
        scope.isFullAdmin ||
        (officialChapel
          ? pageKey === `chapel:${officialChapel}`
          : scope.allowedUnitIds.some((uId) => pageKey === `unit:${uId}` || pageKey === uId));
      if (!allowedPage) return;
      (list || []).forEach((c, idx) => {
        records.push(
          makeRecord({
            id: `corr_${pageKey}_${c.id || idx}`,
            category: 'letter',
            categoryLabelAm: c.direction === 'incoming' ? 'ገቢ ደብዳቤ' : 'ወጪ ደብዳቤ',
            categoryLabelEn: c.direction === 'incoming' ? 'Incoming Letter' : 'Outgoing Letter',
            title: cleanStr(c.subject, 140),
            subtitle: `ቁጥር: ${cleanStr(c.refNo || '-', 30)} · ${cleanStr(c.senderOrRecipient || '-', 60)} · ${cleanStr(c.date || '-', 25)}`,
            details: cleanStr(c.letterBody || c.notes || '', 220),
            chapel: officialChapel || undefined,
            navTarget: scope.isFullAdmin
              ? { kind: 'admin_view', view: 'adminOverview' }
              : officialChapel
              ? { kind: 'chapels_portal', chapelName: officialChapel }
              : undefined
          })
        );
      });
    });
  }

  // 7. Admin-Only Security & Audit Logs
  if (scope.canViewSecurity) {
    const failedCount = (appData.failedLoginAttempts || []).length;
    const blockedList = (appData.blockedBrowsers || []).filter((b) => b.isBlocked);
    summaryLines.push(
      `Security Monitor: FailedLoginAttempts=${failedCount}, BlockedBrowsers=${blockedList.length}`
    );
    (appData.failedLoginAttempts || []).forEach((f, idx) => {
      records.push(
        makeRecord({
          id: `sec_${f.id || idx}`,
          category: 'security',
          categoryLabelAm: 'ደህንነት መዝገብ',
          categoryLabelEn: 'Security Log',
          title: `ያልተሳካ መግቢያ: ${cleanStr(f.attemptedTarget || f.attemptedRoleOrUnit || '-', 80)}`,
          subtitle: `${cleanStr(f.timestamp || '-', 40)} · ${cleanStr(f.browserName || '-', 50)}`,
          details: cleanStr(`መሣሪያ: ${f.deviceType || '-'} | IP/መለያ: ${f.browserId || '-'}`, 160),
          navTarget: { kind: 'admin_view', view: 'securityMonitorTab' }
        })
      );
    });
    blockedList.forEach((b, idx) => {
      records.push(
        makeRecord({
          id: `blk_${b.id || idx}`,
          category: 'security',
          categoryLabelAm: 'የታገደ ብራውዘር',
          categoryLabelEn: 'Blocked Browser',
          title: `የታገደ: ${cleanStr(b.browserName || b.browserId, 80)}`,
          subtitle: `${cleanStr(b.reason || '-', 80)}`,
          details: cleanStr(`መለያ: ${b.browserId}`, 140),
          navTarget: { kind: 'admin_view', view: 'securityMonitorTab' }
        })
      );
    });
  }

  if (totalPlanTarget > 0 || totalPlanDone > 0) {
    const pct = totalPlanTarget > 0 ? Math.min(100, Math.round((totalPlanDone / totalPlanTarget) * 100)) : 0;
    summaryLines.push(
      `Scoped Plan Execution: Done=${totalPlanDone.toLocaleString()} / Target=${totalPlanTarget.toLocaleString()} (${pct}%)`
    );
    stats.push({ labelAm: 'ዕቅድ አፈጻጸም', labelEn: 'Plan Exec.', value: `${pct}%` });
  }
  if (totalIncome > 0 || totalExpense > 0) {
    summaryLines.push(
      `Scoped Finances: Income=${totalIncome.toLocaleString()} ETB, Expense=${totalExpense.toLocaleString()} ETB, Balance=${(totalIncome - totalExpense).toLocaleString()} ETB`
    );
    stats.push({ labelAm: 'ገቢ', labelEn: 'Income', value: `${totalIncome.toLocaleString()} ብር` });
  }
  if (totalLeadersCount > 0) {
    summaryLines.push(`Leaders in Scope: ${totalLeadersCount}`);
  }

  return {
    scope,
    records,
    summaryText: summaryLines.join('\n'),
    stats: stats.slice(0, 4)
  };
}

// =========================================================================
// PRECISION UNIT + CATEGORY INTENT MATCHING (FOR COMPLETE, UNTRUNCATED LISTS)
// =========================================================================

const UNIT_QUERY_ALIASES: Array<{ unitId: OrgUnitId; terms: string[] }> = [
  { unitId: 'bible_school', terms: ['መጽሐፍ ቅዱስ', 'መጽሀፍ ቅዱስ', 'bible school', 'bible', 'ት/ቤት', 'ትምህርት ቤት'] },
  { unitId: 'rehoboth_school', terms: ['ርኆቦት', 'ርሆቦት', 'rehoboth'] },
  { unitId: 'elders_council', terms: ['ሽማግሌ', 'ሽማግሌዎች', 'ስራ አስፈጻሚ', 'elders', 'executive'] },
  { unitId: 'general_assembly', terms: ['ጠቅላላ ጉባኤ', 'general assembly'] },
  { unitId: 'auditor', terms: ['ኦዲተር', 'ኦዲት', 'auditor', 'audit'] },
  { unitId: 'office', terms: ['ጽሕፈት ቤት', 'ጽህፈት ቤት', 'ጽ/ቤት', 'office'] },
  { unitId: 'holistic_community', terms: ['ሁለንተናዊ', 'ማሕበረሰብ', 'holistic', 'community'] },
  { unitId: 'development', terms: ['የልማት ዘርፍ', 'ልማት', 'development'] },
  { unitId: 'admin_finance', terms: ['አስተዳደርና ፋይናንስ', 'አስተዳደር', 'admin finance', 'hr', 'ሰው ኃይል'] },
  { unitId: 'spiritual_council', terms: ['መንፈሳዊ ዘርፍ', 'spiritual council'] },
  { unitId: 'evangelism', terms: ['ወንጌል', 'ሚስዮን', 'ሚስዮናዊ', 'evangelism', 'missionary'] },
  { unitId: 'deacons', terms: ['ዲያቆን', 'ዲያቆናት', 'deacon', 'deacons'] },
  { unitId: 'women_ministry', terms: ['የሴቶች አገልግሎት', 'ሴቶች አገልግሎት', 'women ministry'] },
  { unitId: 'women_fellowship', terms: ['የሴቶች መተሳሰብ', 'women fellowship'] },
  { unitId: 'men_fellowship', terms: ['የወንዶች መተሳሰብ', 'ወንዶች', 'men fellowship'] },
  { unitId: 'youth_ministry', terms: ['ወጣት', 'ወጣቶች', 'youth'] },
  { unitId: 'children_ministry', terms: ['ልጆች አገልግሎት', 'ሰንበት', 'ሰንበት ት/ቤት', 'sunday school', 'children ministry'] },
  { unitId: 'chapels_dept', terms: ['ቻፕሎች', 'ቻፕል መምሪያ', 'chapels'] },
  { unitId: 'love_compassion', terms: ['ፍቅርና ርኅራሄ', 'ፍቅር', 'ርህራሄ', 'compassion'] },
  { unitId: 'youth_children_dev_et1004', terms: ['ኢት 1004', 'et 1004', 'et1004', '1004'] }
];

const STOP_WORDS = new Set(
  [
    'ስም', 'ዝርዝር', 'ሁሉም', 'ሁሉንም', 'በሙሉ', 'ሙሉ', 'አምጣልኝ', 'አምጣ', 'አሳየኝ', 'አሳይ', 'ንገረኝ', 'ስጠኝ', 'ስጥ',
    'ምን', 'እነማን', 'ናቸው', 'ነው', 'ስንት', 'ያሉ', 'ያለው', 'የተመዘገቡ', 'የተመዘገበ', 'ውስጥ', 'ላይ', 'ስር', 'ሥር',
    'በ', 'የ', 'ለ', 'ከ', 'ጋር', 'እና', 'ወይም', 'ብቻ', 'ስለ', 'ዘርፍ', 'አገልግሎት', 'ትምህርት', 'ቤት',
    'list', 'all', 'full', 'names', 'name', 'show', 'give', 'me', 'get', 'the', 'of', 'in', 'under', 'for', 'and', 'what', 'who', 'are', 'is', 'how', 'many'
  ].map((w) => normalizeAmharicSearchText(w))
);

const FULL_LIST_TRIGGER_TERMS = [
  'ዝርዝር', 'ስም ዝርዝር', 'ሁሉም', 'ሁሉንም', 'በሙሉ', 'ሙሉ', 'እነማን', 'አምጣልኝ', 'አምጣ', 'አሳየኝ', 'አሳይ',
  'list', 'all', 'full', 'roster', 'every', 'everyone', 'names'
];

const CATEGORY_INTENT_RULES: Array<{ terms: string[]; categories: AiSearchCategory[] }> = [
  { terms: ['መምህራን', 'መምህር', 'አስተማሪ', 'አስተማሪዎች', 'teacher', 'teachers', 'instructor', 'instructors'], categories: ['bible_school_teacher', 'teacher'] },
  { terms: ['ኮርስ', 'ኮርሶች', 'ትምህርት', 'course', 'courses'], categories: ['bible_school_course'] },
  { terms: ['ውጤት', 'ውጤቶች', 'ግሬድ', 'ነጥብ', 'grade', 'grades', 'score', 'scores', 'gpa', 'transcript'], categories: ['bible_school_grade'] },
  { terms: ['ተማሪ', 'ተማሪዎች', 'student', 'students'], categories: ['bible_school', 'student'] },
  { terms: ['መመዝገቢያ', 'ላይኛው', 'መዋቅር', 'ክፍፍል', 'የክፍያ ውሳኔ', 'ቫውቸር', 'tuition', 'split', 'fee decision', 'voucher'], categories: ['bible_school_payment', 'bible_school'] },
  { terms: ['ገቢ', 'ወጪ', 'ፋይናንስ', 'ብር', 'ክፍያ', 'ሂሳብ', 'በጀት', 'income', 'expense', 'finance', 'birr', 'payment', 'salary', 'payroll', 'ደመወዝ'], categories: ['finance', 'bible_school_payment', 'evangelism', 'hr'] },
  { terms: ['ዕቅድ', 'እቅድ', 'ክንውን', 'አፈጻጸም', 'ግብ', 'ሩብ', 'plan', 'plans', 'execution', 'target', 'quarter', 'progress'], categories: ['plan'] },
  { terms: ['ተግባር', 'ተግባራት', 'activity', 'activities', 'ቀሪ'], categories: ['activity'] },
  { terms: ['መሪ', 'መሪዎች', 'ሽማግሌ', 'ሽማግሌዎች', 'ሰብሳቢ', 'ጸሐፊ', 'ዲያቆን', 'leader', 'leaders', 'elder', 'elders', 'deacon'], categories: ['leader'] },
  { terms: ['ልጅ', 'ልጆች', 'ህጻን', 'ህጻናት', 'child', 'children', 'kid', 'kids'], categories: ['child', 'student'] },
  { terms: ['አባል', 'አባላት', 'ቤተሰብ', 'መዘምራን', 'ደቀመዛሙርት', 'member', 'members', 'family', 'choir', 'discipleship'], categories: ['member'] },
  { terms: ['ደብዳቤ', 'ደብዳቤዎች', 'letter', 'letters'], categories: ['letter'] },
  { terms: ['ሪፖርት', 'ሪፖርቶች', 'ሰነድ', 'report', 'reports', 'submission', 'submissions'], categories: ['submission'] },
  { terms: ['ማስታወቂያ', 'ማስታወቂያዎች', 'notice', 'notices', 'announcement', 'announcements'], categories: ['announcement'] },
  { terms: ['ሚስዮናዊ', 'ሚስዮናውያን', 'missionary', 'missionaries'], categories: ['evangelism'] },
  { terms: ['ተረጂ', 'ተረጂዎች', 'beneficiary', 'beneficiaries'], categories: ['compassion'] },
  { terms: ['ንብረት', 'ንብረቶች', 'ዕቃ', 'asset', 'assets', 'inventory'], categories: ['asset'] },
  { terms: ['ሰው ኃይል', 'ሠራተኛ', 'ሠራተኞች', 'hr', 'staff', 'employee', 'employees'], categories: ['hr'] },
  { terms: ['ደህንነት', 'ያልተሳካ', 'የታገደ', 'security', 'failed', 'blocked'], categories: ['security'] }
];

function detectUnitsInQuery(normQuery: string): OrgUnitId[] {
  const found: OrgUnitId[] = [];
  for (const entry of UNIT_QUERY_ALIASES) {
    if (entry.terms.some((t) => normQuery.includes(normalizeAmharicSearchText(t)))) {
      found.push(entry.unitId);
    }
  }
  // If rehoboth_school or bible_school matched, avoid false-matching generic children_ministry "ት/ቤት"
  if (found.includes('bible_school') && found.includes('children_ministry') && !normQuery.includes('ሰንበት') && !normQuery.includes('sunday')) {
    return found.filter((u) => u !== 'children_ministry');
  }
  return found;
}

function detectCategoriesInQuery(normQuery: string, detectedUnits: OrgUnitId[]): AiSearchCategory[] {
  const cats = new Set<AiSearchCategory>();
  for (const rule of CATEGORY_INTENT_RULES) {
    if (rule.terms.some((t) => normQuery.includes(normalizeAmharicSearchText(t)))) {
      rule.categories.forEach((c) => cats.add(c));
    }
  }
  // Precision disambiguation:
  // "የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን" -> ONLY bible_school_teacher!
  if (detectedUnits.includes('bible_school') && cats.has('bible_school_teacher')) {
    cats.delete('teacher');
  }
  // "ሰንበት መምህራን" -> ONLY teacher!
  if (detectedUnits.includes('children_ministry') && cats.has('teacher') && !detectedUnits.includes('bible_school')) {
    cats.delete('bible_school_teacher');
  }
  // "የመጽሐፍ ቅዱስ ትምህርት ቤት ተማሪዎች" -> ONLY bible_school (students)!
  if (detectedUnits.includes('bible_school') && cats.has('bible_school')) {
    cats.delete('student');
  }
  // "የመጽሐፍ ቅዱስ ትምህርት ቤት ኮርሶች" -> ONLY bible_school_course!
  if (detectedUnits.includes('bible_school') && cats.has('bible_school_course')) {
    cats.delete('bible_school');
  }
  // "የተማሪዎች ውጤት" / "grade" -> focus on bible_school_grade!
  if (cats.has('bible_school_grade')) {
    cats.delete('bible_school');
    cats.delete('student');
  }
  return Array.from(cats);
}

export function buildCompleteListText(records: AiSearchRecord[], maxChars = 40000): string {
  const lines: string[] = [];
  let len = 0;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const line = `${i + 1}. ${r.title}${r.subtitle ? ` — ${r.subtitle}` : ''}`;
    if (len + line.length + 1 > maxChars) {
      lines.push(`... (+${records.length - i} more records)`);
      break;
    }
    lines.push(line);
    len += line.length + 1;
  }
  return lines.join('\n');
}

export function rankScopedSearchRecordsDetailed(
  records: AiSearchRecord[],
  rawQuery: string,
  maxReturn = 500
): RankedSearchResult {
  const normQuery = normalizeAmharicSearchText(rawQuery);
  const isFullListQuery = FULL_LIST_TRIGGER_TERMS.some((t) =>
    normQuery.includes(normalizeAmharicSearchText(t))
  );
  const detectedUnitIds = detectUnitsInQuery(normQuery);
  const detectedCategories = detectCategoriesInQuery(normQuery, detectedUnitIds);
  const unitSet = new Set<OrgUnitId>(detectedUnitIds);
  const catSet = new Set<AiSearchCategory>(detectedCategories);

  // FAST, 100%-EXACT PATH: Query targets a specific unit AND a specific category
  // (e.g., "የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን ስም ዝርዝር")
  if (unitSet.size > 0 && catSet.size > 0) {
    const exactBucket = records.filter(
      (r) => r.unitId && unitSet.has(r.unitId) && catSet.has(r.category)
    );
    if (exactBucket.length > 0) {
      return {
        matches: exactBucket.slice(0, maxReturn),
        totalCount: exactBucket.length,
        isFullListQuery: true,
        detectedUnitIds,
        detectedCategories,
        completeListText: buildCompleteListText(exactBucket)
      };
    }
  }

  // SECOND EXACT PATH: Query targets a specific unit broadly (e.g., "ስለ መጽሐፍ ቅዱስ ትምህርት ቤት")
  const meaningfulTokens = normQuery
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  const hasLatin = /[a-z]/i.test(rawQuery);

  if (unitSet.size > 0 && catSet.size === 0 && isFullListQuery) {
    const unitBucket = records.filter((r) => r.unitId && unitSet.has(r.unitId));
    if (unitBucket.length > 0) {
      return {
        matches: unitBucket.slice(0, maxReturn),
        totalCount: unitBucket.length,
        isFullListQuery: true,
        detectedUnitIds,
        detectedCategories,
        completeListText: buildCompleteListText(unitBucket)
      };
    }
  }

  // THIRD EXACT PATH: Query targets a specific category across the user's scope (e.g., "ሁሉም መምህራን ስም ዝርዝር")
  if (unitSet.size === 0 && catSet.size > 0 && isFullListQuery) {
    const catBucket = records.filter((r) => catSet.has(r.category));
    if (catBucket.length > 0) {
      return {
        matches: catBucket.slice(0, maxReturn),
        totalCount: catBucket.length,
        isFullListQuery: true,
        detectedUnitIds,
        detectedCategories,
        completeListText: buildCompleteListText(catBucket)
      };
    }
  }

  // General scored search (name, phone, code, keyword, Latin transliteration)
  const scored: Array<{ rec: AiSearchRecord; score: number }> = [];
  for (const rec of records) {
    let score = 0;

    if (rec.unitId && unitSet.has(rec.unitId)) score += 25;
    if (catSet.has(rec.category)) score += 16;

    if (meaningfulTokens.length === 0) {
      if (rec.category === 'unit' || rec.category === 'announcement' || rec.category === 'submission') {
        score += 10;
      } else if (rec.category === 'plan' || rec.category === 'finance') {
        score += 6;
      }
      if (score > 0 || isFullListQuery) {
        scored.push({ rec, score });
      }
      continue;
    }

    let tokenHits = 0;
    for (const tok of meaningfulTokens) {
      if (rec._normTitle.includes(tok)) {
        score += 22;
        tokenHits += 1;
      } else if (rec._normBlob.includes(tok)) {
        score += 10;
        tokenHits += 1;
      } else if (hasLatin && /[a-z]/.test(tok)) {
        if (rec._latinBlob === undefined) {
          rec._latinBlob = transliterateAmharicToEnglish(`${rec.title} ${rec.subtitle} ${rec.details}`).toLowerCase();
        }
        if (rec._latinBlob.includes(tok)) {
          score += 14;
          tokenHits += 1;
        }
      }
    }

    if (tokenHits > 0) {
      score += tokenHits * 8;
      if (tokenHits === meaningfulTokens.length) score += 25;
      scored.push({ rec, score });
    } else if ((rec.unitId && unitSet.has(rec.unitId)) || catSet.has(rec.category)) {
      scored.push({ rec, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const allMatches = scored.map((x) => x.rec);
  const cap = isFullListQuery ? maxReturn : Math.min(maxReturn, 200);
  return {
    matches: allMatches.slice(0, cap),
    totalCount: allMatches.length,
    isFullListQuery,
    detectedUnitIds,
    detectedCategories,
    completeListText: buildCompleteListText(allMatches.slice(0, maxReturn))
  };
}

export function rankScopedSearchRecords(
  records: AiSearchRecord[],
  rawQuery: string,
  limit = 200
): AiSearchRecord[] {
  return rankScopedSearchRecordsDetailed(records, rawQuery, limit).matches;
}

export function serializeForAiPayload(records: AiSearchRecord[]): AiSearchClientPayloadItem[] {
  return records.map((r) => ({
    id: r.id,
    category: r.category,
    title: r.title,
    subtitle: r.subtitle,
    details: r.details,
    unitId: r.unitId,
    chapel: r.chapel,
    className: r.className
  }));
}
