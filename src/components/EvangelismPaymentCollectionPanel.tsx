import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X
} from 'lucide-react';
import {
  ChurchMember,
  DepartmentMemberRecord,
  EvangelismFiscalMonthKey,
  EvangelismOverdueAlert,
  EvangelismPaymentPledgeRecord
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
  EvangelismPaymentExportRow,
  EvangelismPaymentExportTotals,
  PaymentExportBlankMode,
  exportPaymentTableToExcel,
  exportPaymentTableToPdf,
  exportPaymentTableToWord
} from '../utils/evangelismPaymentExport';
import {
  detectOverdueEvangelismByChapel,
  getPassedFiscalMonths
} from '../utils/evangelismOverdueAlerts';
import { EvangelismOverdueAlertModal } from './EvangelismOverdueAlertModal';
import { PersonAvatarBadge } from './PersonAvatarBadge';
import { ExportPhotoButton } from './ExportPhotoButton';
import { EVANGELISM_STATUS_LABELS } from './EvangelismParticipationStatsPanel';

export const EVANGELISM_FISCAL_MONTHS = EVANGELISM_FISCAL_MONTH_LIST;

interface EvangelismPaymentCollectionPanelProps {
  currentYear: string;
  records: EvangelismPaymentPledgeRecord[];
  churchMembers: ChurchMember[];
  chapelList: string[];
  evangMembers: DepartmentMemberRecord[];
  overdueAlerts?: EvangelismOverdueAlert[];
  onSaveOverdueAlerts?: (next: EvangelismOverdueAlert[]) => void;
  onSaveRecords: (next: EvangelismPaymentPledgeRecord[]) => void;
  onSaveEvangMembers?: (next: DepartmentMemberRecord[]) => void;
  onUpdateChurchMember?: (member: ChurchMember) => void;
}

const sumMonthlyPayments = (
  monthly: EvangelismPaymentPledgeRecord['monthlyPayments'] | undefined
): number => {
  if (!monthly) return 0;
  return EVANGELISM_FISCAL_MONTHS.reduce((sum, m) => {
    const val = Number(monthly[m.key]) || 0;
    return sum + (val > 0 ? val : 0);
  }, 0);
};

const isFemale = (g?: string): boolean => {
  const s = String(g || '').trim().toLowerCase();
  return s === 'ሴ' || s.includes('ሴት') || s === 'f' || s === 'female';
};

interface IndexedSearchEntry {
  normName: string;
  normFull: string;
  compactDigits: string;
  rawJoined: string;
}

const buildSearchEntry = (
  name?: string,
  code?: string,
  chapel?: string,
  phone?: string
): IndexedSearchEntry => {
  const rawJoined = [name, code, chapel, phone]
    .filter((f) => f !== undefined && f !== null && String(f).trim() !== '')
    .map((f) => String(f))
    .join(' ');
  return {
    normName: normalizeAmharicSearchText(name),
    normFull: normalizeAmharicSearchText(rawJoined),
    compactDigits: rawJoined.replace(/[\s\-().+]/g, ''),
    rawJoined
  };
};

const matchesIndexedEntry = (query: string, entry: IndexedSearchEntry): boolean => {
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

// Portal-positioned dropdown helper so table overflow/scroll containers NEVER clip autocomplete menus
interface AnchorDropdownPortalProps {
  anchorRef: React.RefObject<HTMLElement | null>;
  isOpen: boolean;
  minWidth?: number;
  children: React.ReactNode;
}

const AnchorDropdownPortal: React.FC<AnchorDropdownPortalProps> = ({
  anchorRef,
  isOpen,
  minWidth = 320,
  children
}) => {
  const [coords, setCoords] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
  } | null>(null);

  const updatePosition = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dropWidth = Math.max(rect.width, minWidth);
    const maxLeft = Math.max(8, window.innerWidth - dropWidth - 12);
    const left = Math.min(Math.max(8, rect.left), maxLeft);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < 250 && rect.top > 270;

    setCoords({
      left,
      width: Math.min(dropWidth, window.innerWidth - 16),
      top: openAbove ? undefined : rect.bottom + 4,
      bottom: openAbove ? window.innerHeight - rect.top + 4 : undefined
    });
  }, [anchorRef, minWidth]);

  useEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  if (!isOpen || !coords || typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        left: `${coords.left}px`,
        width: `${coords.width}px`,
        ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
        ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
        zIndex: 9999
      }}
      className="max-h-72 overflow-y-auto bg-white border border-emerald-300 rounded-xl shadow-2xl divide-y divide-slate-100"
    >
      {children}
    </div>,
    document.body
  );
};

interface InlineAmountCellProps {
  value: number;
  variant: 'pledge' | 'month';
  disabled?: boolean;
  onCommit: (rawValue: string) => void;
}

const InlineAmountCell: React.FC<InlineAmountCellProps> = memo(
  ({ value, variant, disabled = false, onCommit }) => {
    const [draft, setDraft] = useState<string>(value > 0 ? String(value) : '');
    const committedRef = useRef<number>(value);

    useEffect(() => {
      committedRef.current = value;
      setDraft(value > 0 ? String(value) : '');
    }, [value]);

    const commitIfChanged = () => {
      if (disabled) return;
      const nextNum = Math.max(0, Number(draft) || 0);
      if (nextNum !== committedRef.current) {
        committedRef.current = nextNum;
        onCommit(String(nextNum));
      }
    };

    const hasVal = (Number(draft) || 0) > 0;

    return (
      <input
        type="number"
        min="0"
        step="any"
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitIfChanged}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        placeholder={disabled ? '' : '0'}
        className={
          variant === 'pledge'
            ? 'w-20 px-1.5 py-1 text-right border border-blue-200/80 rounded bg-white font-extrabold text-blue-950 text-[11px] focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-white'
            : `w-16 px-1.5 py-1 text-right border rounded text-[11px] font-bold focus:outline-none focus:ring-1 focus:ring-emerald-600 disabled:bg-white ${
                hasVal
                  ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                  : 'bg-white border-slate-200 text-slate-600'
              }`
        }
      />
    );
  }
);

InlineAmountCell.displayName = 'InlineAmountCell';

interface BlankRowDraft {
  name: string;
  gender: '' | 'ወ' | 'ሴ';
  age: string;
  chapel: string;
  pledged: string;
  months: { [K in EvangelismFiscalMonthKey]?: string };
  linkedMemberId?: number;
  memberCode?: string;
  phone?: string;
  saved?: boolean;
}

interface BlankNameTableRowProps {
  rowNumber: number;
  draft: BlankRowDraft | undefined;
  chapelList: string[];
  indexedChurchMembers: Array<{ member: ChurchMember; search: IndexedSearchEntry }>;
  recordedByMemberId: Map<number, EvangelismPaymentPledgeRecord>;
  recordedByNormName: Map<string, EvangelismPaymentPledgeRecord>;
  onChangeDraft: (rowNumber: number, next: BlankRowDraft) => void;
  onSaveRow: (rowNumber: number, draft: BlankRowDraft, silent?: boolean) => void;
}

const BlankNameTableRow: React.FC<BlankNameTableRowProps> = memo(
  ({
    rowNumber,
    draft,
    chapelList,
    indexedChurchMembers,
    recordedByMemberId,
    recordedByNormName,
    onChangeDraft,
    onSaveRow
  }) => {
    const [openDrop, setOpenDrop] = useState(false);
    const [hiIdx, setHiIdx] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    const cur: BlankRowDraft = draft ?? {
      name: '',
      gender: '',
      age: '',
      chapel: '',
      pledged: '',
      months: {}
    };

    const { items: suggestions, totalMatches } = useMemo(() => {
      if (!openDrop) return { items: [] as ChurchMember[], totalMatches: 0 };
      const q = cur.name.trim();
      const normQ = normalizeAmharicSearchText(q);
      const hits = q
        ? indexedChurchMembers.filter((e) => matchesIndexedEntry(q, e.search))
        : indexedChurchMembers;

      const sorted = q
        ? [...hits].sort((a, b) => {
            const aExact =
              a.search.normName === normQ ? 0 : a.search.normName.startsWith(normQ) ? 1 : 2;
            const bExact =
              b.search.normName === normQ ? 0 : b.search.normName.startsWith(normQ) ? 1 : 2;
            if (aExact !== bExact) return aExact - bExact;
            return a.member.name.localeCompare(b.member.name, 'am');
          })
        : hits;

      return {
        items: sorted.slice(0, 20).map((h) => h.member),
        totalMatches: sorted.length
      };
    }, [openDrop, cur.name, indexedChurchMembers]);

    const rowTotalPaid = EVANGELISM_FISCAL_MONTHS.reduce(
      (sum, m) => sum + (Number(cur.months[m.key]) || 0),
      0
    );
    const pledgeNum = Number(cur.pledged) || 0;
    const annualPledge = pledgeNum * 12;
    const balance = Math.max(0, annualPledge - rowTotalPaid);

    const handlePickMember = (m: ChurchMember) => {
      const existingRec =
        recordedByMemberId.get(m.id) ||
        recordedByNormName.get(normalizeAmharicSearchText(m.name));

      const preMonths: { [K in EvangelismFiscalMonthKey]?: string } = { ...cur.months };
      if (existingRec?.monthlyPayments) {
        EVANGELISM_FISCAL_MONTHS.forEach((mo) => {
          const v = existingRec.monthlyPayments?.[mo.key];
          if (v && Number(v) > 0 && !preMonths[mo.key]) {
            preMonths[mo.key] = String(v);
          }
        });
      }

      const updated: BlankRowDraft = {
        ...cur,
        name: m.name,
        gender: isFemale(m.gender) ? 'ሴ' : 'ወ',
        age: m.age !== undefined && m.age !== null ? String(m.age) : '',
        chapel: m.chapel ? mapToOfficialChapel(m.chapel) || m.chapel : '',
        pledged:
          cur.pledged ||
          (existingRec?.pledgedAmount ? String(existingRec.pledgedAmount) : ''),
        months: preMonths,
        linkedMemberId: m.id,
        memberCode: m.memberCode,
        phone: m.phone,
        saved: false
      };
      onChangeDraft(rowNumber, updated);
      setOpenDrop(false);
      setHiIdx(0);
    };

    const handleAutoSaveOnBlur = (updatedDraft: BlankRowDraft) => {
      const hasAmount =
        (Number(updatedDraft.pledged) || 0) > 0 ||
        EVANGELISM_FISCAL_MONTHS.some((mo) => (Number(updatedDraft.months[mo.key]) || 0) > 0);
      if (updatedDraft.name.trim() && hasAmount) {
        onSaveRow(rowNumber, updatedDraft, true);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!openDrop || suggestions.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHiIdx((p) => Math.min(suggestions.length - 1, p + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHiIdx((p) => Math.max(0, p - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = suggestions[hiIdx];
        if (chosen) handlePickMember(chosen);
      } else if (e.key === 'Escape') {
        setOpenDrop(false);
      }
    };

    const hasAnyValue = Boolean(cur.name.trim() || pledgeNum > 0 || rowTotalPaid > 0);

    return (
      <tr className="hover:bg-slate-50/70">
        <td className="py-1.5 px-2.5 text-center text-slate-500 font-bold">{rowNumber}</td>
        <td className="py-1.5 px-2 sticky left-0 bg-white z-20 border-r border-slate-100">
          <div className="relative flex items-center">
            <input
              ref={inputRef}
              type="text"
              value={cur.name}
              onFocus={() => {
                setOpenDrop(true);
                setHiIdx(0);
              }}
              onBlur={() => window.setTimeout(() => setOpenDrop(false), 180)}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                setOpenDrop(true);
                setHiIdx(0);
                onChangeDraft(rowNumber, {
                  ...cur,
                  name: e.target.value,
                  linkedMemberId: undefined,
                  saved: false
                });
              }}
              placeholder="ስም ይጻፉ ወይም ከቋት ይምረጡ..."
              className={`w-52 pl-2 pr-6 py-1 border rounded text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-600 ${
                cur.linkedMemberId !== undefined
                  ? 'border-emerald-300 bg-emerald-50/40 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            />
            {cur.name && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChangeDraft(rowNumber, {
                    name: '',
                    gender: '',
                    age: '',
                    chapel: '',
                    pledged: '',
                    months: {},
                    linkedMemberId: undefined,
                    memberCode: undefined,
                    phone: undefined,
                    saved: false
                  });
                  setOpenDrop(true);
                  inputRef.current?.focus();
                }}
                className="absolute right-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                title="አጽዳ"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <AnchorDropdownPortal
            anchorRef={inputRef}
            isOpen={openDrop && suggestions.length > 0}
            minWidth={330}
          >
            <div className="px-3 py-1.5 bg-emerald-50 text-[10px] font-extrabold text-emerald-900 flex items-center justify-between sticky top-0">
              <span>ከቤተክርስቲያን ቋት ስም ይምረጡ</span>
              <span>
                {totalMatches > suggestions.length
                  ? `${suggestions.length} / ${totalMatches}`
                  : totalMatches}
              </span>
            </div>
            {suggestions.map((m, idx) => {
              const hasRec =
                recordedByMemberId.has(m.id) ||
                recordedByNormName.has(normalizeAmharicSearchText(m.name));
              return (
                <button
                  key={m.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handlePickMember(m);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    idx === hiIdx ? 'bg-emerald-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PersonAvatarBadge
                      name={m.name}
                      gender={m.gender}
                      photoDataUrl={m.photoDataUrl}
                      photoStorageKey={m.photoStorageKey}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 break-words leading-snug">
                        {m.name}
                      </div>
                      <div className="text-[10px] text-slate-500 break-words leading-snug">
                        {isFemale(m.gender) ? 'ሴት' : 'ወንድ'}
                        {m.age ? ` · ዕድሜ ${m.age}` : ''}
                        {m.chapel ? ` · ${m.chapel}` : ''}
                        {m.memberCode ? ` · ${m.memberCode}` : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                      hasRec
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {hasRec ? 'ክፍያ አለው' : 'ምረጥ'}
                  </span>
                </button>
              );
            })}
          </AnchorDropdownPortal>
        </td>
        <td className="py-1.5 px-1.5 text-center">
          <select
            value={cur.gender}
            onChange={(e) =>
              onChangeDraft(rowNumber, {
                ...cur,
                gender: (e.target.value as '' | 'ወ' | 'ሴ') || ''
              })
            }
            className="px-1.5 py-1 border border-slate-200 rounded bg-white text-[11px] font-bold"
          >
            <option value="">—</option>
            <option value="ወ">ወ</option>
            <option value="ሴ">ሴ</option>
          </select>
        </td>
        <td className="py-1.5 px-1.5 text-center">
          <input
            type="text"
            value={cur.age}
            onChange={(e) => onChangeDraft(rowNumber, { ...cur, age: e.target.value })}
            placeholder=""
            className="w-12 px-1.5 py-1 text-center border border-slate-200 rounded bg-white text-[11px]"
          />
        </td>
        <td className="py-1.5 px-1.5">
          <select
            value={cur.chapel}
            onChange={(e) => onChangeDraft(rowNumber, { ...cur, chapel: e.target.value })}
            className="w-28 px-1.5 py-1 border border-slate-200 rounded bg-white text-[11px]"
          >
            <option value="">—</option>
            {chapelList.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </td>
        <td className="py-1.5 px-1.5 text-right bg-blue-50/20">
          <input
            type="number"
            min="0"
            step="any"
            value={cur.pledged}
            onChange={(e) =>
              onChangeDraft(rowNumber, { ...cur, pledged: e.target.value, saved: false })
            }
            onBlur={(e) =>
              handleAutoSaveOnBlur({ ...cur, pledged: e.target.value })
            }
            placeholder=""
            className="w-20 px-1.5 py-1 text-right border border-blue-200/80 rounded bg-white font-bold text-blue-950 text-[11px]"
          />
        </td>
        {EVANGELISM_FISCAL_MONTHS.map((m) => (
          <td key={m.key} className="py-1.5 px-1 text-center">
            <input
              type="number"
              min="0"
              step="any"
              value={cur.months[m.key] || ''}
              onChange={(e) =>
                onChangeDraft(rowNumber, {
                  ...cur,
                  months: { ...cur.months, [m.key]: e.target.value },
                  saved: false
                })
              }
              onBlur={(e) =>
                handleAutoSaveOnBlur({
                  ...cur,
                  months: { ...cur.months, [m.key]: e.target.value }
                })
              }
              placeholder=""
              className="w-16 px-1.5 py-1 text-right border border-slate-200 rounded bg-white text-[11px]"
            />
          </td>
        ))}
        <td className="py-1.5 px-3 text-right font-extrabold text-emerald-800 bg-emerald-50/30">
          {rowTotalPaid > 0 ? rowTotalPaid.toLocaleString() : ''}
        </td>
        <td className="py-1.5 px-3 text-right font-bold text-amber-800">
          {annualPledge > 0 ? balance.toLocaleString() : ''}
        </td>
        <td className="py-1.5 px-2.5 text-right print:hidden">
          {cur.saved ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              ተቀምጧል
            </span>
          ) : (
            hasAnyValue &&
            cur.name.trim() && (
              <button
                type="button"
                onClick={() => onSaveRow(rowNumber, cur, false)}
                className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-extrabold cursor-pointer"
                title="ወደ መዝገብ አስቀምጥ"
              >
                አስቀምጥ
              </button>
            )
          )}
        </td>
      </tr>
    );
  }
);

BlankNameTableRow.displayName = 'BlankNameTableRow';

export const EvangelismPaymentCollectionPanel: React.FC<EvangelismPaymentCollectionPanelProps> = ({
  currentYear,
  records,
  churchMembers,
  chapelList,
  evangMembers,
  overdueAlerts = [],
  onSaveOverdueAlerts,
  onSaveRecords,
  onSaveEvangMembers,
  onUpdateChurchMember
}) => {
  const { t, chapelLabel } = useLanguage();
  const [showOverdueModal, setShowOverdueModal] = useState<boolean>(false);
  const tableExportRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const tableSearchInputRef = useRef<HTMLInputElement>(null);

  // Active form draft state
  const [showEntryForm, setShowEntryForm] = useState<boolean>(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [linkedMemberId, setLinkedMemberId] = useState<number | undefined>(undefined);
  const [memberCode, setMemberCode] = useState<string>('');
  const [memberName, setMemberName] = useState<string>('');
  const [gender, setGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [age, setAge] = useState<string>('');
  const [chapel, setChapel] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [pledgedAmount, setPledgedAmount] = useState<string>('');
  const [monthlyPayments, setMonthlyPayments] = useState<{
    [K in EvangelismFiscalMonthKey]?: string;
  }>({});
  const [notes, setNotes] = useState<string>('');

  // Form autocomplete dropdown state
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);

  // Table search bar autocomplete dropdown state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showTableSearchSuggestions, setShowTableSearchSuggestions] = useState<boolean>(false);
  const [tableSearchHighlightIdx, setTableSearchHighlightIdx] = useState<number>(0);

  // Filters, blank-mode, pagination & export state
  const [chapelFilter, setChapelFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'ወ' | 'ሴ'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'empty'>('all');
  const [blankMode, setBlankMode] = useState<PaymentExportBlankMode>('none');
  const [blankRowDrafts, setBlankRowDrafts] = useState<Record<number, BlankRowDraft>>({});
  const [pageSize, setPageSize] = useState<number | 'all'>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 5000);
  };

  // Records scoped to selected year
  const yearRecords = useMemo(() => {
    return records.filter((r) => String(r.year || currentYear) === String(currentYear));
  }, [records, currentYear]);

  const overdueSummary = useMemo(() => {
    const passedInfo = getPassedFiscalMonths(currentYear);
    if (passedInfo.passedMonthKeys.length === 0) {
      return { totalUnpaidCount: 0, chapelsCount: 0 };
    }
    const res = detectOverdueEvangelismByChapel({
      year: currentYear,
      records,
      churchMembers,
      targetMonthKeys: passedInfo.passedMonthKeys,
      smartStartFromFirstPayment: true
    });
    return {
      totalUnpaidCount: res.totalUnpaidCount,
      chapelsCount: res.byChapel.length
    };
  }, [currentYear, records, churchMembers]);

  // Quick lookup of already-recorded members in this year's payment collection
  const recordedByMemberId = useMemo(() => {
    const map = new Map<number, EvangelismPaymentPledgeRecord>();
    yearRecords.forEach((r) => {
      if (r.linkedMemberId !== undefined) map.set(r.linkedMemberId, r);
    });
    return map;
  }, [yearRecords]);

  const recordedByNormName = useMemo(() => {
    const map = new Map<string, EvangelismPaymentPledgeRecord>();
    yearRecords.forEach((r) => {
      const k = normalizeAmharicSearchText(r.memberName);
      if (k) map.set(k, r);
    });
    return map;
  }, [yearRecords]);

  // Fast pre-indexed Church Master Registry (5,169+ members) for instant autocomplete
  const indexedChurchMembers = useMemo(() => {
    return churchMembers.map((cm) => ({
      member: cm,
      search: buildSearchEntry(cm.name, cm.memberCode, cm.chapel, cm.phone)
    }));
  }, [churchMembers]);

  // Unified table backed by ALL Church Master Registry members + any extra manual records
  const unifiedRows = useMemo<EvangelismPaymentExportRow[]>(() => {
    const consumedRecordIds = new Set<number>();
    const rows: EvangelismPaymentExportRow[] = [];

    churchMembers.forEach((cm) => {
      const cleanName = String(cm.name || '').trim();
      if (!cleanName) return;

      const normName = normalizeAmharicSearchText(cleanName);
      let matchedRec = recordedByMemberId.get(cm.id);
      if (!matchedRec && normName) {
        const nameRec = recordedByNormName.get(normName);
        if (nameRec && !consumedRecordIds.has(nameRec.id)) {
          matchedRec = nameRec;
        }
      }
      if (matchedRec) {
        consumedRecordIds.add(matchedRec.id);
      }

      const monthly = matchedRec?.monthlyPayments || {};
      const pledged = Number(matchedRec?.pledgedAmount) || 0;
      const totalPaid = sumMonthlyPayments(monthly);
      const annualPledge = pledged * 12;
      const balance = Math.max(0, annualPledge - totalPaid);
      const resolvedChapel =
        matchedRec?.chapel ||
        (cm.chapel ? mapToOfficialChapel(cm.chapel) || cm.chapel : '') ||
        '';

      rows.push({
        rowKey: matchedRec ? `rec-${matchedRec.id}` : `cm-${cm.id}`,
        savedRecordId: matchedRec?.id,
        linkedMemberId: cm.id,
        memberCode: matchedRec?.memberCode || cm.memberCode || undefined,
        memberName: cleanName,
        gender: isFemale(matchedRec?.gender ?? cm.gender) ? 'ሴ' : 'ወ',
        age: matchedRec?.age ?? cm.age,
        chapel: resolvedChapel || undefined,
        phone: matchedRec?.phone || cm.phone || undefined,
        pledgedAmount: pledged,
        monthlyPayments: monthly,
        totalPaid,
        annualPledge,
        balance,
        notes: matchedRec?.notes
      });
    });

    yearRecords.forEach((rec) => {
      if (consumedRecordIds.has(rec.id)) return;
      const pledged = Number(rec.pledgedAmount) || 0;
      const totalPaid = sumMonthlyPayments(rec.monthlyPayments);
      const annualPledge = pledged * 12;
      rows.push({
        rowKey: `rec-${rec.id}`,
        savedRecordId: rec.id,
        linkedMemberId: rec.linkedMemberId,
        memberCode: rec.memberCode,
        memberName: rec.memberName,
        gender: isFemale(rec.gender) ? 'ሴ' : 'ወ',
        age: rec.age,
        chapel: rec.chapel,
        phone: rec.phone,
        pledgedAmount: pledged,
        monthlyPayments: rec.monthlyPayments || {},
        totalPaid,
        annualPledge,
        balance: Math.max(0, annualPledge - totalPaid),
        notes: rec.notes
      });
    });

    return rows;
  }, [churchMembers, yearRecords, recordedByMemberId, recordedByNormName]);

  // Pre-indexed unified rows so filtering & table autocomplete across 5,169+ members runs in <2ms
  const indexedUnifiedRows = useMemo(() => {
    return unifiedRows.map((row) => ({
      row,
      search: buildSearchEntry(row.memberName, row.memberCode, row.chapel, row.phone),
      resolvedChapel: mapToOfficialChapel(row.chapel || '') || row.chapel || ''
    }));
  }, [unifiedRows]);

  // Ranked autocomplete suggestions for the Form's Member Name input
  const formNameMatches = useMemo(() => {
    if (!showSuggestions) return { items: [] as ChurchMember[], totalCount: 0 };
    const q = memberName.trim();
    const normQ = normalizeAmharicSearchText(q);

    const candidates = q
      ? indexedChurchMembers.filter((entry) => matchesIndexedEntry(q, entry.search))
      : indexedChurchMembers;

    const scored = q
      ? [...candidates].sort((a, b) => {
          const aExact =
            a.search.normName === normQ ? 0 : a.search.normName.startsWith(normQ) ? 1 : 2;
          const bExact =
            b.search.normName === normQ ? 0 : b.search.normName.startsWith(normQ) ? 1 : 2;
          if (aExact !== bExact) return aExact - bExact;
          return a.member.name.localeCompare(b.member.name, 'am');
        })
      : candidates;

    return {
      items: scored.slice(0, 25).map((s) => s.member),
      totalCount: scored.length
    };
  }, [indexedChurchMembers, memberName, showSuggestions]);

  // Ranked autocomplete suggestions for the Table Search Bar
  const tableSearchMatches = useMemo(() => {
    if (!showTableSearchSuggestions) {
      return { items: [] as EvangelismPaymentExportRow[], totalCount: 0 };
    }
    const q = searchQuery.trim();
    const normQ = normalizeAmharicSearchText(q);
    if (!q) {
      return {
        items: indexedUnifiedRows.slice(0, 25).map((e) => e.row),
        totalCount: indexedUnifiedRows.length
      };
    }

    const candidates = indexedUnifiedRows.filter((entry) => matchesIndexedEntry(q, entry.search));
    const scored = [...candidates].sort((a, b) => {
      const aExact = a.search.normName === normQ ? 0 : a.search.normName.startsWith(normQ) ? 1 : 2;
      const bExact = b.search.normName === normQ ? 0 : b.search.normName.startsWith(normQ) ? 1 : 2;
      if (aExact !== bExact) return aExact - bExact;
      return a.row.memberName.localeCompare(b.row.memberName, 'am');
    });

    return {
      items: scored.slice(0, 25).map((s) => s.row),
      totalCount: scored.length
    };
  }, [indexedUnifiedRows, searchQuery, showTableSearchSuggestions]);

  const resetForm = () => {
    setEditingId(null);
    setLinkedMemberId(undefined);
    setMemberCode('');
    setMemberName('');
    setGender('ወ');
    setAge('');
    setChapel('');
    setPhone('');
    setPledgedAmount('');
    setMonthlyPayments({});
    setNotes('');
    setShowSuggestions(false);
    setHighlightedIdx(0);
  };

  const loadRowIntoForm = (row: EvangelismPaymentExportRow) => {
    setShowEntryForm(true);
    setEditingId(row.savedRecordId ?? null);
    setLinkedMemberId(row.linkedMemberId);
    setMemberCode(row.memberCode || '');
    setMemberName(row.memberName);
    setGender(row.gender);
    setAge(row.age !== undefined && row.age !== null ? String(row.age) : '');
    setChapel(row.chapel || '');
    setPhone(row.phone || '');
    setPledgedAmount(row.pledgedAmount > 0 ? String(row.pledgedAmount) : '');
    const mMap: { [K in EvangelismFiscalMonthKey]?: string } = {};
    EVANGELISM_FISCAL_MONTHS.forEach((m) => {
      const val = row.monthlyPayments?.[m.key];
      if (val !== undefined && val !== null && Number(val) > 0) {
        mMap[m.key] = String(val);
      }
    });
    setMonthlyPayments(mMap);
    setNotes(row.notes || '');
    setShowSuggestions(false);
    nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSelectChurchMember = (m: ChurchMember) => {
    const existingRec =
      recordedByMemberId.get(m.id) ||
      recordedByNormName.get(normalizeAmharicSearchText(m.name));

    if (existingRec && editingId !== existingRec.id) {
      setShowEntryForm(true);
      setEditingId(existingRec.id);
      setLinkedMemberId(existingRec.linkedMemberId ?? m.id);
      setMemberCode(existingRec.memberCode || m.memberCode || '');
      setMemberName(existingRec.memberName);
      setGender(isFemale(existingRec.gender) ? 'ሴ' : 'ወ');
      setAge(existingRec.age !== undefined ? String(existingRec.age) : '');
      setChapel(existingRec.chapel || '');
      setPhone(existingRec.phone || '');
      setPledgedAmount(existingRec.pledgedAmount ? String(existingRec.pledgedAmount) : '');
      const mMap: { [K in EvangelismFiscalMonthKey]?: string } = {};
      EVANGELISM_FISCAL_MONTHS.forEach((mo) => {
        const val = existingRec.monthlyPayments?.[mo.key];
        if (val !== undefined && Number(val) > 0) mMap[mo.key] = String(val);
      });
      setMonthlyPayments(mMap);
      setNotes(existingRec.notes || '');
      setShowSuggestions(false);
      showToast(
        t(
          `✓ "${m.name}" በ${currentYear} ዓ/ም የክፍያ መዝገብ ውስጥ ስላለ መረጃው ወደ ቅጹ ገብቷል።`,
          `"${m.name}" is already in the ${currentYear} ledger — loaded existing payments for editing.`
        )
      );
      return;
    }

    setLinkedMemberId(m.id);
    setMemberCode(m.memberCode || '');
    setMemberName(m.name);
    setGender(isFemale(m.gender) ? 'ሴ' : 'ወ');
    setAge(m.age !== undefined && m.age !== null ? String(m.age) : '');
    setChapel(m.chapel ? mapToOfficialChapel(m.chapel) || m.chapel : '');
    setPhone(m.phone || '');
    setShowSuggestions(false);
    setHighlightedIdx(0);
  };

  const handleFillUnfilledWithPledge = () => {
    const pledgeNum = Number(pledgedAmount) || 0;
    if (pledgeNum <= 0) {
      showToast(
        t('መጀመሪያ "ቃል የገቡት ብር መጠን" ላይ ቁጥር ያስገቡ።', 'Please enter a pledged amount first.'),
        'err'
      );
      return;
    }
    setMonthlyPayments((prev) => {
      const next = { ...prev };
      EVANGELISM_FISCAL_MONTHS.forEach((m) => {
        if (!next[m.key] || Number(next[m.key]) <= 0) {
          next[m.key] = String(pledgeNum);
        }
      });
      return next;
    });
  };

  const handleClearMonths = () => {
    setMonthlyPayments({});
  };

  const formNumericMonths = useMemo(() => {
    const clean: { [K in EvangelismFiscalMonthKey]?: number } = {};
    EVANGELISM_FISCAL_MONTHS.forEach((m) => {
      const v = Number(monthlyPayments[m.key]);
      if (Number.isFinite(v) && v > 0) {
        clean[m.key] = v;
      }
    });
    return clean;
  }, [monthlyPayments]);

  const formTotalPaid = useMemo(() => sumMonthlyPayments(formNumericMonths), [formNumericMonths]);
  const formPledgeNum = Math.max(0, Number(pledgedAmount) || 0);
  const formAnnualPledge = formPledgeNum * 12;

  const syncSavedMemberToRegistry = useCallback(
    (savedRec: EvangelismPaymentPledgeRecord) => {
      const paidSum = sumMonthlyPayments(savedRec.monthlyPayments);
      const hasPaid = paidSum > 0;
      const normSavedName = normalizeAmharicSearchText(savedRec.memberName);

      if (onUpdateChurchMember && hasPaid) {
        const targetMaster =
          (savedRec.linkedMemberId !== undefined
            ? churchMembers.find((cm) => cm.id === savedRec.linkedMemberId)
            : undefined) ||
          churchMembers.find((cm) => normalizeAmharicSearchText(cm.name) === normSavedName);

        if (targetMaster && targetMaster.evangelismStatus !== 'paying') {
          onUpdateChurchMember({
            ...targetMaster,
            evangelismStatus: 'paying'
          });
        }
      }

      if (onSaveEvangMembers) {
        const idx = evangMembers.findIndex(
          (em) => normalizeAmharicSearchText(em.name) === normSavedName
        );
        const targetStatus = hasPaid
          ? EVANGELISM_STATUS_LABELS.paying.storedValue
          : EVANGELISM_STATUS_LABELS.active_unpaid.storedValue;
        if (idx === -1) {
          const newEvangMember: DepartmentMemberRecord = {
            id: generateUniqueId(),
            name: savedRec.memberName,
            gender: savedRec.gender,
            age: savedRec.age,
            phone: savedRec.phone,
            roleOrClass: 'የወንጌል አገልግሎት አባል',
            status: targetStatus,
            notes: savedRec.chapel ? `${savedRec.chapel}` : undefined
          };
          onSaveEvangMembers([...evangMembers, newEvangMember]);
        } else if (hasPaid && evangMembers[idx].status !== targetStatus) {
          const updated = [...evangMembers];
          updated[idx] = { ...updated[idx], status: targetStatus };
          onSaveEvangMembers(updated);
        }
      }
    },
    [churchMembers, evangMembers, onSaveEvangMembers, onUpdateChurchMember]
  );

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = memberName.trim();
    if (!cleanName) {
      showToast(
        t('እባክዎ የአባሉን ስም ያስገቡ ወይም ከቋት ይምረጡ።', 'Please enter or select a member name.'),
        'err'
      );
      return;
    }

    let resolvedLinkedId = linkedMemberId;
    let resolvedCode = memberCode.trim();
    if (resolvedLinkedId === undefined) {
      const norm = normalizeAmharicSearchText(cleanName);
      const exactMatch = churchMembers.find(
        (cm) => normalizeAmharicSearchText(cm.name) === norm
      );
      if (exactMatch) {
        resolvedLinkedId = exactMatch.id;
        if (!resolvedCode && exactMatch.memberCode) resolvedCode = exactMatch.memberCode;
      }
    }

    const existingForMember =
      editingId ??
      (resolvedLinkedId !== undefined ? recordedByMemberId.get(resolvedLinkedId)?.id : undefined);

    const record: EvangelismPaymentPledgeRecord = {
      id: existingForMember ?? generateUniqueId(),
      year: currentYear,
      linkedMemberId: resolvedLinkedId,
      memberCode: resolvedCode || undefined,
      memberName: cleanName,
      gender,
      age: age.trim() ? Number(age) || age.trim() : undefined,
      chapel: chapel.trim() || undefined,
      phone: phone.trim() || undefined,
      pledgedAmount: formPledgeNum,
      monthlyPayments: formNumericMonths,
      notes: notes.trim() || undefined,
      updatedAt: new Date().toISOString()
    };

    const nextRecords = existingForMember
      ? records.map((r) => (r.id === existingForMember ? record : r))
      : [record, ...records];

    onSaveRecords(nextRecords);
    syncSavedMemberToRegistry(record);
    showToast(
      existingForMember
        ? t(`✓ የ${record.memberName} ወርሃዊ ክፍያ ተስተካክሏል።`, `✓ Updated payment record for ${record.memberName}.`)
        : t(`✓ ${record.memberName} በ${currentYear} ዓ/ም የክፍያ መዝገብ ተመዝግቧል።`, `✓ Saved payment record for ${record.memberName}.`)
    );
    resetForm();
  };

  // Save a row filled inside the blank-name table directly to ledger (auto or manual)
  const handleSaveBlankDraftRow = useCallback(
    (rowNumber: number, draft: BlankRowDraft, silent = false) => {
      const cleanName = draft.name.trim();
      if (!cleanName) return;

      const cleanMonths: { [K in EvangelismFiscalMonthKey]?: number } = {};
      EVANGELISM_FISCAL_MONTHS.forEach((m) => {
        const v = Number(draft.months[m.key]);
        if (Number.isFinite(v) && v > 0) cleanMonths[m.key] = v;
      });

      const norm = normalizeAmharicSearchText(cleanName);
      const matchedMember =
        (draft.linkedMemberId !== undefined
          ? churchMembers.find((cm) => cm.id === draft.linkedMemberId)
          : undefined) || churchMembers.find((cm) => normalizeAmharicSearchText(cm.name) === norm);

      const existingRec =
        (matchedMember ? recordedByMemberId.get(matchedMember.id) : undefined) ||
        recordedByNormName.get(norm);

      const record: EvangelismPaymentPledgeRecord = {
        id: existingRec?.id ?? generateUniqueId(),
        year: currentYear,
        linkedMemberId: matchedMember?.id ?? draft.linkedMemberId,
        memberCode: draft.memberCode || matchedMember?.memberCode,
        memberName: cleanName,
        gender: draft.gender === 'ሴ' ? 'ሴ' : 'ወ',
        age: draft.age.trim() ? Number(draft.age) || draft.age.trim() : matchedMember?.age,
        chapel: draft.chapel || matchedMember?.chapel || undefined,
        phone: draft.phone || matchedMember?.phone || undefined,
        pledgedAmount: Math.max(0, Number(draft.pledged) || existingRec?.pledgedAmount || 0),
        monthlyPayments: {
          ...(existingRec?.monthlyPayments || {}),
          ...cleanMonths
        },
        updatedAt: new Date().toISOString()
      };

      const nextRecords = existingRec
        ? records.map((r) => (r.id === existingRec.id ? record : r))
        : [record, ...records];

      onSaveRecords(nextRecords);
      syncSavedMemberToRegistry(record);
      setBlankRowDrafts((prev) => ({
        ...prev,
        [rowNumber]: { ...draft, saved: true }
      }));

      if (!silent) {
        showToast(
          t(`✓ "${record.memberName}" በክፍያ መዝገብ ተቀምጧል።`, `✓ Saved "${record.memberName}".`)
        );
      }
    },
    [
      churchMembers,
      currentYear,
      onSaveRecords,
      recordedByMemberId,
      recordedByNormName,
      records,
      syncSavedMemberToRegistry,
      t
    ]
  );

  // Inline edit works on BOTH already-saved records AND auto-generated church member rows
  const handleInlineCellCommit = (
    row: EvangelismPaymentExportRow,
    fieldKey: EvangelismFiscalMonthKey | 'pledgedAmount',
    rawValue: string
  ) => {
    const parsed = Math.max(0, Number(rawValue) || 0);
    const existingRec =
      row.savedRecordId !== undefined
        ? records.find((r) => r.id === row.savedRecordId)
        : row.linkedMemberId !== undefined
          ? recordedByMemberId.get(row.linkedMemberId)
          : undefined;

    if (existingRec) {
      const updatedRec: EvangelismPaymentPledgeRecord =
        fieldKey === 'pledgedAmount'
          ? { ...existingRec, pledgedAmount: parsed, updatedAt: new Date().toISOString() }
          : {
              ...existingRec,
              monthlyPayments: {
                ...(existingRec.monthlyPayments || {}),
                [fieldKey]: parsed > 0 ? parsed : undefined
              },
              updatedAt: new Date().toISOString()
            };

      onSaveRecords(records.map((r) => (r.id === existingRec.id ? updatedRec : r)));
      if (fieldKey !== 'pledgedAmount' && parsed > 0) {
        syncSavedMemberToRegistry(updatedRec);
      }
      return;
    }

    if (parsed <= 0) return;

    const newRec: EvangelismPaymentPledgeRecord = {
      id: generateUniqueId(),
      year: currentYear,
      linkedMemberId: row.linkedMemberId,
      memberCode: row.memberCode,
      memberName: row.memberName,
      gender: row.gender,
      age: row.age,
      chapel: row.chapel,
      phone: row.phone,
      pledgedAmount: fieldKey === 'pledgedAmount' ? parsed : 0,
      monthlyPayments: fieldKey === 'pledgedAmount' ? {} : { [fieldKey]: parsed },
      updatedAt: new Date().toISOString()
    };

    onSaveRecords([newRec, ...records]);
    if (fieldKey !== 'pledgedAmount' && parsed > 0) {
      syncSavedMemberToRegistry(newRec);
    }
  };

  const handleDeleteRecord = (id: number) => {
    onSaveRecords(records.filter((r) => r.id !== id));
    if (editingId === id) resetForm();
    setConfirmDeleteId(null);
    showToast(t('✓ የክፍያ ውሂቡ ተጽድቷል።', '✓ Payment values cleared for this member.'));
  };

  // Counts for status filter pills
  const statusCounts = useMemo(() => {
    let active = 0;
    let empty = 0;
    unifiedRows.forEach((r) => {
      if (r.pledgedAmount > 0 || r.totalPaid > 0) active += 1;
      else empty += 1;
    });
    return { all: unifiedRows.length, active, empty };
  }, [unifiedRows]);

  // Filtered table rows across all church members
  const filteredRows = useMemo(() => {
    const trimmedQ = searchQuery.trim();
    return indexedUnifiedRows
      .filter((entry) => {
        const row = entry.row;
        if (genderFilter !== 'all' && row.gender !== genderFilter) return false;
        if (chapelFilter !== 'all' && entry.resolvedChapel !== chapelFilter) return false;
        if (statusFilter === 'active' && row.pledgedAmount <= 0 && row.totalPaid <= 0) return false;
        if (statusFilter === 'empty' && (row.pledgedAmount > 0 || row.totalPaid > 0)) return false;
        if (trimmedQ && !matchesIndexedEntry(trimmedQ, entry.search)) return false;
        return true;
      })
      .map((entry) => entry.row);
  }, [indexedUnifiedRows, genderFilter, chapelFilter, statusFilter, searchQuery]);

  // Reset pagination when filters or mode change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, chapelFilter, genderFilter, statusFilter, pageSize, blankMode]);

  const effectiveTotalCount =
    blankMode === 'full_blank' ? Math.max(unifiedRows.length, 1) : filteredRows.length;

  const totalPages = useMemo(() => {
    if (pageSize === 'all' || effectiveTotalCount === 0) return 1;
    return Math.max(1, Math.ceil(effectiveTotalCount / pageSize));
  }, [effectiveTotalCount, pageSize]);

  const safeCurrentPage = Math.min(currentPage, totalPages);

  const visibleRows = useMemo(() => {
    if (blankMode === 'full_blank') {
      const startNum = pageSize === 'all' ? 1 : (safeCurrentPage - 1) * pageSize + 1;
      const endNum =
        pageSize === 'all'
          ? effectiveTotalCount
          : Math.min(effectiveTotalCount, safeCurrentPage * pageSize);
      const list: number[] = [];
      for (let n = startNum; n <= endNum; n++) list.push(n);
      return { kind: 'blank_numbers' as const, numbers: list, startNum, endNum };
    }

    if (pageSize === 'all') {
      return {
        kind: 'rows' as const,
        items: filteredRows.map((row, idx) => ({ row, rowNumber: idx + 1 })),
        startNum: filteredRows.length > 0 ? 1 : 0,
        endNum: filteredRows.length
      };
    }
    const startIdx = (safeCurrentPage - 1) * pageSize;
    const sliced = filteredRows.slice(startIdx, startIdx + pageSize).map((row, idx) => ({
      row,
      rowNumber: startIdx + idx + 1
    }));
    return {
      kind: 'rows' as const,
      items: sliced,
      startNum: sliced[0]?.rowNumber ?? 0,
      endNum: sliced[sliced.length - 1]?.rowNumber ?? 0
    };
  }, [blankMode, filteredRows, pageSize, safeCurrentPage, effectiveTotalCount]);

  // Totals helper
  const computeTotalsForRows = (
    rowsToSum: EvangelismPaymentExportRow[]
  ): EvangelismPaymentExportTotals & { collectionRatePct: number } => {
    const monthlySums: Record<EvangelismFiscalMonthKey, number> = {
      hamle: 0,
      nehase: 0,
      meskerem: 0,
      tikimt: 0,
      hidar: 0,
      tahsas: 0,
      tir: 0,
      yekatit: 0,
      megabit: 0,
      miazia: 0,
      ginbot: 0,
      sene: 0
    };
    let monthlyPledgeSum = 0;
    let totalCollected = 0;
    let maleCount = 0;
    let femaleCount = 0;
    let contributingCount = 0;

    rowsToSum.forEach((row) => {
      if (row.gender === 'ሴ') femaleCount += 1;
      else maleCount += 1;
      if (row.pledgedAmount > 0 || row.totalPaid > 0) contributingCount += 1;
      monthlyPledgeSum += row.pledgedAmount;
      EVANGELISM_FISCAL_MONTHS.forEach((m) => {
        const val = Number(row.monthlyPayments?.[m.key]) || 0;
        if (val > 0) {
          monthlySums[m.key] += val;
          totalCollected += val;
        }
      });
    });

    const annualPledgeSum = monthlyPledgeSum * 12;
    const collectionRatePct =
      annualPledgeSum > 0 ? Math.min(999, (totalCollected / annualPledgeSum) * 100) : 0;

    return {
      count: rowsToSum.length,
      contributingCount,
      maleCount,
      femaleCount,
      monthlyPledgeSum,
      annualPledgeSum,
      totalCollected,
      collectionRatePct,
      monthlySums
    };
  };

  const totals = useMemo(() => computeTotalsForRows(filteredRows), [filteredRows]);

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (chapelFilter !== 'all') parts.push(chapelFilter);
    if (genderFilter !== 'all') parts.push(genderFilter === 'ወ' ? 'ወንድ ብቻ' : 'ሴት ብቻ');
    if (statusFilter === 'active') parts.push('የከፈሉ / ቃል የገቡ');
    if (statusFilter === 'empty') parts.push('ገና ያልተሞሉ');
    if (searchQuery.trim()) parts.push(`"${searchQuery.trim()}"`);
    return parts.join(' · ');
  }, [chapelFilter, genderFilter, statusFilter, searchQuery]);

  const resolveExportParams = (overrideMode?: PaymentExportBlankMode) => {
    const mode = overrideMode ?? blankMode;
    const useAllChurch =
      mode === 'full_blank' ||
      (mode === 'amounts_only' &&
        !searchQuery.trim() &&
        chapelFilter === 'all' &&
        genderFilter === 'all');
    const rowsToExport = useAllChurch ? unifiedRows : filteredRows;
    const totalsToExport =
      rowsToExport === filteredRows ? totals : computeTotalsForRows(rowsToExport);
    return { mode, rowsToExport, totalsToExport };
  };

  const handleExportExcel = (overrideMode?: PaymentExportBlankMode) => {
    const { mode, rowsToExport, totalsToExport } = resolveExportParams(overrideMode);
    exportPaymentTableToExcel({
      rows: rowsToExport,
      currentYear,
      totals: totalsToExport,
      filterLabel: activeFilterLabel || undefined,
      blankMode: mode,
      blankRowCount: unifiedRows.length
    });
    const label =
      mode === 'full_blank'
        ? 'ስም መጻፊያውም ባዶ የሆነ Excel'
        : mode === 'amounts_only'
          ? 'ባዶ ቅጽ Excel'
          : 'Excel';
    showToast(
      t(
        `✓ ${rowsToExport.length} ረድፎችን የያዘ ${label} (.xlsx) ወርዷል።`,
        `✓ Exported ${rowsToExport.length} rows to Excel (.xlsx).`
      )
    );
  };

  const handleExportWord = (overrideMode?: PaymentExportBlankMode) => {
    const { mode, rowsToExport, totalsToExport } = resolveExportParams(overrideMode);
    exportPaymentTableToWord({
      rows: rowsToExport,
      currentYear,
      totals: totalsToExport,
      filterLabel: activeFilterLabel || undefined,
      blankMode: mode,
      blankRowCount: unifiedRows.length
    });
    const label =
      mode === 'full_blank'
        ? 'ስም መጻፊያውም ባዶ የሆነ Word'
        : mode === 'amounts_only'
          ? 'ባዶ ቅጽ Word'
          : 'Word';
    showToast(
      t(
        `✓ ${rowsToExport.length} ረድፎችን የያዘ የ${label} (.doc) ሰንጠረዥ ወርዷል።`,
        `✓ Exported ${rowsToExport.length} rows to Word (.doc).`
      )
    );
  };

  const handleExportPdf = async (overrideMode?: PaymentExportBlankMode) => {
    const { mode, rowsToExport, totalsToExport } = resolveExportParams(overrideMode);
    setIsExportingPdf(true);
    setPdfProgress(null);
    try {
      await exportPaymentTableToPdf({
        rows: rowsToExport,
        currentYear,
        totals: totalsToExport,
        filterLabel: activeFilterLabel || undefined,
        blankMode: mode,
        blankRowCount: unifiedRows.length,
        onProgress: (cur, tot) => setPdfProgress({ current: cur, total: tot })
      });
      showToast(
        t(
          `✓ ${rowsToExport.length} ረድፎችን የያዘ የPDF ሰንጠረዥ በተሳካ ሁኔታ ወርዷል።`,
          `✓ Exported ${rowsToExport.length} rows to PDF.`
        )
      );
    } catch (err) {
      console.error('Payment table PDF export error:', err);
      showToast(
        t('የPDF ፋይሉን በማዘጋጀት ላይ ስህተት ተፈጥሯል።', 'Failed to generate PDF file.'),
        'err'
      );
    } finally {
      setIsExportingPdf(false);
      setPdfProgress(null);
    }
  };

  const handleFormNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || formNameMatches.items.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.min(formNameMatches.items.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = formNameMatches.items[highlightedIdx];
      if (chosen) handleSelectChurchMember(chosen);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const handleTableSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showTableSearchSuggestions || tableSearchMatches.items.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setTableSearchHighlightIdx((prev) =>
        Math.min(tableSearchMatches.items.length - 1, prev + 1)
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setTableSearchHighlightIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = tableSearchMatches.items[tableSearchHighlightIdx];
      if (chosen) {
        setSearchQuery(chosen.memberName);
        setShowTableSearchSuggestions(false);
      }
    } else if (e.key === 'Escape') {
      setShowTableSearchSuggestions(false);
    }
  };

  const isAmountsBlankOnScreen = blankMode !== 'none';

  return (
    <div className="space-y-5">
      {/* Header + 3-Way Form Mode Switch + Word / PDF / Excel Export Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-slate-100">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2 min-w-0">
            <Wallet className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>
              {blankMode === 'full_blank'
                ? t(
                    `ስም መጻፊያ ቦታ ባዶ የሆነ ሙሉ ቅጽ (${unifiedRows.length} ባዶ ረድፎች — ሐምሌ እስከ ሰኔ)`,
                    `Full Blank Collection Form with Blank Name Column (${unifiedRows.length} Rows)`
                  )
                : t(
                    `በቤተክርስቲያን ባሉት አባላት ቁጥር (${unifiedRows.length} አባላት) የተዘጋጀ ሰንጠረዥና ባዶ ቅጽ`,
                    `Full-Church Contribution Collection Table & Blank Forms (${unifiedRows.length} Members)`
                  )}
            </span>
          </h3>
          <span className="text-xs font-extrabold text-emerald-800 whitespace-nowrap shrink-0">
            {t(
              `የወንጌል አገልግሎት · የአባላት ተሳትፎ ክፍያ (${currentYear} ዓ/ም)`,
              `Evangelism Contribution Table (${currentYear})`
            )}
          </span>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <p className="text-xs text-slate-500 leading-relaxed">
            {t(
              'በማንኛውም ባዶ ስም መጻፊያ ሳጥን ላይ ሲጫኑ ወይም ሲጽፉ ከቤተክርስቲያን መረጃ ቋት ስሞችን እያመጣ ያስመርጣል። ሙሉውን በWord፣ PDF እና Excel ማውረድ ይችላሉ።',
              'Click or type inside any blank name box to browse and select members directly from the Church Master Registry. Download in Word, PDF, and Excel.'
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
            {/* 3-Way Form Mode Switch */}
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-[11px] font-extrabold gap-1 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setBlankMode('none')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  blankMode === 'none'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('የተሞላው መዝገብ', 'Active Ledger')}
              </button>
              <button
                type="button"
                onClick={() => setBlankMode('amounts_only')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  blankMode === 'amounts_only'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t(`ባዶ ቅጽ — ስሞች ያሉበት (${unifiedRows.length})`, `Blank Amounts (${unifiedRows.length})`)}
              </button>
              <button
                type="button"
                onClick={() => setBlankMode('full_blank')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  blankMode === 'full_blank'
                    ? 'bg-indigo-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t(
                  `ስም መጻፊያውም ባዶ ቅጽ (${unifiedRows.length})`,
                  `Blank Name & Amounts (${unifiedRows.length})`
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => handleExportWord()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-blue-700 hover:bg-blue-600 text-white cursor-pointer shadow-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {blankMode === 'full_blank'
                    ? t(`ስም ባዶ Word (${unifiedRows.length})`, `Blank-Name Word`)
                    : blankMode === 'amounts_only'
                      ? t(`ባዶ ቅጽ Word (${unifiedRows.length})`, `Blank Word`)
                      : t('ወደ Word አውርድ', 'Export Word')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleExportPdf()}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-700 hover:bg-rose-600 disabled:opacity-60 text-white cursor-pointer shadow-xs"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>
                  {isExportingPdf && pdfProgress
                    ? `PDF (${pdfProgress.current}/${pdfProgress.total})...`
                    : blankMode === 'full_blank'
                      ? t(`ስም ባዶ PDF (${unifiedRows.length})`, `Blank-Name PDF`)
                      : blankMode === 'amounts_only'
                        ? t(`ባዶ ቅጽ PDF (${unifiedRows.length})`, `Blank PDF`)
                        : t('ወደ PDF አውርድ', 'Export PDF')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleExportExcel()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {blankMode === 'full_blank'
                    ? t(`ስም ባዶ Excel (${unifiedRows.length})`, `Blank-Name Excel`)
                    : blankMode === 'amounts_only'
                      ? t(`ባዶ ቅጽ Excel (${unifiedRows.length})`, `Blank Excel`)
                      : t('ወደ Excel አውርድ', 'Export Excel')}
                </span>
              </button>
              <ExportPhotoButton
                targetRef={tableExportRef}
                fileName={`የወንጌል_ክፍያ_${currentYear}`}
                labelAm="በፎቶ አውርድ"
              />
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('አትም', 'Print')}</span>
              </button>
              {onSaveOverdueAlerts && (
                <button
                  type="button"
                  onClick={() => setShowOverdueModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>
                    {t(
                      `ያልከፈሉ ማሳወቂያ ላክ (${overdueSummary.totalUnpaidCount})`,
                      `Send Overdue Alerts (${overdueSummary.totalUnpaidCount})`
                    )}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{t('በሰንጠረዡ ያሉ አባላት ብዛት', 'Members in Table')}</span>
              <Users className="w-4 h-4 text-slate-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {totals.count}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {t('ወንድ', 'M')} {totals.maleCount} · {t('ሴት', 'F')} {totals.femaleCount} ·{' '}
              <span className="text-emerald-700 font-bold">
                {t('የከፈሉ/ቃል የገቡ', 'Active')} {totals.contributingCount}
              </span>
            </div>
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-blue-800">
              <span>{t('ቃል የተገባ ወርሃዊ መጠን', 'Monthly Pledged Total')}</span>
              <Coins className="w-4 h-4 text-blue-700" />
            </div>
            <div className="text-2xl font-extrabold text-blue-950 mt-1 tabular-nums">
              {totals.monthlyPledgeSum.toLocaleString()}{' '}
              <span className="text-xs font-bold">{t('ብር/ወር', 'ETB/mo')}</span>
            </div>
            <div className="text-[11px] text-blue-800 mt-0.5 tabular-nums">
              {t('የዓመቱ ቃል (12 ወር)፦', 'Annual Pledge:')} {totals.annualPledgeSum.toLocaleString()}{' '}
              {t('ብር', 'ETB')}
            </div>
          </div>

          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800">
              <span>{t('ጠቅላላ የተሰበሰበ (ሐምሌ–ሰኔ)', 'Total Collected (Hamle–Sene)')}</span>
              <Wallet className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="text-2xl font-extrabold text-emerald-950 mt-1 tabular-nums">
              {totals.totalCollected.toLocaleString()}{' '}
              <span className="text-xs font-bold">{t('ብር', 'ETB')}</span>
            </div>
            <div className="text-[11px] text-emerald-800 mt-0.5 tabular-nums">
              {t('ቀሪ የሚጠበቅ፦', 'Remaining:')}{' '}
              {Math.max(0, totals.annualPledgeSum - totals.totalCollected).toLocaleString()}{' '}
              {t('ብር', 'ETB')}
            </div>
          </div>

          <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-indigo-800">
              <span>{t('የዓመቱ አፈጻጸም (%)', 'Annual Fulfillment %')}</span>
              <CheckCircle2 className="w-4 h-4 text-indigo-700" />
            </div>
            <div className="text-2xl font-extrabold text-indigo-950 mt-1 tabular-nums">
              {totals.collectionRatePct.toFixed(1)}%
            </div>
            <div className="w-full h-1.5 bg-indigo-200 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-indigo-700 rounded-full transition-all"
                style={{ width: `${Math.min(100, totals.collectionRatePct)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-extrabold border flex items-center justify-between gap-2 print:hidden ${
            feedback.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Interactive Payment Collection Form (Collapsible) */}
      <section className="bg-white border border-slate-200 rounded-2xl print:hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {editingId
                  ? t(`የአባሉን ክፍያ ማስተካከያ (${memberName})`, `Edit Member Payment (${memberName})`)
                  : t('በስም ፍለጋ የአባል ክፍያ መመዝገቢያ ቅጽ', 'Member Contribution Entry Form')}
              </h4>
              <p className="text-[11px] text-slate-500">
                {t(
                  `ባዶው የስም መጻፊያ ሳጥን ላይ ሲጫኑ ከዋናው ቤተክርስቲያን ቋት (${churchMembers.length} አባላት) ስሞችን ያመጣል፤ ሲመርጡ መረጃው በራሱ ይሞላል።`,
                  `Click or type in the blank name box to pick from ${churchMembers.length} Church Master Registry members.`
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {linkedMemberId !== undefined && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                <UserCheck className="w-3.5 h-3.5" />
                {t('ከዋናው ቋት ተገናኝቷል', 'Linked to Master Registry')}
                {memberCode ? ` (${memberCode})` : ''}
              </span>
            )}
            {(editingId !== null || memberName || pledgedAmount) && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('ቅጹን አጽዳ / አዲስ', 'Clear Form')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowEntryForm((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold cursor-pointer"
            >
              {showEntryForm ? t('ቅጹን እጠፍ', 'Collapse Form') : t('ቅጹን ክፈት', 'Open Form')}
            </button>
          </div>
        </div>

        {showEntryForm && (
          <form onSubmit={handleSubmitForm} className="p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
              {/* Member Name with Live Portal Autocomplete from Church Master Registry */}
              <div className="md:col-span-4 relative">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t(
                    'የአባል ሙሉ ስም * (ከቤ/ክ ቋት ስም ለመምረጥ ይጫኑ ወይም ይጻፉ)',
                    'Member Full Name * (Click or Type to Select)'
                  )}
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={nameInputRef}
                    type="text"
                    required
                    value={memberName}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => {
                      window.setTimeout(() => setShowSuggestions(false), 180);
                    }}
                    onKeyDown={handleFormNameKeyDown}
                    onChange={(e) => {
                      setMemberName(e.target.value);
                      setLinkedMemberId(undefined);
                      setShowSuggestions(true);
                      setHighlightedIdx(0);
                    }}
                    placeholder={t(
                      'ስም ይጻፉ ወይም ከቋት ይምረጡ... (5,169 አባላት)',
                      'Type name or pick from registry...'
                    )}
                    className="w-full pl-8 pr-8 py-2 border border-slate-300 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
                  />
                  {memberName && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setMemberName('');
                        setLinkedMemberId(undefined);
                        setMemberCode('');
                        setShowSuggestions(true);
                        nameInputRef.current?.focus();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <AnchorDropdownPortal
                  anchorRef={nameInputRef}
                  isOpen={showSuggestions && formNameMatches.items.length > 0}
                  minWidth={360}
                >
                  <div className="px-3 py-1.5 bg-emerald-50 text-[10px] font-extrabold text-emerald-900 flex items-center justify-between sticky top-0">
                    <span>
                      {t(
                        `ከዋናው የቤ/ክ መረጃ ቋት (${churchMembers.length} አባላት)`,
                        `Church Master Registry (${formNameMatches.totalCount})`
                      )}
                    </span>
                    <span>
                      {formNameMatches.totalCount > formNameMatches.items.length
                        ? `${formNameMatches.items.length} / ${formNameMatches.totalCount}`
                        : formNameMatches.totalCount}
                    </span>
                  </div>
                  {formNameMatches.items.map((m, idx) => {
                    const alreadyRec =
                      recordedByMemberId.get(m.id) ||
                      recordedByNormName.get(normalizeAmharicSearchText(m.name));
                    const hasSavedData =
                      alreadyRec &&
                      (Number(alreadyRec.pledgedAmount) > 0 ||
                        sumMonthlyPayments(alreadyRec.monthlyPayments) > 0);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectChurchMember(m);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          idx === highlightedIdx ? 'bg-emerald-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <PersonAvatarBadge
                            name={m.name}
                            gender={m.gender}
                            photoDataUrl={m.photoDataUrl}
                            photoStorageKey={m.photoStorageKey}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 break-words leading-snug">
                              {m.name}
                            </div>
                            <div className="text-[10px] text-slate-500 break-words leading-snug">
                              {isFemale(m.gender) ? 'ሴት' : 'ወንድ'}
                              {m.age ? ` · ዕድሜ ${m.age}` : ''}
                              {m.chapel ? ` · ${m.chapel}` : ''}
                              {m.memberCode ? ` · ${m.memberCode}` : ''}
                            </div>
                          </div>
                        </div>
                        {hasSavedData ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                            {t('ክፍያ አለው', 'Has Payments')}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                            {t('ምረጥ', 'Select')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </AnchorDropdownPortal>
              </div>

              {/* Gender */}
              <div className="md:col-span-1">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('ጾታ', 'Gender')}
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value === 'ሴ' ? 'ሴ' : 'ወ')}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-white"
                >
                  <option value="ወ">{t('ወንድ', 'M')}</option>
                  <option value="ሴ">{t('ሴት', 'F')}</option>
                </select>
              </div>

              {/* Age */}
              <div className="md:col-span-1">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('ዕድሜ', 'Age')}
                </label>
                <input
                  type="text"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="ዕድሜ"
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              {/* Chapel */}
              <div className="md:col-span-3">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('ቻፕል', 'Chapel')}
                </label>
                <select
                  value={chapel}
                  onChange={(e) => setChapel(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-white"
                >
                  <option value="">{t('-- ቻፕል ይምረጡ --', '-- Select Chapel --')}</option>
                  {chapelList.map((ch) => (
                    <option key={ch} value={ch}>
                      {chapelLabel(ch)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Pledged Amount */}
              <div className="md:col-span-3">
                <label className="block font-extrabold text-slate-700 mb-1">
                  {t('ቃል የገቡት ብር መጠን (በወር)', 'Pledged Amount (Birr / Month)')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={pledgedAmount}
                    onChange={(e) => setPledgedAmount(e.target.value)}
                    placeholder="ምሳሌ፦ 200"
                    className="w-full pl-3 pr-10 py-2 border border-blue-300 bg-blue-50/40 rounded-xl font-extrabold text-blue-950 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500">
                    ብር
                  </span>
                </div>
              </div>
            </div>

            {/* 12-Month Payments Grid (Hamle to Sene) */}
            <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-slate-900">
                  {t(
                    'ከሐምሌ እስከ ሰኔ ድረስ ያለው ወርሃዊ ክፍያ መሙያ (በብር)',
                    'Monthly Payments from Hamle to Sene (ETB)'
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleFillUnfilledWithPledge}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-900 text-[11px] font-extrabold cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    {t('ያልተሞሉ ወራትን በቃል መጠን ሙላ', 'Fill Empty Months with Pledge')}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearMonths}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                  >
                    {t('ወራትን አጽዳ', 'Clear Months')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {EVANGELISM_FISCAL_MONTHS.map((m, idx) => {
                  const rawVal = monthlyPayments[m.key] || '';
                  const numVal = Number(rawVal) || 0;
                  const isPaid = numVal > 0;
                  return (
                    <div
                      key={m.key}
                      className={`rounded-xl border p-2 transition-colors ${
                        isPaid
                          ? 'bg-emerald-50/70 border-emerald-300'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-extrabold text-slate-800">
                          {idx + 1}. {m.am}
                        </label>
                        {formPledgeNum > 0 && !isPaid && (
                          <button
                            type="button"
                            onClick={() =>
                              setMonthlyPayments((prev) => ({
                                ...prev,
                                [m.key]: String(formPledgeNum)
                              }))
                            }
                            className="text-[10px] font-extrabold text-blue-700 hover:underline cursor-pointer"
                            title={t(`+${formPledgeNum} ብር ሙላ`, `Fill ${formPledgeNum} ETB`)}
                          >
                            +{formPledgeNum}
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={rawVal}
                        onChange={(e) =>
                          setMonthlyPayments((prev) => ({
                            ...prev,
                            [m.key]: e.target.value
                          }))
                        }
                        placeholder="0"
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs font-extrabold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Form Totals Bar & Submit */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
                <div className="flex flex-wrap items-center gap-4 font-bold text-slate-700 tabular-nums">
                  <span>
                    {t('ጠቅላላ የተከፈለ፦', 'Total Paid:')}{' '}
                    <strong className="text-emerald-800 text-sm">
                      {formTotalPaid.toLocaleString()} {t('ብር', 'ETB')}
                    </strong>
                  </span>
                  {formAnnualPledge > 0 && (
                    <>
                      <span>
                        {t('የ12 ወር ቃል፦', 'Annual Pledge:')}{' '}
                        <strong className="text-blue-900">
                          {formAnnualPledge.toLocaleString()} {t('ብር', 'ETB')}
                        </strong>
                      </span>
                      <span>
                        {t('ቀሪ፦', 'Balance:')}{' '}
                        <strong className="text-amber-800">
                          {Math.max(0, formAnnualPledge - formTotalPaid).toLocaleString()}{' '}
                          {t('ብር', 'ETB')}
                        </strong>
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t('ማስታወሻ (አማራጭ)...', 'Optional notes...')}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium min-w-[160px]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {editingId
                        ? t('ለውጡን አስቀምጥ', 'Update Payment Record')
                        : t('ክፍያውን መዝግብ', 'Save Payment Record')}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Full Church Member Ledger Filter & Table */}
      <section
        ref={tableExportRef}
        className="bg-white border border-slate-200 rounded-2xl"
      >
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span>
                  {blankMode === 'full_blank'
                    ? t(
                        `ስም መጻፊያ ቦታ ባዶ የሆነ ሙሉ ቅጽ (${effectiveTotalCount} ረድፎች — ከሐምሌ እስከ ሰኔ)`,
                        `Blank Name & Payment Form (${effectiveTotalCount} Rows · Hamle – Sene)`
                      )
                    : t(
                        `የ${currentYear} ዓ/ም የወንጌል አገልግሎት የአባላት ወርሃዊ ክፍያ ሰንጠረዥ (${filteredRows.length} አባላት)`,
                        `${currentYear} Evangelism Member Monthly Payment Table (${filteredRows.length} Members)`
                      )}
                </span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {blankMode === 'full_blank'
                  ? t(
                      'ማንኛውንም ባዶ ስም መጻፊያ ሳጥን ላይ ሲጫኑ ከቤተክርስቲያን መረጃ ቋት ስሞችን እያመጣ ያስመርጣል፤ ሙሉውን በWord፣ PDF እና Excel ማውረድ ይችላሉ።',
                      'Click any blank name box to browse and select members from the Church Registry, or export the blank sheets in Word, PDF, and Excel.'
                    )
                  : t(
                      'ማንኛውንም የወር ሳጥን በመጫን ቁጥር ያስገቡ። ከስም በተጨማሪ ስም መጻፊያውም ባዶ የሆነ ቅጽ በWord፣ PDF እና Excel ማውረድ ይችላሉ።',
                      'Type directly inside any cell, or download filled, blank-amount, or blank-name sheets in Word, PDF, and Excel.'
                    )}
              </p>
            </div>

            {/* Direct 1-click Blank-Name Form Download Buttons right inside Table Toolbar */}
            <div className="flex flex-wrap items-center gap-1.5 print:hidden">
              <button
                type="button"
                onClick={() => handleExportWord('full_blank')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                title={t(
                  `ስም መጻፊያ ቦታ ባዶ የሆነ ${unifiedRows.length} ረድፍ ቅጽ በWord አውርድ`,
                  'Download Blank-Name Word Form'
                )}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{t(`ስም ባዶ Word (${unifiedRows.length})`, 'Blank-Name Word')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportPdf('full_blank')}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                title={t(
                  `ስም መጻፊያ ቦታ ባዶ የሆነ ${unifiedRows.length} ረድፍ ቅጽ በPDF አውርድ`,
                  'Download Blank-Name PDF Form'
                )}
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>
                  {isExportingPdf && pdfProgress
                    ? `PDF ${pdfProgress.current}/${pdfProgress.total}`
                    : t(`ስም ባዶ PDF (${unifiedRows.length})`, 'Blank-Name PDF')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleExportExcel('full_blank')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                title={t(
                  `ስም መጻፊያ ቦታ ባዶ የሆነ ${unifiedRows.length} ረድፍ ቅጽ በExcel አውርድ`,
                  'Download Blank-Name Excel Form'
                )}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t(`ስም ባዶ Excel (${unifiedRows.length})`, 'Blank-Name Excel')}</span>
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setBlankMode('none');
                  setStatusFilter('all');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  blankMode === 'none' && statusFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t(`ሁሉም የቤ/ክ አባላት (${statusCounts.all})`, `All Members (${statusCounts.all})`)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBlankMode('none');
                  setStatusFilter('active');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  blankMode === 'none' && statusFilter === 'active'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {t(`የከፈሉ / ቃል የገቡ (${statusCounts.active})`, `Active (${statusCounts.active})`)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBlankMode('none');
                  setStatusFilter('empty');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  blankMode === 'none' && statusFilter === 'empty'
                    ? 'bg-amber-700 text-white'
                    : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                }`}
              >
                {t(`ገና ያልተሞሉ (${statusCounts.empty})`, `Unfilled (${statusCounts.empty})`)}
              </button>
              <button
                type="button"
                onClick={() => setBlankMode('full_blank')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                  blankMode === 'full_blank'
                    ? 'bg-indigo-700 text-white'
                    : 'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
                }`}
              >
                {t(
                  `ስም መጻፊያ ባዶ ቅጽ (${unifiedRows.length})`,
                  `Blank-Name Sheet (${unifiedRows.length})`
                )}
              </button>
            </div>

            {blankMode !== 'full_blank' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[230px] sm:min-w-[280px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={tableSearchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => setShowTableSearchSuggestions(true)}
                    onBlur={() => {
                      window.setTimeout(() => setShowTableSearchSuggestions(false), 180);
                    }}
                    onKeyDown={handleTableSearchKeyDown}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowTableSearchSuggestions(true);
                      setTableSearchHighlightIdx(0);
                    }}
                    placeholder={t(
                      'የአባል ስም ሲጽፉ ስማቸው ይወጣል...',
                      'Type member name for instant list...'
                    )}
                    className="w-full pl-8 pr-8 py-1.5 border border-slate-300 rounded-xl text-xs font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSearchQuery('');
                        setShowTableSearchSuggestions(false);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <AnchorDropdownPortal
                    anchorRef={tableSearchInputRef}
                    isOpen={showTableSearchSuggestions && tableSearchMatches.items.length > 0}
                    minWidth={340}
                  >
                    <div className="px-3 py-1.5 bg-emerald-50 text-[10px] font-extrabold text-emerald-900 flex items-center justify-between sticky top-0">
                      <span>{t('ከቤ/ክ ቋት የተገኙ የአባላት ስሞች', 'Matching Member Names')}</span>
                      <span>
                        {tableSearchMatches.totalCount > tableSearchMatches.items.length
                          ? `${tableSearchMatches.items.length} / ${tableSearchMatches.totalCount}`
                          : tableSearchMatches.totalCount}
                      </span>
                    </div>
                    {tableSearchMatches.items.map((row, idx) => (
                      <div
                        key={row.rowKey}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchQuery(row.memberName);
                          setShowTableSearchSuggestions(false);
                        }}
                        className={`px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          idx === tableSearchHighlightIdx ? 'bg-emerald-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 break-words leading-snug">
                            {row.memberName}
                          </div>
                          <div className="text-[10px] text-slate-500 break-words leading-snug">
                            {row.gender === 'ሴ' ? 'ሴት' : 'ወንድ'}
                            {row.age ? ` · ዕድሜ ${row.age}` : ''}
                            {row.chapel ? ` · ${row.chapel}` : ''}
                            {row.memberCode ? ` · ${row.memberCode}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            loadRowIntoForm(row);
                            setShowTableSearchSuggestions(false);
                          }}
                          className="px-2 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[10px] font-extrabold shrink-0 cursor-pointer"
                        >
                          {t('በቅጽ ሙላ', 'Fill Form')}
                        </button>
                      </div>
                    ))}
                  </AnchorDropdownPortal>
                </div>

                <div className="inline-flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={chapelFilter}
                    onChange={(e) => setChapelFilter(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                  >
                    <option value="all">{t('ሁሉም ቻፕሎች', 'All Chapels')}</option>
                    {chapelList.map((ch) => (
                      <option key={ch} value={ch}>
                        {chapelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value as 'all' | 'ወ' | 'ሴ')}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50"
                >
                  <option value="all">{t('ሁሉም ጾታ', 'All Genders')}</option>
                  <option value="ወ">{t('ወንድ ብቻ', 'Male')}</option>
                  <option value="ሴ">{t('ሴት ብቻ', 'Female')}</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {visibleRows.kind === 'rows' && visibleRows.items.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 space-y-2">
            <Wallet className="w-9 h-9 text-slate-300 mx-auto" />
            <div className="font-bold text-slate-700">
              {churchMembers.length === 0
                ? t(
                    'በዋናው የቤተክርስቲያን አባላት ቋት ውስጥ የተመዘገበ አባል የለም፤ ከላይ ባለው ቅጽ አባላትን መመዝገብ ይችላሉ።',
                    'No members found in the Church Master Registry yet. Use the form above to add contributors.'
                  )
                : t('በተመረጠው ማጣሪያ መሰረት የተገኘ አባል የለም።', 'No members match the selected filter.')}
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold">
                    <th className="py-2.5 px-2.5 text-center w-10">ተ.ቁ</th>
                    <th className="py-2.5 px-3 text-left sticky left-0 bg-slate-50 z-10 min-w-[205px] border-r border-slate-200">
                      {t('የአባል ሙሉ ስም', 'Member Name')}
                    </th>
                    <th className="py-2.5 px-2 text-center">{t('ጾታ', 'Sex')}</th>
                    <th className="py-2.5 px-2 text-center">{t('ዕድሜ', 'Age')}</th>
                    <th className="py-2.5 px-2.5 text-left min-w-[100px]">{t('ቻፕል', 'Chapel')}</th>
                    <th className="py-2.5 px-2.5 text-right min-w-[90px] bg-blue-50/60 text-blue-950">
                      {t('ቃል የገቡት', 'Pledged')}
                    </th>
                    {EVANGELISM_FISCAL_MONTHS.map((m) => (
                      <th key={m.key} className="py-2.5 px-1.5 text-center min-w-[68px]">
                        {m.am}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right min-w-[92px] bg-emerald-50/70 text-emerald-950">
                      {t('ጠቅላላ የተከፈለ', 'Total Paid')}
                    </th>
                    <th className="py-2.5 px-3 text-right min-w-[88px]">
                      {t('ቀሪ ሂሳብ', 'Balance')}
                    </th>
                    <th className="py-2.5 px-2.5 text-right print:hidden">
                      {t('ድርጊት', 'Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.kind === 'blank_numbers'
                    ? visibleRows.numbers.map((rowNum) => (
                        <BlankNameTableRow
                          key={rowNum}
                          rowNumber={rowNum}
                          draft={blankRowDrafts[rowNum]}
                          chapelList={chapelList}
                          indexedChurchMembers={indexedChurchMembers}
                          recordedByMemberId={recordedByMemberId}
                          recordedByNormName={recordedByNormName}
                          onChangeDraft={(num, next) =>
                            setBlankRowDrafts((prev) => ({ ...prev, [num]: next }))
                          }
                          onSaveRow={handleSaveBlankDraftRow}
                        />
                      ))
                    : visibleRows.items.map(({ row, rowNumber }) => {
                        return (
                          <tr key={row.rowKey} className="hover:bg-slate-50/70">
                            <td className="py-2 px-2.5 text-center text-slate-400 font-bold">
                              {rowNumber}
                            </td>
                            <td className="py-2 px-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                              <div className="font-extrabold text-slate-900 break-words leading-snug max-w-[185px]">
                                {row.memberName}
                              </div>
                              {row.memberCode && (
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {row.memberCode}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2 text-center font-bold text-slate-700">
                              {row.gender}
                            </td>
                            <td className="py-2 px-2 text-center text-slate-600">
                              {row.age ?? '—'}
                            </td>
                            <td className="py-2 px-2.5 text-slate-700 font-semibold whitespace-nowrap">
                              {row.chapel || '—'}
                            </td>
                            <td className="py-1.5 px-1.5 text-right bg-blue-50/30">
                              <InlineAmountCell
                                value={isAmountsBlankOnScreen ? 0 : row.pledgedAmount}
                                variant="pledge"
                                disabled={isAmountsBlankOnScreen}
                                onCommit={(val) =>
                                  handleInlineCellCommit(row, 'pledgedAmount', val)
                                }
                              />
                            </td>
                            {EVANGELISM_FISCAL_MONTHS.map((m) => (
                              <td key={m.key} className="py-1.5 px-1 text-center">
                                <InlineAmountCell
                                  value={
                                    isAmountsBlankOnScreen
                                      ? 0
                                      : Number(row.monthlyPayments?.[m.key]) || 0
                                  }
                                  variant="month"
                                  disabled={isAmountsBlankOnScreen}
                                  onCommit={(val) => handleInlineCellCommit(row, m.key, val)}
                                />
                              </td>
                            ))}
                            <td className="py-2 px-3 text-right font-extrabold text-emerald-800 bg-emerald-50/40 whitespace-nowrap">
                              {isAmountsBlankOnScreen
                                ? ''
                                : row.totalPaid > 0
                                  ? row.totalPaid.toLocaleString()
                                  : '0'}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-amber-800 whitespace-nowrap">
                              {isAmountsBlankOnScreen
                                ? ''
                                : row.annualPledge > 0
                                  ? row.balance.toLocaleString()
                                  : '—'}
                            </td>
                            <td className="py-2 px-2.5 text-right whitespace-nowrap print:hidden">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => loadRowIntoForm(row)}
                                  className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                                  title={t('በቅጹ ውስጥ አስተካክል', 'Edit in Form')}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {row.savedRecordId !== undefined &&
                                  (confirmDeleteId === row.savedRecordId ? (
                                    <span className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteRecord(row.savedRecordId!)}
                                        className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                      >
                                        {t('አረጋግጥ', 'Yes')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                                      >
                                        {t('ተው', 'No')}
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(row.savedRecordId!)}
                                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                      title={t('ክፍያ አጽዳ', 'Clear Saved Payments')}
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
                <tfoot>
                  <tr className="bg-slate-900 text-white font-extrabold">
                    <td colSpan={2} className="py-2.5 px-3 sticky left-0 bg-slate-900 z-10">
                      {t(`ጠቅላላ ድምር (${effectiveTotalCount})`, `Totals (${effectiveTotalCount})`)}
                    </td>
                    <td colSpan={3} className="py-2.5 px-2 text-center text-[11px] text-slate-300">
                      {blankMode === 'full_blank'
                        ? ''
                        : `ወ:${totals.maleCount} · ሴ:${totals.femaleCount}`}
                    </td>
                    <td className="py-2.5 px-2.5 text-right text-blue-200">
                      {isAmountsBlankOnScreen ? '' : totals.monthlyPledgeSum.toLocaleString()}
                    </td>
                    {EVANGELISM_FISCAL_MONTHS.map((m) => (
                      <td key={m.key} className="py-2.5 px-1.5 text-right text-[11px]">
                        {isAmountsBlankOnScreen
                          ? ''
                          : totals.monthlySums[m.key] > 0
                            ? totals.monthlySums[m.key].toLocaleString()
                            : '0'}
                      </td>
                    ))}
                    <td className="py-2.5 px-3 text-right text-emerald-300">
                      {isAmountsBlankOnScreen ? '' : totals.totalCollected.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300">
                      {isAmountsBlankOnScreen
                        ? ''
                        : Math.max(0, totals.annualPledgeSum - totals.totalCollected).toLocaleString()}
                    </td>
                    <td className="print:hidden" />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
              <div className="text-slate-600 font-bold tabular-nums">
                {t(
                  `ከ${effectiveTotalCount} ረድፎች ውስጥ ${visibleRows.startNum}–${visibleRows.endNum} እየታየ ነው (Word፣ PDF እና Excel ሙሉውን ${effectiveTotalCount} ያወርዳሉ)`,
                  `Showing ${visibleRows.startNum}–${visibleRows.endNum} of ${effectiveTotalCount} rows (exports include all ${effectiveTotalCount})`
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={String(pageSize)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setPageSize(v === 'all' ? 'all' : Number(v));
                  }}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-xs font-bold text-slate-700"
                >
                  <option value="50">{t('በገጽ 50', '50 / page')}</option>
                  <option value="100">{t('በገጽ 100', '100 / page')}</option>
                  <option value="200">{t('በገጽ 200', '200 / page')}</option>
                  <option value="all">
                    {t(`ሁሉንም አሳይ (${effectiveTotalCount})`, `Show All (${effectiveTotalCount})`)}
                  </option>
                </select>

                {totalPages > 1 && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safeCurrentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-2.5 font-extrabold text-slate-700 tabular-nums">
                      {safeCurrentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeCurrentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      {onSaveOverdueAlerts && (
        <EvangelismOverdueAlertModal
          isOpen={showOverdueModal}
          onClose={() => setShowOverdueModal(false)}
          currentYear={currentYear}
          records={records}
          churchMembers={churchMembers}
          alerts={overdueAlerts}
          onSaveAlerts={onSaveOverdueAlerts}
        />
      )}
    </div>
  );
};
