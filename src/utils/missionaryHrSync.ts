import {
  ChurchHRRecord,
  ChurchMember,
  EvangelismMissionaryRecord,
  HRCategory,
  MissionaryScope
} from '../types';
import { normalizeAmharicSearchText } from './amharicSearchAndChapel';
import {
  findMatchingChurchMemberForHR,
  stripEthiopianHonorificTitles
} from './hrMemberMatcher';
import { canonicalizeEducationLevel } from './amharicCategoryCanonicalizer';
import { generateUniqueId } from './idGenerator';

export const MISSIONARY_SCOPE_LABELS: Record<
  MissionaryScope,
  { am: string; en: string }
> = {
  international: { am: 'አለም አቀፋዊ ሚሽነሪ', en: 'International Missionary' },
  national: { am: 'አገር አቀፋዊ ሚሽነሪ', en: 'National Missionary' },
  regional: { am: 'ክልላዊ ሚሽነሪ', en: 'Regional Missionary' },
  local: { am: 'አከባቢያዊ ሚሽነሪ', en: 'Local Missionary' }
};

export function getMissionaryScopeLabel(
  scope?: MissionaryScope,
  lang: 'am' | 'en' = 'am'
): string {
  if (!scope) return lang === 'am' ? 'ሚሽነሪ' : 'Missionary';
  return MISSIONARY_SCOPE_LABELS[scope]?.[lang] || (lang === 'am' ? 'ሚሽነሪ' : 'Missionary');
}

export function getHRCategoryLabel(
  category: HRCategory | string | undefined,
  lang: 'am' | 'en' = 'am'
): string {
  if (category === 'full_time_minister') {
    return lang === 'am' ? 'የሙሉ ጊዜ አገልጋይ' : 'Full-Time Minister';
  }
  if (category === 'missionary') {
    return lang === 'am' ? 'ሚሽነሪ' : 'Missionary';
  }
  return lang === 'am' ? 'የአስተዳደር ሠራተኛ' : 'Admin Staff';
}

const getNameKey = (name: string): string => {
  const stripped = stripEthiopianHonorificTitles(name);
  return stripped || normalizeAmharicSearchText(name);
};

export interface MissionaryHRSyncResult {
  updated: ChurchHRRecord[];
  addedCount: number;
  updatedCount: number;
  changed: boolean;
}

/**
 * Ensures every Evangelism missionary record has a corresponding Missionary Profile
 * inside Administration & Finance HR (`category: 'missionary'`), keeping core missionary
 * details in sync while preserving all enriched HR fields (family, children, education docs,
 * bank info, service history, life testimony, and portrait photos).
 */
export function syncMissionariesToHR(
  existingHrRecords: ChurchHRRecord[],
  missionaries: EvangelismMissionaryRecord[],
  churchMembers: ChurchMember[] = []
): MissionaryHRSyncResult {
  if (!Array.isArray(missionaries) || missionaries.length === 0) {
    return {
      updated: existingHrRecords,
      addedCount: 0,
      updatedCount: 0,
      changed: false
    };
  }

  const next = existingHrRecords.map((r) => ({ ...r }));
  let addedCount = 0;
  let updatedCount = 0;

  missionaries.forEach((m) => {
    if (!m || !m.name?.trim()) return;
    const scopeLabel = getMissionaryScopeLabel(m.scope, 'am');
    const mNameKey = getNameKey(m.name);

    // 1) Match explicitly by linkedMissionaryId
    let idx = next.findIndex((r) => r.linkedMissionaryId === m.id);
    // 2) Fallback: match missionary HR record by normalized name
    if (idx === -1 && mNameKey) {
      idx = next.findIndex(
        (r) =>
          (r.category === 'missionary' || !r.linkedMissionaryId) &&
          r.category === 'missionary' &&
          getNameKey(r.name) === mNameKey
      );
    }

    const masterMatch =
      !m.phone && churchMembers.length > 0
        ? findMatchingChurchMemberForHR(m.name, churchMembers)
        : undefined;
    const resolvedPhone = (m.phone || masterMatch?.phone || '').trim() || undefined;
    const normEdu = m.educationLevel
      ? canonicalizeEducationLevel(m.educationLevel) || m.educationLevel
      : undefined;

    if (idx === -1) {
      const roleTitles = [scopeLabel];
      const departments = ['የወንጌል አገልግሎት ዘርፍ'];
      const created: ChurchHRRecord = {
        id: generateUniqueId(),
        category: 'missionary',
        name: m.name.trim(),
        gender: m.gender === 'ሴ' ? 'ሴ' : 'ወ',
        roleTitle: roleTitles.join(' / '),
        roleTitles,
        department: departments.join(' / '),
        departments,
        phone: resolvedPhone,
        hireDate: m.deployedDate || undefined,
        monthlySalary:
          m.monthlySupportAmount !== undefined ? Number(m.monthlySupportAmount) || 0 : undefined,
        pensionExempt: true,
        educationLevel: normEdu,
        status: m.status || 'በአገልግሎት ላይ',
        notes: m.notes || undefined,
        photoDataUrl: m.photoDataUrl || masterMatch?.member?.photoDataUrl,
        photoStorageKey: m.photoStorageKey || masterMatch?.member?.photoStorageKey,
        photoName: m.photoName || masterMatch?.member?.photoName,
        photoUpdatedAt: m.photoUpdatedAt || masterMatch?.member?.photoUpdatedAt,
        linkedMemberId: masterMatch?.member?.id,
        linkedMemberCode: masterMatch?.member?.memberCode,
        linkedFamilyCode: masterMatch?.member?.familyCode,
        linkedMissionaryId: m.id,
        missionScope: m.scope,
        missionField: m.missionField,
        sendingOrganization: m.sendingOrganization
      };
      next.push(created);
      addedCount += 1;
      return;
    }

    // Update linked missionary HR record if any synced Evangelism field changed
    const cur = next[idx];
    let dirty = false;
    const patch: Partial<ChurchHRRecord> = {};

    if (cur.linkedMissionaryId !== m.id) {
      patch.linkedMissionaryId = m.id;
      dirty = true;
    }
    if (cur.missionScope !== m.scope) {
      patch.missionScope = m.scope;
      dirty = true;
    }
    if ((m.missionField || '') !== (cur.missionField || '')) {
      patch.missionField = m.missionField;
      dirty = true;
    }
    if (m.sendingOrganization && m.sendingOrganization !== cur.sendingOrganization) {
      patch.sendingOrganization = m.sendingOrganization;
      dirty = true;
    }
    if (!cur.phone && resolvedPhone) {
      patch.phone = resolvedPhone;
      dirty = true;
    }
    if (!cur.hireDate && m.deployedDate) {
      patch.hireDate = m.deployedDate;
      dirty = true;
    }
    if (
      (cur.monthlySalary === undefined || cur.monthlySalary === null) &&
      m.monthlySupportAmount !== undefined
    ) {
      patch.monthlySalary = Number(m.monthlySupportAmount) || 0;
      dirty = true;
    }
    if (!cur.educationLevel && normEdu) {
      patch.educationLevel = normEdu;
      dirty = true;
    }
    if (!cur.photoDataUrl && (m.photoDataUrl || masterMatch?.member?.photoDataUrl)) {
      patch.photoDataUrl = m.photoDataUrl || masterMatch?.member?.photoDataUrl;
      patch.photoStorageKey = m.photoStorageKey || masterMatch?.member?.photoStorageKey;
      patch.photoName = m.photoName || masterMatch?.member?.photoName;
      patch.photoUpdatedAt = m.photoUpdatedAt || masterMatch?.member?.photoUpdatedAt;
      dirty = true;
    }
    if (!cur.departments || cur.departments.length === 0) {
      patch.departments = ['የወንጌል አገልግሎት ዘርፍ'];
      patch.department = 'የወንጌል አገልግሎት ዘርፍ';
      dirty = true;
    }
    if (!cur.roleTitles || cur.roleTitles.length === 0) {
      patch.roleTitles = [scopeLabel];
      patch.roleTitle = scopeLabel;
      dirty = true;
    }

    if (dirty) {
      next[idx] = { ...cur, ...patch };
      updatedCount += 1;
    }
  });

  return {
    updated: next,
    addedCount,
    updatedCount,
    changed: addedCount > 0 || updatedCount > 0
  };
}
