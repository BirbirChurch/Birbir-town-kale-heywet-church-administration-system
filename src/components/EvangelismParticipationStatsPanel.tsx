import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Users,
  UserCheck,
  Wallet,
  UserX,
  UserMinus,
  Search,
  Download,
  Printer,
  UserPlus,
  CheckCircle2,
  Percent,
  Church,
  Upload,
  FileSpreadsheet,
  FileText,
  X,
  Loader2,
  Trash2,
  AlertCircle
} from 'lucide-react';
import {
  ChurchMember,
  DepartmentMemberRecord,
  EvangelismMemberStatus
} from '../types';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { useLanguage } from '../context/LanguageContext';
import { generateUniqueId } from '../utils/idGenerator';
import { formatDualDateTimeText, getAdjustedNow } from '../utils/ethiopianDate';
import { mapToOfficialChapel, normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';
import {
  computeChapelEvangelismBreakdown,
  EVANGELISM_MASTER_STATUS_META,
  mapDeptEvangelismStatusToMaster,
  MemberMinistryProfile
} from '../utils/memberMinistryProfile';
import {
  EvangelismFileParseResult,
  EvangelismImportStatusKey,
  IMPORT_STATUS_MASTER_MAP,
  IMPORT_STATUS_STORED_MAP,
  ParsedEvangelismMemberCandidate,
  downloadEvangelismImportTemplate,
  parseEvangelismMembersFile
} from '../utils/evangelismMemberImporter';
import { ExportPhotoButton } from './ExportPhotoButton';

export type EvangelismStatusKey =
  | 'paying'
  | 'active_unpaid'
  | 'discontinued'
  | 'not_participating';

export const EVANGELISM_STATUS_LABELS: Record<
  EvangelismStatusKey,
  { am: string; en: string; storedValue: string; badgeClass: string }
> = {
  paying: {
    am: 'አባል — እየከፈለ ያለ',
    en: 'Member — Currently Paying',
    storedValue: 'እየከፈለ ያለ',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200'
  },
  active_unpaid: {
    am: 'አባል — በአገልግሎት ላይ (ክፍያ ያልጀመረ)',
    en: 'Active Member (Not Paying Yet)',
    storedValue: 'ንቁ',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-200'
  },
  discontinued: {
    am: 'አገልግሎቱን ሙሉ በሙሉ ያቋረጠ',
    en: 'Completely Discontinued',
    storedValue: 'ሙሉ በሙሉ ያቋረጠ',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-200'
  },
  not_participating: {
    am: 'በአገልግሎቱ ሙሉ በሙሉ ያልተሳተፈ',
    en: 'Not Participating at All',
    storedValue: 'ሙሉ በሙሉ ያልተሳተፈ',
    badgeClass: 'bg-slate-200 text-slate-800 border-slate-300'
  }
};

export function classifyEvangelismMemberStatus(status?: string): EvangelismStatusKey {
  const s = String(status || '').trim().toLowerCase();
  if (!s) return 'active_unpaid';
  if (s.includes('ያቋረጠ') || s.includes('አቋርጧል') || s.includes('discontinu') || s.includes('stop')) {
    return 'discontinued';
  }
  if (s.includes('ያልተሳተፈ') || s.includes('not participating') || s.includes('non-part')) {
    return 'not_participating';
  }
  if (s.includes('እየከፈለ') || s.includes('paying') || s.includes('contributing')) {
    return 'paying';
  }
  return 'active_unpaid';
}

function isFemaleGender(gender?: string): boolean {
  const g = String(gender || '').trim().toLowerCase();
  return g === 'ሴ' || g.includes('ሴት') || g === 'f' || g === 'female';
}

function formatPct(part: number, whole: number): string {
  if (!whole || whole <= 0) return '0.0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
}

export interface GenderPctRow {
  id: string;
  titleAm: string;
  titleEn: string;
  subtitleAm: string;
  subtitleEn: string;
  male: number;
  female: number;
  total: number;
  malePctDisplay: string;
  femalePctDisplay: string;
  churchSharePct: number;
  churchShareDisplay: string;
  evangShareDisplay: string;
  accentClass: string;
  barClass: string;
}

export function computeEvangelismParticipationStats(
  churchMembers: ChurchMember[],
  evangMembers: DepartmentMemberRecord[]
): {
  rows: GenderPctRow[];
  churchTotal: number;
  churchMale: number;
  churchFemale: number;
  evangMemberTotal: number;
  payingTotal: number;
  discontinuedTotal: number;
  notParticipatingTotal: number;
} {
  let churchMale = 0;
  let churchFemale = 0;
  const masterEvangByNormName = new Map<string, EvangelismStatusKey>();

  const evangDeptByNormName = new Map<
    string,
    { status: EvangelismStatusKey; female: boolean }
  >();
  evangMembers.forEach((m) => {
    const key = normalizeAmharicSearchText(m.name);
    if (!key) return;
    evangDeptByNormName.set(key, {
      status: classifyEvangelismMemberStatus(m.status),
      female: isFemaleGender(m.gender)
    });
  });

  const toStatsKey = (ms: EvangelismMemberStatus): EvangelismStatusKey =>
    ms === 'paying'
      ? 'paying'
      : ms === 'unpaid'
      ? 'active_unpaid'
      : ms === 'discontinued'
      ? 'discontinued'
      : 'not_participating';

  let payingMale = 0;
  let payingFemale = 0;
  let activeUnpaidMale = 0;
  let activeUnpaidFemale = 0;
  let discMale = 0;
  let discFemale = 0;
  let explicitNotPartMale = 0;
  let explicitNotPartFemale = 0;

  const seenEvangKeys = new Set<string>();

  churchMembers.forEach((cm) => {
    const fem = isFemaleGender(cm.gender);
    if (fem) churchFemale += 1;
    else churchMale += 1;

    const norm = normalizeAmharicSearchText(cm.name);
    const deptMatch = norm ? evangDeptByNormName.get(norm) : undefined;
    if (norm && deptMatch) seenEvangKeys.add(norm);

    let resolved: EvangelismStatusKey | null = null;
    if (deptMatch) {
      resolved = deptMatch.status;
    } else if (cm.evangelismStatus) {
      resolved = toStatsKey(cm.evangelismStatus);
    }

    if (resolved) {
      if (norm) masterEvangByNormName.set(norm, resolved);
      if (resolved === 'paying') {
        if (fem) payingFemale += 1;
        else payingMale += 1;
      } else if (resolved === 'active_unpaid') {
        if (fem) activeUnpaidFemale += 1;
        else activeUnpaidMale += 1;
      } else if (resolved === 'discontinued') {
        if (fem) discFemale += 1;
        else discMale += 1;
      } else {
        if (fem) explicitNotPartFemale += 1;
        else explicitNotPartMale += 1;
      }
    }
  });

  // Also include Evangelism roster members not matched in ChurchMember
  const churchTotal = churchMembers.length;
  evangMembers.forEach((m) => {
    const norm = normalizeAmharicSearchText(m.name);
    if (norm && seenEvangKeys.has(norm)) return;
    if (norm) seenEvangKeys.add(norm);
    const fem = isFemaleGender(m.gender);
    const kind = classifyEvangelismMemberStatus(m.status);
    if (kind === 'paying') {
      if (fem) payingFemale += 1;
      else payingMale += 1;
    } else if (kind === 'active_unpaid') {
      if (fem) activeUnpaidFemale += 1;
      else activeUnpaidMale += 1;
    } else if (kind === 'discontinued') {
      if (fem) discFemale += 1;
      else discMale += 1;
    } else {
      if (fem) explicitNotPartFemale += 1;
      else explicitNotPartMale += 1;
    }
  });

  // Active Evangelism members = Paying + Active Non-Paying
  const evangMale = payingMale + activeUnpaidMale;
  const evangFemale = payingFemale + activeUnpaidFemale;
  const evangTotal = evangMale + evangFemale;

  const payingTotal = payingMale + payingFemale;
  const discTotal = discMale + discFemale;

  // Church members who never participated = remaining church members outside active + discontinued,
  // or explicit "ሙሉ በሙሉ ያልተሳተፈ" entries if greater.
  const notPartMale = Math.max(explicitNotPartMale, churchMale - evangMale - discMale);
  const notPartFemale = Math.max(explicitNotPartFemale, churchFemale - evangFemale - discFemale);
  const notPartTotal = notPartMale + notPartFemale;

  const rows: GenderPctRow[] = [
    {
      id: 'church_total',
      titleAm: '1. ከቤተክርስቲያኒቱ አጠቃላይ አባላት',
      titleEn: '1. Total Church Members (Baseline)',
      subtitleAm: 'በቤተክርስቲያን ዋና መረጃ ቋት የተመዘገቡ አጠቃላይ አባላት (100%)',
      subtitleEn: 'All registered members in the Church Master Registry (100%)',
      male: churchMale,
      female: churchFemale,
      total: churchTotal,
      malePctDisplay: formatPct(churchMale, churchTotal),
      femalePctDisplay: formatPct(churchFemale, churchTotal),
      churchSharePct: churchTotal > 0 ? 100 : 0,
      churchShareDisplay: churchTotal > 0 ? '100.0%' : '0.0%',
      evangShareDisplay: '—',
      accentClass: 'bg-slate-900 text-white border-slate-900',
      barClass: 'bg-slate-800'
    },
    {
      id: 'evang_members',
      titleAm: '2. የወንጌል አገልግሎት አባል የሆኑ',
      titleEn: '2. Evangelism Ministry Members',
      subtitleAm: 'በወንጌል አገልግሎት ውስጥ በአባልነት የተመዘገቡ (እየከፈሉ ያሉ + ንቁ አባላት)',
      subtitleEn: 'Active registered Evangelism Ministry members (Paying + Active)',
      male: evangMale,
      female: evangFemale,
      total: evangTotal,
      malePctDisplay: formatPct(evangMale, churchMale),
      femalePctDisplay: formatPct(evangFemale, churchFemale),
      churchSharePct: churchTotal > 0 ? (evangTotal / churchTotal) * 100 : 0,
      churchShareDisplay: formatPct(evangTotal, churchTotal),
      evangShareDisplay: evangTotal > 0 ? '100.0%' : '0.0%',
      accentClass: 'bg-blue-50 text-blue-950 border-blue-200',
      barClass: 'bg-blue-700'
    },
    {
      id: 'paying_members',
      titleAm: '3. አሁን በአገልግሎቱ አባል ሆኖ እየከፈሉ ያሉ',
      titleEn: '3. Currently Active & Paying Members',
      subtitleAm: 'በአገልግሎቱ ውስጥ አባል ሆነው መደበኛ መዋጮ/ድጋፍ እየከፈሉ ያሉ',
      subtitleEn: 'Active Evangelism members currently contributing / paying',
      male: payingMale,
      female: payingFemale,
      total: payingTotal,
      malePctDisplay: formatPct(payingMale, churchMale),
      femalePctDisplay: formatPct(payingFemale, churchFemale),
      churchSharePct: churchTotal > 0 ? (payingTotal / churchTotal) * 100 : 0,
      churchShareDisplay: formatPct(payingTotal, churchTotal),
      evangShareDisplay: formatPct(payingTotal, evangTotal),
      accentClass: 'bg-emerald-50 text-emerald-950 border-emerald-200',
      barClass: 'bg-emerald-600'
    },
    {
      id: 'discontinued',
      titleAm: '4. አገልግሎቱን ሙሉ በሙሉ ያቋረጡ',
      titleEn: '4. Completely Discontinued Ministry',
      subtitleAm: 'በአገልግሎቱ ተሳትፈው ሙሉ በሙሉ ያቋረጡ አባላት',
      subtitleEn: 'Members who completely stopped / discontinued Evangelism participation',
      male: discMale,
      female: discFemale,
      total: discTotal,
      malePctDisplay: formatPct(discMale, churchMale),
      femalePctDisplay: formatPct(discFemale, churchFemale),
      churchSharePct: churchTotal > 0 ? (discTotal / churchTotal) * 100 : 0,
      churchShareDisplay: formatPct(discTotal, churchTotal),
      evangShareDisplay: '—',
      accentClass: 'bg-rose-50 text-rose-950 border-rose-200',
      barClass: 'bg-rose-600'
    },
    {
      id: 'not_participating',
      titleAm: '5. በአገልግሎቱ ሙሉ በሙሉ ያልተሳተፉ',
      titleEn: '5. Completely Not Participating',
      subtitleAm: 'ከቤተክርስቲያን አባላት መካከል በወንጌል አገልግሎቱ ሙሉ በሙሉ ያልተሳተፉ',
      subtitleEn: 'Church members who have not participated in Evangelism at all',
      male: notPartMale,
      female: notPartFemale,
      total: notPartTotal,
      malePctDisplay: formatPct(notPartMale, churchMale),
      femalePctDisplay: formatPct(notPartFemale, churchFemale),
      churchSharePct: churchTotal > 0 ? (notPartTotal / churchTotal) * 100 : 0,
      churchShareDisplay: formatPct(notPartTotal, churchTotal),
      evangShareDisplay: '—',
      accentClass: 'bg-amber-50 text-amber-950 border-amber-200',
      barClass: 'bg-amber-600'
    }
  ];

  return {
    rows,
    churchTotal,
    churchMale,
    churchFemale,
    evangMemberTotal: evangTotal,
    payingTotal,
    discontinuedTotal: discTotal,
    notParticipatingTotal: notPartTotal
  };
}

interface EvangelismParticipationStatsPanelProps {
  currentYear: string;
  churchMembers: ChurchMember[];
  evangMembers: DepartmentMemberRecord[];
  onSaveMembers: (nextMembers: DepartmentMemberRecord[]) => void;
  onUpdateChurchMember?: (member: ChurchMember) => void;
  onOpenAddMember: () => void;
}

export const EvangelismParticipationStatsPanel: React.FC<
  EvangelismParticipationStatsPanelProps
> = ({
  currentYear,
  churchMembers,
  evangMembers,
  onSaveMembers,
  onUpdateChurchMember,
  onOpenAddMember
}) => {
  const { t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<'all' | EvangelismStatusKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncDefaultStatus, setSyncDefaultStatus] = useState<EvangelismStatusKey>('not_participating');
  const [notice, setNotice] = useState('');

  // Excel / Word / PDF Import Modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importDefaultStatus, setImportDefaultStatus] =
    useState<EvangelismImportStatusKey>('paying');
  const [importMode, setImportMode] = useState<'upsert' | 'append_only' | 'replace'>('upsert');
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [parseError, setParseError] = useState('');
  const [parseResult, setParseResult] = useState<EvangelismFileParseResult | null>(null);
  const [parsedCandidates, setParsedCandidates] = useState<ParsedEvangelismMemberCandidate[]>([]);
  const [lastUploadedFile, setLastUploadedFile] = useState<File | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 5500);
  };

  const stats = useMemo(
    () => computeEvangelismParticipationStats(churchMembers, evangMembers),
    [churchMembers, evangMembers]
  );

  const chapelBreakdown = useMemo(() => {
    const deptByNorm = new Map<string, EvangelismMemberStatus>();
    evangMembers.forEach((em) => {
      const k = normalizeAmharicSearchText(em.name);
      if (k) deptByNorm.set(k, mapDeptEvangelismStatusToMaster(em.status));
    });

    const profileMap = new Map<number, MemberMinistryProfile>();
    churchMembers.forEach((cm) => {
      const k = normalizeAmharicSearchText(cm.name);
      const deptSt = k ? deptByNorm.get(k) : undefined;
      const resolved = deptSt || cm.evangelismStatus || 'not_member';
      profileMap.set(cm.id, {
        serviceRoles: cm.serviceRoles || [],
        autoServiceRoles: [],
        evangelismStatus: resolved,
        evangelismFromDept: Boolean(deptSt && !cm.evangelismStatus),
        spiritualCourses: cm.spiritualCourses || [],
        autoSpiritualCourses: [],
        linkedSectorRecords: cm.linkedSectorRecords || [],
        linkedSectorIds: cm.linkedSectorIds || []
      });
    });

    return computeChapelEvangelismBreakdown(churchMembers, profileMap, DEFAULT_CHAPELS);
  }, [churchMembers, evangMembers]);

  const missingChurchCount = useMemo(() => {
    const existingNames = new Set(evangMembers.map((m) => m.name.trim()));
    return churchMembers.filter((cm) => cm.name?.trim() && !existingNames.has(cm.name.trim())).length;
  }, [churchMembers, evangMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evangMembers.filter((m) => {
      if (statusFilter !== 'all' && classifyEvangelismMemberStatus(m.status) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.roleOrClass || '').toLowerCase().includes(q)
      );
    });
  }, [evangMembers, statusFilter, searchQuery]);

  const handleSyncAllChurchMembers = () => {
    if (churchMembers.length === 0) {
      showNotice(
        t('በቤተክርስቲያን ዋና መረጃ ቋት ውስጥ የተመዘገቡ አባላት የሉም።', 'No members in Church Master Registry yet.')
      );
      return;
    }
    const existingNames = new Set(evangMembers.map((m) => m.name.trim()));
    const statusLabel = EVANGELISM_STATUS_LABELS[syncDefaultStatus].storedValue;
    const toAdd: DepartmentMemberRecord[] = [];
    churchMembers.forEach((cm) => {
      const cleanName = String(cm.name || '').trim();
      if (!cleanName || existingNames.has(cleanName)) return;
      existingNames.add(cleanName);
      toAdd.push({
        id: generateUniqueId(),
        name: cleanName,
        gender: isFemaleGender(cm.gender) ? 'ሴ' : 'ወ',
        age: cm.age,
        phone: cm.phone,
        roleOrClass: 'የወንጌል አገልግሎት ተሳታፊ',
        educationOrLevel: cm.educationLevel,
        status: statusLabel,
        notes: cm.chapel ? `ከ${cm.chapel} ዋና ቋት` : 'ከዋናው ቋት'
      });
    });

    if (toAdd.length === 0) {
      showNotice(
        t(
          'ሁሉም የቤተክርስቲያኒቱ አባላት ቀድሞውኑ በወንጌል አገልግሎት ዝርዝር ውስጥ ተካተዋል።',
          'All church members are already included in the Evangelism roster.'
        )
      );
      return;
    }
    onSaveMembers([...evangMembers, ...toAdd]);
    showNotice(
      t(
        `✓ ${toAdd.length} አባላት ከዋናው የቤተክርስቲያን ቋት በ"${EVANGELISM_STATUS_LABELS[syncDefaultStatus].am}" ሁኔታ ገብተዋል!`,
        `Synced ${toAdd.length} members as "${EVANGELISM_STATUS_LABELS[syncDefaultStatus].en}"!`
      )
    );
  };

  const handleChangeMemberStatus = (memberId: number, nextKey: EvangelismStatusKey) => {
    const nextValue = EVANGELISM_STATUS_LABELS[nextKey].storedValue;
    const targetMember = evangMembers.find((m) => m.id === memberId);
    onSaveMembers(
      evangMembers.map((m) => (m.id === memberId ? { ...m, status: nextValue } : m))
    );
    if (targetMember && onUpdateChurchMember) {
      const norm = normalizeAmharicSearchText(targetMember.name);
      const matchedCm = churchMembers.find(
        (cm) => normalizeAmharicSearchText(cm.name) === norm
      );
      if (matchedCm) {
        onUpdateChurchMember({
          ...matchedCm,
          evangelismStatus: IMPORT_STATUS_MASTER_MAP[nextKey]
        });
      }
    }
  };

  const openImportModal = () => {
    setParseError('');
    setParseResult(null);
    setParsedCandidates([]);
    setLastUploadedFile(null);
    setIsImportModalOpen(true);
  };

  const runFileParse = async (file: File, fallbackStatus: EvangelismImportStatusKey) => {
    setIsParsingFile(true);
    setParseError('');
    try {
      const result = await parseEvangelismMembersFile({
        file,
        defaultStatus: fallbackStatus,
        churchMembers
      });
      setParseResult(result);
      setParsedCandidates(result.records);
      if (result.records.length === 0) {
        setParseError(
          result.warnings[0] ||
            t(
              'ከፋይሉ ውስጥ የተነበበ የአባላት ስም አልተገኘም። እባክዎ የስም እና የሁኔታ ዓምዶችን (ወይም ናሙና Excel) ይፈትሹ።',
              'No member records could be extracted from this file. Check column headings or try the sample template.'
            )
        );
      }
    } catch (err: any) {
      setParseError(
        err?.message ||
          t(
            'ፋይሉን ማንበብ አልተቻለም። ትክክለኛ Excel (.xlsx), Word (.docx) ወይም PDF መሆኑን ያረጋግጡ።',
            'Failed to parse file. Ensure it is a valid Excel (.xlsx), Word (.docx), or PDF document.'
          )
      );
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleFileSelected = async (file?: File | null) => {
    if (!file) return;
    setLastUploadedFile(file);
    await runFileParse(file, importDefaultStatus);
  };

  const handleImportDefaultStatusChange = async (nextStatus: EvangelismImportStatusKey) => {
    setImportDefaultStatus(nextStatus);
    if (lastUploadedFile) {
      await runFileParse(lastUploadedFile, nextStatus);
    }
  };

  const importPreviewSummary = useMemo(() => {
    const counts = {
      total: parsedCandidates.length,
      male: 0,
      female: 0,
      paying: 0,
      active_unpaid: 0,
      discontinued: 0,
      not_participating: 0,
      matchedChurch: 0
    };
    parsedCandidates.forEach((c) => {
      if (c.gender === 'ሴ') counts.female += 1;
      else counts.male += 1;
      counts[c.statusKey] += 1;
      if (c.matchedChurchMemberId) counts.matchedChurch += 1;
    });
    return counts;
  }, [parsedCandidates]);

  const handleConfirmImport = () => {
    if (parsedCandidates.length === 0) return;

    const toDeptRecord = (
      c: ParsedEvangelismMemberCandidate,
      existing?: DepartmentMemberRecord
    ): DepartmentMemberRecord => ({
      ...(existing || {}),
      id: existing ? existing.id : generateUniqueId(),
      name: c.name,
      gender: c.gender,
      age: c.age ?? existing?.age,
      phone: c.phone || existing?.phone,
      roleOrClass: c.roleOrClass || existing?.roleOrClass || 'የወንጌል አገልግሎት ተሳታፊ',
      educationOrLevel: c.educationOrLevel || existing?.educationOrLevel,
      status: IMPORT_STATUS_STORED_MAP[c.statusKey],
      notes: c.notes || existing?.notes || (c.chapel ? `ከ${c.chapel}` : undefined)
    });

    let addedCount = 0;
    let updatedCount = 0;
    let nextMembers: DepartmentMemberRecord[] = [];

    if (importMode === 'replace') {
      nextMembers = parsedCandidates.map((c) => toDeptRecord(c));
      addedCount = nextMembers.length;
    } else {
      const existingByNorm = new Map<string, DepartmentMemberRecord>();
      evangMembers.forEach((m) => {
        const k = normalizeAmharicSearchText(m.name);
        if (k) existingByNorm.set(k, m);
      });

      const updatedMap = new Map<number, DepartmentMemberRecord>();
      const newAdditions: DepartmentMemberRecord[] = [];

      parsedCandidates.forEach((c) => {
        const k = normalizeAmharicSearchText(c.name);
        if (!k) return;
        const existing = existingByNorm.get(k);
        if (existing) {
          if (importMode === 'upsert') {
            updatedMap.set(existing.id, toDeptRecord(c, existing));
            updatedCount += 1;
          }
        } else {
          const fresh = toDeptRecord(c);
          existingByNorm.set(k, fresh);
          newAdditions.push(fresh);
          addedCount += 1;
        }
      });

      nextMembers = [
        ...evangMembers.map((m) => updatedMap.get(m.id) || m),
        ...newAdditions
      ];
    }

    onSaveMembers(nextMembers);
    setIsImportModalOpen(false);
    showNotice(
      importMode === 'replace'
        ? t(
            `✓ ${addedCount} የወንጌል አገልግሎት አባላት ከ${parseResult?.fileName || 'ፋይል'} ገብተው ዝርዝሩ ተተክቷል!`,
            `Replaced roster with ${addedCount} imported members from ${parseResult?.fileName || 'file'}!`
          )
        : t(
            `✓ ከ${parseResult?.fileName || 'ፋይል'} — ${addedCount} አዳዲስ ገብተዋል${
              updatedCount > 0 ? `፣ ${updatedCount} ነባር አባላት ተሻሽለዋል` : ''
            }!`,
            `Imported ${addedCount} new member(s)${
              updatedCount > 0 ? ` and updated ${updatedCount} existing` : ''
            } from ${parseResult?.fileName || 'file'}!`
          )
    );
  };

  const handleExportExcel = () => {
    const summaryRows = [
      [`የወንጌል አገልግሎት — የአባላትና የተሳትፎ መቶኛ ስታቲስቲክስ (${currentYear} ዓ/ም)`],
      [`የታተመበት ቀንና ሰዓት፦ ${formatDualDateTimeText(getAdjustedNow())}`],
      [],
      [
        'ተ.ቁ',
        'ምድብ / መለኪያ',
        'ወንድ (ብዛት)',
        'ወንድ (%)',
        'ሴት (ብዛት)',
        'ሴት (%)',
        'ድምር (ብዛት)',
        'ከቤተክርስቲያን አጠቃላይ አባላት (%)',
        'ከወንጌል አገልግሎት አባላት (%)'
      ],
      ...stats.rows.map((r, i) => [
        i + 1,
        r.titleAm,
        r.male,
        r.malePctDisplay,
        r.female,
        r.femalePctDisplay,
        r.total,
        r.churchShareDisplay,
        r.evangShareDisplay
      ]),
      [],
      ['ዝርዝር የአባላት ተሳትፎ መዝገብ'],
      ['ተ.ቁ', 'ሙሉ ስም', 'ጾታ', 'ስልክ', 'ምድብ / ድርሻ', 'የአሁን ሁኔታ', 'ማስታወሻ'],
      ...evangMembers.map((m, idx) => [
        idx + 1,
        m.name,
        m.gender,
        m.phone || '-',
        m.roleOrClass,
        EVANGELISM_STATUS_LABELS[classifyEvangelismMemberStatus(m.status)].am,
        m.notes || '-'
      ])
    ];
    const wsSheet = XLSX.utils.aoa_to_sheet(summaryRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsSheet, 'የወንጌል_ስታቲስቲክስ');

    const chapelRowsAoA: (string | number)[][] = [
      [`በ10ሩም ቻፕሎች ደረጃ የወንጌል አገልግሎት ተሳትፎ (${currentYear} ዓ/ም)`],
      [],
      [
        'ቻፕል',
        'ጠቅላላ አባላት',
        'አባል — የሚከፍል (ወ)',
        'አባል — የሚከፍል (ሴ)',
        'አባል — የሚከፍል (ድምር)',
        'አባል — የማይከፍል (ወ)',
        'አባል — የማይከፍል (ሴ)',
        'አባል — የማይከፍል (ድምር)',
        'ያቋረጠ (ድምር)',
        'አባል ያልሆነ (ድምር)',
        'የወንጌል አባላት (%)'
      ],
      ...chapelBreakdown.chapelRows.map((cr) => [
        cr.chapel,
        cr.totalMembers,
        cr.payingMale,
        cr.payingFemale,
        cr.payingTotal,
        cr.unpaidMale,
        cr.unpaidFemale,
        cr.unpaidTotal,
        cr.discontinuedTotal,
        cr.notMemberTotal,
        formatPct(cr.evangMemberTotal, cr.totalMembers)
      ]),
      [
        chapelBreakdown.totals.chapel,
        chapelBreakdown.totals.totalMembers,
        chapelBreakdown.totals.payingMale,
        chapelBreakdown.totals.payingFemale,
        chapelBreakdown.totals.payingTotal,
        chapelBreakdown.totals.unpaidMale,
        chapelBreakdown.totals.unpaidFemale,
        chapelBreakdown.totals.unpaidTotal,
        chapelBreakdown.totals.discontinuedTotal,
        chapelBreakdown.totals.notMemberTotal,
        formatPct(chapelBreakdown.totals.evangMemberTotal, chapelBreakdown.totals.totalMembers)
      ]
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chapelRowsAoA), 'በየቻፕሉ_ወንጌል_ተሳትፎ');
    XLSX.writeFile(wb, `የወንጌል_አገልግሎት_ተሳትፎና_መቶኛ_${currentYear}.xlsx`);
  };

  const cardIcons = [Users, UserCheck, Wallet, UserX, UserMinus];
  const evangPctSectionRef = useRef<HTMLElement | null>(null);
  const evangChapelSectionRef = useRef<HTMLElement | null>(null);

  return (
    <div className="space-y-5">
      {/* Printable Header */}
      <div className="hidden print:block text-center pb-3 mb-3 border-b-2 border-slate-800">
        <h1 className="text-lg font-extrabold">የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን</h1>
        <h2 className="text-sm font-bold">
          የወንጌል አገልግሎት — የአባላት፣ የክፍያ እና የተሳትፎ መቶኛ ማጠቃለያ ({currentYear} ዓ/ም)
        </h2>
        <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
          የታተመበት ቀንና ሰዓት፦ {formatDualDateTimeText(getAdjustedNow())}
        </p>
      </div>

      {/* Header & Action Controls */}
      <section ref={evangPctSectionRef} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-rose-700">
              <Percent className="w-4 h-4 shrink-0" />
              <span>{t('የወንጌል አገልግሎት ተሳትፎና መቶኛ ትንተና', 'Evangelism Participation & Percentage Breakdown')}</span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              {t(
                'ከቤተክርስቲያኒቱ አባላት አንጻር የወንጌል አገልግሎት አባላት፣ እየከፈሉ ያሉ፣ ያቋረጡ እና ያልተሳተፉ (ወንድ / ሴት / ድምር / መቶኛ)',
                'Evangelism Membership, Active Contributors, Discontinued & Non-Participating Breakdown (M / F / Total / %)'
              )}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openImportModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer print:hidden"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t('Excel / Word / PDF አስገባ', 'Import Excel / Word / PDF')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer print:hidden"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Excel አውርድ', 'Export Excel')}</span>
            </button>
            <ExportPhotoButton
              targetRef={evangPctSectionRef}
              fileName={`የወንጌል_አገልግሎት_ተሳትፎና_መቶኛ_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer print:hidden"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('አትም', 'Print')}</span>
            </button>
          </div>
        </div>

        {/* 5 Responsive KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {stats.rows.map((row, idx) => {
            const Icon = cardIcons[idx] || Users;
            return (
              <div
                key={row.id}
                className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-2 ${row.accentClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-extrabold leading-snug">
                    {t(row.titleAm, row.titleEn)}
                  </span>
                  <Icon className="w-4 h-4 shrink-0 opacity-85 mt-0.5" />
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-extrabold tabular-nums">
                      {row.total.toLocaleString()}
                    </span>
                    <span className="text-sm font-black tabular-nums px-2 py-0.5 rounded-lg bg-black/10">
                      {row.churchShareDisplay}
                    </span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-current/15 grid grid-cols-2 gap-1.5 text-[11px] font-bold tabular-nums">
                    <div>
                      <span className="opacity-75">{t('ወንድ:', 'Male:')} </span>
                      <span>{row.male}</span>{' '}
                      <span className="opacity-80">({row.malePctDisplay})</span>
                    </div>
                    <div className="text-right">
                      <span className="opacity-75">{t('ሴት:', 'Female:')} </span>
                      <span>{row.female}</span>{' '}
                      <span className="opacity-80">({row.femalePctDisplay})</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 5-Row Detailed Table (M / F / Total / %%) */}
        <div className="border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] print:min-w-0 text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold">
                  <th className="py-3 px-3 text-left">{t('ምድብ / መለኪያ', 'Category')}</th>
                  <th className="py-3 px-3 text-right">{t('ወንድ (ብዛት / %)', 'Male (Count / %)')}</th>
                  <th className="py-3 px-3 text-right">{t('ሴት (ብዛት / %)', 'Female (Count / %)')}</th>
                  <th className="py-3 px-3 text-right">{t('ድምር (ብዛት)', 'Total')}</th>
                  <th className="py-3 px-3 text-right">{t('ከጠቅላላ ቤተክርስቲያን (%)', '% of Church Total')}</th>
                  <th className="py-3 px-3 text-right">{t('ከወንጌል አባላት (%)', '% of Evang. Members')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3">
                      <div className="font-extrabold text-slate-900">{t(r.titleAm, r.titleEn)}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{t(r.subtitleAm, r.subtitleEn)}</div>
                      <div className="mt-1.5 h-1.5 w-full max-w-[220px] rounded-full bg-slate-100 overflow-hidden print:hidden">
                        <div
                          className={`h-full rounded-full ${r.barClass}`}
                          style={{ width: `${Math.min(100, Math.max(0, r.churchSharePct))}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="font-extrabold text-slate-900">{r.male.toLocaleString()}</span>
                      <span className="ml-1.5 text-[11px] font-bold text-slate-500">({r.malePctDisplay})</span>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="font-extrabold text-slate-900">{r.female.toLocaleString()}</span>
                      <span className="ml-1.5 text-[11px] font-bold text-slate-500">({r.femalePctDisplay})</span>
                    </td>
                    <td className="py-3 px-3 text-right font-black text-slate-900 tabular-nums whitespace-nowrap">
                      {r.total.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-extrabold text-slate-900">
                        {r.churchShareDisplay}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-blue-900 tabular-nums whitespace-nowrap">
                      {r.evangShareDisplay}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Per-Chapel Evangelism Breakdown */}
      <section ref={evangChapelSectionRef} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Church className="w-4 h-4 text-rose-700 shrink-0" />
              <span>
                {t(
                  'በ10ሩም ቻፕሎች ደረጃ የወንጌል አገልግሎት አባልነትና የክፍያ ሁኔታ',
                  'Evangelism Membership & Payment Breakdown by Chapel'
                )}
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(
                'አባል ሆኖ የሚከፍል / የማይከፍል / ያቋረጠ / አባል ያልሆነ በየቻፕሉ ተለይቶ የቀረበ',
                'Paying / Not Paying / Discontinued / Non-Member breakdown across all 10 Chapels'
              )}
            </p>
          </div>
          <ExportPhotoButton
            targetRef={evangChapelSectionRef}
            fileName={`የቻፕሎች_ወንጌል_አገልግሎት_ተሳትፎ_${currentYear}`}
            labelAm="በፎቶ (PNG)"
            labelEn="Photo (PNG)"
            variant="secondary"
            compact
          />
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] print:min-w-0 text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white font-bold text-[11px]">
                  <th className="py-2.5 px-3 text-left">{t('ቻፕል (አጥቢያ)', 'Chapel')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ጠቅላላ አባላት', 'Total')}</th>
                  <th className="py-2.5 px-3 text-right bg-emerald-900/40">{EVANGELISM_MASTER_STATUS_META.paying.shortAm}</th>
                  <th className="py-2.5 px-3 text-right bg-blue-900/40">{EVANGELISM_MASTER_STATUS_META.unpaid.shortAm}</th>
                  <th className="py-2.5 px-3 text-right bg-rose-900/40">{EVANGELISM_MASTER_STATUS_META.discontinued.shortAm}</th>
                  <th className="py-2.5 px-3 text-right bg-slate-800">{EVANGELISM_MASTER_STATUS_META.not_member.shortAm}</th>
                  <th className="py-2.5 px-3 text-right">{t('የወንጌል አባላት (%)', 'Evang. %')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {chapelBreakdown.chapelRows.map((cr) => (
                  <tr key={cr.chapel} className="hover:bg-slate-50/80">
                    <td className="py-2 px-3 font-extrabold text-slate-900">{cr.chapel}</td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">{cr.totalMembers.toLocaleString()}</td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      <span className="font-extrabold text-emerald-800">{cr.payingTotal.toLocaleString()}</span>
                      <span className="ml-1 text-[10px] text-slate-500">({formatPct(cr.payingTotal, cr.totalMembers)})</span>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      <span className="font-extrabold text-blue-800">{cr.unpaidTotal.toLocaleString()}</span>
                      <span className="ml-1 text-[10px] text-slate-500">({formatPct(cr.unpaidTotal, cr.totalMembers)})</span>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      <span className="font-extrabold text-rose-700">{cr.discontinuedTotal.toLocaleString()}</span>
                      <span className="ml-1 text-[10px] text-slate-500">({formatPct(cr.discontinuedTotal, cr.totalMembers)})</span>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      <span className="font-bold text-slate-700">{cr.notMemberTotal.toLocaleString()}</span>
                      <span className="ml-1 text-[10px] text-slate-400">({formatPct(cr.notMemberTotal, cr.totalMembers)})</span>
                    </td>
                    <td className="py-2 px-3 text-right font-black text-blue-900 tabular-nums">
                      {formatPct(cr.evangMemberTotal, cr.totalMembers)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-black border-t-2 border-slate-300 text-slate-950">
                  <td className="py-2.5 px-3">{chapelBreakdown.totals.chapel}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{chapelBreakdown.totals.totalMembers.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-900 tabular-nums">{chapelBreakdown.totals.payingTotal.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right text-blue-900 tabular-nums">{chapelBreakdown.totals.unpaidTotal.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right text-rose-900 tabular-nums">{chapelBreakdown.totals.discontinuedTotal.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right text-slate-800 tabular-nums">{chapelBreakdown.totals.notMemberTotal.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right text-blue-950 tabular-nums">
                    {formatPct(chapelBreakdown.totals.evangMemberTotal, chapelBreakdown.totals.totalMembers)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sync from Church Registry & Interactive Per-Member Status Manager */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              {t(
                'የወንጌል አገልግሎት አባላት የክፍያና የተሳትፎ ሁኔታ መቆጣጠሪያ',
                'Member Participation & Payment Status Manager'
              )}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                'የእያንዳንዱን አባል ሁኔታ (እየከፈለ ያለ / አባል / ያቋረጠ / ያልተሳተፈ) በቀጥታ ይቀይሩ ወይም ከቤተክርስቲያን ዋና ቋት ያስገቡ።',
                'Update each member status (Paying / Active / Discontinued / Not Participating) or sync from Church Master Registry.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openImportModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t('Excel / Word / PDF አስገባ', 'Import Excel / Word / PDF')}</span>
            </button>
            <select
              value={syncDefaultStatus}
              onChange={(e) => setSyncDefaultStatus(e.target.value as EvangelismStatusKey)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800"
              aria-label={t('ሲገቡ የሚሰጣቸው ሁኔታ', 'Default sync status')}
            >
              <option value="not_participating">{t('እንደ ያልተሳተፈ አስገባ', 'Sync as Not Participating')}</option>
              <option value="active_unpaid">{t('እንደ ንቁ አባል አስገባ', 'Sync as Active Member')}</option>
              <option value="paying">{t('እንደ እየከፈለ ያለ አስገባ', 'Sync as Paying Member')}</option>
            </select>
            <button
              type="button"
              onClick={handleSyncAllChurchMembers}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>
                {t(
                  `ከዋናው ቋት አስገባ (${missingChurchCount})`,
                  `Sync from Registry (${missingChurchCount})`
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenAddMember}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <span>{t('+ በግል አባል ጨምር', '+ Add Individual')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('በስም ወይም በስልክ ፈልግ...', 'Search by name or phone...')}
              className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: t(`ሁሉም (${evangMembers.length})`, `All (${evangMembers.length})`) },
                { id: 'paying', label: t(`እየከፈሉ ያሉ (${stats.payingTotal})`, `Paying (${stats.payingTotal})`) },
                { id: 'active_unpaid', label: t('ንቁ (ክፍያ ያልጀመሩ)', 'Active Unpaid') },
                { id: 'discontinued', label: t(`ያቋረጡ (${stats.discontinuedTotal})`, `Discontinued (${stats.discontinuedTotal})`) },
                { id: 'not_participating', label: t('ያልተሳተፉ', 'Not Participating') }
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setStatusFilter(btn.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  statusFilter === btn.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-3 text-left w-10">#</th>
                  <th className="py-2.5 px-3 text-left">{t('ሙሉ ስም', 'Full Name')}</th>
                  <th className="py-2.5 px-3 text-center">{t('ጾታ', 'Gender')}</th>
                  <th className="py-2.5 px-3 text-left">{t('ስልክ', 'Phone')}</th>
                  <th className="py-2.5 px-3 text-left">{t('የአሁን ሁኔታ', 'Status')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ሁኔታ ቀይር', 'Update Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      {t(
                        'በተመረጠው ማጣሪያ የተመዘገበ አባል የለም። «ከዋናው ቋት አስገባ» ወይም «በግል አባል ጨምር» ይጠቀሙ።',
                        'No members match this filter. Use Sync from Registry or Add Individual.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredMembers.slice(0, 200).map((m, idx) => {
                    const key = classifyEvangelismMemberStatus(m.status);
                    const meta = EVANGELISM_STATUS_LABELS[key];
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{m.name}</td>
                        <td className="py-2 px-3 text-center font-semibold text-slate-700">{m.gender}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{m.phone || '—'}</td>
                        <td className="py-2 px-3">
                          <span className={`inline-block px-2 py-0.5 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}>
                            {t(meta.am, meta.en)}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <select
                            value={key}
                            onChange={(e) =>
                              handleChangeMemberStatus(m.id, e.target.value as EvangelismStatusKey)
                            }
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-800 cursor-pointer"
                            aria-label={t(`የ${m.name} ሁኔታ`, `Status for ${m.name}`)}
                          >
                            <option value="paying">{EVANGELISM_STATUS_LABELS.paying.am}</option>
                            <option value="active_unpaid">{EVANGELISM_STATUS_LABELS.active_unpaid.am}</option>
                            <option value="discontinued">{EVANGELISM_STATUS_LABELS.discontinued.am}</option>
                            <option value="not_participating">{EVANGELISM_STATUS_LABELS.not_participating.am}</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {filteredMembers.length > 200 && (
            <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-[11px] font-semibold text-slate-500">
              {t(
                `በመጀመሪያ 200 ውጤቶች እየታዩ ነው (ከ${filteredMembers.length}) — ለተለየ ሰው ለማየት በስም ይፈልጉ።`,
                `Showing first 200 of ${filteredMembers.length} — use search to filter.`
              )}
            </div>
          )}
        </div>
      </section>

      {/* Excel / Word / PDF Import Receiver Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-5 sm:p-6 border border-slate-200 max-h-[92dvh] flex flex-col gap-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-blue-900 shrink-0" />
                  <span>
                    {t(
                      'የወንጌል አገልግሎት አባላት መቀበያ — Excel / Word / PDF',
                      'Import Evangelism Members — Excel / Word / PDF'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'የአባላት ዝርዝር (.xlsx, .xls, .csv, .docx, .pdf) ይምረጡ፤ የወንድ/ሴት እና የተሳትፎ ሁኔታ (እየከፈሉ ያሉ / ንቁ / ያቋረጡ / ያልተሳተፉ) በራስ-ሰር ተለይቶ ይገባል።',
                    'Upload .xlsx, .xls, .csv, .docx, or .pdf member lists. Gender and status (Paying / Active / Discontinued / Not Participating) are automatically parsed and previewed.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 pr-1 flex-1">
              {/* Settings & Template Download */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ሁኔታ ካልተገለጸ ነባሪ ሁኔታ', 'Default Status (if omitted)')}
                  </label>
                  <select
                    value={importDefaultStatus}
                    onChange={(e) =>
                      handleImportDefaultStatusChange(e.target.value as EvangelismImportStatusKey)
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-bold text-slate-800"
                  >
                    <option value="paying">{EVANGELISM_STATUS_LABELS.paying.am}</option>
                    <option value="active_unpaid">{EVANGELISM_STATUS_LABELS.active_unpaid.am}</option>
                    <option value="discontinued">{EVANGELISM_STATUS_LABELS.discontinued.am}</option>
                    <option value="not_participating">{EVANGELISM_STATUS_LABELS.not_participating.am}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የማስገቢያ ዘዴ', 'Import Mode')}
                  </label>
                  <select
                    value={importMode}
                    onChange={(e) =>
                      setImportMode(e.target.value as 'upsert' | 'append_only' | 'replace')
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-bold text-slate-800"
                  >
                    <option value="upsert">
                      {t('አዳዲስ ጨምር እና ነባሮችን አሻሽል', 'Add New & Update Existing')}
                    </option>
                    <option value="append_only">
                      {t('አዳዲሶችን ብቻ ጨምር', 'Append New Only')}
                    </option>
                    <option value="replace">
                      {t('ነባሩን ዝርዝር በሙሉ ተካ', 'Replace Entire Roster')}
                    </option>
                  </select>
                </div>

                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={downloadEvangelismImportTemplate}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>{t('ናሙና Excel አውርድ', 'Download Sample Excel')}</span>
                  </button>
                </div>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) void handleFileSelected(dropped);
                }}
                onClick={() => importFileInputRef.current?.click()}
                className="border-2 border-dashed border-blue-300 hover:border-blue-500 bg-blue-50/40 hover:bg-blue-50/80 transition rounded-2xl p-5 text-center cursor-pointer space-y-2"
              >
                <input
                  ref={importFileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.xlsm,.xlsb,.csv,.ods,.docx,.pdf,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileSelected(f);
                    e.target.value = '';
                  }}
                />
                {isParsingFile ? (
                  <div className="flex flex-col items-center gap-2 py-2 text-blue-900">
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <span className="text-xs font-extrabold">
                      {t('ፋይሉ እየተነበበ ነው...', 'Parsing uploaded document...')}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-3 text-blue-900">
                      <FileSpreadsheet className="w-6 h-6 text-emerald-700" />
                      <FileText className="w-6 h-6 text-blue-700" />
                      <FileText className="w-6 h-6 text-rose-700" />
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                      {lastUploadedFile
                        ? t(
                            `የተመረጠ ፋይል፦ ${lastUploadedFile.name} (ሌላ ለመምረጥ ይጫኑ)`,
                            `Selected: ${lastUploadedFile.name} (Click to replace)`
                          )
                        : t(
                            'Excel (.xlsx, .csv), Word (.docx) ወይም PDF ፋይል እዚህ ጎትተው ያስገቡ ወይም ይጫኑ',
                            'Drag & drop or click to choose Excel (.xlsx, .csv), Word (.docx), or PDF'
                          )}
                    </div>
                  </>
                )}
              </div>

              {parseError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-700" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Parsed Preview */}
              {parsedCandidates.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white">
                      {t(`ጠቅላላ: ${importPreviewSummary.total}`, `Total: ${importPreviewSummary.total}`)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900">
                      {t(
                        `ወ: ${importPreviewSummary.male} · ሴ: ${importPreviewSummary.female}`,
                        `M: ${importPreviewSummary.male} · F: ${importPreviewSummary.female}`
                      )}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900">
                      {t(
                        `እየከፈሉ ያሉ: ${importPreviewSummary.paying}`,
                        `Paying: ${importPreviewSummary.paying}`
                      )}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900">
                      {t(
                        `ንቁ: ${importPreviewSummary.active_unpaid}`,
                        `Active: ${importPreviewSummary.active_unpaid}`
                      )}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900">
                      {t(
                        `ያቋረጡ: ${importPreviewSummary.discontinued}`,
                        `Discontinued: ${importPreviewSummary.discontinued}`
                      )}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900">
                      {t(
                        `ያልተሳተፉ: ${importPreviewSummary.not_participating}`,
                        `Non-Part: ${importPreviewSummary.not_participating}`
                      )}
                    </span>
                    {importPreviewSummary.matchedChurch > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-900">
                        {t(
                          `ከዋናው ቋት የተዛመዱ: ${importPreviewSummary.matchedChurch}`,
                          `Matched in Registry: ${importPreviewSummary.matchedChurch}`
                        )}
                      </span>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-auto max-h-64">
                      <table className="w-full text-xs border-collapse">
                        <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold">
                          <tr>
                            <th className="py-2 px-2.5 text-left w-10">#</th>
                            <th className="py-2 px-2.5 text-left">{t('ሙሉ ስም', 'Full Name')}</th>
                            <th className="py-2 px-2.5 text-center">{t('ጾታ', 'Gender')}</th>
                            <th className="py-2 px-2.5 text-left">{t('ስልክ / ቻፕል', 'Phone / Chapel')}</th>
                            <th className="py-2 px-2.5 text-left">{t('ሁኔታ', 'Status')}</th>
                            <th className="py-2 px-2.5 text-right w-12"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {parsedCandidates.map((cand, idx) => (
                            <tr key={cand.tempId} className="hover:bg-slate-50">
                              <td className="py-1.5 px-2.5 text-slate-400 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-1.5 px-2.5 font-bold text-slate-900">
                                <div>{cand.name}</div>
                                {cand.matchedChurchMemberId && (
                                  <span className="text-[10px] font-semibold text-indigo-700">
                                    ✓ {t('ከዋናው ቋት ተዛምዷል', 'Linked to Registry')}
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 px-2.5 text-center">
                                <select
                                  value={cand.gender}
                                  onChange={(e) => {
                                    const g = e.target.value === 'ሴ' ? 'ሴ' : 'ወ';
                                    setParsedCandidates((prev) =>
                                      prev.map((row) =>
                                        row.tempId === cand.tempId ? { ...row, gender: g } : row
                                      )
                                    );
                                  }}
                                  className="px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-bold"
                                >
                                  <option value="ወ">ወ</option>
                                  <option value="ሴ">ሴ</option>
                                </select>
                              </td>
                              <td className="py-1.5 px-2.5 text-[11px] text-slate-600">
                                <div>{cand.phone || '—'}</div>
                                {cand.chapel && (
                                  <div className="text-[10px] text-slate-400">{cand.chapel}</div>
                                )}
                              </td>
                              <td className="py-1.5 px-2.5">
                                <select
                                  value={cand.statusKey}
                                  onChange={(e) => {
                                    const st = e.target.value as EvangelismImportStatusKey;
                                    setParsedCandidates((prev) =>
                                      prev.map((row) =>
                                        row.tempId === cand.tempId ? { ...row, statusKey: st } : row
                                      )
                                    );
                                  }}
                                  className="px-2 py-1 rounded border border-slate-200 bg-white text-[11px] font-bold text-slate-800"
                                >
                                  <option value="paying">{EVANGELISM_STATUS_LABELS.paying.am}</option>
                                  <option value="active_unpaid">{EVANGELISM_STATUS_LABELS.active_unpaid.am}</option>
                                  <option value="discontinued">{EVANGELISM_STATUS_LABELS.discontinued.am}</option>
                                  <option value="not_participating">{EVANGELISM_STATUS_LABELS.not_participating.am}</option>
                                </select>
                              </td>
                              <td className="py-1.5 px-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setParsedCandidates((prev) =>
                                      prev.filter((row) => row.tempId !== cand.tempId)
                                    )
                                  }
                                  className="p-1 text-slate-400 hover:text-rose-700 rounded cursor-pointer"
                                  title={t('ከዝርዝሩ አስወግድ', 'Remove row')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {t('ሰርዝ', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={parsedCandidates.length === 0 || isParsingFile}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-extrabold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {t(
                    `${parsedCandidates.length} አባላትን አስገባ`,
                    `Confirm & Import (${parsedCandidates.length})`
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
