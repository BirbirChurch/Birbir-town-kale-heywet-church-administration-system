import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Clock,
  Lock,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  X
} from 'lucide-react';
import {
  DepartmentWorkspaceData,
  OfficialSignatureRoleKey,
  PageCorrespondenceLetterRecord,
  PageLetterSignatureRecord,
  PageOfficialSignatureRecord,
  SignatureActorControl
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { DualDateBadge, DualDateInput } from './DualDate';
import { getTodayIsoDate } from '../utils/ethiopianDate';
import {
  addDaysIsoDate,
  addHoursIsoTimestamp,
  evaluateSignatureActorAuthority,
  isIsoDateOrTimestampExpired,
  OFFICIAL_SIGNATURE_ROLE_META,
  SignatureActorIdentity
} from '../utils/signaturePermissions';
import { SignaturePadModal } from './SignaturePadModal';

export interface OfficialSignatureRoleDef {
  key: OfficialSignatureRoleKey;
  order: number;
  labelAm: string;
  labelEn: string;
  subtitleAm: string;
}

export const OFFICIAL_SIGNATURE_ROLES: OfficialSignatureRoleDef[] = OFFICIAL_SIGNATURE_ROLE_META;

interface PageSignaturesPanelProps {
  pageScopeKey: string;
  pageLabelAm: string;
  pageLabelEn: string;
  pageLabelsMap?: Record<string, string>;
  signaturesMap: Partial<Record<OfficialSignatureRoleKey, PageOfficialSignatureRecord>>;
  allPageSignatures?: {
    [pageKey: string]: Partial<Record<OfficialSignatureRoleKey, PageOfficialSignatureRecord>>;
  };
  allPageLogs?: { [pageKey: string]: PageCorrespondenceLetterRecord[] };
  departmentDataMap?: { [unitId: string]: DepartmentWorkspaceData };
  chapelsList?: string[];
  currentActor: SignatureActorIdentity;
  actorControls: { [scopeKey: string]: SignatureActorControl };
  onSaveSignature: (roleKey: OfficialSignatureRoleKey, record: PageOfficialSignatureRecord) => void;
  onClearSignature: (roleKey: OfficialSignatureRoleKey) => void;
  onSaveActorControl: (scopeKey: string, next: SignatureActorControl) => void;
  onUpdateLetterSignatureByAdmin?: (
    pageKey: string,
    letterId: number,
    signatureId: number,
    updater: (sig: PageLetterSignatureRecord) => PageLetterSignatureRecord
  ) => void;
}

function deriveRoleLeaderCandidates(
  departmentDataMap: { [unitId: string]: DepartmentWorkspaceData } | undefined
): Record<OfficialSignatureRoleKey, string[]> {
  const result: Record<OfficialSignatureRoleKey, string[]> = {
    chairperson: [],
    deputy_chairperson: [],
    spiritual_coordinator: [],
    evangelism_coordinator: [],
    women_coordinator: [],
    youth_coordinator: [],
    children_coordinator: []
  };

  if (!departmentDataMap) return result;

  const pushUnique = (role: OfficialSignatureRoleKey, rawName?: string) => {
    const cleaned = String(rawName || '').trim();
    if (!cleaned) return;
    if (!result[role].includes(cleaned)) {
      result[role].push(cleaned);
    }
  };

  (departmentDataMap.elders_council?.leaders || []).forEach((ldr) => {
    const title = String(ldr.roleTitle || '');
    if (title.includes('ምክትል') || title.includes('ም/')) {
      pushUnique('deputy_chairperson', ldr.name);
    } else if (title.includes('ሰብሳቢ') || title.toLowerCase().includes('chair')) {
      pushUnique('chairperson', ldr.name);
    }
  });

  (departmentDataMap.spiritual_council?.leaders || []).forEach((ldr) => {
    pushUnique('spiritual_coordinator', ldr.name);
  });
  (departmentDataMap.evangelism?.leaders || []).forEach((ldr) => {
    pushUnique('evangelism_coordinator', ldr.name);
  });
  (departmentDataMap.women_ministry?.leaders || []).forEach((ldr) => {
    pushUnique('women_coordinator', ldr.name);
  });
  (departmentDataMap.youth_ministry?.leaders || []).forEach((ldr) => {
    pushUnique('youth_coordinator', ldr.name);
  });
  (departmentDataMap.children_ministry?.leaders || []).forEach((ldr) => {
    pushUnique('children_coordinator', ldr.name);
  });

  (departmentDataMap.admin_finance?.hrRecords || []).forEach((hr) => {
    const combined = `${hr.roleTitle || ''} ${(hr.roleTitles || []).join(' ')} ${hr.department || ''} ${(hr.departments || []).join(' ')}`;
    if (combined.includes('ምክትል ሰብሳቢ') || combined.includes('ም/ሰብሳቢ')) {
      pushUnique('deputy_chairperson', hr.name);
    } else if (combined.includes('ዋና ሰብሳቢ') || combined.includes('ሰብሳቢ')) {
      pushUnique('chairperson', hr.name);
    }
    if (combined.includes('መንፈሳዊ ዘርፍ')) pushUnique('spiritual_coordinator', hr.name);
    if (combined.includes('ወንጌል')) pushUnique('evangelism_coordinator', hr.name);
    if (combined.includes('ሴቶች')) pushUnique('women_coordinator', hr.name);
    if (combined.includes('ወጣቶች')) pushUnique('youth_coordinator', hr.name);
    if (combined.includes('ልጆች')) pushUnique('children_coordinator', hr.name);
  });

  return result;
}

const KNOWN_UNIT_ACTORS: Array<{ scopeKey: string; labelAm: string }> = [
  { scopeKey: 'unit:general_assembly', labelAm: 'ጠቅላላ ጉባኤ' },
  { scopeKey: 'unit:office', labelAm: 'ጽ/ቤት እና ሴክሬታሪያት' },
  { scopeKey: 'unit:auditor', labelAm: 'ኦዲት እና ቁጥጥር' },
  { scopeKey: 'unit:holistic_community', labelAm: 'ሁለንተናዊ አገልግሎት' },
  { scopeKey: 'unit:prayer_ministry', labelAm: 'የጸሎት አገልግሎት' },
  { scopeKey: 'unit:choir_worship', labelAm: 'መዘምራን እና አምልኮ' },
  { scopeKey: 'unit:bible_school', labelAm: 'የመጽሐፍ ቅዱስ ትምህርት ቤት' },
  { scopeKey: 'unit:sunday_school', labelAm: 'ሰንበት ትምህርት ቤት' },
  { scopeKey: 'unit:admin_finance', labelAm: 'አስተዳደር እና ፋይናንስ' },
  { scopeKey: 'unit:development', labelAm: 'ልማት እና ንብረት' },
  { scopeKey: 'unit:chapels_dept', labelAm: 'ቻፕሎች ማስተባበሪያ' }
];

export const PageSignaturesPanel: React.FC<PageSignaturesPanelProps> = ({
  pageScopeKey,
  pageLabelAm,
  pageLabelEn,
  pageLabelsMap,
  signaturesMap,
  allPageSignatures,
  allPageLogs,
  departmentDataMap,
  chapelsList = [],
  currentActor,
  actorControls,
  onSaveSignature,
  onClearSignature,
  onSaveActorControl,
  onUpdateLetterSignatureByAdmin
}) => {
  const { t } = useLanguage();

  // Admin signature pad modal state
  const [activeRoleKey, setActiveRoleKey] = useState<OfficialSignatureRoleKey | null>(null);
  const [confirmClearRole, setConfirmClearRole] = useState<OfficialSignatureRoleKey | null>(null);

  // Full Term Renewal Modal state (works for both 7-role card AND actorControl entry)
  const [renewTarget, setRenewTarget] = useState<{
    scopeKey: string;
    roleKey?: OfficialSignatureRoleKey;
    actorLabel: string;
    currentHolderName?: string;
    currentTermEndDate?: string;
    renewalCount: number;
  } | null>(null);
  const [renewHolderName, setRenewHolderName] = useState('');
  const [renewStartDate, setRenewStartDate] = useState(() => getTodayIsoDate());
  const [renewEndDate, setRenewEndDate] = useState(() => addDaysIsoDate(365));
  const [renewNote, setRenewNote] = useState('');
  const [renewClearOldSig, setRenewClearOldSig] = useState(true);
  const [renewAllowEditOnNewTerm, setRenewAllowEditOnNewTerm] = useState(false);

  // Add custom actor control selector (admin only)
  const [customActorChoice, setCustomActorChoice] = useState('');
  const [adminNotice, setAdminNotice] = useState('');

  // Non-admin request edit state
  const [requestNote, setRequestNote] = useState('');
  const [showRequestBox, setShowRequestBox] = useState(false);
  const [nonAdminNotice, setNonAdminNotice] = useState('');

  const leaderCandidates = useMemo(
    () => deriveRoleLeaderCandidates(departmentDataMap),
    [departmentDataMap]
  );

  const nonAdminAuthority = useMemo(
    () => evaluateSignatureActorAuthority(currentActor, actorControls),
    [currentActor, actorControls]
  );

  const reusableSignatureElsewhere = useMemo(() => {
    if (!activeRoleKey || !allPageSignatures) return null;
    for (const [k, map] of Object.entries(allPageSignatures)) {
      if (k === pageScopeKey || !map) continue;
      const rec = map[activeRoleKey];
      if (rec && rec.signatureDataUrl) return rec;
    }
    return null;
  }, [activeRoleKey, allPageSignatures, pageScopeKey]);

  const signedCount = useMemo(
    () =>
      OFFICIAL_SIGNATURE_ROLES.filter((role) => {
        const rec = signaturesMap?.[role.key];
        return Boolean(rec && (rec.signatureDataUrl || rec.signerName?.trim()));
      }).length,
    [signaturesMap]
  );

  // Collect all pending edit requests across actorControls & letters for Super Admin
  const pendingActorRequests = useMemo(() => {
    return Object.values(actorControls || {}).filter((ctrl) => Boolean(ctrl?.editRequestedAt));
  }, [actorControls]);

  const pendingLetterRequests = useMemo(() => {
    const items: Array<{
      pageKey: string;
      pageLabel: string;
      letter: PageCorrespondenceLetterRecord;
      sig: PageLetterSignatureRecord;
    }> = [];
    if (!allPageLogs) return items;
    Object.entries(allPageLogs).forEach(([pk, list]) => {
      if (!Array.isArray(list)) return;
      list.forEach((letter) => {
        (letter.letterSignatures || []).forEach((sig) => {
          if (sig.editRequestedAt) {
            items.push({
              pageKey: pk,
              pageLabel: pageLabelsMap?.[pk] || pk,
              letter,
              sig
            });
          }
        });
      });
    });
    return items;
  }, [allPageLogs, pageLabelsMap]);

  // Unified directory of actors for Admin Term & Permission Management
  const directoryActors = useMemo(() => {
    const map = new Map<string, SignatureActorControl>();

    OFFICIAL_SIGNATURE_ROLES.forEach((role) => {
      const scopeKey = `role:${role.key}`;
      const existing = actorControls[scopeKey];
      const pageSig = signaturesMap?.[role.key];
      map.set(scopeKey, {
        scopeKey,
        actorLabel: role.labelAm,
        roleKey: role.key,
        holderName: existing?.holderName || pageSig?.signerName || leaderCandidates[role.key]?.[0] || '',
        termStartDate: existing?.termStartDate || pageSig?.termStartDate,
        termEndDate: existing?.termEndDate || pageSig?.termEndDate,
        termStatus: existing?.termStatus || 'active',
        canEditExistingSignature: existing?.canEditExistingSignature ?? false,
        editPermissionExpiresAt: existing?.editPermissionExpiresAt,
        editRequestedAt: existing?.editRequestedAt,
        editRequestNote: existing?.editRequestNote,
        lastRenewedAt: existing?.lastRenewedAt || pageSig?.lastRenewedAt,
        renewalCount: existing?.renewalCount ?? pageSig?.renewalCount ?? 0,
        renewalHistory: existing?.renewalHistory || pageSig?.renewalHistory || [],
        updatedAt: existing?.updatedAt
      });
    });

    Object.entries(actorControls || {}).forEach(([sk, ctrl]) => {
      if (!ctrl) return;
      if (!map.has(sk)) {
        map.set(sk, ctrl);
      }
    });

    return Array.from(map.values());
  }, [actorControls, leaderCandidates, signaturesMap]);

  const unconfiguredAddOptions = useMemo(() => {
    const existingKeys = new Set(directoryActors.map((a) => a.scopeKey));
    const opts: Array<{ scopeKey: string; labelAm: string }> = [];
    KNOWN_UNIT_ACTORS.forEach((u) => {
      if (!existingKeys.has(u.scopeKey)) opts.push(u);
    });
    chapelsList.forEach((ch) => {
      const sk = `chapel:${ch}`;
      if (!existingKeys.has(sk)) opts.push({ scopeKey: sk, labelAm: `${ch} መሪ` });
    });
    return opts;
  }, [chapelsList, directoryActors]);

  const flashAdminNotice = (msg: string) => {
    setAdminNotice(msg);
    window.setTimeout(() => setAdminNotice(''), 4500);
  };

  // =========================================================
  // NON-ADMIN VIEW: CANNOT see 7 leaders' or others' signatures
  // =========================================================
  if (!currentActor.isAdmin) {
    const myCtrl = nonAdminAuthority.control;
    const myEditAllowed = Boolean(
      myCtrl?.canEditExistingSignature && !isIsoDateOrTimestampExpired(myCtrl.editPermissionExpiresAt)
    );

    const handleSendNonAdminEditRequest = (e: React.FormEvent) => {
      e.preventDefault();
      const nowIso = new Date().toISOString();
      const nextCtrl: SignatureActorControl = {
        scopeKey: currentActor.scopeKey,
        actorLabel: currentActor.labelAm,
        roleKey: currentActor.roleKey,
        holderName: myCtrl?.holderName || currentActor.defaultSignerName || '',
        termStartDate: myCtrl?.termStartDate,
        termEndDate: myCtrl?.termEndDate,
        termStatus: myCtrl?.termStatus || 'active',
        canEditExistingSignature: myCtrl?.canEditExistingSignature ?? false,
        editPermissionExpiresAt: myCtrl?.editPermissionExpiresAt,
        editRequestedAt: nowIso,
        editRequestNote: requestNote.trim() || undefined,
        lastRenewedAt: myCtrl?.lastRenewedAt,
        renewalCount: myCtrl?.renewalCount ?? 0,
        renewalHistory: myCtrl?.renewalHistory || [],
        updatedAt: nowIso
      };
      onSaveActorControl(currentActor.scopeKey, nextCtrl);
      setShowRequestBox(false);
      setRequestNote('');
      setNonAdminNotice(
        t(
          'የፊርማ ማስተካከያ ፈቃድ ጥያቄዎ ለዋና አዲሚን ተልኳል። አዲሚኑ ሲፈቅድልዎ ማስተካከል ይችላሉ።',
          'Your signature edit request has been sent to Super Admin.'
        )
      );
      window.setTimeout(() => setNonAdminNotice(''), 5000);
    };

    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                {t(
                  'የ7ቱ አመራሮች ፊርማ — ለዋና አዲሚን ብቻ የተወሰነ',
                  'Leadership Signatures Panel — Super Admin Only'
                )}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                'የሁሉንም ሰዎች ፊርማ ማየትና ማስተዳደር የሚችለው ዋና አዲሚን (Super Admin) ብቻ ነው።',
                'Only Super Admin can view and manage everyone’s signatures.'
              )}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 shrink-0">
            <UserCheck className="w-3.5 h-3.5 text-blue-900" />
            <span>{currentActor.labelAm}</span>
          </span>
        </div>

        <div
          className={`rounded-xl border p-4 space-y-3 ${
            nonAdminAuthority.termExpired
              ? 'border-rose-200 bg-rose-50/70'
              : myEditAllowed
              ? 'border-emerald-200 bg-emerald-50/60'
              : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-slate-900">
                {t('የራስዎ የፊርማ ስልጣን ሁኔታ', 'Your Personal Signing Authority')}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {nonAdminAuthority.termExpired
                  ? t(
                      'የተፈቀደልዎ የፊርማ/የአገልግሎት ጊዜ አብቅቷል። ዋና አዲሚን ሙሉ በሙሉ እስኪያድስልዎ ድረስ አዲስ ፊርማ ማስገባትም ሆነ ማስተካከል አይችሉም።',
                      'Your authorized signing period has expired. Wait for Super Admin to renew your term.'
                    )
                  : myEditAllowed
                  ? t(
                      'ከላይ ባለው የደብዳቤ መዝገብ ውስጥ የራስዎን ፊርማ በደብዳቤ ላይ ማስገባትና ማስተካከል በአዲሚን ተፈቅዶልዎታል።',
                      'Super Admin has granted permission to edit your signature on letters.'
                    )
                  : t(
                      'የራስዎን ፊርማ ከላይ ባለው የደብዳቤ ወጪ እና ገቢ መዝገብ ውስጥ በደብዳቤ ላይ ብቻ ማስገባት ይችላሉ። አንዴ የፈረሙትን ፊርማ ለማስተካከል የዋና አዲሚን ፈቃድ ያስፈልጋል።',
                      'You can insert only your own signature on letters above. Editing a signed signature requires Super Admin approval.'
                    )}
              </p>
            </div>

            {!nonAdminAuthority.termExpired && !myEditAllowed && (
              <button
                type="button"
                onClick={() => setShowRequestBox((v) => !v)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-extrabold shrink-0 cursor-pointer"
              >
                {myCtrl?.editRequestedAt
                  ? t('የተላከ ጥያቄ አለ (ዳግም ላክ)', 'Request Pending (Update)')
                  : t('የማስተካከያ ፈቃድ ጠይቅ', 'Request Edit Permission')}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-600 pt-1 border-t border-slate-200/70">
            <span>
              {t('ሁኔታ፦', 'Term Status:')}{' '}
              <span
                className={
                  nonAdminAuthority.termExpired ? 'text-rose-700' : 'text-emerald-700'
                }
              >
                {nonAdminAuthority.termExpired
                  ? t('ጊዜው አልቋል (Expired)', 'Expired')
                  : t('ንቁ (Active)', 'Active')}
              </span>
            </span>
            {myCtrl?.termEndDate && (
              <span className="inline-flex items-center gap-1">
                <span>{t('የጊዜ ገደብ፦', 'Term Ends:')}</span>
                <DualDateBadge value={myCtrl.termEndDate} mode="inline" />
              </span>
            )}
            {myEditAllowed && myCtrl?.editPermissionExpiresAt && (
              <span className="text-emerald-800">
                {t('የማስተካከያ ፈቃድ የሚያበቃበት፦', 'Edit expires:')}{' '}
                {new Date(myCtrl.editPermissionExpiresAt).toLocaleString()}
              </span>
            )}
            {(myCtrl?.renewalCount || 0) > 0 && (
              <span className="text-blue-900 tabular-nums">
                · {t(`የታደሰበት ብዛት: ${myCtrl?.renewalCount}`, `Renewals: ${myCtrl?.renewalCount}`)}
              </span>
            )}
          </div>

          {showRequestBox && !nonAdminAuthority.termExpired && (
            <form
              onSubmit={handleSendNonAdminEditRequest}
              className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder={t(
                  'የማስተካከያ ምክንያት ይጻፉ (አማራጭ)...',
                  'Reason for requesting signature edit (optional)...'
                )}
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  {t('ጥያቄ ላክ', 'Send Request')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRequestBox(false)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
              </div>
            </form>
          )}

          {nonAdminNotice && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
              {nonAdminNotice}
            </div>
          )}
        </div>
      </section>
    );
  }

  // =========================================================
  // SUPER ADMIN ACTIONS
  // =========================================================
  const handleAutoFillLeaderNames = () => {
    OFFICIAL_SIGNATURE_ROLES.forEach((role) => {
      const existing = signaturesMap?.[role.key];
      if (existing?.signerName?.trim()) return;
      const candidate = leaderCandidates[role.key]?.[0];
      if (!candidate) return;
      onSaveSignature(role.key, {
        ...existing,
        roleKey: role.key,
        signerName: candidate,
        signatureDataUrl: existing?.signatureDataUrl,
        signedAt: existing?.signedAt || getTodayIsoDate(),
        note: existing?.note,
        updatedAt: new Date().toISOString()
      });
    });
    flashAdminNotice(t('የአመራሮች ስም ከመዝገብ ተሞልቷል።', 'Leader names auto-filled from directory.'));
  };

  const openRenewModal = (params: {
    scopeKey: string;
    roleKey?: OfficialSignatureRoleKey;
    actorLabel: string;
    currentHolderName?: string;
    currentTermEndDate?: string;
    renewalCount?: number;
  }) => {
    setRenewTarget({
      scopeKey: params.scopeKey,
      roleKey: params.roleKey,
      actorLabel: params.actorLabel,
      currentHolderName: params.currentHolderName,
      currentTermEndDate: params.currentTermEndDate,
      renewalCount: params.renewalCount || 0
    });
    setRenewHolderName(params.currentHolderName || '');
    setRenewStartDate(getTodayIsoDate());
    setRenewEndDate(addDaysIsoDate(365));
    setRenewNote('');
    setRenewClearOldSig(Boolean(params.roleKey));
    setRenewAllowEditOnNewTerm(false);
  };

  const handleConfirmFullRenewal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    const nowIso = new Date().toISOString();
    const cleanHolder = renewHolderName.trim();
    const existingCtrl = actorControls[renewTarget.scopeKey];
    const nextRenewalCount = Math.max(
      existingCtrl?.renewalCount || 0,
      renewTarget.renewalCount
    ) + 1;

    const historyEntry = {
      previousSignerName: existingCtrl?.holderName || renewTarget.currentHolderName || undefined,
      previousTermEndDate: existingCtrl?.termEndDate || renewTarget.currentTermEndDate || undefined,
      renewedAt: nowIso,
      renewedBy: 'ዋና አዲሚን (Super Admin)',
      note: renewNote.trim() || t('የተፈቀደበት ጊዜ በአዲሚን ሙሉ በሙሉ ታድሷል', 'Term fully renewed by Super Admin')
    };

    const nextCtrl: SignatureActorControl = {
      scopeKey: renewTarget.scopeKey,
      actorLabel: renewTarget.actorLabel,
      roleKey: renewTarget.roleKey,
      holderName: cleanHolder || existingCtrl?.holderName,
      termStartDate: renewStartDate || getTodayIsoDate(),
      termEndDate: renewEndDate || undefined,
      termStatus: 'renewed',
      canEditExistingSignature: renewAllowEditOnNewTerm,
      editPermissionExpiresAt: undefined,
      editRequestedAt: undefined,
      editRequestNote: undefined,
      lastRenewedAt: nowIso,
      renewalCount: nextRenewalCount,
      renewalHistory: [historyEntry, ...(existingCtrl?.renewalHistory || [])].slice(0, 15),
      updatedAt: nowIso
    };
    onSaveActorControl(renewTarget.scopeKey, nextCtrl);

    if (renewTarget.roleKey) {
      const existingSig = signaturesMap?.[renewTarget.roleKey];
      const nextSig: PageOfficialSignatureRecord = {
        roleKey: renewTarget.roleKey,
        signerName: cleanHolder || existingSig?.signerName || '',
        signatureDataUrl: renewClearOldSig ? undefined : existingSig?.signatureDataUrl,
        signedAt: renewClearOldSig ? undefined : existingSig?.signedAt,
        note: renewNote.trim() || undefined,
        isLocked: false,
        editAllowedByAdmin: renewAllowEditOnNewTerm,
        permissionExpiresAt: undefined,
        termStartDate: renewStartDate || getTodayIsoDate(),
        termEndDate: renewEndDate || undefined,
        renewalCount: nextRenewalCount,
        lastRenewedAt: nowIso,
        renewalHistory: [
          {
            previousSignerName: existingSig?.signerName,
            previousSignedAt: existingSig?.signedAt,
            previousTermEndDate: existingSig?.termEndDate,
            renewedAt: nowIso,
            renewedBy: 'ዋና አዲሚን',
            note: renewNote.trim() || undefined
          },
          ...(existingSig?.renewalHistory || [])
        ].slice(0, 15),
        updatedAt: nowIso
      };
      onSaveSignature(renewTarget.roleKey, nextSig);
    }

    flashAdminNotice(
      t(
        `"${renewTarget.actorLabel}" ሙሉ በሙሉ በአዲሚን ታድሷል (ዙር #${nextRenewalCount})።`,
        `"${renewTarget.actorLabel}" fully renewed (Cycle #${nextRenewalCount}).`
      )
    );
    setRenewTarget(null);
  };

  const handleGrantOrRevokeActorEdit = (
    ctrl: SignatureActorControl,
    mode: '24h' | '7d' | 'unlimited' | 'lock' | 'expire_term'
  ) => {
    const nowIso = new Date().toISOString();
    let next: SignatureActorControl = { ...ctrl, updatedAt: nowIso };
    if (mode === 'lock') {
      next = {
        ...next,
        canEditExistingSignature: false,
        editPermissionExpiresAt: undefined,
        editRequestedAt: undefined,
        editRequestNote: undefined
      };
    } else if (mode === 'expire_term') {
      next = {
        ...next,
        termStatus: 'expired',
        canEditExistingSignature: false,
        editPermissionExpiresAt: undefined
      };
    } else {
      next = {
        ...next,
        termStatus: next.termStatus === 'expired' ? 'active' : next.termStatus,
        canEditExistingSignature: true,
        editPermissionExpiresAt:
          mode === '24h'
            ? addHoursIsoTimestamp(24)
            : mode === '7d'
            ? addHoursIsoTimestamp(24 * 7)
            : undefined,
        editRequestedAt: undefined,
        editRequestNote: undefined
      };
    }
    onSaveActorControl(ctrl.scopeKey, next);
    flashAdminNotice(
      mode === 'lock'
        ? t(`"${ctrl.actorLabel}" ማስተካከያ ተቆልፏል።`, `Locked edit access for ${ctrl.actorLabel}.`)
        : mode === 'expire_term'
        ? t(
            `"${ctrl.actorLabel}" ጊዜው እንዳለቀ ተመዝግቧል። ለመክፈት "ሙሉ በሙሉ አድስ" ይጠቀሙ።`,
            `Marked ${ctrl.actorLabel} term as expired.`
          )
        : t(
            `ለ"${ctrl.actorLabel}" የፊርማ ማስተካከያ ፈቃድ ተሰጥቷል።`,
            `Granted signature edit permission to ${ctrl.actorLabel}.`
          )
    );
  };

  const handleAddCustomActorControl = () => {
    if (!customActorChoice) return;
    const opt = unconfiguredAddOptions.find((o) => o.scopeKey === customActorChoice);
    if (!opt) return;
    const nowIso = new Date().toISOString();
    onSaveActorControl(opt.scopeKey, {
      scopeKey: opt.scopeKey,
      actorLabel: opt.labelAm,
      termStartDate: getTodayIsoDate(),
      termEndDate: addDaysIsoDate(365),
      termStatus: 'active',
      canEditExistingSignature: false,
      renewalCount: 0,
      updatedAt: nowIso
    });
    setCustomActorChoice('');
    flashAdminNotice(t(`"${opt.labelAm}" ወደ ፊርማ ፈቃድ ዝርዝር ተጨምሯል።`, `Added ${opt.labelAm}.`));
  };

  const activeRoleDef = activeRoleKey
    ? OFFICIAL_SIGNATURE_ROLES.find((r) => r.key === activeRoleKey) || null
    : null;
  const activeRoleSig = activeRoleKey ? signaturesMap?.[activeRoleKey] : undefined;

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <PenTool className="w-4 h-4 text-blue-900 shrink-0" />
              <span>
                {t(
                  'የ7ቱ አመራሮች እና የዘርፍ አስተባባሪዎች ፊርማ ቦታ (ዋና አዲሚን)',
                  'Official Leadership Signatures & Renewals (Super Admin)'
                )}
              </span>
            </h3>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              · {t(`${signedCount} / 7 ተፈርሟል`, `${signedCount} / 7 Signed`)}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              `ገጽ፦ ${pageLabelAm} — የሁሉንም ፊርማ ማየት፣ ማስገባት፣ ማስተካከልና ጊዜ ሲያልቅ ሙሉ በሙሉ ማደስ የሚችለው ዋና አዲሚን ብቻ ነው`,
              `Page: ${pageLabelEn} — Super Admin has full access to view, sign, grant edits, and renew expired terms`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleAutoFillLeaderNames}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{t('የአመራሮችን ስም አስገባ', 'Auto-fill Leader Names')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span>{t('ፊርማዎችን አትም', 'Print Signatures')}</span>
          </button>
        </div>
      </div>

      {adminNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2 print:hidden">
          <span>{adminNotice}</span>
          <button type="button" onClick={() => setAdminNotice('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pending Requests Banner for Super Admin */}
      {(pendingActorRequests.length > 0 || pendingLetterRequests.length > 0) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 space-y-2.5 print:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                {t(
                  `የፊርማ ማስተካከያ ፈቃድ የሚጠብቁ ጥያቄዎች (${pendingActorRequests.length + pendingLetterRequests.length})`,
                  `Pending Signature Edit Requests (${pendingActorRequests.length + pendingLetterRequests.length})`
                )}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {pendingLetterRequests.map(({ pageKey, pageLabel, letter, sig }) => (
              <div
                key={`req_letter_${letter.id}_${sig.id}`}
                className="rounded-lg border border-amber-200 bg-white p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900">
                    {sig.signerUnitOrRoleLabel} — {sig.signerName}{' '}
                    <span className="font-mono text-blue-900">({letter.refNo})</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {pageLabel} · {letter.subject}
                    {sig.editRequestNote ? ` · ምክንያት፦ "${sig.editRequestNote}"` : ''}
                  </div>
                </div>
                {onUpdateLetterSignatureByAdmin && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateLetterSignatureByAdmin(pageKey, letter.id, sig.id, (prev) => ({
                          ...prev,
                          editAllowedByAdmin: true,
                          permissionGrantedAt: new Date().toISOString(),
                          permissionExpiresAt: addHoursIsoTimestamp(24),
                          editRequestedAt: undefined,
                          editRequestNote: undefined
                        }));
                        flashAdminNotice(
                          t(`ለ"${sig.signerName}" የ24 ሰዓት የማስተካከያ ፈቃድ ተሰጥቷል።`, 'Granted 24h edit permission.')
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {t('ፈቃድ ስጥ (24ሰ)', 'Allow 24h')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateLetterSignatureByAdmin(pageKey, letter.id, sig.id, (prev) => ({
                          ...prev,
                          editAllowedByAdmin: true,
                          permissionGrantedAt: new Date().toISOString(),
                          permissionExpiresAt: addHoursIsoTimestamp(24 * 7),
                          editRequestedAt: undefined,
                          editRequestNote: undefined
                        }));
                        flashAdminNotice(
                          t(`ለ"${sig.signerName}" የ7 ቀን የማስተካከያ ፈቃድ ተሰጥቷል።`, 'Granted 7d edit permission.')
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {t('ፈቃድ ስጥ (7ቀን)', 'Allow 7d')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateLetterSignatureByAdmin(pageKey, letter.id, sig.id, (prev) => ({
                          ...prev,
                          editAllowedByAdmin: false,
                          editRequestedAt: undefined,
                          editRequestNote: undefined
                        }));
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-[11px] font-bold cursor-pointer"
                    >
                      {t('ውድቅ አድርግ', 'Decline')}
                    </button>
                  </div>
                )}
              </div>
            ))}

            {pendingActorRequests.map((ctrl) => (
              <div
                key={`req_actor_${ctrl.scopeKey}`}
                className="rounded-lg border border-amber-200 bg-white p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900">
                    {ctrl.actorLabel} {ctrl.holderName ? `(${ctrl.holderName})` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {t('የጠቅላላ ፊርማ ማስተካከያ ጥያቄ', 'General signature edit permission request')}
                    {ctrl.editRequestNote ? ` · ምክንያት፦ "${ctrl.editRequestNote}"` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleGrantOrRevokeActorEdit(ctrl, '24h')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                  >
                    {t('ፈቃድ ስጥ (24ሰ)', 'Allow 24h')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrantOrRevokeActorEdit(ctrl, '7d')}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer"
                  >
                    {t('ፈቃድ ስጥ (7ቀን)', 'Allow 7d')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrantOrRevokeActorEdit(ctrl, 'lock')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-[11px] font-bold cursor-pointer"
                  >
                    {t('ውድቅ አድርግ', 'Decline')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7 Signature Cards Grid (Admin Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {OFFICIAL_SIGNATURE_ROLES.map((role) => {
          const rec = signaturesMap?.[role.key];
          const actorCtrl = actorControls[`role:${role.key}`];
          const isSigned = Boolean(rec?.signatureDataUrl);
          const hasName = Boolean(rec?.signerName?.trim());
          const isConfirmingClear = confirmClearRole === role.key;

          const effectiveTermEnd = actorCtrl?.termEndDate || rec?.termEndDate;
          const isTermExpired = Boolean(
            actorCtrl?.termStatus === 'expired' ||
              (effectiveTermEnd && isIsoDateOrTimestampExpired(effectiveTermEnd))
          );
          const effectiveRenewals = Math.max(actorCtrl?.renewalCount || 0, rec?.renewalCount || 0);

          return (
            <div
              key={role.key}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition ${
                isTermExpired
                  ? 'border-rose-300 bg-rose-50/35'
                  : isSigned
                  ? 'border-emerald-300/80 bg-emerald-50/25'
                  : 'border-slate-200 bg-slate-50/40'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                      #{role.order} · {t(role.subtitleAm, role.labelEn)}
                    </div>
                    <h4 className="text-sm font-extrabold text-slate-900 leading-snug mt-0.5">
                      {t(role.labelAm, role.labelEn)}
                    </h4>
                  </div>
                  {isTermExpired ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-700 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{t('ጊዜው አልቋል', 'Expired')}</span>
                    </span>
                  ) : isSigned ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('ተፈርሟል', 'Signed')}</span>
                    </span>
                  ) : null}
                </div>

                {/* Clickable Signature Box */}
                <button
                  type="button"
                  onClick={() => setActiveRoleKey(role.key)}
                  className="mt-2.5 w-full h-24 rounded-lg border border-dashed border-slate-300 bg-white hover:border-blue-600 hover:bg-blue-50/30 flex items-center justify-center p-2 transition cursor-pointer group relative overflow-hidden"
                  title={t('በማውዝ ወይም በስልክ ጣት ለመፈረም ይጫኑ', 'Click or tap to sign with mouse or touch')}
                >
                  {rec?.signatureDataUrl ? (
                    <img
                      src={rec.signatureDataUrl}
                      alt={t(role.labelAm, role.labelEn)}
                      className="max-h-full max-w-full object-contain select-none pointer-events-none"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 text-slate-400 group-hover:text-blue-800 print:hidden">
                      <PenTool className="w-4 h-4" />
                      <span className="text-[11px] font-bold">
                        {t('እዚህ ተጭነው ይፈርሙ', 'Tap / Click to Sign')}
                      </span>
                    </div>
                  )}
                  <span className="hidden print:block text-[10px] text-slate-400">
                    {!rec?.signatureDataUrl ? '____________________________' : ''}
                  </span>
                </button>
              </div>

              {/* Signer metadata + Admin term & renewal controls */}
              <div className="space-y-2 pt-1 border-t border-slate-200/70">
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-slate-800 truncate flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      {hasName ? rec!.signerName : t('ስም አልገባም', 'Signer not set')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 pl-5">
                    {rec?.signedAt ? (
                      <DualDateBadge value={rec.signedAt} mode="inline" />
                    ) : (
                      <span>{t('ቀን፦ ___ / ___ / ____', 'Date: ___ / ___ / ____')}</span>
                    )}
                  </div>
                  {(effectiveTermEnd || effectiveRenewals > 0) && (
                    <div className="text-[11px] pl-5 flex flex-wrap items-center gap-x-2 text-slate-500">
                      {effectiveTermEnd && (
                        <span className={isTermExpired ? 'text-rose-700 font-bold' : ''}>
                          {t('የጊዜ ገደብ፦', 'Ends:')} {effectiveTermEnd}
                        </span>
                      )}
                      {effectiveRenewals > 0 && (
                        <span className="text-blue-900 font-bold tabular-nums">
                          · {t(`እድሳት #${effectiveRenewals}`, `Renewed ×${effectiveRenewals}`)}
                        </span>
                      )}
                    </div>
                  )}
                  {rec?.note && (
                    <p className="text-[11px] text-slate-600 pl-5 line-clamp-1" title={rec.note}>
                      {rec.note}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => setActiveRoleKey(role.key)}
                    className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5 shrink-0" />
                    <span>{isSigned ? t('ፊርማ ቀይር', 'Re-sign') : t('ፈርም', 'Sign')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openRenewModal({
                        scopeKey: `role:${role.key}`,
                        roleKey: role.key,
                        actorLabel: role.labelAm,
                        currentHolderName:
                          actorCtrl?.holderName || rec?.signerName || leaderCandidates[role.key]?.[0],
                        currentTermEndDate: effectiveTermEnd,
                        renewalCount: effectiveRenewals
                      })
                    }
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer"
                    title={t('ጊዜ ሲያልቅ ሙሉ በሙሉ አድስ', 'Full term renewal & reset')}
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('አድስ', 'Renew')}</span>
                  </button>

                  {(isSigned || hasName) && !isConfirmingClear && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearRole(role.key)}
                      className="min-h-[38px] min-w-[38px] px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-700 text-xs font-bold inline-flex items-center justify-center transition cursor-pointer"
                      title={t('ፊርማውን አጥፋ', 'Clear signature')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isConfirmingClear && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClearSignature(role.key);
                          setConfirmClearRole(null);
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        {t('አጥፋ', 'Clear')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearRole(null)}
                        className="min-h-[38px] px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 text-[11px] font-bold cursor-pointer"
                      >
                        {t('ተው', 'No')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Super Admin Signature Permissions, Expiry & Full Renewal Console */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-900 shrink-0" />
              <span>
                {t(
                  'የፊርማ ማስተካከያ ፈቃድ እና የጊዜ ማብቂያ ሙሉ እድሳት መቆጣጠሪያ (ዋና አዲሚን)',
                  'Signature Edit Permissions & Full Term Renewal Console'
                )}
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(
                'ሌሎች ተጠቃሚዎች የራሳቸውን ፊርማ በደብዳቤ ላይ ከፈረሙ በኋላ ይቆለፋል። አዲሚኑ የማስተካከያ ፈቃድ መስጠት፣ የአገልግሎት ጊዜ ሲያልቅ መዝጋትና ሙሉ በሙሉ ማደስ ይችላል።',
                'Non-admins sign on letters and their signatures lock automatically. Admin controls edit grants and full term renewals.'
              )}
            </p>
          </div>

          {unconfiguredAddOptions.length > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <select
                value={customActorChoice}
                onChange={(e) => setCustomActorChoice(e.target.value)}
                className="min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
              >
                <option value="">{t('+ ክፍል / ቻፕል ጨምር...', '+ Add Unit / Chapel...')}</option>
                {unconfiguredAddOptions.map((o) => (
                  <option key={o.scopeKey} value={o.scopeKey}>
                    {o.labelAm}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!customActorChoice}
                onClick={handleAddCustomActorControl}
                className="min-h-[36px] px-3 py-1 rounded-xl bg-slate-900 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('ጨምር', 'Add')}</span>
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
                <th className="py-2 px-3">{t('የኃላፊነት ክፍል / ዘርፍ', 'Role / Unit')}</th>
                <th className="py-2 px-3">{t('ኃላፊ / ተጠቃሚ', 'Holder Name')}</th>
                <th className="py-2 px-3 whitespace-nowrap">{t('የተፈቀደበት ጊዜ', 'Authorized Term')}</th>
                <th className="py-2 px-3 whitespace-nowrap">{t('የማስተካከያ ፈቃድ', 'Edit Permission')}</th>
                <th className="py-2 px-3 whitespace-nowrap text-right">{t('የአዲሚን እርምጃ', 'Admin Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {directoryActors.map((ctrl) => {
                const isExpired =
                  ctrl.termStatus === 'expired' ||
                  Boolean(ctrl.termEndDate && isIsoDateOrTimestampExpired(ctrl.termEndDate));
                const editActive =
                  ctrl.canEditExistingSignature &&
                  !isIsoDateOrTimestampExpired(ctrl.editPermissionExpiresAt);

                return (
                  <tr key={ctrl.scopeKey} className="hover:bg-slate-50/70 align-middle">
                    <td className="py-2 px-3 font-extrabold text-slate-900">
                      <div>{ctrl.actorLabel}</div>
                      {(ctrl.renewalCount || 0) > 0 && (
                        <div className="text-[11px] font-bold text-blue-900 tabular-nums">
                          {t(`የታደሰበት ዙር #${ctrl.renewalCount}`, `Renewed ×${ctrl.renewalCount}`)}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-700">
                      {ctrl.holderName || <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {isExpired ? (
                        <span className="inline-flex items-center gap-1 font-extrabold text-rose-700">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{t('ጊዜው አልቋል', 'Expired')}</span>
                        </span>
                      ) : ctrl.termEndDate ? (
                        <div className="space-y-0.5">
                          <span className="font-bold text-emerald-700">
                            {ctrl.termStatus === 'renewed' ? t('ታድሷል / ንቁ', 'Renewed') : t('ንቁ', 'Active')}
                          </span>
                          <div className="text-[11px] text-slate-500">
                            {t('እስከ', 'Until')} <DualDateBadge value={ctrl.termEndDate} mode="inline" />
                          </div>
                        </div>
                      ) : (
                        <span className="text-emerald-700 font-bold">{t('ንቁ (ያለ ገደብ)', 'Active')}</span>
                      )}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {editActive ? (
                        <div className="text-emerald-800 font-bold inline-flex items-center gap-1">
                          <Unlock className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('ተፈቅዷል', 'Allowed')}</span>
                        </div>
                      ) : (
                        <div className="text-slate-600 font-bold inline-flex items-center gap-1">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('ተቆልፏል', 'Locked')}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1">
                        {!editActive ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleGrantOrRevokeActorEdit(ctrl, '24h')}
                              className="px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold cursor-pointer"
                            >
                              {t('ፈቃድ 24ሰ', 'Allow 24h')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleGrantOrRevokeActorEdit(ctrl, '7d')}
                              className="px-2 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-[11px] font-bold cursor-pointer"
                            >
                              {t('7ቀን', '7d')}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleGrantOrRevokeActorEdit(ctrl, 'lock')}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                          >
                            {t('ቆልፍ', 'Lock')}
                          </button>
                        )}
                        {!isExpired && (
                          <button
                            type="button"
                            onClick={() => handleGrantOrRevokeActorEdit(ctrl, 'expire_term')}
                            className="px-2 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer"
                            title={t('ጊዜው እንዳለቀ አድርግ', 'Mark period expired')}
                          >
                            {t('ጊዜ ዝጋ', 'Expire')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            openRenewModal({
                              scopeKey: ctrl.scopeKey,
                              roleKey: ctrl.roleKey,
                              actorLabel: ctrl.actorLabel,
                              currentHolderName: ctrl.holderName,
                              currentTermEndDate: ctrl.termEndDate,
                              renewalCount: ctrl.renewalCount || 0
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>{t('ሙሉ በሙሉ አድስ', 'Full Renew')}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Shared Mouse & Touch Signature Pad Modal (Admin for 7 leadership cards) */}
      {activeRoleKey && activeRoleDef && (
        <SignaturePadModal
          isOpen
          subtitle={`${t(activeRoleDef.subtitleAm, activeRoleDef.labelEn)} · ${pageLabelAm}`}
          title={t(
            `${activeRoleDef.labelAm} — የፊርማ ማስገቢያ (አዲሚን)`,
            `${activeRoleDef.labelEn} — Signature Pad (Admin)`
          )}
          initialSignerName={
            activeRoleSig?.signerName || leaderCandidates[activeRoleKey]?.[0] || ''
          }
          initialSignedDate={activeRoleSig?.signedAt}
          initialNote={activeRoleSig?.note || ''}
          initialSignatureDataUrl={activeRoleSig?.signatureDataUrl}
          quickNameCandidates={leaderCandidates[activeRoleKey] || []}
          reusableSignature={reusableSignatureElsewhere}
          onClose={() => setActiveRoleKey(null)}
          onSave={({ signerName, signedAt, note, signatureDataUrl }) => {
            onSaveSignature(activeRoleKey, {
              ...activeRoleSig,
              roleKey: activeRoleKey,
              signerName,
              signatureDataUrl,
              signedAt,
              note,
              isLocked: true,
              updatedAt: new Date().toISOString()
            });
            setActiveRoleKey(null);
            flashAdminNotice(
              t(`የ"${activeRoleDef.labelAm}" ፊርማ ተቀምጧል።`, `${activeRoleDef.labelEn} signature saved.`)
            );
          }}
        />
      )}

      {/* Super Admin Full Term Renewal Modal */}
      {renewTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain print:hidden"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmFullRenewal}
            className="w-full sm:max-w-lg bg-white sm:rounded-2xl rounded-t-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[94dvh] flex flex-col"
          >
            <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] text-amber-300 font-bold">
                  {t('ዋና አዲሚን ሙሉ እድሳት', 'Super Admin Full Renewal Authority')}
                </div>
                <h4 className="text-sm sm:text-base font-extrabold truncate">
                  {t(
                    `${renewTarget.actorLabel} — ሙሉ በሙሉ አድስ`,
                    `${renewTarget.actorLabel} — Full Term Renewal`
                  )}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto text-xs">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950 space-y-1">
                <div className="font-extrabold flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {t(
                      'የተፈቀደው ጊዜ ሲያልቅ የቀድሞው ታሪክ ተመዝግቦ አዲስ የፊርማ ዘመን ይከፈታል።',
                      'Previous term info is archived in renewal history and a fresh term is opened.'
                    )}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('የአዲሱ / የታደሰው ኃላፊ ሙሉ ስም', 'Renewed / New Holder Full Name')}
                </label>
                <input
                  type="text"
                  value={renewHolderName}
                  onChange={(e) => setRenewHolderName(e.target.value)}
                  placeholder={t('ሙሉ ስም ያስገቡ...', 'Enter full name...')}
                  className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-xl font-semibold text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-700 mb-1">
                    {t('የአዲሱ ጊዜ መጀመሪያ ቀን', 'New Term Start Date')}
                  </label>
                  <DualDateInput value={renewStartDate} onChange={setRenewStartDate} compact />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-700 mb-1">
                    {t('የሚያበቃበት ቀን (Term End)', 'New Term Expiry Date')}
                  </label>
                  <DualDateInput value={renewEndDate} onChange={setRenewEndDate} compact />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">
                  {t('ፈጣን እድሳት፦', 'Quick term:')}
                </span>
                {[
                  { label: t('3 ወር', '3 Months'), days: 90 },
                  { label: t('6 ወር', '6 Months'), days: 180 },
                  { label: t('1 ዓመት', '1 Year'), days: 365 },
                  { label: t('3 ዓመት', '3 Years'), days: 1095 }
                ].map((preset) => (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => setRenewEndDate(addDaysIsoDate(preset.days, renewStartDate))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                {renewTarget.roleKey && (
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={renewClearOldSig}
                      onChange={(e) => setRenewClearOldSig(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300"
                    />
                    <span className="font-bold text-slate-700">
                      {t(
                        'የቀድሞውን ፊርማ ከዚህ ገጽ አጽድተህ ለአዲስ ፊርማ ክፈት',
                        'Clear previous signature on this page for fresh signing'
                      )}
                    </span>
                  </label>
                )}

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={renewAllowEditOnNewTerm}
                    onChange={(e) => setRenewAllowEditOnNewTerm(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300"
                  />
                  <span className="font-bold text-slate-700">
                    {t(
                      'በታደሰው ጊዜ ውስጥ ፊርማ የማስተካከል ፈቃድ አብሮ ክፈት',
                      'Also grant signature edit permission for this renewed term'
                    )}
                  </span>
                </label>
              </div>

              <div>
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('የእድሳት ማስታወሻ (አማራጭ)', 'Renewal Note (Optional)')}
                </label>
                <input
                  type="text"
                  value={renewNote}
                  onChange={(e) => setRenewNote(e.target.value)}
                  placeholder={t('ለምሳሌ፦ በጠቅላላ ጉባኤ / በሽማግሌዎች ታድሷል', 'e.g. Term renewed by Super Admin')}
                  className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-xl font-semibold text-slate-900"
                />
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
              >
                {t('ተው', 'Cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t('ሙሉ በሙሉ አድስ', 'Confirm Full Renewal')}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
