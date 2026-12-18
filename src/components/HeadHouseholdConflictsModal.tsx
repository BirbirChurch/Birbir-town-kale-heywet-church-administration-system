import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Church,
  Crown,
  ExternalLink,
  EyeOff,
  GitMerge,
  Home,
  RotateCcw,
  Search,
  Split,
  Trash2,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import { ChurchChild, ChurchMember } from '../types';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { useLanguage } from '../context/LanguageContext';
import { mapToOfficialChapel, matchesAmharicSearch } from '../utils/amharicSearchAndChapel';
import {
  buildFixRelationInHousePayload,
  buildMergeDuplicateHeadResolution,
  buildSplitMemberToOwnHouseholdPayload,
  detectHeadInOtherHouseholdConflicts,
  DuplicateHeadInOtherHouseConflict,
  HeadTaggedInsideOtherHouseConflict
} from '../utils/headHouseholdConflictResolver';
import { getNextMemberCodeForChapel, parseChapelCodeParts } from '../utils/memberCodeGenerator';
import { PersonAvatarBadge } from './PersonAvatarBadge';

interface HeadHouseholdConflictsModalProps {
  isOpen: boolean;
  onClose: () => void;
  churchMembers: ChurchMember[];
  churchChildren?: ChurchChild[];
  currentYearNum?: number;
  scopedChapel?: string | null;
  dismissedSignatures: Set<string>;
  onDismissConflict: (dismissSignature: string) => void;
  onRestoreDismissed: () => void;
  onResolveDuplicates?: (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => void;
  onBatchUpdateFamilyMembers?: (memberUpdates: ChurchMember[], childUpdates?: ChurchChild[]) => void;
  onUpdateMember: (member: ChurchMember) => void;
  onDeleteSingleMember?: (id: number) => void;
  onOpenFamilyByKey?: (familyKey: string) => void;
}

const NON_HEAD_RELATION_CHOICES = [
  'የቤተሰብ አባል',
  'ወንድ ልጅ',
  'ሴት ልጅ',
  'ሚስት',
  'ወንድም',
  'እህት',
  'አባት',
  'እናት',
  'ዘመድ'
];

export const HeadHouseholdConflictsModal: React.FC<HeadHouseholdConflictsModalProps> = ({
  isOpen,
  onClose,
  churchMembers,
  churchChildren = [],
  currentYearNum = 2019,
  scopedChapel,
  dismissedSignatures,
  onDismissConflict,
  onRestoreDismissed,
  onResolveDuplicates,
  onBatchUpdateFamilyMembers,
  onUpdateMember,
  onDeleteSingleMember,
  onOpenFamilyByKey
}) => {
  const { t, chapelLabel } = useLanguage();
  const [activeTab, setActiveTab] = useState<'all' | 'duplicate_head' | 'tagged_inside'>('all');
  const [chapelFilter, setChapelFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmBulkMergeOpen, setConfirmBulkMergeOpen] = useState<boolean>(false);

  // Split-to-own-household inline expansion state for Type 2 conflicts
  const [splitTargetKey, setSplitTargetKey] = useState<string | null>(null);
  const [splitDependentMemberIds, setSplitDependentMemberIds] = useState<number[]>([]);
  const [splitDependentChildIds, setSplitDependentChildIds] = useState<number[]>([]);

  // Quick relation fix inline state for Type 2 conflicts
  const [relationFixByKey, setRelationFixByKey] = useState<Record<string, string>>({});

  const officialScope = useMemo(
    () => (scopedChapel ? mapToOfficialChapel(scopedChapel) : null),
    [scopedChapel]
  );

  const rawReport = useMemo(
    () =>
      detectHeadInOtherHouseholdConflicts(
        churchMembers,
        churchChildren,
        currentYearNum,
        dismissedSignatures
      ),
    [churchMembers, churchChildren, currentYearNum, dismissedSignatures]
  );

  const scopedDuplicateConflicts = useMemo(() => {
    return rawReport.duplicateHeadConflicts.filter((c) => {
      if (officialScope) {
        const matchesScope =
          c.ownFamily.chapel === officialScope || c.otherFamily.chapel === officialScope;
        if (!matchesScope) return false;
      } else if (chapelFilter !== 'all') {
        const targetCh = mapToOfficialChapel(chapelFilter);
        if (c.ownFamily.chapel !== targetCh && c.otherFamily.chapel !== targetCh) return false;
      }
      if (searchTerm.trim()) {
        return matchesAmharicSearch(
          searchTerm,
          c.headRecord.name,
          c.nestedRecord.name,
          c.ownFamily.familyCode,
          c.otherFamily.familyCode,
          c.otherFamily.headName,
          c.headRecord.phone,
          c.nestedRecord.phone
        );
      }
      return true;
    });
  }, [rawReport.duplicateHeadConflicts, officialScope, chapelFilter, searchTerm]);

  const scopedTaggedConflicts = useMemo(() => {
    return rawReport.taggedInsideOtherHouseConflicts.filter((c) => {
      if (officialScope && c.hostFamily.chapel !== officialScope) return false;
      if (!officialScope && chapelFilter !== 'all') {
        if (c.hostFamily.chapel !== mapToOfficialChapel(chapelFilter)) return false;
      }
      if (searchTerm.trim()) {
        return matchesAmharicSearch(
          searchTerm,
          c.nestedRecord.name,
          c.hostFamily.headName,
          c.hostFamily.familyCode,
          c.nestedRecord.memberCode,
          c.nestedRecord.phone
        );
      }
      return true;
    });
  }, [rawReport.taggedInsideOtherHouseConflicts, officialScope, chapelFilter, searchTerm]);

  const highConfidenceDupConflicts = useMemo(
    () => scopedDuplicateConflicts.filter((c) => c.confidence === 'high'),
    [scopedDuplicateConflicts]
  );

  if (!isOpen) return null;

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 6500);
  };

  const handleMergeSingleConflict = (c: DuplicateHeadInOtherHouseConflict) => {
    if (!onResolveDuplicates) {
      // Fallback: update headRecord + delete nestedRecord
      const { updatedPrimary } = buildMergeDuplicateHeadResolution(c);
      onUpdateMember(updatedPrimary);
      onDeleteSingleMember?.(c.nestedRecord.id);
      flashNotice(
        t(
          `✓ "${c.headRecord.name}" በራሱ ቤተሰብ (${c.ownFamily.familyCode}) ብቻ እንዲቀመጥ ተስተካክሏል።`,
          `✓ Kept "${c.headRecord.name}" solely in own household (${c.ownFamily.familyCode}).`
        )
      );
      return;
    }

    const { updatedPrimary, mergePair } = buildMergeDuplicateHeadResolution(c);
    onResolveDuplicates([updatedPrimary], [mergePair]);
    flashNotice(
      t(
        `✓ "${c.headRecord.name}" ከ"${c.otherFamily.headName}" ቤት ተነስቶ በራሱ ቤተሰብ (${c.ownFamily.familyCode}) ላይ ብቻ ተዋህዶ ተቀምጧል።`,
        `✓ Merged "${c.headRecord.name}" out of "${c.otherFamily.headName}"'s household into own family (${c.ownFamily.familyCode}).`
      )
    );
  };

  const handleBulkMergeDuplicateHeads = () => {
    if (!onResolveDuplicates || highConfidenceDupConflicts.length === 0) return;

    // Group by primary headRecord.id so multiple nested copies don't overwrite each other
    const primaryById = new Map<number, ChurchMember>();
    const mergePairs: Array<{ fromId: number; intoId: number }> = [];
    const usedFromIds = new Set<number>();

    highConfidenceDupConflicts.forEach((c) => {
      if (usedFromIds.has(c.nestedRecord.id)) return;
      const baseHead = primaryById.get(c.headRecord.id) || c.headRecord;
      const { updatedPrimary, mergePair } = buildMergeDuplicateHeadResolution({
        ...c,
        headRecord: baseHead
      });
      primaryById.set(c.headRecord.id, updatedPrimary);
      usedFromIds.add(mergePair.fromId);
      mergePairs.push(mergePair);
    });

    if (mergePairs.length === 0) return;
    onResolveDuplicates(Array.from(primaryById.values()), mergePairs);
    setConfirmBulkMergeOpen(false);
    flashNotice(
      t(
        `✓ ${mergePairs.length} በሌላ አባወራ ቤት ውስጥ የተደራረቡ አባወራዎች በራሳቸው ቤተሰብ ላይ ብቻ እንዲቀመጡ ተስተካክለዋል።`,
        `✓ Resolved ${mergePairs.length} Head-of-Household conflicts back to their own families.`
      )
    );
  };

  const handleOpenSplitPanel = (c: HeadTaggedInsideOtherHouseConflict) => {
    if (splitTargetKey === c.conflictKey) {
      setSplitTargetKey(null);
      setSplitDependentMemberIds([]);
      setSplitDependentChildIds([]);
      return;
    }
    setSplitTargetKey(c.conflictKey);
    setSplitDependentMemberIds([]);
    setSplitDependentChildIds([]);
  };

  const handleExecuteSplitToOwnFamily = (c: HeadTaggedInsideOtherHouseConflict) => {
    const payload = buildSplitMemberToOwnHouseholdPayload(
      churchMembers,
      c.nestedRecord,
      c.hostFamily,
      splitDependentMemberIds,
      splitDependentChildIds
    );

    if (onBatchUpdateFamilyMembers) {
      onBatchUpdateFamilyMembers(payload.memberUpdates, payload.childUpdates);
    } else {
      payload.memberUpdates.forEach((m) => onUpdateMember(m));
    }

    setSplitTargetKey(null);
    setSplitDependentMemberIds([]);
    setSplitDependentChildIds([]);
    flashNotice(
      t(
        `✓ "${c.nestedRecord.name}" ከ"${c.hostFamily.headName}" ቤት ወጥቶ በራሱ አዲስ ቤተሰብ (${payload.newBaseCode}) አባወራ ሆኖ ተመዝግቧል።`,
        `✓ Split "${c.nestedRecord.name}" out of "${c.hostFamily.headName}"'s household into new standalone family (${payload.newBaseCode}).`
      )
    );
  };

  const handleFixRelationInsideHost = (c: HeadTaggedInsideOtherHouseConflict) => {
    const chosenRel = relationFixByKey[c.conflictKey] || 'የቤተሰብ አባል';
    const updated = buildFixRelationInHousePayload(c.nestedRecord, c.hostFamily, chosenRel);
    onUpdateMember(updated);
    flashNotice(
      t(
        `✓ የ"${c.nestedRecord.name}" ዝምድና በ"${c.hostFamily.headName}" ቤት ውስጥ ወደ "${chosenRel}" ተስተካክሏል።`,
        `✓ Updated "${c.nestedRecord.name}"'s relation in "${c.hostFamily.headName}"'s family to "${chosenRel}".`
      )
    );
  };

  const handlePromoteAsHostHead = (c: HeadTaggedInsideOtherHouseConflict) => {
    const fam = c.hostFamily;
    const oldHead = fam.headOfHousehold;
    const newHead = c.nestedRecord;
    const oldHeadParts = parseChapelCodeParts(oldHead.memberCode, fam.chapel);
    const newHeadParts = parseChapelCodeParts(newHead.memberCode, fam.chapel);
    const swapCodes =
      Boolean(oldHeadParts && oldHeadParts.subSeq === null && newHeadParts && newHeadParts.subSeq !== null);

    const updatedMembers: ChurchMember[] = fam.members.map((m) => {
      if (m.id === newHead.id) {
        return {
          ...m,
          relationToHead: m.gender === 'ሴ' ? 'ራሷ የቤቱ አባወራ' : 'አባወራ',
          parentName: newHead.name,
          memberCode: swapCodes ? oldHead.memberCode : m.memberCode,
          familyCode: fam.familyCode
        };
      }
      if (m.id === oldHead.id) {
        return {
          ...m,
          relationToHead:
            m.relationToHead === 'አባወራ' || m.relationToHead === 'የቤተሰብ መሪ'
              ? 'የቤተሰብ አባል'
              : m.relationToHead,
          parentName: newHead.name,
          memberCode: swapCodes ? newHead.memberCode : m.memberCode,
          familyCode: fam.familyCode
        };
      }
      return {
        ...m,
        parentName: newHead.name,
        familyCode: fam.familyCode
      };
    });

    if (onBatchUpdateFamilyMembers) {
      onBatchUpdateFamilyMembers(updatedMembers, []);
    } else {
      updatedMembers.forEach((m) => onUpdateMember(m));
    }

    flashNotice(
      t(
        `✓ "${newHead.name}" የቤተሰቡ (${fam.familyCode}) ዋና አባወራ ተደርጓል።`,
        `✓ Promoted "${newHead.name}" as main Head of Household (${fam.familyCode}).`
      )
    );
  };

  const showDupSection = activeTab === 'all' || activeTab === 'duplicate_head';
  const showTaggedSection = activeTab === 'all' || activeTab === 'tagged_inside';
  const visibleTotal =
    (showDupSection ? scopedDuplicateConflicts.length : 0) +
    (showTaggedSection ? scopedTaggedConflicts.length : 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t(
        'በሌላ አባወራ ቤት ውስጥ የተመዘገቡ አባወራዎች ማስተካከያ',
        'Resolve Heads of Household Recorded in Other Households'
      )}
    >
      <div className="bg-slate-50 border border-slate-200 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
              <Crown className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {officialScope
                  ? `${chapelLabel(officialScope)} — ${t('የአባወራ ቤተሰብ ፍተሻ', 'Household Head Audit')}`
                  : t('የቤተሰብ መረጃ ቋት — የአባወራ መደራረብ ማስተካከያ', 'Church Household Head Conflict Resolver')}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              {t(
                'በራሱ አባወራ ሆኖ በሌላ አባወራ ቤት ውስጥ የተመዘገበ ሰው መለያና ማስተካከያ',
                'Fix Independent Heads (አባወራ) Recorded Inside Another Household'
              )}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {t(
                'በራሱ ቤተሰብ አባወራ የሆነ ሰው በሌላ አባወራ ቤት ውስጥ በድጋሚ ከተመዘገበ ወይም በሌላ ሰው ቤት ውስጥ «አባወራ» ተብሎ ከተያዘ ከዚህ ቦታ ወደ ትክክለኛው ቤተሰብ ማዋሃድ ወይም ወደ ራሱ አዲስ ቤተሰብ መለየት ይችላሉ።',
                'Detect and fix anyone who is already Head of their own household yet also listed inside another Head’s household, or wrongly tagged as Head inside someone else’s family.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0"
            aria-label={t('ዝጋ', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 3-Card Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-rose-200 rounded-xl p-3.5">
              <div className="text-xs font-bold text-slate-500">
                {t('በራሱ አባወራ ሆኖ በሌላ ቤት በድጋሚ የተገኘ', 'Own Head Also Listed in Other House')}
              </div>
              <div className="text-2xl font-extrabold text-rose-700 tabular-nums mt-1">
                {scopedDuplicateConflicts.length.toLocaleString('am-ET')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {t('ወደ ራሱ ቤተሰብ ተዋህዶ ከሌላው ቤት የሚነሳ', 'Can merge into own household & clean other house')}
              </div>
            </div>

            <div className="bg-white border border-amber-200 rounded-xl p-3.5">
              <div className="text-xs font-bold text-slate-500">
                {t('በሌላ ቤት «አባወራ» ተብለው የተመዘገቡ', 'Tagged as Head Inside Another House')}
              </div>
              <div className="text-2xl font-extrabold text-amber-800 tabular-nums mt-1">
                {scopedTaggedConflicts.length.toLocaleString('am-ET')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {t('ወደ ራሳቸው ቤተሰብ የሚለዩ ወይም ዝምድናቸው የሚታረም', 'Split to own new household or fix relation')}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs font-bold text-slate-500">
                {t('ጠቅላላ ግጭቶች (እና ችላ የተባሉ)', 'Total Active (& Dismissed)')}
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
                {(scopedDuplicateConflicts.length + scopedTaggedConflicts.length).toLocaleString('am-ET')}
                {rawReport.dismissedCount > 0 && (
                  <span className="text-xs font-bold text-slate-500 ml-2">
                    ({rawReport.dismissedCount} {t('ችላ የተባሉ', 'dismissed')})
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {t('ሁሉም ቤተሰቦች እና ቻፕሎች ተፈትሸዋል', 'All families & chapels audited')}
              </div>
            </div>
          </div>

          {statusNotice && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-xl px-4 py-2.5 text-xs font-extrabold flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{statusNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusNotice('')}
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                {[
                  {
                    id: 'all' as const,
                    label: t('ሁሉም', 'All'),
                    count: scopedDuplicateConflicts.length + scopedTaggedConflicts.length
                  },
                  {
                    id: 'duplicate_head' as const,
                    label: t('በራሱ አባወራ + በሌላ ቤት', 'Duplicate in Other House'),
                    count: scopedDuplicateConflicts.length
                  },
                  {
                    id: 'tagged_inside' as const,
                    label: t('በሌላ ቤት «አባወራ» የተባሉ', 'Head Tagged Inside House'),
                    count: scopedTaggedConflicts.length
                  }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {rawReport.dismissedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreDismissed();
                      flashNotice(t('✓ ችላ የተባሉት ወደ ዝርዝሩ ተመልሰዋል።', '✓ Restored dismissed items.'));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t(`ችላ የተባሉትን መልስ (${rawReport.dismissedCount})`, `Restore (${rawReport.dismissedCount})`)}</span>
                  </button>
                )}

                {highConfidenceDupConflicts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkMergeOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      {t(
                        `ሁሉንም በራሳቸው ቤተሰብ አዋህድ (${highConfidenceDupConflicts.length})`,
                        `Auto-Fix All High Confidence (${highConfidenceDupConflicts.length})`
                      )}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {confirmBulkMergeOpen && highConfidenceDupConflicts.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-950 leading-relaxed">
                  <strong className="font-extrabold">{t('ማረጋገጫ፦', 'Confirm:')}</strong>{' '}
                  {t(
                    `${highConfidenceDupConflicts.length} በራሳቸው ቤተሰብ አባወራ ሆነው በሌላ አባወራ ቤት ውስጥ በድጋሚ የተመዘገቡ አባላት፣ በሌላው ቤት ያለው ቅጂያቸው ጠቃሚ መረጃዎች ወደ ራሳቸው አባወራ መዝገብ ተዋህደው ከሌላው አባወራ ቤት ይወገዳሉ።`,
                    `${highConfidenceDupConflicts.length} duplicate records nested in other households will be merged into their own Head-of-Household records and removed from the other houses.`
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmBulkMergeOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    {t('ሰርዝ', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkMergeDuplicateHeads}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    {t('አዎ፣ ሁሉንም አስተካክል', 'Yes, Fix All')}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t(
                    'በስም፣ በመለያ ኮድ፣ በሌላኛው አባወራ ስም ወይም በስልክ ፈልግ...',
                    'Search name, code, host head, phone...'
                  )}
                  className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {!officialScope && (
                <div className="flex items-center gap-2">
                  <Church className="w-4 h-4 text-slate-400 shrink-0" />
                  <select
                    value={chapelFilter}
                    onChange={(e) => setChapelFilter(e.target.value)}
                    className="w-full py-2 px-3 text-xs border border-slate-200 rounded-lg bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700 cursor-pointer"
                  >
                    <option value="all">{t('ሁሉም ቻፕሎች', 'All Chapels')}</option>
                    {DEFAULT_CHAPELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {chapelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Empty State */}
          {visibleTotal === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {t(
                  'በራሱ አባወራ ሆኖ በሌላ አባወራ ቤት ውስጥ የተመዘገበ ሰው አልተገኘም',
                  'No Head-of-Household conflicts detected'
                )}
              </h3>
              <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                {t(
                  'ሁሉም አባወራዎች በራሳቸው ቤተሰብ ብቻ መሆናቸው ተረጋግጧል። ማንኛውንም አባል ከአንድ ቤተሰብ አውጥተው የራሱ አባወራ ለማድረግ ከፈለጉ፣ ከታች ካለው ዝርዝር "በመለያ ግባ" ብለው በአባሉ ረድፍ ላይ "ወደ ራሱ ቤት አውጣ" መጫን ይችላሉ።',
                  'Every Head of Household is cleanly in their own family. You can also split any member into their own household from inside any Family workspace.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* SECTION 1: Own Head Also Recorded Inside Another Head's Household */}
              {showDupSection && scopedDuplicateConflicts.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-rose-900">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>
                      {t(
                        `1. በራሱ አባወራ ሆኖ በሌላ አባወራ ቤት ውስጥ በድጋሚ የተመዘገበ (${scopedDuplicateConflicts.length})`,
                        `1. Independent Head Also Recorded Inside Another Household (${scopedDuplicateConflicts.length})`
                      )}
                    </span>
                  </div>

                  {scopedDuplicateConflicts.map((c, idx) => (
                    <div
                      key={c.conflictKey}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs"
                    >
                      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap text-xs">
                            <span className="font-extrabold text-slate-900 tabular-nums">
                              {idx + 1}. {c.headRecord.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                c.confidence === 'high'
                                  ? 'bg-rose-100 text-rose-900'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {c.confidence === 'high'
                                ? t('ከፍተኛ እርግጠኝነት', 'High Confidence')
                                : t('ማረጋገጥ የሚያስፈልግ', 'Needs Review')}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5">{c.matchReasonAm}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMergeSingleConflict(c)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                          >
                            <GitMerge className="w-3.5 h-3.5" />
                            <span>
                              {t('አዋህድና በራሱ ቤተሰብ ብቻ አስቀምጥ', 'Merge & Keep in Own House')}
                            </span>
                          </button>

                          {onDeleteSingleMember &&
                            (confirmDeleteId === c.nestedRecord.id ? (
                              <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSingleMember(c.nestedRecord.id);
                                    setConfirmDeleteId(null);
                                    flashNotice(
                                      t(
                                        `✓ ከ"${c.otherFamily.headName}" ቤት ውስጥ የነበረው ትርፍ ቅጂ ተሰርዟል።`,
                                        `✓ Removed duplicate entry from "${c.otherFamily.headName}"'s house.`
                                      )
                                    );
                                  }}
                                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold cursor-pointer"
                                >
                                  {t('አዎ ከሌላው ቤት አጥፋ', 'Yes Delete')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(c.nestedRecord.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{t('ከሌላው ቤት ብቻ አጥፋ', 'Delete Copy in Other House')}</span>
                              </button>
                            ))}

                          <button
                            type="button"
                            onClick={() => onDismissConflict(c.dismissSignature)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            <span>{t('የተለያዩ ሰዎች ናቸው', 'Different People')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {/* Left: Own Household */}
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/45 p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-900">
                              <Crown className="w-3.5 h-3.5 text-amber-500" />
                              <span>{t('የራሱ ቤተሰብ (ዋና መዝገብ — ይቀመጥ)', 'Own Household (Keep)')}</span>
                            </span>
                            {onOpenFamilyByKey && (
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenFamilyByKey(c.ownFamily.familyKey);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-800 hover:underline cursor-pointer"
                              >
                                <span>{t('ቤተሰቡን ክፈት', 'Open House')}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5">
                            <PersonAvatarBadge
                              name={c.headRecord.name}
                              gender={c.headRecord.gender}
                              photoDataUrl={c.headRecord.photoDataUrl}
                              photoStorageKey={c.headRecord.photoStorageKey}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-extrabold text-slate-900">{c.headRecord.name}</div>
                              <div className="text-[11px] text-slate-600 font-mono">
                                {c.headRecord.memberCode || c.ownFamily.familyCode}
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-700 pt-1">
                            <div>
                              <span className="text-slate-500">{t('ቻፕል፦ ', 'Chapel: ')}</span>
                              <span className="font-bold">{chapelLabel(c.ownFamily.chapel)}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">{t('ድርሻ፦ ', 'Role: ')}</span>
                              <span className="font-bold">{c.headRecord.relationToHead || 'አባወራ'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">{t('የቤተሰብ ብዛት፦ ', 'House Size: ')}</span>
                              <span className="font-bold">
                                {c.ownFamily.members.length} {t('አባላት', 'members')} · {c.ownFamily.linkedChildren.length} {t('ልጆች', 'kids')}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">{t('ስልክ፦ ', 'Phone: ')}</span>
                              <span className="font-mono font-bold">{c.headRecord.phone || '—'}</span>
                            </div>
                          </div>
                        </div>

                        {/* Right: Nested Inside Another Head's House */}
                        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-rose-900">
                              <Home className="w-3.5 h-3.5 text-rose-600" />
                              <span>
                                {t(
                                  `በሌላ አባወራ ቤት ውስጥ («${c.otherFamily.headName}» ቤት)`,
                                  `Inside Another Head's House ("${c.otherFamily.headName}")`
                                )}
                              </span>
                            </span>
                            {onOpenFamilyByKey && (
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenFamilyByKey(c.otherFamily.familyKey);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-800 hover:underline cursor-pointer"
                              >
                                <span>{t('ቤቱን ክፈት', 'Open Host')}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5">
                            <PersonAvatarBadge
                              name={c.nestedRecord.name}
                              gender={c.nestedRecord.gender}
                              photoDataUrl={c.nestedRecord.photoDataUrl}
                              photoStorageKey={c.nestedRecord.photoStorageKey}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-extrabold text-slate-900">{c.nestedRecord.name}</div>
                              <div className="text-[11px] text-slate-600 font-mono">
                                {c.nestedRecord.memberCode || '—'} ({t('የቤተሰብ ኮድ፦', 'Fam:')} {c.otherFamily.familyCode})
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-700 pt-1">
                            <div>
                              <span className="text-slate-500">{t('ቻፕል፦ ', 'Chapel: ')}</span>
                              <span className="font-bold">{chapelLabel(c.otherFamily.chapel)}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">{t('እዚያ ያለው ዝምድና፦ ', 'Tagged Relation: ')}</span>
                              <span className="font-bold text-rose-800">
                                {c.nestedRecord.relationToHead || t('የቤተሰብ አባል', 'Member')}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">{t('የቤቱ አባወራ፦ ', 'Host Head: ')}</span>
                              <span className="font-bold">{c.otherFamily.headName}</span>
                            </div>
                            <div>
                              <span className="text-slate-500">{t('ስልክ፦ ', 'Phone: ')}</span>
                              <span className="font-mono font-bold">{c.nestedRecord.phone || '—'}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* SECTION 2: Tagged as "አባወራ" Inside Another Head's Household */}
              {showTaggedSection && scopedTaggedConflicts.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                    <Users className="w-4 h-4 text-amber-600" />
                    <span>
                      {t(
                        `2. በሌላ አባወራ ቤት ውስጥ «አባወራ / የቤተሰብ መሪ» ተብለው የተመዘገቡ (${scopedTaggedConflicts.length})`,
                        `2. Members Tagged as "Head of Household" Inside Another Head's House (${scopedTaggedConflicts.length})`
                      )}
                    </span>
                  </div>

                  {scopedTaggedConflicts.map((c, idx) => {
                    const isSplitOpen = splitTargetKey === c.conflictKey;
                    const previewNextCode = getNextMemberCodeForChapel(
                      churchMembers,
                      mapToOfficialChapel(c.nestedRecord.chapel || c.hostFamily.chapel)
                    );
                    const otherHostMembers = c.hostFamily.members.filter(
                      (m) => m.id !== c.nestedRecord.id && m.id !== c.hostFamily.headOfHousehold.id
                    );
                    const selectedRel =
                      relationFixByKey[c.conflictKey] ?? 'የቤተሰብ አባል';

                    return (
                      <div
                        key={c.conflictKey}
                        className="bg-white border border-amber-200 rounded-xl overflow-hidden shadow-2xs"
                      >
                        <div className="px-4 py-3 bg-amber-50/60 border-b border-amber-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <PersonAvatarBadge
                              name={c.nestedRecord.name}
                              gender={c.nestedRecord.gender}
                              photoDataUrl={c.nestedRecord.photoDataUrl}
                              photoStorageKey={c.nestedRecord.photoStorageKey}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap text-xs">
                                <span className="font-extrabold text-slate-900">
                                  {idx + 1}. {c.nestedRecord.name}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-extrabold">
                                  {c.nestedRecord.relationToHead || t('አባወራ', 'Head')}
                                </span>
                                <span className="font-mono text-[11px] text-slate-600">
                                  {c.nestedRecord.memberCode || '—'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700 mt-0.5">
                                {t(
                                  `በ"${c.hostFamily.headName}" ቤት (${c.hostFamily.familyCode} · ${chapelLabel(c.hostFamily.chapel)}) ውስጥ ተመዝግቧል።`,
                                  `Currently placed inside "${c.hostFamily.headName}"'s household (${c.hostFamily.familyCode}).`
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenSplitPanel(c)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                            >
                              <Split className="w-3.5 h-3.5" />
                              <span>
                                {t('ወደ ራሱ ቤተሰብ (አዲስ አባወራ) አውጣ', 'Split to Own New Family')}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePromoteAsHostHead(c)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 text-amber-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              <span>{t('የዚህ ቤት ዋና አባወራ አድርግ', 'Make Head of This House')}</span>
                            </button>

                            {onOpenFamilyByKey && (
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenFamilyByKey(c.hostFamily.familyKey);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>{t('ቤቱን ክፈት', 'Open House')}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onDismissConflict(c.dismissSignature)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              title={t('ችላ በል', 'Dismiss')}
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Quick Relation Fix Bar */}
                        <div className="px-4 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[11px] text-slate-600 font-semibold">
                            {t(
                              `ወይም በ"${c.hostFamily.headName}" ቤት ውስጥ ቋሚ አባል ከሆነ ትክክለኛውን ዝምድና ይምረጡ፦`,
                              `Or if they belong to "${c.hostFamily.headName}"'s household, fix their relation:`
                            )}
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              value={selectedRel}
                              onChange={(e) =>
                                setRelationFixByKey((prev) => ({
                                  ...prev,
                                  [c.conflictKey]: e.target.value
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800"
                            >
                              {NON_HEAD_RELATION_CHOICES.map((rel) => (
                                <option key={rel} value={rel}>
                                  {rel}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleFixRelationInsideHost(c)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{t('ዝምድናውን አስተካክል', 'Update Relation')}</span>
                            </button>
                          </div>
                        </div>

                        {/* Expandable Split-to-Own-Household Panel */}
                        {isSplitOpen && (
                          <div className="px-4 py-3.5 bg-blue-50/70 border-t border-blue-200 space-y-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-extrabold text-blue-950">
                                {t(
                                  `"${c.nestedRecord.name}" ወደ ራሱ አዲስ ቤተሰብ (${previewNextCode}) ይወጣል`,
                                  `Split "${c.nestedRecord.name}" into new family (${previewNextCode})`
                                )}
                              </div>
                              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-blue-900 text-amber-300 font-bold">
                                {previewNextCode}
                              </span>
                            </div>

                            {(otherHostMembers.length > 0 || c.hostFamily.linkedChildren.length > 0) && (
                              <div className="space-y-2">
                                <div className="text-[11px] font-bold text-slate-700">
                                  {t(
                                    'ከእሱ/ከእሷ ጋር አብረው ወደ አዲሱ ቤተሰብ መውጣት ያለባቸው ቤተሰቦች/ልጆች ካሉ ይምረጡ (አማራጭ)፦',
                                    'Optional: check any dependents/children in this house who should move with them:'
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {otherHostMembers.map((dep) => {
                                    const checked = splitDependentMemberIds.includes(dep.id);
                                    return (
                                      <label
                                        key={`split_dep_${dep.id}`}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                          checked
                                            ? 'bg-blue-900 text-white border-blue-900'
                                            : 'bg-white text-slate-800 border-slate-200'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={(e) => {
                                            setSplitDependentMemberIds((prev) =>
                                              e.target.checked
                                                ? [...prev, dep.id]
                                                : prev.filter((id) => id !== dep.id)
                                            );
                                          }}
                                          className="accent-amber-400"
                                        />
                                        <span>
                                          {dep.name} ({dep.relationToHead || 'አባል'})
                                        </span>
                                      </label>
                                    );
                                  })}
                                  {c.hostFamily.linkedChildren.map((ch) => {
                                    const checked = splitDependentChildIds.includes(ch.id);
                                    return (
                                      <label
                                        key={`split_ch_${ch.id}`}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                          checked
                                            ? 'bg-emerald-700 text-white border-emerald-700'
                                            : 'bg-white text-slate-800 border-amber-200'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={(e) => {
                                            setSplitDependentChildIds((prev) =>
                                              e.target.checked
                                                ? [...prev, ch.id]
                                                : prev.filter((id) => id !== ch.id)
                                            );
                                          }}
                                          className="accent-amber-400"
                                        />
                                        <span>
                                          {ch.name} ({ch.age} {t('ዓመት ልጅ', 'yr child')})
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleExecuteSplitToOwnFamily(c)}
                                className="px-4 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                              >
                                {t(
                                  `አረጋግጥና ወደ ${previewNextCode} አውጣ`,
                                  `Confirm & Split to ${previewNextCode}`
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSplitTargetKey(null)}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                              >
                                {t('ተው', 'Cancel')}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 px-5 py-3 flex items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
          <span>
            {t(
              'ማንኛውም ለውጥ የተያያዙ ህፃናትንና የዘርፍ አገልግሎት መዝገቦችን ሳያጠፋ በቀጥታ ይስተካከላል።',
              'All adjustments safely preserve linked children and sector participation records.'
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('ዝጋ', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
