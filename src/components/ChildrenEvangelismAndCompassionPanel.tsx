import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Filter,
  Heart,
  HeartHandshake,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X
} from 'lucide-react';
import {
  ChildCompassionRecord,
  ChildCompassionRoleKey,
  ChildEvangelismParticipationRecord,
  ChildEvangelismStatusKey,
  ChurchChild,
  CompassionBeneficiaryRecord,
  EvangelismFiscalMonthKey,
  Student
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { generateUniqueId } from '../utils/idGenerator';
import {
  mapToOfficialChapel,
  normalizeAmharicSearchText
} from '../utils/amharicSearchAndChapel';
import { transliterateAmharicToEnglish } from '../utils/amharicTransliterator';
import {
  EVANGELISM_FISCAL_MONTH_LIST,
  PaymentExportBlankMode
} from '../utils/evangelismPaymentExport';
import {
  CHILD_COMPASSION_ROLE_LABEL_AM,
  CHILD_EVANG_STATUS_LABEL_AM,
  ChildCompassionExportRow,
  ChildCompassionExportTotals,
  ChildEvangelismExportRow,
  ChildEvangelismExportTotals,
  exportChildrenCompassionToExcel,
  exportChildrenCompassionToPdf,
  exportChildrenCompassionToWord,
  exportChildrenEvangelismToExcel,
  exportChildrenEvangelismToPdf,
  exportChildrenEvangelismToWord
} from '../utils/childrenMinistryExport';
import { ExportPhotoButton } from './ExportPhotoButton';

export interface UnifiedChildProfile {
  rowKey: string;
  linkedChildId?: number;
  childCode?: string;
  childName: string;
  normName: string;
  gender: 'ወ' | 'ሴ';
  age?: number | string;
  effectiveAge?: number;
  chapel?: string;
  className?: string;
  parentName?: string;
  phone?: string;
  source: 'registry' | 'sunday_school';
}

const isFemaleGender = (g?: string): boolean => {
  const s = String(g || '').trim().toLowerCase();
  return s === 'ሴ' || s.includes('ሴት') || s === 'f' || s === 'female';
};

const formatPct = (part: number, whole: number): string => {
  if (!whole || whole <= 0) return '0.0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
};

const sumMonths = (monthly?: { [K in EvangelismFiscalMonthKey]?: number }): number => {
  if (!monthly) return 0;
  return EVANGELISM_FISCAL_MONTH_LIST.reduce((acc, m) => {
    const val = Number(monthly[m.key]) || 0;
    return acc + (val > 0 ? val : 0);
  }, 0);
};

interface IndexedChildSearch {
  normName: string;
  normFull: string;
  compactDigits: string;
  rawJoined: string;
}

const buildChildSearchIndex = (c: {
  name?: string;
  code?: string;
  chapel?: string;
  className?: string;
  parentName?: string;
  phone?: string;
}): IndexedChildSearch => {
  const rawJoined = [c.name, c.code, c.chapel, c.className, c.parentName, c.phone]
    .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
    .map((v) => String(v))
    .join(' ');
  return {
    normName: normalizeAmharicSearchText(c.name),
    normFull: normalizeAmharicSearchText(rawJoined),
    compactDigits: rawJoined.replace(/[\s\-().+]/g, ''),
    rawJoined
  };
};

const matchesChildSearch = (query: string, entry: IndexedChildSearch): boolean => {
  const normQuery = normalizeAmharicSearchText(query);
  if (!normQuery) return true;
  const tokens = normQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return true;

  let latinLower: string | null = null;
  return tokens.every((tok) => {
    if (entry.normFull.includes(tok)) return true;
    if (/[a-z]/.test(tok)) {
      if (latinLower === null) {
        latinLower = transliterateAmharicToEnglish(entry.rawJoined).toLowerCase();
      }
      if (latinLower.includes(tok)) return true;
    }
    const tokDigits = tok.replace(/[\s\-().+]/g, '');
    if (tokDigits.length >= 3 && /^\d+$/.test(tokDigits)) {
      const asLocalZero = tokDigits.startsWith('251') ? '0' + tokDigits.slice(3) : tokDigits;
      const asIntl251 = tokDigits.startsWith('0') ? '251' + tokDigits.slice(1) : tokDigits;
      const noLeadZero = tokDigits.startsWith('0') ? tokDigits.slice(1) : tokDigits;
      return (
        entry.compactDigits.includes(tokDigits) ||
        entry.compactDigits.includes(asLocalZero) ||
        entry.compactDigits.includes(asIntl251) ||
        (noLeadZero.length >= 3 && entry.compactDigits.includes(noLeadZero))
      );
    }
    return false;
  });
};

// Portal dropdown so autocomplete is never clipped by scrollable containers
const AnchorDropdownPortal: React.FC<{
  anchorRef: React.RefObject<HTMLElement | null>;
  isOpen: boolean;
  minWidth?: number;
  children: React.ReactNode;
}> = ({ anchorRef, isOpen, minWidth = 300, children }) => {
  const [coords, setCoords] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
  } | null>(null);

  const updatePos = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, minWidth), vw - 24);
    const left = Math.max(12, Math.min(rect.left, vw - width - 12));
    const spaceBelow = vh - rect.bottom;
    const openUp = spaceBelow < 240 && rect.top > 250;
    setCoords(
      openUp
        ? { left, width, bottom: vh - rect.top + 4 }
        : { left, width, top: rect.bottom + 4 }
    );
  }, [anchorRef, minWidth]);

  useEffect(() => {
    if (!isOpen) return;
    updatePos();
    const raf = window.requestAnimationFrame(updatePos);
    window.addEventListener('scroll', updatePos, true);
    window.addEventListener('resize', updatePos);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
    };
  }, [isOpen, updatePos]);

  if (!isOpen || !coords || typeof document === 'undefined') return null;
  return createPortal(
    <div
      style={{
        position: 'fixed',
        left: coords.left,
        width: coords.width,
        top: coords.top,
        bottom: coords.bottom,
        zIndex: 9999
      }}
      className="bg-white border-2 border-cyan-500 rounded-xl shadow-2xl max-h-64 overflow-y-auto"
    >
      {children}
    </div>,
    document.body
  );
};

// Build deduplicated unified Children Roster from Church Children Registry + unlinked Sunday School students
export function useUnifiedChildrenRoster(params: {
  churchChildren: ChurchChild[];
  studentsByClass: { [className: string]: Student[] };
  currentYear: string;
  ageReferenceYear?: number;
}): {
  roster: UnifiedChildProfile[];
  registryCount: number;
  extraSundaySchoolCount: number;
  searchIndexMap: Map<string, IndexedChildSearch>;
  sortedSearchList: { profile: UnifiedChildProfile; index: IndexedChildSearch }[];
} {
  const { churchChildren, studentsByClass, currentYear, ageReferenceYear = 2017 } = params;

  return useMemo(() => {
    const curYearNum = parseInt(currentYear, 10) || ageReferenceYear;
    const delta = Math.max(0, curYearNum - ageReferenceYear);

    const ssByNormName = new Map<string, { student: Student; className: string }>();
    Object.entries(studentsByClass || {}).forEach(([className, list]) => {
      if (!Array.isArray(list)) return;
      list.forEach((st) => {
        const norm = normalizeAmharicSearchText(st?.name);
        if (norm && !ssByNormName.has(norm)) {
          ssByNormName.set(norm, { student: st, className });
        }
      });
    });

    const roster: UnifiedChildProfile[] = [];
    const seenNormNames = new Set<string>();
    const searchIndexMap = new Map<string, IndexedChildSearch>();

    churchChildren.forEach((c) => {
      const nameStr = String(c.name || '').trim();
      if (!nameStr) return;
      const norm = normalizeAmharicSearchText(nameStr);
      if (norm) seenNormNames.add(norm);
      const ssMatch = norm ? ssByNormName.get(norm) : undefined;
      const rawAge = typeof c.age === 'number' ? c.age : parseInt(String(c.age ?? ''), 10);
      const effAge = !isNaN(rawAge) ? rawAge + delta : undefined;
      const chapel = c.chapel ? mapToOfficialChapel(c.chapel) || c.chapel : undefined;

      const profile: UnifiedChildProfile = {
        rowKey: `child-${c.id}`,
        linkedChildId: c.id,
        childCode: c.memberCode,
        childName: nameStr,
        normName: norm,
        gender: isFemaleGender(c.gender) ? 'ሴ' : 'ወ',
        age: c.age,
        effectiveAge: effAge,
        chapel,
        className: ssMatch?.className,
        parentName: c.parentName,
        phone: c.phone,
        source: 'registry'
      };
      roster.push(profile);
      searchIndexMap.set(
        profile.rowKey,
        buildChildSearchIndex({
          name: profile.childName,
          code: profile.childCode,
          chapel: profile.chapel,
          className: profile.className,
          parentName: profile.parentName,
          phone: profile.phone
        })
      );
    });

    let extraSundaySchoolCount = 0;
    Object.entries(studentsByClass || {}).forEach(([className, list]) => {
      if (!Array.isArray(list)) return;
      list.forEach((st) => {
        const nameStr = String(st?.name || '').trim();
        if (!nameStr) return;
        const norm = normalizeAmharicSearchText(nameStr);
        if (norm && seenNormNames.has(norm)) return;
        if (norm) seenNormNames.add(norm);
        extraSundaySchoolCount += 1;

        const rawAge = typeof st.age === 'number' ? st.age : parseInt(String(st.age ?? ''), 10);
        const profile: UnifiedChildProfile = {
          rowKey: `ss-${className}-${st.id}`,
          childName: nameStr,
          normName: norm,
          gender: isFemaleGender(st.gender) ? 'ሴ' : 'ወ',
          age: st.age,
          effectiveAge: !isNaN(rawAge) ? rawAge : undefined,
          className,
          phone: st.phone,
          source: 'sunday_school'
        };
        roster.push(profile);
        searchIndexMap.set(
          profile.rowKey,
          buildChildSearchIndex({
            name: profile.childName,
            className: profile.className,
            phone: profile.phone
          })
        );
      });
    });

    const sortedSearchList = roster
      .map((profile) => ({
        profile,
        index: searchIndexMap.get(profile.rowKey)!
      }))
      .sort((a, b) => a.profile.childName.localeCompare(b.profile.childName, 'am'));

    return {
      roster,
      registryCount: churchChildren.length,
      extraSundaySchoolCount,
      searchIndexMap,
      sortedSearchList
    };
  }, [churchChildren, studentsByClass, currentYear, ageReferenceYear]);
}

// =====================================================================
// PANEL 1: CHILDREN EVANGELISM MEMBERSHIP & PARTICIPATION + COLLECTION
// =====================================================================

interface ChildrenEvangelismPanelProps {
  currentYear: string;
  ageReferenceYear?: number;
  churchChildren: ChurchChild[];
  studentsByClass: { [className: string]: Student[] };
  chapelList: string[];
  classList?: string[];
  records: ChildEvangelismParticipationRecord[];
  onSaveRecords: (next: ChildEvangelismParticipationRecord[]) => void;
  onRegisterNewChild?: (child: Omit<ChurchChild, 'id'>) => void;
}

const EVANG_STATUS_BADGE: Record<ChildEvangelismStatusKey, string> = {
  paying: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  active_unpaid: 'bg-blue-100 text-blue-900 border-blue-300',
  discontinued: 'bg-rose-100 text-rose-900 border-rose-300',
  not_participating: 'bg-slate-100 text-slate-700 border-slate-300'
};

interface ChildBlankNameRowProps {
  rowNumber: number;
  query: string;
  onQueryChange: (val: string) => void;
  sortedSearchList: { profile: UnifiedChildProfile; index: IndexedChildSearch }[];
  selectedChild: UnifiedChildProfile | null;
  onPickChild: (profile: UnifiedChildProfile) => void;
  onClearChild: () => void;
  onSaveEntry: (
    profile: UnifiedChildProfile,
    status: ChildEvangelismStatusKey,
    pledge: number,
    monthly: { [K in EvangelismFiscalMonthKey]?: number }
  ) => void;
}

const ChildEvangBlankNameRow: React.FC<ChildBlankNameRowProps> = memo(
  ({
    rowNumber,
    query,
    onQueryChange,
    sortedSearchList,
    selectedChild,
    onPickChild,
    onClearChild,
    onSaveEntry
  }) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [draftStatus, setDraftStatus] = useState<ChildEvangelismStatusKey>('paying');
    const [draftPledge, setDraftPledge] = useState('');
    const [draftMonthly, setDraftMonthly] = useState<{ [K in EvangelismFiscalMonthKey]?: number }>(
      {}
    );

    const suggestions = useMemo(() => {
      const q = query.trim();
      if (!q) return sortedSearchList.slice(0, 14).map((s) => s.profile);
      const out: UnifiedChildProfile[] = [];
      for (const item of sortedSearchList) {
        if (matchesChildSearch(q, item.index)) {
          out.push(item.profile);
          if (out.length >= 16) break;
        }
      }
      return out;
    }, [query, sortedSearchList]);

    const rowTotal = useMemo(() => sumMonths(draftMonthly), [draftMonthly]);
    const pledgeVal = Math.max(0, parseFloat(draftPledge) || 0);
    const balance = Math.max(0, pledgeVal * 12 - rowTotal);

    return (
      <tr className="hover:bg-amber-50/40 border-b border-slate-200">
        <td className="px-2 py-1.5 text-center font-bold text-slate-500 tabular-nums border-r border-slate-200">
          {rowNumber}
        </td>
        <td className="px-2 py-1.5 min-w-[240px] border-r border-slate-200">
          <div className="relative flex items-center gap-1">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onBlur={() => window.setTimeout(() => setOpen(false), 180)}
              onChange={(e) => {
                onQueryChange(e.target.value);
                setOpen(true);
              }}
              placeholder="የልጁን ስም ከቋት ይጻፉ / ይምረጡ..."
              className="w-full px-2 py-1 text-xs font-bold border border-amber-300 bg-amber-50/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-600"
            />
            {selectedChild && (
              <button
                type="button"
                onClick={onClearChild}
                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                title="አጽዳ"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <AnchorDropdownPortal anchorRef={inputRef} isOpen={open && suggestions.length > 0}>
            <div className="px-3 py-1.5 bg-cyan-50 border-b border-cyan-100 text-[10px] font-extrabold text-cyan-900">
              ከልጆች ቋት ይምረጡ ({sortedSearchList.length.toLocaleString()} ልጆች)
            </div>
            {suggestions.map((child) => (
              <button
                key={child.rowKey}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onPickChild(child);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-cyan-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900 break-words leading-snug">{child.childName}</div>
                  <div className="text-[10px] text-slate-500 break-words leading-snug">
                    {child.gender} · ዕድሜ {child.age ?? '-'} · {child.chapel || child.className || '-'}
                  </div>
                </div>
                {child.childCode && (
                  <span className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                    {child.childCode}
                  </span>
                )}
              </button>
            ))}
          </AnchorDropdownPortal>
        </td>
        <td className="px-2 py-1.5 text-center font-semibold text-slate-700 border-r border-slate-200">
          {selectedChild?.gender || '—'}
        </td>
        <td className="px-2 py-1.5 text-center text-slate-700 border-r border-slate-200 tabular-nums">
          {selectedChild?.age ?? '—'}
        </td>
        <td className="px-2 py-1.5 text-slate-700 border-r border-slate-200 whitespace-nowrap">
          {selectedChild?.chapel || selectedChild?.className || '—'}
        </td>
        <td className="px-1.5 py-1.5 border-r border-slate-200">
          <select
            value={draftStatus}
            onChange={(e) => setDraftStatus(e.target.value as ChildEvangelismStatusKey)}
            disabled={!selectedChild}
            className="px-1.5 py-1 text-[11px] font-bold border border-slate-200 rounded bg-white disabled:opacity-50"
          >
            {(Object.keys(CHILD_EVANG_STATUS_LABEL_AM) as ChildEvangelismStatusKey[]).map((k) => (
              <option key={k} value={k}>
                {CHILD_EVANG_STATUS_LABEL_AM[k]}
              </option>
            ))}
          </select>
        </td>
        <td className="px-1 py-1.5 border-r border-slate-200">
          <input
            type="number"
            min="0"
            disabled={!selectedChild}
            value={draftPledge}
            onChange={(e) => setDraftPledge(e.target.value)}
            placeholder="0"
            className="w-16 px-1.5 py-1 text-right text-xs font-bold border border-blue-200 rounded bg-blue-50/40 tabular-nums disabled:opacity-50"
          />
        </td>
        {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
          <td key={m.key} className="px-0.5 py-1.5 border-r border-slate-200">
            <input
              type="number"
              min="0"
              disabled={!selectedChild}
              value={draftMonthly[m.key] ?? ''}
              onChange={(e) => {
                const v = Math.max(0, parseFloat(e.target.value) || 0);
                setDraftMonthly((prev) => ({ ...prev, [m.key]: v || undefined }));
              }}
              placeholder="·"
              className="w-12 px-1 py-1 text-right text-[11px] border border-slate-200 rounded tabular-nums disabled:opacity-50"
            />
          </td>
        ))}
        <td className="px-2 py-1.5 text-right font-extrabold text-emerald-800 bg-emerald-50/60 border-r border-slate-200 tabular-nums">
          {rowTotal > 0 ? rowTotal.toLocaleString() : '—'}
        </td>
        <td className="px-2 py-1.5 text-right font-bold text-amber-800 border-r border-slate-200 tabular-nums">
          {pledgeVal > 0 ? balance.toLocaleString() : '—'}
        </td>
        <td className="px-2 py-1.5 text-center">
          <button
            type="button"
            disabled={!selectedChild}
            onClick={() => {
              if (!selectedChild) return;
              onSaveEntry(selectedChild, draftStatus, pledgeVal, draftMonthly);
              onClearChild();
              setDraftPledge('');
              setDraftMonthly({});
            }}
            className="px-2 py-1 rounded-lg bg-cyan-700 hover:bg-cyan-600 disabled:opacity-40 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3 h-3" />
            <span>አስቀምጥ</span>
          </button>
        </td>
      </tr>
    );
  }
);

export const ChildrenEvangelismPanel: React.FC<ChildrenEvangelismPanelProps> = ({
  currentYear,
  ageReferenceYear = 2017,
  churchChildren,
  studentsByClass,
  chapelList,
  classList = [],
  records,
  onSaveRecords,
  onRegisterNewChild
}) => {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [chapelFilter, setChapelFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'ወ' | 'ሴ'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ChildEvangelismStatusKey>('all');
  const [viewMode, setViewMode] = useState<'all_children' | 'participating_only' | 'blank_names'>(
    'all_children'
  );
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState<number>(1);
  const [showChapelBreakdown, setShowChapelBreakdown] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [notice, setNotice] = useState('');

  // Interactive Registration Form state ("የወንጌል አገልግሎት ተሳትፎ በልጆች — የመመዝገቢያ ቅጽ")
  const [showEvangForm, setShowEvangForm] = useState(true);
  const [evangEditingRecordId, setEvangEditingRecordId] = useState<number | null>(null);
  const [evangLinkedChildId, setEvangLinkedChildId] = useState<number | undefined>(undefined);
  const [evangChildCode, setEvangChildCode] = useState('');
  const [evangName, setEvangName] = useState('');
  const [evangGender, setEvangGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [evangAge, setEvangAge] = useState('');
  const [evangChapel, setEvangChapel] = useState('');
  const [evangClassName, setEvangClassName] = useState('');
  const [evangParentName, setEvangParentName] = useState('');
  const [evangPhone, setEvangPhone] = useState('');
  const [evangStatus, setEvangStatus] = useState<ChildEvangelismStatusKey>('paying');
  const [evangPledge, setEvangPledge] = useState('');
  const [evangMonthly, setEvangMonthly] = useState<{ [key: string]: string }>({});
  const [evangNotes, setEvangNotes] = useState('');
  const [evangAlsoAddToRegistry, setEvangAlsoAddToRegistry] = useState(true);
  const [showEvangSuggestions, setShowEvangSuggestions] = useState(false);
  const evangNameInputRef = useRef<HTMLInputElement>(null);
  const evangFormRef = useRef<HTMLDivElement>(null);

  // Blank-name picker state per blank row index
  const [blankQueries, setBlankQueries] = useState<Record<number, string>>({});
  const [blankPicked, setBlankPicked] = useState<Record<number, UnifiedChildProfile>>({});

  const summaryRef = useRef<HTMLDivElement>(null);
  const tableCardRef = useRef<HTMLDivElement>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 4000);
  };

  const { roster, registryCount, extraSundaySchoolCount, searchIndexMap, sortedSearchList } =
    useUnifiedChildrenRoster({
      churchChildren,
      studentsByClass,
      currentYear,
      ageReferenceYear
    });

  const yearRecords = useMemo(
    () => (records || []).filter((r) => String(r.year) === String(currentYear)),
    [records, currentYear]
  );

  const recordByChildKey = useMemo(() => {
    const byId = new Map<number, ChildEvangelismParticipationRecord>();
    const byNorm = new Map<string, ChildEvangelismParticipationRecord>();
    yearRecords.forEach((rec) => {
      if (rec.linkedChildId) byId.set(rec.linkedChildId, rec);
      const n = normalizeAmharicSearchText(rec.childName);
      if (n && !byNorm.has(n)) byNorm.set(n, rec);
    });
    return { byId, byNorm };
  }, [yearRecords]);

  // Build 1-to-1 rows sized to all children + any standalone records registered directly via form
  const allChildRows: (ChildEvangelismExportRow & {
    profile: UnifiedChildProfile;
    savedRecord?: ChildEvangelismParticipationRecord;
  })[] = useMemo(() => {
    const matchedRecordIds = new Set<number>();
    const rows: (ChildEvangelismExportRow & {
      profile: UnifiedChildProfile;
      savedRecord?: ChildEvangelismParticipationRecord;
    })[] = roster.map((child) => {
      const saved =
        (child.linkedChildId ? recordByChildKey.byId.get(child.linkedChildId) : undefined) ||
        (child.normName ? recordByChildKey.byNorm.get(child.normName) : undefined);

      if (saved) matchedRecordIds.add(saved.id);

      const monthly = saved?.monthlyPayments || {};
      const totalPaid = sumMonths(monthly);
      const pledgedAmount = Number(saved?.pledgedAmount) || 0;
      const annualPledge = pledgedAmount * 12;
      const balance = Math.max(0, annualPledge - totalPaid);

      // Derive status faithfully; auto-upgrade to 'paying' if payments/pledge exist unless explicitly discontinued
      let status: ChildEvangelismStatusKey = saved?.status || 'not_participating';
      if (!saved?.status && (totalPaid > 0 || pledgedAmount > 0)) {
        status = 'paying';
      }

      return {
        rowKey: child.rowKey,
        childCode: child.childCode,
        childName: child.childName,
        gender: child.gender,
        age: child.age,
        chapel: child.chapel,
        className: child.className,
        parentName: child.parentName,
        phone: child.phone,
        status,
        pledgedAmount,
        monthlyPayments: monthly,
        totalPaid,
        annualPledge,
        balance,
        notes: saved?.notes,
        profile: child,
        savedRecord: saved
      };
    });

    yearRecords.forEach((rec) => {
      if (matchedRecordIds.has(rec.id)) return;
      const monthly = rec.monthlyPayments || {};
      const totalPaid = sumMonths(monthly);
      const pledgedAmount = Number(rec.pledgedAmount) || 0;
      const annualPledge = pledgedAmount * 12;
      const balance = Math.max(0, annualPledge - totalPaid);
      const gender: 'ወ' | 'ሴ' = isFemaleGender(rec.gender) ? 'ሴ' : 'ወ';
      const normName = normalizeAmharicSearchText(rec.childName);
      const profile: UnifiedChildProfile = {
        rowKey: `evang-rec-${rec.id}`,
        linkedChildId: rec.linkedChildId,
        childCode: rec.childCode,
        childName: rec.childName,
        normName,
        gender,
        age: rec.age,
        chapel: rec.chapel,
        className: rec.className,
        parentName: rec.parentName,
        phone: rec.phone,
        source: 'registry'
      };
      rows.unshift({
        rowKey: profile.rowKey,
        childCode: rec.childCode,
        childName: rec.childName,
        gender,
        age: rec.age,
        chapel: rec.chapel,
        className: rec.className,
        parentName: rec.parentName,
        phone: rec.phone,
        status: rec.status || (totalPaid > 0 || pledgedAmount > 0 ? 'paying' : 'not_participating'),
        pledgedAmount,
        monthlyPayments: monthly,
        totalPaid,
        annualPledge,
        balance,
        notes: rec.notes,
        profile,
        savedRecord: rec
      });
    });

    return rows;
  }, [roster, recordByChildKey, yearRecords]);

  // Totals across ALL children (100% of Children Ministry)
  const overallStats = useMemo(() => {
    let totalMale = 0;
    let totalFemale = 0;
    let payingMale = 0;
    let payingFemale = 0;
    let unpaidMale = 0;
    let unpaidFemale = 0;
    let discMale = 0;
    let discFemale = 0;
    let notPartMale = 0;
    let notPartFemale = 0;
    let totalCollected = 0;
    let monthlyPledgeSum = 0;

    allChildRows.forEach((r) => {
      const fem = r.gender === 'ሴ';
      if (fem) totalFemale += 1;
      else totalMale += 1;
      totalCollected += r.totalPaid;
      monthlyPledgeSum += r.pledgedAmount;

      if (r.status === 'paying') {
        if (fem) payingFemale += 1;
        else payingMale += 1;
      } else if (r.status === 'active_unpaid') {
        if (fem) unpaidFemale += 1;
        else unpaidMale += 1;
      } else if (r.status === 'discontinued') {
        if (fem) discFemale += 1;
        else discMale += 1;
      } else {
        if (fem) notPartFemale += 1;
        else notPartMale += 1;
      }
    });

    const totalChildren = allChildRows.length;
    const participatingMale = payingMale + unpaidMale;
    const participatingFemale = payingFemale + unpaidFemale;
    const participatingTotal = participatingMale + participatingFemale;

    return {
      totalChildren,
      totalMale,
      totalFemale,
      participatingMale,
      participatingFemale,
      participatingTotal,
      payingMale,
      payingFemale,
      payingTotal: payingMale + payingFemale,
      unpaidMale,
      unpaidFemale,
      unpaidTotal: unpaidMale + unpaidFemale,
      discMale,
      discFemale,
      discTotal: discMale + discFemale,
      notPartMale,
      notPartFemale,
      notPartTotal: notPartMale + notPartFemale,
      totalCollected,
      monthlyPledgeSum
    };
  }, [allChildRows]);

  const chapelBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        chapel: string;
        total: number;
        male: number;
        female: number;
        participating: number;
        paying: number;
        collected: number;
      }
    >();
    chapelList.forEach((ch) =>
      map.set(ch, {
        chapel: ch,
        total: 0,
        male: 0,
        female: 0,
        participating: 0,
        paying: 0,
        collected: 0
      })
    );
    allChildRows.forEach((r) => {
      const ch = r.chapel || 'ቻፕል ያልተገለጸ';
      if (!map.has(ch)) {
        map.set(ch, {
          chapel: ch,
          total: 0,
          male: 0,
          female: 0,
          participating: 0,
          paying: 0,
          collected: 0
        });
      }
      const entry = map.get(ch)!;
      entry.total += 1;
      if (r.gender === 'ሴ') entry.female += 1;
      else entry.male += 1;
      if (r.status === 'paying' || r.status === 'active_unpaid') entry.participating += 1;
      if (r.status === 'paying') entry.paying += 1;
      entry.collected += r.totalPaid;
    });
    return Array.from(map.values()).filter((x) => x.total > 0 || chapelList.includes(x.chapel));
  }, [allChildRows, chapelList]);

  const filteredRows = useMemo(() => {
    return allChildRows.filter((r) => {
      if (viewMode === 'participating_only') {
        if (r.status === 'not_participating' && r.totalPaid === 0 && r.pledgedAmount === 0) {
          return false;
        }
      }
      if (chapelFilter !== 'all') {
        const ch = r.chapel || '';
        if (chapelFilter === '__unassigned__') {
          if (ch) return false;
        } else if (ch !== chapelFilter) {
          return false;
        }
      }
      if (genderFilter !== 'all' && r.gender !== genderFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const idxEntry = searchIndexMap.get(r.rowKey);
        if (idxEntry && !matchesChildSearch(searchQuery, idxEntry)) return false;
      }
      return true;
    });
  }, [
    allChildRows,
    viewMode,
    chapelFilter,
    genderFilter,
    statusFilter,
    searchQuery,
    searchIndexMap
  ]);

  const filteredTotals: ChildEvangelismExportTotals = useMemo(() => {
    const monthlySums = EVANGELISM_FISCAL_MONTH_LIST.reduce(
      (acc, m) => {
        acc[m.key] = 0;
        return acc;
      },
      {} as Record<EvangelismFiscalMonthKey, number>
    );
    let maleCount = 0;
    let femaleCount = 0;
    let participatingCount = 0;
    let payingCount = 0;
    let discontinuedCount = 0;
    let notParticipatingCount = 0;
    let monthlyPledgeSum = 0;
    let annualPledgeSum = 0;
    let totalCollected = 0;

    filteredRows.forEach((r) => {
      if (r.gender === 'ሴ') femaleCount += 1;
      else maleCount += 1;
      if (r.status === 'paying') {
        participatingCount += 1;
        payingCount += 1;
      } else if (r.status === 'active_unpaid') {
        participatingCount += 1;
      } else if (r.status === 'discontinued') {
        discontinuedCount += 1;
      } else {
        notParticipatingCount += 1;
      }
      monthlyPledgeSum += r.pledgedAmount;
      annualPledgeSum += r.annualPledge;
      totalCollected += r.totalPaid;
      EVANGELISM_FISCAL_MONTH_LIST.forEach((m) => {
        const v = Number(r.monthlyPayments?.[m.key]) || 0;
        if (v > 0) monthlySums[m.key] += v;
      });
    });

    return {
      count: filteredRows.length,
      maleCount,
      femaleCount,
      participatingCount,
      payingCount,
      discontinuedCount,
      notParticipatingCount,
      monthlyPledgeSum,
      annualPledgeSum,
      totalCollected,
      monthlySums
    };
  }, [filteredRows]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, chapelFilter, genderFilter, statusFilter, viewMode, pageSize]);

  const effectiveTotalRows = viewMode === 'blank_names' ? roster.length : filteredRows.length;
  const totalPages = pageSize <= 0 ? 1 : Math.max(1, Math.ceil(effectiveTotalRows / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedRows = useMemo(() => {
    if (pageSize <= 0) return filteredRows;
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, pageSize, safePage]);

  const paginatedBlankIndices = useMemo(() => {
    const total = roster.length;
    const start = pageSize <= 0 ? 0 : (safePage - 1) * pageSize;
    const end = pageSize <= 0 ? total : Math.min(total, start + pageSize);
    return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
  }, [roster.length, pageSize, safePage]);

  const upsertChildEvangRecord = useCallback(
    (
      profile: UnifiedChildProfile,
      patch: Partial<ChildEvangelismParticipationRecord>
    ) => {
      const existingList = [...(records || [])];
      const matchIdx = existingList.findIndex(
        (r) =>
          String(r.year) === String(currentYear) &&
          ((profile.linkedChildId && r.linkedChildId === profile.linkedChildId) ||
            (profile.normName &&
              normalizeAmharicSearchText(r.childName) === profile.normName))
      );

      const nowIso = new Date().toISOString();
      if (matchIdx >= 0) {
        const cur = existingList[matchIdx];
        const nextMonthly =
          patch.monthlyPayments !== undefined
            ? patch.monthlyPayments
            : cur.monthlyPayments || {};
        const total = sumMonths(nextMonthly);
        const nextPledge =
          patch.pledgedAmount !== undefined ? patch.pledgedAmount : cur.pledgedAmount;
        let nextStatus = patch.status ?? cur.status;
        if (patch.status === undefined && (total > 0 || nextPledge > 0) && nextStatus === 'not_participating') {
          nextStatus = 'paying';
        }
        existingList[matchIdx] = {
          ...cur,
          ...patch,
          status: nextStatus,
          pledgedAmount: nextPledge,
          monthlyPayments: nextMonthly,
          updatedAt: nowIso
        };
      } else {
        const nextMonthly = patch.monthlyPayments || {};
        const total = sumMonths(nextMonthly);
        const nextPledge = Number(patch.pledgedAmount) || 0;
        const nextStatus: ChildEvangelismStatusKey =
          patch.status || (total > 0 || nextPledge > 0 ? 'paying' : 'not_participating');
        existingList.unshift({
          id: generateUniqueId(),
          year: currentYear,
          linkedChildId: profile.linkedChildId,
          childCode: profile.childCode,
          childName: profile.childName,
          gender: profile.gender,
          age: profile.age,
          chapel: profile.chapel,
          className: profile.className,
          parentName: profile.parentName,
          phone: profile.phone,
          status: nextStatus,
          pledgedAmount: nextPledge,
          monthlyPayments: nextMonthly,
          notes: patch.notes,
          updatedAt: nowIso
        });
      }
      onSaveRecords(existingList);
    },
    [records, currentYear, onSaveRecords]
  );

  const handleBulkStatusMark = (nextStatus: ChildEvangelismStatusKey) => {
    if (filteredRows.length === 0) return;
    const nowIso = new Date().toISOString();
    const existingList = [...(records || [])];
    const indexById = new Map<number, number>();
    const indexByNorm = new Map<string, number>();
    existingList.forEach((r, idx) => {
      if (String(r.year) !== String(currentYear)) return;
      if (r.linkedChildId) indexById.set(r.linkedChildId, idx);
      const n = normalizeAmharicSearchText(r.childName);
      if (n && !indexByNorm.has(n)) indexByNorm.set(n, idx);
    });

    filteredRows.forEach((row) => {
      const p = row.profile;
      const foundIdx =
        (p.linkedChildId ? indexById.get(p.linkedChildId) : undefined) ??
        (p.normName ? indexByNorm.get(p.normName) : undefined);
      if (foundIdx !== undefined) {
        existingList[foundIdx] = {
          ...existingList[foundIdx],
          status: nextStatus,
          updatedAt: nowIso
        };
      } else {
        existingList.push({
          id: generateUniqueId(),
          year: currentYear,
          linkedChildId: p.linkedChildId,
          childCode: p.childCode,
          childName: p.childName,
          gender: p.gender,
          age: p.age,
          chapel: p.chapel,
          className: p.className,
          parentName: p.parentName,
          phone: p.phone,
          status: nextStatus,
          pledgedAmount: 0,
          monthlyPayments: {},
          updatedAt: nowIso
        });
      }
    });

    onSaveRecords(existingList);
    showNotice(
      t(
        `✓ ${filteredRows.length} ልጆች ሁኔታ ወደ "${CHILD_EVANG_STATUS_LABEL_AM[nextStatus]}" ተቀይሯል!`,
        `Updated ${filteredRows.length} children status!`
      )
    );
  };

  const filterSummaryLabel = [
    chapelFilter !== 'all' ? chapelFilter : '',
    genderFilter !== 'all' ? (genderFilter === 'ወ' ? 'ወንድ' : 'ሴት') : '',
    statusFilter !== 'all' ? CHILD_EVANG_STATUS_LABEL_AM[statusFilter] : ''
  ]
    .filter(Boolean)
    .join(' · ');

  const handleExport = async (
    format: 'excel' | 'word' | 'pdf',
    blankMode: PaymentExportBlankMode
  ) => {
    const exportRows = viewMode === 'blank_names' ? allChildRows : filteredRows;
    const exportTotals = viewMode === 'blank_names' ? {
      count: roster.length,
      maleCount: overallStats.totalMale,
      femaleCount: overallStats.totalFemale,
      participatingCount: overallStats.participatingTotal,
      payingCount: overallStats.payingTotal,
      discontinuedCount: overallStats.discTotal,
      notParticipatingCount: overallStats.notPartTotal,
      monthlyPledgeSum: overallStats.monthlyPledgeSum,
      annualPledgeSum: overallStats.monthlyPledgeSum * 12,
      totalCollected: overallStats.totalCollected,
      monthlySums: filteredTotals.monthlySums
    } : filteredTotals;

    if (format === 'excel') {
      exportChildrenEvangelismToExcel({
        rows: exportRows,
        currentYear,
        totals: exportTotals,
        filterLabel: filterSummaryLabel || undefined,
        blankMode,
        blankRowCount: roster.length
      });
      return;
    }
    if (format === 'word') {
      exportChildrenEvangelismToWord({
        rows: exportRows,
        currentYear,
        totals: exportTotals,
        filterLabel: filterSummaryLabel || undefined,
        blankMode,
        blankRowCount: roster.length
      });
      return;
    }
    try {
      setIsExportingPdf(true);
      await exportChildrenEvangelismToPdf({
        rows: exportRows,
        currentYear,
        totals: exportTotals,
        filterLabel: filterSummaryLabel || undefined,
        blankMode,
        blankRowCount: roster.length,
        onProgress: (cur, tot) => setPdfProgress(`ገጽ ${cur}/${tot}`)
      });
    } finally {
      setIsExportingPdf(false);
      setPdfProgress('');
    }
  };

  // Registration Form helpers for Children Evangelism
  const evangFormSuggestions = useMemo(() => {
    const q = evangName.trim();
    if (!q) return sortedSearchList.slice(0, 16).map((s) => s.profile);
    const out: UnifiedChildProfile[] = [];
    for (const item of sortedSearchList) {
      if (matchesChildSearch(q, item.index)) {
        out.push(item.profile);
        if (out.length >= 18) break;
      }
    }
    return out;
  }, [evangName, sortedSearchList]);

  const evangFormPledgeNum = Math.max(0, parseFloat(evangPledge) || 0);
  const evangFormMonthlyObj = useMemo(() => {
    const obj: { [K in EvangelismFiscalMonthKey]?: number } = {};
    EVANGELISM_FISCAL_MONTH_LIST.forEach((m) => {
      const val = Math.max(0, parseFloat(evangMonthly[m.key] || '') || 0);
      if (val > 0) obj[m.key] = val;
    });
    return obj;
  }, [evangMonthly]);
  const evangFormTotalPaid = useMemo(() => sumMonths(evangFormMonthlyObj), [evangFormMonthlyObj]);
  const evangFormAnnualPledge = evangFormPledgeNum * 12;

  const resetEvangForm = () => {
    setEvangEditingRecordId(null);
    setEvangLinkedChildId(undefined);
    setEvangChildCode('');
    setEvangName('');
    setEvangGender('ወ');
    setEvangAge('');
    setEvangChapel('');
    setEvangClassName('');
    setEvangParentName('');
    setEvangPhone('');
    setEvangStatus('paying');
    setEvangPledge('');
    setEvangMonthly({});
    setEvangNotes('');
    setEvangAlsoAddToRegistry(true);
  };

  const populateEvangFormFromProfile = (child: UnifiedChildProfile) => {
    const existing =
      (child.linkedChildId ? recordByChildKey.byId.get(child.linkedChildId) : undefined) ||
      (child.normName ? recordByChildKey.byNorm.get(child.normName) : undefined);

    setEvangEditingRecordId(existing ? existing.id : null);
    setEvangLinkedChildId(child.linkedChildId);
    setEvangChildCode(child.childCode || '');
    setEvangName(child.childName);
    setEvangGender(child.gender);
    setEvangAge(child.age !== undefined && child.age !== null ? String(child.age) : '');
    setEvangChapel(child.chapel || '');
    setEvangClassName(child.className || '');
    setEvangParentName(child.parentName || '');
    setEvangPhone(child.phone || '');
    setEvangNotes(existing?.notes || '');
    setEvangPledge(existing?.pledgedAmount ? String(existing.pledgedAmount) : '');

    const monthStrings: { [key: string]: string } = {};
    EVANGELISM_FISCAL_MONTH_LIST.forEach((m) => {
      const val = existing?.monthlyPayments?.[m.key];
      if (val && val > 0) monthStrings[m.key] = String(val);
    });
    setEvangMonthly(monthStrings);

    if (existing?.status && existing.status !== 'not_participating') {
      setEvangStatus(existing.status);
    } else {
      setEvangStatus('paying');
    }
    setShowEvangSuggestions(false);
  };

  const loadEvangRowIntoForm = (
    row: ChildEvangelismExportRow & {
      profile: UnifiedChildProfile;
      savedRecord?: ChildEvangelismParticipationRecord;
    }
  ) => {
    populateEvangFormFromProfile(row.profile);
    if (row.savedRecord) {
      setEvangEditingRecordId(row.savedRecord.id);
      setEvangStatus(row.status === 'not_participating' ? 'paying' : row.status);
    }
    setShowEvangForm(true);
    window.setTimeout(() => {
      evangFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSubmitEvangForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = evangName.trim();
    if (!cleanName) {
      showNotice(t('እባክዎ የልጁን ሙሉ ስም ያስገቡ!', 'Please enter child full name!'));
      return;
    }

    const norm = normalizeAmharicSearchText(cleanName);
    const rosterMatch =
      (evangLinkedChildId
        ? roster.find((r) => r.linkedChildId === evangLinkedChildId)
        : undefined) ||
      roster.find((r) => r.normName === norm);

    const parsedAge = evangAge.trim() ? (isNaN(Number(evangAge)) ? evangAge.trim() : Number(evangAge)) : undefined;

    if (!rosterMatch && evangAlsoAddToRegistry && onRegisterNewChild) {
      onRegisterNewChild({
        name: cleanName,
        gender: evangGender,
        age: parsedAge !== undefined ? parsedAge : 7,
        chapel: evangChapel || chapelList[0] || '',
        parentName: evangParentName.trim() || undefined,
        phone: evangPhone.trim() || undefined,
        residence: 'ብርብር ከተማ',
        notes: 'በወንጌል አገልግሎት ተሳትፎ መመዝገቢያ ቅጽ የተመዘገበ',
        registeredDate: new Date().toISOString().split('T')[0]
      });
    }

    const profile: UnifiedChildProfile = rosterMatch || {
      rowKey: `manual-${Date.now()}`,
      linkedChildId: evangLinkedChildId,
      childCode: evangChildCode || undefined,
      childName: cleanName,
      normName: norm,
      gender: evangGender,
      age: parsedAge,
      chapel: evangChapel || undefined,
      className: evangClassName || undefined,
      parentName: evangParentName.trim() || undefined,
      phone: evangPhone.trim() || undefined,
      source: 'registry'
    };

    upsertChildEvangRecord(profile, {
      childName: cleanName,
      gender: evangGender,
      age: parsedAge,
      chapel: evangChapel || profile.chapel,
      className: evangClassName || profile.className,
      parentName: evangParentName.trim() || profile.parentName,
      phone: evangPhone.trim() || profile.phone,
      status: evangStatus,
      pledgedAmount: evangFormPledgeNum,
      monthlyPayments: evangFormMonthlyObj,
      notes: evangNotes.trim() || undefined
    });

    showNotice(
      t(
        `✓ «${cleanName}» በወንጌል አገልግሎት ተሳትፎ በልጆች ቅጽ በተሳካ ሁኔታ ተመዝግቧል!`,
        `✓ Registered "${cleanName}" in Children Evangelism Participation!`
      )
    );
    resetEvangForm();
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-cyan-950 via-teal-900 to-slate-900 text-white rounded-2xl p-5 sm:p-6 border border-cyan-800/60 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-cyan-400/20 border border-cyan-300/35 text-cyan-200 text-[11px] font-extrabold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {t(
                  `በልጆች ቁጥር ልክ (${roster.length.toLocaleString()} ልጆች)`,
                  `Sized to Children Count (${roster.length.toLocaleString()})`
                )}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              {t(
                'የወንጌል አገልግሎት በልጆች አባልነት ተሳትፎ እና ክፍያ መሰብሰቢያ',
                'Evangelism Ministry — Children Membership Participation & Collection'
              )}
            </h3>
            <p className="text-xs text-cyan-100/90 max-w-3xl leading-relaxed">
              {t(
                `በልጆች ቋት (${registryCount.toLocaleString()}) እና በሰንበት ትምህርት ቤት (${extraSundaySchoolCount.toLocaleString()} ተጨማሪ) በተመዘገቡ ጠቅላላ ${roster.length.toLocaleString()} ልጆች ልክ የወንጌል ተሳትፎ ሁኔታን፣ ቃል የተገባንና ከሐምሌ እስከ ሰኔ ወርሃዊ መዋጮን ያስተዳድሩ።`,
                `Automatically sized 1-to-1 to all ${roster.length.toLocaleString()} registered children (${registryCount} in Children Registry + ${extraSundaySchoolCount} Sunday School only). Track membership participation, pledges, and Hamle–Sene monthly contributions.`
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowChapelBreakdown((v) => !v)}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showChapelBreakdown ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>{t('በቻፕል ስርጭት አሳይ', 'Chapel Breakdown')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Gender & Percentage Summary Table + Cards */}
      <div ref={summaryRef} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              {t(
                `የልጆች የወንጌል አገልግሎት ተሳትፎ ማጠቃለያ (${currentYear} ዓ/ም)`,
                `Children Evangelism Participation Summary (${currentYear} E.C.)`
              )}
            </h4>
            <p className="text-[11px] text-slate-500">
              {t(
                `ጠቅላላ ልጆች፦ ${overallStats.totalChildren.toLocaleString()} (ወንድ ${overallStats.totalMale} · ሴት ${overallStats.totalFemale}) | ጠቅላላ የተሰበሰበ፦ ${overallStats.totalCollected.toLocaleString()} ብር`,
                `Total Children: ${overallStats.totalChildren.toLocaleString()} | Collected: ${overallStats.totalCollected.toLocaleString()} ETB`
              )}
            </p>
          </div>
          <ExportPhotoButton
            targetRef={summaryRef}
            fileName={`የልጆች_ወንጌል_ተሳትፎ_ማጠቃለያ_${currentYear}`}
            variant="secondary"
            compact
            labelAm="በፎቶ (PNG)"
            labelEn="Photo (PNG)"
          />
        </div>

        {/* 5 KPI Boxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 border-slate-200 hover:border-slate-400'
            }`}
          >
            <div className="text-[11px] font-bold opacity-80 flex items-center justify-between">
              <span>ጠቅላላ ልጆች (100%)</span>
              <Users className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.totalChildren.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              ወ: {overallStats.totalMale} · ሴ: {overallStats.totalFemale}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('paying')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              statusFilter === 'paying'
                ? 'bg-emerald-800 text-white border-emerald-800'
                : 'bg-emerald-50 border-emerald-200 hover:border-emerald-400 text-emerald-950'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>እየተሳተፉና እየከፈሉ</span>
              <Wallet className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.payingTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.payingTotal, overallStats.totalChildren)} · ወ:{' '}
              {overallStats.payingMale} · ሴ: {overallStats.payingFemale}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('active_unpaid')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              statusFilter === 'active_unpaid'
                ? 'bg-blue-800 text-white border-blue-800'
                : 'bg-blue-50 border-blue-200 hover:border-blue-400 text-blue-950'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>አባል (በተሳትፎ ላይ)</span>
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.unpaidTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.unpaidTotal, overallStats.totalChildren)} · ወ:{' '}
              {overallStats.unpaidMale} · ሴ: {overallStats.unpaidFemale}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('discontinued')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              statusFilter === 'discontinued'
                ? 'bg-rose-800 text-white border-rose-800'
                : 'bg-rose-50 border-rose-200 hover:border-rose-400 text-rose-950'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>ተሳትፎ ያቋረጡ</span>
              <RotateCcw className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.discTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.discTotal, overallStats.totalChildren)} · ወ:{' '}
              {overallStats.discMale} · ሴ: {overallStats.discFemale}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('not_participating')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              statusFilter === 'not_participating'
                ? 'bg-slate-700 text-white border-slate-700'
                : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-900'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>ገና ያልተሳተፉ</span>
              <Coins className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.notPartTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.notPartTotal, overallStats.totalChildren)} · ወ:{' '}
              {overallStats.notPartMale} · ሴ: {overallStats.notPartFemale}
            </div>
          </button>
        </div>

        {/* Summary Table M/F/Total/% */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200">
                <th className="py-2.5 px-3 text-left">የተሳትፎ መለኪያ ምድብ</th>
                <th className="py-2.5 px-3 text-center">ወንድ</th>
                <th className="py-2.5 px-3 text-center">ሴት</th>
                <th className="py-2.5 px-3 text-center">ጠቅላላ</th>
                <th className="py-2.5 px-3 text-center">ከጠቅላላ ልጆች (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              <tr className="bg-slate-50 font-extrabold text-slate-900">
                <td className="py-2 px-3">ጠቅላላ በልጆች አገልግሎት የተመዘገቡ ልጆች</td>
                <td className="py-2 px-3 text-center">{overallStats.totalMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.totalFemale}</td>
                <td className="py-2 px-3 text-center">{overallStats.totalChildren}</td>
                <td className="py-2 px-3 text-center">100.0%</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-emerald-900">
                  በወንጌል አገልግሎት እየተሳተፉና እየከፈሉ ያሉ ልጆች
                </td>
                <td className="py-2 px-3 text-center">{overallStats.payingMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.payingFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.payingTotal}</td>
                <td className="py-2 px-3 text-center font-bold text-emerald-800">
                  {formatPct(overallStats.payingTotal, overallStats.totalChildren)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-blue-900">
                  የወንጌል አገልግሎት አባል የሆኑ (ክፍያ ያልጀመሩ)
                </td>
                <td className="py-2 px-3 text-center">{overallStats.unpaidMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.unpaidFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.unpaidTotal}</td>
                <td className="py-2 px-3 text-center font-bold text-blue-800">
                  {formatPct(overallStats.unpaidTotal, overallStats.totalChildren)}
                </td>
              </tr>
              <tr className="bg-cyan-50/40 font-extrabold text-cyan-950">
                <td className="py-2 px-3">ጠቅላላ በወንጌል አገልግሎት በልጆች አባልነት ተሳታፊዎች (ድምር)</td>
                <td className="py-2 px-3 text-center">{overallStats.participatingMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.participatingFemale}</td>
                <td className="py-2 px-3 text-center">{overallStats.participatingTotal}</td>
                <td className="py-2 px-3 text-center text-cyan-900">
                  {formatPct(overallStats.participatingTotal, overallStats.totalChildren)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-rose-800">ተሳትፎ / ክፍያ ያቋረጡ ልጆች</td>
                <td className="py-2 px-3 text-center">{overallStats.discMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.discFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.discTotal}</td>
                <td className="py-2 px-3 text-center font-bold text-rose-800">
                  {formatPct(overallStats.discTotal, overallStats.totalChildren)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-slate-600">በወንጌል አገልግሎት ገና ያልተሳተፉ ልጆች</td>
                <td className="py-2 px-3 text-center">{overallStats.notPartMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.notPartFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.notPartTotal}</td>
                <td className="py-2 px-3 text-center">
                  {formatPct(overallStats.notPartTotal, overallStats.totalChildren)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Optional Chapel Breakdown */}
        {showChapelBreakdown && (
          <div className="overflow-x-auto border border-cyan-200 rounded-xl bg-cyan-50/20">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-cyan-900 text-white font-bold">
                  <th className="py-2 px-3 text-left">ቻፕል</th>
                  <th className="py-2 px-3 text-center">ጠቅላላ ልጆች</th>
                  <th className="py-2 px-3 text-center">ወ / ሴ</th>
                  <th className="py-2 px-3 text-center">ተሳታፊ ልጆች</th>
                  <th className="py-2 px-3 text-center">እየከፈሉ</th>
                  <th className="py-2 px-3 text-right">የተሰበሰበ (ብር)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums">
                {chapelBreakdown.map((ch) => (
                  <tr key={ch.chapel} className="hover:bg-white">
                    <td className="py-1.5 px-3 font-bold text-slate-900">{ch.chapel}</td>
                    <td className="py-1.5 px-3 text-center font-bold">{ch.total}</td>
                    <td className="py-1.5 px-3 text-center text-slate-600">
                      {ch.male} / {ch.female}
                    </td>
                    <td className="py-1.5 px-3 text-center font-bold text-cyan-800">
                      {ch.participating} ({formatPct(ch.participating, ch.total)})
                    </td>
                    <td className="py-1.5 px-3 text-center text-emerald-700 font-bold">
                      {ch.paying}
                    </td>
                    <td className="py-1.5 px-3 text-right font-extrabold text-slate-900">
                      {ch.collected.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Mode Switcher, Filters & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('all_children')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'all_children'
                  ? 'bg-cyan-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ሁሉም ልጆች ({roster.length.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('participating_only')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'participating_only'
                  ? 'bg-emerald-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ተሳታፊ / የከፈሉ ({overallStats.participatingTotal.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('blank_names')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'blank_names'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100'
              }`}
            >
              ስም መጻፊያ ቦታ ባዶ ({roster.length.toLocaleString()})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleExport('excel', viewMode === 'blank_names' ? 'full_blank' : 'none')
              }
              className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleExport('word', viewMode === 'blank_names' ? 'full_blank' : 'none')
              }
              className="px-2.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Word</span>
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() =>
                handleExport('pdf', viewMode === 'blank_names' ? 'full_blank' : 'none')
              }
              className="px-2.5 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? pdfProgress || 'PDF...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf', 'amounts_only')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              title="በልጆች ስም የተዘጋጀ ባዶ የመሰብሰቢያ ቅጽ PDF አውርድ"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ባዶ ቅጽ PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('word', 'full_blank')}
              className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>ስም ባዶ Word</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>አትም</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        {viewMode !== 'blank_names' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="የልጅ ስም፣ ኮድ፣ ወላጅ ወይም ስልክ ፈልግ..."
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-600"
              />
            </div>

            <div className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
              <Filter className="w-3.5 h-3.5" />
            </div>

            <select
              value={chapelFilter}
              onChange={(e) => setChapelFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-white"
            >
              <option value="all">ሁሉም ቻፕሎች</option>
              {chapelList.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
              <option value="__unassigned__">ቻፕል ያልተገለጸ</option>
            </select>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as 'all' | 'ወ' | 'ሴ')}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-white"
            >
              <option value="all">ሁሉም ጾታ</option>
              <option value="ወ">ወንድ (ወ)</option>
              <option value="ሴ">ሴት (ሴ)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ChildEvangelismStatusKey)
              }
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-white"
            >
              <option value="all">ሁሉም የተሳትፎ ሁኔታ</option>
              {(Object.keys(CHILD_EVANG_STATUS_LABEL_AM) as ChildEvangelismStatusKey[]).map(
                (k) => (
                  <option key={k} value={k}>
                    {CHILD_EVANG_STATUS_LABEL_AM[k]}
                  </option>
                )
              )}
            </select>

            {filteredRows.length > 0 && (
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBulkStatusMark('active_unpaid')}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-[11px] font-extrabold cursor-pointer"
                >
                  የተጣሩትን ({filteredRows.length}) አባል/ተሳታፊ አድርግ
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Ledger Table */}
      <div ref={tableCardRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {viewMode === 'blank_names'
                ? `ባዶ የመመዝገቢያ ቅጽ — ስም መጻፊያ ቦታ ባዶ (${roster.length.toLocaleString()} ልጆች ልክ)`
                : `የልጆች የወንጌል አገልግሎት ተሳትፎ እና ክፍያ ሰንጠረዥ (${filteredRows.length.toLocaleString()} / ${roster.length.toLocaleString()} ልጆች)`}
            </h4>
            <p className="text-[11px] text-slate-500">
              {viewMode === 'blank_names'
                ? 'በማንኛውም ስም መጻፊያ ሳጥን ላይ ስም ሲጽፉ ከዋናው የልጆች ቋት ስሞችን እያመጣ ያስመርጣል።'
                : 'ሁሉም የቤተክርስቲያን ልጆች በተ.ቁ ተዘርዝረዋል፤ የተሳትፎ ሁኔታ፣ ቃል ብር እና ከሐምሌ እስከ ሰኔ ወርሃዊ ክፍያዎችን በቀጥታ መሙላት ይችላሉ።'}
            </p>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2 py-1 border border-slate-200 rounded-lg text-xs font-bold bg-white"
            >
              <option value={50}>50 በገጽ</option>
              <option value={100}>100 በገጽ</option>
              <option value={250}>250 በገጽ</option>
              <option value={0}>ሁሉም ({effectiveTotalRows})</option>
            </select>
            <ExportPhotoButton
              targetRef={tableCardRef}
              fileName={`የልጆች_ወንጌል_ሰንጠረዥ_${currentYear}`}
              variant="secondary"
              compact
              labelAm="በፎቶ"
              labelEn="Photo"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold">
                <th className="py-2.5 px-2 text-center border-r border-slate-200 w-10">ተ.ቁ</th>
                <th className="py-2.5 px-2 text-left border-r border-slate-200 min-w-[190px]">
                  የልጅ ሙሉ ስም
                </th>
                <th className="py-2.5 px-2 text-center border-r border-slate-200 w-10">ጾታ</th>
                <th className="py-2.5 px-2 text-center border-r border-slate-200 w-12">ዕድሜ</th>
                <th className="py-2.5 px-2 text-left border-r border-slate-200 min-w-[110px]">
                  ቻፕል / ክፍል
                </th>
                <th className="py-2.5 px-2 text-left border-r border-slate-200 min-w-[140px]">
                  የተሳትፎ ሁኔታ
                </th>
                <th className="py-2.5 px-2 text-right border-r border-slate-200 bg-blue-50 text-blue-950 w-20">
                  ቃል ብር
                </th>
                {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
                  <th
                    key={m.key}
                    className="py-2.5 px-1.5 text-center border-r border-slate-200 min-w-[54px]"
                  >
                    {m.shortAm}
                  </th>
                ))}
                <th className="py-2.5 px-2 text-right border-r border-slate-200 bg-emerald-50 text-emerald-950 w-20">
                  ጠቅላላ
                </th>
                <th className="py-2.5 px-2 text-right border-r border-slate-200 w-20">ቀሪ</th>
                {viewMode === 'blank_names' ? (
                  <th className="py-2.5 px-2 text-center w-20">አስቀምጥ</th>
                ) : (
                  <th className="py-2.5 px-2 text-center w-16 print:hidden">ቅጽ</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {viewMode === 'blank_names' ? (
                roster.length === 0 ? (
                  <tr>
                    <td colSpan={22} className="py-10 text-center text-slate-400">
                      በልጆች ቋት ውስጥ የተመዘገበ ልጅ የለም።
                    </td>
                  </tr>
                ) : (
                  paginatedBlankIndices.map((idx) => (
                    <ChildEvangBlankNameRow
                      key={`blank-${idx}`}
                      rowNumber={idx + 1}
                      query={blankQueries[idx] ?? ''}
                      onQueryChange={(val) =>
                        setBlankQueries((prev) => ({ ...prev, [idx]: val }))
                      }
                      sortedSearchList={sortedSearchList}
                      selectedChild={blankPicked[idx] || null}
                      onPickChild={(child) => {
                        setBlankPicked((prev) => ({ ...prev, [idx]: child }));
                        setBlankQueries((prev) => ({ ...prev, [idx]: child.childName }));
                      }}
                      onClearChild={() => {
                        setBlankPicked((prev) => {
                          const next = { ...prev };
                          delete next[idx];
                          return next;
                        });
                        setBlankQueries((prev) => ({ ...prev, [idx]: '' }));
                      }}
                      onSaveEntry={(profile, status, pledge, monthly) => {
                        upsertChildEvangRecord(profile, {
                          status,
                          pledgedAmount: pledge,
                          monthlyPayments: monthly
                        });
                        showNotice(`✓ ለ${profile.childName} የወንጌል ተሳትፎ መረጃ ተቀምጧል!`);
                      }}
                    />
                  ))
                )
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={21} className="py-10 text-center text-slate-400">
                    ምንም ልጅ አልተገኘም።
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row, localIdx) => {
                  const rowNum =
                    pageSize <= 0 ? localIdx + 1 : (safePage - 1) * pageSize + localIdx + 1;
                  return (
                    <tr key={row.rowKey} className="hover:bg-slate-50/80">
                      <td className="px-2 py-1.5 text-center text-slate-400 font-bold tabular-nums border-r border-slate-100">
                        {rowNum}
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-100">
                        <div className="font-bold text-slate-900">{row.childName}</div>
                        <div className="text-[10px] text-slate-500 flex flex-wrap gap-1.5">
                          {row.childCode && <span className="font-mono">{row.childCode}</span>}
                          {row.parentName && <span>· ወላጅ: {row.parentName}</span>}
                        </div>
                      </td>
                      <td className="px-2 py-1.5 text-center font-bold text-slate-700 border-r border-slate-100">
                        {row.gender}
                      </td>
                      <td className="px-2 py-1.5 text-center text-slate-700 tabular-nums border-r border-slate-100">
                        {row.age ?? '—'}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700 border-r border-slate-100 whitespace-nowrap">
                        <div>{row.chapel || '—'}</div>
                        {row.className && (
                          <div className="text-[10px] text-cyan-800 font-semibold">
                            {row.className}
                          </div>
                        )}
                      </td>
                      <td className="px-1.5 py-1.5 border-r border-slate-100">
                        <select
                          value={row.status}
                          onChange={(e) =>
                            upsertChildEvangRecord(row.profile, {
                              status: e.target.value as ChildEvangelismStatusKey
                            })
                          }
                          className={`w-full px-1.5 py-1 rounded-lg text-[11px] font-bold border ${
                            EVANG_STATUS_BADGE[row.status]
                          }`}
                        >
                          {(
                            Object.keys(CHILD_EVANG_STATUS_LABEL_AM) as ChildEvangelismStatusKey[]
                          ).map((k) => (
                            <option key={k} value={k}>
                              {CHILD_EVANG_STATUS_LABEL_AM[k]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1 py-1.5 border-r border-slate-100 bg-blue-50/30">
                        <input
                          type="number"
                          min="0"
                          value={row.pledgedAmount || ''}
                          onChange={(e) =>
                            upsertChildEvangRecord(row.profile, {
                              pledgedAmount: Math.max(0, parseFloat(e.target.value) || 0)
                            })
                          }
                          placeholder="0"
                          className="w-16 px-1.5 py-1 text-right text-xs font-bold text-blue-900 border border-blue-200 rounded bg-white tabular-nums"
                        />
                      </td>
                      {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
                        <td key={m.key} className="px-0.5 py-1.5 border-r border-slate-100">
                          <input
                            type="number"
                            min="0"
                            value={row.monthlyPayments?.[m.key] ?? ''}
                            onChange={(e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              upsertChildEvangRecord(row.profile, {
                                monthlyPayments: {
                                  ...(row.monthlyPayments || {}),
                                  [m.key]: val > 0 ? val : undefined
                                }
                              });
                            }}
                            placeholder="·"
                            className="w-12 px-1 py-1 text-right text-[11px] border border-slate-200 rounded bg-white focus:border-cyan-600 tabular-nums"
                          />
                        </td>
                      ))}
                      <td className="px-2 py-1.5 text-right font-extrabold text-emerald-800 bg-emerald-50/50 border-r border-slate-100 tabular-nums">
                        {row.totalPaid > 0 ? row.totalPaid.toLocaleString() : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-right font-bold text-amber-800 border-r border-slate-100 tabular-nums">
                        {row.annualPledge > 0 ? row.balance.toLocaleString() : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => loadEvangRowIntoForm(row)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-900 text-[10px] font-extrabold cursor-pointer"
                          title={t('በመመዝገቢያ ቅጽ ውስጥ አስተካክል', 'Edit in Registration Form')}
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{t('ቅጽ', 'Form')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {viewMode !== 'blank_names' && filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-900 text-white font-extrabold tabular-nums">
                  <td colSpan={2} className="py-2.5 px-3">
                    ጠቅላላ ድምር ({filteredTotals.count} ልጆች)
                  </td>
                  <td colSpan={3} className="py-2.5 px-2 text-center text-slate-200">
                    ወ:{filteredTotals.maleCount} / ሴ:{filteredTotals.femaleCount}
                  </td>
                  <td className="py-2.5 px-2 text-center text-cyan-200">
                    ተሳታፊ: {filteredTotals.participatingCount}
                  </td>
                  <td className="py-2.5 px-2 text-right text-blue-200">
                    {filteredTotals.monthlyPledgeSum.toLocaleString()}
                  </td>
                  {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
                    <td key={m.key} className="py-2.5 px-1 text-right">
                      {filteredTotals.monthlySums[m.key] > 0
                        ? filteredTotals.monthlySums[m.key].toLocaleString()
                        : '0'}
                    </td>
                  ))}
                  <td className="py-2.5 px-2 text-right text-emerald-300">
                    {filteredTotals.totalCollected.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-2 text-right text-amber-300">
                    {Math.max(
                      0,
                      filteredTotals.annualPledgeSum - filteredTotals.totalCollected
                    ).toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Pagination Controls */}
        {pageSize > 0 && totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
            <span className="font-semibold text-slate-600 tabular-nums">
              ገጽ {safePage} / {totalPages} (ጠቅላላ {effectiveTotalRows.toLocaleString()} ልጆች)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>ቀዳሚ</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>ቀጣይ</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// =====================================================================
// PANEL 2: CHILDREN LOVE & COMPASSION (የፍቅርና ርኅራሄ በልጆች ቁጥር ልክ)
// =====================================================================

interface ChildrenCompassionPanelProps {
  currentYear: string;
  ageReferenceYear?: number;
  churchChildren: ChurchChild[];
  studentsByClass: { [className: string]: Student[] };
  chapelList: string[];
  classList?: string[];
  records: ChildCompassionRecord[];
  onSaveRecords: (next: ChildCompassionRecord[]) => void;
  onSyncChildBeneficiariesToLoveCompassion?: (beneficiaries: CompassionBeneficiaryRecord[]) => number;
  onRegisterNewChild?: (child: Omit<ChurchChild, 'id'>) => void;
}

const COMPASSION_AID_CATEGORIES: string[] = [
  'የትምህርት ቁሳቁስ',
  'አልባሳትና ጫማ',
  'የምግብና ስነ-ምግብ ድጋፍ',
  'የህክምና ድጋፍ',
  'ወላጅ አልባ ልጆች ድጋፍ',
  'የበዓል ስጦታ',
  'ገንዘብ ልግስና',
  'ሌላ'
];

const COMPASSION_ROLE_BADGE: Record<ChildCompassionRoleKey, string> = {
  supporter: 'bg-blue-100 text-blue-900 border-blue-300',
  permanent_beneficiary: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  temporary_beneficiary: 'bg-amber-100 text-amber-900 border-amber-300',
  unassigned: 'bg-slate-100 text-slate-700 border-slate-300'
};

const ChildCompassionBlankRow: React.FC<{
  rowNumber: number;
  query: string;
  onQueryChange: (val: string) => void;
  sortedSearchList: { profile: UnifiedChildProfile; index: IndexedChildSearch }[];
  selectedChild: UnifiedChildProfile | null;
  onPickChild: (child: UnifiedChildProfile) => void;
  onClearChild: () => void;
  onSaveEntry: (
    profile: UnifiedChildProfile,
    role: ChildCompassionRoleKey,
    aidCategory: string,
    amount: number,
    monthly: { [K in EvangelismFiscalMonthKey]?: number }
  ) => void;
}> = memo(
  ({
    rowNumber,
    query,
    onQueryChange,
    sortedSearchList,
    selectedChild,
    onPickChild,
    onClearChild,
    onSaveEntry
  }) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [role, setRole] = useState<ChildCompassionRoleKey>('supporter');
    const [aidCategory, setAidCategory] = useState<string>(COMPASSION_AID_CATEGORIES[0]);
    const [amount, setAmount] = useState('');
    const [monthly, setMonthly] = useState<{ [K in EvangelismFiscalMonthKey]?: number }>({});

    const suggestions = useMemo(() => {
      const q = query.trim();
      if (!q) return sortedSearchList.slice(0, 14).map((s) => s.profile);
      const out: UnifiedChildProfile[] = [];
      for (const item of sortedSearchList) {
        if (matchesChildSearch(q, item.index)) {
          out.push(item.profile);
          if (out.length >= 16) break;
        }
      }
      return out;
    }, [query, sortedSearchList]);

    const sumM = useMemo(() => sumMonths(monthly), [monthly]);
    const amtNum = Math.max(0, parseFloat(amount) || 0);
    const totalAnnual = sumM > 0 ? sumM : amtNum;

    return (
      <tr className="hover:bg-rose-50/30 border-b border-slate-200">
        <td className="px-2 py-1.5 text-center font-bold text-slate-500 tabular-nums border-r border-slate-200">
          {rowNumber}
        </td>
        <td className="px-2 py-1.5 min-w-[230px] border-r border-slate-200">
          <div className="relative flex items-center gap-1">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onBlur={() => window.setTimeout(() => setOpen(false), 180)}
              onChange={(e) => {
                onQueryChange(e.target.value);
                setOpen(true);
              }}
              placeholder="የልጁን ስም ከቋት ይጻፉ / ይምረጡ..."
              className="w-full px-2 py-1 text-xs font-bold border border-rose-300 bg-rose-50/20 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-600"
            />
            {selectedChild && (
              <button
                type="button"
                onClick={onClearChild}
                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <AnchorDropdownPortal anchorRef={inputRef} isOpen={open && suggestions.length > 0}>
            <div className="px-3 py-1.5 bg-rose-50 border-b border-rose-100 text-[10px] font-extrabold text-rose-900">
              ከልጆች ቋት ይምረጡ ({sortedSearchList.length.toLocaleString()} ልጆች)
            </div>
            {suggestions.map((child) => (
              <button
                key={child.rowKey}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onPickChild(child);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-rose-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900 break-words leading-snug">{child.childName}</div>
                  <div className="text-[10px] text-slate-500 break-words leading-snug">
                    {child.gender} · ዕድሜ {child.age ?? '-'} · {child.chapel || child.className || '-'}
                  </div>
                </div>
                {child.childCode && (
                  <span className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                    {child.childCode}
                  </span>
                )}
              </button>
            ))}
          </AnchorDropdownPortal>
        </td>
        <td className="px-2 py-1.5 text-center font-semibold text-slate-700 border-r border-slate-200">
          {selectedChild?.gender || '—'}
        </td>
        <td className="px-2 py-1.5 text-center text-slate-700 border-r border-slate-200 tabular-nums">
          {selectedChild?.age ?? '—'}
        </td>
        <td className="px-2 py-1.5 text-slate-700 border-r border-slate-200 whitespace-nowrap">
          {selectedChild?.chapel || selectedChild?.className || '—'}
        </td>
        <td className="px-1.5 py-1.5 border-r border-slate-200">
          <select
            value={role}
            disabled={!selectedChild}
            onChange={(e) => setRole(e.target.value as ChildCompassionRoleKey)}
            className="px-1.5 py-1 text-[11px] font-bold border border-slate-200 rounded bg-white disabled:opacity-50"
          >
            {(Object.keys(CHILD_COMPASSION_ROLE_LABEL_AM) as ChildCompassionRoleKey[]).map(
              (k) => (
                <option key={k} value={k}>
                  {CHILD_COMPASSION_ROLE_LABEL_AM[k]}
                </option>
              )
            )}
          </select>
        </td>
        <td className="px-1.5 py-1.5 border-r border-slate-200">
          <select
            value={aidCategory}
            disabled={!selectedChild}
            onChange={(e) => setAidCategory(e.target.value)}
            className="px-1.5 py-1 text-[11px] font-bold border border-slate-200 rounded bg-white disabled:opacity-50"
          >
            {COMPASSION_AID_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </td>
        <td className="px-1 py-1.5 border-r border-slate-200">
          <input
            type="number"
            min="0"
            disabled={!selectedChild}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="w-16 px-1.5 py-1 text-right text-xs font-bold border border-rose-200 rounded bg-rose-50/40 tabular-nums disabled:opacity-50"
          />
        </td>
        {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
          <td key={m.key} className="px-0.5 py-1.5 border-r border-slate-200">
            <input
              type="number"
              min="0"
              disabled={!selectedChild}
              value={monthly[m.key] ?? ''}
              onChange={(e) => {
                const v = Math.max(0, parseFloat(e.target.value) || 0);
                setMonthly((prev) => ({ ...prev, [m.key]: v || undefined }));
              }}
              placeholder="·"
              className="w-12 px-1 py-1 text-right text-[11px] border border-slate-200 rounded tabular-nums disabled:opacity-50"
            />
          </td>
        ))}
        <td className="px-2 py-1.5 text-right font-extrabold text-emerald-800 bg-emerald-50/60 border-r border-slate-200 tabular-nums">
          {totalAnnual > 0 ? totalAnnual.toLocaleString() : '—'}
        </td>
        <td className="px-2 py-1.5 text-center">
          <button
            type="button"
            disabled={!selectedChild}
            onClick={() => {
              if (!selectedChild) return;
              onSaveEntry(selectedChild, role, aidCategory, amtNum, monthly);
              onClearChild();
              setAmount('');
              setMonthly({});
            }}
            className="px-2 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 disabled:opacity-40 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3 h-3" />
            <span>አስቀምጥ</span>
          </button>
        </td>
      </tr>
    );
  }
);

export const ChildrenCompassionPanel: React.FC<ChildrenCompassionPanelProps> = ({
  currentYear,
  ageReferenceYear = 2017,
  churchChildren,
  studentsByClass,
  chapelList,
  classList = [],
  records,
  onSaveRecords,
  onSyncChildBeneficiariesToLoveCompassion,
  onRegisterNewChild
}) => {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [chapelFilter, setChapelFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'ወ' | 'ሴ'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | ChildCompassionRoleKey>('all');
  const [viewMode, setViewMode] = useState<'all_children' | 'active_only' | 'blank_names'>(
    'all_children'
  );
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState<number>(1);
  const [showChapelBreakdown, setShowChapelBreakdown] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [notice, setNotice] = useState('');

  // Interactive Registration Form state ("የፍቅር አገልግሎት በልጆች — የመመዝገቢያ ቅጽ")
  const [showCompForm, setShowCompForm] = useState(true);
  const [compEditingRecordId, setCompEditingRecordId] = useState<number | null>(null);
  const [compLinkedChildId, setCompLinkedChildId] = useState<number | undefined>(undefined);
  const [compChildCode, setCompChildCode] = useState('');
  const [compName, setCompName] = useState('');
  const [compGender, setCompGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [compAge, setCompAge] = useState('');
  const [compChapel, setCompChapel] = useState('');
  const [compClassName, setCompClassName] = useState('');
  const [compParentName, setCompParentName] = useState('');
  const [compPhone, setCompPhone] = useState('');
  const [compRole, setCompRole] = useState<ChildCompassionRoleKey>('supporter');
  const [compAidCategory, setCompAidCategory] = useState<string>(COMPASSION_AID_CATEGORIES[0]);
  const [compAmount, setCompAmount] = useState('');
  const [compStatus, setCompStatus] = useState('ንቁ ተሳታፊ');
  const [compMonthly, setCompMonthly] = useState<{ [key: string]: string }>({});
  const [compNotes, setCompNotes] = useState('');
  const [compAlsoAddToRegistry, setCompAlsoAddToRegistry] = useState(true);
  const [showCompSuggestions, setShowCompSuggestions] = useState(false);
  const compNameInputRef = useRef<HTMLInputElement>(null);
  const compFormRef = useRef<HTMLDivElement>(null);

  const [blankQueries, setBlankQueries] = useState<Record<number, string>>({});
  const [blankPicked, setBlankPicked] = useState<Record<number, UnifiedChildProfile>>({});

  const summaryRef = useRef<HTMLDivElement>(null);
  const tableCardRef = useRef<HTMLDivElement>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 4500);
  };

  const { roster, registryCount, extraSundaySchoolCount, searchIndexMap, sortedSearchList } =
    useUnifiedChildrenRoster({
      churchChildren,
      studentsByClass,
      currentYear,
      ageReferenceYear
    });

  const yearRecords = useMemo(
    () => (records || []).filter((r) => String(r.year) === String(currentYear)),
    [records, currentYear]
  );

  const recordByChildKey = useMemo(() => {
    const byId = new Map<number, ChildCompassionRecord>();
    const byNorm = new Map<string, ChildCompassionRecord>();
    yearRecords.forEach((rec) => {
      if (rec.linkedChildId) byId.set(rec.linkedChildId, rec);
      const n = normalizeAmharicSearchText(rec.childName);
      if (n && !byNorm.has(n)) byNorm.set(n, rec);
    });
    return { byId, byNorm };
  }, [yearRecords]);

  // 1-to-1 rows sized to ALL children + any standalone records registered directly via form
  const allChildRows: (ChildCompassionExportRow & {
    profile: UnifiedChildProfile;
    savedRecord?: ChildCompassionRecord;
  })[] = useMemo(() => {
    const matchedRecordIds = new Set<number>();
    const rows: (ChildCompassionExportRow & {
      profile: UnifiedChildProfile;
      savedRecord?: ChildCompassionRecord;
    })[] = roster.map((child) => {
      const saved =
        (child.linkedChildId ? recordByChildKey.byId.get(child.linkedChildId) : undefined) ||
        (child.normName ? recordByChildKey.byNorm.get(child.normName) : undefined);

      if (saved) matchedRecordIds.add(saved.id);

      const monthly = saved?.monthlyPayments || {};
      const monthSum = sumMonths(monthly);
      const amount = Number(saved?.amount) || 0;
      const totalAnnualAmount = monthSum > 0 ? monthSum : amount;

      let role: ChildCompassionRoleKey = saved?.role || 'unassigned';
      if (!saved?.role && (amount > 0 || monthSum > 0)) {
        role = 'supporter';
      }

      return {
        rowKey: child.rowKey,
        childCode: child.childCode,
        childName: child.childName,
        gender: child.gender,
        age: child.age,
        chapel: child.chapel,
        className: child.className,
        parentName: child.parentName,
        phone: child.phone,
        role,
        aidCategory: saved?.aidCategory || COMPASSION_AID_CATEGORIES[0],
        amount,
        monthlyPayments: monthly,
        totalAnnualAmount,
        status:
          saved?.status ||
          (role === 'unassigned'
            ? 'ያልተመዘገበ'
            : role === 'supporter'
              ? 'ንቁ ተሳታፊ'
              : 'በድጋፍ ላይ'),
        notes: saved?.notes,
        profile: child,
        savedRecord: saved
      };
    });

    yearRecords.forEach((rec) => {
      if (matchedRecordIds.has(rec.id)) return;
      const monthly = rec.monthlyPayments || {};
      const monthSum = sumMonths(monthly);
      const amount = Number(rec.amount) || 0;
      const totalAnnualAmount = monthSum > 0 ? monthSum : amount;
      const gender: 'ወ' | 'ሴ' = isFemaleGender(rec.gender) ? 'ሴ' : 'ወ';
      const normName = normalizeAmharicSearchText(rec.childName);
      const profile: UnifiedChildProfile = {
        rowKey: `comp-rec-${rec.id}`,
        linkedChildId: rec.linkedChildId,
        childCode: rec.childCode,
        childName: rec.childName,
        normName,
        gender,
        age: rec.age,
        chapel: rec.chapel,
        className: rec.className,
        parentName: rec.parentName,
        phone: rec.phone,
        source: 'registry'
      };
      rows.unshift({
        rowKey: profile.rowKey,
        childCode: rec.childCode,
        childName: rec.childName,
        gender,
        age: rec.age,
        chapel: rec.chapel,
        className: rec.className,
        parentName: rec.parentName,
        phone: rec.phone,
        role: rec.role || 'supporter',
        aidCategory: rec.aidCategory || COMPASSION_AID_CATEGORIES[0],
        amount,
        monthlyPayments: monthly,
        totalAnnualAmount,
        status: rec.status || 'ንቁ ተሳታፊ',
        notes: rec.notes,
        profile,
        savedRecord: rec
      });
    });

    return rows;
  }, [roster, recordByChildKey, yearRecords]);

  const overallStats = useMemo(() => {
    let totalMale = 0;
    let totalFemale = 0;
    let suppMale = 0;
    let suppFemale = 0;
    let permMale = 0;
    let permFemale = 0;
    let tempMale = 0;
    let tempFemale = 0;
    let unassMale = 0;
    let unassFemale = 0;
    let supporterAmountSum = 0;
    let beneficiaryAidSum = 0;
    let totalCollectedOrAid = 0;

    allChildRows.forEach((r) => {
      const fem = r.gender === 'ሴ';
      if (fem) totalFemale += 1;
      else totalMale += 1;
      totalCollectedOrAid += r.totalAnnualAmount;

      if (r.role === 'supporter') {
        if (fem) suppFemale += 1;
        else suppMale += 1;
        supporterAmountSum += r.totalAnnualAmount;
      } else if (r.role === 'permanent_beneficiary') {
        if (fem) permFemale += 1;
        else permMale += 1;
        beneficiaryAidSum += r.totalAnnualAmount;
      } else if (r.role === 'temporary_beneficiary') {
        if (fem) tempFemale += 1;
        else tempMale += 1;
        beneficiaryAidSum += r.totalAnnualAmount;
      } else {
        if (fem) unassFemale += 1;
        else unassMale += 1;
      }
    });

    const totalChildren = allChildRows.length;
    const activeMale = suppMale + permMale + tempMale;
    const activeFemale = suppFemale + permFemale + tempFemale;

    return {
      totalChildren,
      totalMale,
      totalFemale,
      activeMale,
      activeFemale,
      activeTotal: activeMale + activeFemale,
      suppMale,
      suppFemale,
      suppTotal: suppMale + suppFemale,
      permMale,
      permFemale,
      permTotal: permMale + permFemale,
      tempMale,
      tempFemale,
      tempTotal: tempMale + tempFemale,
      unassMale,
      unassFemale,
      unassTotal: unassMale + unassFemale,
      supporterAmountSum,
      beneficiaryAidSum,
      totalCollectedOrAid
    };
  }, [allChildRows]);

  const chapelBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        chapel: string;
        total: number;
        male: number;
        female: number;
        supporters: number;
        beneficiaries: number;
        amountSum: number;
      }
    >();
    chapelList.forEach((ch) =>
      map.set(ch, {
        chapel: ch,
        total: 0,
        male: 0,
        female: 0,
        supporters: 0,
        beneficiaries: 0,
        amountSum: 0
      })
    );
    allChildRows.forEach((r) => {
      const ch = r.chapel || 'ቻፕል ያልተገለጸ';
      if (!map.has(ch)) {
        map.set(ch, {
          chapel: ch,
          total: 0,
          male: 0,
          female: 0,
          supporters: 0,
          beneficiaries: 0,
          amountSum: 0
        });
      }
      const e = map.get(ch)!;
      e.total += 1;
      if (r.gender === 'ሴ') e.female += 1;
      else e.male += 1;
      if (r.role === 'supporter') e.supporters += 1;
      if (r.role === 'permanent_beneficiary' || r.role === 'temporary_beneficiary') {
        e.beneficiaries += 1;
      }
      e.amountSum += r.totalAnnualAmount;
    });
    return Array.from(map.values()).filter((x) => x.total > 0 || chapelList.includes(x.chapel));
  }, [allChildRows, chapelList]);

  const filteredRows = useMemo(() => {
    return allChildRows.filter((r) => {
      if (viewMode === 'active_only' && r.role === 'unassigned' && r.totalAnnualAmount === 0) {
        return false;
      }
      if (chapelFilter !== 'all') {
        const ch = r.chapel || '';
        if (chapelFilter === '__unassigned__') {
          if (ch) return false;
        } else if (ch !== chapelFilter) {
          return false;
        }
      }
      if (genderFilter !== 'all' && r.gender !== genderFilter) return false;
      if (roleFilter !== 'all' && r.role !== roleFilter) return false;
      if (searchQuery.trim()) {
        const idxEntry = searchIndexMap.get(r.rowKey);
        if (idxEntry && !matchesChildSearch(searchQuery, idxEntry)) return false;
      }
      return true;
    });
  }, [allChildRows, viewMode, chapelFilter, genderFilter, roleFilter, searchQuery, searchIndexMap]);

  const filteredTotals: ChildCompassionExportTotals = useMemo(() => {
    const monthlySums = EVANGELISM_FISCAL_MONTH_LIST.reduce(
      (acc, m) => {
        acc[m.key] = 0;
        return acc;
      },
      {} as Record<EvangelismFiscalMonthKey, number>
    );
    let maleCount = 0;
    let femaleCount = 0;
    let supporterCount = 0;
    let permanentBeneficiaryCount = 0;
    let temporaryBeneficiaryCount = 0;
    let unassignedCount = 0;
    let supporterAmountSum = 0;
    let beneficiaryAidSum = 0;
    let totalCollectedOrAid = 0;

    filteredRows.forEach((r) => {
      if (r.gender === 'ሴ') femaleCount += 1;
      else maleCount += 1;
      if (r.role === 'supporter') {
        supporterCount += 1;
        supporterAmountSum += r.amount;
      } else if (r.role === 'permanent_beneficiary') {
        permanentBeneficiaryCount += 1;
        beneficiaryAidSum += r.amount;
      } else if (r.role === 'temporary_beneficiary') {
        temporaryBeneficiaryCount += 1;
        beneficiaryAidSum += r.amount;
      } else {
        unassignedCount += 1;
      }
      totalCollectedOrAid += r.totalAnnualAmount;
      EVANGELISM_FISCAL_MONTH_LIST.forEach((m) => {
        const v = Number(r.monthlyPayments?.[m.key]) || 0;
        if (v > 0) monthlySums[m.key] += v;
      });
    });

    return {
      count: filteredRows.length,
      maleCount,
      femaleCount,
      supporterCount,
      permanentBeneficiaryCount,
      temporaryBeneficiaryCount,
      unassignedCount,
      supporterAmountSum,
      beneficiaryAidSum,
      totalCollectedOrAid,
      monthlySums
    };
  }, [filteredRows]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, chapelFilter, genderFilter, roleFilter, viewMode, pageSize]);

  const effectiveTotalRows = viewMode === 'blank_names' ? roster.length : filteredRows.length;
  const totalPages = pageSize <= 0 ? 1 : Math.max(1, Math.ceil(effectiveTotalRows / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedRows = useMemo(() => {
    if (pageSize <= 0) return filteredRows;
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, pageSize, safePage]);

  const paginatedBlankIndices = useMemo(() => {
    const total = roster.length;
    const start = pageSize <= 0 ? 0 : (safePage - 1) * pageSize;
    const end = pageSize <= 0 ? total : Math.min(total, start + pageSize);
    return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
  }, [roster.length, pageSize, safePage]);

  const upsertChildCompassionRecord = useCallback(
    (profile: UnifiedChildProfile, patch: Partial<ChildCompassionRecord>) => {
      const existingList = [...(records || [])];
      const matchIdx = existingList.findIndex(
        (r) =>
          String(r.year) === String(currentYear) &&
          ((profile.linkedChildId && r.linkedChildId === profile.linkedChildId) ||
            (profile.normName &&
              normalizeAmharicSearchText(r.childName) === profile.normName))
      );

      const nowIso = new Date().toISOString();
      if (matchIdx >= 0) {
        const cur = existingList[matchIdx];
        const nextMonthly =
          patch.monthlyPayments !== undefined
            ? patch.monthlyPayments
            : cur.monthlyPayments || {};
        const mSum = sumMonths(nextMonthly);
        const nextAmt = patch.amount !== undefined ? patch.amount : cur.amount;
        let nextRole = patch.role ?? cur.role;
        if (patch.role === undefined && (mSum > 0 || nextAmt > 0) && nextRole === 'unassigned') {
          nextRole = 'supporter';
        }
        const defaultStatus =
          nextRole === 'unassigned'
            ? 'ያልተመዘገበ'
            : nextRole === 'supporter'
              ? 'ንቁ ተሳታፊ'
              : 'በድጋፍ ላይ';
        existingList[matchIdx] = {
          ...cur,
          ...patch,
          role: nextRole,
          amount: nextAmt,
          monthlyPayments: nextMonthly,
          status: patch.status ?? (cur.role !== nextRole ? defaultStatus : cur.status),
          updatedAt: nowIso
        };
      } else {
        const nextMonthly = patch.monthlyPayments || {};
        const mSum = sumMonths(nextMonthly);
        const nextAmt = Number(patch.amount) || 0;
        const nextRole: ChildCompassionRoleKey =
          patch.role || (mSum > 0 || nextAmt > 0 ? 'supporter' : 'unassigned');
        existingList.unshift({
          id: generateUniqueId(),
          year: currentYear,
          linkedChildId: profile.linkedChildId,
          childCode: profile.childCode,
          childName: profile.childName,
          gender: profile.gender,
          age: profile.age,
          chapel: profile.chapel,
          className: profile.className,
          parentName: profile.parentName,
          phone: profile.phone,
          role: nextRole,
          aidCategory: patch.aidCategory || COMPASSION_AID_CATEGORIES[0],
          amount: nextAmt,
          monthlyPayments: nextMonthly,
          status:
            patch.status ||
            (nextRole === 'unassigned'
              ? 'ያልተመዘገበ'
              : nextRole === 'supporter'
                ? 'ንቁ ተሳታፊ'
                : 'በድጋፍ ላይ'),
          notes: patch.notes,
          updatedAt: nowIso
        });
      }
      onSaveRecords(existingList);
    },
    [records, currentYear, onSaveRecords]
  );

  const handleBulkRoleMark = (nextRole: ChildCompassionRoleKey) => {
    if (filteredRows.length === 0) return;
    const nowIso = new Date().toISOString();
    const existingList = [...(records || [])];
    const indexById = new Map<number, number>();
    const indexByNorm = new Map<string, number>();
    existingList.forEach((r, idx) => {
      if (String(r.year) !== String(currentYear)) return;
      if (r.linkedChildId) indexById.set(r.linkedChildId, idx);
      const n = normalizeAmharicSearchText(r.childName);
      if (n && !indexByNorm.has(n)) indexByNorm.set(n, idx);
    });

    const defStatus =
      nextRole === 'unassigned'
        ? 'ያልተመዘገበ'
        : nextRole === 'supporter'
          ? 'ንቁ ተሳታፊ'
          : 'በድጋፍ ላይ';

    filteredRows.forEach((row) => {
      const p = row.profile;
      const foundIdx =
        (p.linkedChildId ? indexById.get(p.linkedChildId) : undefined) ??
        (p.normName ? indexByNorm.get(p.normName) : undefined);
      if (foundIdx !== undefined) {
        existingList[foundIdx] = {
          ...existingList[foundIdx],
          role: nextRole,
          status: defStatus,
          updatedAt: nowIso
        };
      } else {
        existingList.push({
          id: generateUniqueId(),
          year: currentYear,
          linkedChildId: p.linkedChildId,
          childCode: p.childCode,
          childName: p.childName,
          gender: p.gender,
          age: p.age,
          chapel: p.chapel,
          className: p.className,
          parentName: p.parentName,
          phone: p.phone,
          role: nextRole,
          aidCategory: COMPASSION_AID_CATEGORIES[0],
          amount: 0,
          monthlyPayments: {},
          status: defStatus,
          updatedAt: nowIso
        });
      }
    });
    onSaveRecords(existingList);
    showNotice(
      t(
        `✓ ${filteredRows.length} ልጆች ምድብ ወደ "${CHILD_COMPASSION_ROLE_LABEL_AM[nextRole]}" ተቀይሯል!`,
        `Updated ${filteredRows.length} children compassion role!`
      )
    );
  };

  const handleSyncBeneficiariesToMainDept = () => {
    if (!onSyncChildBeneficiariesToLoveCompassion) return;
    const beneficiaryRows = allChildRows.filter(
      (r) => r.role === 'permanent_beneficiary' || r.role === 'temporary_beneficiary'
    );
    if (beneficiaryRows.length === 0) {
      showNotice(
        'ቋሚ ወይም ጊዜያዊ ተረጂ ተብለው የተመዘገቡ ልጆች የሉም። በመጀመሪያ ከታች በሰንጠረዡ ተረጂ ልጆችን ይምረጡ።'
      );
      return;
    }
    const payload: CompassionBeneficiaryRecord[] = beneficiaryRows.map((r) => ({
      id: generateUniqueId(),
      supportType: r.role === 'permanent_beneficiary' ? 'permanent' : 'temporary',
      name: r.childName,
      gender: r.gender,
      age: r.age,
      phone: r.phone,
      chapel: r.chapel,
      aidCategory: r.aidCategory || 'ወላጅ አልባ ልጆች ድጋፍ',
      monthlyAidAmount: r.amount > 0 ? r.amount : undefined,
      startDate: new Date().toISOString().split('T')[0],
      status: r.status || 'በድጋፍ ላይ',
      notes: `ከልጆች አገልግሎት (${currentYear} ዓ/ም)${r.parentName ? ` · ወላጅ: ${r.parentName}` : ''}${
        r.notes ? ` · ${r.notes}` : ''
      }`
    }));
    const addedCount = onSyncChildBeneficiariesToLoveCompassion(payload);
    showNotice(
      `✓ ${beneficiaryRows.length} ተረጂ ልጆች ተመርምረው ${addedCount} አዲስ ተረጂዎች ወደ ዋናው ፍቅርና ርኅራሄ መዝገብ ተላልፈዋል!`
    );
  };

  const filterSummaryLabel = [
    chapelFilter !== 'all' ? chapelFilter : '',
    genderFilter !== 'all' ? (genderFilter === 'ወ' ? 'ወንድ' : 'ሴት') : '',
    roleFilter !== 'all' ? CHILD_COMPASSION_ROLE_LABEL_AM[roleFilter] : ''
  ]
    .filter(Boolean)
    .join(' · ');

  const handleExport = async (
    format: 'excel' | 'word' | 'pdf',
    blankMode: PaymentExportBlankMode
  ) => {
    const exportRows = viewMode === 'blank_names' ? allChildRows : filteredRows;
    const exportTotals =
      viewMode === 'blank_names'
        ? {
            count: roster.length,
            maleCount: overallStats.totalMale,
            femaleCount: overallStats.totalFemale,
            supporterCount: overallStats.suppTotal,
            permanentBeneficiaryCount: overallStats.permTotal,
            temporaryBeneficiaryCount: overallStats.tempTotal,
            unassignedCount: overallStats.unassTotal,
            supporterAmountSum: overallStats.supporterAmountSum,
            beneficiaryAidSum: overallStats.beneficiaryAidSum,
            totalCollectedOrAid: overallStats.totalCollectedOrAid,
            monthlySums: filteredTotals.monthlySums
          }
        : filteredTotals;

    if (format === 'excel') {
      exportChildrenCompassionToExcel({
        rows: exportRows,
        currentYear,
        totals: exportTotals,
        filterLabel: filterSummaryLabel || undefined,
        blankMode,
        blankRowCount: roster.length
      });
      return;
    }
    if (format === 'word') {
      exportChildrenCompassionToWord({
        rows: exportRows,
        currentYear,
        totals: exportTotals,
        filterLabel: filterSummaryLabel || undefined,
        blankMode,
        blankRowCount: roster.length
      });
      return;
    }
    try {
      setIsExportingPdf(true);
      await exportChildrenCompassionToPdf({
        rows: exportRows,
        currentYear,
        totals: exportTotals,
        filterLabel: filterSummaryLabel || undefined,
        blankMode,
        blankRowCount: roster.length,
        onProgress: (cur, tot) => setPdfProgress(`ገጽ ${cur}/${tot}`)
      });
    } finally {
      setIsExportingPdf(false);
      setPdfProgress('');
    }
  };

  // Registration Form helpers for Children Love & Compassion Service
  const compFormSuggestions = useMemo(() => {
    const q = compName.trim();
    if (!q) return sortedSearchList.slice(0, 16).map((s) => s.profile);
    const out: UnifiedChildProfile[] = [];
    for (const item of sortedSearchList) {
      if (matchesChildSearch(q, item.index)) {
        out.push(item.profile);
        if (out.length >= 18) break;
      }
    }
    return out;
  }, [compName, sortedSearchList]);

  const compFormAmountNum = Math.max(0, parseFloat(compAmount) || 0);
  const compFormMonthlyObj = useMemo(() => {
    const obj: { [K in EvangelismFiscalMonthKey]?: number } = {};
    EVANGELISM_FISCAL_MONTH_LIST.forEach((m) => {
      const val = Math.max(0, parseFloat(compMonthly[m.key] || '') || 0);
      if (val > 0) obj[m.key] = val;
    });
    return obj;
  }, [compMonthly]);
  const compFormMonthSum = useMemo(() => sumMonths(compFormMonthlyObj), [compFormMonthlyObj]);
  const compFormAnnualTotal = compFormMonthSum > 0 ? compFormMonthSum : compFormAmountNum;

  const resetCompForm = () => {
    setCompEditingRecordId(null);
    setCompLinkedChildId(undefined);
    setCompChildCode('');
    setCompName('');
    setCompGender('ወ');
    setCompAge('');
    setCompChapel('');
    setCompClassName('');
    setCompParentName('');
    setCompPhone('');
    setCompRole('supporter');
    setCompAidCategory(COMPASSION_AID_CATEGORIES[0]);
    setCompAmount('');
    setCompStatus('ንቁ ተሳታፊ');
    setCompMonthly({});
    setCompNotes('');
    setCompAlsoAddToRegistry(true);
  };

  const populateCompFormFromProfile = (child: UnifiedChildProfile) => {
    const existing =
      (child.linkedChildId ? recordByChildKey.byId.get(child.linkedChildId) : undefined) ||
      (child.normName ? recordByChildKey.byNorm.get(child.normName) : undefined);

    setCompEditingRecordId(existing ? existing.id : null);
    setCompLinkedChildId(child.linkedChildId);
    setCompChildCode(child.childCode || '');
    setCompName(child.childName);
    setCompGender(child.gender);
    setCompAge(child.age !== undefined && child.age !== null ? String(child.age) : '');
    setCompChapel(child.chapel || '');
    setCompClassName(child.className || '');
    setCompParentName(child.parentName || '');
    setCompPhone(child.phone || '');
    const nextRole =
      existing?.role && existing.role !== 'unassigned' ? existing.role : 'supporter';
    setCompRole(nextRole);
    setCompAidCategory(existing?.aidCategory || COMPASSION_AID_CATEGORIES[0]);
    setCompAmount(existing?.amount ? String(existing.amount) : '');
    setCompStatus(
      existing?.status || (nextRole === 'supporter' ? 'ንቁ ተሳታፊ' : 'በድጋፍ ላይ')
    );
    setCompNotes(existing?.notes || '');

    const monthStrings: { [key: string]: string } = {};
    EVANGELISM_FISCAL_MONTH_LIST.forEach((m) => {
      const val = existing?.monthlyPayments?.[m.key];
      if (val && val > 0) monthStrings[m.key] = String(val);
    });
    setCompMonthly(monthStrings);
    setShowCompSuggestions(false);
  };

  const loadCompRowIntoForm = (
    row: ChildCompassionExportRow & {
      profile: UnifiedChildProfile;
      savedRecord?: ChildCompassionRecord;
    }
  ) => {
    populateCompFormFromProfile(row.profile);
    if (row.savedRecord) {
      setCompEditingRecordId(row.savedRecord.id);
      setCompRole(row.role === 'unassigned' ? 'supporter' : row.role);
    }
    setShowCompForm(true);
    window.setTimeout(() => {
      compFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSubmitCompForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = compName.trim();
    if (!cleanName) {
      showNotice(t('እባክዎ የልጁን ሙሉ ስም ያስገቡ!', 'Please enter child full name!'));
      return;
    }

    const norm = normalizeAmharicSearchText(cleanName);
    const rosterMatch =
      (compLinkedChildId
        ? roster.find((r) => r.linkedChildId === compLinkedChildId)
        : undefined) ||
      roster.find((r) => r.normName === norm);

    const parsedAge = compAge.trim() ? (isNaN(Number(compAge)) ? compAge.trim() : Number(compAge)) : undefined;

    if (!rosterMatch && compAlsoAddToRegistry && onRegisterNewChild) {
      onRegisterNewChild({
        name: cleanName,
        gender: compGender,
        age: parsedAge !== undefined ? parsedAge : 7,
        chapel: compChapel || chapelList[0] || '',
        parentName: compParentName.trim() || undefined,
        phone: compPhone.trim() || undefined,
        residence: 'ብርብር ከተማ',
        notes: 'በፍቅር አገልግሎት በልጆች መመዝገቢያ ቅጽ የተመዘገበ',
        registeredDate: new Date().toISOString().split('T')[0]
      });
    }

    const profile: UnifiedChildProfile = rosterMatch || {
      rowKey: `comp-manual-${Date.now()}`,
      linkedChildId: compLinkedChildId,
      childCode: compChildCode || undefined,
      childName: cleanName,
      normName: norm,
      gender: compGender,
      age: parsedAge,
      chapel: compChapel || undefined,
      className: compClassName || undefined,
      parentName: compParentName.trim() || undefined,
      phone: compPhone.trim() || undefined,
      source: 'registry'
    };

    upsertChildCompassionRecord(profile, {
      childName: cleanName,
      gender: compGender,
      age: parsedAge,
      chapel: compChapel || profile.chapel,
      className: compClassName || profile.className,
      parentName: compParentName.trim() || profile.parentName,
      phone: compPhone.trim() || profile.phone,
      role: compRole,
      aidCategory: compAidCategory,
      amount: compFormAmountNum,
      monthlyPayments: compFormMonthlyObj,
      status: compStatus.trim() || (compRole === 'supporter' ? 'ንቁ ተሳታፊ' : 'በድጋፍ ላይ'),
      notes: compNotes.trim() || undefined
    });

    showNotice(
      t(
        `✓ «${cleanName}» በፍቅር አገልግሎት በልጆች ቅጽ በተሳካ ሁኔታ ተመዝግቧል!`,
        `✓ Registered "${cleanName}" in Children Love & Compassion Service!`
      )
    );
    resetCompForm();
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-rose-900 via-pink-900 to-slate-900 text-white rounded-2xl p-5 sm:p-6 border border-rose-800/60 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-rose-400/20 border border-rose-300/35 text-rose-100 text-[11px] font-extrabold">
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>
                በልጆች ቁጥር ልክ ({roster.length.toLocaleString()} ልጆች)
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              {t(
                'የፍቅር አገልግሎት በልጆች — የርኅራሄና ድጋፍ መዝገብ',
                'Children Love & Compassion Service Registry'
              )}
            </h3>
            <p className="text-xs text-rose-100/90 max-w-3xl leading-relaxed">
              {t(
                `በልጆች ቋት (${registryCount.toLocaleString()}) እና በሰንበት ትምህርት ቤት (${extraSundaySchoolCount.toLocaleString()} ተጨማሪ) በተመዘገቡ ጠቅላላ ${roster.length.toLocaleString()} ልጆች ልክ የርኅራሄና የልግስና ተሳታፊ ልጆችን፣ ቋሚና ጊዜያዊ ተረጂ ልጆችን እና ወርሃዊ ድጋፍን ያስተዳድሩ።`,
                `Sized 1-to-1 to all ${roster.length.toLocaleString()} registered children. Track children practicing giving & compassion as well as permanent/temporary beneficiary children.`
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCompForm((v) => !v);
                if (!showCompForm) {
                  window.setTimeout(
                    () => compFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
                    60
                  );
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{t('የልጅ መመዝገቢያ ቅጽ', 'Registration Form')}</span>
            </button>
            {onSyncChildBeneficiariesToLoveCompassion && (
              <button
                type="button"
                onClick={handleSyncBeneficiariesToMainDept}
                className="px-3 py-2 rounded-xl bg-white text-rose-950 hover:bg-rose-50 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>ተረጂ ልጆችን ወደ ፍቅርና ርኅራሄ አዋህድ</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowChapelBreakdown((v) => !v)}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showChapelBreakdown ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>በቻፕል ስርጭት</span>
            </button>
          </div>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Dedicated Children Love & Compassion Registration Form ("የፍቅር አገልግሎት በልጆች — የመመዝገቢያ ቅጽ") */}
      <section
        ref={compFormRef}
        className="bg-white border-2 border-rose-200 rounded-2xl shadow-xs overflow-hidden print:hidden"
      >
        <div className="px-5 py-3.5 bg-gradient-to-r from-rose-50 via-white to-pink-50 border-b border-rose-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-800 text-white flex items-center justify-center shrink-0">
              <Heart className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {compEditingRecordId
                  ? t(
                      `የልጁን የፍቅር አገልግሎት መረጃ ማስተካከያ (${compName})`,
                      `Update Love & Compassion Record (${compName})`
                    )
                  : t(
                      'የፍቅር አገልግሎት በልጆች — የመመዝገቢያ ቅጽ',
                      'Children Love & Compassion Service — Registration Form'
                    )}
              </h4>
              <p className="text-[11px] text-slate-600">
                {t(
                  'ልጅን ከቋት በመምረጥ ወይም አዲስ በመመዝገብ ምድብ (ለጋሽ / ቋሚ ተረጂ / ጊዜያዊ ተረጂ)፣ የድጋፍ ዘርፍ እና ወርሃዊ መጠን (ሐምሌ–ሰኔ) ያስገቡ።',
                  'Select a child or register a new child, assign supporter/beneficiary role, aid category, and monthly amounts.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {compLinkedChildId !== undefined && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                <UserCheck className="w-3.5 h-3.5" />
                <span>{t('ከልጆች ቋት ተገናኝቷል', 'Linked to Registry')}</span>
                {compChildCode ? ` (${compChildCode})` : ''}
              </span>
            )}
            {(compEditingRecordId !== null || compName || compAmount) && (
              <button
                type="button"
                onClick={resetCompForm}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('ቅጹን አጽዳ', 'Clear Form')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCompForm((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-rose-900 hover:bg-rose-800 text-white text-xs font-extrabold cursor-pointer"
            >
              {showCompForm ? t('ቅጹን እጠፍ', 'Collapse Form') : t('ቅጹን ክፈት', 'Open Form')}
            </button>
          </div>
        </div>

        {showCompForm && (
          <form onSubmit={handleSubmitCompForm} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-xs">
              <div className="sm:col-span-2 lg:col-span-4 relative">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('የልጁ ሙሉ ስም * (ከቋት ይምረጡ ወይም አዲስ ይጻፉ)', 'Child Full Name * (Select or Type New)')}
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={compNameInputRef}
                    type="text"
                    required
                    value={compName}
                    onFocus={() => setShowCompSuggestions(true)}
                    onBlur={() => window.setTimeout(() => setShowCompSuggestions(false), 180)}
                    onChange={(e) => {
                      setCompName(e.target.value);
                      setCompLinkedChildId(undefined);
                      setCompChildCode('');
                      setShowCompSuggestions(true);
                    }}
                    placeholder={t(
                      `የልጁን ስም ይጻፉ... (${roster.length.toLocaleString()} ልጆች)`,
                      'Type child name or pick from list...'
                    )}
                    className="w-full pl-8 pr-8 py-2 border border-rose-300 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-rose-600 bg-white"
                  />
                  {compName && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        resetCompForm();
                        setShowCompSuggestions(true);
                        compNameInputRef.current?.focus();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <AnchorDropdownPortal
                  anchorRef={compNameInputRef}
                  isOpen={showCompSuggestions && compFormSuggestions.length > 0}
                  minWidth={340}
                >
                  <div className="px-3 py-1.5 bg-rose-50 text-[10px] font-extrabold text-rose-900 flex items-center justify-between sticky top-0">
                    <span>{t('ከልጆች ቋት ይምረጡ', 'Select from Children Registry')}</span>
                    <span>{roster.length.toLocaleString()}</span>
                  </div>
                  {compFormSuggestions.map((child) => {
                    const existingRec =
                      (child.linkedChildId ? recordByChildKey.byId.get(child.linkedChildId) : undefined) ||
                      (child.normName ? recordByChildKey.byNorm.get(child.normName) : undefined);
                    return (
                      <button
                        key={child.rowKey}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          populateCompFormFromProfile(child);
                        }}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-rose-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 break-words leading-snug">
                            {child.childName}
                          </div>
                          <div className="text-[10px] text-slate-500 break-words leading-snug">
                            {child.gender === 'ሴ' ? 'ሴት' : 'ወንድ'}
                            {child.age ? ` · ዕድሜ ${child.age}` : ''}
                            {child.chapel ? ` · ${child.chapel}` : ''}
                            {child.className ? ` · ${child.className}` : ''}
                          </div>
                        </div>
                        {existingRec && existingRec.role !== 'unassigned' ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 text-[10px] font-bold shrink-0">
                            {CHILD_COMPASSION_ROLE_LABEL_AM[existingRec.role]}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-bold shrink-0">
                            {t('ምረጥ', 'Select')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </AnchorDropdownPortal>
              </div>

              <div className="lg:col-span-2">
                <label className="block font-extrabold text-slate-700 mb-1">{t('ጾታ', 'Gender')}</label>
                <select
                  value={compGender}
                  onChange={(e) => setCompGender(e.target.value === 'ሴ' ? 'ሴ' : 'ወ')}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-white"
                >
                  <option value="ወ">{t('ወንድ (ወ)', 'Male (ወ)')}</option>
                  <option value="ሴ">{t('ሴት (ሴ)', 'Female (ሴ)')}</option>
                </select>
              </div>

              <div className="lg:col-span-1">
                <label className="block font-extrabold text-slate-700 mb-1">{t('ዕድሜ', 'Age')}</label>
                <input
                  type="text"
                  value={compAge}
                  onChange={(e) => setCompAge(e.target.value)}
                  placeholder="ዕድሜ"
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block font-extrabold text-slate-700 mb-1">{t('ቻፕል', 'Chapel')}</label>
                <select
                  value={compChapel}
                  onChange={(e) => setCompChapel(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-white"
                >
                  <option value="">{t('-- ቻፕል ይምረጡ --', '-- Select Chapel --')}</option>
                  {chapelList.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('የሰንበት ክፍል (አማራጭ)', 'Class (Optional)')}
                </label>
                {classList.length > 0 ? (
                  <select
                    value={compClassName}
                    onChange={(e) => setCompClassName(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-white"
                  >
                    <option value="">{t('-- ክፍል --', '-- Class --')}</option>
                    {classList.map((cl) => (
                      <option key={cl} value={cl}>
                        {cl}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={compClassName}
                    onChange={(e) => setCompClassName(e.target.value)}
                    placeholder="ምሳሌ፦ 1ኛ ክፍል ሀ"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                )}
              </div>

              <div className="lg:col-span-3">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('የወላጅ / አሳዳጊ ስም', 'Parent / Guardian Name')}
                </label>
                <input
                  type="text"
                  value={compParentName}
                  onChange={(e) => setCompParentName(e.target.value)}
                  placeholder={t('የወላጅ ሙሉ ስም...', 'Parent name...')}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block font-extrabold text-slate-700 mb-1">{t('ስልክ ቁጥር', 'Phone')}</label>
                <input
                  type="tel"
                  value={compPhone}
                  onChange={(e) => setCompPhone(e.target.value)}
                  placeholder="09..."
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('የፍቅር አገልግሎት ምድብ', 'Service Role')}
                </label>
                <select
                  value={compRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as ChildCompassionRoleKey;
                    setCompRole(nextRole);
                    setCompStatus(
                      nextRole === 'unassigned'
                        ? 'ያልተመዘገበ'
                        : nextRole === 'supporter'
                          ? 'ንቁ ተሳታፊ'
                          : 'በድጋፍ ላይ'
                    );
                  }}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-white"
                >
                  {(Object.keys(CHILD_COMPASSION_ROLE_LABEL_AM) as ChildCompassionRoleKey[]).map((k) => (
                    <option key={k} value={k}>
                      {CHILD_COMPASSION_ROLE_LABEL_AM[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('የድጋፍ / ልግስና ዘርፍ', 'Aid / Giving Category')}
                </label>
                <select
                  value={compAidCategory}
                  onChange={(e) => setCompAidCategory(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-white"
                >
                  {COMPASSION_AID_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('መጠን (ብር)', 'Amount (Birr)')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={compAmount}
                    onChange={(e) => setCompAmount(e.target.value)}
                    placeholder="0"
                    className="w-full pl-3 pr-10 py-2 border border-rose-300 bg-rose-50/40 rounded-xl font-extrabold text-rose-950 focus:outline-none focus:ring-2 focus:ring-rose-600"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500">
                    ብር
                  </span>
                </div>
              </div>
            </div>

            {/* 12-Month Grid (Hamle to Sene) */}
            <div className="bg-rose-50/40 border border-rose-200/80 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-slate-900">
                  {t(
                    'ከሐምሌ እስከ ሰኔ ወርሃዊ የፍቅርና ርኅራሄ ልግስና / ድጋፍ መሙያ (በብር)',
                    'Monthly Giving / Aid Breakdown Hamle to Sene (ETB)'
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {compFormAmountNum > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next: { [key: string]: string } = { ...compMonthly };
                        EVANGELISM_FISCAL_MONTH_LIST.forEach((m) => {
                          if (!(Number(next[m.key]) > 0)) {
                            next[m.key] = String(compFormAmountNum);
                          }
                        });
                        setCompMonthly(next);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-950 text-[11px] font-extrabold cursor-pointer"
                    >
                      <Heart className="w-3 h-3" />
                      <span>{t('ያልተሞሉ ወራትን በመጠን ሙላ', 'Fill Empty Months with Amount')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCompMonthly({})}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                  >
                    {t('ወራትን አጽዳ', 'Clear Months')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {EVANGELISM_FISCAL_MONTH_LIST.map((m, idx) => {
                  const rawVal = compMonthly[m.key] || '';
                  const isPaid = (Number(rawVal) || 0) > 0;
                  return (
                    <div
                      key={m.key}
                      className={`rounded-xl border p-2 transition-colors ${
                        isPaid ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-extrabold text-slate-800">
                          {idx + 1}. {m.shortAm}
                        </label>
                        {compFormAmountNum > 0 && !isPaid && (
                          <button
                            type="button"
                            onClick={() =>
                              setCompMonthly((prev) => ({
                                ...prev,
                                [m.key]: String(compFormAmountNum)
                              }))
                            }
                            className="text-[10px] font-extrabold text-rose-700 hover:underline cursor-pointer"
                          >
                            +{compFormAmountNum}
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={rawVal}
                        onChange={(e) =>
                          setCompMonthly((prev) => ({ ...prev, [m.key]: e.target.value }))
                        }
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs font-extrabold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-600"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-rose-200/70 text-xs">
                <div className="flex flex-wrap items-center gap-4 font-bold text-slate-700 tabular-nums">
                  <span>
                    {t('ጠቅላላ ዓመታዊ መጠን፦', 'Total Annual Amount:')}{' '}
                    <strong className="text-emerald-800 text-sm">
                      {compFormAnnualTotal.toLocaleString()} {t('ብር', 'ETB')}
                    </strong>
                  </span>
                  {compLinkedChildId === undefined &&
                    compName.trim() !== '' &&
                    !roster.some((r) => r.normName === normalizeAmharicSearchText(compName)) &&
                    onRegisterNewChild && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={compAlsoAddToRegistry}
                          onChange={(e) => setCompAlsoAddToRegistry(e.target.checked)}
                          className="rounded border-rose-400 text-rose-700"
                        />
                        <span>{t('አዲሱን ልጅ በዋናው የልጆች ቋት (0–14) ውስጥም አካትት', 'Also add new child to Children Registry')}</span>
                      </label>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                  <input
                    type="text"
                    value={compNotes}
                    onChange={(e) => setCompNotes(e.target.value)}
                    placeholder={t('ማስታወሻ (አማራጭ)...', 'Optional notes...')}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium min-w-[160px] bg-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {compEditingRecordId
                        ? t('ለውጡን አስቀምጥ', 'Update Record')
                        : t('በፍቅር አገልግሎት መዝግብ', 'Register Love & Compassion')}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* KPIs & Summary Breakdown */}
      <div ref={summaryRef} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              {t(
                `የልጆች የፍቅርና ርኅራሄ ማጠቃለያ ስታቲስቲክስ (${currentYear} ዓ/ም)`,
                `Children Love & Compassion Summary (${currentYear} E.C.)`
              )}
            </h4>
            <p className="text-[11px] text-slate-500">
              ጠቅላላ ልጆች፦ {overallStats.totalChildren.toLocaleString()} (ወንድ{' '}
              {overallStats.totalMale} · ሴት {overallStats.totalFemale}) | ጠቅላላ የድጋፍ/ልግስና መጠን፦{' '}
              {overallStats.totalCollectedOrAid.toLocaleString()} ብር
            </p>
          </div>
          <ExportPhotoButton
            targetRef={summaryRef}
            fileName={`የልጆች_ፍቅርና_ርኅራሄ_ማጠቃለያ_${currentYear}`}
            variant="secondary"
            compact
            labelAm="በፎቶ (PNG)"
            labelEn="Photo (PNG)"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              roleFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 border-slate-200 hover:border-slate-400'
            }`}
          >
            <div className="text-[11px] font-bold opacity-80 flex items-center justify-between">
              <span>ጠቅላላ ልጆች (100%)</span>
              <Users className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.totalChildren.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              ወ: {overallStats.totalMale} · ሴ: {overallStats.totalFemale}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRoleFilter('supporter')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              roleFilter === 'supporter'
                ? 'bg-blue-800 text-white border-blue-800'
                : 'bg-blue-50 border-blue-200 hover:border-blue-400 text-blue-950'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>ድጋፍ ሰጪ / ለጋሽ ልጆች</span>
              <HeartHandshake className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.suppTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.suppTotal, overallStats.totalChildren)} ·{' '}
              {overallStats.supporterAmountSum.toLocaleString()} ብር
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRoleFilter('permanent_beneficiary')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              roleFilter === 'permanent_beneficiary'
                ? 'bg-emerald-800 text-white border-emerald-800'
                : 'bg-emerald-50 border-emerald-200 hover:border-emerald-400 text-emerald-950'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>ቋሚ ተረጂ ልጆች</span>
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.permTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.permTotal, overallStats.totalChildren)} · ወ:{' '}
              {overallStats.permMale} · ሴ: {overallStats.permFemale}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRoleFilter('temporary_beneficiary')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              roleFilter === 'temporary_beneficiary'
                ? 'bg-amber-700 text-white border-amber-700'
                : 'bg-amber-50 border-amber-200 hover:border-amber-400 text-amber-950'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>ጊዜያዊ ተረጂ ልጆች</span>
              <Wallet className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.tempTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.tempTotal, overallStats.totalChildren)} · ወ:{' '}
              {overallStats.tempMale} · ሴ: {overallStats.tempFemale}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRoleFilter('unassigned')}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              roleFilter === 'unassigned'
                ? 'bg-slate-700 text-white border-slate-700'
                : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-900'
            }`}
          >
            <div className="text-[11px] font-bold flex items-center justify-between">
              <span>ገና ያልተመዘገቡ</span>
              <Coins className="w-4 h-4" />
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {overallStats.unassTotal.toLocaleString()}
            </div>
            <div className="text-[11px] opacity-80 tabular-nums">
              {formatPct(overallStats.unassTotal, overallStats.totalChildren)} · ወ:{' '}
              {overallStats.unassMale} · ሴ: {overallStats.unassFemale}
            </div>
          </button>
        </div>

        {/* Gender Breakdown Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-rose-50 text-rose-950 font-extrabold border-b border-rose-200">
                <th className="py-2.5 px-3 text-left">የፍቅርና ርኅራሄ ምድብ</th>
                <th className="py-2.5 px-3 text-center">ወንድ</th>
                <th className="py-2.5 px-3 text-center">ሴት</th>
                <th className="py-2.5 px-3 text-center">ጠቅላላ</th>
                <th className="py-2.5 px-3 text-center">ከጠቅላላ ልጆች (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              <tr className="bg-slate-50 font-extrabold text-slate-900">
                <td className="py-2 px-3">ጠቅላላ በልጆች አገልግሎት የተመዘገቡ ልጆች</td>
                <td className="py-2 px-3 text-center">{overallStats.totalMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.totalFemale}</td>
                <td className="py-2 px-3 text-center">{overallStats.totalChildren}</td>
                <td className="py-2 px-3 text-center">100.0%</td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-blue-900">
                  በልግስናና በርኅራሄ አገልግሎት የሚሳተፉ (ለጋሽ ልጆች)
                </td>
                <td className="py-2 px-3 text-center">{overallStats.suppMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.suppFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.suppTotal}</td>
                <td className="py-2 px-3 text-center font-bold text-blue-800">
                  {formatPct(overallStats.suppTotal, overallStats.totalChildren)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-emerald-900">ቋሚ ድጋፍ የሚያስፈልጋቸው (ቋሚ ተረጂ ልጆች)</td>
                <td className="py-2 px-3 text-center">{overallStats.permMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.permFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.permTotal}</td>
                <td className="py-2 px-3 text-center font-bold text-emerald-800">
                  {formatPct(overallStats.permTotal, overallStats.totalChildren)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-amber-900">ጊዜያዊ ድጋፍ የሚያስፈልጋቸው (ጊዜያዊ ተረጂ ልጆች)</td>
                <td className="py-2 px-3 text-center">{overallStats.tempMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.tempFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.tempTotal}</td>
                <td className="py-2 px-3 text-center font-bold text-amber-800">
                  {formatPct(overallStats.tempTotal, overallStats.totalChildren)}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-slate-600">ገና ያልተመዘገቡ ልጆች</td>
                <td className="py-2 px-3 text-center">{overallStats.unassMale}</td>
                <td className="py-2 px-3 text-center">{overallStats.unassFemale}</td>
                <td className="py-2 px-3 text-center font-extrabold">{overallStats.unassTotal}</td>
                <td className="py-2 px-3 text-center">
                  {formatPct(overallStats.unassTotal, overallStats.totalChildren)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {showChapelBreakdown && (
          <div className="overflow-x-auto border border-rose-200 rounded-xl bg-rose-50/20">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-rose-900 text-white font-bold">
                  <th className="py-2 px-3 text-left">ቻፕል</th>
                  <th className="py-2 px-3 text-center">ጠቅላላ ልጆች</th>
                  <th className="py-2 px-3 text-center">ወ / ሴ</th>
                  <th className="py-2 px-3 text-center">ለጋሽ ልጆች</th>
                  <th className="py-2 px-3 text-center">ተረጂ ልጆች</th>
                  <th className="py-2 px-3 text-right">ጠቅላላ መጠን (ብር)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums">
                {chapelBreakdown.map((ch) => (
                  <tr key={ch.chapel} className="hover:bg-white">
                    <td className="py-1.5 px-3 font-bold text-slate-900">{ch.chapel}</td>
                    <td className="py-1.5 px-3 text-center font-bold">{ch.total}</td>
                    <td className="py-1.5 px-3 text-center text-slate-600">
                      {ch.male} / {ch.female}
                    </td>
                    <td className="py-1.5 px-3 text-center text-blue-800 font-bold">
                      {ch.supporters}
                    </td>
                    <td className="py-1.5 px-3 text-center text-emerald-800 font-bold">
                      {ch.beneficiaries}
                    </td>
                    <td className="py-1.5 px-3 text-right font-extrabold text-slate-900">
                      {ch.amountSum.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Mode Switcher, Filters & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('all_children')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'all_children'
                  ? 'bg-rose-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ሁሉም ልጆች ({roster.length.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('active_only')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'active_only'
                  ? 'bg-blue-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ተሳታፊ / ተረጂ ብቻ ({overallStats.activeTotal.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('blank_names')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'blank_names'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100'
              }`}
            >
              ስም መጻፊያ ቦታ ባዶ ({roster.length.toLocaleString()})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleExport('excel', viewMode === 'blank_names' ? 'full_blank' : 'none')
              }
              className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleExport('word', viewMode === 'blank_names' ? 'full_blank' : 'none')
              }
              className="px-2.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Word</span>
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() =>
                handleExport('pdf', viewMode === 'blank_names' ? 'full_blank' : 'none')
              }
              className="px-2.5 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? pdfProgress || 'PDF...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf', 'amounts_only')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ባዶ ቅጽ PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('word', 'full_blank')}
              className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>ስም ባዶ Word</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>አትም</span>
            </button>
          </div>
        </div>

        {viewMode !== 'blank_names' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="የልጅ ስም፣ ኮድ፣ ወላጅ ወይም ስልክ ፈልግ..."
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-600"
              />
            </div>

            <select
              value={chapelFilter}
              onChange={(e) => setChapelFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-white"
            >
              <option value="all">ሁሉም ቻፕሎች</option>
              {chapelList.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
              <option value="__unassigned__">ቻፕል ያልተገለጸ</option>
            </select>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as 'all' | 'ወ' | 'ሴ')}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-white"
            >
              <option value="all">ሁሉም ጾታ</option>
              <option value="ወ">ወንድ (ወ)</option>
              <option value="ሴ">ሴት (ሴ)</option>
            </select>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | ChildCompassionRoleKey)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-white"
            >
              <option value="all">ሁሉም ምድቦች</option>
              {(Object.keys(CHILD_COMPASSION_ROLE_LABEL_AM) as ChildCompassionRoleKey[]).map(
                (k) => (
                  <option key={k} value={k}>
                    {CHILD_COMPASSION_ROLE_LABEL_AM[k]}
                  </option>
                )
              )}
            </select>

            {filteredRows.length > 0 && (
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBulkRoleMark('supporter')}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-[11px] font-extrabold cursor-pointer"
                >
                  የተጣሩትን ({filteredRows.length}) ለጋሽ/ተሳታፊ አድርግ
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Compassion Ledger Table */}
      <div ref={tableCardRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {viewMode === 'blank_names'
                ? `ባዶ የፍቅርና ርኅራሄ ቅጽ — ስም መጻፊያ ቦታ ባዶ (${roster.length.toLocaleString()} ልጆች ልክ)`
                : `የልጆች ፍቅርና ርኅራሄ መዝገብ (${filteredRows.length.toLocaleString()} / ${roster.length.toLocaleString()} ልጆች)`}
            </h4>
            <p className="text-[11px] text-slate-500">
              {viewMode === 'blank_names'
                ? 'በማንኛውም ስም መጻፊያ ሳጥን ላይ ስም ሲጽፉ ከልጆች ቋት ስሞችን እያመጣ ያስመርጣል።'
                : 'ሁሉም የቤተክርስቲያን ልጆች በተ.ቁ ተዘርዝረዋል፤ ምድብ (ለጋሽ / ቋሚ ተረጂ / ጊዜያዊ ተረጂ)፣ ዘርፍ እና ከሐምሌ እስከ ሰኔ መጠኖችን በቀጥታ ማስገባት ይችላሉ።'}
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2 py-1 border border-slate-200 rounded-lg text-xs font-bold bg-white"
            >
              <option value={50}>50 በገጽ</option>
              <option value={100}>100 በገጽ</option>
              <option value={250}>250 በገጽ</option>
              <option value={0}>ሁሉም ({effectiveTotalRows})</option>
            </select>
            <ExportPhotoButton
              targetRef={tableCardRef}
              fileName={`የልጆች_ፍቅርና_ርኅራሄ_ሰንጠረዥ_${currentYear}`}
              variant="secondary"
              compact
              labelAm="በፎቶ"
              labelEn="Photo"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-rose-50/80 border-b border-rose-200 text-rose-950 font-extrabold">
                <th className="py-2.5 px-2 text-center border-r border-slate-200 w-10">ተ.ቁ</th>
                <th className="py-2.5 px-2 text-left border-r border-slate-200 min-w-[180px]">
                  የልጅ ሙሉ ስም
                </th>
                <th className="py-2.5 px-2 text-center border-r border-slate-200 w-10">ጾታ</th>
                <th className="py-2.5 px-2 text-center border-r border-slate-200 w-12">ዕድሜ</th>
                <th className="py-2.5 px-2 text-left border-r border-slate-200 min-w-[105px]">
                  ቻፕል / ክፍል
                </th>
                <th className="py-2.5 px-2 text-left border-r border-slate-200 min-w-[155px]">
                  የፍቅርና ርኅራሄ ምድብ
                </th>
                <th className="py-2.5 px-2 text-left border-r border-slate-200 min-w-[140px]">
                  የድጋፍ/ልግስና ዘርፍ
                </th>
                <th className="py-2.5 px-2 text-right border-r border-slate-200 bg-rose-100/70 w-20">
                  መጠን (ብር)
                </th>
                {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
                  <th
                    key={m.key}
                    className="py-2.5 px-1.5 text-center border-r border-slate-200 min-w-[54px]"
                  >
                    {m.shortAm}
                  </th>
                ))}
                <th className="py-2.5 px-2 text-right border-r border-slate-200 bg-emerald-50 text-emerald-950 w-20">
                  ጠቅላላ
                </th>
                {viewMode === 'blank_names' ? (
                  <th className="py-2.5 px-2 text-center w-20">አስቀምጥ</th>
                ) : (
                  <th className="py-2.5 px-2 text-center w-16 print:hidden">ቅጽ</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {viewMode === 'blank_names' ? (
                roster.length === 0 ? (
                  <tr>
                    <td colSpan={22} className="py-10 text-center text-slate-400">
                      በልጆች ቋት ውስጥ የተመዘገበ ልጅ የለም።
                    </td>
                  </tr>
                ) : (
                  paginatedBlankIndices.map((idx) => (
                    <ChildCompassionBlankRow
                      key={`cblank-${idx}`}
                      rowNumber={idx + 1}
                      query={blankQueries[idx] ?? ''}
                      onQueryChange={(val) =>
                        setBlankQueries((prev) => ({ ...prev, [idx]: val }))
                      }
                      sortedSearchList={sortedSearchList}
                      selectedChild={blankPicked[idx] || null}
                      onPickChild={(child) => {
                        setBlankPicked((prev) => ({ ...prev, [idx]: child }));
                        setBlankQueries((prev) => ({ ...prev, [idx]: child.childName }));
                      }}
                      onClearChild={() => {
                        setBlankPicked((prev) => {
                          const next = { ...prev };
                          delete next[idx];
                          return next;
                        });
                        setBlankQueries((prev) => ({ ...prev, [idx]: '' }));
                      }}
                      onSaveEntry={(profile, role, aidCategory, amount, monthly) => {
                        upsertChildCompassionRecord(profile, {
                          role,
                          aidCategory,
                          amount,
                          monthlyPayments: monthly
                        });
                        showNotice(`✓ ለ${profile.childName} የፍቅርና ርኅራሄ መረጃ ተቀምጧል!`);
                      }}
                    />
                  ))
                )
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={21} className="py-10 text-center text-slate-400">
                    ምንም ልጅ አልተገኘም።
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row, localIdx) => {
                  const rowNum =
                    pageSize <= 0 ? localIdx + 1 : (safePage - 1) * pageSize + localIdx + 1;
                  return (
                    <tr key={row.rowKey} className="hover:bg-slate-50/80">
                      <td className="px-2 py-1.5 text-center text-slate-400 font-bold tabular-nums border-r border-slate-100">
                        {rowNum}
                      </td>
                      <td className="px-2 py-1.5 border-r border-slate-100">
                        <div className="font-bold text-slate-900">{row.childName}</div>
                        <div className="text-[10px] text-slate-500 flex flex-wrap gap-1.5">
                          {row.childCode && <span className="font-mono">{row.childCode}</span>}
                          {row.parentName && <span>· ወላጅ: {row.parentName}</span>}
                        </div>
                      </td>
                      <td className="px-2 py-1.5 text-center font-bold text-slate-700 border-r border-slate-100">
                        {row.gender}
                      </td>
                      <td className="px-2 py-1.5 text-center text-slate-700 tabular-nums border-r border-slate-100">
                        {row.age ?? '—'}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700 border-r border-slate-100 whitespace-nowrap">
                        <div>{row.chapel || '—'}</div>
                        {row.className && (
                          <div className="text-[10px] text-cyan-800 font-semibold">
                            {row.className}
                          </div>
                        )}
                      </td>
                      <td className="px-1.5 py-1.5 border-r border-slate-100">
                        <select
                          value={row.role}
                          onChange={(e) =>
                            upsertChildCompassionRecord(row.profile, {
                              role: e.target.value as ChildCompassionRoleKey
                            })
                          }
                          className={`w-full px-1.5 py-1 rounded-lg text-[11px] font-bold border ${
                            COMPASSION_ROLE_BADGE[row.role]
                          }`}
                        >
                          {(
                            Object.keys(CHILD_COMPASSION_ROLE_LABEL_AM) as ChildCompassionRoleKey[]
                          ).map((k) => (
                            <option key={k} value={k}>
                              {CHILD_COMPASSION_ROLE_LABEL_AM[k]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1.5 py-1.5 border-r border-slate-100">
                        <select
                          value={row.aidCategory}
                          onChange={(e) =>
                            upsertChildCompassionRecord(row.profile, {
                              aidCategory: e.target.value
                            })
                          }
                          className="w-full px-1.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 bg-white"
                        >
                          {COMPASSION_AID_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1 py-1.5 border-r border-slate-100 bg-rose-50/30">
                        <input
                          type="number"
                          min="0"
                          value={row.amount || ''}
                          onChange={(e) =>
                            upsertChildCompassionRecord(row.profile, {
                              amount: Math.max(0, parseFloat(e.target.value) || 0)
                            })
                          }
                          placeholder="0"
                          className="w-16 px-1.5 py-1 text-right text-xs font-bold text-rose-900 border border-rose-200 rounded bg-white tabular-nums"
                        />
                      </td>
                      {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
                        <td key={m.key} className="px-0.5 py-1.5 border-r border-slate-100">
                          <input
                            type="number"
                            min="0"
                            value={row.monthlyPayments?.[m.key] ?? ''}
                            onChange={(e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              upsertChildCompassionRecord(row.profile, {
                                monthlyPayments: {
                                  ...(row.monthlyPayments || {}),
                                  [m.key]: val > 0 ? val : undefined
                                }
                              });
                            }}
                            placeholder="·"
                            className="w-12 px-1 py-1 text-right text-[11px] border border-slate-200 rounded bg-white focus:border-rose-600 tabular-nums"
                          />
                        </td>
                      ))}
                      <td className="px-2 py-1.5 text-right font-extrabold text-emerald-800 bg-emerald-50/50 border-r border-slate-100 tabular-nums">
                        {row.totalAnnualAmount > 0 ? row.totalAnnualAmount.toLocaleString() : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => loadCompRowIntoForm(row)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-900 text-[10px] font-extrabold cursor-pointer"
                          title={t('በመመዝገቢያ ቅጽ ውስጥ አስተካክል', 'Edit in Registration Form')}
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>{t('ቅጽ', 'Form')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {viewMode !== 'blank_names' && filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-900 text-white font-extrabold tabular-nums">
                  <td colSpan={2} className="py-2.5 px-3">
                    ጠቅላላ ድምር ({filteredTotals.count} ልጆች)
                  </td>
                  <td colSpan={3} className="py-2.5 px-2 text-center text-slate-200">
                    ወ:{filteredTotals.maleCount} / ሴ:{filteredTotals.femaleCount}
                  </td>
                  <td colSpan={2} className="py-2.5 px-2 text-center text-rose-200">
                    ለጋሽ:{filteredTotals.supporterCount} · ቋሚ:{filteredTotals.permanentBeneficiaryCount} · ጊዜያዊ:{filteredTotals.temporaryBeneficiaryCount}
                  </td>
                  <td className="py-2.5 px-2 text-right text-rose-300">
                    {(
                      filteredTotals.supporterAmountSum + filteredTotals.beneficiaryAidSum
                    ).toLocaleString()}
                  </td>
                  {EVANGELISM_FISCAL_MONTH_LIST.map((m) => (
                    <td key={m.key} className="py-2.5 px-1 text-right">
                      {filteredTotals.monthlySums[m.key] > 0
                        ? filteredTotals.monthlySums[m.key].toLocaleString()
                        : '0'}
                    </td>
                  ))}
                  <td className="py-2.5 px-2 text-right text-emerald-300">
                    {filteredTotals.totalCollectedOrAid.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {pageSize > 0 && totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
            <span className="font-semibold text-slate-600 tabular-nums">
              ገጽ {safePage} / {totalPages} (ጠቅላላ {effectiveTotalRows.toLocaleString()} ልጆች)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>ቀዳሚ</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>ቀጣይ</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
