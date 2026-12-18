import {
  AppData,
  BibleSchoolStudentRecord,
  BibleSchoolTeacherRecord,
  ChapelLeaderRecord,
  ChildAcademicAwardRecord,
  ChoirMember,
  ChurchChild,
  ChurchGovernanceState,
  ChurchHRRecord,
  ChurchMember,
  ChurchMemberActivityCategory,
  ChurchMemberSectorLinkRecord,
  CompassionBeneficiaryRecord,
  DepartmentMemberRecord,
  DepartmentWorkspaceData,
  EvangelismMemberStatus,
  EvangelismMissionaryRecord,
  EvangelismPaymentPledgeRecord,
  HistoricalLeaderRecord,
  OfficialChurchLetterRecord,
  OrgUnitId,
  SpiritualMember,
  SpiritualMemberMovementRecord,
  Student,
  Teacher,
  UnitLeaderRecord,
  YouthGroupMemberRecord
} from '../types';
import {
  CHAPEL_LEADER_CATEGORIES,
  CHURCH_ORG_UNITS,
  HR_UNASSIGNED_ROLE_PLACEHOLDER
} from '../constants/churchStructure';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import {
  mapToOfficialChapel,
  normalizeAmharicSearchText
} from './amharicSearchAndChapel';
import { canonicalizeEducationLevel, canonicalizeOccupation } from './amharicCategoryCanonicalizer';
import {
  getHRDepartments,
  getHRRoleTitles,
  stripEthiopianHonorificTitles
} from './hrMemberMatcher';
import {
  assignSequentialCodesAndSortMembers,
  membersNeedCodeOrOrderSync,
  normalizeCodeForLookup,
  resolveOfficialChapel
} from './memberCodeGenerator';
import { mapDeptEvangelismStatusToMaster } from './memberMinistryProfile';
import { getMissionaryScopeLabel } from './missionaryHrSync';

export interface UnifiedSyncStats {
  matchedLinks: number;
  createdMembers: number;
  totalRecordsLinked: number;
}

export interface UnifiedSyncResult {
  data: AppData;
  changed: boolean;
  stats: UnifiedSyncStats;
}

const UNIT_NAME_BY_ID = new Map<string, string>(
  CHURCH_ORG_UNITS.map((u) => [u.id, u.name])
);
const CHAPEL_LEADER_CAT_BY_ID = new Map<string, string>(
  CHAPEL_LEADER_CATEGORIES.map((c) => [c.id, c.am])
);

const INVALID_PERSON_WORDS = new Set([
  '-',
  '--',
  '—',
  'n/a',
  'na',
  'none',
  'unknown',
  'test',
  'tbd',
  'ያልተገለጸ',
  'አጠቃላይ',
  'ጠቅላላ',
  'ጠቅላላ ድምር',
  'ድምር',
  'ሁሉም',
  'ሌላ',
  'ባዶ'
]);

export function isValidPersonName(rawName: string | undefined | null): boolean {
  const trimmed = String(rawName || '').trim();
  if (trimmed.length < 2) return false;
  const lower = trimmed.toLowerCase();
  if (INVALID_PERSON_WORDS.has(lower)) return false;
  if (/^[\d\s\-_/.,:;()]+$/.test(trimmed)) return false;
  const norm = normalizeAmharicSearchText(trimmed);
  if (!norm || norm.length < 2) return false;
  if (INVALID_PERSON_WORDS.has(norm)) return false;
  return true;
}

function normalizePhoneLast9(phone: string | undefined | null): string {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (digits.length < 7) return '';
  return digits.length > 9 ? digits.slice(-9) : digits;
}

function normalizeGenderValue(gender: string | undefined | null): 'ወ' | 'ሴ' | undefined {
  const g = String(gender || '').trim().toLowerCase();
  if (!g) return undefined;
  if (g === 'ሴ' || g.includes('ሴት') || g === 'f' || g === 'female') return 'ሴ';
  if (g === 'ወ' || g.includes('ወንድ') || g === 'm' || g === 'male') return 'ወ';
  return undefined;
}

function sectorRecordsEqual(
  a: ChurchMemberSectorLinkRecord[] | undefined,
  b: ChurchMemberSectorLinkRecord[] | undefined
): boolean {
  const listA = a || [];
  const listB = b || [];
  if (listA.length !== listB.length) return false;
  for (let i = 0; i < listA.length; i++) {
    const x = listA[i];
    const y = listB[i];
    if (
      x.id !== y.id ||
      x.category !== y.category ||
      x.sectorId !== y.sectorId ||
      x.sectorLabel !== y.sectorLabel ||
      (x.placeOrChapel || '') !== (y.placeOrChapel || '') ||
      (x.serviceOrProgramType || '') !== (y.serviceOrProgramType || '') ||
      (x.roleOrTitle || '') !== (y.roleOrTitle || '') ||
      (x.status || '') !== (y.status || '') ||
      (x.periodOrYear || '') !== (y.periodOrYear || '') ||
      (x.date || '') !== (y.date || '') ||
      (x.detailNote || '') !== (y.detailNote || '') ||
      x.sourceCollection !== y.sourceCollection ||
      (x.sourceRecordId ?? 0) !== (y.sourceRecordId ?? 0)
    ) {
      return false;
    }
  }
  return true;
}

function stringArraysEqual(a: string[] | undefined, b: string[] | undefined): boolean {
  const listA = a || [];
  const listB = b || [];
  if (listA.length !== listB.length) return false;
  for (let i = 0; i < listA.length; i++) {
    if (listA[i] !== listB[i]) return false;
  }
  return true;
}

function splitMultiPersonText(raw: string | undefined | null): string[] {
  const clean = String(raw || '').trim();
  if (!clean) return [];
  return clean
    .split(/[፣,;/\n]+/)
    .map((s) => s.trim())
    .filter((s) => isValidPersonName(s));
}

function isExplicitOfficialChapel(chapel: string | undefined | null): boolean {
  const raw = String(chapel || '').trim();
  if (!raw) return false;
  return DEFAULT_CHAPELS.some(
    (c) =>
      normalizeAmharicSearchText(c) === normalizeAmharicSearchText(raw) ||
      normalizeAmharicSearchText(mapToOfficialChapel(raw)) === normalizeAmharicSearchText(c)
  );
}

interface PersonResolveInput {
  name?: string;
  linkedMemberId?: number;
  memberCode?: string;
  chapel?: string;
  phone?: string;
  gender?: string;
  age?: number | string;
  educationLevel?: string;
  occupation?: string;
  parentName?: string;
  residence?: string;
  registeredDate?: string;
  isYouth?: boolean;
  youthMinistryRole?: string;
  evangelismStatus?: EvangelismMemberStatus;
  isBaptized?: boolean;
  takesLordsSupper?: boolean;
  paysTithe?: boolean;
  maritalStatus?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
  allowAutoCreate?: boolean;
  forcePhoneMatchSingleToken?: boolean;
}

interface PendingEnrichment {
  phone?: string;
  educationLevel?: string;
  occupation?: string;
  parentName?: string;
  residence?: string;
  isYouth?: boolean;
  youthMinistryRole?: string;
  evangelismStatus?: EvangelismMemberStatus;
  isBaptized?: boolean;
  takesLordsSupper?: boolean;
  paysTithe?: boolean;
  maritalStatus?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

/**
 * Unified Cross-Sector Synchronization Engine
 * Automatically links and registers every person active in ANY sector, ministry,
 * education program, class, leadership body, award, or movement with `churchMembers`.
 */
export function syncAllSectorsToChurchDatabase(
  data: AppData,
  generateId: () => number
): UnifiedSyncResult {
  if (!data || typeof data !== 'object') {
    return {
      data,
      changed: false,
      stats: { matchedLinks: 0, createdMembers: 0, totalRecordsLinked: 0 }
    };
  }

  const originalMembers = Array.isArray(data.churchMembers) ? data.churchMembers : [];

  // Safely purge legacy phantom ChurchMembers that were previously auto-created solely
  // from Children's Ministry / Sunday School registries (without creating any false deletions
  // of real members, manual edits, family links, or adult sector records).
  const CHILDREN_ONLY_AUTO_SOURCES = new Set<string>([
    'students',
    'churchChildren',
    'childrenEvangelismRecords',
    'childrenCompassionRecords',
    'childrenAcademicAwards',
    'choirMembers',
    'spiritualMembers',
    'rootPlanExecutionLogs'
  ]);
  const familyCodeRefCounts = new Map<string, number>();
  originalMembers.forEach((m) => {
    const fc = normalizeCodeForLookup(m.familyCode || m.memberCode);
    if (fc) familyCodeRefCounts.set(fc, (familyCodeRefCounts.get(fc) || 0) + 1);
  });

  const removedPhantomIds = new Set<number>();
  const removedPhantomCodes = new Set<string>();
  const workingMembers: ChurchMember[] = [];
  originalMembers.forEach((m) => {
    const isAutoCreatedSheet = m.sheetName === 'ከዘርፎች በራስ-ሰር የተመዘገበ';
    const links = Array.isArray(m.linkedSectorRecords) ? m.linkedSectorRecords : [];
    const onlyChildrenSources =
      links.length > 0 &&
      links.every(
        (rec) =>
          CHILDREN_ONLY_AUTO_SOURCES.has(rec.sourceCollection) ||
          (rec.sourceCollection === 'departmentMembers' && rec.sectorId === 'children_ministry')
      );
    const hasManualPersonalFields = Boolean(
      m.relationToHead ||
        m.maritalStatus ||
        m.womenCategory ||
        m.isBaptized !== undefined ||
        m.takesLordsSupper !== undefined ||
        m.paysTithe !== undefined ||
        m.isYouth ||
        m.youthMinistryRole ||
        (m.evangelismStatus && m.evangelismStatus !== 'not_member') ||
        (m.serviceRoles && m.serviceRoles.length > 0) ||
        (m.spiritualCourses &&
          m.spiritualCourses.some((c) => !/^ሰንበት\s*ት\/ቤት/i.test(String(c || '').trim())))
    );
    const ownFamKey = normalizeCodeForLookup(m.familyCode || m.memberCode);
    const ownCodeKey = normalizeCodeForLookup(m.memberCode);
    const hasSharedHousehold =
      (ownFamKey ? (familyCodeRefCounts.get(ownFamKey) || 0) > 1 : false) ||
      (ownCodeKey ? (familyCodeRefCounts.get(ownCodeKey) || 0) > 1 : false);

    if (
      isAutoCreatedSheet &&
      onlyChildrenSources &&
      !hasManualPersonalFields &&
      !hasSharedHousehold
    ) {
      removedPhantomIds.add(m.id);
      if (ownCodeKey) removedPhantomCodes.add(ownCodeKey);
      return;
    }
    workingMembers.push(m);
  });

  // O(N) Lookup Indexes
  const byId = new Map<number, number>();
  const byNormCode = new Map<string, number>();
  const byNormName = new Map<string, number[]>();
  const byStrippedName = new Map<string, number[]>();
  const byTwoTokens = new Map<string, number[]>();
  const byFirstToken = new Map<string, number[]>();
  const byPhoneLast9 = new Map<string, number[]>();

  const pushMapArr = <K,>(map: Map<K, number[]>, key: K, idx: number) => {
    if (!key) return;
    const arr = map.get(key);
    if (arr) {
      arr.push(idx);
    } else {
      map.set(key, [idx]);
    }
  };

  const indexMember = (m: ChurchMember, idx: number) => {
    byId.set(m.id, idx);
    const codeKey = normalizeCodeForLookup(m.memberCode);
    if (codeKey && !byNormCode.has(codeKey)) {
      byNormCode.set(codeKey, idx);
    }
    const normName = normalizeAmharicSearchText(m.name);
    if (normName) {
      pushMapArr(byNormName, normName, idx);
    }
    const stripped = stripEthiopianHonorificTitles(m.name) || normName;
    if (stripped) {
      pushMapArr(byStrippedName, stripped, idx);
      const tokens = stripped.split(' ').filter(Boolean);
      if (tokens.length >= 1) {
        pushMapArr(byFirstToken, tokens[0], idx);
      }
      if (tokens.length >= 2) {
        pushMapArr(byTwoTokens, `${tokens[0]} ${tokens[1]}`, idx);
      }
    }
    const phoneKey = normalizePhoneLast9(m.phone);
    if (phoneKey) {
      pushMapArr(byPhoneLast9, phoneKey, idx);
    }
  };

  workingMembers.forEach((m, idx) => indexMember(m, idx));

  const recordsByMemberId = new Map<number, ChurchMemberSectorLinkRecord[]>();
  const recordKeysByMemberId = new Map<number, Set<string>>();
  const sectorIdsByMemberId = new Map<number, Set<string>>();
  const enrichmentByMemberId = new Map<number, PendingEnrichment>();

  let matchedLinksCount = 0;
  let createdMembersCount = 0;
  let totalRecordsLinked = 0;
  let membersArrayChanged = removedPhantomIds.size > 0;

  const pickBestCandidate = (
    indices: number[],
    input: PersonResolveInput
  ): number | undefined => {
    if (!indices || indices.length === 0) return undefined;
    if (indices.length === 1) return indices[0];

    const targetPhone = normalizePhoneLast9(input.phone);
    const hasExplicitChapel = Boolean(String(input.chapel || '').trim());
    const targetChapel = hasExplicitChapel ? resolveOfficialChapel(input.chapel || '') : '';
    const targetParent = normalizeAmharicSearchText(input.parentName);
    const targetGender = normalizeGenderValue(input.gender);

    let bestIdx = indices[0];
    let bestScore = -1;

    for (const idx of indices) {
      const m = workingMembers[idx];
      let score = 0;
      if (targetPhone && normalizePhoneLast9(m.phone) === targetPhone) score += 100;
      if (targetChapel && resolveOfficialChapel(m.chapel || '') === targetChapel) score += 30;
      if (targetParent && normalizeAmharicSearchText(m.parentName) === targetParent) score += 25;
      if (targetGender && normalizeGenderValue(m.gender) === targetGender) score += 10;
      if (String(m.phone || '').trim()) score += 2;
      if (m.memberCode) score += 1;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
    return bestIdx;
  };

  const resolveOrCreateMember = (input: PersonResolveInput): number | null => {
    // 1. Direct ID lookup
    if (input.linkedMemberId !== undefined && byId.has(input.linkedMemberId)) {
      const idx = byId.get(input.linkedMemberId)!;
      return workingMembers[idx].id;
    }

    // 2. Direct memberCode lookup
    const codeKey = normalizeCodeForLookup(input.memberCode);
    if (codeKey && byNormCode.has(codeKey)) {
      const idx = byNormCode.get(codeKey)!;
      return workingMembers[idx].id;
    }

    if (!isValidPersonName(input.name)) {
      return null;
    }

    const rawName = String(input.name || '').trim();
    const normName = normalizeAmharicSearchText(rawName);
    const stripped = stripEthiopianHonorificTitles(rawName) || normName;
    const tokens = stripped.split(' ').filter(Boolean);

    let matchedIdx: number | undefined;

    // 3. Exact normalized name
    const exactList = byNormName.get(normName);
    if (exactList && exactList.length > 0) {
      matchedIdx = pickBestCandidate(exactList, input);
    }

    // 4. Honorific-stripped exact name
    if (matchedIdx === undefined && stripped) {
      const strippedList = byStrippedName.get(stripped);
      if (strippedList && strippedList.length > 0) {
        matchedIdx = pickBestCandidate(strippedList, input);
      }
    }

    // 5. Multi-token ordered prefix match (e.g. "ዳዊት ደሳለኝ" <-> "ዳዊት ደሳለኝ አየለ")
    if (matchedIdx === undefined && tokens.length >= 2) {
      const twoKey = `${tokens[0]} ${tokens[1]}`;
      const twoCandidates = byTwoTokens.get(twoKey);
      if (twoCandidates && twoCandidates.length > 0) {
        const compatible = twoCandidates.filter((idx) => {
          const m = workingMembers[idx];
          const mTokens = (
            stripEthiopianHonorificTitles(m.name) || normalizeAmharicSearchText(m.name)
          )
            .split(' ')
            .filter(Boolean);
          const minLen = Math.min(tokens.length, mTokens.length);
          for (let i = 0; i < minLen; i++) {
            if (tokens[i] !== mTokens[i]) return false;
          }
          return true;
        });
        if (compatible.length > 0) {
          // If input has >= 3 tokens and multiple compatible 2-token members exist, require phone or exact chapel+unique
          if (compatible.length === 1) {
            matchedIdx = compatible[0];
          } else {
            const best = pickBestCandidate(compatible, input);
            if (best !== undefined) matchedIdx = best;
          }
        }
      }
    }

    // 6. Phone + first-token match (catches minor Amharic spelling variants when phone is identical)
    const targetPhone = normalizePhoneLast9(input.phone);
    if (matchedIdx === undefined && targetPhone && tokens.length >= 1) {
      const phoneCandidates = byPhoneLast9.get(targetPhone) || [];
      const firstTokMatches = phoneCandidates.filter((idx) => {
        const m = workingMembers[idx];
        const mStripped =
          stripEthiopianHonorificTitles(m.name) || normalizeAmharicSearchText(m.name);
        const mTok0 = mStripped.split(' ').filter(Boolean)[0] || '';
        return mTok0 === tokens[0] || (input.forcePhoneMatchSingleToken && phoneCandidates.length === 1);
      });
      if (firstTokMatches.length > 0) {
        matchedIdx = pickBestCandidate(firstTokMatches, input);
      }
    }

    // 7. Unique 1-word first name match (only when globally unique AND safe)
    if (matchedIdx === undefined && tokens.length === 1) {
      const firstTokList = byFirstToken.get(tokens[0]);
      if (firstTokList && firstTokList.length === 1) {
        const candidate = workingMembers[firstTokList[0]];
        const cTokens = (
          stripEthiopianHonorificTitles(candidate.name) || normalizeAmharicSearchText(candidate.name)
        )
          .split(' ')
          .filter(Boolean);
        // Safe if candidate also has 1 token or HR/leader unique first name
        if (cTokens.length === 1 || input.allowAutoCreate) {
          matchedIdx = firstTokList[0];
        }
      }
    }

    if (matchedIdx !== undefined) {
      const member = workingMembers[matchedIdx];
      applyEnrichment(member.id, input);
      return member.id;
    }

    if (input.allowAutoCreate === false) {
      return null;
    }

    // Auto-create new ChurchMember in the Main Church Database
    const newId = generateId();
    const resolvedChapel = isExplicitOfficialChapel(input.chapel)
      ? resolveOfficialChapel(input.chapel || '')
      : DEFAULT_CHAPELS[0];
    const normEdu = canonicalizeEducationLevel(input.educationLevel);
    const normOcc = canonicalizeOccupation(input.occupation);
    const normGender = normalizeGenderValue(input.gender) || input.gender;

    const newMember: ChurchMember = {
      id: newId,
      name: rawName,
      gender: normGender,
      age: input.age !== undefined && input.age !== '' ? input.age : undefined,
      educationLevel: normEdu || undefined,
      occupation: normOcc || undefined,
      isBaptized: input.isBaptized,
      takesLordsSupper: input.takesLordsSupper,
      paysTithe: input.paysTithe,
      chapel: resolvedChapel,
      parentName: String(input.parentName || '').trim() || undefined,
      phone: String(input.phone || '').trim() || undefined,
      residence: String(input.residence || '').trim() || undefined,
      maritalStatus: String(input.maritalStatus || '').trim() || undefined,
      isYouth: input.isYouth || undefined,
      youthMinistryRole: String(input.youthMinistryRole || '').trim() || undefined,
      evangelismStatus: input.evangelismStatus,
      registeredDate:
        String(input.registeredDate || '').trim() || new Date().toISOString().split('T')[0],
      sheetName: 'ከዘርፎች በራስ-ሰር የተመዘገበ',
      photoDataUrl: input.photoDataUrl,
      photoStorageKey: input.photoStorageKey,
      photoName: input.photoName,
      photoUpdatedAt: input.photoUpdatedAt
    };

    const newIdx = workingMembers.length;
    workingMembers.push(newMember);
    indexMember(newMember, newIdx);
    createdMembersCount += 1;
    membersArrayChanged = true;
    return newId;
  };

  const applyEnrichment = (memberId: number, input: PersonResolveInput) => {
    const existing = enrichmentByMemberId.get(memberId) || {};
    if (!existing.phone && String(input.phone || '').trim()) {
      existing.phone = String(input.phone).trim();
    }
    if (!existing.educationLevel && String(input.educationLevel || '').trim()) {
      existing.educationLevel = canonicalizeEducationLevel(input.educationLevel) || undefined;
    }
    if (!existing.occupation && String(input.occupation || '').trim()) {
      existing.occupation = canonicalizeOccupation(input.occupation) || undefined;
    }
    if (!existing.parentName && String(input.parentName || '').trim()) {
      existing.parentName = String(input.parentName).trim();
    }
    if (!existing.residence && String(input.residence || '').trim()) {
      existing.residence = String(input.residence).trim();
    }
    if (input.isYouth) {
      existing.isYouth = true;
    }
    if (!existing.youthMinistryRole && String(input.youthMinistryRole || '').trim()) {
      existing.youthMinistryRole = String(input.youthMinistryRole).trim();
    }
    if (
      input.evangelismStatus &&
      input.evangelismStatus !== 'not_member' &&
      (!existing.evangelismStatus || existing.evangelismStatus === 'not_member')
    ) {
      existing.evangelismStatus = input.evangelismStatus;
    }
    if (existing.isBaptized === undefined && input.isBaptized !== undefined) {
      existing.isBaptized = input.isBaptized;
    }
    if (existing.takesLordsSupper === undefined && input.takesLordsSupper !== undefined) {
      existing.takesLordsSupper = input.takesLordsSupper;
    }
    if (existing.paysTithe === undefined && input.paysTithe !== undefined) {
      existing.paysTithe = input.paysTithe;
    }
    if (!existing.maritalStatus && String(input.maritalStatus || '').trim()) {
      existing.maritalStatus = String(input.maritalStatus).trim();
    }
    if (!existing.photoDataUrl && input.photoDataUrl) {
      existing.photoDataUrl = input.photoDataUrl;
      existing.photoStorageKey = input.photoStorageKey;
      existing.photoName = input.photoName;
      existing.photoUpdatedAt = input.photoUpdatedAt;
    }
    enrichmentByMemberId.set(memberId, existing);
  };

  const addMemberActivity = (
    memberId: number | null,
    record: ChurchMemberSectorLinkRecord
  ) => {
    if (memberId === null) return;
    let idSet = recordKeysByMemberId.get(memberId);
    if (!idSet) {
      idSet = new Set<string>();
      recordKeysByMemberId.set(memberId, idSet);
    }
    if (idSet.has(record.id)) return;
    idSet.add(record.id);

    const list = recordsByMemberId.get(memberId);
    if (list) {
      list.push(record);
    } else {
      recordsByMemberId.set(memberId, [record]);
    }

    let sSet = sectorIdsByMemberId.get(memberId);
    if (!sSet) {
      sSet = new Set<string>();
      sectorIdsByMemberId.set(memberId, sSet);
    }
    sSet.add(record.sectorId);
    totalRecordsLinked += 1;
  };

  // Helper to resolve back-link on any source item without redundant copies
  const matchedSourceIds = {
    churchChildren: new Map<number, number>(),
    teachers: new Map<number, number>(),
    choirMembers: new Map<number, number>(),
    spiritualMembers: new Map<number, number>(),
    students: new Map<string, Map<number, number>>(), // `${year}|${class}` -> studentId -> memberId
    officialLetters: new Map<number, number>(),
    deptMembers: new Map<string, Map<number, number>>(),
    deptLeaders: new Map<string, Map<number, number>>(),
    chapelLeaders: new Map<number, number>(),
    historicalLeaders: new Map<string, Map<number, number>>(),
    hrRecords: new Map<string, Map<number, number>>(),
    youthChoir: new Map<number, number>(),
    youthWorship: new Map<number, number>(),
    youthDisc: new Map<number, number>(),
    beneficiaries: new Map<number, number>(),
    missionaries: new Map<number, number>(),
    evangPayments: new Map<number, number>(),
    awards: new Map<number, number>(),
    bibleStudents: new Map<number, number>(),
    bibleTeachers: new Map<number, number>(),
    movementsPrimary: new Map<number, number>(),
    movementsSpouse: new Map<number, number>()
  };

  const setNestedMatch = (outer: Map<string, Map<number, number>>, key: string, recId: number, memberId: number) => {
    let inner = outer.get(key);
    if (!inner) {
      inner = new Map<number, number>();
      outer.set(key, inner);
    }
    inner.set(recId, memberId);
  };

  const deptData = data.departmentData || {};

  // =========================================================================
  // 1. ALL 20 DEPARTMENT WORKSPACES
  // =========================================================================
  Object.entries(deptData).forEach(([unitId, ws]) => {
    if (!ws || typeof ws !== 'object') return;
    const unitLabel = UNIT_NAME_BY_ID.get(unitId) || unitId;

    // 1a. HR Records (Ministers, Staff, Missionaries + Education Credentials + Service History)
    (ws.hrRecords || []).forEach((hr) => {
      const roles = getHRRoleTitles(hr, HR_UNASSIGNED_ROLE_PLACEHOLDER);
      const depts = getHRDepartments(hr);
      const catLabel =
        hr.category === 'full_time_minister'
          ? 'የሙሉ ጊዜ አገልጋይ'
          : hr.category === 'missionary'
          ? 'ሚሽነሪ'
          : 'የአስተዳደር ሠራተኛ';

      const mId = resolveOrCreateMember({
        name: hr.name,
        linkedMemberId: hr.linkedMemberId,
        memberCode: hr.linkedMemberCode,
        phone: hr.phone,
        gender: hr.gender,
        educationLevel: hr.educationLevel,
        occupation: catLabel,
        maritalStatus: hr.maritalStatus,
        registeredDate: hr.hireDate,
        photoDataUrl: hr.photoDataUrl,
        photoStorageKey: hr.photoStorageKey,
        photoName: hr.photoName,
        photoUpdatedAt: hr.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      setNestedMatch(matchedSourceIds.hrRecords, unitId, hr.id, mId);

      addMemberActivity(mId, {
        id: `hr_${unitId}_${hr.id}`,
        category: hr.category === 'missionary' ? 'evangelism' : 'ministry',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel:
          depts.length > 0 ? depts.join('፣ ') : hr.missionField || unitLabel,
        serviceOrProgramType: catLabel,
        roleOrTitle: roles.length > 0 ? roles.join('፣ ') : catLabel,
        status: hr.status || 'በስራ ላይ',
        periodOrYear: hr.serviceYears || undefined,
        date: hr.hireDate || undefined,
        detailNote: hr.missionField
          ? `የሚሽን ቦታ፦ ${hr.missionField}`
          : hr.educationLevel || undefined,
        sourceCollection: 'hrRecords',
        sourceRecordId: hr.id
      });

      // Education credentials attached to HR record
      (hr.educationCredentials || []).forEach((cred) => {
        addMemberActivity(mId, {
          id: `hr_cred_${hr.id}_${cred.id}`,
          category: 'education',
          sectorId: unitId,
          sectorLabel: unitLabel,
          placeOrChapel: cred.institution || 'የአገልጋይ/ሠራተኛ ትምህርት መዝገብ',
          serviceOrProgramType: cred.fieldOfStudy
            ? `${cred.title} (${cred.fieldOfStudy})`
            : cred.title,
          roleOrTitle: cred.title,
          status: cred.yearCompleted ? `የተጠናቀቀ (${cred.yearCompleted})` : 'የትምህርት ማስረጃ',
          periodOrYear: cred.yearCompleted || undefined,
          detailNote: cred.notes || undefined,
          sourceCollection: 'hrEducationCredentials',
          sourceRecordId: hr.id
        });
      });

      // Service history entries on HR record
      (hr.serviceHistory || []).forEach((sh) => {
        addMemberActivity(mId, {
          id: `hr_hist_${hr.id}_${sh.id}`,
          category: 'work',
          sectorId: unitId,
          sectorLabel: unitLabel,
          placeOrChapel: sh.sectorOrPlace || unitLabel,
          serviceOrProgramType: 'የቀድሞ/የቆይታ አገልግሎት ታሪክ',
          roleOrTitle: sh.responsibility,
          periodOrYear: [sh.startPeriod, sh.endPeriod].filter(Boolean).join(' – ') || undefined,
          detailNote: sh.notes || undefined,
          sourceCollection: 'hrServiceHistory',
          sourceRecordId: hr.id
        });
      });
    });

    // 1b. Unit Leaders
    (ws.leaders || []).forEach((ldr) => {
      const mId = resolveOrCreateMember({
        name: ldr.name,
        linkedMemberId: ldr.linkedMemberId,
        memberCode: ldr.memberCode,
        phone: ldr.phone,
        gender: ldr.gender,
        registeredDate: ldr.termOrStartDate,
        photoDataUrl: ldr.photoDataUrl,
        photoStorageKey: ldr.photoStorageKey,
        photoName: ldr.photoName,
        photoUpdatedAt: ldr.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      setNestedMatch(matchedSourceIds.deptLeaders, unitId, ldr.id, mId);

      addMemberActivity(mId, {
        id: `ldr_${unitId}_${ldr.id}`,
        category: 'leadership',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: unitLabel,
        serviceOrProgramType: 'የዘርፍ አመራር',
        roleOrTitle: ldr.roleTitle?.trim() || 'የዘርፍ መሪ',
        status: ldr.status || 'ንቁ',
        periodOrYear: ldr.electionTermNumber ? `${ldr.electionTermNumber}ኛ ዙር` : undefined,
        date: ldr.termOrStartDate || undefined,
        detailNote: ldr.notes || undefined,
        sourceCollection: 'leaders',
        sourceRecordId: ldr.id
      });
    });

    // 1c. Chapel Leaders (in chapels_dept)
    (ws.chapelLeaders || []).forEach((cl) => {
      const officialCh = cl.chapel ? resolveOfficialChapel(cl.chapel) : undefined;
      const catName = CHAPEL_LEADER_CAT_BY_ID.get(cl.category) || 'የቻፕል መሪ';
      const mId = resolveOrCreateMember({
        name: cl.name,
        linkedMemberId: cl.linkedMemberId,
        memberCode: cl.memberCode,
        chapel: officialCh,
        phone: cl.phone,
        gender: cl.gender,
        registeredDate: cl.assignedDate,
        photoDataUrl: cl.photoDataUrl,
        photoStorageKey: cl.photoStorageKey,
        photoName: cl.photoName,
        photoUpdatedAt: cl.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.chapelLeaders.set(cl.id, mId);

      addMemberActivity(mId, {
        id: `cl_${cl.id}`,
        category: 'leadership',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: officialCh || cl.chapel || unitLabel,
        serviceOrProgramType: catName,
        roleOrTitle: cl.roleTitle?.trim() ? `${catName} (${cl.roleTitle.trim()})` : catName,
        status: cl.status || 'ንቁ',
        date: cl.assignedDate || undefined,
        detailNote: cl.notes || undefined,
        sourceCollection: 'chapelLeaders',
        sourceRecordId: cl.id
      });
    });

    // 1d. Historical Leaders
    (ws.historicalLeaders || []).forEach((hl) => {
      const mId = resolveOrCreateMember({
        name: hl.name,
        linkedMemberId: hl.linkedMemberId,
        memberCode: hl.memberCode,
        chapel: hl.chapelName,
        phone: hl.phone,
        gender: hl.gender,
        photoDataUrl: hl.photoDataUrl,
        photoStorageKey: hl.photoStorageKey,
        photoName: hl.photoName,
        photoUpdatedAt: hl.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      setNestedMatch(matchedSourceIds.historicalLeaders, unitId, hl.id, mId);

      addMemberActivity(mId, {
        id: `hl_${unitId}_${hl.id}`,
        category: 'leadership',
        sectorId: hl.sectorId && hl.sectorId !== 'other' ? hl.sectorId : unitId,
        sectorLabel: hl.sectorName || unitLabel,
        placeOrChapel: hl.chapelName || hl.sectorName || unitLabel,
        serviceOrProgramType: 'የቀድሞ/ታሪካዊ አመራር',
        roleOrTitle: hl.responsibility,
        status: hl.status || 'ያገለገለ',
        periodOrYear: hl.serviceYear,
        detailNote: hl.notes || undefined,
        sourceCollection: 'historicalLeaders',
        sourceRecordId: hl.id
      });
    });

    // 1e. Department Members across ALL 20 org units
    (ws.members || []).forEach((dm) => {
      const mappedEvangStatus =
        unitId === 'evangelism' ? mapDeptEvangelismStatusToMaster(dm.status) : undefined;
      const mId = resolveOrCreateMember({
        name: dm.name,
        linkedMemberId: dm.linkedMemberId,
        memberCode: dm.memberCode,
        phone: dm.phone,
        gender: dm.gender,
        age: dm.age,
        educationLevel: dm.educationOrLevel,
        registeredDate: dm.joinDate,
        isYouth: unitId === 'youth_ministry' || undefined,
        youthMinistryRole: unitId === 'youth_ministry' ? dm.roleOrClass : undefined,
        evangelismStatus: mappedEvangStatus,
        photoDataUrl: dm.photoDataUrl,
        photoStorageKey: dm.photoStorageKey,
        photoName: dm.photoName,
        photoUpdatedAt: dm.photoUpdatedAt,
        allowAutoCreate: unitId !== 'children_ministry'
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      setNestedMatch(matchedSourceIds.deptMembers, unitId, dm.id, mId);

      const roleLower = String(dm.roleOrClass || '').toLowerCase();
      let category: ChurchMemberActivityCategory = 'ministry';
      if (unitId === 'evangelism') category = 'evangelism';
      else if (unitId === 'elders_council') category = 'leadership';
      else if (unitId === 'love_compassion' && (roleLower.includes('ተረጂ') || roleLower.includes('ድጋፍ'))) {
        category = 'compassion';
      } else if (
        unitId === 'bible_school' &&
        !roleLower.includes('መምህር') &&
        !roleLower.includes('ዲን') &&
        !roleLower.includes('ርዕሰ')
      ) {
        category = 'education';
      }

      addMemberActivity(mId, {
        id: `dm_${unitId}_${dm.id}`,
        category,
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: unitLabel,
        serviceOrProgramType: dm.roleOrClass?.trim() || unitLabel,
        roleOrTitle: dm.roleOrClass?.trim() || 'አባል',
        status: dm.status || 'ንቁ',
        date: dm.joinDate || undefined,
        detailNote:
          [dm.educationOrLevel, dm.notes].filter(Boolean).join(' · ') || undefined,
        sourceCollection: 'departmentMembers',
        sourceRecordId: dm.id
      });

      if (dm.educationOrLevel?.trim() && unitId !== 'bible_school') {
        addMemberActivity(mId, {
          id: `dm_edu_${unitId}_${dm.id}`,
          category: 'education',
          sectorId: unitId,
          sectorLabel: unitLabel,
          placeOrChapel: unitLabel,
          serviceOrProgramType: dm.educationOrLevel.trim(),
          roleOrTitle: dm.educationOrLevel.trim(),
          status: dm.status || 'ንቁ',
          date: dm.joinDate || undefined,
          sourceCollection: 'departmentMembersEducation',
          sourceRecordId: dm.id
        });
      }
    });

    // 1f. Youth Choir Union
    (ws.youthChoirMembers || []).forEach((yc) => {
      const mId = resolveOrCreateMember({
        name: yc.name,
        linkedMemberId: yc.linkedMemberId,
        memberCode: yc.memberCode,
        chapel: yc.chapel,
        phone: yc.phone,
        gender: yc.gender,
        age: yc.age,
        registeredDate: yc.joinDate,
        isYouth: true,
        youthMinistryRole: yc.group ? `መዘምራን (${yc.group})` : 'መዘምራን',
        photoDataUrl: yc.photoDataUrl,
        photoStorageKey: yc.photoStorageKey,
        photoName: yc.photoName,
        photoUpdatedAt: yc.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.youthChoir.set(yc.id, mId);

      addMemberActivity(mId, {
        id: `yc_${yc.id}`,
        category: 'ministry',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: yc.chapel ? resolveOfficialChapel(yc.chapel) : unitLabel,
        serviceOrProgramType: yc.group ? `የወጣቶች መዘምራን ህብረት (${yc.group})` : 'የወጣቶች መዘምራን ህብረት',
        roleOrTitle: yc.roleTitle?.trim() || 'መዘምር',
        status: yc.status || 'ንቁ',
        date: yc.joinDate || undefined,
        detailNote: yc.notes || undefined,
        sourceCollection: 'youthChoirMembers',
        sourceRecordId: yc.id
      });
    });

    // 1g. Youth Worship Leaders Union
    (ws.youthWorshipLeaders || []).forEach((yw) => {
      const mId = resolveOrCreateMember({
        name: yw.name,
        linkedMemberId: yw.linkedMemberId,
        memberCode: yw.memberCode,
        chapel: yw.chapel,
        phone: yw.phone,
        gender: yw.gender,
        age: yw.age,
        registeredDate: yw.joinDate,
        isYouth: true,
        youthMinistryRole: 'የመዝሙር መሪ',
        photoDataUrl: yw.photoDataUrl,
        photoStorageKey: yw.photoStorageKey,
        photoName: yw.photoName,
        photoUpdatedAt: yw.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.youthWorship.set(yw.id, mId);

      addMemberActivity(mId, {
        id: `yw_${yw.id}`,
        category: 'ministry',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: yw.chapel ? resolveOfficialChapel(yw.chapel) : unitLabel,
        serviceOrProgramType: 'የመዝሙር መሪዎች ህብረት',
        roleOrTitle: yw.roleTitle?.trim() || yw.group?.trim() || 'የመዝሙር መሪ',
        status: yw.status || 'ንቁ',
        date: yw.joinDate || undefined,
        detailNote: yw.notes || undefined,
        sourceCollection: 'youthWorshipLeaders',
        sourceRecordId: yw.id
      });
    });

    // 1h. Youth Discipleship & Spiritual Education (መቅህማ, BTCP, etc.)
    (ws.youthDiscipleshipMembers || []).forEach((yd) => {
      const mId = resolveOrCreateMember({
        name: yd.name,
        linkedMemberId: yd.linkedMemberId,
        memberCode: yd.memberCode,
        chapel: yd.chapel,
        phone: yd.phone,
        gender: yd.gender,
        age: yd.age,
        registeredDate: yd.joinDate,
        isYouth: true,
        photoDataUrl: yd.photoDataUrl,
        photoStorageKey: yd.photoStorageKey,
        photoName: yd.photoName,
        photoUpdatedAt: yd.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.youthDisc.set(yd.id, mId);

      const courseName = yd.studyType?.trim()
        ? `${yd.group || 'የደቀ መዝሙርነት ትምህርት'} — ${yd.studyType.trim()}`
        : yd.group?.trim() || 'የደቀ መዝሙርነት ትምህርት';

      addMemberActivity(mId, {
        id: `yd_${yd.id}`,
        category: 'education',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: yd.chapel ? resolveOfficialChapel(yd.chapel) : unitLabel,
        serviceOrProgramType: courseName,
        roleOrTitle: yd.roleTitle?.trim() || 'ተማሪ / ተሳታፊ',
        status: yd.status || 'በመማር ላይ',
        date: yd.joinDate || undefined,
        detailNote: yd.notes || undefined,
        sourceCollection: 'youthDiscipleshipMembers',
        sourceRecordId: yd.id
      });
    });

    // 1i. Evangelism Missionaries
    (ws.missionaryRecords || []).forEach((ms) => {
      const mId = resolveOrCreateMember({
        name: ms.name,
        linkedMemberId: ms.linkedMemberId,
        memberCode: ms.memberCode,
        phone: ms.phone,
        gender: ms.gender,
        educationLevel: ms.educationLevel,
        occupation: 'ሚሽነሪ',
        registeredDate: ms.deployedDate,
        photoDataUrl: ms.photoDataUrl,
        photoStorageKey: ms.photoStorageKey,
        photoName: ms.photoName,
        photoUpdatedAt: ms.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.missionaries.set(ms.id, mId);

      const scopeLabel = getMissionaryScopeLabel(ms.scope, 'am');
      addMemberActivity(mId, {
        id: `ms_${ms.id}`,
        category: 'evangelism',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: ms.missionField || unitLabel,
        serviceOrProgramType: `ሚሽነሪ (${scopeLabel})`,
        roleOrTitle: ms.missionField ? `ሚሽነሪ — ${ms.missionField}` : 'ሚሽነሪ',
        status: ms.status || 'በአገልግሎት ላይ',
        date: ms.deployedDate || undefined,
        detailNote: ms.sendingOrganization
          ? `ላኪ፦ ${ms.sendingOrganization}`
          : ms.notes || undefined,
        sourceCollection: 'missionaryRecords',
        sourceRecordId: ms.id
      });
    });

    // 1j. Missionary Quarterly Reports
    (ws.missionaryReports || []).forEach((rep) => {
      const mId = resolveOrCreateMember({
        name: rep.missionaryName,
        allowAutoCreate: false
      });
      if (mId === null) return;
      const sumMetric = (k: 'witnessed' | 'saved' | 'baptized' | 'discipleship') =>
        (rep.q1?.[k]?.male || 0) +
        (rep.q1?.[k]?.female || 0) +
        (rep.q2?.[k]?.male || 0) +
        (rep.q2?.[k]?.female || 0) +
        (rep.q3?.[k]?.male || 0) +
        (rep.q3?.[k]?.female || 0) +
        (rep.q4?.[k]?.male || 0) +
        (rep.q4?.[k]?.female || 0);
      const wCount = sumMetric('witnessed');
      const sCount = sumMetric('saved');
      const bCount = sumMetric('baptized');
      const dCount = sumMetric('discipleship');

      addMemberActivity(mId, {
        id: `mr_${rep.id}`,
        category: 'work',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: rep.missionField || unitLabel,
        serviceOrProgramType: 'የሚሽነሪ ሩብ ዓመት የስራ ሪፖርት',
        roleOrTitle: rep.missionField || 'የወንጌል መስክ አገልግሎት',
        periodOrYear: rep.year,
        detailNote: `ተመሰከረላቸው ${wCount} · የዳኑ ${sCount} · የተጠመቁ ${bCount} · ደቀ መዝሙርነት ${dCount}`,
        sourceCollection: 'missionaryReports',
        sourceRecordId: rep.id
      });
    });

    // 1k. Evangelism Payment & Pledge Records
    (ws.evangelismPaymentRecords || []).forEach((pr) => {
      const totalPaid = Object.values(pr.monthlyPayments || {}).reduce(
        (sum, v) => sum + (Number(v) || 0),
        0
      );
      const evStatus: EvangelismMemberStatus =
        totalPaid > 0 ? 'paying' : pr.pledgedAmount > 0 ? 'unpaid' : 'unpaid';

      const mId = resolveOrCreateMember({
        name: pr.memberName,
        linkedMemberId: pr.linkedMemberId,
        memberCode: pr.memberCode,
        chapel: pr.chapel,
        phone: pr.phone,
        gender: pr.gender,
        age: pr.age,
        evangelismStatus: evStatus,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.evangPayments.set(pr.id, mId);

      addMemberActivity(mId, {
        id: `ep_${pr.id}`,
        category: 'evangelism',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: pr.chapel ? resolveOfficialChapel(pr.chapel) : unitLabel,
        serviceOrProgramType: 'የወንጌል አገልግሎት አስተዋጽኦ / ቃል ኪዳን',
        roleOrTitle: totalPaid > 0 ? 'እየከፈለ ያለ አባል' : 'ቃል ኪዳን የገባ አባል',
        status: totalPaid > 0 ? 'እየከፈለ' : 'ያልከፈለ',
        periodOrYear: pr.year,
        detailNote: `ቃል ኪዳን፦ ${pr.pledgedAmount || 0} ብር · የተከፈለ፦ ${totalPaid} ብር`,
        sourceCollection: 'evangelismPaymentRecords',
        sourceRecordId: pr.id
      });
    });

    // 1l. Love & Compassion Beneficiaries
    (ws.beneficiaryRecords || []).forEach((ben) => {
      const mId = resolveOrCreateMember({
        name: ben.name,
        linkedMemberId: ben.linkedMemberId,
        memberCode: ben.memberCode,
        chapel: ben.chapel,
        phone: ben.phone,
        gender: ben.gender,
        age: ben.age,
        residence: ben.address,
        registeredDate: ben.startDate,
        photoDataUrl: ben.photoDataUrl,
        photoStorageKey: ben.photoStorageKey,
        photoName: ben.photoName,
        photoUpdatedAt: ben.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.beneficiaries.set(ben.id, mId);

      const typeLabel =
        ben.supportType === 'permanent' ? 'ቋሚ ተረጂ (ድጋፍ ተቀባይ)' : 'ጊዜያዊ ተረጂ (ድጋፍ ተቀባይ)';
      addMemberActivity(mId, {
        id: `ben_${ben.id}`,
        category: 'compassion',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: ben.chapel ? resolveOfficialChapel(ben.chapel) : unitLabel,
        serviceOrProgramType: typeLabel,
        roleOrTitle: ben.aidCategory || typeLabel,
        status: ben.status || 'ንቁ',
        date: ben.startDate || undefined,
        detailNote: ben.monthlyAidAmount
          ? `ወርሃዊ ድጋፍ፦ ${ben.monthlyAidAmount} ብር`
          : ben.notes || undefined,
        sourceCollection: 'beneficiaryRecords',
        sourceRecordId: ben.id
      });
    });

    // 1m. Children Evangelism Records
    (ws.childrenEvangelismRecords || []).forEach((ce) => {
      const mId = resolveOrCreateMember({
        name: ce.childName,
        memberCode: ce.childCode,
        chapel: ce.chapel,
        phone: ce.phone,
        gender: ce.gender,
        age: ce.age,
        parentName: ce.parentName,
        allowAutoCreate: false
      });
      if (mId === null) return;
      const totalPaid = Object.values(ce.monthlyPayments || {}).reduce(
        (sum, v) => sum + (Number(v) || 0),
        0
      );
      addMemberActivity(mId, {
        id: `ce_${ce.id}`,
        category: 'evangelism',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: ce.chapel ? resolveOfficialChapel(ce.chapel) : unitLabel,
        serviceOrProgramType: 'የልጆች የወንጌል ተሳትፎ',
        roleOrTitle: ce.className ? `ተሳታፊ (${ce.className})` : 'የልጆች ወንጌል ተሳታፊ',
        status: ce.status,
        periodOrYear: ce.year,
        detailNote: `ቃል ኪዳን፦ ${ce.pledgedAmount || 0} ብር · የተከፈለ፦ ${totalPaid} ብር`,
        sourceCollection: 'childrenEvangelismRecords',
        sourceRecordId: ce.id
      });
    });

    // 1n. Children Compassion Records
    (ws.childrenCompassionRecords || []).forEach((cc) => {
      const mId = resolveOrCreateMember({
        name: cc.childName,
        memberCode: cc.childCode,
        chapel: cc.chapel,
        phone: cc.phone,
        gender: cc.gender,
        age: cc.age,
        parentName: cc.parentName,
        allowAutoCreate: false
      });
      if (mId === null) return;
      const roleLabel =
        cc.role === 'supporter'
          ? 'ደጋፊ ልጅ'
          : cc.role === 'permanent_beneficiary'
          ? 'ቋሚ ተረጂ ልጅ'
          : cc.role === 'temporary_beneficiary'
          ? 'ጊዜያዊ ተረጂ ልጅ'
          : 'ተሳታፊ';

      addMemberActivity(mId, {
        id: `cc_${cc.id}`,
        category: 'compassion',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: cc.chapel ? resolveOfficialChapel(cc.chapel) : unitLabel,
        serviceOrProgramType: `የልጆች ፍቅርና ርኅራሄ (${cc.aidCategory || roleLabel})`,
        roleOrTitle: roleLabel,
        status: cc.status || 'ንቁ',
        periodOrYear: cc.year,
        detailNote: cc.amount ? `መጠን፦ ${cc.amount} ብር` : cc.notes || undefined,
        sourceCollection: 'childrenCompassionRecords',
        sourceRecordId: cc.id
      });
    });

    // 1o. Children Academic Awards
    (ws.childrenAcademicAwards || []).forEach((aw) => {
      const mId = resolveOrCreateMember({
        name: aw.studentName,
        linkedMemberId: aw.linkedMemberId,
        memberCode: aw.memberCode,
        gender: aw.gender,
        allowAutoCreate: false
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.awards.set(aw.id, mId);

      addMemberActivity(mId, {
        id: `aw_${aw.id}`,
        category: 'award',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: aw.schoolOrClass || unitLabel,
        serviceOrProgramType: aw.awardType,
        roleOrTitle: aw.rankOrAverage ? `ሽልማት (${aw.rankOrAverage})` : 'ተሸላሚ ተማሪ',
        periodOrYear: aw.year,
        date: aw.awardDate || undefined,
        detailNote: aw.prizeGiven ? `የተሰጠው ሽልማት፦ ${aw.prizeGiven}` : aw.notes || undefined,
        sourceCollection: 'childrenAcademicAwards',
        sourceRecordId: aw.id
      });
    });

    // 1p. Bible School Students (Degree & Diploma)
    (ws.bibleSchoolStudents || []).forEach((st) => {
      const mId = resolveOrCreateMember({
        name: st.name,
        linkedMemberId: st.linkedMemberId,
        memberCode: st.memberCode || st.studentCode,
        chapel: st.chapel,
        phone: st.phone,
        gender: st.gender,
        age: st.age,
        registeredDate: st.enrolledDate,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.bibleStudents.set(st.id, mId);

      const progLabel = st.program === 'degree' ? 'ድግሪ (Degree)' : 'ዲፕሎማ (Diploma)';
      const semLabel =
        st.semester === 'sem1'
          ? '1ኛ ሴሚስተር'
          : st.semester === 'sem2'
          ? '2ኛ ሴሚስተር'
          : 'ክረምት (Summer)';

      addMemberActivity(mId, {
        id: `bs_st_${st.id}`,
        category: 'education',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: st.chapel ? resolveOfficialChapel(st.chapel) : unitLabel,
        serviceOrProgramType: `የመጽሐፍ ቅዱስ ት/ቤት — ${progLabel}`,
        roleOrTitle: `${st.yearLevel || 'ተማሪ'} (${semLabel})`,
        status: st.status || 'በመማር ላይ',
        periodOrYear: st.academicYear,
        date: st.enrolledDate || undefined,
        detailNote: [st.studyMode, st.studentCode ? `ኮድ፦ ${st.studentCode}` : '']
          .filter(Boolean)
          .join(' · ') || undefined,
        sourceCollection: 'bibleSchoolStudents',
        sourceRecordId: st.id
      });
    });

    // 1q. Bible School Teachers
    (ws.bibleSchoolTeachers || []).forEach((bt) => {
      const mId = resolveOrCreateMember({
        name: bt.name,
        linkedMemberId: bt.linkedMemberId,
        memberCode: bt.memberCode,
        chapel: bt.chapel,
        phone: bt.phone,
        gender: bt.gender,
        educationLevel: bt.qualification,
        occupation: 'የመጽሐፍ ቅዱስ ት/ቤት መምህር',
        registeredDate: bt.startDate,
        photoDataUrl: bt.photoDataUrl,
        photoStorageKey: bt.photoStorageKey,
        photoName: bt.photoName,
        photoUpdatedAt: bt.photoUpdatedAt,
        allowAutoCreate: true
      });
      if (mId === null) return;
      matchedLinksCount += 1;
      matchedSourceIds.bibleTeachers.set(bt.id, mId);

      const scopeAm =
        bt.programScope === 'degree'
          ? 'ድግሪ'
          : bt.programScope === 'diploma'
          ? 'ዲፕሎማ'
          : 'ድግሪ እና ዲፕሎማ';

      addMemberActivity(mId, {
        id: `bs_tc_${bt.id}`,
        category: 'ministry',
        sectorId: unitId,
        sectorLabel: unitLabel,
        placeOrChapel: bt.chapel ? resolveOfficialChapel(bt.chapel) : unitLabel,
        serviceOrProgramType: `የመጽሐፍ ቅዱስ ት/ቤት መምህር (${scopeAm})`,
        roleOrTitle: bt.coursesTaught
          ? `መምህር — ${bt.coursesTaught}`
          : 'የመጽሐፍ ቅዱስ ት/ቤት መምህር',
        status: bt.status || 'ንቁ',
        date: bt.startDate || undefined,
        detailNote: bt.qualification ? `የትምህርት ደረጃ፦ ${bt.qualification}` : undefined,
        sourceCollection: 'bibleSchoolTeachers',
        sourceRecordId: bt.id
      });
    });

    // 1r. Spiritual Member Movements (Incoming/Outgoing Transfers, Deceased, Newlyweds)
    (ws.spiritualMovements || []).forEach((sm) => {
      const catMeta: Record<
        SpiritualMemberMovementRecord['category'],
        { title: string; status: string }
      > = {
        incoming_transfer: { title: 'በመሸኛ የመጣ አባል', status: 'በመሸኛ የገባ' },
        outgoing_transfer: { title: 'በመሸኛ የወጣ አባል', status: 'በመሸኛ የወጣ' },
        deceased: { title: 'በሞት ያረፈ አባል', status: 'ያረፈ/ች' },
        newlywed: { title: 'አዲስ ተጋቢ (ጋብቻ)', status: 'ባለትዳር' }
      };
      const meta = catMeta[sm.category] || { title: 'መንፈሳዊ እንቅስቃሴ', status: 'ተመዝግቧል' };

      const mId = resolveOrCreateMember({
        name: sm.personName,
        linkedMemberId: sm.linkedMemberId,
        memberCode: sm.memberCode,
        chapel: sm.chapel,
        phone: sm.phone,
        gender: sm.gender,
        age: sm.age,
        maritalStatus: sm.category === 'newlywed' ? 'ባለትዳር' : undefined,
        registeredDate: sm.eventDate,
        allowAutoCreate: true
      });
      if (mId !== null) {
        matchedLinksCount += 1;
        matchedSourceIds.movementsPrimary.set(sm.id, mId);

        const detailParts: string[] = [];
        if (sm.churchName) detailParts.push(`ቤተክርስቲያን፦ ${sm.churchName}`);
        if (sm.spouseName) detailParts.push(`የትዳር ጓደኛ፦ ${sm.spouseName}`);
        if (sm.letterRefNumber) detailParts.push(`ደብዳቤ ቁጥር፦ ${sm.letterRefNumber}`);
        if (sm.officiatingMinister) detailParts.push(`አስተባባሪ አገልጋይ፦ ${sm.officiatingMinister}`);
        if (sm.burialPlace) detailParts.push(`መካነ መቃብር፦ ${sm.burialPlace}`);

        addMemberActivity(mId, {
          id: `mov_p_${sm.id}`,
          category: 'movement',
          sectorId: unitId,
          sectorLabel: unitLabel,
          placeOrChapel: sm.chapel ? resolveOfficialChapel(sm.chapel) : sm.churchName || unitLabel,
          serviceOrProgramType: meta.title,
          roleOrTitle: meta.title,
          status: meta.status,
          periodOrYear: sm.year,
          date: sm.eventDate || undefined,
          detailNote: detailParts.join(' · ') || sm.notes || undefined,
          sourceCollection: 'spiritualMovements',
          sourceRecordId: sm.id
        });
      }

      // If newlywed, also link/register spouse!
      if (sm.category === 'newlywed' && isValidPersonName(sm.spouseName)) {
        const spouseGender =
          normalizeGenderValue(sm.gender) === 'ወ'
            ? 'ሴ'
            : normalizeGenderValue(sm.gender) === 'ሴ'
            ? 'ወ'
            : undefined;
        const spId = resolveOrCreateMember({
          name: sm.spouseName,
          linkedMemberId: sm.spouseLinkedMemberId,
          chapel: sm.chapel,
          phone: sm.spousePhone,
          gender: spouseGender,
          maritalStatus: 'ባለትዳር',
          registeredDate: sm.eventDate,
          allowAutoCreate: true
        });
        if (spId !== null) {
          matchedSourceIds.movementsSpouse.set(sm.id, spId);
          addMemberActivity(spId, {
            id: `mov_sp_${sm.id}`,
            category: 'movement',
            sectorId: unitId,
            sectorLabel: unitLabel,
            placeOrChapel: sm.chapel ? resolveOfficialChapel(sm.chapel) : unitLabel,
            serviceOrProgramType: 'አዲስ ተጋቢ (ጋብቻ)',
            roleOrTitle: `ከ ${sm.personName} ጋር የተጋባ/ች`,
            status: 'ባለትዳር',
            periodOrYear: sm.year,
            date: sm.eventDate || undefined,
            detailNote: sm.ceremonyPlace ? `ቦታ፦ ${sm.ceremonyPlace}` : undefined,
            sourceCollection: 'spiritualMovementsSpouse',
            sourceRecordId: sm.id
          });
        }
      }
    });

    // 1s. Unit Annual Plan Execution Logs (performedBy)
    (ws.plans || []).forEach((plan) => {
      (plan.executionLogs || []).forEach((log) => {
        const performers = splitMultiPersonText(log.performedBy);
        performers.forEach((pName, pIdx) => {
          const mId = resolveOrCreateMember({
            name: pName,
            allowAutoCreate: pName.split(/\s+/).length >= 2
          });
          if (mId === null) return;
          addMemberActivity(mId, {
            id: `ex_${unitId}_${plan.id}_${log.id}_${pIdx}`,
            category: 'work',
            sectorId: unitId,
            sectorLabel: unitLabel,
            placeOrChapel: log.locationOrNotes || unitLabel,
            serviceOrProgramType: 'የዕቅድ አፈጻጸም ስራ',
            roleOrTitle: log.workTitle || plan.task,
            status: 'ተከናውኗል',
            periodOrYear: plan.year || undefined,
            date: log.date || undefined,
            detailNote: log.quantity ? `መጠን፦ ${log.quantity} ${plan.unit || ''}`.trim() : undefined,
            sourceCollection: 'planExecutionLogs',
            sourceRecordId: log.id
          });
        });
      });
    });
  });

  // =========================================================================
  // 2. ROOT COLLECTIONS (Teachers, Choir, Spiritual, ChurchChildren, Students, Plans, Letters, Governance)
  // =========================================================================

  // 2a. Root Sunday School Teachers
  (data.teachers || []).forEach((tc) => {
    const mId = resolveOrCreateMember({
      name: tc.name,
      linkedMemberId: tc.linkedMemberId,
      memberCode: tc.memberCode,
      phone: tc.phone,
      occupation: 'የሰንበት ት/ቤት መምህር',
      photoDataUrl: tc.photoDataUrl,
      photoStorageKey: tc.photoStorageKey,
      photoName: tc.photoName,
      photoUpdatedAt: tc.photoUpdatedAt,
      allowAutoCreate: true
    });
    if (mId === null) return;
    matchedLinksCount += 1;
    matchedSourceIds.teachers.set(tc.id, mId);

    addMemberActivity(mId, {
      id: `tc_${tc.id}`,
      category: 'ministry',
      sectorId: 'children_ministry',
      sectorLabel: UNIT_NAME_BY_ID.get('children_ministry') || 'የሕፃናትና የልጆች አገልግሎት',
      placeOrChapel: tc.assignedClass || 'ሰንበት ት/ቤት',
      serviceOrProgramType: 'የሰንበት ት/ቤት መምህር',
      roleOrTitle: tc.assignedClass
        ? `መምህር — ${tc.assignedClass}${tc.assignedSubject ? ` (${tc.assignedSubject})` : ''}`
        : 'የሰንበት ት/ቤት መምህር',
      status: 'ንቁ',
      sourceCollection: 'teachers',
      sourceRecordId: tc.id
    });
  });

  // 2b. Root Choir Members
  (data.choirMembers || []).forEach((cm) => {
    const grp = cm.group?.trim() || 'መዘምራን';
    const isLeader = grp.includes('መዝሙር መሪ');
    const mId = resolveOrCreateMember({
      name: cm.name,
      linkedMemberId: cm.linkedMemberId,
      memberCode: cm.memberCode,
      phone: cm.phone,
      gender: cm.gender,
      age: cm.age,
      photoDataUrl: cm.photoDataUrl,
      photoStorageKey: cm.photoStorageKey,
      photoName: cm.photoName,
      photoUpdatedAt: cm.photoUpdatedAt,
      allowAutoCreate: false
    });
    if (mId === null) return;
    matchedLinksCount += 1;
    matchedSourceIds.choirMembers.set(cm.id, mId);

    addMemberActivity(mId, {
      id: `ch_${cm.id}`,
      category: 'ministry',
      sectorId: 'children_ministry',
      sectorLabel: UNIT_NAME_BY_ID.get('children_ministry') || 'የሕፃናትና የልጆች አገልግሎት',
      placeOrChapel: grp,
      serviceOrProgramType: isLeader ? 'የመዝሙር መሪዎች ህብረት' : 'መዘምራን ህብረት',
      roleOrTitle: grp,
      status: 'ንቁ',
      sourceCollection: 'choirMembers',
      sourceRecordId: cm.id
    });
  });

  // 2c. Root Spiritual Study Members
  (data.spiritualMembers || []).forEach((sp) => {
    const grp = sp.group?.trim() || 'መንፈሳዊ ጥናት';
    const st = sp.studyType?.trim();
    const courseLabel = st ? `${grp} — ${st}` : grp;

    const mId = resolveOrCreateMember({
      name: sp.name,
      linkedMemberId: sp.linkedMemberId,
      memberCode: sp.memberCode,
      gender: sp.gender,
      age: sp.age,
      photoDataUrl: sp.photoDataUrl,
      photoStorageKey: sp.photoStorageKey,
      photoName: sp.photoName,
      photoUpdatedAt: sp.photoUpdatedAt,
      allowAutoCreate: false
    });
    if (mId === null) return;
    matchedLinksCount += 1;
    matchedSourceIds.spiritualMembers.set(sp.id, mId);

    addMemberActivity(mId, {
      id: `sp_${sp.id}`,
      category: 'education',
      sectorId: 'spiritual_council',
      sectorLabel: UNIT_NAME_BY_ID.get('spiritual_council') || 'መንፈሳዊ ዘርፍ',
      placeOrChapel: grp,
      serviceOrProgramType: courseLabel,
      roleOrTitle: courseLabel,
      status: 'በመማር ላይ',
      sourceCollection: 'spiritualMembers',
      sourceRecordId: sp.id
    });
  });

  // 2d. Root Church Children (0–14)
  (data.churchChildren || []).forEach((c) => {
    const officialCh = resolveOfficialChapel(c.chapel || '');
    const mId = resolveOrCreateMember({
      name: c.name,
      linkedMemberId: c.linkedMemberId,
      memberCode: c.memberCode,
      chapel: officialCh,
      phone: c.phone,
      gender: c.gender,
      age: c.age,
      educationLevel: c.educationLevel,
      occupation: c.occupation,
      parentName: c.parentName,
      residence: c.residence,
      isBaptized: c.isBaptized,
      registeredDate: c.registeredDate,
      photoDataUrl: c.photoDataUrl,
      photoStorageKey: c.photoStorageKey,
      photoName: c.photoName,
      photoUpdatedAt: c.photoUpdatedAt,
      allowAutoCreate: false
    });
    if (mId === null) return;
    matchedLinksCount += 1;
    matchedSourceIds.churchChildren.set(c.id, mId);

    addMemberActivity(mId, {
      id: `cc_reg_${c.id}`,
      category: 'registry',
      sectorId: 'children_ministry',
      sectorLabel: 'የልጆች ቋት (0-14 ዓመት)',
      placeOrChapel: officialCh,
      serviceOrProgramType: 'የአጥቢያ ልጆች መዝገብ',
      roleOrTitle: c.educationLevel || 'ልጅ (0-14)',
      date: c.registeredDate || undefined,
      detailNote: c.parentName ? `ወላጅ፦ ${c.parentName}` : undefined,
      sourceCollection: 'churchChildren',
      sourceRecordId: c.id
    });
  });

  // 2e. Root Sunday School Students across ALL Academic Years
  // IMPORTANT: Sunday School students live strictly in Children's Ministry and NEVER
  // auto-create new ChurchMember entries; when matched against existing ChurchMembers,
  // their enrolled Sunday School class/book is attached onto the member's database record.
  const ssClassByMemberId = new Map<
    number,
    { latestYearNum: number; latestYear: string; latestClass: string }
  >();
  const ssExactNameToClass = new Map<string, string>();
  const ssTwoPartNameToClass = new Map<string, string>();

  const sortedStudentYears = Object.entries(data.students || {}).sort(([yA], [yB]) => {
    const nA = parseInt(yA, 10);
    const nB = parseInt(yB, 10);
    if (!Number.isNaN(nA) && !Number.isNaN(nB) && nA !== nB) return nA - nB;
    return yA.localeCompare(yB);
  });

  sortedStudentYears.forEach(([year, classesMap]) => {
    if (!classesMap || typeof classesMap !== 'object') return;
    const yearNum = parseInt(year, 10) || 0;
    Object.entries(classesMap).forEach(([className, list]) => {
      if (!Array.isArray(list)) return;
      const yrClassKey = `${year}|${className}`;
      list.forEach((st) => {
        const normSt = normalizeAmharicSearchText(st?.name);
        if (normSt) {
          ssExactNameToClass.set(normSt, className);
          const parts = normSt.split(' ').filter(Boolean);
          if (parts.length >= 2) {
            ssTwoPartNameToClass.set(`${parts[0]} ${parts[1]}`, className);
          }
        }

        const mId = resolveOrCreateMember({
          name: st.name,
          linkedMemberId: st.linkedMemberId,
          memberCode: st.memberCode,
          chapel: st.chapel,
          phone: st.phone,
          gender: st.gender,
          age: st.age,
          parentName: st.parentName,
          occupation: 'ተማሪ',
          photoDataUrl: st.photoDataUrl,
          photoStorageKey: st.photoStorageKey,
          photoName: st.photoName,
          photoUpdatedAt: st.photoUpdatedAt,
          allowAutoCreate: false
        });
        if (mId === null) return;
        matchedLinksCount += 1;
        setNestedMatch(matchedSourceIds.students, yrClassKey, st.id, mId);

        const prevSs = ssClassByMemberId.get(mId);
        if (!prevSs || yearNum >= prevSs.latestYearNum) {
          ssClassByMemberId.set(mId, {
            latestYearNum: yearNum,
            latestYear: year,
            latestClass: className
          });
        }

        const totalScore = Number(st.total ?? (st.m1 + st.m2 + st.m3 + st.m4 + st.m5 + st.m6 + st.m7));
        addMemberActivity(mId, {
          id: `ss_${year}_${className}_${st.id}`,
          category: 'education',
          sectorId: 'children_ministry',
          sectorLabel: UNIT_NAME_BY_ID.get('children_ministry') || 'የሰንበት ትምህርት ቤት',
          placeOrChapel: st.chapel ? resolveOfficialChapel(st.chapel) : className,
          serviceOrProgramType: `ሰንበት ትምህርት ቤት — ${className}`,
          roleOrTitle: className,
          status: 'ተማሪ',
          periodOrYear: year,
          detailNote:
            totalScore > 0
              ? `ውጤት፦ ${totalScore}/100${st.rank ? ` · ደረጃ፦ ${st.rank}` : ''}`
              : undefined,
          sourceCollection: 'students',
          sourceRecordId: st.id
        });
      });
    });
  });

  // 2f. Root Annual Plans Execution Logs
  (data.plans || []).forEach((plan) => {
    (plan.executionLogs || []).forEach((log) => {
      const performers = splitMultiPersonText(log.performedBy);
      performers.forEach((pName, pIdx) => {
        const mId = resolveOrCreateMember({
          name: pName,
          allowAutoCreate: false
        });
        if (mId === null) return;
        addMemberActivity(mId, {
          id: `root_ex_${plan.id}_${log.id}_${pIdx}`,
          category: 'work',
          sectorId: 'children_ministry',
          sectorLabel: UNIT_NAME_BY_ID.get('children_ministry') || 'የሕፃናትና የልጆች አገልግሎት',
          placeOrChapel: log.locationOrNotes || 'ሰንበት ትምህርት ቤት',
          serviceOrProgramType: 'የዕቅድ አፈጻጸም ስራ',
          roleOrTitle: log.workTitle || plan.task,
          status: 'ተከናውኗል',
          periodOrYear: plan.year || undefined,
          date: log.date || undefined,
          detailNote: log.quantity ? `መጠን፦ ${log.quantity} ${plan.unit || ''}`.trim() : undefined,
          sourceCollection: 'rootPlanExecutionLogs',
          sourceRecordId: log.id
        });
      });
    });
  });

  // 2g. Official Church Letters (Serving sectors, roles, studied teachings, baptism/supper/tithe)
  (data.officialLetters || []).forEach((ltr) => {
    const mId = resolveOrCreateMember({
      name: ltr.subjectName,
      linkedMemberId: ltr.subjectId,
      memberCode: ltr.memberCode,
      chapel: ltr.subjectChapel,
      phone: ltr.subjectPhone,
      gender: ltr.subjectGender,
      maritalStatus: ltr.subjectMaritalStatus,
      isBaptized: ltr.isBaptized,
      takesLordsSupper: ltr.takesLordsSupper,
      paysTithe: ltr.paysTithe,
      photoDataUrl: ltr.subjectPhotoDataUrl,
      allowAutoCreate: true
    });
    if (mId === null) return;
    matchedLinksCount += 1;
    matchedSourceIds.officialLetters.set(ltr.id, mId);

    const letterTypeLabels: Record<OfficialChurchLetterRecord['letterType'], string> = {
      support: 'የድጋፍ ደብዳቤ',
      transfer: 'የመሸኛ/ዝውውር ደብዳቤ',
      experience: 'የአገልግሎት ልምድ ደብዳቤ',
      recommendation: 'የምስክርነት ደብዳቤ',
      other: ltr.customLetterTypeTitle || 'ይፋዊ ደብዳቤ'
    };

    addMemberActivity(mId, {
      id: `ltr_${ltr.id}`,
      category: 'work',
      sectorId: ltr.issuerOffice || 'office',
      sectorLabel: 'ይፋዊ የቤተክርስቲያን ደብዳቤዎች',
      placeOrChapel: ltr.subjectChapel
        ? resolveOfficialChapel(ltr.subjectChapel)
        : ltr.destinationChurchName || 'ጽሕፈት ቤት',
      serviceOrProgramType: letterTypeLabels[ltr.letterType] || 'ይፋዊ ደብዳቤ',
      roleOrTitle:
        (ltr.servedRoles || []).join('፣ ') ||
        ltr.letterSubjectLine ||
        letterTypeLabels[ltr.letterType],
      periodOrYear: ltr.year,
      date: ltr.issueDate || undefined,
      detailNote: `ቁጥር፦ ${ltr.letterNumber}${
        ltr.destinationChurchName ? ` · መድረሻ፦ ${ltr.destinationChurchName}` : ''
      }`,
      sourceCollection: 'officialLetters',
      sourceRecordId: ltr.id
    });

    (ltr.studiedTeachings || []).forEach((teaching, tIdx) => {
      if (!teaching?.trim()) return;
      addMemberActivity(mId, {
        id: `ltr_t_${ltr.id}_${tIdx}`,
        category: 'education',
        sectorId: ltr.issuerOffice || 'spiritual_council',
        sectorLabel: 'በደብዳቤ የተረጋገጠ ትምህርት',
        placeOrChapel: ltr.subjectChapel ? resolveOfficialChapel(ltr.subjectChapel) : 'ቤተክርስቲያን',
        serviceOrProgramType: teaching.trim(),
        roleOrTitle: teaching.trim(),
        periodOrYear: ltr.year,
        date: ltr.issueDate || undefined,
        sourceCollection: 'officialLettersTeachings',
        sourceRecordId: ltr.id
      });
    });
  });

  // 2h. Governance Records (Ordinances, Handovers, Pastoral Cases, Council Sessions)
  const gov = data.governance;
  if (gov && typeof gov === 'object') {
    const ordTypeLabel: Record<string, string> = {
      baptism: 'የጥምቀት ሥርዓት',
      lords_supper: 'የጌታ እራት ሥርዓት',
      marriage_blessing: 'የጋብቻ ቡራኬ',
      sick_anointing: 'የሕሙማን ጸሎትና ቅብዓት',
      baby_blessing: 'የሕፃናት ቡራኬ'
    };
    (gov.ordinanceLogs || []).forEach((ord) => {
      const ch = ord.chapel ? resolveOfficialChapel(ord.chapel) : 'ቤተክርስቲያን';
      splitMultiPersonText(ord.officiatingMinisters).forEach((name, idx) => {
        const mId = resolveOrCreateMember({ name, chapel: ch, allowAutoCreate: false });
        addMemberActivity(mId, {
          id: `ord_m_${ord.id}_${idx}`,
          category: 'work',
          sectorId: 'spiritual_council',
          sectorLabel: UNIT_NAME_BY_ID.get('spiritual_council') || 'መንፈሳዊ ዘርፍ',
          placeOrChapel: ch,
          serviceOrProgramType: ordTypeLabel[ord.ordinanceType] || 'መንፈሳዊ ሥርዓት',
          roleOrTitle: 'አስተባባሪ/ፈጻሚ አገልጋይ',
          periodOrYear: ord.year,
          date: ord.date,
          detailNote: ord.notes || undefined,
          sourceCollection: 'ordinanceLogs',
          sourceRecordId: ord.id
        });
      });
      splitMultiPersonText(ord.participantNames).forEach((name, idx) => {
        const mId = resolveOrCreateMember({ name, chapel: ch, allowAutoCreate: false });
        addMemberActivity(mId, {
          id: `ord_p_${ord.id}_${idx}`,
          category: 'movement',
          sectorId: 'spiritual_council',
          sectorLabel: UNIT_NAME_BY_ID.get('spiritual_council') || 'መንፈሳዊ ዘርፍ',
          placeOrChapel: ch,
          serviceOrProgramType: ordTypeLabel[ord.ordinanceType] || 'መንፈሳዊ ሥርዓት',
          roleOrTitle: 'ተካፋይ/ተቀባይ',
          periodOrYear: ord.year,
          date: ord.date,
          sourceCollection: 'ordinanceLogsParticipants',
          sourceRecordId: ord.id
        });
      });
    });

    (gov.handoverRecords || []).forEach((hd) => {
      const uName = hd.unitName || UNIT_NAME_BY_ID.get(hd.unitId) || hd.unitId;
      [
        { name: hd.outgoingLeader, role: `አስረካቢ መሪ (${uName})`, tag: 'out' },
        { name: hd.incomingLeader, role: `ተረካቢ መሪ (${uName})`, tag: 'in' }
      ].forEach((entry) => {
        const mId = resolveOrCreateMember({ name: entry.name, allowAutoCreate: true });
        addMemberActivity(mId, {
          id: `hd_${hd.id}_${entry.tag}`,
          category: 'leadership',
          sectorId: hd.unitId || 'auditor',
          sectorLabel: uName,
          placeOrChapel: uName,
          serviceOrProgramType: 'የአመራር ርክክብ መዝገብ',
          roleOrTitle: entry.role,
          status: hd.status === 'completed' ? 'የተጠናቀቀ ርክክብ' : 'በሂደት ላይ',
          periodOrYear: hd.year,
          date: hd.handoverDate,
          sourceCollection: 'handoverRecords',
          sourceRecordId: hd.id
        });
      });
    });

    (gov.pastoralCases || []).forEach((pc) => {
      const mId = resolveOrCreateMember({
        name: pc.subjectName,
        chapel: pc.chapel,
        allowAutoCreate: false
      });
      addMemberActivity(mId, {
        id: `pc_${pc.id}`,
        category: 'work',
        sectorId: 'elders_council',
        sectorLabel: UNIT_NAME_BY_ID.get('elders_council') || 'የሽማግሌዎች ጉባኤ',
        placeOrChapel: pc.chapel ? resolveOfficialChapel(pc.chapel) : pc.unitOrGroup || 'ሽማግሌዎች ጉባኤ',
        serviceOrProgramType: 'የምክር እና እረኝነት ክትትል',
        roleOrTitle: pc.stage,
        periodOrYear: pc.year,
        date: pc.openedDate,
        detailNote: pc.outcome || undefined,
        sourceCollection: 'pastoralCases',
        sourceRecordId: pc.id
      });
    });

    (gov.councilSessions || []).forEach((cs) => {
      (cs.attendeeNames || []).forEach((attName, idx) => {
        const mId = resolveOrCreateMember({ name: attName, allowAutoCreate: false });
        addMemberActivity(mId, {
          id: `cs_${cs.id}_${idx}`,
          category: 'leadership',
          sectorId: 'elders_council',
          sectorLabel: UNIT_NAME_BY_ID.get('elders_council') || 'የሽማግሌዎች ጉባኤ',
          placeOrChapel: 'የሽማግሌዎች ጉባኤ ስብሰባ',
          serviceOrProgramType: cs.meetingType === 'thursday_weekly' ? 'ሐሙስ ቋሚ ስብሰባ' : 'አስቸኳይ ስብሰባ',
          roleOrTitle: 'ተሳታፊ የጉባኤ አባል',
          periodOrYear: cs.year,
          date: cs.meetingDate,
          sourceCollection: 'councilSessions',
          sourceRecordId: cs.id
        });
      });
    });
  }

  // =========================================================================
  // 3. ASSIGN SEQUENTIAL CODES TO NEWLY AUTO-CREATED MEMBERS (Preserves existing codes)
  // =========================================================================
  let codedWorkingMembers = workingMembers;
  if (membersArrayChanged || membersNeedCodeOrOrderSync(workingMembers)) {
    codedWorkingMembers = assignSequentialCodesAndSortMembers(workingMembers);
  }

  // Build final lookup by member.id for assigned memberCode + familyCode + record attachment
  const finalMemberById = new Map<number, ChurchMember>();
  const finalMembers: ChurchMember[] = codedWorkingMembers.map((m) => {
    const enrich = enrichmentByMemberId.get(m.id);
    const nextRecords = recordsByMemberId.get(m.id);
    const nextSectorSet = sectorIdsByMemberId.get(m.id);
    const nextSectorIds =
      nextSectorSet && nextSectorSet.size > 0 ? Array.from(nextSectorSet).sort() : undefined;

    let itemChanged = false;

    const nextPhone = m.phone || enrich?.phone;
    if (nextPhone !== m.phone) itemChanged = true;

    const nextEdu = m.educationLevel || enrich?.educationLevel;
    if (nextEdu !== m.educationLevel) itemChanged = true;

    const nextOcc = m.occupation || enrich?.occupation;
    if (nextOcc !== m.occupation) itemChanged = true;

    const nextParent = m.parentName || enrich?.parentName;
    if (nextParent !== m.parentName) itemChanged = true;

    const nextRes = m.residence || enrich?.residence;
    if (nextRes !== m.residence) itemChanged = true;

    const nextIsYouth = m.isYouth || enrich?.isYouth;
    if (nextIsYouth !== m.isYouth) itemChanged = true;

    const nextYouthRole = m.youthMinistryRole || enrich?.youthMinistryRole;
    if (nextYouthRole !== m.youthMinistryRole) itemChanged = true;

    const nextEvang =
      (!m.evangelismStatus || m.evangelismStatus === 'not_member') && enrich?.evangelismStatus
        ? enrich.evangelismStatus
        : m.evangelismStatus;
    if (nextEvang !== m.evangelismStatus) itemChanged = true;

    const nextBaptized = m.isBaptized !== undefined ? m.isBaptized : enrich?.isBaptized;
    if (nextBaptized !== m.isBaptized) itemChanged = true;

    const nextSupper =
      m.takesLordsSupper !== undefined ? m.takesLordsSupper : enrich?.takesLordsSupper;
    if (nextSupper !== m.takesLordsSupper) itemChanged = true;

    const nextTithe = m.paysTithe !== undefined ? m.paysTithe : enrich?.paysTithe;
    if (nextTithe !== m.paysTithe) itemChanged = true;

    const nextMarital = m.maritalStatus || enrich?.maritalStatus;
    if (nextMarital !== m.maritalStatus) itemChanged = true;

    const nextPhotoUrl = m.photoDataUrl || enrich?.photoDataUrl;
    const nextPhotoKey = m.photoStorageKey || enrich?.photoStorageKey;
    const nextPhotoName = m.photoName || enrich?.photoName;
    const nextPhotoUpdatedAt = m.photoUpdatedAt || enrich?.photoUpdatedAt;
    if (
      nextPhotoUrl !== m.photoDataUrl ||
      nextPhotoKey !== m.photoStorageKey ||
      nextPhotoName !== m.photoName ||
      nextPhotoUpdatedAt !== m.photoUpdatedAt
    ) {
      itemChanged = true;
    }

    if (!sectorRecordsEqual(m.linkedSectorRecords, nextRecords)) {
      itemChanged = true;
    }
    if (!stringArraysEqual(m.linkedSectorIds, nextSectorIds)) {
      itemChanged = true;
    }

    const matchedSs = ssClassByMemberId.get(m.id);
    const nextSsClass = matchedSs?.latestClass || undefined;
    if (nextSsClass !== m.sundaySchoolClass) {
      itemChanged = true;
    }
    const existingManualCourses = (m.spiritualCourses || []).filter(
      (c) => !/^ሰንበት\s*ት\/ቤት\s*\(.+\)$/.test(String(c || '').trim())
    );
    const nextCoursesArr = matchedSs
      ? [...existingManualCourses, `ሰንበት ት/ቤት (${matchedSs.latestClass})`]
      : existingManualCourses;
    const nextSpiritualCourses = nextCoursesArr.length > 0 ? nextCoursesArr : undefined;
    if (!stringArraysEqual(m.spiritualCourses, nextSpiritualCourses)) {
      itemChanged = true;
    }

    const updatedMember: ChurchMember = itemChanged
      ? {
          ...m,
          phone: nextPhone,
          educationLevel: nextEdu,
          occupation: nextOcc,
          parentName: nextParent,
          residence: nextRes,
          isYouth: nextIsYouth,
          youthMinistryRole: nextYouthRole,
          evangelismStatus: nextEvang,
          isBaptized: nextBaptized,
          takesLordsSupper: nextSupper,
          paysTithe: nextTithe,
          maritalStatus: nextMarital,
          photoDataUrl: nextPhotoUrl,
          photoStorageKey: nextPhotoKey,
          photoName: nextPhotoName,
          photoUpdatedAt: nextPhotoUpdatedAt,
          sundaySchoolClass: nextSsClass,
          spiritualCourses: nextSpiritualCourses,
          linkedSectorIds: nextSectorIds,
          linkedSectorRecords: nextRecords && nextRecords.length > 0 ? nextRecords : undefined
        }
      : m;

    if (itemChanged) membersArrayChanged = true;
    finalMemberById.set(updatedMember.id, updatedMember);
    return updatedMember;
  });

  if (finalMembers.length !== originalMembers.length) {
    membersArrayChanged = true;
  }

  // =========================================================================
  // 4. WRITE BACK EXPLICIT `linkedMemberId` & `memberCode` ON SOURCE RECORDS
  // =========================================================================
  let anySourceChanged = false;

  const patchSimpleList = <T extends { id: number; linkedMemberId?: number; memberCode?: string }>(
    list: T[] | undefined,
    matchMap: Map<number, number>
  ): { next: T[] | undefined; changed: boolean } => {
    if (!Array.isArray(list) || (matchMap.size === 0 && removedPhantomIds.size === 0)) {
      return { next: list, changed: false };
    }
    let changed = false;
    const next = list.map((item) => {
      const targetId = matchMap.get(item.id);
      if (targetId === undefined) {
        const hadRemovedId =
          item.linkedMemberId !== undefined && removedPhantomIds.has(item.linkedMemberId);
        const itemCodeKey = normalizeCodeForLookup(item.memberCode);
        const hadRemovedCode = Boolean(itemCodeKey && removedPhantomCodes.has(itemCodeKey));
        if (hadRemovedId || hadRemovedCode) {
          changed = true;
          return {
            ...item,
            linkedMemberId: hadRemovedId ? undefined : item.linkedMemberId,
            memberCode: hadRemovedCode ? undefined : item.memberCode
          };
        }
        return item;
      }
      const targetMember = finalMemberById.get(targetId);
      const targetCode = targetMember?.memberCode;
      if (
        item.linkedMemberId !== targetId ||
        (targetCode && item.memberCode !== targetCode)
      ) {
        changed = true;
        return {
          ...item,
          linkedMemberId: targetId,
          ...(targetCode ? { memberCode: targetCode } : {})
        };
      }
      return item;
    });
    return { next: changed ? next : list, changed };
  };

  const patchedTeachers = patchSimpleList<Teacher>(data.teachers, matchedSourceIds.teachers);
  if (patchedTeachers.changed) anySourceChanged = true;

  const patchedChoir = patchSimpleList<ChoirMember>(data.choirMembers, matchedSourceIds.choirMembers);
  if (patchedChoir.changed) anySourceChanged = true;

  const patchedSpiritual = patchSimpleList<SpiritualMember>(
    data.spiritualMembers,
    matchedSourceIds.spiritualMembers
  );
  if (patchedSpiritual.changed) anySourceChanged = true;

  const findSsClassByChildName = (rawName: string | undefined): string | undefined => {
    const norm = normalizeAmharicSearchText(rawName);
    if (!norm) return undefined;
    const exact = ssExactNameToClass.get(norm);
    if (exact) return exact;
    const parts = norm.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return ssTwoPartNameToClass.get(`${parts[0]} ${parts[1]}`);
    }
    return undefined;
  };

  // ChurchChildren (carry familyCode + matched Sunday School class/book)
  let childrenChanged = false;
  const patchedChildren: ChurchChild[] | undefined = Array.isArray(data.churchChildren)
    ? data.churchChildren.map((c) => {
        const targetId = matchedSourceIds.churchChildren.get(c.id);
        const tm = targetId !== undefined ? finalMemberById.get(targetId) : undefined;
        const hadRemovedId =
          targetId === undefined &&
          c.linkedMemberId !== undefined &&
          removedPhantomIds.has(c.linkedMemberId);
        const cCodeKey = normalizeCodeForLookup(c.memberCode);
        const hadRemovedCode =
          targetId === undefined && Boolean(cCodeKey && removedPhantomCodes.has(cCodeKey));

        const nextLinkedId =
          targetId !== undefined ? targetId : hadRemovedId ? undefined : c.linkedMemberId;
        const nextCode =
          tm?.memberCode || (hadRemovedCode ? undefined : c.memberCode);
        const nextFam =
          tm?.familyCode || (hadRemovedCode ? undefined : c.familyCode);
        const nextSsClass =
          (targetId !== undefined ? ssClassByMemberId.get(targetId)?.latestClass : undefined) ||
          findSsClassByChildName(c.name) ||
          undefined;

        if (
          nextLinkedId !== c.linkedMemberId ||
          nextCode !== c.memberCode ||
          nextFam !== c.familyCode ||
          nextSsClass !== c.sundaySchoolClass
        ) {
          childrenChanged = true;
          return {
            ...c,
            linkedMemberId: nextLinkedId,
            memberCode: nextCode,
            familyCode: nextFam,
            sundaySchoolClass: nextSsClass
          };
        }
        return c;
      })
    : data.churchChildren;
  if (childrenChanged) anySourceChanged = true;

  // Students across years/classes
  let studentsChanged = false;
  let patchedStudents = data.students;
  if (data.students && (matchedSourceIds.students.size > 0 || removedPhantomIds.size > 0)) {
    const nextYearsMap: AppData['students'] = { ...data.students };
    Object.entries(data.students).forEach(([year, classesMap]) => {
      if (!classesMap) return;
      let yearChanged = false;
      const nextClassMap: { [c: string]: Student[] } = { ...classesMap };
      Object.entries(classesMap).forEach(([clsName, list]) => {
        if (!Array.isArray(list)) return;
        const mMap =
          matchedSourceIds.students.get(`${year}|${clsName}`) || new Map<number, number>();
        const patched = patchSimpleList<Student>(list, mMap);
        if (patched.changed && patched.next) {
          nextClassMap[clsName] = patched.next;
          yearChanged = true;
        }
      });
      if (yearChanged) {
        nextYearsMap[year] = nextClassMap;
        studentsChanged = true;
      }
    });
    if (studentsChanged) {
      patchedStudents = nextYearsMap;
      anySourceChanged = true;
    }
  }

  // Official letters
  let lettersChanged = false;
  const patchedLetters: OfficialChurchLetterRecord[] | undefined = Array.isArray(
    data.officialLetters
  )
    ? data.officialLetters.map((ltr) => {
        const targetId = matchedSourceIds.officialLetters.get(ltr.id);
        if (targetId === undefined) return ltr;
        const tm = finalMemberById.get(targetId);
        if (!tm) return ltr;
        const nextCode = ltr.memberCode || tm.memberCode;
        const nextFam = ltr.familyCode || tm.familyCode;
        if (
          ltr.subjectId !== targetId ||
          nextCode !== ltr.memberCode ||
          nextFam !== ltr.familyCode
        ) {
          lettersChanged = true;
          return {
            ...ltr,
            subjectId: targetId,
            memberCode: nextCode,
            familyCode: nextFam
          };
        }
        return ltr;
      })
    : data.officialLetters;
  if (lettersChanged) anySourceChanged = true;

  // Department workspaces back-links
  let deptChanged = false;
  let patchedDeptData = data.departmentData;
  if (data.departmentData) {
    const nextDeptData: { [unitId: string]: DepartmentWorkspaceData } = {
      ...data.departmentData
    };
    Object.entries(data.departmentData).forEach(([unitId, ws]) => {
      if (!ws || typeof ws !== 'object') return;
      let wsChanged = false;
      const nextWs: DepartmentWorkspaceData = { ...ws };

      // members
      const dmMap = matchedSourceIds.deptMembers.get(unitId);
      if (dmMap && Array.isArray(ws.members)) {
        const res = patchSimpleList<DepartmentMemberRecord>(ws.members, dmMap);
        if (res.changed && res.next) {
          nextWs.members = res.next;
          wsChanged = true;
        }
      }

      // leaders
      const ldrMap = matchedSourceIds.deptLeaders.get(unitId);
      if (ldrMap && Array.isArray(ws.leaders)) {
        const res = patchSimpleList<UnitLeaderRecord>(ws.leaders, ldrMap);
        if (res.changed && res.next) {
          nextWs.leaders = res.next;
          wsChanged = true;
        }
      }

      // chapelLeaders
      if (unitId === 'chapels_dept' && Array.isArray(ws.chapelLeaders)) {
        const res = patchSimpleList<ChapelLeaderRecord>(
          ws.chapelLeaders,
          matchedSourceIds.chapelLeaders
        );
        if (res.changed && res.next) {
          nextWs.chapelLeaders = res.next;
          wsChanged = true;
        }
      }

      // historicalLeaders
      const hlMap = matchedSourceIds.historicalLeaders.get(unitId);
      if (hlMap && Array.isArray(ws.historicalLeaders)) {
        const res = patchSimpleList<HistoricalLeaderRecord>(ws.historicalLeaders, hlMap);
        if (res.changed && res.next) {
          nextWs.historicalLeaders = res.next;
          wsChanged = true;
        }
      }

      // hrRecords
      const hrMap = matchedSourceIds.hrRecords.get(unitId);
      if (hrMap && Array.isArray(ws.hrRecords)) {
        let hrChg = false;
        const nextHr: ChurchHRRecord[] = ws.hrRecords.map((hr) => {
          const targetId = hrMap.get(hr.id);
          if (targetId === undefined) return hr;
          const tm = finalMemberById.get(targetId);
          if (!tm) return hr;
          const nextLinkedId = hr.linkedMemberId ?? targetId;
          const nextLinkedCode = hr.linkedMemberCode || tm.memberCode;
          const nextLinkedFam = hr.linkedFamilyCode || tm.familyCode;
          if (
            nextLinkedId !== hr.linkedMemberId ||
            nextLinkedCode !== hr.linkedMemberCode ||
            nextLinkedFam !== hr.linkedFamilyCode
          ) {
            hrChg = true;
            return {
              ...hr,
              linkedMemberId: nextLinkedId,
              linkedMemberCode: nextLinkedCode,
              linkedFamilyCode: nextLinkedFam
            };
          }
          return hr;
        });
        if (hrChg) {
          nextWs.hrRecords = nextHr;
          wsChanged = true;
        }
      }

      // youth arrays
      if (unitId === 'youth_ministry') {
        if (Array.isArray(ws.youthChoirMembers)) {
          const res = patchSimpleList<YouthGroupMemberRecord>(
            ws.youthChoirMembers,
            matchedSourceIds.youthChoir
          );
          if (res.changed && res.next) {
            nextWs.youthChoirMembers = res.next;
            wsChanged = true;
          }
        }
        if (Array.isArray(ws.youthWorshipLeaders)) {
          const res = patchSimpleList<YouthGroupMemberRecord>(
            ws.youthWorshipLeaders,
            matchedSourceIds.youthWorship
          );
          if (res.changed && res.next) {
            nextWs.youthWorshipLeaders = res.next;
            wsChanged = true;
          }
        }
        if (Array.isArray(ws.youthDiscipleshipMembers)) {
          const res = patchSimpleList<YouthGroupMemberRecord>(
            ws.youthDiscipleshipMembers,
            matchedSourceIds.youthDisc
          );
          if (res.changed && res.next) {
            nextWs.youthDiscipleshipMembers = res.next;
            wsChanged = true;
          }
        }
      }

      // beneficiaries
      if (unitId === 'love_compassion' && Array.isArray(ws.beneficiaryRecords)) {
        const res = patchSimpleList<CompassionBeneficiaryRecord>(
          ws.beneficiaryRecords,
          matchedSourceIds.beneficiaries
        );
        if (res.changed && res.next) {
          nextWs.beneficiaryRecords = res.next;
          wsChanged = true;
        }
      }

      // missionaries & evangelismPaymentRecords
      if (unitId === 'evangelism') {
        if (Array.isArray(ws.missionaryRecords)) {
          const res = patchSimpleList<EvangelismMissionaryRecord>(
            ws.missionaryRecords,
            matchedSourceIds.missionaries
          );
          if (res.changed && res.next) {
            nextWs.missionaryRecords = res.next;
            wsChanged = true;
          }
        }
        if (Array.isArray(ws.evangelismPaymentRecords)) {
          const res = patchSimpleList<EvangelismPaymentPledgeRecord>(
            ws.evangelismPaymentRecords,
            matchedSourceIds.evangPayments
          );
          if (res.changed && res.next) {
            nextWs.evangelismPaymentRecords = res.next;
            wsChanged = true;
          }
        }
      }

      // childrenAcademicAwards
      if (unitId === 'children_ministry' && Array.isArray(ws.childrenAcademicAwards)) {
        const res = patchSimpleList<ChildAcademicAwardRecord>(
          ws.childrenAcademicAwards,
          matchedSourceIds.awards
        );
        if (res.changed && res.next) {
          nextWs.childrenAcademicAwards = res.next;
          wsChanged = true;
        }
      }

      // bible school students & teachers
      if (unitId === 'bible_school') {
        if (Array.isArray(ws.bibleSchoolStudents)) {
          const res = patchSimpleList<BibleSchoolStudentRecord>(
            ws.bibleSchoolStudents,
            matchedSourceIds.bibleStudents
          );
          if (res.changed && res.next) {
            nextWs.bibleSchoolStudents = res.next;
            wsChanged = true;
          }
        }
        if (Array.isArray(ws.bibleSchoolTeachers)) {
          const res = patchSimpleList<BibleSchoolTeacherRecord>(
            ws.bibleSchoolTeachers,
            matchedSourceIds.bibleTeachers
          );
          if (res.changed && res.next) {
            nextWs.bibleSchoolTeachers = res.next;
            wsChanged = true;
          }
        }
      }

      // spiritual movements
      if (unitId === 'spiritual_council' && Array.isArray(ws.spiritualMovements)) {
        let movChg = false;
        const nextMovs: SpiritualMemberMovementRecord[] = ws.spiritualMovements.map((sm) => {
          const pId = matchedSourceIds.movementsPrimary.get(sm.id);
          const spId = matchedSourceIds.movementsSpouse.get(sm.id);
          const pm = pId !== undefined ? finalMemberById.get(pId) : undefined;
          const nextLinked = sm.linkedMemberId ?? pId;
          const nextCode = sm.memberCode || pm?.memberCode;
          const nextSpLinked = sm.spouseLinkedMemberId ?? spId;
          if (
            nextLinked !== sm.linkedMemberId ||
            nextCode !== sm.memberCode ||
            nextSpLinked !== sm.spouseLinkedMemberId
          ) {
            movChg = true;
            return {
              ...sm,
              linkedMemberId: nextLinked,
              memberCode: nextCode,
              spouseLinkedMemberId: nextSpLinked
            };
          }
          return sm;
        });
        if (movChg) {
          nextWs.spiritualMovements = nextMovs;
          wsChanged = true;
        }
      }

      if (wsChanged) {
        nextDeptData[unitId] = nextWs;
        deptChanged = true;
      }
    });
    if (deptChanged) {
      patchedDeptData = nextDeptData;
      anySourceChanged = true;
    }
  }

  const changed = membersArrayChanged || anySourceChanged;
  if (!changed) {
    return {
      data,
      changed: false,
      stats: {
        matchedLinks: matchedLinksCount,
        createdMembers: createdMembersCount,
        totalRecordsLinked
      }
    };
  }

  const nextData: AppData = {
    ...data,
    churchMembers: finalMembers,
    teachers: patchedTeachers.next || data.teachers,
    choirMembers: patchedChoir.next || data.choirMembers,
    spiritualMembers: patchedSpiritual.next || data.spiritualMembers,
    churchChildren: patchedChildren,
    students: patchedStudents,
    officialLetters: patchedLetters,
    departmentData: patchedDeptData
  };

  return {
    data: nextData,
    changed: true,
    stats: {
      matchedLinks: matchedLinksCount,
      createdMembers: createdMembersCount,
      totalRecordsLinked
    }
  };
}
