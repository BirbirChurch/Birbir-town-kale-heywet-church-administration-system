import {
  ChurchChild,
  ChurchMember
} from '../types';
import { mapToOfficialChapel, normalizeAmharicSearchText } from './amharicSearchAndChapel';
import {
  areGendersCompatible,
  mergeDuplicateChurchMemberRecords,
  normalizeAmharicFuzzyDuplicateName,
  normalizePhoneLast9
} from './churchMemberDeduplicator';
import { buildFamilyDirectory, FamilyGroupRecord } from './familyDirectory';
import {
  formatChapelMemberCode,
  getNextMemberCodeForChapel,
  parseChapelCodeParts
} from './memberCodeGenerator';
import { isValidPersonName } from './unifiedMemberSync';

export type HeadConflictKind =
  | 'duplicate_head_in_other_house'
  | 'head_tagged_inside_other_house';

export interface DuplicateHeadInOtherHouseConflict {
  conflictKey: string;
  dismissSignature: string;
  kind: 'duplicate_head_in_other_house';
  headRecord: ChurchMember;
  ownFamily: FamilyGroupRecord;
  nestedRecord: ChurchMember;
  otherFamily: FamilyGroupRecord;
  matchReasonAm: string;
  confidence: 'high' | 'medium';
}

export interface HeadTaggedInsideOtherHouseConflict {
  conflictKey: string;
  dismissSignature: string;
  kind: 'head_tagged_inside_other_house';
  nestedRecord: ChurchMember;
  hostFamily: FamilyGroupRecord;
  matchReasonAm: string;
}

export interface HeadMemberConflictSummary {
  kind: HeadConflictKind;
  messageAm: string;
  otherFamilyKey?: string;
  otherHeadName?: string;
}

export interface HeadHouseholdConflictReport {
  duplicateHeadConflicts: DuplicateHeadInOtherHouseConflict[];
  taggedInsideOtherHouseConflicts: HeadTaggedInsideOtherHouseConflict[];
  dismissedCount: number;
  totalCount: number;
  conflictedMemberIds: Set<number>;
  conflictedFamilyKeys: Set<string>;
  conflictByMemberId: Map<number, HeadMemberConflictSummary>;
}

export function isExplicitHeadOfHousehold(member: ChurchMember): boolean {
  const rel = String(member.relationToHead || '').trim().toLowerCase();
  const marital = String(member.maritalStatus || '').trim().toLowerCase();
  if (member.womenCategory === 'female_head') return true;
  if (!rel && !marital) return false;
  if (
    (rel.includes('ሚስት') ||
      rel.includes('ልጅ') ||
      rel.includes('wife') ||
      rel.includes('daughter') ||
      rel.includes('son')) &&
    !rel.includes('ራሷ')
  ) {
    return false;
  }
  return (
    rel.includes('አባወራ') ||
    rel.includes('እማወራ') ||
    rel.includes('የቤተሰብ መሪ') ||
    rel.includes('የቤቱ መሪ') ||
    rel === 'head' ||
    rel.includes('head of household') ||
    marital.includes('ራሷ የቤቱ አባወራ') ||
    marital.includes('ራሷ አባወራ')
  );
}

function extractAgeNum(age: number | string | undefined): number | null {
  if (age === undefined || age === null || age === '') return null;
  if (typeof age === 'number') {
    return Number.isFinite(age) && age >= 0 && age <= 125 ? Math.round(age) : null;
  }
  const m = String(age).match(/\d+/);
  if (!m) return null;
  const n = parseInt(m[0], 10);
  return Number.isFinite(n) && n >= 0 && n <= 125 ? n : null;
}

function areAgesNear(a: ChurchMember, b: ChurchMember, maxDiff = 6): boolean {
  const aa = extractAgeNum(a.age);
  const ab = extractAgeNum(b.age);
  if (aa === null || ab === null) return true;
  return Math.abs(aa - ab) <= maxDiff;
}

/**
 * Detects ALL cases where a person who is a Head of Household (አባወራ) on their own
 * is ALSO recorded inside another Head of Household's family, OR where a member
 * inside another Head's household is tagged as "አባወራ".
 */
export function detectHeadInOtherHouseholdConflicts(
  churchMembers: ChurchMember[] = [],
  churchChildren: ChurchChild[] = [],
  currentYearNum: number = 2019,
  dismissedSignatures?: Set<string>
): HeadHouseholdConflictReport {
  const families = buildFamilyDirectory(churchMembers, churchChildren, currentYearNum);

  const familyByMemberId = new Map<number, FamilyGroupRecord>();
  families.forEach((fam) => {
    fam.members.forEach((m) => familyByMemberId.set(m.id, fam));
  });

  // Collect all independent heads vs all non-head members living inside another head's house
  const headEntries: Array<{
    member: ChurchMember;
    family: FamilyGroupRecord;
    fuzzy: string;
    tokens: string[];
    phone9: string;
    chapel: string;
  }> = [];

  const nonHeadEntries: Array<{
    member: ChurchMember;
    family: FamilyGroupRecord;
    fuzzy: string;
    tokens: string[];
    phone9: string;
    chapel: string;
  }> = [];

  families.forEach((fam) => {
    fam.members.forEach((m) => {
      const valid = isValidPersonName(m.name);
      const fuzzy = valid ? normalizeAmharicFuzzyDuplicateName(m.name) : '';
      const tokens = fuzzy ? fuzzy.split(' ').filter(Boolean) : [];
      const entry = {
        member: m,
        family: fam,
        fuzzy,
        tokens,
        phone9: normalizePhoneLast9(m.phone),
        chapel: mapToOfficialChapel(m.chapel || fam.chapel)
      };

      if (m.id === fam.headOfHousehold.id) {
        headEntries.push(entry);
      } else {
        nonHeadEntries.push(entry);
      }
    });
  });

  // Index non-head entries by fuzzy full name, 2-token prefix, and phone9 for O(N) lookup
  const nonHeadByFuzzy = new Map<string, typeof nonHeadEntries>();
  const nonHeadByTwoTokens = new Map<string, typeof nonHeadEntries>();
  const nonHeadByPhone = new Map<string, typeof nonHeadEntries>();

  const pushIdx = (
    map: Map<string, typeof nonHeadEntries>,
    key: string,
    item: (typeof nonHeadEntries)[number]
  ) => {
    if (!key) return;
    const arr = map.get(key);
    if (arr) arr.push(item);
    else map.set(key, [item]);
  };

  nonHeadEntries.forEach((entry) => {
    if (entry.fuzzy) {
      pushIdx(nonHeadByFuzzy, entry.fuzzy, entry);
      if (entry.tokens.length >= 2) {
        pushIdx(nonHeadByTwoTokens, `${entry.tokens[0]} ${entry.tokens[1]}`, entry);
      }
    }
    if (entry.phone9) {
      pushIdx(nonHeadByPhone, entry.phone9, entry);
    }
  });

  const duplicateHeadConflicts: DuplicateHeadInOtherHouseConflict[] = [];
  const taggedInsideOtherHouseConflicts: HeadTaggedInsideOtherHouseConflict[] = [];
  const seenPairKeys = new Set<string>();
  const matchedNestedIds = new Set<number>();
  let dismissedCount = 0;

  headEntries.forEach((headEntry) => {
    const candidates = new Map<number, { entry: (typeof nonHeadEntries)[number]; reason: string; conf: 'high' | 'medium' }>();

    // 1. Exact fuzzy full name match (2+ words, or 1 word with same phone/chapel)
    if (headEntry.fuzzy) {
      (nonHeadByFuzzy.get(headEntry.fuzzy) || []).forEach((other) => {
        if (other.family.familyKey === headEntry.family.familyKey) return;
        if (!areGendersCompatible(headEntry.member, other.member)) return;
        const sameChapel = headEntry.chapel === other.chapel;
        const multiWord = headEntry.tokens.length >= 2;
        const samePhone = Boolean(headEntry.phone9 && headEntry.phone9 === other.phone9);
        if (!multiWord && !samePhone) return;
        if (!areAgesNear(headEntry.member, other.member, sameChapel ? 8 : 5)) return;

        candidates.set(other.member.id, {
          entry: other,
          reason: sameChapel
            ? 'በራሱ አባወራ ሆኖ በተመሳሳይ ቻፕል በሌላ አባወራ ቤት ውስጥ በድጋሚ ተመዝግቧል'
            : 'በራሱ አባወራ ሆኖ በሌላ ቻፕል በሌላ አባወራ ቤት ውስጥ በድጋሚ ተመዝግቧል',
          conf: sameChapel || samePhone ? 'high' : 'medium'
        });
      });

      // 2. 2-token prefix match (e.g. "አበበ ከበደ" vs "አበበ ከበደ ገላው")
      if (headEntry.tokens.length >= 2) {
        const twoTok = `${headEntry.tokens[0]} ${headEntry.tokens[1]}`;
        (nonHeadByTwoTokens.get(twoTok) || []).forEach((other) => {
          if (other.family.familyKey === headEntry.family.familyKey) return;
          if (candidates.has(other.member.id)) return;
          if (headEntry.fuzzy === other.fuzzy) return;
          const minLen = Math.min(headEntry.tokens.length, other.tokens.length);
          let prefixOk = minLen >= 2;
          for (let k = 0; k < minLen; k++) {
            if (headEntry.tokens[k] !== other.tokens[k]) {
              prefixOk = false;
              break;
            }
          }
          if (!prefixOk) return;
          if (!areGendersCompatible(headEntry.member, other.member)) return;
          const samePhone = Boolean(headEntry.phone9 && headEntry.phone9 === other.phone9);
          const sameChapel = headEntry.chapel === other.chapel;
          if (!samePhone && (!sameChapel || !areAgesNear(headEntry.member, other.member, 4))) return;

          candidates.set(other.member.id, {
            entry: other,
            reason: 'ተቀራራቢ ሙሉ ስም (2 ስም እና 3 ስም) — የራሱ አባወራ ሆኖ በሌላ ቤት ውስጥ ተገኝቷል',
            conf: samePhone ? 'high' : 'medium'
          });
        });
      }
    }

    // 3. Same phone + matching first name
    if (headEntry.phone9) {
      (nonHeadByPhone.get(headEntry.phone9) || []).forEach((other) => {
        if (other.family.familyKey === headEntry.family.familyKey) return;
        if (candidates.has(other.member.id)) return;
        if (!areGendersCompatible(headEntry.member, other.member)) return;
        const fA = headEntry.tokens[0] || '';
        const fB = other.tokens[0] || '';
        if (!fA || !fB || fA !== fB) return;
        if (!areAgesNear(headEntry.member, other.member, 5)) return;

        candidates.set(other.member.id, {
          entry: other,
          reason: `ተመሳሳይ ስልክ (${headEntry.member.phone || other.member.phone || ''}) እና ስም — የራሱ አባወራ ሆኖ በሌላ ቤት ተመዝግቧል`,
          conf: 'high'
        });
      });
    }

    candidates.forEach(({ entry: other, reason, conf }) => {
      const lo = Math.min(headEntry.member.id, other.member.id);
      const hi = Math.max(headEntry.member.id, other.member.id);
      const pairKey = `${lo}_${hi}`;
      if (seenPairKeys.has(pairKey)) return;
      seenPairKeys.add(pairKey);

      const dismissSignature = `dup_head_${headEntry.member.id}_${other.member.id}`;
      if (dismissedSignatures?.has(dismissSignature)) {
        dismissedCount += 1;
        return;
      }

      matchedNestedIds.add(other.member.id);
      duplicateHeadConflicts.push({
        conflictKey: dismissSignature,
        dismissSignature,
        kind: 'duplicate_head_in_other_house',
        headRecord: headEntry.member,
        ownFamily: headEntry.family,
        nestedRecord: other.member,
        otherFamily: other.family,
        matchReasonAm: reason,
        confidence: conf
      });
    });
  });

  // Type 2: Member inside another head's family explicitly tagged as አባወራ / የቤተሰብ መሪ / ራሷ አባወራ
  families.forEach((fam) => {
    if (fam.members.length < 2) return;
    fam.members.forEach((m) => {
      if (m.id === fam.headOfHousehold.id) return;
      if (matchedNestedIds.has(m.id)) return;
      if (!isExplicitHeadOfHousehold(m)) return;

      const dismissSignature = `tagged_head_${fam.familyKey}_${m.id}`;
      if (dismissedSignatures?.has(dismissSignature)) {
        dismissedCount += 1;
        return;
      }

      taggedInsideOtherHouseConflicts.push({
        conflictKey: dismissSignature,
        dismissSignature,
        kind: 'head_tagged_inside_other_house',
        nestedRecord: m,
        hostFamily: fam,
        matchReasonAm: `በ"${fam.headName}" ቤት ውስጥ "${m.relationToHead || 'አባወራ'}" ተብሎ የተመዘገበ`
      });
    });
  });

  // Sort high-confidence first
  duplicateHeadConflicts.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === 'high' ? -1 : 1;
    return (a.headRecord.name || '').localeCompare(b.headRecord.name || '', 'am');
  });

  taggedInsideOtherHouseConflicts.sort((a, b) =>
    (a.nestedRecord.name || '').localeCompare(b.nestedRecord.name || '', 'am')
  );

  const conflictedMemberIds = new Set<number>();
  const conflictedFamilyKeys = new Set<string>();
  const conflictByMemberId = new Map<number, HeadMemberConflictSummary>();

  duplicateHeadConflicts.forEach((c) => {
    conflictedMemberIds.add(c.headRecord.id);
    conflictedMemberIds.add(c.nestedRecord.id);
    conflictedFamilyKeys.add(c.ownFamily.familyKey);
    conflictedFamilyKeys.add(c.otherFamily.familyKey);

    conflictByMemberId.set(c.nestedRecord.id, {
      kind: 'duplicate_head_in_other_house',
      messageAm: `ይህ ሰው በ"${c.ownFamily.familyCode}" በራሱ አባወራ ሆኖ የተመዘገበ ነው`,
      otherFamilyKey: c.ownFamily.familyKey,
      otherHeadName: c.headRecord.name
    });
    if (!conflictByMemberId.has(c.headRecord.id)) {
      conflictByMemberId.set(c.headRecord.id, {
        kind: 'duplicate_head_in_other_house',
        messageAm: `በ"${c.otherFamily.headName}" ቤት (${c.otherFamily.familyCode}) ውስጥም በድጋሚ ተመዝግቧል`,
        otherFamilyKey: c.otherFamily.familyKey,
        otherHeadName: c.otherFamily.headName
      });
    }
  });

  taggedInsideOtherHouseConflicts.forEach((c) => {
    conflictedMemberIds.add(c.nestedRecord.id);
    conflictedFamilyKeys.add(c.hostFamily.familyKey);
    if (!conflictByMemberId.has(c.nestedRecord.id)) {
      conflictByMemberId.set(c.nestedRecord.id, {
        kind: 'head_tagged_inside_other_house',
        messageAm: `በሌላ አባወራ (${c.hostFamily.headName}) ቤት ውስጥ «${c.nestedRecord.relationToHead || 'አባወራ'}» ተብሏል`,
        otherFamilyKey: c.hostFamily.familyKey,
        otherHeadName: c.hostFamily.headName
      });
    }
  });

  return {
    duplicateHeadConflicts,
    taggedInsideOtherHouseConflicts,
    dismissedCount,
    totalCount: duplicateHeadConflicts.length + taggedInsideOtherHouseConflicts.length,
    conflictedMemberIds,
    conflictedFamilyKeys,
    conflictByMemberId
  };
}

/**
 * Builds the exact merge payload preserving the person's OWN Head-of-Household
 * record (`headRecord` in `ownFamily`) and absorbing missing details from `nestedRecord`.
 */
export function buildMergeDuplicateHeadResolution(
  conflict: DuplicateHeadInOtherHouseConflict
): {
  updatedPrimary: ChurchMember;
  mergePair: { fromId: number; intoId: number };
} {
  const merged = mergeDuplicateChurchMemberRecords(
    [conflict.headRecord, conflict.nestedRecord],
    conflict.headRecord.id
  );

  const headRel = String(conflict.headRecord.relationToHead || '').trim();
  const preservedRelation =
    headRel &&
    !headRel.includes('ሚስት') &&
    !headRel.includes('ልጅ') &&
    !headRel.includes('ወንድም') &&
    !headRel.includes('እህት') &&
    !headRel.includes('ዘመድ')
      ? headRel
      : conflict.headRecord.gender === 'ሴ'
      ? 'ራሷ የቤቱ አባወራ'
      : 'አባወራ';

  const updatedPrimary: ChurchMember = {
    ...merged,
    id: conflict.headRecord.id,
    chapel: mapToOfficialChapel(conflict.headRecord.chapel || conflict.ownFamily.chapel),
    familyCode: conflict.headRecord.familyCode || conflict.ownFamily.familyCode,
    memberCode: conflict.headRecord.memberCode || conflict.ownFamily.familyCode,
    relationToHead: preservedRelation,
    parentName: conflict.headRecord.name
  };

  return {
    updatedPrimary,
    mergePair: {
      fromId: conflict.nestedRecord.id,
      intoId: conflict.headRecord.id
    }
  };
}

/**
 * Splits a member out of another Head of Household's house into their own
 * brand-new independent Head-of-Household record with a fresh chapel family code.
 */
export function buildSplitMemberToOwnHouseholdPayload(
  allMembers: ChurchMember[],
  memberToSplit: ChurchMember,
  hostFamily: FamilyGroupRecord,
  dependentMemberIdsToMove: number[] = [],
  dependentChildIdsToMove: number[] = []
): {
  memberUpdates: ChurchMember[];
  childUpdates: ChurchChild[];
  newBaseCode: string;
  newFamilyKey: string;
} {
  const targetChapel = mapToOfficialChapel(memberToSplit.chapel || hostFamily.chapel);
  const newBaseCode = getNextMemberCodeForChapel(allMembers, targetChapel);
  const parsedBase = parseChapelCodeParts(newBaseCode, targetChapel);
  const baseSeq = parsedBase?.baseSeq || 1;

  const isFemale = memberToSplit.gender === 'ሴ';
  const nextRelation =
    memberToSplit.relationToHead &&
    isExplicitHeadOfHousehold(memberToSplit)
      ? memberToSplit.relationToHead
      : isFemale
      ? 'ራሷ የቤቱ አባወራ'
      : 'አባወራ';

  const updatedHead: ChurchMember = {
    ...memberToSplit,
    chapel: targetChapel,
    familyCode: newBaseCode,
    memberCode: newBaseCode,
    relationToHead: nextRelation,
    womenCategory: isFemale ? 'female_head' : memberToSplit.womenCategory,
    parentName: memberToSplit.name
  };

  const memberMoveSet = new Set(
    dependentMemberIdsToMove.filter((id) => id !== memberToSplit.id && id !== hostFamily.headOfHousehold.id)
  );
  const childMoveSet = new Set(dependentChildIdsToMove);

  let subIdx = 1;
  const movedMembers: ChurchMember[] = hostFamily.members
    .filter((m) => memberMoveSet.has(m.id))
    .map((m) => {
      const nextSubCode = formatChapelMemberCode(targetChapel, baseSeq, subIdx++);
      return {
        ...m,
        chapel: targetChapel,
        familyCode: newBaseCode,
        memberCode: nextSubCode,
        parentName: memberToSplit.name
      };
    });

  const childUpdates: ChurchChild[] = hostFamily.linkedChildren
    .filter((c) => childMoveSet.has(c.id))
    .map((c) => {
      const nextSubCode = formatChapelMemberCode(targetChapel, baseSeq, subIdx++);
      return {
        ...c,
        chapel: targetChapel,
        familyCode: newBaseCode,
        memberCode: nextSubCode,
        parentName: memberToSplit.name
      };
    });

  return {
    memberUpdates: [updatedHead, ...movedMembers],
    childUpdates,
    newBaseCode,
    newFamilyKey: `${targetChapel}::${normalizeAmharicSearchText(newBaseCode).replace(/\s+/g, '')}`
  };
}

/**
 * Updates a member's relationToHead when they are actually a regular family member
 * inside the host household (not a separate Head).
 */
export function buildFixRelationInHousePayload(
  member: ChurchMember,
  hostFamily: FamilyGroupRecord,
  nextRelation: string
): ChurchMember {
  const cleanRel = nextRelation.trim() || 'የቤተሰብ አባል';
  return {
    ...member,
    relationToHead: cleanRel,
    parentName: hostFamily.headName,
    womenCategory:
      member.womenCategory === 'female_head'
        ? cleanRel.includes('ሚስት')
          ? 'married'
          : 'other'
        : member.womenCategory,
    maritalStatus:
      member.maritalStatus &&
      (member.maritalStatus.includes('ራሷ የቤቱ አባወራ') ||
        member.maritalStatus.includes('ራሷ አባወራ'))
        ? cleanRel.includes('ሚስት')
          ? 'ባለትዳር'
          : ''
        : member.maritalStatus
  };
}

const DISMISSED_HEAD_CONFLICTS_KEY = 'birbir_dismissed_head_household_conflicts_v1';

export function loadDismissedHeadConflictSignatures(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_HEAD_CONFLICTS_KEY);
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

export function saveDismissedHeadConflictSignatures(sigs: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DISMISSED_HEAD_CONFLICTS_KEY,
      JSON.stringify(Array.from(sigs))
    );
  } catch {
    // ignore storage failure
  }
}
