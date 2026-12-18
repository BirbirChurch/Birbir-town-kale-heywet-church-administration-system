import {
  LetterPreparedSignatoryOption,
  OfficialSignatureRoleKey,
  OrgUnitId,
  PageLetterSignatureRecord,
  PageOfficialSignatureRecord,
  Role,
  SignatureActorControl
} from '../types';
import { getTodayIsoDate } from './ethiopianDate';

export interface SignatureActorIdentity {
  isAdmin: boolean;
  unitId?: OrgUnitId | null;
  canFreelySelectLetterSignatory: boolean;
  scopeKey: string;
  labelAm: string;
  labelEn: string;
  roleKey?: OfficialSignatureRoleKey;
  defaultSignerName?: string;
}

export const PREPARED_LETTER_SIGNATORY_OPTIONS: Array<{
  key: LetterPreparedSignatoryOption;
  labelAm: string;
  labelEn: string;
  isLocalSituational: boolean;
}> = [
  {
    key: 'sector_chairperson',
    labelAm: 'የዘርፉ ሰብሳቢ',
    labelEn: 'Sector Chairperson',
    isLocalSituational: true
  },
  {
    key: 'deputy_chairperson',
    labelAm: 'ም/ሰብሳቢ',
    labelEn: 'Deputy Chairperson',
    isLocalSituational: true
  },
  {
    key: 'sector_coordinator',
    labelAm: 'የዘርፉ አስተባባሪ',
    labelEn: 'Sector Coordinator',
    isLocalSituational: true
  },
  {
    key: 'church_chairperson',
    labelAm: 'የቤተ ክርስቲያኒቱ ሰብሳቢ',
    labelEn: 'Church Chairperson',
    isLocalSituational: false
  },
  {
    key: 'hr_officer',
    labelAm: 'የሰው ኃብት',
    labelEn: 'Human Resources',
    isLocalSituational: false
  },
  {
    key: 'spiritual_council',
    labelAm: 'መንፈሳዊ ዘርፍ',
    labelEn: 'Spiritual Council',
    isLocalSituational: false
  }
];

export const isUnrestrictedLetterSignatoryAuthority = (
  currentUserRole: Role | null,
  loggedInUnit: OrgUnitId | null
): boolean => {
  return (
    currentUserRole === 'admin' ||
    loggedInUnit === 'elders_council' ||
    loggedInUnit === 'admin_finance' ||
    loggedInUnit === 'spiritual_council'
  );
};

export const OFFICIAL_SIGNATURE_ROLE_META: Array<{
  key: OfficialSignatureRoleKey;
  order: number;
  labelAm: string;
  labelEn: string;
  subtitleAm: string;
}> = [
  {
    key: 'chairperson',
    order: 1,
    labelAm: 'ሰብሳቢ',
    labelEn: 'Chairperson',
    subtitleAm: 'የቤተክርስቲያን / የጉባኤ ሰብሳቢ'
  },
  {
    key: 'deputy_chairperson',
    order: 2,
    labelAm: 'ም/ሰብሳቢ',
    labelEn: 'Deputy Chairperson',
    subtitleAm: 'ምክትል ሰብሳቢ'
  },
  {
    key: 'spiritual_coordinator',
    order: 3,
    labelAm: 'የመንፈሳዊ ዘርፍ አስተባባሪ',
    labelEn: 'Spiritual Sector Coordinator',
    subtitleAm: 'መንፈሳዊ ዘርፍ አስተባባሪ'
  },
  {
    key: 'evangelism_coordinator',
    order: 4,
    labelAm: 'የወንጌል አገልግሎት አስተባባሪ',
    labelEn: 'Evangelism Coordinator',
    subtitleAm: 'የወንጌል አገልግሎት ዘርፍ አስተባባሪ'
  },
  {
    key: 'women_coordinator',
    order: 5,
    labelAm: 'የሴቶች ዘርፍ አስተባባሪ',
    labelEn: "Women's Sector Coordinator",
    subtitleAm: 'የሴቶች አገልግሎት ዘርፍ አስተባባሪ'
  },
  {
    key: 'youth_coordinator',
    order: 6,
    labelAm: 'የወጣቶች ዘርፍ አስተባባሪ',
    labelEn: 'Youth Sector Coordinator',
    subtitleAm: 'የወጣቶች አገልግሎት ዘርፍ አስተባባሪ'
  },
  {
    key: 'children_coordinator',
    order: 7,
    labelAm: 'የልጆች ዘርፍ አስተባባሪ',
    labelEn: "Children's Sector Coordinator",
    subtitleAm: 'የልጆች አገልግሎት ዘርፍ አስተባባሪ'
  }
];

export const resolveCurrentSignatureActor = (params: {
  currentUserRole: Role | null;
  loggedInUnit: OrgUnitId | null;
  loggedInChapel: string | null;
  loggedInTeacherId?: number | null;
  loggedInTeacherName?: string | null;
  unitLabelAm?: string;
}): SignatureActorIdentity => {
  const {
    currentUserRole,
    loggedInUnit,
    loggedInChapel,
    loggedInTeacherId,
    loggedInTeacherName,
    unitLabelAm
  } = params;

  const unrestrictedLetterSignatory = isUnrestrictedLetterSignatoryAuthority(
    currentUserRole,
    loggedInUnit
  );

  if (currentUserRole === 'admin') {
    return {
      isAdmin: true,
      unitId: loggedInUnit,
      canFreelySelectLetterSignatory: true,
      scopeKey: 'admin',
      labelAm: 'ዋና አዲሚን (Super Admin)',
      labelEn: 'Super Admin',
      roleKey: 'chairperson'
    };
  }

  if (currentUserRole === 'children_coordinator') {
    return {
      isAdmin: false,
      unitId: 'children_ministry',
      canFreelySelectLetterSignatory: false,
      scopeKey: 'role:children_coordinator',
      labelAm: 'የልጆች ዘርፍ አስተባባሪ',
      labelEn: "Children's Sector Coordinator",
      roleKey: 'children_coordinator'
    };
  }

  if (currentUserRole === 'youth_coordinator') {
    return {
      isAdmin: false,
      unitId: 'youth_ministry',
      canFreelySelectLetterSignatory: false,
      scopeKey: 'role:youth_coordinator',
      labelAm: 'የወጣቶች ዘርፍ አስተባባሪ',
      labelEn: 'Youth Sector Coordinator',
      roleKey: 'youth_coordinator'
    };
  }

  if (currentUserRole === 'teacher') {
    return {
      isAdmin: false,
      unitId: 'children_ministry',
      canFreelySelectLetterSignatory: false,
      scopeKey: `teacher:${loggedInTeacherId || 'unknown'}`,
      labelAm: loggedInTeacherName ? `መምህር (${loggedInTeacherName})` : 'የሰንበት ት/ቤት መምህር',
      labelEn: loggedInTeacherName ? `Teacher (${loggedInTeacherName})` : 'Sunday School Teacher',
      defaultSignerName: loggedInTeacherName || ''
    };
  }

  if (loggedInChapel) {
    return {
      isAdmin: false,
      unitId: loggedInUnit,
      canFreelySelectLetterSignatory: false,
      scopeKey: `chapel:${loggedInChapel}`,
      labelAm: `${loggedInChapel} መሪ`,
      labelEn: `${loggedInChapel} Leader`
    };
  }

  const unitToRoleMap: Partial<Record<OrgUnitId, OfficialSignatureRoleKey>> = {
    elders_council: 'chairperson',
    spiritual_council: 'spiritual_coordinator',
    evangelism: 'evangelism_coordinator',
    women_ministry: 'women_coordinator',
    youth_ministry: 'youth_coordinator',
    children_ministry: 'children_coordinator'
  };

  const mappedRole = loggedInUnit ? unitToRoleMap[loggedInUnit] : undefined;
  const roleMeta = mappedRole
    ? OFFICIAL_SIGNATURE_ROLE_META.find((r) => r.key === mappedRole)
    : undefined;

  return {
    isAdmin: false,
    unitId: loggedInUnit,
    canFreelySelectLetterSignatory: unrestrictedLetterSignatory,
    scopeKey: loggedInUnit ? `unit:${loggedInUnit}` : 'leader:unknown',
    labelAm:
      loggedInUnit === 'admin_finance'
        ? 'የሰው ኃብት / አስተዳደርና ፋይናንስ'
        : roleMeta?.labelAm || unitLabelAm || 'የዘርፍ / ክፍል መሪ',
    labelEn:
      loggedInUnit === 'admin_finance'
        ? 'HR / Admin & Finance'
        : roleMeta?.labelEn || 'Unit Leader',
    roleKey: mappedRole
  };
};

export const isIsoDateOrTimestampExpired = (
  expiryStr?: string,
  nowDate: Date = new Date()
): boolean => {
  if (!expiryStr || !expiryStr.trim()) return false;
  const trimmed = expiryStr.trim();
  // Pure YYYY-MM-DD expires at end of that day (23:59:59 local)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const todayIso = getTodayIsoDate();
    return todayIso > trimmed;
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return false;
  return nowDate.getTime() > parsed;
};

export const addHoursIsoTimestamp = (hours: number): string => {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
};

export const addDaysIsoDate = (days: number, fromIsoDate?: string): string => {
  const base =
    fromIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(fromIsoDate)
      ? new Date(`${fromIsoDate}T12:00:00`)
      : new Date();
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export interface EvaluatedActorAuthority {
  termExpired: boolean;
  canInsertNewSignature: boolean;
  canEditExistingSignature: boolean;
  editPermissionExpired: boolean;
  control?: SignatureActorControl;
}

export const evaluateSignatureActorAuthority = (
  actor: SignatureActorIdentity,
  actorControls?: { [scopeKey: string]: SignatureActorControl },
  letterSig?: PageLetterSignatureRecord | null,
  officialSig?: PageOfficialSignatureRecord | null
): EvaluatedActorAuthority => {
  if (actor.isAdmin) {
    return {
      termExpired: false,
      canInsertNewSignature: true,
      canEditExistingSignature: true,
      editPermissionExpired: false
    };
  }

  const control =
    actorControls?.[actor.scopeKey] ||
    (actor.roleKey ? actorControls?.[`role:${actor.roleKey}`] : undefined);

  const termExpiredByControl = Boolean(
    control &&
      (control.termStatus === 'expired' ||
        (control.termEndDate && isIsoDateOrTimestampExpired(control.termEndDate)))
  );

  const termExpiredBySig = Boolean(
    (letterSig?.termEndDate && isIsoDateOrTimestampExpired(letterSig.termEndDate)) ||
      (officialSig?.termEndDate && isIsoDateOrTimestampExpired(officialSig.termEndDate))
  );

  const termExpired = termExpiredByControl || termExpiredBySig;

  if (termExpired) {
    return {
      termExpired: true,
      canInsertNewSignature: false,
      canEditExistingSignature: false,
      editPermissionExpired: true,
      control
    };
  }

  // Check explicit edit permission either on the specific signature or on the actor control
  const sigEditPermitted = Boolean(
    letterSig?.editAllowedByAdmin &&
      !isIsoDateOrTimestampExpired(letterSig.permissionExpiresAt)
  );
  const officialSigEditPermitted = Boolean(
    officialSig?.editAllowedByAdmin &&
      !isIsoDateOrTimestampExpired(officialSig.permissionExpiresAt)
  );
  const actorEditPermitted = Boolean(
    control?.canEditExistingSignature &&
      !isIsoDateOrTimestampExpired(control.editPermissionExpiresAt)
  );

  const editPermissionExpired = Boolean(
    (letterSig?.editAllowedByAdmin && isIsoDateOrTimestampExpired(letterSig.permissionExpiresAt)) ||
      (control?.canEditExistingSignature && isIsoDateOrTimestampExpired(control.editPermissionExpiresAt))
  );

  const hasExisting = Boolean(letterSig?.signatureDataUrl || officialSig?.signatureDataUrl);

  return {
    termExpired: false,
    canInsertNewSignature: true,
    canEditExistingSignature: hasExisting
      ? sigEditPermitted || officialSigEditPermitted || actorEditPermitted
      : true,
    editPermissionExpired,
    control
  };
};
