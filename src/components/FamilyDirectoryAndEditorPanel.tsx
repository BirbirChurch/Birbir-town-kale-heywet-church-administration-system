import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Search,
  KeyRound,
  LogIn,
  ArrowLeft,
  Edit2,
  Trash2,
  UserPlus,
  Baby,
  Check,
  Copy,
  ShieldCheck,
  ShieldAlert,
  Phone,
  MapPin,
  Crown,
  Download,
  Printer,
  X,
  AlertTriangle,
  Building2,
  Split
} from 'lucide-react';
import {
  ChurchChild,
  ChurchMember,
  EvangelismMemberStatus,
  WomenHouseholdCategory
} from '../types';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { useLanguage } from '../context/LanguageContext';
import {
  buildFamilyDirectory,
  FamilyGroupRecord,
  findExactFamiliesForEntry,
  findFamiliesByQuery
} from '../utils/familyDirectory';
import { mapToOfficialChapel } from '../utils/amharicSearchAndChapel';
import {
  formatChapelMemberCode,
  getNextFamilySubCode,
  getNextMemberCodeForChapel,
  getRootFamilyBaseCode,
  normalizeCodeForLookup,
  parseChapelCodeParts
} from '../utils/memberCodeGenerator';
import { ExportPhotoButton } from './ExportPhotoButton';
import { PersonAvatarBadge } from './PersonAvatarBadge';
import { PersonPhotoField, PersonPhotoValue } from './PersonPhotoField';
import { HeadHouseholdConflictsModal } from './HeadHouseholdConflictsModal';
import {
  buildSplitMemberToOwnHouseholdPayload,
  detectHeadInOtherHouseholdConflicts,
  loadDismissedHeadConflictSignatures,
  saveDismissedHeadConflictSignatures
} from '../utils/headHouseholdConflictResolver';

interface FamilyDirectoryAndEditorPanelProps {
  currentYear: string;
  churchMembers: ChurchMember[];
  churchChildren: ChurchChild[];
  chapelList?: string[];
  canManageFamilies: boolean;
  authorizedActorLabel?: string;
  initialSelectedFamilyKey?: string | null;
  onClearInitialSelectedFamilyKey?: () => void;
  onAddMember: (member: Omit<ChurchMember, 'id'>) => ChurchMember | void;
  onUpdateMember: (member: ChurchMember) => void;
  onDeleteMember: (id: number) => void;
  onAddChild?: (child: Omit<ChurchChild, 'id'>) => void;
  onUpdateChild?: (child: ChurchChild) => void;
  onDeleteChild?: (id: number) => void;
  onBatchUpdateFamilyMembers?: (memberUpdates: ChurchMember[], childUpdates?: ChurchChild[]) => void;
  onDeleteFamilyGroup?: (memberIds: number[], childIdsToDelete?: number[]) => void;
  onResolveDuplicateMembers?: (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => void;
  onBackToOverview?: () => void;
}

const RELATION_OPTIONS = [
  'አባወራ',
  'የቤተሰብ መሪ',
  'ሚስት',
  'ልጅ',
  'ወንድ ልጅ',
  'ሴት ልጅ',
  'እናት',
  'አባት',
  'እህት',
  'ወንድም',
  'ዘመድ',
  'ራሷ የቤቱ አባወራ',
  'የቤተሰብ አባል'
];

const EDUCATION_OPTIONS = [
  'ያልተማረ/ች',
  'መሠረተ ትምህርት',
  '1ኛ-8ኛ ክፍል',
  '9ኛ-12ኛ ክፍል',
  'ሰርተፍኬት',
  'ዲፕሎማ',
  'ዲግሪ',
  'ማስተርስ',
  'ዶክትሬት',
  'ተማሪ'
];

const OCCUPATION_OPTIONS = [
  'የመንግሥት ሠራተኛ',
  'ነጋዴ',
  'የግል ሥራ',
  'አርሶ አደር',
  'የቤት እመቤት',
  'ተማሪ',
  'የቀን ሠራተኛ',
  'አገልጋይ',
  'ጡረተኛ',
  'ሥራ ፈላጊ',
  'ሌላ'
];

export const FamilyDirectoryAndEditorPanel: React.FC<FamilyDirectoryAndEditorPanelProps> = ({
  currentYear,
  churchMembers,
  churchChildren,
  chapelList = DEFAULT_CHAPELS,
  canManageFamilies,
  authorizedActorLabel,
  initialSelectedFamilyKey,
  onClearInitialSelectedFamilyKey,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onAddChild,
  onUpdateChild,
  onDeleteChild,
  onBatchUpdateFamilyMembers,
  onDeleteFamilyGroup,
  onResolveDuplicateMembers,
  onBackToOverview
}) => {
  const { t, chapelLabel } = useLanguage();
  const directoryCardRef = useRef<HTMLElement | null>(null);
  const enteredFamilyRef = useRef<HTMLDivElement | null>(null);
  const currentYearNum = parseInt(currentYear, 10) || 2019;

  // Build complete family directory
  const allFamilies = useMemo(
    () => buildFamilyDirectory(churchMembers, churchChildren, currentYearNum),
    [churchMembers, churchChildren, currentYearNum]
  );

  // Selection & Entry-by-ID State
  const [selectedFamilyKey, setSelectedFamilyKey] = useState<string | null>(
    initialSelectedFamilyKey || null
  );
  const [entryCodeInput, setEntryCodeInput] = useState('');
  const [entryChapelHint, setEntryChapelHint] = useState('all');
  const [entryAmbiguousMatches, setEntryAmbiguousMatches] = useState<FamilyGroupRecord[]>([]);
  const [entryStatusMsg, setEntryStatusMsg] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);

  // Table Filters & Head-Conflict Scanner
  const [searchQuery, setSearchQuery] = useState('');
  const [chapelFilter, setChapelFilter] = useState('all');
  const [showConflictedFamiliesOnly, setShowConflictedFamiliesOnly] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isHeadConflictsModalOpen, setIsHeadConflictsModalOpen] = useState(false);
  const [dismissedHeadConflictSigs, setDismissedHeadConflictSigs] = useState<Set<string>>(() =>
    loadDismissedHeadConflictSignatures()
  );
  const [splitMemberTarget, setSplitMemberTarget] = useState<ChurchMember | null>(null);
  const [splitDepMembers, setSplitDepMembers] = useState<number[]>([]);
  const [splitDepChildren, setSplitDepChildren] = useState<number[]>([]);

  const headConflictReport = useMemo(
    () =>
      detectHeadInOtherHouseholdConflicts(
        churchMembers,
        churchChildren,
        currentYearNum,
        dismissedHeadConflictSigs
      ),
    [churchMembers, churchChildren, currentYearNum, dismissedHeadConflictSigs]
  );

  // Sync external pre-selection (e.g. clicking a family on SuperAdminDashboard or Spiritual overview)
  useEffect(() => {
    if (initialSelectedFamilyKey) {
      setSelectedFamilyKey(initialSelectedFamilyKey);
      onClearInitialSelectedFamilyKey?.();
    }
  }, [initialSelectedFamilyKey, onClearInitialSelectedFamilyKey]);

  const selectedFamily = useMemo(() => {
    if (!selectedFamilyKey) return null;
    return allFamilies.find((f) => f.familyKey === selectedFamilyKey) || null;
  }, [allFamilies, selectedFamilyKey]);

  const filteredFamilies = useMemo(() => {
    const base = findFamiliesByQuery(allFamilies, searchQuery, chapelFilter);
    if (!showConflictedFamiliesOnly) return base;
    return base.filter((f) => headConflictReport.conflictedFamilyKeys.has(f.familyKey));
  }, [allFamilies, searchQuery, chapelFilter, showConflictedFamiliesOnly, headConflictReport.conflictedFamilyKeys]);

  const summaryStats = useMemo(() => {
    const activeChapels = new Set(allFamilies.map((f) => f.chapel)).size;
    const totalLinkedChildren = allFamilies.reduce((s, f) => s + f.linkedChildren.length, 0);
    return {
      familyCount: allFamilies.length,
      memberCount: churchMembers.length,
      linkedChildrenCount: totalLinkedChildren,
      activeChapels
    };
  }, [allFamilies, churchMembers.length]);

  // Inline delete confirmations (no window.confirm)
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<number | null>(null);
  const [confirmDeleteChildId, setConfirmDeleteChildId] = useState<number | null>(null);
  const [showConfirmDeleteFamily, setShowConfirmDeleteFamily] = useState(false);
  const [deleteFamilyChildrenToo, setDeleteFamilyChildrenToo] = useState(true);

  // Feedback banner inside entered family view
  const [actionBanner, setActionBanner] = useState<string>('');
  const notifySuccess = (msg: string) => {
    setActionBanner(msg);
    setTimeout(() => setActionBanner(''), 7000);
  };

  // ==================== Member Add / Edit Modal ====================
  const [memberModalMode, setMemberModalMode] = useState<'new_family' | 'add_to_family' | 'edit_member' | null>(null);
  const [editingMember, setEditingMember] = useState<ChurchMember | null>(null);
  const [mName, setMName] = useState('');
  const [mGender, setMGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [mAge, setMAge] = useState('30');
  const [mPhone, setMPhone] = useState('');
  const [mChapel, setMChapel] = useState(chapelList[0] || DEFAULT_CHAPELS[0]);
  const [mResidence, setMResidence] = useState('');
  const [mParentName, setMParentName] = useState('');
  const [mRelation, setMRelation] = useState('አባወራ');
  const [mWomenCat, setMWomenCat] = useState<'auto' | WomenHouseholdCategory>('auto');
  const [mMaritalStatus, setMMaritalStatus] = useState('');
  const [mEducation, setMEducation] = useState('ዲግሪ');
  const [mOccupation, setMOccupation] = useState('የመንግሥት ሠራተኛ');
  const [mFamilyCode, setMFamilyCode] = useState('');
  const [mMemberCode, setMMemberCode] = useState('');
  const [mIsBaptized, setMIsBaptized] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [mTakesSupper, setMTakesSupper] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [mPaysTithe, setMPaysTithe] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [mEvangelism, setMEvangelism] = useState<EvangelismMemberStatus>('not_member');
  const [mPhoto, setMPhoto] = useState<PersonPhotoValue>({});
  const [mFormError, setMFormError] = useState('');

  // ==================== Child Add / Edit Modal ====================
  const [isChildModalOpen, setIsChildModalOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChurchChild | null>(null);
  const [cName, setCName] = useState('');
  const [cGender, setCGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [cAge, setCAge] = useState('7');
  const [cEducation, setCEducation] = useState('1ኛ ክፍል');
  const [cParentName, setCParentName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cResidence, setCResidence] = useState('');
  const [cFamilyCode, setCFamilyCode] = useState('');
  const [cMemberCode, setCMemberCode] = useState('');
  const [cIsBaptized, setCIsBaptized] = useState(false);
  const [cNotes, setCNotes] = useState('');
  const [cFormError, setCFormError] = useState('');

  // ==================== Family Root Settings Edit Modal ====================
  const [isFamilyRootModalOpen, setIsFamilyRootModalOpen] = useState(false);
  const [fRootChapel, setFRootChapel] = useState(DEFAULT_CHAPELS[0]);
  const [fRootBaseInput, setFRootBaseInput] = useState('');
  const [fRootHeadMemberId, setFRootHeadMemberId] = useState<number>(0);
  const [fRootPhone, setFRootPhone] = useState('');
  const [fRootResidence, setFRootResidence] = useState('');
  const [fRootError, setFRootError] = useState('');

  const handleCopy = (val: string) => {
    if (!val) return;
    try {
      void navigator.clipboard.writeText(val);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCode(val);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  // ==================== Enter Family by Code ====================
  const handleEnterByCode = (e: React.FormEvent) => {
    e.preventDefault();
    setEntryAmbiguousMatches([]);
    setEntryStatusMsg(null);
    const q = entryCodeInput.trim();
    if (!q) {
      setEntryStatusMsg({
        type: 'error',
        text: t(
          'እባክዎን የቤተሰቡን መለያ ኮድ (ለምሳሌ፦ 0513 ወይም ብከቃሕቤክኤልሻዳይ 0513) ያስገቡ።',
          'Please enter a Family ID/Code (e.g. 0513 or full chapel code).'
        )
      });
      return;
    }

    const exact = findExactFamiliesForEntry(allFamilies, q, entryChapelHint);
    if (exact.length === 1) {
      setSelectedFamilyKey(exact[0].familyKey);
      setShowConfirmDeleteFamily(false);
      setConfirmDeleteMemberId(null);
      setConfirmDeleteChildId(null);
      setEntryStatusMsg({
        type: 'success',
        text: t(
          `✓ ወደ "${exact[0].headName}" ቤተሰብ (${exact[0].familyCode}) ገብተዋል።`,
          `✓ Entered "${exact[0].headName}" family (${exact[0].familyCode}).`
        )
      });
      return;
    }

    if (exact.length > 1) {
      setEntryAmbiguousMatches(exact);
      setEntryStatusMsg({
        type: 'info',
        text: t(
          `ይህ ቁጥር በ${exact.length} ቻፕሎች ውስጥ ተገኝቷል። እባክዎን የሚገቡበትን ቤተሰብ ከታች ይምረጡ፦`,
          `This number matches ${exact.length} chapels. Please pick the family below:`
        )
      });
      return;
    }

    // Fallback: filter directory table by text/name
    const byQuery = findFamiliesByQuery(allFamilies, q, entryChapelHint);
    if (byQuery.length === 1) {
      setSelectedFamilyKey(byQuery[0].familyKey);
      setEntryStatusMsg({
        type: 'success',
        text: t(
          `✓ ወደ "${byQuery[0].headName}" ቤተሰብ (${byQuery[0].familyCode}) ገብተዋል።`,
          `✓ Entered "${byQuery[0].headName}" family (${byQuery[0].familyCode}).`
        )
      });
      return;
    }

    setSearchQuery(q);
    if (entryChapelHint !== 'all') setChapelFilter(entryChapelHint);
    setEntryStatusMsg({
      type: 'error',
      text:
        byQuery.length > 0
          ? t(
              `${byQuery.length} ተዛማጅ ቤተሰቦች ከታች ባለው ሠንጠረዥ ላይ ተለይተው ቀርበዋል። ከዝርዝሩ "በመለያ ግባ" ይጫኑ።`,
              `${byQuery.length} matching families filtered below. Click "Enter Family".`
            )
          : t(
              'በዚህ መለያ ኮድ ወይም ስም የተመዘገበ ቤተሰብ አልተገኘም።',
              'No family found matching that Family ID or name.'
            )
    });
  };

  // ==================== Open Modals ====================
  const openCreateNewFamilyModal = () => {
    const defChapel = chapelFilter !== 'all' ? mapToOfficialChapel(chapelFilter) : chapelList[0] || DEFAULT_CHAPELS[0];
    setEditingMember(null);
    setMemberModalMode('new_family');
    setMName('');
    setMGender('ወ');
    setMAge('35');
    setMPhone('');
    setMChapel(defChapel);
    setMResidence('');
    setMParentName('');
    setMRelation('አባወራ');
    setMWomenCat('auto');
    setMMaritalStatus('ባለትዳር');
    setMEducation('ዲግሪ');
    setMOccupation('የመንግሥት ሠራተኛ');
    setMFamilyCode('');
    setMMemberCode(getNextMemberCodeForChapel(churchMembers, defChapel));
    setMIsBaptized('unknown');
    setMTakesSupper('unknown');
    setMPaysTithe('unknown');
    setMEvangelism('not_member');
    setMPhoto({});
    setMFormError('');
  };

  const openAddMemberToCurrentFamily = (fam: FamilyGroupRecord) => {
    setEditingMember(null);
    setMemberModalMode('add_to_family');
    setMName('');
    setMGender('ሴ');
    setMAge('25');
    setMPhone(fam.phone || '');
    setMChapel(fam.chapel);
    setMResidence(fam.residence || '');
    setMParentName(fam.headName);
    setMRelation('ሚስት');
    setMWomenCat('auto');
    setMMaritalStatus('');
    setMEducation('ዲግሪ');
    setMOccupation('');
    setMFamilyCode(fam.familyCode);
    setMMemberCode(getNextFamilySubCode(churchMembers, fam.familyCode, fam.chapel));
    setMIsBaptized('unknown');
    setMTakesSupper('unknown');
    setMPaysTithe('unknown');
    setMEvangelism('not_member');
    setMPhoto({});
    setMFormError('');
  };

  const openEditMemberModal = (member: ChurchMember) => {
    setEditingMember(member);
    setMemberModalMode('edit_member');
    setMName(member.name || '');
    setMGender(member.gender === 'ሴ' ? 'ሴ' : 'ወ');
    setMAge(member.age !== undefined && member.age !== null ? String(member.age) : '30');
    setMPhone(member.phone || '');
    setMChapel(mapToOfficialChapel(member.chapel || ''));
    setMResidence(member.residence || '');
    setMParentName(member.parentName || '');
    setMRelation(member.relationToHead || '');
    setMWomenCat(member.womenCategory || 'auto');
    setMMaritalStatus(member.maritalStatus || '');
    setMEducation(member.educationLevel || '');
    setMOccupation(member.occupation || '');
    setMFamilyCode(member.familyCode || '');
    setMMemberCode(member.memberCode || '');
    setMIsBaptized(member.isBaptized === true ? 'yes' : member.isBaptized === false ? 'no' : 'unknown');
    setMTakesSupper(member.takesLordsSupper === true ? 'yes' : member.takesLordsSupper === false ? 'no' : 'unknown');
    setMPaysTithe(member.paysTithe === true ? 'yes' : member.paysTithe === false ? 'no' : 'unknown');
    setMEvangelism(member.evangelismStatus || 'not_member');
    setMPhoto({
      photoDataUrl: member.photoDataUrl,
      photoStorageKey: member.photoStorageKey,
      photoName: member.photoName,
      photoUpdatedAt: member.photoUpdatedAt
    });
    setMFormError('');
  };

  const handleSaveMemberForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageFamilies) return;
    if (!mName.trim()) {
      setMFormError(t('እባክዎን የአባሉን ሙሉ ስም ያስገቡ!', 'Please enter the member full name.'));
      return;
    }

    const officialChapel = mapToOfficialChapel(mChapel);
    const parsedAge = parseInt(mAge, 10);
    const triToBool = (v: 'yes' | 'no' | 'unknown'): boolean | undefined =>
      v === 'yes' ? true : v === 'no' ? false : undefined;

    const resolvedWomenCategory =
      mGender === 'ሴ' && mWomenCat !== 'auto'
        ? mWomenCat
        : editingMember?.womenCategory;

    const resolvedMarital =
      mMaritalStatus.trim() ||
      (resolvedWomenCategory === 'married'
        ? 'ባለትዳር'
        : resolvedWomenCategory === 'female_head'
        ? 'ራሷ የቤቱ አባወራ'
        : editingMember?.maritalStatus);

    const normalizedFamilyCode = mFamilyCode.trim()
      ? getRootFamilyBaseCode(mFamilyCode.trim(), officialChapel)
      : undefined;

    if (memberModalMode === 'edit_member' && editingMember) {
      const updated: ChurchMember = {
        ...editingMember,
        name: mName.trim(),
        gender: mGender,
        age: isNaN(parsedAge) ? editingMember.age : Math.max(0, parsedAge),
        phone: mPhone.trim() || undefined,
        chapel: officialChapel,
        residence: mResidence.trim() || undefined,
        parentName: mParentName.trim() || undefined,
        relationToHead: mRelation.trim() || undefined,
        womenCategory: resolvedWomenCategory,
        maritalStatus: resolvedMarital,
        educationLevel: mEducation.trim() || undefined,
        occupation: mOccupation.trim() || undefined,
        familyCode: normalizedFamilyCode,
        memberCode: mMemberCode.trim() || undefined,
        isBaptized: triToBool(mIsBaptized),
        takesLordsSupper: triToBool(mTakesSupper),
        paysTithe: triToBool(mPaysTithe),
        evangelismStatus: mEvangelism,
        photoDataUrl: mPhoto.photoDataUrl,
        photoStorageKey: mPhoto.photoStorageKey,
        photoName: mPhoto.photoName,
        photoUpdatedAt: mPhoto.photoUpdatedAt
      };
      onUpdateMember(updated);
      setMemberModalMode(null);
      notifySuccess(
        t(
          `✓ የ"${updated.name}" መረጃ በትክክል ተስተካክሏል / ታርሟል።`,
          `✓ Updated "${updated.name}".`
        )
      );
      return;
    }

    const baseCodeForNew =
      memberModalMode === 'new_family'
        ? mMemberCode.trim() || getNextMemberCodeForChapel(churchMembers, officialChapel)
        : mMemberCode.trim() ||
          (normalizedFamilyCode
            ? getNextFamilySubCode(churchMembers, normalizedFamilyCode, officialChapel)
            : getNextMemberCodeForChapel(churchMembers, officialChapel));

    const newPayload: Omit<ChurchMember, 'id'> = {
      name: mName.trim(),
      gender: mGender,
      age: isNaN(parsedAge) ? 30 : Math.max(0, parsedAge),
      phone: mPhone.trim() || undefined,
      chapel: officialChapel,
      residence: mResidence.trim() || undefined,
      parentName:
        mParentName.trim() ||
        (memberModalMode === 'new_family' ? mName.trim() : selectedFamily?.headName) ||
        undefined,
      relationToHead: mRelation.trim() || (memberModalMode === 'new_family' ? 'አባወራ' : 'የቤተሰብ አባል'),
      womenCategory: resolvedWomenCategory,
      maritalStatus: resolvedMarital,
      educationLevel: mEducation.trim() || undefined,
      occupation: mOccupation.trim() || undefined,
      familyCode:
        memberModalMode === 'new_family'
          ? getRootFamilyBaseCode(baseCodeForNew, officialChapel)
          : normalizedFamilyCode,
      memberCode: baseCodeForNew,
      isBaptized: triToBool(mIsBaptized),
      takesLordsSupper: triToBool(mTakesSupper),
      paysTithe: triToBool(mPaysTithe),
      evangelismStatus: mEvangelism,
      registeredDate: new Date().toISOString().split('T')[0],
      photoDataUrl: mPhoto.photoDataUrl,
      photoStorageKey: mPhoto.photoStorageKey,
      photoName: mPhoto.photoName,
      photoUpdatedAt: mPhoto.photoUpdatedAt
    };

    const created = onAddMember(newPayload);
    setMemberModalMode(null);

    if (memberModalMode === 'new_family') {
      const rootBase = getRootFamilyBaseCode(
        (created && 'memberCode' in created && created.memberCode) || baseCodeForNew,
        officialChapel
      );
      const nextKey = `${officialChapel}::${normalizeCodeForLookup(rootBase)}`;
      setSelectedFamilyKey(nextKey);
      notifySuccess(
        t(
          `✓ አዲስ ቤተሰብ "${newPayload.name}" በመለያ ኮድ ${rootBase} ተመዝግቧል።`,
          `✓ Registered new family "${newPayload.name}" (${rootBase}).`
        )
      );
    } else {
      notifySuccess(
        t(
          `✓ "${newPayload.name}" ወደ ቤተሰብ (${selectedFamily?.familyCode}) ተጨምሯል።`,
          `✓ Added "${newPayload.name}" to family ${selectedFamily?.familyCode}.`
        )
      );
    }
  };

  // ==================== Child Modal Handlers ====================
  const openAddChildToFamily = (fam: FamilyGroupRecord) => {
    setEditingChild(null);
    setCName('');
    setCGender('ወ');
    setCAge('7');
    setCEducation('1ኛ ክፍል');
    setCParentName(fam.headName);
    setCPhone(fam.phone || '');
    setCResidence(fam.residence || '');
    setCFamilyCode(fam.familyCode);
    setCMemberCode(getNextFamilySubCode(churchMembers, fam.familyCode, fam.chapel));
    setCIsBaptized(false);
    setCNotes('');
    setCFormError('');
    setIsChildModalOpen(true);
  };

  const openEditChildModal = (child: ChurchChild, fam: FamilyGroupRecord) => {
    setEditingChild(child);
    setCName(child.name || '');
    setCGender(child.gender === 'ሴ' ? 'ሴ' : 'ወ');
    setCAge(child.age !== undefined ? String(child.age) : '7');
    setCEducation(child.educationLevel || '');
    setCParentName(child.parentName || fam.headName);
    setCPhone(child.phone || fam.phone || '');
    setCResidence(child.residence || fam.residence || '');
    setCFamilyCode(child.familyCode || fam.familyCode);
    setCMemberCode(child.memberCode || '');
    setCIsBaptized(Boolean(child.isBaptized));
    setCNotes(child.notes || '');
    setCFormError('');
    setIsChildModalOpen(true);
  };

  const handleSaveChildForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageFamilies || !selectedFamily) return;
    if (!cName.trim()) {
      setCFormError(t('እባክዎን የልጁን ሙሉ ስም ያስገቡ!', 'Please enter the child full name.'));
      return;
    }

    const parsedAge = parseInt(cAge, 10);
    if (editingChild && onUpdateChild) {
      const updatedChild: ChurchChild = {
        ...editingChild,
        name: cName.trim(),
        gender: cGender,
        age: isNaN(parsedAge) ? editingChild.age : Math.max(0, Math.min(18, parsedAge)),
        educationLevel: cEducation.trim() || undefined,
        parentName: cParentName.trim() || undefined,
        phone: cPhone.trim() || undefined,
        residence: cResidence.trim() || undefined,
        familyCode: cFamilyCode.trim() || selectedFamily.familyCode,
        memberCode: cMemberCode.trim() || undefined,
        isBaptized: cIsBaptized,
        notes: cNotes.trim() || undefined
      };
      onUpdateChild(updatedChild);
      setIsChildModalOpen(false);
      notifySuccess(
        t(`✓ የልጁ "${updatedChild.name}" መረጃ ተስተካክሏል።`, `✓ Updated child "${updatedChild.name}".`)
      );
      return;
    }

    if (!editingChild && onAddChild) {
      const newChild: Omit<ChurchChild, 'id'> = {
        name: cName.trim(),
        gender: cGender,
        age: isNaN(parsedAge) ? 7 : Math.max(0, Math.min(18, parsedAge)),
        educationLevel: cEducation.trim() || undefined,
        occupation: (isNaN(parsedAge) ? 7 : parsedAge) <= 3 ? 'የቤት ውስጥ' : 'ተማሪ',
        chapel: selectedFamily.chapel,
        parentName: cParentName.trim() || selectedFamily.headName,
        phone: cPhone.trim() || selectedFamily.phone || undefined,
        residence: cResidence.trim() || selectedFamily.residence || undefined,
        familyCode: cFamilyCode.trim() || selectedFamily.familyCode,
        memberCode: cMemberCode.trim() || undefined,
        isBaptized: cIsBaptized,
        notes: cNotes.trim() || undefined,
        registeredDate: new Date().toISOString().split('T')[0]
      };
      onAddChild(newChild);
      setIsChildModalOpen(false);
      notifySuccess(
        t(
          `✓ ህፃን "${newChild.name}" ወደ ቤተሰብ (${selectedFamily.familyCode}) ተጨምሯል።`,
          `✓ Added child "${newChild.name}" to family ${selectedFamily.familyCode}.`
        )
      );
    }
  };

  // ==================== Family Root Adjustments (Head Swap / Code / Chapel) ====================
  const openFamilyRootModal = (fam: FamilyGroupRecord) => {
    setFRootChapel(fam.chapel);
    setFRootBaseInput(fam.familyCode);
    setFRootHeadMemberId(fam.headOfHousehold.id);
    setFRootPhone(fam.phone || '');
    setFRootResidence(fam.residence || '');
    setFRootError('');
    setIsFamilyRootModalOpen(true);
  };

  const handlePromoteHeadQuick = (fam: FamilyGroupRecord, newHead: ChurchMember) => {
    if (!canManageFamilies) return;
    if (newHead.id === fam.headOfHousehold.id) return;

    const oldHead = fam.headOfHousehold;
    const oldHeadCode = oldHead.memberCode;
    const newHeadOldCode = newHead.memberCode;
    const oldHeadParts = parseChapelCodeParts(oldHeadCode, fam.chapel);
    const newHeadParts = parseChapelCodeParts(newHeadOldCode, fam.chapel);

    const swapCodes =
      oldHeadParts && oldHeadParts.subSeq === null && newHeadParts && newHeadParts.subSeq !== null;

    const updatedMembers: ChurchMember[] = fam.members.map((m) => {
      if (m.id === newHead.id) {
        return {
          ...m,
          relationToHead: m.gender === 'ሴ' ? 'ራሷ የቤቱ አባወራ' : 'አባወራ',
          parentName: newHead.name,
          memberCode: swapCodes ? oldHeadCode : m.memberCode,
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
          memberCode: swapCodes ? newHeadOldCode : m.memberCode,
          familyCode: fam.familyCode
        };
      }
      return {
        ...m,
        parentName: newHead.name,
        familyCode: fam.familyCode
      };
    });

    const updatedChildren: ChurchChild[] = fam.linkedChildren.map((c) => ({
      ...c,
      parentName: newHead.name,
      familyCode: c.familyCode || fam.familyCode
    }));

    if (onBatchUpdateFamilyMembers) {
      onBatchUpdateFamilyMembers(updatedMembers, updatedChildren);
    } else {
      updatedMembers.forEach((m) => onUpdateMember(m));
      if (onUpdateChild) updatedChildren.forEach((c) => onUpdateChild(c));
    }

    notifySuccess(
      t(
        `✓ "${newHead.name}" የቤተሰቡ ዋና አባወራ ሆኖ ተመድቧል።`,
        `✓ "${newHead.name}" is now the designated Head of Household.`
      )
    );
  };

  const handleOpenSplitMemberModal = (member: ChurchMember) => {
    setSplitMemberTarget(member);
    setSplitDepMembers([]);
    setSplitDepChildren([]);
  };

  const handleConfirmSplitMemberToOwnFamily = () => {
    if (!canManageFamilies || !selectedFamily || !splitMemberTarget) return;
    const payload = buildSplitMemberToOwnHouseholdPayload(
      churchMembers,
      splitMemberTarget,
      selectedFamily,
      splitDepMembers,
      splitDepChildren
    );

    if (onBatchUpdateFamilyMembers) {
      onBatchUpdateFamilyMembers(payload.memberUpdates, payload.childUpdates);
    } else {
      payload.memberUpdates.forEach((m) => onUpdateMember(m));
      if (onUpdateChild) payload.childUpdates.forEach((c) => onUpdateChild(c));
    }

    const splitName = splitMemberTarget.name;
    setSplitMemberTarget(null);
    setSplitDepMembers([]);
    setSplitDepChildren([]);
    setSelectedFamilyKey(payload.newFamilyKey);
    notifySuccess(
      t(
        `✓ "${splitName}" ከሌላው ቤት ወጥቶ በራሱ አዲስ ቤተሰብ (${payload.newBaseCode}) ዋና አባወራ ተደርጓል።`,
        `✓ Split "${splitName}" into own standalone household (${payload.newBaseCode}).`
      )
    );
  };

  const handleSaveFamilyRootModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageFamilies || !selectedFamily) return;

    const targetChapel = mapToOfficialChapel(fRootChapel);
    const rawCode = fRootBaseInput.trim();
    if (!rawCode) {
      setFRootError(t('የቤተሰብ መለያ ኮድ ባዶ መሆን አይችልም።', 'Family base code cannot be empty.'));
      return;
    }

    // Parse entered code (accepts "0513" or full code)
    let resolvedRootCode = getRootFamilyBaseCode(rawCode, targetChapel);
    const shortNumMatch = rawCode.match(/^(\d+)$/);
    if (shortNumMatch) {
      resolvedRootCode = formatChapelMemberCode(targetChapel, parseInt(shortNumMatch[1], 10));
    }

    const parsedNewRoot = parseChapelCodeParts(resolvedRootCode, targetChapel);
    if (!parsedNewRoot) {
      setFRootError(
        t(
          'እባክዎን ትክክለኛ መለያ ኮድ (ለምሳሌ 0513 ወይም ብከቃሕቤክኤልሻዳይ 0513) ያስገቡ።',
          'Please enter a valid family code (e.g. 0513 or full chapel code).'
        )
      );
      return;
    }

    // Check collision if root code/chapel changed to another existing family
    const nextFamilyKey = `${targetChapel}::${normalizeCodeForLookup(parsedNewRoot.baseCode)}`;
    if (nextFamilyKey !== selectedFamily.familyKey) {
      const collision = allFamilies.find((f) => f.familyKey === nextFamilyKey);
      if (collision) {
        setFRootError(
          t(
            `ይህ መለያ ኮድ (${parsedNewRoot.baseCode}) ቀድሞውኑ በ"${collision.headName}" ቤተሰብ የተያዘ ነው!`,
            `Code ${parsedNewRoot.baseCode} is already assigned to "${collision.headName}".`
          )
        );
        return;
      }
    }

    const chosenHead =
      selectedFamily.members.find((m) => m.id === fRootHeadMemberId) ||
      selectedFamily.headOfHousehold;

    let subCounter = 1;
    const ordered = [chosenHead, ...selectedFamily.members.filter((m) => m.id !== chosenHead.id)];

    const updatedMembers: ChurchMember[] = ordered.map((m, idx) => {
      const nextMemberCode =
        idx === 0
          ? parsedNewRoot.baseCode
          : formatChapelMemberCode(targetChapel, parsedNewRoot.baseSeq, subCounter++);
      const isChosenHead = idx === 0;
      return {
        ...m,
        chapel: targetChapel,
        familyCode: parsedNewRoot.baseCode,
        memberCode: nextMemberCode,
        parentName: chosenHead.name,
        phone: fRootPhone.trim() || m.phone,
        residence: fRootResidence.trim() || m.residence,
        relationToHead: isChosenHead
          ? m.relationToHead &&
            (m.relationToHead.includes('አባወራ') || m.relationToHead.includes('መሪ'))
            ? m.relationToHead
            : m.gender === 'ሴ'
            ? 'ራሷ የቤቱ አባወራ'
            : 'አባወራ'
          : m.relationToHead === 'አባወራ' || m.relationToHead === 'የቤተሰብ መሪ'
          ? 'የቤተሰብ አባል'
          : m.relationToHead
      };
    });

    const updatedChildren: ChurchChild[] = selectedFamily.linkedChildren.map((c) => ({
      ...c,
      chapel: targetChapel,
      familyCode: parsedNewRoot.baseCode,
      parentName: chosenHead.name,
      phone: fRootPhone.trim() || c.phone,
      residence: fRootResidence.trim() || c.residence
    }));

    if (onBatchUpdateFamilyMembers) {
      onBatchUpdateFamilyMembers(updatedMembers, updatedChildren);
    } else {
      updatedMembers.forEach((m) => onUpdateMember(m));
      if (onUpdateChild) updatedChildren.forEach((c) => onUpdateChild(c));
    }

    setSelectedFamilyKey(nextFamilyKey);
    setIsFamilyRootModalOpen(false);
    notifySuccess(
      t(
        `✓ የቤተሰቡ መለያ (${parsedNewRoot.baseCode}) እና አባወራ ("${chosenHead.name}") በስኬት ተስተካክለዋል።`,
        `✓ Family code (${parsedNewRoot.baseCode}) and Head ("${chosenHead.name}") updated.`
      )
    );
  };

  // ==================== Delete Actions ====================
  const handleConfirmDeleteSingleMember = (member: ChurchMember) => {
    if (!canManageFamilies) return;
    onDeleteMember(member.id);
    setConfirmDeleteMemberId(null);
    if (selectedFamily && selectedFamily.members.length <= 1) {
      setSelectedFamilyKey(null);
    }
    notifySuccess(
      t(`✓ "${member.name}" ከቤተሰቡ መዝገብ ተሰርዟል።`, `✓ Deleted member "${member.name}".`)
    );
  };

  const handleConfirmDeleteSingleChild = (child: ChurchChild) => {
    if (!canManageFamilies || !onDeleteChild) return;
    onDeleteChild(child.id);
    setConfirmDeleteChildId(null);
    notifySuccess(
      t(`✓ የልጅ መዝገብ "${child.name}" ተሰርዟል።`, `✓ Deleted child "${child.name}".`)
    );
  };

  const handleConfirmDeleteEntireFamily = () => {
    if (!canManageFamilies || !selectedFamily) return;
    const memberIds = selectedFamily.members.map((m) => m.id);
    const childIds = deleteFamilyChildrenToo
      ? selectedFamily.linkedChildren.map((c) => c.id)
      : [];

    if (onDeleteFamilyGroup) {
      onDeleteFamilyGroup(memberIds, childIds);
    } else {
      memberIds.forEach((id) => onDeleteMember(id));
      if (onDeleteChild) childIds.forEach((id) => onDeleteChild(id));
    }
    const deletedLabel = `${selectedFamily.headName} (${selectedFamily.familyCode})`;
    setShowConfirmDeleteFamily(false);
    setSelectedFamilyKey(null);
    notifySuccess(
      t(`✓ ሙሉ ቤተሰብ "${deletedLabel}" ተሰርዟል።`, `✓ Deleted family "${deletedLabel}".`)
    );
  };

  // ==================== Export Excel ====================
  const handleExportFamiliesExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();

    const famRows = [
      [`የቤተሰቦች መለያ ኮድ እና የአባወራ ስም ዝርዝር (${currentYear} ዓ/ም)`],
      [
        `ጠቅላላ ቤተሰቦች: ${filteredFamilies.length} | አባላት: ${filteredFamilies.reduce((s, f) => s + f.members.length, 0)} | ልጆች (0–14): ${filteredFamilies.reduce((s, f) => s + f.linkedChildren.length, 0)}`
      ],
      [],
      ['ተ.ቁ', 'የቤተሰብ መለያ ኮድ', 'አጭር ቁጥር', 'የቤተሰብ አባወራ', 'ቻፕል', 'የአባላት ብዛት', 'ወንድ', 'ሴት', 'ልጆች (0–14)', 'ስልክ', 'መኖሪያ', 'የቤተሰብ አባላት ስም'],
      ...filteredFamilies.map((f, idx) => [
        idx + 1,
        f.familyCode,
        f.shortCode || '-',
        f.headName,
        f.chapel,
        f.members.length,
        f.maleCount,
        f.femaleCount,
        f.linkedChildren.length,
        f.phone || '-',
        f.residence || '-',
        f.members.map((m) => `${m.name}${m.relationToHead ? ` (${m.relationToHead})` : ''}`).join('፣ ')
      ])
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(famRows), 'ቤተሰቦች_እና_አባወራ');

    const memberRows = [
      ['በየቤተሰቡ የተደራጁ የአባላት ዝርዝር'],
      [],
      ['የቤተሰብ መለያ ኮድ', 'አባወራ', 'የአባል መለያ ኮድ', 'ሙሉ ስም', 'ዝምድና', 'ጾታ', 'ዕድሜ', 'ቻፕል', 'ስልክ', 'ጥምቀት', 'የጌታ እራት', 'አስራት'],
      ...filteredFamilies.flatMap((f) =>
        f.members.map((m) => [
          f.familyCode,
          f.headName,
          m.memberCode || '-',
          m.name,
          m.relationToHead || (m.id === f.headOfHousehold.id ? 'አባወራ' : '-'),
          m.gender || '-',
          m.age ?? '-',
          f.chapel,
          m.phone || f.phone || '-',
          m.isBaptized === true ? 'አዎ' : m.isBaptized === false ? 'አይ' : '-',
          m.takesLordsSupper === true ? 'አዎ' : m.takesLordsSupper === false ? 'አይ' : '-',
          m.paysTithe === true ? 'አዎ' : m.paysTithe === false ? 'አይ' : '-'
        ])
      )
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(memberRows), 'የቤተሰብ_አባላት');

    XLSX.writeFile(wb, `የቤተሰቦች_መለያ_ኮድ_እና_አባወራ_${currentYear}.xlsx`);
  };

  if (!canManageFamilies) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
        <h3 className="text-base font-extrabold text-rose-950">
          {t('ፈቃድ የለም — የቤተሰብ መረጃ አስተዳደር', 'Access Denied — Family Records Management')}
        </h3>
        <p className="text-xs text-rose-800 max-w-xl mx-auto">
          {t(
            'በመለያ ኮድ ወደ እያንዳንዱ ቤተሰብ እየገቡ የማየት፣ የማስተካከል፣ የማረም እና የማጥፋት ስልጣን ለዋና አዲሚን እና ለመንፈሳዊ ዘርፍ ብቻ የተሰጠ ነው።',
            'Entering into families by ID to view, edit, correct, and delete records is authorized exclusively for Super Admin and Spiritual Sector.'
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Authority Header + Enter Family by Code Bar */}
      <section className="bg-gradient-to-br from-blue-950 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-sm border border-indigo-800/70">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {authorizedActorLabel ||
                  t(
                    'የተፈቀደ ስልጣን — ዋና አዲሚን እና መንፈሳዊ ዘርፍ',
                    'Authorized Control — Super Admin & Spiritual Sector'
                  )}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
              {t(
                'የሁሉም ቤተሰብ አባወራ፣ መለያ ኮድ እና በመለያ መግቢያ ማዕከል',
                'Family Head (አባወራ), Family ID Directory & Record Portal'
              )}
            </h2>
            <p className="text-xs text-slate-200 max-w-3xl leading-relaxed">
              {t(
                'የእያንዳንዱን ቤተሰብ መለያ ኮድ በማስገባት ወይም ከታች ካለው የሁሉም ቤተሰቦች ዝርዝር "በመለያ ግባ" በመጫን የቤተሰቡን ሙሉ መረጃ ማየት፣ ማስተካከል፣ ማረም (Edit)፣ አዲስ አባል መጨመር እና ማጥፋት ይችላሉ።',
                'Enter any Family ID code or select "Enter Family" from the full directory below to view, edit, correct, add members, or delete family records.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => setIsHeadConflictsModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition whitespace-nowrap shadow-xs border ${
                headConflictReport.totalCount > 0
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
              }`}
              title={t(
                'በራሱ አባወራ ሆኖ በሌላ አባወራ ቤት ውስጥ የተመዘገበ ሰው ካለ ለይቶ ያስተካክላል',
                'Scan & fix Heads of Household recorded inside another Head’s household'
              )}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">
                {t(
                  `በሌላ ቤት የተመዘገቡ አባወራዎች (${headConflictReport.totalCount})`,
                  `Head-in-Other-House Audit (${headConflictReport.totalCount})`
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={openCreateNewFamilyModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer transition whitespace-nowrap shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('+ አዲስ ቤተሰብ መዝግብ', '+ Register New Family')}</span>
            </button>
            {onBackToOverview && (
              <button
                type="button"
                onClick={onBackToOverview}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer transition whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('ወደ ዋና ገጽ ተመለስ', 'Back')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Enter-by-Family-Code Form */}
        <form
          onSubmit={handleEnterByCode}
          className="mt-4 bg-white/10 border border-white/15 rounded-2xl p-3 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center print:hidden"
        >
          <div className="md:col-span-3">
            <select
              value={entryChapelHint}
              onChange={(e) => setEntryChapelHint(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-900/90 border border-white/20 text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <option value="all">{t('ሁሉም 10 ቻፕሎች', 'All 10 Chapels')}</option>
              {chapelList.map((ch) => (
                <option key={ch} value={ch}>
                  {chapelLabel(ch)}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-6 relative">
            <KeyRound className="w-4 h-4 text-amber-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={entryCodeInput}
              onChange={(e) => setEntryCodeInput(e.target.value)}
              placeholder={t(
                'የቤተሰብ መለያ ኮድ ወይም አባወራ ስም ያስገቡ (ምሳሌ፦ 0513 ወይም ብከቃሕቤክኤልሻዳይ 0513)...',
                'Enter Family ID or Head Name (e.g. 0513 or full chapel code)...'
              )}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-bold placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer transition whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>{t('በመለያ ወደ ቤተሰብ ግባ', 'Enter Family by ID')}</span>
            </button>
          </div>
        </form>

        {entryStatusMsg && (
          <div
            className={`mt-3 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 ${
              entryStatusMsg.type === 'success'
                ? 'bg-emerald-500/20 border border-emerald-300/40 text-emerald-100'
                : entryStatusMsg.type === 'info'
                ? 'bg-amber-500/20 border border-amber-300/40 text-amber-100'
                : 'bg-rose-500/20 border border-rose-300/40 text-rose-100'
            }`}
          >
            <span>{entryStatusMsg.text}</span>
            <button
              type="button"
              onClick={() => {
                setEntryStatusMsg(null);
                setEntryAmbiguousMatches([]);
              }}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {entryAmbiguousMatches.length > 0 && (
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {entryAmbiguousMatches.map((fam) => (
              <button
                key={fam.familyKey}
                type="button"
                onClick={() => {
                  setSelectedFamilyKey(fam.familyKey);
                  setEntryAmbiguousMatches([]);
                  setEntryStatusMsg(null);
                }}
                className="text-left p-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 transition cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-amber-300 font-mono truncate">
                    {fam.familyCode}
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {t('አባወራ፦', 'Head:')} {fam.headName}
                  </div>
                  <div className="text-[11px] text-slate-200 truncate">
                    {chapelLabel(fam.chapel)} · {fam.members.length} {t('አባላት', 'members')}
                  </div>
                </div>
                <LogIn className="w-4 h-4 text-emerald-300 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </section>

      {headConflictReport.totalCount > 0 && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
          <div className="flex items-start gap-2.5 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-extrabold">
                {t(
                  `ማስጠንቀቂያ፦ ${headConflictReport.totalCount} በራሳቸው አባወራ ሆነው በሌላ አባወራ ቤት ውስጥ የተመዘገቡ ሁኔታዎች ተገኝተዋል።`,
                  `Notice: ${headConflictReport.totalCount} Head-of-Household conflicts inside other houses detected.`
                )}
              </strong>{' '}
              <span className="text-amber-900">
                {t(
                  `(በድጋሚ የተመዘገቡ፦ ${headConflictReport.duplicateHeadConflicts.length} · በሌላ ቤት «አባወራ» የተባሉ፦ ${headConflictReport.taggedInsideOtherHouseConflicts.length})`,
                  `(Duplicated in other house: ${headConflictReport.duplicateHeadConflicts.length} · Tagged Head inside house: ${headConflictReport.taggedInsideOtherHouseConflicts.length})`
                )}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowConflictedFamiliesOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                showConflictedFamiliesOnly
                  ? 'bg-amber-700 text-white border-amber-700'
                  : 'bg-white text-amber-950 border-amber-300 hover:bg-amber-100'
              }`}
            >
              {showConflictedFamiliesOnly
                ? t('✓ ግጭት ያለባቸው ብቻ እየታዩ ነው', 'Showing Conflicted Only')
                : t(`በዝርዝሩ ለይ (${headConflictReport.conflictedFamilyKeys.size})`, `Filter Houses (${headConflictReport.conflictedFamilyKeys.size})`)}
            </button>
            <button
              type="button"
              onClick={() => setIsHeadConflictsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Split className="w-3.5 h-3.5" />
              <span>{t('ለይተህ አስተካክል', 'Review & Fix Now')}</span>
            </button>
          </div>
        </div>
      )}

      {actionBanner && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-xl px-4 py-3 text-xs font-extrabold flex items-center justify-between gap-2">
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={() => setActionBanner('')}
            className="text-emerald-800 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== SELECTED / ENTERED FAMILY WORKSPACE ==================== */}
      {selectedFamily && (
        <div ref={enteredFamilyRef} className="space-y-4 bg-white border-2 border-blue-800/80 rounded-2xl p-4 sm:p-6 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-start gap-3">
              <PersonAvatarBadge
                name={selectedFamily.headName}
                photoDataUrl={selectedFamily.headOfHousehold.photoDataUrl}
                gender={selectedFamily.headOfHousehold.gender}
                size="lg"
              />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFamilyKey(null);
                      setShowConfirmDeleteFamily(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer print:hidden"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t('ወደ ቤተሰቦች ዝርዝር', 'All Families')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedFamily.familyCode)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-900 text-amber-300 text-xs font-mono font-extrabold cursor-pointer"
                    title={t('ኮዱን ቅዳ', 'Copy Family Code')}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{selectedFamily.familyCode}</span>
                    {copiedCode === selectedFamily.familyCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-80" />
                    )}
                  </button>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold">
                    {chapelLabel(selectedFamily.chapel)}
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-500 shrink-0" />
                  <span>
                    {t('የቤተሰብ አባወራ፦', 'Head of Household:')} {selectedFamily.headName}
                  </span>
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-blue-700" />
                    {selectedFamily.members.length} {t('የቤተሰብ አባላት', 'Members')} ({t('ወ', 'M')}: {selectedFamily.maleCount} · {t('ሴ', 'F')}: {selectedFamily.femaleCount})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Baby className="w-3.5 h-3.5 text-amber-600" />
                    {selectedFamily.linkedChildren.length} {t('ህፃናት (0–14)', 'Children (0–14)')}
                  </span>
                  {selectedFamily.phone && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3.5 h-3.5 text-emerald-700" />
                      {selectedFamily.phone}
                    </span>
                  )}
                  {selectedFamily.residence && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-rose-600" />
                      {selectedFamily.residence}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <ExportPhotoButton
                targetRef={enteredFamilyRef}
                fileName={`ቤተሰብ_${selectedFamily.shortCode || selectedFamily.headName}`}
                labelAm="በፎቶ (PNG)"
                labelEn="Photo"
                variant="secondary"
                compact
              />
              <button
                type="button"
                onClick={() => openFamilyRootModal(selectedFamily)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer transition"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>{t('የቤተሰብ መለያ / አባወራ አስተካክል', 'Edit Family ID / Head')}</span>
              </button>
              <button
                type="button"
                onClick={() => openAddMemberToCurrentFamily(selectedFamily)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t('+ የቤተሰብ አባል ጨምር', '+ Add Member')}</span>
              </button>
              {onAddChild && (
                <button
                  type="button"
                  onClick={() => openAddChildToFamily(selectedFamily)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer transition"
                >
                  <Baby className="w-3.5 h-3.5" />
                  <span>{t('+ ህፃን ልጅ ጨምር', '+ Add Child (0–14)')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Family Members Table */}
          <div className="space-y-2">
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-800" />
              <span>
                {t(
                  `የቤተሰቡ አባላት ሙሉ መረጃ (${selectedFamily.members.length})`,
                  `Household Members Details (${selectedFamily.members.length})`
                )}
              </span>
            </h4>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold">
                    <th className="py-2.5 px-3 text-left">#</th>
                    <th className="py-2.5 px-3 text-left">{t('የአባል መለያ ኮድ', 'Member Code')}</th>
                    <th className="py-2.5 px-3 text-left">{t('ሙሉ ስም', 'Full Name')}</th>
                    <th className="py-2.5 px-3 text-left">{t('ዝምድና / ድርሻ', 'Relation / Role')}</th>
                    <th className="py-2.5 px-3 text-center">{t('ጾታ / ዕድሜ', 'Sex / Age')}</th>
                    <th className="py-2.5 px-3 text-left">{t('መንፈሳዊ ሁኔታ', 'Spiritual Status')}</th>
                    <th className="py-2.5 px-3 text-left">{t('ስልክ / መኖሪያ', 'Phone / Residence')}</th>
                    <th className="py-2.5 px-3 text-right print:hidden">{t('ማስተካከል / ማጥፋት', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedFamily.members.map((m, idx) => {
                    const isHead = m.id === selectedFamily.headOfHousehold.id;
                    return (
                      <tr key={m.id} className={isHead ? 'bg-amber-50/50' : 'hover:bg-slate-50/80'}>
                        <td className="py-2.5 px-3 font-bold text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-950 whitespace-nowrap">
                          <div>{m.memberCode || '—'}</div>
                          {m.familyCode && (
                            <div className="text-[10px] text-slate-500">
                              {t('ቤተሰብ:', 'Fam:')} {m.familyCode}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <PersonAvatarBadge
                              name={m.name}
                              photoDataUrl={m.photoDataUrl}
                              gender={m.gender}
                              size="sm"
                            />
                            <div>
                              <div className="font-extrabold text-slate-900 flex flex-wrap items-center gap-1.5">
                                <span>{m.name}</span>
                                {isHead && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                                    {t('አባወራ', 'Head')}
                                  </span>
                                )}
                                {headConflictReport.conflictByMemberId.has(m.id) && (
                                  <button
                                    type="button"
                                    onClick={() => setIsHeadConflictsModalOpen(true)}
                                    className="px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300 text-[10px] font-extrabold cursor-pointer"
                                    title={headConflictReport.conflictByMemberId.get(m.id)?.messageAm}
                                  >
                                    {t('⚠️ የአባወራ መደራረብ — አስተካክል', '⚠️ Head Conflict — Fix')}
                                  </button>
                                )}
                              </div>
                              {headConflictReport.conflictByMemberId.has(m.id) && (
                                <div className="text-[10px] font-bold text-rose-700 mt-0.5">
                                  {headConflictReport.conflictByMemberId.get(m.id)?.messageAm}
                                </div>
                              )}
                              {(m.educationLevel || m.occupation) && (
                                <div className="text-[11px] text-slate-500">
                                  {[m.educationLevel, m.occupation].filter(Boolean).join(' · ')}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          <div>{m.relationToHead || (isHead ? t('አባወራ', 'Head') : '—')}</div>
                          {m.maritalStatus && (
                            <div className="text-[11px] text-slate-500">{m.maritalStatus}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                          <span>{m.gender || '—'}</span>
                          <span className="text-slate-300 mx-1">·</span>
                          <span>{m.age !== undefined && m.age !== '' ? m.age : '—'}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                m.isBaptized === true
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : m.isBaptized === false
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-slate-50 text-slate-400'
                              }`}
                            >
                              {t('ጥምቀት', 'Bapt')}: {m.isBaptized === true ? '✓' : m.isBaptized === false ? '✕' : '—'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                m.takesLordsSupper === true
                                  ? 'bg-sky-100 text-sky-900'
                                  : m.takesLordsSupper === false
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-slate-50 text-slate-400'
                              }`}
                            >
                              {t('እራት', 'Supper')}: {m.takesLordsSupper === true ? '✓' : m.takesLordsSupper === false ? '✕' : '—'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                m.paysTithe === true
                                  ? 'bg-amber-100 text-amber-900'
                                  : m.paysTithe === false
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-slate-50 text-slate-400'
                              }`}
                            >
                              {t('አስራት', 'Tithe')}: {m.paysTithe === true ? '✓' : m.paysTithe === false ? '✕' : '—'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          <div className="font-mono">{m.phone || '—'}</div>
                          {m.residence && <div className="text-[11px] text-slate-500">{m.residence}</div>}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap print:hidden">
                          {confirmDeleteMemberId === m.id ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                              <span className="text-[11px] font-bold text-rose-900">
                                {t('ይጥፋ?', 'Delete?')}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteSingleMember(m)}
                                className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
                              >
                                {t('አዎ አጥፋ', 'Yes')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 text-[11px] font-bold cursor-pointer"
                              >
                                {t('ተው', 'No')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {!isHead && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSplitMemberModal(m)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-bold cursor-pointer"
                                    title={t(
                                      'ይህን አባል ከዚህ አባወራ ቤት አውጥተህ በራሱ አዲስ ቤተሰብ አባወራ አድርግ',
                                      'Split this member out into their own independent household'
                                    )}
                                  >
                                    <Split className="w-3 h-3" />
                                    <span>{t('ወደ ራሱ ቤት አውጣ', 'Split House')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePromoteHeadQuick(selectedFamily, m)}
                                    className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-bold cursor-pointer"
                                    title={t('ይህን አባል የቤተሰቡ አባወራ አድርግ', 'Promote as Head of Household')}
                                  >
                                    {t('አባወራ አድርግ', 'Make Head')}
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditMemberModal(m)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-bold cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>{t('አስተካክል', 'Edit')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(m.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                                title={t('አጥፋ', 'Delete')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Linked Children (0–14) */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Baby className="w-4 h-4 text-amber-600" />
                <span>
                  {t(
                    `ከዚህ ቤተሰብ ጋር የተያያዙ ህፃናት (0–14 ዓመት · ${selectedFamily.linkedChildren.length})`,
                    `Linked Children (0–14 Years · ${selectedFamily.linkedChildren.length})`
                  )}
                </span>
              </h4>
              {onAddChild && (
                <button
                  type="button"
                  onClick={() => openAddChildToFamily(selectedFamily)}
                  className="text-xs font-extrabold text-emerald-800 hover:underline cursor-pointer print:hidden"
                >
                  {t('+ አዲስ ህፃን ጨምር', '+ Add Child')}
                </button>
              )}
            </div>

            {selectedFamily.linkedChildren.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                {t('ከዚህ ቤተሰብ ጋር የተያያዙ ህፃናት የሉም።', 'No linked children (0–14) in this household.')}
              </div>
            ) : (
              <div className="overflow-x-auto border border-amber-200 rounded-xl">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-amber-50 border-b border-amber-200 text-amber-950 font-extrabold">
                      <th className="py-2 px-3 text-left">#</th>
                      <th className="py-2 px-3 text-left">{t('መለያ ኮድ', 'Code')}</th>
                      <th className="py-2 px-3 text-left">{t('የልጁ ስም', 'Child Name')}</th>
                      <th className="py-2 px-3 text-center">{t('ጾታ / ዕድሜ', 'Sex / Age')}</th>
                      <th className="py-2 px-3 text-left">{t('ትምህርት', 'Education')}</th>
                      <th className="py-2 px-3 text-left">{t('ወላጅ / ስልክ', 'Parent / Phone')}</th>
                      <th className="py-2 px-3 text-right print:hidden">{t('ማስተካከል / ማጥፋት', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-100">
                    {selectedFamily.linkedChildren.map((child, idx) => (
                      <tr key={child.id} className="hover:bg-amber-50/40">
                        <td className="py-2 px-3 font-bold text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-800">
                          {child.memberCode || child.familyCode || '—'}
                        </td>
                        <td className="py-2 px-3 font-extrabold text-slate-900">{child.name}</td>
                        <td className="py-2 px-3 text-center font-bold tabular-nums">
                          {child.gender} · {child.age}
                        </td>
                        <td className="py-2 px-3 text-slate-700">{child.educationLevel || '—'}</td>
                        <td className="py-2 px-3 text-slate-700">
                          <div>{child.parentName || selectedFamily.headName}</div>
                          {child.phone && <div className="text-[11px] font-mono text-slate-500">{child.phone}</div>}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap print:hidden">
                          {confirmDeleteChildId === child.id ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                              <span className="text-[11px] font-bold text-rose-900">
                                {t('ይጥፋ?', 'Delete?')}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteSingleChild(child)}
                                className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-extrabold cursor-pointer"
                              >
                                {t('አዎ', 'Yes')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteChildId(null)}
                                className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer"
                              >
                                {t('ተው', 'No')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {onUpdateChild && (
                                <button
                                  type="button"
                                  onClick={() => openEditChildModal(child, selectedFamily)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-bold cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>{t('አስተካክል', 'Edit')}</span>
                                </button>
                              )}
                              {onDeleteChild && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteChildId(child.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Delete Entire Family Danger Zone */}
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
            {!showConfirmDeleteFamily ? (
              <button
                type="button"
                onClick={() => setShowConfirmDeleteFamily(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-extrabold cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('ሙሉ ቤተሰቡን ከነአባላቱ አጥፋ', 'Delete Entire Family Group')}</span>
              </button>
            ) : (
              <div className="w-full bg-rose-50 border border-rose-300 rounded-xl p-4 space-y-2.5">
                <div className="flex items-start gap-2 text-xs font-extrabold text-rose-950">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    {t(
                      `እርግጠኛ ነዎት? "${selectedFamily.headName}" (${selectedFamily.familyCode}) ቤተሰብ ውስጥ ያሉ ${selectedFamily.members.length} አባላት በሙሉ ይሰረዛሉ።`,
                      `Confirm deletion? All ${selectedFamily.members.length} members in "${selectedFamily.headName}" (${selectedFamily.familyCode}) will be permanently removed.`
                    )}
                  </span>
                </div>
                {selectedFamily.linkedChildren.length > 0 && onDeleteChild && (
                  <label className="flex items-center gap-2 text-xs font-bold text-rose-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deleteFamilyChildrenToo}
                      onChange={(e) => setDeleteFamilyChildrenToo(e.target.checked)}
                    />
                    <span>
                      {t(
                        `ከቤተሰቡ ጋር የተያያዙ ${selectedFamily.linkedChildren.length} ህፃናት (0–14) አብረው ይጥፉ`,
                        `Also delete ${selectedFamily.linkedChildren.length} linked children (0–14)`
                      )}
                    </span>
                  </label>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmDeleteEntireFamily}
                    className="px-4 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {t('አዎ፣ ሙሉ ቤተሰቡን አጥፋ', 'Yes, Delete Entire Family')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirmDeleteFamily(false)}
                    className="px-4 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    {t('ተው (ሰርዝ)', 'Cancel')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ALL FAMILIES DIRECTORY TABLE ==================== */}
      <section ref={directoryCardRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-gradient-to-r from-slate-50 via-blue-50/40 to-amber-50/40 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                {t(
                  `የሁሉም ቤተሰቦች የአባወራ እና የመለያ ኮድ ሙሉ ዝርዝር (${filteredFamilies.length} ቤተሰቦች)`,
                  `Complete Families Directory — Heads & Family IDs (${filteredFamilies.length})`
                )}
              </h3>
              <p className="text-xs text-slate-600">
                {t(
                  'እያንዳንዱን ቤተሰብ በመለያ ኮዱ በመምረጥ ወይም "በመለያ ግባ" በመጫን የቤተሰቡን መረጃ ማየት፣ ማስተካከል፣ ማረም እና ማጥፋት ይችላሉ።',
                  'Select any family below or click "Enter Family" to view, edit, correct, or delete household records.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={handleExportFamiliesExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Excel አውርድ', 'Excel')}</span>
              </button>
              <ExportPhotoButton
                targetRef={directoryCardRef}
                fileName={`የቤተሰቦች_አባወራ_እና_መለያ_ኮድ_${currentYear}`}
                labelAm="በፎቶ (PNG)"
                labelEn="Photo"
                variant="secondary"
                compact
              />
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('አትም', 'Print')}</span>
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-blue-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] font-bold text-slate-500">{t('ጠቅላላ ቤተሰቦች', 'Total Families')}</div>
              <div className="text-xl font-extrabold text-blue-950 tabular-nums">
                {summaryStats.familyCount.toLocaleString()}
              </div>
            </div>
            <div className="bg-white border border-indigo-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] font-bold text-slate-500">{t('ጠቅላላ አባላት', 'Total Members')}</div>
              <div className="text-xl font-extrabold text-indigo-950 tabular-nums">
                {summaryStats.memberCount.toLocaleString()}
              </div>
            </div>
            <div className="bg-white border border-amber-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] font-bold text-slate-500">{t('የተያያዙ ህፃናት (0–14)', 'Linked Children')}</div>
              <div className="text-xl font-extrabold text-amber-900 tabular-nums">
                {summaryStats.linkedChildrenCount.toLocaleString()}
              </div>
            </div>
            <div className="bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[11px] font-bold text-slate-500">{t('ቻፕሎች', 'Active Chapels')}</div>
              <div className="text-xl font-extrabold text-emerald-900 tabular-nums">
                {summaryStats.activeChapels}
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-2.5 print:hidden">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  'በመለያ ኮድ (0513)፣ በአባወራ ስም፣ በቤተሰብ አባል ስም ወይም በስልክ ፈልግ...',
                  'Search by Family ID (0513), Head of Household, Member, or Phone...'
                )}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <select
              value={chapelFilter}
              onChange={(e) => setChapelFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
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

        <div className="overflow-x-auto max-h-[650px] overflow-y-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-extrabold">
              <tr>
                <th className="py-3 px-3 text-left">#</th>
                <th className="py-3 px-3 text-left">{t('የቤተሰብ መለያ ኮድ', 'Family ID Code')}</th>
                <th className="py-3 px-3 text-left">{t('የቤተሰብ አባወራ (Head)', 'Head of Household (አባወራ)')}</th>
                <th className="py-3 px-3 text-left">{t('ቻፕል', 'Chapel')}</th>
                <th className="py-3 px-3 text-center">{t('አባላት (ወ/ሴ)', 'Members (M/F)')}</th>
                <th className="py-3 px-3 text-center">{t('ልጆች (0–14)', 'Children')}</th>
                <th className="py-3 px-3 text-left">{t('ስልክ / መኖሪያ', 'Phone / Residence')}</th>
                <th className="py-3 px-4 text-right print:hidden">{t('በመለያ ግባ', 'Enter')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredFamilies.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 font-semibold">
                    {t('በዚህ ፍለጋ የተገኘ ቤተሰብ የለም።', 'No families found matching your filter.')}
                  </td>
                </tr>
              ) : (
                filteredFamilies.map((fam, idx) => {
                  const isActive = fam.familyKey === selectedFamilyKey;
                  return (
                    <tr
                      key={fam.familyKey}
                      className={`transition-colors ${
                        isActive ? 'bg-blue-50/90' : 'hover:bg-sky-50/60'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-bold text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono font-extrabold text-blue-950 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                            {fam.familyCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(fam.familyCode)}
                            className="p-1 text-slate-400 hover:text-blue-700 cursor-pointer print:hidden"
                            title={t('ኮዱን ቅዳ', 'Copy')}
                          >
                            {copiedCode === fam.familyCode ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <PersonAvatarBadge
                            name={fam.headName}
                            photoDataUrl={fam.headOfHousehold.photoDataUrl}
                            gender={fam.headOfHousehold.gender}
                            size="sm"
                          />
                          <div>
                            <div className="font-extrabold text-slate-900 flex flex-wrap items-center gap-1.5">
                              <span>{fam.headName}</span>
                              {headConflictReport.conflictedFamilyKeys.has(fam.familyKey) && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-extrabold">
                                  {t('⚠️ የአባወራ ግጭት', '⚠️ Conflict')}
                                </span>
                              )}
                            </div>
                            {fam.members.length > 1 && (
                              <div className="text-[11px] text-slate-500 truncate max-w-[260px]">
                                {fam.members
                                  .filter((m) => m.id !== fam.headOfHousehold.id)
                                  .map((m) => m.name)
                                  .join('፣ ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{chapelLabel(fam.chapel)}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                        <span className="text-slate-900">{fam.members.length}</span>{' '}
                        <span className="text-[11px] text-slate-500">
                          ({fam.maleCount}/{fam.femaleCount})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-amber-800 tabular-nums">
                        {fam.linkedChildren.length}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        <div className="font-mono">{fam.phone || '—'}</div>
                        {fam.residence && (
                          <div className="text-[11px] text-slate-500">{fam.residence}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap print:hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFamilyKey(fam.familyKey);
                            setShowConfirmDeleteFamily(false);
                            setConfirmDeleteMemberId(null);
                            setConfirmDeleteChildId(null);
                            setTimeout(() => {
                              enteredFamilyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }, 50);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                            isActive
                              ? 'bg-emerald-700 text-white'
                              : 'bg-blue-900 hover:bg-blue-800 text-white'
                          }`}
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>{isActive ? t('ተከፍቷል', 'Opened') : t('በመለያ ግባ', 'Enter Family')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================== MODAL: Add / Edit Member ==================== */}
      {memberModalMode && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 border border-slate-200 max-h-[92dvh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                {memberModalMode === 'edit_member'
                  ? t(`የ"${editingMember?.name}" መረጃ ማስተካከያ / ማረሚያ`, `Edit Member "${editingMember?.name}"`)
                  : memberModalMode === 'add_to_family'
                  ? t(`ወደ "${selectedFamily?.headName}" ቤተሰብ አዲስ አባል ጨምር`, `Add Member to "${selectedFamily?.headName}" Family`)
                  : t('አዲስ ቤተሰብ መዝግብ (አባወራ እና መለያ ኮድ)', 'Register New Family (Head & ID)')}
              </h3>
              <button
                type="button"
                onClick={() => setMemberModalMode(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMemberForm} className="mt-4 space-y-3 text-xs">
              {mFormError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-3 py-2 font-bold">
                  {mFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ሙሉ ስም *', 'Full Name *')}</label>
                  <input
                    type="text"
                    required
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ጾታ *', 'Gender *')}</label>
                    <select
                      value={mGender}
                      onChange={(e) => setMGender(e.target.value === 'ሴ' ? 'ሴ' : 'ወ')}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                    >
                      <option value="ወ">{t('ወንድ (ወ)', 'Male (ወ)')}</option>
                      <option value="ሴ">{t('ሴት (ሴ)', 'Female (ሴ)')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ዕድሜ', 'Age')}</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={mAge}
                      onChange={(e) => setMAge(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ቻፕል', 'Chapel')}</label>
                  <select
                    value={mChapel}
                    onChange={(e) => setMChapel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    {chapelList.map((ch) => (
                      <option key={ch} value={ch}>
                        {chapelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የአባል መለያ ኮድ', 'Member Code')}</label>
                  <input
                    type="text"
                    value={mMemberCode}
                    onChange={(e) => setMMemberCode(e.target.value)}
                    placeholder={t('በራሱ ይሰጣል ወይም ያስገቡ', 'Auto or enter code')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የቤተሰብ መለያ ኮድ', 'Family Code')}</label>
                  <input
                    type="text"
                    value={mFamilyCode}
                    onChange={(e) => setMFamilyCode(e.target.value)}
                    placeholder={t('ባዶ ከሆነ ራሱ ቤተሰብ', 'Empty = standalone head')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              {memberModalMode === 'edit_member' && editingMember && (
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-indigo-950">
                      {t(
                        'ይህ አባል በስህተት በሌላ አባወራ ቤት ውስጥ ተመዝግቦ ከሆነ፦',
                        'Move to another family or split into own independent household:'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const officialCh = mapToOfficialChapel(mChapel);
                        const standaloneCode = getNextMemberCodeForChapel(churchMembers, officialCh);
                        setMFamilyCode(standaloneCode);
                        setMMemberCode(standaloneCode);
                        setMRelation(mGender === 'ሴ' ? 'ራሷ የቤቱ አባወራ' : 'አባወራ');
                        setMParentName(mName.trim() || editingMember.name);
                        if (mGender === 'ሴ') setMWomenCat('female_head');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <Split className="w-3 h-3" />
                      <span>{t('ወደ ራሱ አዲስ ቤተሰብ (አባወራ) ለይ', 'Assign Own New Family Code')}</span>
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600 shrink-0">
                      {t('ወይም ወደ ሌላ ቤተሰብ አዛውር፦', 'Or move into existing family:')}
                    </span>
                    <select
                      value=""
                      onChange={(e) => {
                        const targetFam = allFamilies.find((f) => f.familyKey === e.target.value);
                        if (!targetFam) return;
                        setMChapel(targetFam.chapel);
                        setMFamilyCode(targetFam.familyCode);
                        setMMemberCode(
                          getNextFamilySubCode(churchMembers, targetFam.familyCode, targetFam.chapel)
                        );
                        setMParentName(targetFam.headName);
                        if (mRelation === 'አባወራ' || mRelation === 'ራሷ የቤቱ አባወራ') {
                          setMRelation('የቤተሰብ አባል');
                        }
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white text-[11px] font-bold text-slate-800"
                    >
                      <option value="">
                        {t('— ወደሚዘዋወርበት ቤተሰብ (አባወራ) ይምረጡ —', '— Pick target Head of Household —')}
                      </option>
                      {allFamilies
                        .filter((f) => f.chapel === mapToOfficialChapel(mChapel))
                        .slice(0, 400)
                        .map((f) => (
                          <option key={`move_${f.familyKey}`} value={f.familyKey}>
                            {f.headName} ({f.familyCode})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('በቤተሰቡ ውስጥ ዝምድና', 'Relation to Head')}</label>
                  <input
                    type="text"
                    list="familyRelationOptions"
                    value={mRelation}
                    onChange={(e) => setMRelation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                  <datalist id="familyRelationOptions">
                    {RELATION_OPTIONS.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የአባወራ / ወላጅ ስም', 'Parent / Head Name')}</label>
                  <input
                    type="text"
                    value={mParentName}
                    onChange={(e) => setMParentName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የጋብቻ ሁኔታ', 'Marital Status')}</label>
                  <input
                    type="text"
                    value={mMaritalStatus}
                    onChange={(e) => setMMaritalStatus(e.target.value)}
                    placeholder={t('ባለትዳር / ያላገባ...', 'Married / Single...')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {mGender === 'ሴ' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የሴቶች ምድብ', 'Women Household Category')}</label>
                  <select
                    value={mWomenCat}
                    onChange={(e) => setMWomenCat(e.target.value as 'auto' | WomenHouseholdCategory)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="auto">{t('በራሱ ይለይ (Auto)', 'Auto detect')}</option>
                    <option value="married">{t('የባል ሚስት (ባለትዳር)', 'Married Wife')}</option>
                    <option value="female_head">{t('ራሷ የቤቱ አባወራ', 'Female Head of Household')}</option>
                    <option value="other">{t('ሌላ (ያላገባች/ልጅ)', 'Other (Unmarried/Daughter)')}</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ስልክ ቁጥር', 'Phone')}</label>
                  <input
                    type="text"
                    value={mPhone}
                    onChange={(e) => setMPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('መኖሪያ ቀበሌ / ሰፈር', 'Residence')}</label>
                  <input
                    type="text"
                    value={mResidence}
                    onChange={(e) => setMResidence(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የትምህርት ደረጃ', 'Education Level')}</label>
                  <input
                    type="text"
                    list="familyEducationOptions"
                    value={mEducation}
                    onChange={(e) => setMEducation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                  <datalist id="familyEducationOptions">
                    {EDUCATION_OPTIONS.map((ed) => (
                      <option key={ed} value={ed} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የስራ ዓይነት', 'Occupation')}</label>
                  <input
                    type="text"
                    list="familyOccupationOptions"
                    value={mOccupation}
                    onChange={(e) => setMOccupation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                  <datalist id="familyOccupationOptions">
                    {OCCUPATION_OPTIONS.map((oc) => (
                      <option key={oc} value={oc} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ጥምቀት', 'Baptized')}</label>
                  <select
                    value={mIsBaptized}
                    onChange={(e) => setMIsBaptized(e.target.value as 'yes' | 'no' | 'unknown')}
                    className="w-full px-2 py-1.5 border border-slate-200 bg-white rounded-lg font-bold"
                  >
                    <option value="unknown">—</option>
                    <option value="yes">{t('አዎ', 'Yes')}</option>
                    <option value="no">{t('አይ', 'No')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የጌታ እራት', 'Lord’s Supper')}</label>
                  <select
                    value={mTakesSupper}
                    onChange={(e) => setMTakesSupper(e.target.value as 'yes' | 'no' | 'unknown')}
                    className="w-full px-2 py-1.5 border border-slate-200 bg-white rounded-lg font-bold"
                  >
                    <option value="unknown">—</option>
                    <option value="yes">{t('አዎ', 'Yes')}</option>
                    <option value="no">{t('አይ', 'No')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('አስራት', 'Tithe')}</label>
                  <select
                    value={mPaysTithe}
                    onChange={(e) => setMPaysTithe(e.target.value as 'yes' | 'no' | 'unknown')}
                    className="w-full px-2 py-1.5 border border-slate-200 bg-white rounded-lg font-bold"
                  >
                    <option value="unknown">—</option>
                    <option value="yes">{t('አዎ', 'Yes')}</option>
                    <option value="no">{t('አይ', 'No')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የወንጌል አባልነት', 'Evangelism')}</label>
                  <select
                    value={mEvangelism}
                    onChange={(e) => setMEvangelism(e.target.value as EvangelismMemberStatus)}
                    className="w-full px-2 py-1.5 border border-slate-200 bg-white rounded-lg font-bold"
                  >
                    <option value="not_member">{t('ያልተመዘገበ', 'None')}</option>
                    <option value="paying">{t('የሚከፍል', 'Paying')}</option>
                    <option value="unpaid">{t('ያልከፈለ', 'Unpaid')}</option>
                    <option value="discontinued">{t('ያቋረጠ', 'Stopped')}</option>
                  </select>
                </div>
              </div>

              <PersonPhotoField
                storagePrefix="church_member"
                personId={editingMember?.id}
                name={mName}
                value={mPhoto}
                onChange={setMPhoto}
                labelAm="የአባል ፎቶ (አማራጭ)"
                labelEn="Member Photo (Optional)"
              />

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setMemberModalMode(null)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold text-white bg-blue-900 hover:bg-blue-800 cursor-pointer"
                >
                  {t('አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: Add / Edit Linked Child ==================== */}
      {isChildModalOpen && selectedFamily && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 border border-slate-200 max-h-[90dvh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingChild
                  ? t(`የልጅ መረጃ አስተካክል — ${editingChild.name}`, `Edit Child — ${editingChild.name}`)
                  : t(`ለ"${selectedFamily.headName}" ቤተሰብ ህፃን ጨምር`, `Add Child to "${selectedFamily.headName}" Family`)}
              </h3>
              <button
                type="button"
                onClick={() => setIsChildModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveChildForm} className="mt-4 space-y-3 text-xs">
              {cFormError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-3 py-2 font-bold">
                  {cFormError}
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የልጁ ሙሉ ስም *', 'Child Full Name *')}</label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ጾታ', 'Gender')}</label>
                  <select
                    value={cGender}
                    onChange={(e) => setCGender(e.target.value === 'ሴ' ? 'ሴ' : 'ወ')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="ወ">{t('ወንድ (ወ)', 'Boy (ወ)')}</option>
                    <option value="ሴ">{t('ሴት (ሴ)', 'Girl (ሴ)')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ዕድሜ', 'Age')}</label>
                  <input
                    type="number"
                    min={0}
                    max={18}
                    value={cAge}
                    onChange={(e) => setCAge(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የትምህርት ደረጃ', 'Education')}</label>
                  <input
                    type="text"
                    value={cEducation}
                    onChange={(e) => setCEducation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የወላጅ/አባወራ ስም', 'Parent Name')}</label>
                  <input
                    type="text"
                    value={cParentName}
                    onChange={(e) => setCParentName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የቤተሰብ መለያ ኮድ', 'Family Code')}</label>
                  <input
                    type="text"
                    value={cFamilyCode}
                    onChange={(e) => setCFamilyCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የልጁ መለያ ኮድ', 'Child Code')}</label>
                  <input
                    type="text"
                    value={cMemberCode}
                    onChange={(e) => setCMemberCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ስልክ', 'Phone')}</label>
                  <input
                    type="text"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('መኖሪያ', 'Residence')}</label>
                  <input
                    type="text"
                    value={cResidence}
                    onChange={(e) => setCResidence(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cIsBaptized}
                  onChange={(e) => setCIsBaptized(e.target.checked)}
                />
                <span>{t('የተጠመቀ/ች', 'Baptized')}</span>
              </label>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ማስታወሻ', 'Notes')}</label>
                <input
                  type="text"
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsChildModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold text-white bg-emerald-700 hover:bg-emerald-600 cursor-pointer"
                >
                  {t('አስቀምጥ', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: Family Root ID, Chapel & Head Editor ==================== */}
      {isFamilyRootModalOpen && selectedFamily && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 border border-slate-200 max-h-[90dvh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">
                {t('የቤተሰቡን መለያ ኮድ፣ ቻፕል እና አባወራ አስተካክል', 'Edit Family Base Code, Chapel & Head')}
              </h3>
              <button
                type="button"
                onClick={() => setIsFamilyRootModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveFamilyRootModal} className="mt-4 space-y-3 text-xs">
              {fRootError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-3 py-2 font-bold">
                  {fRootError}
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የቤተሰቡ ዋና አባወራ (Head) *', 'Head of Household *')}</label>
                <select
                  value={fRootHeadMemberId}
                  onChange={(e) => setFRootHeadMemberId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                >
                  {selectedFamily.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.memberCode || '—'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ቻፕል', 'Chapel')}</label>
                  <select
                    value={fRootChapel}
                    onChange={(e) => setFRootChapel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    {chapelList.map((ch) => (
                      <option key={ch} value={ch}>
                        {chapelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የቤተሰብ መለያ ኮድ *', 'Family Base Code *')}</label>
                  <input
                    type="text"
                    required
                    value={fRootBaseInput}
                    onChange={(e) => setFRootBaseInput(e.target.value)}
                    placeholder={t('ምሳሌ፦ 0513 ወይም ብከቃሕቤክኤልሻዳይ 0513', 'e.g. 0513 or full chapel code')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የቤተሰቡ ስልክ', 'Household Phone')}</label>
                  <input
                    type="text"
                    value={fRootPhone}
                    onChange={(e) => setFRootPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('መኖሪያ ቀበሌ / ሰፈር', 'Residence')}</label>
                  <input
                    type="text"
                    value={fRootResidence}
                    onChange={(e) => setFRootResidence(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-[11px] font-semibold text-amber-950">
                {t(
                  'ማሳሰቢያ፦ መለያ ኮዱ ሲስተካከል የቤተሰቡ ሁሉም አባላትና የተያያዙ ህፃናት በአዲሱ መለያ ኮድ (/1፣ /2...) እና በአዲሱ አባወራ ስም በራሱ ይታደሳሉ።',
                  'Updating the Family Base Code or Head automatically re-syncs sub-codes (/1, /2...) and parent/family links for every household member and child.'
                )}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsFamilyRootModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {t('ተው', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 cursor-pointer"
                >
                  {t('ሁሉንም አስተካክል', 'Apply to Family')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: Split Member Out to Own Household ==================== */}
      {splitMemberTarget && selectedFamily && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 border border-slate-200 max-h-[90dvh] overflow-y-auto shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Split className="w-5 h-5 text-indigo-700 shrink-0" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {t(
                    `"${splitMemberTarget.name}" ወደ ራሱ ቤተሰብ (አባወራ) ማውጫ`,
                    `Split "${splitMemberTarget.name}" to Own Household`
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSplitMemberTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-xs space-y-1.5">
              <div className="font-extrabold text-blue-950">
                {t(
                  `ከ"${selectedFamily.headName}" (${selectedFamily.familyCode}) ቤት ወጥቶ አዲስ የቤተሰብ መለያ ይሰጠዋል፦`,
                  `Leaving "${selectedFamily.headName}" (${selectedFamily.familyCode}) with new standalone code:`
                )}
              </div>
              <div className="font-mono font-extrabold text-sm text-indigo-900">
                {getNextMemberCodeForChapel(
                  churchMembers,
                  mapToOfficialChapel(splitMemberTarget.chapel || selectedFamily.chapel)
                )}
              </div>
            </div>

            {(selectedFamily.members.filter(
              (m) => m.id !== splitMemberTarget.id && m.id !== selectedFamily.headOfHousehold.id
            ).length > 0 ||
              selectedFamily.linkedChildren.length > 0) && (
              <div className="space-y-2 text-xs">
                <div className="font-bold text-slate-700">
                  {t(
                    'ከእሱ/ከእሷ ጋር አብረው ወደ አዲሱ ቤተሰብ መውጣት ያለባቸው ቤተሰቦች/ልጆች ካሉ ይምረጡ (አማራጭ)፦',
                    'Optional: select dependents/children moving with them into the new household:'
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedFamily.members
                    .filter(
                      (m) =>
                        m.id !== splitMemberTarget.id && m.id !== selectedFamily.headOfHousehold.id
                    )
                    .map((dep) => {
                      const checked = splitDepMembers.includes(dep.id);
                      return (
                        <label
                          key={`m_dep_${dep.id}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                            checked
                              ? 'bg-blue-900 text-white border-blue-900'
                              : 'bg-slate-50 text-slate-800 border-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSplitDepMembers((prev) =>
                                e.target.checked
                                  ? [...prev, dep.id]
                                  : prev.filter((id) => id !== dep.id)
                              )
                            }
                            className="accent-amber-400"
                          />
                          <span>
                            {dep.name} ({dep.relationToHead || 'አባል'})
                          </span>
                        </label>
                      );
                    })}
                  {selectedFamily.linkedChildren.map((ch) => {
                    const checked = splitDepChildren.includes(ch.id);
                    return (
                      <label
                        key={`c_dep_${ch.id}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          checked
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-amber-50 text-slate-800 border-amber-200'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSplitDepChildren((prev) =>
                              e.target.checked
                                ? [...prev, ch.id]
                                : prev.filter((id) => id !== ch.id)
                            )
                          }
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

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setSplitMemberTarget(null)}
                className="px-4 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {t('ተው', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmSplitMemberToOwnFamily}
                className="px-5 py-2 rounded-xl font-extrabold text-white bg-indigo-700 hover:bg-indigo-800 cursor-pointer"
              >
                {t('አረጋግጥና ወደ ራሱ ቤተሰብ አውጣ', 'Confirm & Split Household')}
              </button>
            </div>
          </div>
        </div>
      )}

      <HeadHouseholdConflictsModal
        isOpen={isHeadConflictsModalOpen}
        onClose={() => setIsHeadConflictsModalOpen(false)}
        churchMembers={churchMembers}
        churchChildren={churchChildren}
        currentYearNum={currentYearNum}
        dismissedSignatures={dismissedHeadConflictSigs}
        onDismissConflict={(sig) => {
          setDismissedHeadConflictSigs((prev) => {
            const next = new Set(prev);
            next.add(sig);
            saveDismissedHeadConflictSignatures(next);
            return next;
          });
        }}
        onRestoreDismissed={() => {
          const empty = new Set<string>();
          saveDismissedHeadConflictSignatures(empty);
          setDismissedHeadConflictSigs(empty);
        }}
        onResolveDuplicates={onResolveDuplicateMembers}
        onBatchUpdateFamilyMembers={onBatchUpdateFamilyMembers}
        onUpdateMember={onUpdateMember}
        onDeleteSingleMember={onDeleteMember}
        onOpenFamilyByKey={(fk) => {
          setSelectedFamilyKey(fk);
          setShowConfirmDeleteFamily(false);
          setConfirmDeleteMemberId(null);
          setConfirmDeleteChildId(null);
        }}
      />
    </div>
  );
};
