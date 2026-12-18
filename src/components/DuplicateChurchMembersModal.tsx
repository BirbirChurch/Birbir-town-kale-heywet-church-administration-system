import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Church,
  Crown,
  Download,
  Edit2,
  Eye,
  EyeOff,
  GitMerge,
  Home,
  RotateCcw,
  Search,
  Split,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { ChurchMember } from '../types';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { mapToOfficialChapel, matchesAmharicSearch } from '../utils/amharicSearchAndChapel';
import {
  detectDuplicateChurchMembers,
  DUPLICATE_KIND_META,
  DuplicateMatchKind,
  DuplicateMemberGroup,
  mergeDuplicateChurchMemberRecords,
  scoreMemberCompleteness
} from '../utils/churchMemberDeduplicator';
import { buildFamilyDirectory, FamilyGroupRecord } from '../utils/familyDirectory';
import { PersonAvatarBadge } from './PersonAvatarBadge';

interface DuplicateChurchMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: ChurchMember[];
  scopedChapel?: string | null;
  dismissedSignatures: Set<string>;
  onDismissGroup: (dismissSignature: string) => void;
  onRestoreDismissed: () => void;
  onResolveDuplicates?: (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => void;
  onDeleteSingleMember?: (id: number) => void;
  onEditMember?: (member: ChurchMember) => void;
  onViewMemberProfile?: (memberId: number) => void;
  headConflictCount?: number;
  onOpenHeadConflicts?: () => void;
}

type KindFilterValue = 'all' | DuplicateMatchKind;

export const DuplicateChurchMembersModal: React.FC<DuplicateChurchMembersModalProps> = ({
  isOpen,
  onClose,
  members,
  scopedChapel,
  dismissedSignatures,
  onDismissGroup,
  onRestoreDismissed,
  onResolveDuplicates,
  onDeleteSingleMember,
  onEditMember,
  onViewMemberProfile,
  headConflictCount = 0,
  onOpenHeadConflicts
}) => {
  const [kindFilter, setKindFilter] = useState<KindFilterValue>('all');
  const [chapelFilter, setChapelFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedPrimaryByGroup, setSelectedPrimaryByGroup] = useState<Record<string, number>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmBulkMergeOpen, setConfirmBulkMergeOpen] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState<number>(30);

  const report = useMemo(
    () => detectDuplicateChurchMembers(members, dismissedSignatures),
    [members, dismissedSignatures]
  );

  const familyByMemberId = useMemo(() => {
    const families = buildFamilyDirectory(members, [], 2019);
    const map = new Map<number, { fam: FamilyGroupRecord; isHead: boolean }>();
    families.forEach((fam) => {
      fam.members.forEach((m) => {
        map.set(m.id, { fam, isHead: m.id === fam.headOfHousehold.id });
      });
    });
    return map;
  }, [members]);

  const filteredGroups = useMemo(() => {
    return report.activeGroups.filter((g) => {
      if (kindFilter !== 'all' && g.kind !== kindFilter) return false;
      if (!scopedChapel && chapelFilter !== 'all') {
        const hasChapel = g.chapels.includes(chapelFilter);
        if (!hasChapel) return false;
      }
      if (searchTerm.trim()) {
        const matchedAny = g.members.some((m) =>
          matchesAmharicSearch(
            searchTerm,
            m.name,
            m.memberCode,
            m.familyCode,
            m.phone,
            m.chapel,
            m.parentName,
            m.residence
          )
        );
        if (!matchedAny) return false;
      }
      return true;
    });
  }, [report.activeGroups, kindFilter, scopedChapel, chapelFilter, searchTerm]);

  const highConfidenceGroups = useMemo(
    () =>
      filteredGroups.filter(
        (g) => g.kind === 'exact_same_chapel' || g.kind === 'same_code'
      ),
    [filteredGroups]
  );

  const visibleGroups = useMemo(
    () => filteredGroups.slice(0, visibleLimit),
    [filteredGroups, visibleLimit]
  );

  if (!isOpen) return null;

  const getSelectedPrimaryId = (group: DuplicateMemberGroup): number => {
    const chosen = selectedPrimaryByGroup[group.groupKey];
    if (chosen && group.members.some((m) => m.id === chosen)) {
      return chosen;
    }
    return group.recommendedPrimaryId;
  };

  const showFeedback = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 6000);
  };

  const handleMergeGroup = (group: DuplicateMemberGroup) => {
    if (!onResolveDuplicates || group.members.length < 2) return;
    const primaryId = getSelectedPrimaryId(group);
    const mergedPrimary = mergeDuplicateChurchMemberRecords(group.members, primaryId);
    const mergePairs = group.members
      .filter((m) => m.id !== primaryId)
      .map((m) => ({ fromId: m.id, intoId: primaryId }));

    onResolveDuplicates([mergedPrimary], mergePairs);
    showFeedback(
      `✓ "${mergedPrimary.name}" የተደራረቡ ${group.members.length} መዝገቦች በአንድ ላይ ተዋህደዋል።`
    );
  };

  const handleBulkAutoMergeHighConfidence = () => {
    if (!onResolveDuplicates || highConfidenceGroups.length === 0) return;
    const updatedPrimaries: ChurchMember[] = [];
    const mergePairs: Array<{ fromId: number; intoId: number }> = [];

    highConfidenceGroups.forEach((group) => {
      if (group.members.length < 2) return;
      const primaryId = getSelectedPrimaryId(group);
      const mergedPrimary = mergeDuplicateChurchMemberRecords(group.members, primaryId);
      updatedPrimaries.push(mergedPrimary);
      group.members.forEach((m) => {
        if (m.id !== primaryId) {
          mergePairs.push({ fromId: m.id, intoId: primaryId });
        }
      });
    });

    if (mergePairs.length === 0) return;
    onResolveDuplicates(updatedPrimaries, mergePairs);
    setConfirmBulkMergeOpen(false);
    showFeedback(
      `✓ ${highConfidenceGroups.length} የተደራረቡ ቡድኖች (${mergePairs.length} ትርፍ መዝገቦች) በአንዴ ተዋህደው ጸድተዋል።`
    );
  };

  const handleExportDuplicatesExcel = () => {
    const headers = [
      'ቡድን ቁጥር',
      'የመደራረብ ምክንያት',
      'ደረጃ',
      'የተመከረ እርምጃ',
      'መለያ ኮድ',
      'ሙሉ ስም',
      'ጾታ',
      'ዕድሜ',
      'ቻፕል (አጥቢያ)',
      'ስልክ ቁጥር',
      'የወላጅ/ቤተሰብ መሪ',
      'መኖሪያ',
      'የዘርፍ መዝገቦች'
    ];

    const rows: (string | number)[][] = [];
    filteredGroups.forEach((group, gIdx) => {
      const primaryId = getSelectedPrimaryId(group);
      group.members.forEach((m) => {
        rows.push([
          gIdx + 1,
          group.reasonAm,
          group.confidence === 'high' ? 'ከፍተኛ ተመሳሳይነት' : 'መካከለኛ / ማረጋገጫ የሚፈልግ',
          m.id === primaryId ? 'ዋና መዝገብ (ይቀመጥ)' : 'ትርፍ / የሚዋሃድ',
          m.memberCode || '-',
          m.name,
          m.gender || '-',
          m.age !== undefined && m.age !== null && m.age !== '' ? m.age : '-',
          mapToOfficialChapel(m.chapel || ''),
          m.phone || '-',
          m.parentName || '-',
          m.residence || '-',
          Array.isArray(m.linkedSectorRecords) ? m.linkedSectorRecords.length : 0
        ]);
      });
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, 'የተደራረቡ_አባላት');
    XLSX.writeFile(
      wb,
      `የተደራረቡ_የቤተክርስቲያን_አባላት${scopedChapel ? `_${scopedChapel}` : ''}_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`
    );
  };

  const tabItems: Array<{ id: KindFilterValue; label: string; count: number }> = [
    { id: 'all', label: 'ሁሉም', count: report.totalGroups },
    { id: 'exact_same_chapel', label: 'በአንድ ቻፕል', count: report.exactSameChapelCount },
    { id: 'cross_chapel', label: 'በተለያዩ ቻፕሎች', count: report.crossChapelCount },
    { id: 'same_code', label: 'ተመሳሳይ ኮድ', count: report.sameCodeCount },
    { id: 'similar_or_phone', label: 'ተቀራራቢ ስም/ስልክ', count: report.similarOrPhoneCount }
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="የተደራረቡ የቤተክርስቲያን አባላት መለያ"
    >
      <div className="bg-slate-50 border border-slate-200 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Users className="w-4 h-4 text-slate-700 shrink-0" />
              <span>
                {scopedChapel
                  ? `${scopedChapel} — የመረጃ ጥራት ፍተሻ`
                  : 'አጠቃላይ የቤተክርስቲያን መረጃ ቋት — የመረጃ ጥራት ፍተሻ'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {members.length.toLocaleString('am-ET')} አባላት ተፈትሸዋል
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              የተደራረቡ የቤተክርስቲያን አባላት መለያና ማጣሪያ
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0"
            aria-label="ዝጋ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 4-column Tabular Summary Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-slate-500">የተገኙ የተደራረቡ ቡድኖች</div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
                {report.totalGroups.toLocaleString('am-ET')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">በስም፣ በኮድና በስልክ የተለዩ</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-slate-500">ተጨማሪ (ትርፍ) መዝገቦች</div>
              <div className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
                {report.extraRecordsCount.toLocaleString('am-ET')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">ሲዋሃዱ የሚቀነሱ ቅጂዎች</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-slate-500">በአንድ ቻፕል / ተመሳሳይ ኮድ</div>
              <div className="text-2xl font-extrabold text-rose-700 tabular-nums mt-1">
                {(report.exactSameChapelCount + report.sameCodeCount).toLocaleString('am-ET')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">ከፍተኛ እርግጠኝነት ያላቸው</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs font-semibold text-slate-500">በተለያዩ ቻፕሎች / ተቀራራቢ</div>
              <div className="text-2xl font-extrabold text-blue-900 tabular-nums mt-1">
                {(report.crossChapelCount + report.similarOrPhoneCount).toLocaleString('am-ET')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">ማረጋገጥ የሚያስፈልጋቸው</div>
            </div>
          </div>

          {statusNotice && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{statusNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusNotice('')}
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                aria-label="መልዕክት አጥፋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {onOpenHeadConflicts && headConflictCount > 0 && (
            <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl px-4 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  በራሳቸው አባወራ ሆነው በሌላ አባወራ ቤት ውስጥ የተመዘገቡ {headConflictCount} ሁኔታዎች ተገኝተዋል።
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenHeadConflicts}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Split className="w-3.5 h-3.5" />
                <span>የአባወራ ቤት ግጭቶችን ክፈትና አስተካክል</span>
              </button>
            </div>
          )}

          {/* Filter & Action Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                {tabItems.map((tab) => {
                  const active = kindFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setKindFilter(tab.id);
                        setVisibleLimit(30);
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                        active
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {report.dismissedGroups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreDismissed();
                      showFeedback(
                        `✓ ችላ የተባሉ ${report.dismissedGroups.length} ቡድኖች ወደ ዝርዝሩ ተመልሰዋል።`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      ችላ የተባሉትን መልስ ({report.dismissedGroups.length})
                    </span>
                  </button>
                )}

                {filteredGroups.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportDuplicatesExcel}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-600" />
                    <span>በኤክሴል አውርድ</span>
                  </button>
                )}

                {onResolveDuplicates && highConfidenceGroups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkMergeOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      በአንድ ቻፕል የተደራረቡትን በአንድ ጊዜ አዋህድ ({highConfidenceGroups.length})
                    </span>
                  </button>
                )}
              </div>
            </div>

            {confirmBulkMergeOpen && highConfidenceGroups.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-950 leading-relaxed">
                  <strong className="font-extrabold">ማረጋገጫ፦</strong>{' '}
                  {highConfidenceGroups.length} ከፍተኛ ተመሳሳይነት ያላቸው ቡድኖች (በአንድ ቻፕል ተመሳሳይ ስም ወይም ተመሳሳይ ኮድ) ወደ ተመረጠው ዋና መዝገብ እንዲዋሃዱ ይደረጋል። ስልክ፣ የዘርፍ ተሳትፎ እና መንፈሳዊ መረጃዎች በሙሉ ወደ ዋናው መዝገብ ይተላለፋሉ።
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmBulkMergeOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    ሰርዝ
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkAutoMergeHighConfidence}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    አዎ፣ ሁሉንም አዋህድ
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
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setVisibleLimit(30);
                  }}
                  placeholder="በስም፣ በኮድ፣ በስልክ ወይም በቻፕል ፈልግ..."
                  className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="ፍለጋ አጽዳ"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {!scopedChapel && (
                <div className="flex items-center gap-2">
                  <Church className="w-4 h-4 text-slate-400 shrink-0" />
                  <select
                    value={chapelFilter}
                    onChange={(e) => {
                      setChapelFilter(e.target.value);
                      setVisibleLimit(30);
                    }}
                    className="w-full py-2 px-3 text-xs border border-slate-200 rounded-lg bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                    aria-label="በቻፕል አጣራ"
                  >
                    <option value="all">ሁሉም ቻፕሎች</option>
                    {DEFAULT_CHAPELS.map((ch) => (
                      <option key={`dup_ch_${ch}`} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Empty State or Groups List */}
          {filteredGroups.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {report.totalGroups === 0
                  ? 'ምንም የተደራረበ የቤተክርስቲያን አባል መረጃ አልተገኘም'
                  : 'በተመረጠው ማጣሪያ ውስጥ የተደራረበ መረጃ አልተገኘም'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                {report.totalGroups === 0
                  ? `ሁሉም ${members.length.toLocaleString('am-ET')} የአባላት መዝገቦች በስም፣ በመለያ ኮድ እና በስልክ ቁጥር ተፈትሸው ንጹህ መሆናቸው ተረጋግጧል።`
                  : 'ሌሎች የተደራረቡ ቡድኖችን ለማየት የፍለጋ ቃሉን ወይም የማጣሪያ ምርጫውን ያጽዱ።'}
              </p>
              {report.dismissedGroups.length > 0 && (
                <button
                  type="button"
                  onClick={onRestoreDismissed}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer mt-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>ችላ የተባሉ {report.dismissedGroups.length} ቡድኖችን አሳይ</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleGroups.map((group, idx) => {
                const selectedPrimaryId = getSelectedPrimaryId(group);
                const kindMeta = DUPLICATE_KIND_META[group.kind];

                return (
                  <div
                    key={group.groupKey}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    {/* Group Header */}
                    <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <span className="font-extrabold text-slate-900 tabular-nums">
                            {idx + 1}. {group.reasonAm}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`font-bold ${
                              group.confidence === 'high' ? 'text-rose-700' : 'text-amber-700'
                            }`}
                          >
                            {kindMeta.shortAm}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600 font-semibold tabular-nums">
                            {group.members.length} ተመሳሳይ መዝገቦች
                          </span>
                        </div>
                        {group.detailAm && (
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {group.detailAm}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onDismissGroup(group.dismissSignature)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer whitespace-nowrap"
                          title="እነዚህ የተለያዩ ሰዎች ከሆኑ ከዚህ ዝርዝር ውስጥ አውጣ"
                        >
                          <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                          <span>የተለያዩ ሰዎች ናቸው</span>
                        </button>

                        {onResolveDuplicates && (
                          <button
                            type="button"
                            onClick={() => handleMergeGroup(group)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            <GitMerge className="w-3.5 h-3.5" />
                            <span>አዋህድና አንዱን አስቀምጥ</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Side-by-side Member Comparison Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[780px] text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 bg-white">
                            <th className="py-2 px-3 w-28">ዋና መዝገብ</th>
                            <th className="py-2 px-3">መለያ ኮድ</th>
                            <th className="py-2 px-3">ሙሉ ስም</th>
                            <th className="py-2 px-3">ጾታ / ዕድሜ</th>
                            <th className="py-2 px-3">ቻፕል</th>
                            <th className="py-2 px-3">ስልክ</th>
                            <th className="py-2 px-3">ወላጅ / መኖሪያ / ዘርፍ</th>
                            <th className="py-2 px-3 text-right">እርምጃ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {group.members.map((m) => {
                            const isPrimary = m.id === selectedPrimaryId;
                            const sectorCount = Array.isArray(m.linkedSectorRecords)
                              ? m.linkedSectorRecords.length
                              : 0;
                            const completeness = scoreMemberCompleteness(m);

                            return (
                              <tr
                                key={`${group.groupKey}_m_${m.id}`}
                                className={
                                  isPrimary
                                    ? 'bg-blue-50/50'
                                    : 'hover:bg-slate-50/80'
                                }
                              >
                                <td className="py-2.5 px-3">
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-slate-800 whitespace-nowrap">
                                    <input
                                      type="radio"
                                      name={`primary_${group.groupKey}`}
                                      checked={isPrimary}
                                      onChange={() =>
                                        setSelectedPrimaryByGroup((prev) => ({
                                          ...prev,
                                          [group.groupKey]: m.id
                                        }))
                                      }
                                      className="w-3.5 h-3.5 text-blue-900 cursor-pointer"
                                    />
                                    <span className={isPrimary ? 'text-blue-900' : 'text-slate-600'}>
                                      {isPrimary ? 'ይቀመጥ (ዋና)' : 'ይዋሃድ'}
                                    </span>
                                  </label>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums text-slate-800 whitespace-nowrap">
                                  {m.memberCode || '-'}
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-2">
                                    <PersonAvatarBadge
                                      name={m.name}
                                      gender={m.gender}
                                      photoDataUrl={m.photoDataUrl}
                                      photoStorageKey={m.photoStorageKey}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="font-extrabold text-slate-900 truncate max-w-[200px]">
                                        {m.name}
                                      </div>
                                      {(() => {
                                        const famCtx = familyByMemberId.get(m.id);
                                        if (!famCtx) return null;
                                        return famCtx.isHead ? (
                                          <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded mt-0.5">
                                            <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                                            <span>
                                              የራሱ ቤተሰብ አባወራ ({famCtx.fam.members.length} አባላት)
                                            </span>
                                          </div>
                                        ) : (
                                          <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded mt-0.5">
                                            <Home className="w-3 h-3 text-rose-600 shrink-0" />
                                            <span>
                                              በ«{famCtx.fam.headName}» ቤት ({m.relationToHead || 'አባል'})
                                            </span>
                                          </div>
                                        );
                                      })()}
                                      <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                                        ሙላት {completeness} · {m.sheetName || 'ዋና ቋት'}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 tabular-nums text-slate-700 whitespace-nowrap">
                                  {m.gender || '-'} ·{' '}
                                  {m.age !== undefined && m.age !== null && m.age !== ''
                                    ? `${m.age} ዓመት`
                                    : '-'}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                                  {mapToOfficialChapel(m.chapel || '')}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums text-slate-700 whitespace-nowrap">
                                  {m.phone || '-'}
                                </td>
                                <td className="py-2.5 px-3 text-[11px] text-slate-600">
                                  <div className="truncate max-w-[210px]">
                                    {[
                                      m.parentName ? `ወላጅ: ${m.parentName}` : '',
                                      m.residence || '',
                                      sectorCount > 0 ? `${sectorCount} ዘርፍ` : ''
                                    ]
                                      .filter(Boolean)
                                      .join(' · ') || '-'}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    {onViewMemberProfile && (
                                      <button
                                        type="button"
                                        onClick={() => onViewMemberProfile(m.id)}
                                        className="p-1.5 rounded-lg text-slate-600 hover:text-blue-900 hover:bg-blue-50 cursor-pointer"
                                        title="ሙሉ መረጃ እይ"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {onEditMember && (
                                      <button
                                        type="button"
                                        onClick={() => onEditMember(m)}
                                        className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-900 hover:bg-indigo-50 cursor-pointer"
                                        title="መረጃ አስተካክል"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {onDeleteSingleMember &&
                                      (confirmDeleteId === m.id ? (
                                        <span className="inline-flex items-center gap-1 ml-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              onDeleteSingleMember(m.id);
                                              setConfirmDeleteId(null);
                                              showFeedback(`✓ "${m.name}" ከመዝገቡ ተሰርዟል።`);
                                            }}
                                            className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                                          >
                                            አዎ አጥፋ
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(null)}
                                            className="p-1 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
                                            title="ሰርዝ"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(m.id)}
                                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                          title="ይህን ቅጂ ብቻ አጥፋ"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      ))}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}

              {filteredGroups.length > visibleLimit && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + 30)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer tabular-nums"
                  >
                    ተጨማሪ ቡድኖችን አሳይ ({visibleGroups.length} / {filteredGroups.length})
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 px-5 py-3 flex items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
          <span className="flex items-center gap-1.5">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              «አዋህድና አንዱን አስቀምጥ» ሲጫኑ ስልክ፣ የዘርፍ ተሳትፎ እና ሌሎች መረጃዎች ሳይጠፉ ወደ ዋናው መዝገብ ይጠቃለላሉ።
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            ዝጋ
          </button>
        </div>
      </div>
    </div>
  );
};
