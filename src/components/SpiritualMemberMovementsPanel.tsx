import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Download,
  Edit2,
  FileText,
  Heart,
  HeartHandshake,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X
} from 'lucide-react';
import {
  ChurchMember,
  OfficialChurchLetterRecord,
  SpiritualMemberMovementRecord,
  SpiritualMovementCategory
} from '../types';
import { generateUniqueId } from '../utils/idGenerator';
import { useLanguage } from '../context/LanguageContext';
import { formatDualDateText } from '../utils/ethiopianDate';
import { DualDateBadge, DualDateInput } from './DualDate';
import { ExportPhotoButton } from './ExportPhotoButton';
import { CompactMenuTabBar } from './CompactMenuTabBar';
import { mapToOfficialChapel, normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';

interface SpiritualMemberMovementsPanelProps {
  currentYear: string;
  records: SpiritualMemberMovementRecord[];
  onSaveRecords: (next: SpiritualMemberMovementRecord[]) => void;
  churchMembers: ChurchMember[];
  chapelList: string[];
  officialLetters?: OfficialChurchLetterRecord[];
  onAddChurchMember?: (member: Omit<ChurchMember, 'id'>) => ChurchMember | void;
  initialCategoryFilter?: SpiritualMovementCategory | 'all';
}

interface CategoryMeta {
  id: SpiritualMovementCategory;
  labelAm: string;
  labelEn: string;
  shortAm: string;
  shortEn: string;
  descAm: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
  cardClass: string;
  activeCardClass: string;
  badgeClass: string;
  iconBgClass: string;
}

const MOVEMENT_CATEGORIES: CategoryMeta[] = [
  {
    id: 'incoming_transfer',
    labelAm: 'በመሸኛ የሚመጡ',
    labelEn: 'Incoming Transfers',
    shortAm: 'የሚመጡ (መሸኛ)',
    shortEn: 'Incoming',
    descAm: 'ከሌላ አጥቢያ ቤተክርስቲያን በመሸኛ ደብዳቤ የሚመጡ አባላት',
    descEn: 'Members arriving with transfer/dismissal letters',
    icon: ArrowDownLeft,
    cardClass: 'border-emerald-200 bg-emerald-50/45 hover:bg-emerald-50',
    activeCardClass: 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/30',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    iconBgClass: 'bg-emerald-700 text-white'
  },
  {
    id: 'outgoing_transfer',
    labelAm: 'በመሸኛ የሚወጡ',
    labelEn: 'Outgoing Transfers',
    shortAm: 'የሚወጡ (መሸኛ)',
    shortEn: 'Outgoing',
    descAm: 'ወደ ሌላ አጥቢያ ቤተክርስቲያን በመሸኛ ደብዳቤ የሚሸኙ አባላት',
    descEn: 'Members transferring out with church dismissal letters',
    icon: ArrowUpRight,
    cardClass: 'border-amber-200 bg-amber-50/45 hover:bg-amber-50',
    activeCardClass: 'border-amber-600 bg-amber-50 ring-2 ring-amber-500/30',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-200',
    iconBgClass: 'bg-amber-600 text-white'
  },
  {
    id: 'deceased',
    labelAm: 'የሚሞቱ (በሞት የተለዩ)',
    labelEn: 'Deceased Members',
    shortAm: 'የሚሞቱ',
    shortEn: 'Deceased',
    descAm: 'በሞት የተለዩ አባላት መዝገብ፣ የቀብር ቀን እና የቤተሰብ ማጽናናት',
    descEn: 'Bereavement register, funeral dates & family consolation follow-up',
    icon: Heart,
    cardClass: 'border-rose-200 bg-rose-50/45 hover:bg-rose-50',
    activeCardClass: 'border-rose-600 bg-rose-50 ring-2 ring-rose-500/30',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-200',
    iconBgClass: 'bg-rose-700 text-white'
  },
  {
    id: 'newlywed',
    labelAm: 'አዲስ ተጋቢዎች',
    labelEn: 'Newlyweds (Marriages)',
    shortAm: 'አዲስ ተጋቢዎች',
    shortEn: 'Newlyweds',
    descAm: 'በቅድመ-ጋብቻ ትምህርትና በቤተክርስቲያን ሥርዓት የተጋቡ ጥንዶች',
    descEn: 'Couples married in church with counseling & certificate tracking',
    icon: HeartHandshake,
    cardClass: 'border-indigo-200 bg-indigo-50/45 hover:bg-indigo-50',
    activeCardClass: 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/30',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    iconBgClass: 'bg-indigo-700 text-white'
  }
];

const getCategoryMeta = (cat: SpiritualMovementCategory): CategoryMeta =>
  MOVEMENT_CATEGORIES.find((c) => c.id === cat) || MOVEMENT_CATEGORIES[0];

export const SpiritualMemberMovementsPanel: React.FC<SpiritualMemberMovementsPanelProps> = ({
  currentYear,
  records,
  onSaveRecords,
  churchMembers,
  chapelList,
  officialLetters = [],
  onAddChurchMember,
  initialCategoryFilter = 'all'
}) => {
  const { t, chapelLabel } = useLanguage();
  const exportRef = useRef<HTMLElement>(null);

  const [categoryFilter, setCategoryFilter] = useState<'all' | SpiritualMovementCategory>(
    initialCategoryFilter
  );
  const [yearScope, setYearScope] = useState<'current' | 'all'>('all');
  const [chapelFilter, setChapelFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [noticeBanner, setNoticeBanner] = useState('');

  useEffect(() => {
    if (initialCategoryFilter) {
      setCategoryFilter(initialCategoryFilter);
    }
  }, [initialCategoryFilter]);

  const showNotice = (msg: string) => {
    setNoticeBanner(msg);
    setTimeout(() => setNoticeBanner(''), 4500);
  };

  // Modal Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [fCategory, setFCategory] = useState<SpiritualMovementCategory>('incoming_transfer');
  const [fYear, setFYear] = useState(currentYear);
  const [fPersonName, setFPersonName] = useState('');
  const [fGender, setFGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [fAge, setFAge] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fChapel, setFChapel] = useState(chapelList[0] || '');
  const [fLinkedMemberId, setFLinkedMemberId] = useState<number | undefined>(undefined);
  const [fMemberCode, setFMemberCode] = useState('');
  const [fFamilyCount, setFFamilyCount] = useState('1');
  const [fEventDate, setFEventDate] = useState(() => new Date().toISOString().split('T')[0]);
  // Transfer fields
  const [fChurchName, setFChurchName] = useState('');
  const [fLetterRef, setFLetterRef] = useState('');
  const [fLinkedLetterId, setFLinkedLetterId] = useState<number | undefined>(undefined);
  const [fFaithfulness, setFFaithfulness] = useState('የታመነ የመሸኛ ደብዳቤ ቀርቧል');
  // Deceased fields
  const [fFuneralDate, setFFuneralDate] = useState('');
  const [fBurialPlace, setFBurialPlace] = useState('');
  const [fCauseOrContext, setFCauseOrContext] = useState('');
  const [fBereavedContact, setFBereavedContact] = useState('');
  const [fConsolationStatus, setFConsolationStatus] = useState('ተጎብኝተዋል / ተጽናንተዋል');
  // Newlywed fields
  const [fSpouseName, setFSpouseName] = useState('');
  const [fSpouseLinkedMemberId, setFSpouseLinkedMemberId] = useState<number | undefined>(undefined);
  const [fSpousePhone, setFSpousePhone] = useState('');
  const [fCeremonyPlace, setFCeremonyPlace] = useState('ብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን');
  const [fOfficiatingMinister, setFOfficiatingMinister] = useState('');
  const [fCounselingCompleted, setFCounselingCompleted] = useState(true);
  const [fCertificateNumber, setFCertificateNumber] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [alsoRegisterToMaster, setAlsoRegisterToMaster] = useState(false);

  // Member lookup search inside modal
  const [memberPickerQuery, setMemberPickerQuery] = useState('');
  const [spousePickerQuery, setSpousePickerQuery] = useState('');

  const transferLetters = useMemo(
    () =>
      (officialLetters || []).filter(
        (l) => l.letterType === 'transfer'
      ),
    [officialLetters]
  );

  const memberLookupMatches = useMemo(() => {
    const q = normalizeAmharicSearchText(memberPickerQuery);
    if (!q) return [];
    return churchMembers
      .filter(
        (m) =>
          normalizeAmharicSearchText(m.name).includes(q) ||
          normalizeAmharicSearchText(m.memberCode || '').includes(q) ||
          normalizeAmharicSearchText(m.phone || '').includes(q)
      )
      .slice(0, 8);
  }, [churchMembers, memberPickerQuery]);

  const spouseLookupMatches = useMemo(() => {
    const q = normalizeAmharicSearchText(spousePickerQuery);
    if (!q) return [];
    return churchMembers
      .filter(
        (m) =>
          normalizeAmharicSearchText(m.name).includes(q) ||
          normalizeAmharicSearchText(m.memberCode || '').includes(q) ||
          normalizeAmharicSearchText(m.phone || '').includes(q)
      )
      .slice(0, 8);
  }, [churchMembers, spousePickerQuery]);

  const scopedYearRecords = useMemo(() => {
    if (yearScope === 'all') return records;
    return records.filter((r) => String(r.year || currentYear) === String(currentYear));
  }, [records, yearScope, currentYear]);

  const categoryCounts = useMemo(() => {
    const map: Record<SpiritualMovementCategory, number> = {
      incoming_transfer: 0,
      outgoing_transfer: 0,
      deceased: 0,
      newlywed: 0
    };
    scopedYearRecords.forEach((r) => {
      if (map[r.category] !== undefined) {
        map[r.category] += 1;
      }
    });
    return map;
  }, [scopedYearRecords]);

  const filteredRecords = useMemo(() => {
    const q = normalizeAmharicSearchText(searchQuery);
    return scopedYearRecords
      .filter((r) => {
        if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
        if (chapelFilter !== 'all') {
          const mapped = mapToOfficialChapel(r.chapel || '');
          if (mapped !== chapelFilter && (r.chapel || '') !== chapelFilter) return false;
        }
        if (!q) return true;
        const haystack = normalizeAmharicSearchText(
          [
            r.personName,
            r.spouseName,
            r.churchName,
            r.letterRefNumber,
            r.certificateNumber,
            r.chapel,
            r.phone,
            r.burialPlace,
            r.officiatingMinister,
            r.notes
          ]
            .filter(Boolean)
            .join(' ')
        );
        return haystack.includes(q);
      })
      .sort((a, b) => (b.eventDate || '').localeCompare(a.eventDate || '') || b.id - a.id);
  }, [scopedYearRecords, categoryFilter, chapelFilter, searchQuery]);

  const openAddModal = (presetCategory?: SpiritualMovementCategory) => {
    const cat = presetCategory || (categoryFilter === 'all' ? 'incoming_transfer' : categoryFilter);
    setEditingId(null);
    setFCategory(cat);
    setFYear(currentYear);
    setFPersonName('');
    setFGender(cat === 'newlywed' ? 'ወ' : 'ወ');
    setFAge('');
    setFPhone('');
    setFChapel(chapelList[0] || '');
    setFLinkedMemberId(undefined);
    setFMemberCode('');
    setFFamilyCount('1');
    setFEventDate(new Date().toISOString().split('T')[0]);
    setFChurchName('');
    setFLetterRef('');
    setFLinkedLetterId(undefined);
    setFFaithfulness(
      cat === 'incoming_transfer'
        ? 'የታመነ የመሸኛ ደብዳቤ ቀርቧል'
        : 'በመልካም ምስክርነት ተሸኝተዋል'
    );
    setFFuneralDate('');
    setFBurialPlace('');
    setFCauseOrContext('');
    setFBereavedContact('');
    setFConsolationStatus('ተጎብኝተዋል / ተጽናንተዋል');
    setFSpouseName('');
    setFSpouseLinkedMemberId(undefined);
    setFSpousePhone('');
    setFCeremonyPlace('ብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን');
    setFOfficiatingMinister('');
    setFCounselingCompleted(true);
    setFCertificateNumber('');
    setFNotes('');
    setAlsoRegisterToMaster(false);
    setMemberPickerQuery('');
    setSpousePickerQuery('');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: SpiritualMemberMovementRecord) => {
    setEditingId(rec.id);
    setFCategory(rec.category);
    setFYear(rec.year || currentYear);
    setFPersonName(rec.personName || '');
    setFGender(rec.gender === 'ሴ' ? 'ሴ' : 'ወ');
    setFAge(rec.age !== undefined && rec.age !== null ? String(rec.age) : '');
    setFPhone(rec.phone || '');
    setFChapel(rec.chapel || chapelList[0] || '');
    setFLinkedMemberId(rec.linkedMemberId);
    setFMemberCode(rec.memberCode || '');
    setFFamilyCount(rec.familyCount ? String(rec.familyCount) : '1');
    setFEventDate(rec.eventDate || new Date().toISOString().split('T')[0]);
    setFChurchName(rec.churchName || '');
    setFLetterRef(rec.letterRefNumber || '');
    setFLinkedLetterId(rec.linkedLetterId);
    setFFaithfulness(rec.faithfulnessVerified || '');
    setFFuneralDate(rec.funeralDate || '');
    setFBurialPlace(rec.burialPlace || '');
    setFCauseOrContext(rec.causeOrContext || '');
    setFBereavedContact(rec.bereavedFamilyContact || '');
    setFConsolationStatus(rec.consolationVisitStatus || 'ተጎብኝተዋል / ተጽናንተዋል');
    setFSpouseName(rec.spouseName || '');
    setFSpouseLinkedMemberId(rec.spouseLinkedMemberId);
    setFSpousePhone(rec.spousePhone || '');
    setFCeremonyPlace(rec.ceremonyPlace || '');
    setFOfficiatingMinister(rec.officiatingMinister || '');
    setFCounselingCompleted(rec.counselingCompleted !== false);
    setFCertificateNumber(rec.certificateNumber || '');
    setFNotes(rec.notes || '');
    setAlsoRegisterToMaster(false);
    setMemberPickerQuery('');
    setSpousePickerQuery('');
    setIsModalOpen(true);
  };

  const applyChurchMemberToPrimary = (m: ChurchMember) => {
    setFLinkedMemberId(m.id);
    setFPersonName(m.name);
    setFGender(m.gender === 'ሴ' ? 'ሴ' : 'ወ');
    setFAge(m.age !== undefined && m.age !== '' ? String(m.age) : '');
    setFPhone(m.phone || '');
    setFChapel(m.chapel ? mapToOfficialChapel(m.chapel) || m.chapel : chapelList[0] || '');
    setFMemberCode(m.memberCode || '');
    setMemberPickerQuery('');
  };

  const applyChurchMemberToSpouse = (m: ChurchMember) => {
    setFSpouseLinkedMemberId(m.id);
    setFSpouseName(m.name);
    setFSpousePhone(m.phone || '');
    setSpousePickerQuery('');
  };

  const applyTransferLetter = (letterId: number) => {
    const letter = transferLetters.find((l) => l.id === letterId);
    if (!letter) return;
    setFLinkedLetterId(letter.id);
    setFPersonName(letter.subjectName || '');
    setFPhone(letter.subjectPhone || '');
    setFChapel(letter.subjectChapel || chapelList[0] || '');
    setFMemberCode(letter.memberCode || '');
    setFChurchName(letter.destinationChurchName || '');
    setFLetterRef(letter.letterNumber || '');
    if (letter.issueDate) setFEventDate(letter.issueDate);
    if (letter.includesFamily && Array.isArray(letter.familyMembers)) {
      setFFamilyCount(String(1 + letter.familyMembers.length));
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fPersonName.trim();
    if (!cleanName) return;

    const nowIso = new Date().toISOString();
    const existing = editingId ? records.find((r) => r.id === editingId) : undefined;

    const payload: SpiritualMemberMovementRecord = {
      id: editingId || generateUniqueId(),
      year: fYear.trim() || currentYear,
      category: fCategory,
      personName: cleanName,
      gender: fGender,
      age: fAge.trim() ? Number(fAge) || fAge.trim() : undefined,
      phone: fPhone.trim() || undefined,
      chapel: fChapel.trim() || undefined,
      linkedMemberId: fLinkedMemberId,
      memberCode: fMemberCode.trim() || undefined,
      familyCount: fFamilyCount.trim() ? Math.max(1, parseInt(fFamilyCount, 10) || 1) : 1,
      eventDate: fEventDate || nowIso.split('T')[0],
      churchName:
        fCategory === 'incoming_transfer' || fCategory === 'outgoing_transfer'
          ? fChurchName.trim() || undefined
          : undefined,
      letterRefNumber:
        fCategory === 'incoming_transfer' || fCategory === 'outgoing_transfer'
          ? fLetterRef.trim() || undefined
          : undefined,
      linkedLetterId: fCategory === 'outgoing_transfer' ? fLinkedLetterId : undefined,
      faithfulnessVerified:
        fCategory === 'incoming_transfer' || fCategory === 'outgoing_transfer'
          ? fFaithfulness.trim() || undefined
          : undefined,
      funeralDate: fCategory === 'deceased' ? fFuneralDate.trim() || undefined : undefined,
      burialPlace: fCategory === 'deceased' ? fBurialPlace.trim() || undefined : undefined,
      causeOrContext: fCategory === 'deceased' ? fCauseOrContext.trim() || undefined : undefined,
      bereavedFamilyContact:
        fCategory === 'deceased' ? fBereavedContact.trim() || undefined : undefined,
      consolationVisitStatus:
        fCategory === 'deceased' ? fConsolationStatus.trim() || undefined : undefined,
      spouseName: fCategory === 'newlywed' ? fSpouseName.trim() || undefined : undefined,
      spouseLinkedMemberId: fCategory === 'newlywed' ? fSpouseLinkedMemberId : undefined,
      spousePhone: fCategory === 'newlywed' ? fSpousePhone.trim() || undefined : undefined,
      ceremonyPlace: fCategory === 'newlywed' ? fCeremonyPlace.trim() || undefined : undefined,
      officiatingMinister:
        fCategory === 'newlywed' ? fOfficiatingMinister.trim() || undefined : undefined,
      counselingCompleted: fCategory === 'newlywed' ? fCounselingCompleted : undefined,
      certificateNumber:
        fCategory === 'newlywed' ? fCertificateNumber.trim() || undefined : undefined,
      notes: fNotes.trim() || undefined,
      recordedBy: existing?.recordedBy || 'መንፈሳዊ ዘርፍ',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };

    const nextRecords = editingId
      ? records.map((r) => (r.id === editingId ? payload : r))
      : [payload, ...records];
    onSaveRecords(nextRecords);

    if (!editingId && fCategory === 'incoming_transfer' && alsoRegisterToMaster && onAddChurchMember) {
      onAddChurchMember({
        name: cleanName,
        gender: fGender,
        age: fAge.trim() ? Number(fAge) || '' : '',
        phone: fPhone.trim(),
        chapel: fChapel.trim() || chapelList[0] || '',
        memberCode: fMemberCode.trim() || undefined,
        relationToHead: 'አባል',
        isBaptized: true,
        takesLordsSupper: true,
        paysTithe: true,
        registeredDate: fEventDate
      });
      showNotice(
        t(
          '✓ በመሸኛ የመጣው አባል በመዝገቡና በዋናው የቤተክርስቲያን አባላት ቋት ውስጥ ተጨምሯል።',
          'Incoming transfer saved and added to Church Master Registry.'
        )
      );
    } else {
      showNotice(
        editingId
          ? t('✓ መዝገቡ በተሳካ ሁኔታ ተስተካክሏል።', 'Record updated successfully.')
          : t('✓ አዲሱ መዝገብ በተሳካ ሁኔታ ተቀምጧል።', 'New record saved successfully.')
      );
    }

    setIsModalOpen(false);
  };

  const handleDelete = (id: number) => {
    onSaveRecords(records.filter((r) => r.id !== id));
    setConfirmDeleteId(null);
    showNotice(t('መዝገቡ ተሰርዟል።', 'Record deleted.'));
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const buildRows = (list: SpiritualMemberMovementRecord[]) => [
      [
        'ተ.ቁ',
        'ዓ/ም',
        'ምድብ',
        'ሙሉ ስም / ሙሽራ',
        'ጾታ',
        'ዕድሜ',
        'ስልክ',
        'ቻፕል',
        'ቀን (ኢትዮጵያዊ / ፈረንጆች)',
        'የመጣበት/የሄደበት ቤተክርስቲያን / የጋብቻ ቦታ / የቀብር ቦታ',
        'የመሸኛ ቁጥር / የምስክር ወረቀት / የቀብር ቀን',
        'የሙሽራዋ ስም / የቤተሰብ ተጠሪ',
        'የተሰጠ ክትትል / ሁኔታ',
        'ማስታወሻ'
      ],
      ...list.map((r, i) => {
        const meta = getCategoryMeta(r.category);
        const placeOrChurch =
          r.category === 'newlywed'
            ? r.ceremonyPlace || '-'
            : r.category === 'deceased'
            ? r.burialPlace || '-'
            : r.churchName || '-';
        const refOrFuneral =
          r.category === 'newlywed'
            ? r.certificateNumber || '-'
            : r.category === 'deceased'
            ? formatDualDateText(r.funeralDate, '-')
            : r.letterRefNumber || '-';
        const spouseOrContact =
          r.category === 'newlywed'
            ? `${r.spouseName || '-'}${r.spousePhone ? ` (${r.spousePhone})` : ''}`
            : r.category === 'deceased'
            ? r.bereavedFamilyContact || '-'
            : r.familyCount && r.familyCount > 1
            ? `ከ${r.familyCount} የቤተሰብ አባላት ጋር`
            : '-';
        const followUpStatus =
          r.category === 'newlywed'
            ? `${r.counselingCompleted ? 'የጋብቻ ትምህርት ወስደዋል' : 'ትምህርት ያልተመዘገበ'}${r.officiatingMinister ? ` · መሪ: ${r.officiatingMinister}` : ''}`
            : r.category === 'deceased'
            ? r.consolationVisitStatus || '-'
            : r.faithfulnessVerified || '-';

        return [
          i + 1,
          r.year || currentYear,
          meta.labelAm,
          r.personName,
          r.gender || '-',
          r.age ?? '-',
          r.phone || '-',
          r.chapel || '-',
          formatDualDateText(r.eventDate, '-'),
          placeOrChurch,
          refOrFuneral,
          spouseOrContact,
          followUpStatus,
          r.notes || '-'
        ];
      })
    ];

    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildRows(filteredRecords)), 'ሁሉም_መዝገብ');
    MOVEMENT_CATEGORIES.forEach((cat) => {
      const catItems = scopedYearRecords.filter((r) => r.category === cat.id);
      if (catItems.length > 0) {
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.aoa_to_sheet(buildRows(catItems)),
          cat.shortAm.replace(/[\\/?*[\]]/g, '_').slice(0, 30)
        );
      }
    });

    XLSX.writeFile(wb, `የመንፈሳዊ_ዘርፍ_የአባላት_እንቅስቃሴ_${currentYear}.xlsx`);
  };

  const tabItems = useMemo(
    () => [
      {
        id: 'all',
        label: t(`ሁሉም (${scopedYearRecords.length})`, `All (${scopedYearRecords.length})`),
        icon: Users
      },
      ...MOVEMENT_CATEGORIES.map((c) => ({
        id: c.id,
        label: t(
          `${c.labelAm} (${categoryCounts[c.id]})`,
          `${c.labelEn} (${categoryCounts[c.id]})`
        ),
        icon: c.icon
      }))
    ],
    [t, scopedYearRecords.length, categoryCounts]
  );

  return (
    <section
      ref={exportRef}
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs space-y-4 p-4 sm:p-5"
    >
      {/* Header Strip (Horizontal First) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2 whitespace-nowrap">
            <FileText className="w-4 h-4 text-sky-700 shrink-0" />
            <span>
              {t(
                'የመሸኛ፣ የሞት እና የአዲስ ተጋቢዎች መዝገብ',
                'Transfers, Bereavement & Newlyweds Registry'
              )}
            </span>
          </h3>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-semibold text-slate-600">
            {t(
              'በመሸኛ የሚመጡ · በመሸኛ የሚወጡ · የሚሞቱ · አዲስ ተጋቢዎች',
              'Incoming · Outgoing · Deceased · Newlyweds'
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setYearScope('all')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                yearScope === 'all' ? 'bg-sky-800 text-white' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {t('ሁሉም ዓመታት', 'All Years')}
            </button>
            <button
              type="button"
              onClick={() => setYearScope('current')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                yearScope === 'current' ? 'bg-sky-800 text-white' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {t(`የ${currentYear} ዓ/ም`, `Year ${currentYear}`)}
            </button>
          </div>

          <button
            type="button"
            onClick={() => openAddModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{t('አዲስ መዝገብ ጨምር', 'Add New Record')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Excel</span>
          </button>

          <ExportPhotoButton
            targetRef={exportRef}
            fileName={`የመንፈሳዊ_ዘርፍ_መሸኛ_ሞት_ጋብቻ_${currentYear}`}
            labelAm="PNG"
            labelEn="PNG"
            variant="secondary"
            compact
          />

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>{t('አትም', 'Print')}</span>
          </button>
        </div>
      </div>

      {noticeBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{noticeBanner}</span>
        </div>
      )}

      {/* 4 Horizontal Category Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {MOVEMENT_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = categoryFilter === cat.id;
          const count = categoryCounts[cat.id];
          return (
            <div
              key={cat.id}
              className={`rounded-2xl border p-3.5 transition ${
                isActive ? cat.activeCardClass : cat.cardClass
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter(isActive ? 'all' : cat.id)}
                  className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cat.iconBgClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {t(cat.labelAm, cat.labelEn)}
                    </div>
                    <div className="text-lg font-black text-slate-950 tabular-nums leading-tight">
                      {count}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => openAddModal(cat.id)}
                  title={t(`${cat.labelAm} ጨምር`, `Add ${cat.labelEn}`)}
                  className="p-1.5 rounded-lg bg-white/90 hover:bg-white border border-slate-200/80 text-slate-700 hover:text-blue-900 transition cursor-pointer shrink-0 print:hidden"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-slate-600 mt-2 line-clamp-1">
                {t(cat.descAm, cat.descEn)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Category Switcher + Search & Chapel Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/80 border border-slate-200/80 rounded-2xl p-2.5 print:hidden">
        <div className="min-w-0 flex-1">
          <CompactMenuTabBar
            items={tabItems}
            activeId={categoryFilter}
            onSelect={(id) => setCategoryFilter(id as 'all' | SpiritualMovementCategory)}
            maxInline={5}
            activeButtonClass="bg-sky-800 text-white shadow-xs"
            inactiveButtonClass="bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('ስም፣ ቤተክርስቲያን ወይም ቁጥር ፈልግ...', 'Search name, church or ref...')}
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 w-full"
            />
          </div>
          <select
            value={chapelFilter}
            onChange={(e) => setChapelFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white font-semibold text-slate-700"
          >
            <option value="all">{t('ሁሉም ቻፕሎች', 'All Chapels')}</option>
            {chapelList.map((ch) => (
              <option key={ch} value={ch}>
                {chapelLabel(ch)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Records Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-2xl">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <th className="py-2.5 px-3 text-left w-10">#</th>
              <th className="py-2.5 px-3 text-left">{t('ምድብ', 'Category')}</th>
              <th className="py-2.5 px-3 text-left">
                {categoryFilter === 'newlywed'
                  ? t('የሙሽራው እና የሙሽራዋ ስም', 'Bridegroom & Bride')
                  : t('ሙሉ ስም እና መረጃ', 'Full Name & Details')}
              </th>
              <th className="py-2.5 px-3 text-left">{t('ቻፕል / ስልክ', 'Chapel / Phone')}</th>
              <th className="py-2.5 px-3 text-left">{t('ቀን (ኢት/ፈረንጅ)', 'Date')}</th>
              <th className="py-2.5 px-3 text-left">
                {categoryFilter === 'incoming_transfer'
                  ? t('የመጡበት ቤተክርስቲያን እና ደብዳቤ', 'Origin Church & Letter')
                  : categoryFilter === 'outgoing_transfer'
                  ? t('የሚሄዱበት ቤተክርስቲያን እና ደብዳቤ', 'Destination Church & Letter')
                  : categoryFilter === 'deceased'
                  ? t('የቀብር ቀን / ቦታ / ማጽናናት', 'Funeral / Place / Follow-up')
                  : categoryFilter === 'newlywed'
                  ? t('የጋብቻ ቦታ / መጋቢ / ሰርቲፊኬት', 'Ceremony / Officiant / Cert.')
                  : t('ዝርዝር (ቤተክርስቲያን / ቦታ / መጋቢ)', 'Location / Letter / Follow-up')}
              </th>
              <th className="py-2.5 px-3 text-left">{t('ማስታወሻ', 'Notes')}</th>
              <th className="py-2.5 px-3 text-right print:hidden">{t('እርምጃ', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-400">
                  <p className="font-bold text-slate-500">
                    {t(
                      'በተመረጠው ምድብ ውስጥ ገና የተመዘገበ መረጃ የለም።',
                      'No records found in this category yet.'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => openAddModal()}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('የመጀመሪያውን መዝገብ ጨምር', 'Add First Record')}</span>
                  </button>
                </td>
              </tr>
            ) : (
              filteredRecords.map((rec, idx) => {
                const meta = getCategoryMeta(rec.category);
                const CatIcon = meta.icon;
                return (
                  <tr key={rec.id} className="hover:bg-slate-50/75 align-top">
                    <td className="py-2.5 px-3 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${meta.badgeClass}`}
                      >
                        <CatIcon className="w-3 h-3 shrink-0" />
                        <span>{t(meta.shortAm, meta.shortEn)}</span>
                      </span>
                      <div className="text-[10px] text-slate-400 font-semibold mt-0.5 tabular-nums">
                        {rec.year || currentYear} {t('ዓ/ም', '')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-extrabold text-slate-900">
                        {rec.personName}
                        {rec.category === 'newlywed' && rec.spouseName && (
                          <span className="text-indigo-800">
                            {' '}
                            &amp; {rec.spouseName}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 mt-0.5">
                        {rec.gender && <span>{rec.gender === 'ሴ' ? 'ሴት' : 'ወንድ'}</span>}
                        {rec.age !== undefined && rec.age !== '' && (
                          <span className="tabular-nums">· ዕድሜ {rec.age}</span>
                        )}
                        {rec.memberCode && (
                          <span className="font-mono text-slate-600">· #{rec.memberCode}</span>
                        )}
                        {rec.familyCount && rec.familyCount > 1 && (
                          <span className="font-bold text-sky-800">
                            · {rec.familyCount} ቤተሰብ
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800 whitespace-nowrap">
                        {rec.chapel ? chapelLabel(rec.chapel) : '—'}
                      </div>
                      {(rec.phone || rec.spousePhone) && (
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {rec.phone || rec.spousePhone}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <DualDateBadge value={rec.eventDate} mode="stacked" />
                    </td>
                    <td className="py-2.5 px-3 max-w-[280px]">
                      {(rec.category === 'incoming_transfer' ||
                        rec.category === 'outgoing_transfer') && (
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            {rec.churchName || '—'}
                          </div>
                          {rec.letterRefNumber && (
                            <div className="text-[11px] font-mono text-slate-600">
                              {t('መሸኛ ቁጥር፦', 'Letter #:')} {rec.letterRefNumber}
                            </div>
                          )}
                          {rec.faithfulnessVerified && (
                            <div className="text-[11px] text-emerald-800 font-semibold">
                              {rec.faithfulnessVerified}
                            </div>
                          )}
                        </div>
                      )}
                      {rec.category === 'deceased' && (
                        <div className="space-y-0.5">
                          {rec.funeralDate && (
                            <div className="text-[11px] font-bold text-slate-800">
                              {t('ቀብር፦', 'Funeral:')} {formatDualDateText(rec.funeralDate)}
                            </div>
                          )}
                          {rec.burialPlace && (
                            <div className="text-[11px] text-slate-700">{rec.burialPlace}</div>
                          )}
                          {rec.consolationVisitStatus && (
                            <div className="text-[11px] font-bold text-rose-800">
                              {rec.consolationVisitStatus}
                            </div>
                          )}
                          {rec.bereavedFamilyContact && (
                            <div className="text-[11px] text-slate-500">
                              {t('ቤተሰብ፦', 'Family:')} {rec.bereavedFamilyContact}
                            </div>
                          )}
                        </div>
                      )}
                      {rec.category === 'newlywed' && (
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            {rec.ceremonyPlace || '—'}
                          </div>
                          {rec.officiatingMinister && (
                            <div className="text-[11px] text-slate-700">
                              {t('ሥርዓቱን የመሩ፦', 'Officiant:')} {rec.officiatingMinister}
                            </div>
                          )}
                          <div className="text-[11px] flex flex-wrap items-center gap-x-2">
                            <span
                              className={`font-bold ${
                                rec.counselingCompleted ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {rec.counselingCompleted
                                ? t('የቅድመ-ጋብቻ ትምህርት ✓', 'Counseling ✓')
                                : t('ትምህርት አልተጠቀሰም', 'Counseling pending')}
                            </span>
                            {rec.certificateNumber && (
                              <span className="font-mono text-slate-600">
                                · #{rec.certificateNumber}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-[200px]">
                      {rec.causeOrContext || rec.notes || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap print:hidden">
                      {confirmDeleteId === rec.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(rec.id)}
                            className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            {t('አረጋግጥ', 'Confirm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                          >
                            {t('ተው', 'Cancel')}
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                            title={t('አስተካክል', 'Edit')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title={t('ሰርዝ', 'Delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 border border-slate-200 max-h-[92dvh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingId
                  ? t('መዝገብ አስተካክል', 'Edit Record')
                  : t('አዲስ የአባላት እንቅስቃሴ መዝግብ', 'New Spiritual Movement Record')}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 mt-4 text-xs">
              {/* Category Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MOVEMENT_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = fCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFCategory(cat.id)}
                      className={`p-2 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                        active
                          ? 'bg-sky-900 text-white border-sky-900 font-extrabold'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 font-bold'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t(cat.shortAm, cat.shortEn)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick import from transfer letters when outgoing_transfer */}
              {fCategory === 'outgoing_transfer' && transferLetters.length > 0 && (
                <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 space-y-1.5">
                  <label className="font-extrabold text-amber-950 block">
                    {t(
                      'ከተጻፉ የመሸኛ ደብዳቤዎች በቀጥታ ምረጥ (አማራጭ)',
                      'Quick-fill from Official Transfer Letters (Optional)'
                    )}
                  </label>
                  <select
                    value={fLinkedLetterId || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val) applyTransferLetter(val);
                    }}
                    className="w-full px-3 py-2 border border-amber-200 rounded-xl bg-white font-semibold"
                  >
                    <option value="">
                      {t('— ከመሸኛ ደብዳቤዎች ምረጥ —', '— Select transfer letter —')}
                    </option>
                    {transferLetters.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.subjectName} → {l.destinationChurchName || '-'} ({l.letterNumber})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Quick search member from Church Master Registry */}
              {fCategory !== 'incoming_transfer' && churchMembers.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <label className="font-bold text-slate-700 block">
                    {fCategory === 'newlywed'
                      ? t('ሙሽራውን ከአባላት ቋት ፈልግ (አማራጭ)', 'Lookup Groom from Registry (Optional)')
                      : t('አባሉን ከዋናው ቋት ፈልግ (አማራጭ)', 'Lookup Member from Registry (Optional)')}
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberPickerQuery}
                      onChange={(e) => setMemberPickerQuery(e.target.value)}
                      placeholder={t('ስም፣ ኮድ ወይም ስልክ ይጻፉ...', 'Type name, code or phone...')}
                      className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  {memberLookupMatches.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pt-1">
                      {memberLookupMatches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => applyChurchMemberToPrimary(m)}
                          className="text-left px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-sky-500 hover:bg-sky-50 transition cursor-pointer"
                        >
                          <div className="font-bold text-slate-900 truncate">{m.name}</div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {m.chapel || '-'} · {m.phone || '-'}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    {fCategory === 'newlywed'
                      ? t('የሙሽራው (አባሉ) ሙሉ ስም *', 'Bridegroom Full Name *')
                      : t('ሙሉ ስም *', 'Full Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={fPersonName}
                    onChange={(e) => setFPersonName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ዓ/ም', 'Year')}
                  </label>
                  <input
                    type="text"
                    value={fYear}
                    onChange={(e) => setFYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ጾታ</label>
                  <select
                    value={fGender}
                    onChange={(e) => setFGender(e.target.value === 'ሴ' ? 'ሴ' : 'ወ')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="ወ">ወንድ</option>
                    <option value="ሴ">ሴት</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ዕድሜ</label>
                  <input
                    type="number"
                    min={0}
                    value={fAge}
                    onChange={(e) => setFAge(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ስልክ</label>
                  <input
                    type="text"
                    value={fPhone}
                    onChange={(e) => setFPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ቻፕል</label>
                  <select
                    value={fChapel}
                    onChange={(e) => setFChapel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-semibold"
                  >
                    <option value="">—</option>
                    {chapelList.map((ch) => (
                      <option key={ch} value={ch}>
                        {chapelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {fCategory === 'incoming_transfer'
                      ? t('የመጡበት / የተመዘገበበት ቀን *', 'Arrival / Registration Date *')
                      : fCategory === 'outgoing_transfer'
                      ? t('የተሸኙበት ቀን *', 'Departure / Transfer Date *')
                      : fCategory === 'deceased'
                      ? t('ያረፉበት ቀን *', 'Date of Passing *')
                      : t('የጋብቻ ሥርዓት ቀን *', 'Wedding Date *')}
                  </label>
                  <DualDateInput required value={fEventDate} onChange={setFEventDate} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የቤተሰብ ብዛት / መለያ ቁጥር', 'Family Count / Member Code')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={fFamilyCount}
                      onChange={(e) => setFFamilyCount(e.target.value)}
                      placeholder="ብዛት"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                    <input
                      type="text"
                      value={fMemberCode}
                      onChange={(e) => setFMemberCode(e.target.value)}
                      placeholder="ኮድ"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Category Specific Fields */}
              {(fCategory === 'incoming_transfer' || fCategory === 'outgoing_transfer') && (
                <div className="bg-sky-50/60 border border-sky-200 rounded-xl p-3.5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {fCategory === 'incoming_transfer'
                          ? t('የመጡበት አጥቢያ ቤተክርስቲያን *', 'Origin Church Name *')
                          : t('የሚሄዱበት አጥቢያ ቤተክርስቲያን *', 'Destination Church Name *')}
                      </label>
                      <input
                        type="text"
                        required
                        value={fChurchName}
                        onChange={(e) => setFChurchName(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የመሸኛ ደብዳቤ ቁጥር', 'Transfer Letter Ref #')}
                      </label>
                      <input
                        type="text"
                        value={fLetterRef}
                        onChange={(e) => setFLetterRef(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('የመሸኛ ማረጋገጫ / የምስክርነት ሁኔታ', 'Transfer Verification / Standing')}
                    </label>
                    <input
                      type="text"
                      value={fFaithfulness}
                      onChange={(e) => setFFaithfulness(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  {!editingId && fCategory === 'incoming_transfer' && onAddChurchMember && (
                    <label className="flex items-center gap-2 pt-1 font-bold text-emerald-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={alsoRegisterToMaster}
                        onChange={(e) => setAlsoRegisterToMaster(e.target.checked)}
                        className="rounded border-emerald-400"
                      />
                      <span>
                        {t(
                          'በቤተክርስቲያን ዋና የአባላት ቋት ውስጥም እንደ አዲስ አባል ጨምር',
                          'Also register this incoming member in Church Master Registry'
                        )}
                      </span>
                    </label>
                  )}
                </div>
              )}

              {fCategory === 'deceased' && (
                <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-3.5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የቀብር ሥርዓት ቀን', 'Funeral Date')}
                      </label>
                      <DualDateInput value={fFuneralDate} onChange={setFFuneralDate} />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የቀብር ቦታ', 'Burial Place')}
                      </label>
                      <input
                        type="text"
                        value={fBurialPlace}
                        onChange={(e) => setFBurialPlace(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የቤተሰብ ተጠሪ / ስልክ', 'Bereaved Family Contact')}
                      </label>
                      <input
                        type="text"
                        value={fBereavedContact}
                        onChange={(e) => setFBereavedContact(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የማጽናናትና የለቅሶ አገልግሎት ሁኔታ', 'Consolation & Support Status')}
                      </label>
                      <select
                        value={fConsolationStatus}
                        onChange={(e) => setFConsolationStatus(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                      >
                        <option value="ተጎብኝተዋል / ተጽናንተዋል">ተጎብኝተዋል / ተጽናንተዋል</option>
                        <option value="በጉብኝት ሂደት ላይ">በጉብኝት ሂደት ላይ</option>
                        <option value="ለጉብኝት የታቀደ">ለጉብኝት የታቀደ</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('ተጨማሪ ሁኔታ / የህይወት ታሪክ ማስታወሻ', 'Context / Notes')}
                    </label>
                    <input
                      type="text"
                      value={fCauseOrContext}
                      onChange={(e) => setFCauseOrContext(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                </div>
              )}

              {fCategory === 'newlywed' && (
                <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3.5 space-y-3">
                  {churchMembers.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="font-bold text-indigo-950 block">
                        {t('ሙሽራዋን / የትዳር ጓደኛን ከአባላት ቋት ፈልግ (አማራጭ)', 'Lookup Spouse from Registry (Optional)')}
                      </label>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={spousePickerQuery}
                          onChange={(e) => setSpousePickerQuery(e.target.value)}
                          placeholder={t('የሙሽራዋን ስም ወይም ስልክ ይጻፉ...', 'Search bride name or phone...')}
                          className="w-full pl-8 pr-3 py-1.5 border border-indigo-200 rounded-xl bg-white"
                        />
                      </div>
                      {spouseLookupMatches.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-28 overflow-y-auto pt-1">
                          {spouseLookupMatches.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => applyChurchMemberToSpouse(m)}
                              className="text-left px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-100/50 transition cursor-pointer"
                            >
                              <div className="font-bold text-slate-900 truncate">{m.name}</div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {m.chapel || '-'} · {m.phone || '-'}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የሙሽራዋ (የትዳር ጓደኛ) ሙሉ ስም *', 'Bride / Spouse Full Name *')}
                      </label>
                      <input
                        type="text"
                        required
                        value={fSpouseName}
                        onChange={(e) => setFSpouseName(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የሙሽራዋ ስልክ', 'Spouse Phone')}
                      </label>
                      <input
                        type="text"
                        value={fSpousePhone}
                        onChange={(e) => setFSpousePhone(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የጋብቻ ሥርዓት ቦታ', 'Ceremony Venue')}
                      </label>
                      <input
                        type="text"
                        value={fCeremonyPlace}
                        onChange={(e) => setFCeremonyPlace(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('ሥርዓቱን የመሩ መጋቢ/ሽማግሌ', 'Officiating Minister')}
                      </label>
                      <input
                        type="text"
                        value={fOfficiatingMinister}
                        onChange={(e) => setFOfficiatingMinister(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {t('የምስክር ወረቀት ቁጥር', 'Certificate Ref #')}
                      </label>
                      <input
                        type="text"
                        value={fCertificateNumber}
                        onChange={(e) => setFCertificateNumber(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 font-bold text-indigo-950 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={fCounselingCompleted}
                      onChange={(e) => setFCounselingCompleted(e.target.checked)}
                      className="rounded border-indigo-400"
                    />
                    <span>
                      {t(
                        'የቅድመ-ጋብቻ መንፈሳዊ ትምህርትና ምክር በአግባቡ ወስደዋል',
                        'Pre-marital spiritual counseling completed'
                      )}
                    </span>
                  </label>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t('ማስታወሻ', 'Notes')}
                </label>
                <textarea
                  rows={2}
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-base sm:text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  {t('ሰርዝ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-extrabold text-white bg-blue-900 hover:bg-blue-800 rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{editingId ? t('ለውጡን አስቀምጥ', 'Save Changes') : t('መዝግብ', 'Save Record')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
