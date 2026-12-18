import {
  ChurchChild,
  ChurchHRRecord,
  ChurchMember,
  DepartmentMemberRecord,
  DepartmentWorkspaceData,
  OrgUnitId,
  UnitLeaderRecord
} from '../types';
import { CHURCH_ORG_UNITS } from '../constants/churchStructure';
import { generateUniqueId } from './idGenerator';
import { normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { stripEthiopianHonorificTitles } from './hrMemberMatcher';

export interface CommitteeConstitutionalRule {
  unitId: OrgUnitId;
  articleRef: string;
  minMembers: number;
  maxMembers: number;
  termYears: number;
  maxConsecutiveTerms: number;
  restTermsAfterMax: number;
  ratificationBody: string;
  ruleSummaryAm: string;
  ruleSummaryEn: string;
}

const DEFAULT_RULE = (unitId: OrgUnitId): CommitteeConstitutionalRule => ({
  unitId,
  articleRef: 'አንቀጽ 22 / 24',
  minMembers: 1,
  maxMembers: 12,
  termYears: 3,
  maxConsecutiveTerms: 2,
  restTermsAfterMax: 1,
  ratificationBody: 'የሽማግሌዎች ጉባኤ / ጠቅላላ ጉባኤ',
  ruleSummaryAm: 'የምርጫ ዘመን 3 ዓመት (2 ተከታታይ ዙር + 1 ዙር እረፍት)',
  ruleSummaryEn: '3-year election term (2 consecutive terms + 1 rest term)'
});

export const COMMITTEE_CONSTITUTIONAL_RULES: Partial<
  Record<OrgUnitId, CommitteeConstitutionalRule>
> = {
  general_assembly: {
    unitId: 'general_assembly',
    articleRef: 'አንቀጽ 20 እና 21',
    minMembers: 1,
    maxMembers: 5000,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የአባላት ጠቅላላ ጉባኤ (21.1)',
    ruleSummaryAm:
      'ሁሉም የአጥቢያ አባላት የጠቅላላ ጉባኤ አባላት ናቸው · በየ6 ወሩ መደበኛ ጉባኤ · ከ15 ቀን በፊት ጥሪ · ከ50%+1 ምልዓተ ጉባኤ',
    ruleSummaryEn:
      'All church members belong to General Assembly · Meets every 6 months · 15-day notice · >50% quorum'
  },
  auditor: {
    unitId: 'auditor',
    articleRef: 'አንቀጽ 37 (37.1–37.5)',
    minMembers: 2,
    maxMembers: 3,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'ጠቅላላ ጉባኤ — በሽማግሌዎች አስመራጭነት (37.2)',
    ruleSummaryAm:
      'ገለልተኛ የኦዲተር ኮሚቴ (ከ2–3 አባላት) · ተጠሪነቱ በቀጥታ ለጠቅላላ ጉባኤ · 3 ዓመት ዘመን (ለ2ኛ ጊዜ ሊመረጥ ይችላል)',
    ruleSummaryEn:
      'Independent Audit Committee (2–3 members) · Accountable directly to General Assembly · 3-year term (up to 2nd term)'
  },
  elders_council: {
    unitId: 'elders_council',
    articleRef: 'አንቀጽ 22 እና 24.1.5',
    minMembers: 3,
    maxMembers: 13,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'ጠቅላላ ጉባኤ (20.8)',
    ruleSummaryAm:
      'ከ3–9 ሽማግሌዎች + 4 የዘርፍ ኃላፊዎች (እስከ 13 አባላት) · አንድ የምርጫ ዘመን 3 ዓመት (2 ተከታታይ ዙር + 1 ዙር እረፍት)',
    ruleSummaryEn:
      '3–9 elected Elders + 4 Sector Heads (up to 13) · 3-year term (2 consecutive terms + 1 rest term)'
  },
  office: {
    unitId: 'office',
    articleRef: 'አንቀጽ 26',
    minMembers: 1,
    maxMembers: 7,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የሽማግሌዎች ጉባኤ (26.1.1)',
    ruleSummaryAm: 'የአጥቢያ ጸሐፊ ከሽማግሌዎች መካከል ይመደባል · 3 ዓመት ዘመን',
    ruleSummaryEn: 'Parish Secretary appointed from Elders Council · 3-year term'
  },
  holistic_community: {
    unitId: 'holistic_community',
    articleRef: 'አንቀጽ 34',
    minMembers: 3,
    maxMembers: 9,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የሽማግሌዎች ጉባኤ / ምክትል ሰብሳቢ (34.1)',
    ruleSummaryAm: 'ተጠሪነቱ ለሽማግሌዎች ጉባኤ ምክትል ሰብሳቢ (በጉባኤው ያለ ድምፅ ይሳተፋል — 24.2)',
    ruleSummaryEn:
      'Accountable to Elders Vice-Chair (attends Elders meetings without vote per Art. 24.2)'
  },
  admin_finance: {
    unitId: 'admin_finance',
    articleRef: 'አንቀጽ 36',
    minMembers: 5,
    maxMembers: 7,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የሽማግሌዎች ጉባኤ',
    ruleSummaryAm: 'ከ5–7 የኮሚቴ አባላት · ሰኔ 30 የሂሳብ መዝጊያ እና በጋራ ፊርማ ወጪ (25.1.4 / 36)',
    ruleSummaryEn: '5–7 committee members · June 30 closing & Chair joint-signatory control'
  },
  deacons: {
    unitId: 'deacons',
    articleRef: 'አንቀጽ 35.2',
    minMembers: 3,
    maxMembers: 7,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የሽማግሌዎች ጉባኤ እና ጠቅላላ ጉባኤ (35.2.2)',
    ruleSummaryAm: 'ከ3–7 የዲያቆናት ኮሚቴ አባላት · 3 ዓመት ዘመን (በጠቅላላ ጉባኤ ይጸድቃል)',
    ruleSummaryEn: '3–7 Deacons committee members · 3-year term ratified by General Assembly'
  },
  women_ministry: {
    unitId: 'women_ministry',
    articleRef: 'አንቀጽ 28.3 እና 29.4',
    minMembers: 3,
    maxMembers: 7,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የሴቶች ጠቅላላ ጉባኤ እና የሽማግሌዎች ጉባኤ',
    ruleSummaryAm: 'ከ3–7 ሥራ አስፈጻሚ አባላት · 3 ዓመት ዘመን (2 ተከታታይ ዙር + 1 ዙር እረፍት)',
    ruleSummaryEn: '3–7 Executive members · 3-year term (2 consecutive terms + 1 rest term)'
  },
  youth_ministry: {
    unitId: 'youth_ministry',
    articleRef: 'አንቀጽ 30.2 እና 31.4',
    minMembers: 3,
    maxMembers: 7,
    termYears: 3,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የወጣቶች ጠቅላላ ጉባኤ እና የሽማግሌዎች ጉባኤ',
    ruleSummaryAm: 'ከ3–7 ሥራ አስፈጻሚ አባላት · 3 ዓመት ዘመን (15–29 ዓመት የወጣቶች ክፍል)',
    ruleSummaryEn: '3–7 Executive members · 3-year term (ages 15–29)'
  },
  children_ministry: {
    unitId: 'children_ministry',
    articleRef: 'አንቀጽ 32.2 እና 33.4',
    minMembers: 3,
    maxMembers: 7,
    termYears: 4,
    maxConsecutiveTerms: 2,
    restTermsAfterMax: 1,
    ratificationBody: 'የመንፈሳዊ ዘርፍ እና የሽማግሌዎች ጉባኤ (33.4)',
    ruleSummaryAm: 'ከ3–7 የሥራ አስፈጻሚ ኮሚቴ አባላት · የ4 ዓመት የአገልግሎት ዘመን (33.4)',
    ruleSummaryEn: '3–7 committee members · 4-year service term (Art. 33.4)'
  }
};

export const getCommitteeRuleForUnit = (unitId?: OrgUnitId): CommitteeConstitutionalRule => {
  if (!unitId) return DEFAULT_RULE('elders_council');
  return COMMITTEE_CONSTITUTIONAL_RULES[unitId] || DEFAULT_RULE(unitId);
};

export interface LeaderTermStatus {
  leaderId: number;
  yearsServed: number;
  termDue: boolean;
  needsRestTerm: boolean;
  unratified: boolean;
  messageAm?: string;
}

export interface CommitteeComplianceResult {
  rule: CommitteeConstitutionalRule;
  activeCount: number;
  withinBounds: boolean;
  sizeStatus: 'ok' | 'under_min' | 'over_max';
  leaderWarnings: Record<number, LeaderTermStatus>;
  dueForRotationCount: number;
  restRequiredCount: number;
  unratifiedCount: number;
  employeeElderViolations: string[];
}

const parseStartYear = (raw?: string): number | null => {
  if (!raw) return null;
  const s = String(raw).trim();
  const isoMatch = s.match(/^(\d{4})/);
  if (isoMatch) {
    const yr = parseInt(isoMatch[1], 10);
    if (!isNaN(yr)) return yr;
  }
  const slashMatch = s.match(/(\d{4})/);
  if (slashMatch) {
    const yr = parseInt(slashMatch[1], 10);
    if (!isNaN(yr)) return yr;
  }
  return null;
};

export const evaluateCommitteeCompliance = (
  unitId: OrgUnitId | undefined,
  leaders: UnitLeaderRecord[],
  adminHrRecords: ChurchHRRecord[] = []
): CommitteeComplianceResult => {
  const rule = getCommitteeRuleForUnit(unitId);
  const activeLeaders = leaders.filter((l) => l.status === 'ንቁ' || l.status === 'በአገልግሎት ላይ');
  const activeCount = activeLeaders.length;
  const sizeStatus: 'ok' | 'under_min' | 'over_max' =
    activeCount < rule.minMembers
      ? 'under_min'
      : activeCount > rule.maxMembers
      ? 'over_max'
      : 'ok';

  const nowGregorianYear = new Date().getFullYear();
  const nowEcApproxYear = nowGregorianYear - 8; // e.g., 2026 -> 2018 E.C.

  const leaderWarnings: Record<number, LeaderTermStatus> = {};
  let dueForRotationCount = 0;
  let restRequiredCount = 0;
  let unratifiedCount = 0;

  leaders.forEach((ldr) => {
    const startYear = parseStartYear(ldr.termOrStartDate);
    let yearsServed = 0;
    if (startYear !== null) {
      // Heuristic: < 2023 could be E.C. or Gregorian, >= 2023 is definitely Gregorian
      if (startYear >= 2022) {
        yearsServed = Math.max(0, nowGregorianYear - startYear);
      } else if (startYear >= 2005 && startYear <= 2021) {
        yearsServed = Math.max(0, nowEcApproxYear - startYear);
      }
    }

    const termNumber = ldr.electionTermNumber || 1;
    const isActive = ldr.status === 'ንቁ' || ldr.status === 'በአገልግሎት ላይ';
    const termDue = isActive && yearsServed >= rule.termYears;
    const needsRestTerm =
      isActive && (termNumber > rule.maxConsecutiveTerms || yearsServed >= rule.termYears * rule.maxConsecutiveTerms);
    const unratified = isActive && !String(ldr.ratifiedBy || '').trim();

    if (termDue) dueForRotationCount += 1;
    if (needsRestTerm) restRequiredCount += 1;
    if (unratified) unratifiedCount += 1;

    let messageAm: string | undefined;
    if (needsRestTerm) {
      messageAm = `ከ${rule.maxConsecutiveTerms} ተከታታይ ዙር በኋላ 1 የምርጫ ዙር እረፍት ያስፈልጋል (አንቀጽ 24.1.5)`;
    } else if (termDue) {
      messageAm = `የ${rule.termYears} ዓመት የምርጫ ዘመን ተጠናቋል (${yearsServed} ዓመት) — ምርጫ/ዕድሳት ያስፈልጋል`;
    } else if (unratified) {
      messageAm = `በ${rule.ratificationBody} ማጽደቂያ ገና አልተመዘገበም`;
    }

    leaderWarnings[ldr.id] = {
      leaderId: ldr.id,
      yearsServed,
      termDue,
      needsRestTerm,
      unratified,
      messageAm
    };
  });

  // Article 22.2: Paid church employees other than Spiritual Sector Head cannot be Elders Council members
  const employeeElderViolations: string[] = [];
  if (unitId === 'elders_council' && adminHrRecords.length > 0) {
    const activeEmployees = adminHrRecords.filter((hr) => hr.status !== 'የለቀቀ');
    const empByKey = new Map<string, ChurchHRRecord>();
    activeEmployees.forEach((hr) => {
      const k = stripEthiopianHonorificTitles(hr.name) || normalizeAmharicSearchText(hr.name);
      if (k) empByKey.set(k, hr);
    });

    activeLeaders.forEach((ldr) => {
      const roleText = `${ldr.roleTitle || ''} ${ldr.notes || ''}`;
      const isSpiritualHead =
        roleText.includes('መንፈሳዊ ዘርፍ ኃላፊ') ||
        roleText.includes('መጋቢ') ||
        normalizeAmharicSearchText(ldr.name).includes(normalizeAmharicSearchText('ሳሙኤል ኦልቶ'));
      if (isSpiritualHead) return;
      const k = stripEthiopianHonorificTitles(ldr.name) || normalizeAmharicSearchText(ldr.name);
      const matchedHr = k ? empByKey.get(k) : undefined;
      if (matchedHr) {
        const isSectorMinister =
          roleText.includes('ወንጌል') && matchedHr.category === 'full_time_minister';
        employeeElderViolations.push(
          `${ldr.name} (${matchedHr.roleTitle}${isSectorMinister ? ' — በመዋቅር ዘርፍ ኃላፊነት የተመዘገበ' : ' — ደመወዝተኛ ሠራተኛ'})`
        );
      }
    });
  }

  return {
    rule,
    activeCount,
    withinBounds: sizeStatus === 'ok',
    sizeStatus,
    leaderWarnings,
    dueForRotationCount,
    restRequiredCount,
    unratifiedCount,
    employeeElderViolations
  };
};

/**
 * Computes qualifying church members who belong to Women Ministry (Art. 28.1-28.2),
 * Youth Ministry (Art. 30.1), or Children Ministry (Art. 32.1) and returns any not yet synced.
 */
export interface DemographicSyncPreview {
  targetUnitId: 'women_ministry' | 'youth_ministry' | 'children_ministry';
  articleRef: string;
  ruleDescriptionAm: string;
  qualifyingTotal: number;
  alreadyPresentCount: number;
  missingRecords: DepartmentMemberRecord[];
}

const getNumericAge = (rawAge: number | string | undefined, ageReferenceYear = 2017): number | null => {
  if (rawAge === undefined || rawAge === null || rawAge === '') return null;
  const num = Number(rawAge);
  if (isNaN(num) || num < 0) return null;
  const approxEcNow = new Date().getFullYear() - 8;
  const offset = Math.max(0, approxEcNow - ageReferenceYear);
  return num + offset;
};

export const computeDemographicSyncPreview = (
  targetUnitId: 'women_ministry' | 'youth_ministry' | 'children_ministry',
  churchMembers: ChurchMember[],
  churchChildren: ChurchChild[],
  existingDeptMembers: DepartmentMemberRecord[],
  ageReferenceYear = 2017
): DemographicSyncPreview => {
  const existingKeys = new Set(
    existingDeptMembers.map(
      (m) => stripEthiopianHonorificTitles(m.name) || normalizeAmharicSearchText(m.name)
    )
  );
  const missingRecords: DepartmentMemberRecord[] = [];
  let qualifyingTotal = 0;

  if (targetUnitId === 'women_ministry') {
    churchMembers.forEach((m) => {
      if (m.gender !== 'ሴ') return;
      const age = getNumericAge(m.age, ageReferenceYear);
      const married =
        m.womenCategory === 'married' ||
        String(m.maritalStatus || '').includes('ባለትዳር') ||
        String(m.relationToHead || '').includes('ሚስት') ||
        String(m.relationToHead || '').includes('እናት');
      const qualifies = married || (age !== null && age > 29);
      if (!qualifies) return;
      qualifyingTotal += 1;
      const key = stripEthiopianHonorificTitles(m.name) || normalizeAmharicSearchText(m.name);
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        missingRecords.push({
          id: generateUniqueId(),
          name: m.name,
          gender: 'ሴ',
          age: age ?? m.age,
          phone: m.phone,
          roleOrClass: married ? 'ባለትዳር የሴቶች አባል (አንቀጽ 28.2)' : 'ከ29 ዓመት በላይ እህት (አንቀጽ 28.1)',
          educationOrLevel: m.educationLevel,
          status: 'ንቁ',
          joinDate: m.registeredDate || new Date().toISOString().split('T')[0],
          notes: m.chapel ? `ቻፕል፦ ${m.chapel}` : undefined,
          photoDataUrl: m.photoDataUrl,
          photoStorageKey: m.photoStorageKey
        });
      }
    });

    return {
      targetUnitId,
      articleRef: 'አንቀጽ 28.1 – 28.2',
      ruleDescriptionAm:
        'ዕድሜያቸው ከ29 ዓመት በላይ የሆኑ እህቶች እና ዕድሜያቸው ከ29 ዓመት በታች ሆነው ያገቡ (ባለትዳር) እህቶች (28.1–28.2)',
      qualifyingTotal,
      alreadyPresentCount: Math.max(0, qualifyingTotal - missingRecords.length),
      missingRecords
    };
  }

  if (targetUnitId === 'youth_ministry') {
    churchMembers.forEach((m) => {
      const age = getNumericAge(m.age, ageReferenceYear);
      const qualifies = m.isYouth === true || (age !== null && age >= 15 && age <= 29);
      if (!qualifies) return;
      qualifyingTotal += 1;
      const key = stripEthiopianHonorificTitles(m.name) || normalizeAmharicSearchText(m.name);
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        missingRecords.push({
          id: generateUniqueId(),
          name: m.name,
          gender: m.gender === 'ሴ' ? 'ሴ' : 'ወ',
          age: age ?? m.age,
          phone: m.phone,
          roleOrClass: m.youthMinistryRole || 'የወጣቶች አባል (15–29 ዓመት · አንቀጽ 30.1)',
          educationOrLevel: m.educationLevel,
          status: 'ንቁ',
          joinDate: m.registeredDate || new Date().toISOString().split('T')[0],
          notes: m.chapel ? `ቻፕል፦ ${m.chapel}` : undefined,
          photoDataUrl: m.photoDataUrl,
          photoStorageKey: m.photoStorageKey
        });
      }
    });

    return {
      targetUnitId,
      articleRef: 'አንቀጽ 30.1',
      ruleDescriptionAm: 'ዕድሜያቸው ከ15 እስከ 29 ዓመት የሆኑ ወጣቶች በሙሉ (አንቀጽ 30.1)',
      qualifyingTotal,
      alreadyPresentCount: Math.max(0, qualifyingTotal - missingRecords.length),
      missingRecords
    };
  }

  // children_ministry (Art. 32.1 — ages 0 to 14)
  churchChildren.forEach((ch) => {
    const age = getNumericAge(ch.age, ageReferenceYear);
    if (age !== null && age > 14) return;
    qualifyingTotal += 1;
    const key = stripEthiopianHonorificTitles(ch.name) || normalizeAmharicSearchText(ch.name);
    if (!existingKeys.has(key)) {
      existingKeys.add(key);
      missingRecords.push({
        id: generateUniqueId(),
        name: ch.name,
        gender: ch.gender === 'ሴ' ? 'ሴ' : 'ወ',
        age: age ?? ch.age,
        phone: ch.phone,
        roleOrClass: 'የልጆች ጠቅላላ ጉባኤ አባል (0–14 ዓመት · አንቀጽ 32.1)',
        educationOrLevel: ch.educationLevel,
        status: 'ንቁ',
        joinDate: ch.registeredDate || new Date().toISOString().split('T')[0],
        notes: ch.chapel ? `ቻፕል፦ ${ch.chapel}` : undefined,
        photoDataUrl: ch.photoDataUrl,
        photoStorageKey: ch.photoStorageKey
      });
    }
  });

  return {
    targetUnitId,
    articleRef: 'አንቀጽ 32.1',
    ruleDescriptionAm: 'ዕድሜያቸው ከ0 እስከ 14 ዓመት የሆኑ የአጥቢያው ሕፃናትና ልጆች (አንቀጽ 32.1)',
    qualifyingTotal,
    alreadyPresentCount: Math.max(0, qualifyingTotal - missingRecords.length),
    missingRecords
  };
};

/**
 * Evaluates Article 21.3 (>50% Quorum) & Article 21.6 (15-day prior notice)
 */
export const evaluateAssemblySessionCompliance = (
  noticeDate: string,
  meetingDate: string,
  totalEligibleMembers: number,
  attendeesCount: number
) => {
  let noticeDays = 0;
  if (noticeDate && meetingDate) {
    const t1 = Date.parse(noticeDate);
    const t2 = Date.parse(meetingDate);
    if (!isNaN(t1) && !isNaN(t2)) {
      noticeDays = Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
    }
  }
  const safeTotal = Math.max(1, Number(totalEligibleMembers) || 0);
  const safeAtt = Math.max(0, Number(attendeesCount) || 0);
  const quorumPct = Math.round((safeAtt / safeTotal) * 1000) / 10;
  const quorumMet = safeAtt > safeTotal * 0.5;
  const noticePeriodMet = noticeDays >= 15;
  return { noticeDays, noticePeriodMet, quorumPct, quorumMet };
};

/**
 * Evaluates Article 24.1.2 (>50% Elders quorum) and Article 24.2 (Holistic rep non-voting exclusion)
 */
export const computeEldersCouncilVotingStats = (
  eldersWorkspace: DepartmentWorkspaceData | undefined
) => {
  const members = eldersWorkspace?.members || [];
  const leaders = eldersWorkspace?.leaders || [];
  const baseRoster = members.length > 0 ? members : leaders.map((l) => ({
    id: l.id,
    name: l.name,
    roleOrClass: l.roleTitle
  }));

  const nonVotingNames: string[] = [];
  const votingRosterNames: string[] = [];

  baseRoster.forEach((m) => {
    const roleText = String((m as any).roleOrClass || (m as any).roleTitle || '');
    const isHolisticNonVoting =
      roleText.includes('ሁለንተናዊ') && !roleText.includes('ምክትል ሰብሳቢ');
    if (isHolisticNonVoting) {
      nonVotingNames.push(m.name);
    } else {
      votingRosterNames.push(m.name);
    }
  });

  const councilTotalCount = Math.max(1, votingRosterNames.length);
  return {
    councilTotalCount,
    votingRosterNames,
    nonVotingNames,
    excludedHolisticRepCount: nonVotingNames.length
  };
};

/**
 * Aggregates church-wide Income, Expense, Balance, Assets, and Upper-Structure Share (Art. 23.1.23, 37.1.6)
 */
export interface ChurchFinanceRollupSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  unverifiedFinanceCount: number;
  verifiedFinanceCount: number;
  flaggedFinanceCount: number;
  pendingChairExpenseCount: number;
  totalAssetsCount: number;
  totalAssetsValue: number;
  unverifiedAssetsCount: number;
  unitBreakdown: {
    unitId: OrgUnitId;
    unitName: string;
    income: number;
    expense: number;
    balance: number;
    recordCount: number;
    unverifiedCount: number;
  }[];
}

export const computeChurchFinanceAndAuditRollup = (
  departmentDataMap: { [unitId: string]: DepartmentWorkspaceData }
): ChurchFinanceRollupSummary => {
  let totalIncome = 0;
  let totalExpense = 0;
  let unverifiedFinanceCount = 0;
  let verifiedFinanceCount = 0;
  let flaggedFinanceCount = 0;
  let pendingChairExpenseCount = 0;

  const unitBreakdown: ChurchFinanceRollupSummary['unitBreakdown'] = [];

  CHURCH_ORG_UNITS.forEach((u) => {
    if (!u.supportsFinance) return;
    const ws = departmentDataMap[u.id];
    const finances = ws?.finances || [];
    let uIncome = 0;
    let uExpense = 0;
    let uUnverified = 0;

    finances.forEach((f) => {
      const amt = Number(f.amount) || 0;
      if (f.type === 'ገቢ') {
        uIncome += amt;
        totalIncome += amt;
      } else {
        uExpense += amt;
        totalExpense += amt;
        if (f.approvalStatus === 'pending_chair') {
          pendingChairExpenseCount += 1;
        }
      }
      if (f.auditStatus === 'verified') verifiedFinanceCount += 1;
      else if (f.auditStatus === 'flagged') flaggedFinanceCount += 1;
      else {
        unverifiedFinanceCount += 1;
        uUnverified += 1;
      }
    });

    if (finances.length > 0 || u.id === 'admin_finance') {
      unitBreakdown.push({
        unitId: u.id,
        unitName: u.name,
        income: uIncome,
        expense: uExpense,
        balance: uIncome - uExpense,
        recordCount: finances.length,
        unverifiedCount: uUnverified
      });
    }
  });

  const adminAssets = departmentDataMap.admin_finance?.assetRecords || [];
  const totalAssetsCount = adminAssets.length;
  const totalAssetsValue = adminAssets.reduce((s, a) => s + (Number(a.totalValue) || 0), 0);
  const unverifiedAssetsCount = adminAssets.filter((a) => !a.auditVerified).length;

  return {
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    unverifiedFinanceCount,
    verifiedFinanceCount,
    flaggedFinanceCount,
    pendingChairExpenseCount,
    totalAssetsCount,
    totalAssetsValue,
    unverifiedAssetsCount,
    unitBreakdown
  };
};
