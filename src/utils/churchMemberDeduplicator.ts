import {
  AppData,
  ChurchChild,
  ChurchMember,
  ChurchMemberSectorLinkRecord,
  EvangelismMemberStatus
} from '../types';
import { canonicalizeEducationLevel, canonicalizeOccupation } from './amharicCategoryCanonicalizer';
import { mapToOfficialChapel, normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { stripEthiopianHonorificTitles } from './hrMemberMatcher';
import { assignSequentialCodesAndSortMembers, normalizeCodeForLookup } from './memberCodeGenerator';
import { isValidPersonName } from './unifiedMemberSync';

export type DuplicateMatchKind =
  | 'exact_same_chapel'
  | 'same_code'
  | 'cross_chapel'
  | 'similar_or_phone';

export interface DuplicateMemberGroup {
  groupKey: string;
  dismissSignature: string;
  kind: DuplicateMatchKind;
  reasonAm: string;
  detailAm: string;
  confidence: 'high' | 'medium';
  chapels: string[];
  recommendedPrimaryId: number;
  members: ChurchMember[];
}

export interface DuplicateDetectionReport {
  activeGroups: DuplicateMemberGroup[];
  dismissedGroups: DuplicateMemberGroup[];
  totalGroups: number;
  extraRecordsCount: number;
  exactSameChapelCount: number;
  sameCodeCount: number;
  crossChapelCount: number;
  similarOrPhoneCount: number;
  allDuplicateMemberIds: Set<number>;
}

const EVANGELISM_PRIORITY: Record<EvangelismMemberStatus, number> = {
  paying: 4,
  unpaid: 3,
  discontinued: 2,
  not_member: 1
};

export const DUPLICATE_KIND_META: Record<
  DuplicateMatchKind,
  { labelAm: string; shortAm: string; priority: number }
> = {
  same_code: {
    labelAm: 'ተመሳሳይ መለያ ኮድ',
    shortAm: 'ተመሳሳይ ኮድ',
    priority: 4
  },
  exact_same_chapel: {
    labelAm: 'ተመሳሳይ ስም በአንድ ቻፕል',
    shortAm: 'በአንድ ቻፕል',
    priority: 3
  },
  cross_chapel: {
    labelAm: 'ተመሳሳይ ስም በተለያዩ ቻፕሎች',
    shortAm: 'በተለያዩ ቻፕሎች',
    priority: 2
  },
  similar_or_phone: {
    labelAm: 'ተቀራራቢ ስም ወይም ተመሳሳይ ስልክ',
    shortAm: 'ተቀራራቢ ስም/ስልክ',
    priority: 1
  }
};

export function normalizeAmharicFuzzyDuplicateName(rawName: string | undefined | null): string {
  const raw = String(rawName || '').trim();
  if (!raw) return '';
  const stripped = stripEthiopianHonorificTitles(raw) || normalizeAmharicSearchText(raw);
  return normalizeAmharicSearchText(stripped)
    .replace(/ዬ/g, 'የ')
    .replace(/ው/g, 'ዉ')
    .replace(/ዪ/g, 'ይ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePhoneLast9(phone: string | undefined | null): string {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (digits.length < 9) return '';
  const last9 = digits.slice(-9);
  // Ignore obvious placeholder repeated-digit numbers like 000000000 or 999999999
  if (/^(\d)\1{8}$/.test(last9)) return '';
  return last9;
}

function normalizeGenderForCompare(gender: string | undefined | null): 'ወ' | 'ሴ' | '' {
  const g = String(gender || '').trim().toLowerCase();
  if (!g) return '';
  if (g === 'ሴ' || g.includes('ሴት') || g === 'f' || g === 'female') return 'ሴ';
  if (g === 'ወ' || g.includes('ወንድ') || g === 'm' || g === 'male') return 'ወ';
  return '';
}

function extractNumericAge(age: number | string | undefined): number | null {
  if (age === undefined || age === null || age === '') return null;
  if (typeof age === 'number') {
    return Number.isFinite(age) && age >= 0 && age <= 125 ? Math.round(age) : null;
  }
  const m = String(age).match(/\d+/);
  if (!m) return null;
  const n = parseInt(m[0], 10);
  return Number.isFinite(n) && n >= 0 && n <= 125 ? n : null;
}

export function areGendersCompatible(a: ChurchMember, b: ChurchMember): boolean {
  const ga = normalizeGenderForCompare(a.gender);
  const gb = normalizeGenderForCompare(b.gender);
  if (!ga || !gb) return true;
  return ga === gb;
}

function areAgesCompatible(a: ChurchMember, b: ChurchMember, maxDiff = 4): boolean {
  const aa = extractNumericAge(a.age);
  const ab = extractNumericAge(b.age);
  if (aa === null || ab === null) return true;
  return Math.abs(aa - ab) <= maxDiff;
}

export function scoreMemberCompleteness(m: ChurchMember): number {
  let score = 0;
  const code = String(m.memberCode || '').trim();
  if (code) score += 15;
  // Independent root-coded Head of Household should win over dependent sub-coded entries
  const isSubCode = /\/\d+\s*$/.test(code);
  if (code && !isSubCode) score += 10;
  const rel = String(m.relationToHead || '').trim().toLowerCase();
  const marital = String(m.maritalStatus || '').trim().toLowerCase();
  const isExplicitHead =
    m.womenCategory === 'female_head' ||
    rel.includes('አባወራ') ||
    rel.includes('እማወራ') ||
    rel.includes('የቤተሰብ መሪ') ||
    marital.includes('ራሷ የቤቱ አባወራ') ||
    marital.includes('ራሷ አባወራ');
  if (isExplicitHead && !isSubCode) score += 22;
  if (String(m.familyCode || '').trim()) score += 6;
  if (String(m.phone || '').trim()) score += 12;
  if (m.photoDataUrl || m.photoStorageKey) score += 10;
  if (Array.isArray(m.linkedSectorRecords) && m.linkedSectorRecords.length > 0) {
    score += Math.min(24, m.linkedSectorRecords.length * 6);
  }
  if (Array.isArray(m.serviceRoles) && m.serviceRoles.length > 0) score += 8;
  if (Array.isArray(m.spiritualCourses) && m.spiritualCourses.length > 0) score += 8;
  if (m.evangelismStatus && m.evangelismStatus !== 'not_member') score += 7;
  if (m.isBaptized !== undefined) score += 3;
  if (m.takesLordsSupper !== undefined) score += 3;
  if (m.paysTithe !== undefined) score += 3;
  if (String(m.educationLevel || '').trim()) score += 4;
  if (String(m.occupation || '').trim()) score += 4;
  if (String(m.parentName || '').trim()) score += 3;
  if (String(m.residence || '').trim()) score += 3;
  if (extractNumericAge(m.age) !== null) score += 3;
  if (String(m.sheetName || '').trim() && m.sheetName !== 'ከዘርፎች በራስ-ሰር የተመዘገበ') score += 5;
  const wordCount = normalizeAmharicSearchText(m.name).split(' ').filter(Boolean).length;
  score += Math.min(6, wordCount * 2);
  return score;
}

export function detectDuplicateChurchMembers(
  members: ChurchMember[],
  dismissedSignatures?: Set<string>
): DuplicateDetectionReport {
  const list = Array.isArray(members) ? members : [];
  const n = list.length;

  if (n < 2) {
    return {
      activeGroups: [],
      dismissedGroups: [],
      totalGroups: 0,
      extraRecordsCount: 0,
      exactSameChapelCount: 0,
      sameCodeCount: 0,
      crossChapelCount: 0,
      similarOrPhoneCount: 0,
      allDuplicateMemberIds: new Set()
    };
  }

  // Union-Find structure for O(N) grouping without overlapping duplicates
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;

  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };

  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent[rb] = ra;
    }
  };

  interface EdgeReason {
    kind: DuplicateMatchKind;
    reasonAm: string;
    detailAm: string;
  }

  const edgesByPair = new Map<string, EdgeReason>();
  const addMatchEdge = (i: number, j: number, kind: DuplicateMatchKind, reasonAm: string, detailAm: string) => {
    if (i === j) return;
    const lo = Math.min(i, j);
    const hi = Math.max(i, j);
    const pairKey = `${lo}_${hi}`;
    const existing = edgesByPair.get(pairKey);
    if (!existing || DUPLICATE_KIND_META[kind].priority > DUPLICATE_KIND_META[existing.kind].priority) {
      edgesByPair.set(pairKey, { kind, reasonAm, detailAm });
    }
    union(lo, hi);
  };

  // Precompute normalized metadata per member once in O(N)
  const meta = list.map((m) => {
    const validName = isValidPersonName(m.name);
    const strictStripped = validName
      ? stripEthiopianHonorificTitles(m.name) || normalizeAmharicSearchText(m.name)
      : '';
    const fuzzyName = validName ? normalizeAmharicFuzzyDuplicateName(m.name) : '';
    const tokens = fuzzyName ? fuzzyName.split(' ').filter(Boolean) : [];
    const officialChapel = mapToOfficialChapel(m.chapel || '');
    const codeKey = normalizeCodeForLookup(m.memberCode);
    const phone9 = normalizePhoneLast9(m.phone);
    return {
      validName,
      strictStripped,
      fuzzyName,
      tokens,
      officialChapel,
      codeKey,
      phone9
    };
  });

  // Bucket maps
  const byCode = new Map<string, number[]>();
  const byChapelFuzzyName = new Map<string, number[]>();
  const byCrossChapelFuzzyName = new Map<string, number[]>();
  const byChapelTwoTokens = new Map<string, number[]>();
  const byPhone = new Map<string, number[]>();

  const pushBucket = (map: Map<string, number[]>, key: string, idx: number) => {
    if (!key) return;
    const arr = map.get(key);
    if (arr) arr.push(idx);
    else map.set(key, [idx]);
  };

  for (let i = 0; i < n; i++) {
    const info = meta[i];
    if (info.codeKey && info.codeKey.length >= 3) {
      pushBucket(byCode, info.codeKey, i);
    }
    if (info.validName && info.fuzzyName) {
      pushBucket(byChapelFuzzyName, `${info.officialChapel}::${info.fuzzyName}`, i);
      if (info.tokens.length >= 2) {
        pushBucket(byCrossChapelFuzzyName, info.fuzzyName, i);
        pushBucket(byChapelTwoTokens, `${info.officialChapel}::${info.tokens[0]} ${info.tokens[1]}`, i);
      }
    }
    if (info.phone9) {
      pushBucket(byPhone, info.phone9, i);
    }
  }

  // Pass 1: Same memberCode
  byCode.forEach((indices) => {
    if (indices.length < 2) return;
    const anchor = indices[0];
    for (let k = 1; k < indices.length; k++) {
      addMatchEdge(
        anchor,
        indices[k],
        'same_code',
        'ተመሳሳይ መለያ ኮድ ተደጋግሟል',
        `መለያ ኮድ፦ ${list[anchor].memberCode || ''}`
      );
    }
  });

  // Pass 2: Same chapel + exact/fuzzy full name
  byChapelFuzzyName.forEach((indices) => {
    if (indices.length < 2 || indices.length > 50) return;
    const anchor = indices[0];
    const anchorInfo = meta[anchor];
    for (let k = 1; k < indices.length; k++) {
      const targetIdx = indices[k];
      const sameStrict = anchorInfo.strictStripped === meta[targetIdx].strictStripped;
      addMatchEdge(
        anchor,
        targetIdx,
        'exact_same_chapel',
        sameStrict ? 'ተመሳሳይ ሙሉ ስም በአንድ ቻፕል' : 'ተመሳሳይ ሙሉ ስም በአንድ ቻፕል (የፊደል ልዩነት)',
        anchorInfo.officialChapel
      );
    }
  });

  // Pass 3: Cross-chapel same full name (2+ words)
  byCrossChapelFuzzyName.forEach((indices) => {
    if (indices.length < 2 || indices.length > 40) return;
    const chapels = new Set(indices.map((idx) => meta[idx].officialChapel));
    if (chapels.size < 2) return;
    const anchor = indices[0];
    for (let k = 1; k < indices.length; k++) {
      const targetIdx = indices[k];
      if (meta[anchor].officialChapel !== meta[targetIdx].officialChapel) {
        addMatchEdge(
          anchor,
          targetIdx,
          'cross_chapel',
          'ተመሳሳይ ስም በተለያዩ ቻፕሎች',
          Array.from(chapels).join(' / ')
        );
      }
    }
  });

  // Pass 4a: Same chapel + 2-token prefix match (e.g. "አበበ ከበደ" vs "አበበ ከበደ ገላው")
  byChapelTwoTokens.forEach((indices) => {
    if (indices.length < 2 || indices.length > 25) return;
    for (let a = 0; a < indices.length; a++) {
      for (let b = a + 1; b < indices.length; b++) {
        const i = indices[a];
        const j = indices[b];
        if (meta[i].fuzzyName === meta[j].fuzzyName) continue;
        const tA = meta[i].tokens;
        const tB = meta[j].tokens;
        if (tA.length === tB.length) continue; // Different 3rd names aren't merged unless same phone
        const minLen = Math.min(tA.length, tB.length);
        let prefixOk = minLen >= 2;
        for (let t = 0; t < minLen; t++) {
          if (tA[t] !== tB[t]) {
            prefixOk = false;
            break;
          }
        }
        if (!prefixOk) continue;
        const samePhone = Boolean(meta[i].phone9 && meta[i].phone9 === meta[j].phone9);
        if (samePhone || (areGendersCompatible(list[i], list[j]) && areAgesCompatible(list[i], list[j], 4))) {
          addMatchEdge(
            i,
            j,
            'similar_or_phone',
            'ተቀራራቢ ስም (2 ስም እና 3 ስም) በአንድ ቻፕል',
            `${list[i].name} ↔ ${list[j].name}`
          );
        }
      }
    }
  });

  // Pass 4b: Same phone + same first name OR matching gender+age+first2chars (excludes unrelated family members)
  byPhone.forEach((indices) => {
    if (indices.length < 2 || indices.length > 20) return;
    for (let a = 0; a < indices.length; a++) {
      for (let b = a + 1; b < indices.length; b++) {
        const i = indices[a];
        const j = indices[b];
        if (meta[i].fuzzyName === meta[j].fuzzyName && meta[i].officialChapel === meta[j].officialChapel) {
          continue;
        }
        const firstA = meta[i].tokens[0] || '';
        const firstB = meta[j].tokens[0] || '';
        if (!firstA || !firstB) continue;

        const sameFirstToken = firstA === firstB;
        const samePrefixChars =
          firstA.length >= 2 &&
          firstB.length >= 2 &&
          firstA.slice(0, 2) === firstB.slice(0, 2) &&
          areGendersCompatible(list[i], list[j]) &&
          extractNumericAge(list[i].age) !== null &&
          extractNumericAge(list[j].age) !== null &&
          areAgesCompatible(list[i], list[j], 2);

        if (sameFirstToken || samePrefixChars) {
          addMatchEdge(
            i,
            j,
            'similar_or_phone',
            'ተመሳሳይ ስልክ ቁጥር እና ተቀራራቢ ስም',
            `ስልክ፦ ${list[i].phone || list[j].phone || ''}`
          );
        }
      }
    }
  });

  // Collect connected components of size >= 2
  const components = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const arr = components.get(root);
    if (arr) arr.push(i);
    else components.set(root, [i]);
  }

  // Track best edge reason per component root
  const bestReasonByRoot = new Map<number, EdgeReason>();
  edgesByPair.forEach((edge, pairKey) => {
    const [loStr] = pairKey.split('_');
    const root = find(Number(loStr));
    const cur = bestReasonByRoot.get(root);
    if (!cur || DUPLICATE_KIND_META[edge.kind].priority > DUPLICATE_KIND_META[cur.kind].priority) {
      bestReasonByRoot.set(root, edge);
    }
  });

  const activeGroups: DuplicateMemberGroup[] = [];
  const dismissedGroups: DuplicateMemberGroup[] = [];
  const allDuplicateMemberIds = new Set<number>();

  components.forEach((indices, root) => {
    if (indices.length < 2) return;
    const edge = bestReasonByRoot.get(root) || {
      kind: 'exact_same_chapel' as DuplicateMatchKind,
      reasonAm: 'ተደጋጋሚ መዝገብ',
      detailAm: ''
    };

    const groupMembers = indices
      .map((idx) => list[idx])
      .sort((a, b) => {
        const scoreDiff = scoreMemberCompleteness(b) - scoreMemberCompleteness(a);
        if (scoreDiff !== 0) return scoreDiff;
        return a.id - b.id;
      });

    const sortedIds = groupMembers.map((m) => m.id).sort((a, b) => a - b);
    const dismissSignature = sortedIds.join('_');
    const chapels = Array.from(new Set(groupMembers.map((m) => mapToOfficialChapel(m.chapel || ''))));

    const group: DuplicateMemberGroup = {
      groupKey: `dup_${edge.kind}_${dismissSignature}`,
      dismissSignature,
      kind: edge.kind,
      reasonAm: edge.reasonAm,
      detailAm: edge.detailAm,
      confidence: edge.kind === 'exact_same_chapel' || edge.kind === 'same_code' ? 'high' : 'medium',
      chapels,
      recommendedPrimaryId: groupMembers[0].id,
      members: groupMembers
    };

    if (dismissedSignatures?.has(dismissSignature)) {
      dismissedGroups.push(group);
    } else {
      activeGroups.push(group);
      groupMembers.forEach((m) => allDuplicateMemberIds.add(m.id));
    }
  });

  // Sort active groups: highest priority first, then largest count, then alphabetically by name
  activeGroups.sort((a, b) => {
    const pDiff = DUPLICATE_KIND_META[b.kind].priority - DUPLICATE_KIND_META[a.kind].priority;
    if (pDiff !== 0) return pDiff;
    const cDiff = b.members.length - a.members.length;
    if (cDiff !== 0) return cDiff;
    return (a.members[0]?.name || '').localeCompare(b.members[0]?.name || '', 'am');
  });

  let exactSameChapelCount = 0;
  let sameCodeCount = 0;
  let crossChapelCount = 0;
  let similarOrPhoneCount = 0;
  let extraRecordsCount = 0;

  activeGroups.forEach((g) => {
    extraRecordsCount += Math.max(0, g.members.length - 1);
    if (g.kind === 'exact_same_chapel') exactSameChapelCount++;
    else if (g.kind === 'same_code') sameCodeCount++;
    else if (g.kind === 'cross_chapel') crossChapelCount++;
    else similarOrPhoneCount++;
  });

  return {
    activeGroups,
    dismissedGroups,
    totalGroups: activeGroups.length,
    extraRecordsCount,
    exactSameChapelCount,
    sameCodeCount,
    crossChapelCount,
    similarOrPhoneCount,
    allDuplicateMemberIds
  };
}

function mergeUniqueStrings(arrays: Array<string[] | undefined>): string[] | undefined {
  const seen = new Map<string, string>();
  arrays.forEach((arr) => {
    (arr || []).forEach((item) => {
      const clean = String(item || '').trim();
      if (!clean) return;
      const key = normalizeAmharicSearchText(clean);
      if (key && !seen.has(key)) {
        seen.set(key, clean);
      }
    });
  });
  return seen.size > 0 ? Array.from(seen.values()) : undefined;
}

function mergeSectorLinkRecords(
  arrays: Array<ChurchMemberSectorLinkRecord[] | undefined>
): ChurchMemberSectorLinkRecord[] | undefined {
  const byId = new Map<string, ChurchMemberSectorLinkRecord>();
  arrays.forEach((arr) => {
    (arr || []).forEach((rec) => {
      if (rec && rec.id && !byId.has(rec.id)) {
        byId.set(rec.id, rec);
      }
    });
  });
  return byId.size > 0 ? Array.from(byId.values()) : undefined;
}

function pickFirstNonEmptyString(values: Array<string | undefined>): string | undefined {
  for (const v of values) {
    const clean = String(v || '').trim();
    if (clean) return clean;
  }
  return undefined;
}

/**
 * Combines multiple duplicate ChurchMember records into the chosen primary record,
 * preserving the primary's ID/code/chapel while salvaging any missing contact,
 * spiritual, educational, photo, and cross-sector details from duplicate copies.
 */
export function mergeDuplicateChurchMemberRecords(
  membersToMerge: ChurchMember[],
  primaryId: number
): ChurchMember {
  const primary =
    membersToMerge.find((m) => m.id === primaryId) ||
    [...membersToMerge].sort((a, b) => scoreMemberCompleteness(b) - scoreMemberCompleteness(a))[0];

  const ordered = [primary, ...membersToMerge.filter((m) => m.id !== primary.id)];

  const longestName =
    ordered
      .map((m) => String(m.name || '').trim())
      .filter(Boolean)
      .sort((a, b) => {
        const tokDiff = b.split(/\s+/).length - a.split(/\s+/).length;
        if (tokDiff !== 0) return tokDiff;
        return b.length - a.length;
      })[0] || primary.name;

  const bestEvangStatus = ordered.reduce<EvangelismMemberStatus>((best, m) => {
    const candidate = m.evangelismStatus || 'not_member';
    return EVANGELISM_PRIORITY[candidate] > EVANGELISM_PRIORITY[best] ? candidate : best;
  }, primary.evangelismStatus || 'not_member');

  const mergeBoolTriState = (vals: Array<boolean | undefined>): boolean | undefined => {
    if (vals.some((v) => v === true)) return true;
    if (vals.some((v) => v === false)) return false;
    return undefined;
  };

  const photoSource = ordered.find((m) => Boolean(m.photoDataUrl || m.photoStorageKey));
  const mergedEdu = canonicalizeEducationLevel(
    pickFirstNonEmptyString(ordered.map((m) => m.educationLevel))
  );
  const mergedOcc = canonicalizeOccupation(
    pickFirstNonEmptyString(ordered.map((m) => m.occupation))
  );

  const mergedSectorRecords = mergeSectorLinkRecords(ordered.map((m) => m.linkedSectorRecords));
  const mergedSectorIds = Array.from(
    new Set([
      ...ordered.flatMap((m) => m.linkedSectorIds || []),
      ...(mergedSectorRecords || []).map((r) => r.sectorId)
    ])
  );

  return {
    ...primary,
    name: String(primary.name || '').trim() ? primary.name : longestName,
    memberCode: pickFirstNonEmptyString(ordered.map((m) => m.memberCode)),
    familyCode: pickFirstNonEmptyString(ordered.map((m) => m.familyCode)),
    gender: pickFirstNonEmptyString(ordered.map((m) => m.gender)),
    age:
      ordered.find((m) => extractNumericAge(m.age) !== null)?.age ??
      primary.age,
    educationLevel: mergedEdu || undefined,
    occupation: mergedOcc || undefined,
    isBaptized: mergeBoolTriState(ordered.map((m) => m.isBaptized)),
    takesLordsSupper: mergeBoolTriState(ordered.map((m) => m.takesLordsSupper)),
    paysTithe: mergeBoolTriState(ordered.map((m) => m.paysTithe)),
    chapel: mapToOfficialChapel(primary.chapel || ordered[1]?.chapel || ''),
    parentName: pickFirstNonEmptyString(ordered.map((m) => m.parentName)),
    phone: pickFirstNonEmptyString(ordered.map((m) => m.phone)),
    residence: pickFirstNonEmptyString(ordered.map((m) => m.residence)),
    relationToHead: pickFirstNonEmptyString(ordered.map((m) => m.relationToHead)),
    maritalStatus: pickFirstNonEmptyString(ordered.map((m) => m.maritalStatus)),
    womenCategory: ordered.find((m) => m.womenCategory)?.womenCategory,
    isYouth: ordered.some((m) => m.isYouth) ? true : undefined,
    youthMinistryRole: pickFirstNonEmptyString(ordered.map((m) => m.youthMinistryRole)),
    serviceRoles: mergeUniqueStrings(ordered.map((m) => m.serviceRoles)),
    evangelismStatus: bestEvangStatus,
    spiritualCourses: mergeUniqueStrings(ordered.map((m) => m.spiritualCourses)),
    linkedSectorIds: mergedSectorIds.length > 0 ? mergedSectorIds : undefined,
    linkedSectorRecords: mergedSectorRecords,
    sheetName:
      ordered.find(
        (m) => m.sheetName && m.sheetName !== 'ከዘርፎች በራስ-ሰር የተመዘገበ'
      )?.sheetName || primary.sheetName,
    registeredDate: pickFirstNonEmptyString(ordered.map((m) => m.registeredDate)),
    photoDataUrl: photoSource?.photoDataUrl,
    photoStorageKey: photoSource?.photoStorageKey,
    photoName: photoSource?.photoName,
    photoUpdatedAt: photoSource?.photoUpdatedAt
  };
}

/**
 * Applies duplicate member merges/removals across AppData and updates all
 * cross-sector `linkedMemberId` references so zero links are orphaned.
 */
export function applyDuplicateResolutionsToAppData(
  prev: AppData,
  updatedPrimaries: ChurchMember[],
  mergePairs: Array<{ fromId: number; intoId: number }>,
  scopedChapel?: string | null
): AppData {
  const officialScope = scopedChapel ? mapToOfficialChapel(scopedChapel) : null;
  const currentMembers = prev.churchMembers || [];
  const memberById = new Map<number, ChurchMember>(currentMembers.map((m) => [m.id, m]));

  const validPairs = mergePairs.filter((p) => {
    if (p.fromId === p.intoId) return false;
    if (!officialScope) return true;
    const fromMem = memberById.get(p.fromId);
    const intoMem = memberById.get(p.intoId);
    if (!fromMem || !intoMem) return false;
    return (
      mapToOfficialChapel(fromMem.chapel || '') === officialScope &&
      mapToOfficialChapel(intoMem.chapel || '') === officialScope
    );
  });

  const redirectMap = new Map<number, number>();
  validPairs.forEach((p) => redirectMap.set(p.fromId, p.intoId));
  const removeSet = new Set<number>(validPairs.map((p) => p.fromId));

  const updateMap = new Map<number, ChurchMember>();
  updatedPrimaries.forEach((m) => {
    if (removeSet.has(m.id)) return;
    if (officialScope && mapToOfficialChapel(m.chapel || '') !== officialScope) return;
    updateMap.set(m.id, {
      ...m,
      chapel: mapToOfficialChapel(m.chapel || '')
    });
  });

  const nextMembersRaw = currentMembers
    .filter((m) => !removeSet.has(m.id))
    .map((m) => updateMap.get(m.id) || m);
  const nextMembers = assignSequentialCodesAndSortMembers(nextMembersRaw);
  const nextPrimaryById = new Map<number, ChurchMember>(nextMembers.map((m) => [m.id, m]));

  const remapLinkedRecord = <T extends { linkedMemberId?: number; linkedMemberCode?: string }>(
    item: T
  ): T => {
    if (!item || item.linkedMemberId === undefined) return item;
    const targetId = redirectMap.get(item.linkedMemberId);
    if (targetId === undefined) return item;
    const targetMem = nextPrimaryById.get(targetId);
    return {
      ...item,
      linkedMemberId: targetId,
      ...(item.linkedMemberCode !== undefined || targetMem?.memberCode
        ? { linkedMemberCode: targetMem?.memberCode || item.linkedMemberCode }
        : {})
    };
  };

  const nextChurchChildren: ChurchChild[] = (prev.churchChildren || []).map((c) => {
    if (c.linkedMemberId !== undefined && redirectMap.has(c.linkedMemberId)) {
      const targetId = redirectMap.get(c.linkedMemberId)!;
      const targetMem = nextPrimaryById.get(targetId);
      return {
        ...c,
        linkedMemberId: targetId,
        memberCode: targetMem?.memberCode || c.memberCode,
        familyCode: targetMem?.familyCode || c.familyCode
      };
    }
    return c;
  });

  const nextStudents: AppData['students'] = {};
  Object.entries(prev.students || {}).forEach(([yr, classMap]) => {
    nextStudents[yr] = {};
    Object.entries(classMap || {}).forEach(([cls, arr]) => {
      nextStudents[yr][cls] = Array.isArray(arr) ? arr.map(remapLinkedRecord) : [];
    });
  });

  const nextDeptData: AppData['departmentData'] = { ...(prev.departmentData || {}) };
  Object.entries(nextDeptData).forEach(([uid, ws]) => {
    if (!ws || typeof ws !== 'object') return;
    nextDeptData[uid] = {
      ...ws,
      members: ws.members ? ws.members.map(remapLinkedRecord) : ws.members,
      leaders: ws.leaders ? ws.leaders.map(remapLinkedRecord) : ws.leaders,
      chapelLeaders: ws.chapelLeaders ? ws.chapelLeaders.map(remapLinkedRecord) : ws.chapelLeaders,
      historicalLeaders: ws.historicalLeaders
        ? ws.historicalLeaders.map(remapLinkedRecord)
        : ws.historicalLeaders,
      hrRecords: ws.hrRecords ? ws.hrRecords.map(remapLinkedRecord) : ws.hrRecords,
      youthChoirMembers: ws.youthChoirMembers
        ? ws.youthChoirMembers.map(remapLinkedRecord)
        : ws.youthChoirMembers,
      youthWorshipLeaders: ws.youthWorshipLeaders
        ? ws.youthWorshipLeaders.map(remapLinkedRecord)
        : ws.youthWorshipLeaders,
      youthDiscipleshipMembers: ws.youthDiscipleshipMembers
        ? ws.youthDiscipleshipMembers.map(remapLinkedRecord)
        : ws.youthDiscipleshipMembers,
      beneficiaryRecords: ws.beneficiaryRecords
        ? ws.beneficiaryRecords.map(remapLinkedRecord)
        : ws.beneficiaryRecords,
      missionaryRecords: ws.missionaryRecords
        ? ws.missionaryRecords.map(remapLinkedRecord)
        : ws.missionaryRecords,
      evangelismPaymentRecords: ws.evangelismPaymentRecords
        ? ws.evangelismPaymentRecords.map(remapLinkedRecord)
        : ws.evangelismPaymentRecords,
      childrenAcademicAwards: ws.childrenAcademicAwards
        ? ws.childrenAcademicAwards.map(remapLinkedRecord)
        : ws.childrenAcademicAwards,
      bibleSchoolStudents: ws.bibleSchoolStudents
        ? ws.bibleSchoolStudents.map(remapLinkedRecord)
        : ws.bibleSchoolStudents,
      bibleSchoolTeachers: ws.bibleSchoolTeachers
        ? ws.bibleSchoolTeachers.map(remapLinkedRecord)
        : ws.bibleSchoolTeachers,
      spiritualMovements: ws.spiritualMovements
        ? ws.spiritualMovements.map((mv) => {
            let nextMv = remapLinkedRecord(mv);
            if (mv.spouseLinkedMemberId !== undefined && redirectMap.has(mv.spouseLinkedMemberId)) {
              nextMv = {
                ...nextMv,
                spouseLinkedMemberId: redirectMap.get(mv.spouseLinkedMemberId)
              };
            }
            return nextMv;
          })
        : ws.spiritualMovements
    };
  });

  return {
    ...prev,
    churchMembers: nextMembers,
    churchChildren: nextChurchChildren,
    teachers: (prev.teachers || []).map(remapLinkedRecord),
    choirMembers: (prev.choirMembers || []).map(remapLinkedRecord),
    spiritualMembers: (prev.spiritualMembers || []).map(remapLinkedRecord),
    students: nextStudents,
    departmentData: nextDeptData
  };
}

const DISMISSED_DUPLICATES_STORAGE_KEY = 'birbir_dismissed_duplicate_members_v1';

export function loadDismissedDuplicateSignatures(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_DUPLICATES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((x) => String(x || '')).filter(Boolean));
    }
  } catch {
    // ignore storage failure
  }
  return new Set();
}

export function saveDismissedDuplicateSignatures(sigs: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DISMISSED_DUPLICATES_STORAGE_KEY,
      JSON.stringify(Array.from(sigs))
    );
  } catch {
    // ignore storage failure
  }
}

