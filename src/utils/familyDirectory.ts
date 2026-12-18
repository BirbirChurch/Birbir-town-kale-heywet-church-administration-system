import { DEFAULT_CHAPELS } from '../constants/initialData';
import { ChurchChild, ChurchMember } from '../types';
import { mapToOfficialChapel, normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { isFemaleMember, isMaleMember, isYouthMember, parseMemberNumericAge } from './chapelDemographics';
import {
  getRootFamilyBaseCode,
  normalizeCodeForLookup,
  parseChapelCodeParts
} from './memberCodeGenerator';

export interface FamilyGroupRecord {
  familyKey: string;
  familyCode: string;
  shortCode: string;
  baseSeq: number | null;
  chapel: string;
  headOfHousehold: ChurchMember;
  headName: string;
  phone: string;
  residence: string;
  members: ChurchMember[];
  linkedChildren: ChurchChild[];
  maleCount: number;
  femaleCount: number;
  youthCount: number;
}

const isExplicitHeadRelation = (member: ChurchMember): boolean => {
  const rel = String(member.relationToHead || '').trim().toLowerCase();
  const marital = String(member.maritalStatus || '').trim().toLowerCase();
  if (!rel && !marital) return false;
  if (rel.includes('ሚስት') || rel.includes('ልጅ') || rel.includes('wife') || rel.includes('daughter') || rel.includes('son')) {
    return false;
  }
  return (
    rel.includes('አባወራ') ||
    rel.includes('እማወራ') ||
    rel.includes('የቤተሰብ መሪ') ||
    rel.includes('የቤቱ መሪ') ||
    rel.includes('አባት') ||
    rel.includes('head') ||
    marital.includes('ራሷ የቤቱ አባወራ') ||
    marital.includes('ራሷ አባወራ') ||
    member.womenCategory === 'female_head'
  );
};

const pickHeadOfHousehold = (members: ChurchMember[], chapel: string, currentYearNum: number): ChurchMember => {
  if (members.length === 1) return members[0];

  // 1. Explicit head relationToHead / female_head
  const explicit = members.find((m) => isExplicitHeadRelation(m));
  if (explicit) return explicit;

  // 2. Member holding exact root base code (subSeq === null)
  const rootHolder = members.find((m) => {
    const parsed = parseChapelCodeParts(m.memberCode, chapel);
    return parsed && parsed.subSeq === null;
  });
  if (rootHolder) return rootHolder;

  // 3. Adult male not tagged as child/son
  const adultMale = members.find((m) => {
    if (!isMaleMember(m)) return false;
    const age = parseMemberNumericAge(m.age, currentYearNum);
    const rel = String(m.relationToHead || '').trim().toLowerCase();
    return (age === null || age >= 20) && !rel.includes('ልጅ');
  });
  if (adultMale) return adultMale;

  return members[0];
};

export const buildFamilyDirectory = (
  churchMembers: ChurchMember[] = [],
  churchChildren: ChurchChild[] = [],
  currentYearNum: number = 2019
): FamilyGroupRecord[] => {
  type Bucket = {
    familyKey: string;
    chapel: string;
    familyCode: string;
    shortCode: string;
    baseSeq: number | null;
    members: ChurchMember[];
  };

  const buckets = new Map<string, Bucket>();

  churchMembers.forEach((m) => {
    const officialChapel = mapToOfficialChapel(m.chapel || '');
    const anchor = (m.familyCode || m.memberCode || '').trim();
    const parsed = anchor ? parseChapelCodeParts(anchor, officialChapel) : null;
    const rootBase = anchor ? getRootFamilyBaseCode(anchor, officialChapel) : '';
    const normRoot = normalizeCodeForLookup(rootBase);

    const familyKey = normRoot
      ? `${officialChapel}::${normRoot}`
      : `${officialChapel}::single_${m.id}`;

    const displayCode = parsed?.baseCode || rootBase || m.memberCode || `ID-${m.id}`;
    const shortCode = parsed ? String(parsed.baseSeq).padStart(4, '0') : '';

    const existing = buckets.get(familyKey);
    if (existing) {
      existing.members.push(m);
      if (!existing.shortCode && shortCode) {
        existing.shortCode = shortCode;
        existing.baseSeq = parsed?.baseSeq ?? null;
        existing.familyCode = displayCode;
      }
    } else {
      buckets.set(familyKey, {
        familyKey,
        chapel: officialChapel,
        familyCode: displayCode,
        shortCode,
        baseSeq: parsed?.baseSeq ?? null,
        members: [m]
      });
    }
  });

  // Index children by (chapel, baseCode) first, then fallback by (chapel, parentName)
  const childrenByCodeKey = new Map<string, ChurchChild[]>();
  const uncodedChildrenByChapel = new Map<string, ChurchChild[]>();

  churchChildren.forEach((child) => {
    const ch = mapToOfficialChapel(child.chapel || '');
    const anchor = (child.familyCode || child.memberCode || '').trim();
    if (anchor) {
      const rootBase = getRootFamilyBaseCode(anchor, ch);
      const normRoot = normalizeCodeForLookup(rootBase);
      if (normRoot) {
        const key = `${ch}::${normRoot}`;
        const list = childrenByCodeKey.get(key) || [];
        list.push(child);
        childrenByCodeKey.set(key, list);
        return;
      }
    }
    const list = uncodedChildrenByChapel.get(ch) || [];
    list.push(child);
    uncodedChildrenByChapel.set(ch, list);
  });

  const usedFallbackChildIds = new Set<number>();

  const families: FamilyGroupRecord[] = Array.from(buckets.values()).map((bucket) => {
    const head = pickHeadOfHousehold(bucket.members, bucket.chapel, currentYearNum);

    const sortedMembers = [...bucket.members].sort((a, b) => {
      if (a.id === head.id) return -1;
      if (b.id === head.id) return 1;
      const aParts = parseChapelCodeParts(a.memberCode, bucket.chapel);
      const bParts = parseChapelCodeParts(b.memberCode, bucket.chapel);
      const aSub = aParts?.subSeq ?? 0;
      const bSub = bParts?.subSeq ?? 0;
      if (aSub !== bSub) return aSub - bSub;
      return a.name.localeCompare(b.name);
    });

    const codeLinked = childrenByCodeKey.get(bucket.familyKey) || [];
    const normHeadName = normalizeAmharicSearchText(head.name);
    const parentMatched: ChurchChild[] = [];
    if (normHeadName) {
      const pool = uncodedChildrenByChapel.get(bucket.chapel) || [];
      pool.forEach((c) => {
        if (usedFallbackChildIds.has(c.id)) return;
        const normParent = normalizeAmharicSearchText(c.parentName || '');
        if (normParent && (normParent === normHeadName || normParent.includes(normHeadName))) {
          usedFallbackChildIds.add(c.id);
          parentMatched.push(c);
        }
      });
    }

    const mergedChildrenMap = new Map<number, ChurchChild>();
    [...codeLinked, ...parentMatched].forEach((c) => mergedChildrenMap.set(c.id, c));
    const linkedChildren = Array.from(mergedChildrenMap.values());

    let maleCount = 0;
    let femaleCount = 0;
    let youthCount = 0;
    sortedMembers.forEach((m) => {
      if (isMaleMember(m)) maleCount += 1;
      else if (isFemaleMember(m)) femaleCount += 1;
      if (isYouthMember(m, currentYearNum)) youthCount += 1;
    });

    const firstPhone =
      (head.phone || '').trim() ||
      sortedMembers.map((m) => (m.phone || '').trim()).find(Boolean) ||
      linkedChildren.map((c) => (c.phone || '').trim()).find(Boolean) ||
      '';

    const firstResidence =
      (head.residence || '').trim() ||
      sortedMembers.map((m) => (m.residence || '').trim()).find(Boolean) ||
      '';

    return {
      familyKey: bucket.familyKey,
      familyCode: bucket.familyCode,
      shortCode: bucket.shortCode,
      baseSeq: bucket.baseSeq,
      chapel: bucket.chapel,
      headOfHousehold: head,
      headName: head.name,
      phone: firstPhone,
      residence: firstResidence,
      members: sortedMembers,
      linkedChildren,
      maleCount,
      femaleCount,
      youthCount
    };
  });

  families.sort((a, b) => {
    const chA = DEFAULT_CHAPELS.indexOf(a.chapel);
    const chB = DEFAULT_CHAPELS.indexOf(b.chapel);
    if (chA !== chB) {
      return (chA === -1 ? 999 : chA) - (chB === -1 ? 999 : chB);
    }
    const seqA = a.baseSeq ?? Number.MAX_SAFE_INTEGER;
    const seqB = b.baseSeq ?? Number.MAX_SAFE_INTEGER;
    if (seqA !== seqB) return seqA - seqB;
    return a.headName.localeCompare(b.headName);
  });

  return families;
};

export const findFamiliesByQuery = (
  families: FamilyGroupRecord[],
  rawQuery: string,
  chapelFilter: string = 'all'
): FamilyGroupRecord[] => {
  const q = rawQuery.trim();
  const scoped =
    chapelFilter && chapelFilter !== 'all'
      ? families.filter((f) => f.chapel === mapToOfficialChapel(chapelFilter))
      : families;

  if (!q) return scoped;

  const normCodeQ = normalizeCodeForLookup(q);
  const normAmQ = normalizeAmharicSearchText(q);
  const shortNumMatch = q.match(/^(\d+)(?:\s*\/\s*(\d+))?$/);
  const shortNum = shortNumMatch ? parseInt(shortNumMatch[1], 10) : null;

  return scoped.filter((fam) => {
    if (shortNum !== null && fam.baseSeq === shortNum) return true;
    if (normalizeCodeForLookup(fam.familyCode).includes(normCodeQ)) return true;
    if (fam.shortCode && fam.shortCode.includes(q)) return true;
    if (normalizeAmharicSearchText(fam.headName).includes(normAmQ)) return true;
    if (fam.phone && fam.phone.toLowerCase().includes(q.toLowerCase())) return true;
    return fam.members.some(
      (m) =>
        normalizeAmharicSearchText(m.name).includes(normAmQ) ||
        normalizeCodeForLookup(m.memberCode).includes(normCodeQ) ||
        (m.phone || '').toLowerCase().includes(q.toLowerCase())
    );
  });
};

export const findExactFamiliesForEntry = (
  families: FamilyGroupRecord[],
  enteredCode: string,
  chapelHint?: string
): FamilyGroupRecord[] => {
  const clean = enteredCode.trim();
  if (!clean) return [];

  const scoped =
    chapelHint && chapelHint !== 'all'
      ? families.filter((f) => f.chapel === mapToOfficialChapel(chapelHint))
      : families;

  const normEntered = normalizeCodeForLookup(clean);

  // 1. Exact full familyCode or memberCode match
  const exactMatches = scoped.filter((fam) => {
    if (normalizeCodeForLookup(fam.familyCode) === normEntered) return true;
    return fam.members.some((m) => normalizeCodeForLookup(m.memberCode) === normEntered);
  });
  if (exactMatches.length > 0) return exactMatches;

  // 2. Parse chapel + base number (supports "ኤልሻዳይ 0513" or "ብከቃሕቤክኤልሻዳይ 0513/1")
  const parsed = parseChapelCodeParts(
    clean,
    chapelHint && chapelHint !== 'all' ? chapelHint : undefined
  );
  if (parsed) {
    const normBase = normalizeCodeForLookup(parsed.baseCode);
    const byParsed = scoped.filter((fam) => normalizeCodeForLookup(fam.familyCode) === normBase);
    if (byParsed.length > 0) return byParsed;
  }

  // 3. Short numeric entry ("0513", "513", "0513/1")
  const shortMatch = clean.match(/^(\d+)(?:\s*\/\s*(\d+))?$/);
  if (shortMatch) {
    const num = parseInt(shortMatch[1], 10);
    if (!isNaN(num) && num > 0) {
      return scoped.filter((fam) => fam.baseSeq === num);
    }
  }

  return [];
};
