import React, { useState, useMemo, useRef } from 'react';
import {
  Database,
  Upload,
  Download,
  Search,
  Users,
  Church,
  UserPlus,
  Trash2,
  Edit2,
  CheckCircle2,
  Sparkles,
  PhoneCall,
  Calendar,
  X,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  Check,
  GraduationCap,
  AlertCircle,
  KeyRound,
  Copy,
  Hash,
  Languages,
  BookOpen,
  Award,
  Plus,
  FolderOpen,
  GitMerge,
  RefreshCw,
  FileSpreadsheet,
  AlertTriangle
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  ChoirMember,
  ChurchMember,
  ChurchChild,
  DepartmentWorkspaceData,
  EvangelismMemberStatus,
  Role,
  SpiritualMember,
  Student,
  Teacher
} from '../types';
import {
  parseChildAge,
  mapToOfficialChapel,
  buildSundaySchoolIndex,
  matchChildNameToSundaySchool,
  SundaySchoolIndexStructure
} from './ChurchChildrenTab';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { CHURCH_ORG_UNITS } from '../constants/churchStructure';
import { NameCrossReferenceModal } from './NameCrossReferenceModal';
import { AnnualAgeIncrementModal } from './AnnualAgeIncrementModal';
import { ActionMenuBar, ActionMenuItem } from './CompactMenuTabBar';
import { BulkAgeIncrementOptions, BulkAgeIncrementStats } from '../utils/ageUpdater';
import {
  matchesAmharicSearch,
  normalizeAmharicSearchText,
  parseChurchMembersJsonFile,
  parseChurchWorkbookAllSheets
} from '../utils/churchExcelParser';
import {
  findAllMatchingMembersByCode,
  findMemberByEnteredCode,
  getNextFamilySubCode,
  getNextMemberCodeForChapel,
  getRootFamilyBaseCode,
  normalizeCodeForLookup,
  parseChapelCodeParts
} from '../utils/memberCodeGenerator';
import {
  NameScriptMode,
  transliterateAmharicToEnglish
} from '../utils/amharicTransliterator';
import { copyTextSafely } from '../utils/clipboard';
import { DualDateBadge, DualDateInput } from './DualDate';
import {
  ChurchMemberBreakdownSection,
  SpiritualFilterValue
} from './ChurchMemberBreakdownSection';
import { ExportPhotoButton } from './ExportPhotoButton';
import {
  canonicalizeEducationLevel,
  canonicalizeOccupation,
  computeChurchMemberDetailedBreakdown,
  normalizeMemberCategoryValue,
  SUGGESTED_EDUCATION_LEVELS,
  SUGGESTED_OCCUPATIONS
} from '../utils/churchMemberBreakdownStats';
import {
  buildMemberMinistryProfileIndex,
  computeChapelEvangelismBreakdown,
  EVANGELISM_MASTER_STATUS_META,
  SUGGESTED_SERVICE_ROLES,
  SUGGESTED_SPIRITUAL_COURSES
} from '../utils/memberMinistryProfile';
import { PersonPhotoField, PersonPhotoValue } from './PersonPhotoField';
import { PersonAvatarBadge } from './PersonAvatarBadge';
import { MemberUnifiedProfileModal } from './MemberUnifiedProfileModal';
import { DuplicateChurchMembersModal } from './DuplicateChurchMembersModal';
import { HeadHouseholdConflictsModal } from './HeadHouseholdConflictsModal';
import {
  detectDuplicateChurchMembers,
  loadDismissedDuplicateSignatures,
  normalizeAmharicFuzzyDuplicateName,
  saveDismissedDuplicateSignatures
} from '../utils/churchMemberDeduplicator';
import {
  detectHeadInOtherHouseholdConflicts,
  loadDismissedHeadConflictSignatures,
  saveDismissedHeadConflictSignatures
} from '../utils/headHouseholdConflictResolver';

interface ChurchMasterTabProps {
  currentYear: string;
  ageReferenceYear?: number;
  churchMembers?: ChurchMember[];
  chapelList?: string[];
  churchChildren?: ChurchChild[];
  studentsByClass?: { [className: string]: Student[] };
  classList?: string[];
  departmentDataMap?: { [unitId: string]: DepartmentWorkspaceData };
  teachers?: Teacher[];
  choirMembers?: ChoirMember[];
  spiritualMembers?: SpiritualMember[];
  onBatchAddMembers: (
    members: ChurchMember[],
    mode?: 'append' | 'replace' | 'refresh_merge',
    baselineYear?: number
  ) => void;
  onAddMember: (member: Omit<ChurchMember, 'id'>) => ChurchMember | void;
  onUpdateMember: (member: ChurchMember) => void;
  onUpdateEvangelismMemberStatus?: (member: ChurchMember, nextStatus: EvangelismMemberStatus) => void;
  onDeleteMember: (id: number) => void;
  onResolveDuplicateMembers?: (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => void;
  onClearChurchMembers: () => void;
  onClearChurchChildren?: () => void;
  onExtractChildrenToChildrenTab: (children: Omit<ChurchChild, 'id'>[], mode?: 'append' | 'replace') => void;
  onBulkIncrementAges?: (options: Omit<BulkAgeIncrementOptions, 'targetAcademicYear'>) => BulkAgeIncrementStats | null;
  currentUserRole: Role | null;
  loggedInChapel?: string | null;
  nameScriptMode?: NameScriptMode;
  onChangeNameScriptMode?: (mode: NameScriptMode) => void;
  onOpenTransliterator?: () => void;
}

export const ChurchMasterTab: React.FC<ChurchMasterTabProps> = ({
  currentYear,
  ageReferenceYear = 2017,
  churchMembers = [],
  chapelList = DEFAULT_CHAPELS,
  churchChildren = [],
  studentsByClass = {},
  classList = [],
  departmentDataMap = {},
  teachers = [],
  choirMembers = [],
  spiritualMembers = [],
  onBatchAddMembers,
  onAddMember,
  onUpdateMember,
  onUpdateEvangelismMemberStatus,
  onDeleteMember,
  onResolveDuplicateMembers,
  onClearChurchMembers,
  onClearChurchChildren,
  onExtractChildrenToChildrenTab,
  onBulkIncrementAges,
  currentUserRole,
  loggedInChapel,
  nameScriptMode,
  onChangeNameScriptMode,
  onOpenTransliterator
}) => {
  const [localScriptMode, setLocalScriptMode] = useState<NameScriptMode>('am');
  const ageStatsCardRef = useRef<HTMLDivElement | null>(null);
  const chapelSummaryCardRef = useRef<HTMLDivElement | null>(null);
  const evangChapelCardRef = useRef<HTMLDivElement | null>(null);
  const membersTableRef = useRef<HTMLDivElement | null>(null);
  const activeNameMode: NameScriptMode = nameScriptMode ?? localScriptMode;
  const setActiveNameMode = (mode: NameScriptMode) => {
    setLocalScriptMode(mode);
    if (onChangeNameScriptMode) onChangeNameScriptMode(mode);
  };
  const officialLoggedInChapel = useMemo(
    () => (loggedInChapel ? mapToOfficialChapel(loggedInChapel) : null),
    [loggedInChapel]
  );

  // Strict data isolation: when a Chapel Leader logs in, expose ONLY that chapel's members
  const effectiveMembers = useMemo(() => {
    if (!officialLoggedInChapel) return churchMembers;
    return churchMembers.filter(
      (m) => mapToOfficialChapel(m.chapel || '') === officialLoggedInChapel
    );
  }, [churchMembers, officialLoggedInChapel]);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedChapelFilter, setSelectedChapelFilter] = useState<string>(officialLoggedInChapel || 'all');
  const [selectedChapels, setSelectedChapels] = useState<string[]>(
    officialLoggedInChapel ? [officialLoggedInChapel] : []
  );
  const [displayLayoutMode, setDisplayLayoutMode] = useState<'table' | 'grouped_chapels'>('table');
  const [extractedSuccessMsg, setExtractedSuccessMsg] = useState<string>('');
  const [actionErrorMsg, setActionErrorMsg] = useState<string>('');
  const [selectedAgeCohort, setSelectedAgeCohort] = useState<string>('all');
  const [sundaySchoolFilter, setSundaySchoolFilter] = useState<'all' | 'enrolled' | 'not_enrolled_children'>('all');
  const [selectedSpiritualFilter, setSelectedSpiritualFilter] = useState<SpiritualFilterValue>('all');
  const [selectedEducationKey, setSelectedEducationKey] = useState<string>('all');
  const [selectedOccupationKey, setSelectedOccupationKey] = useState<string>('all');
  const [selectedServiceRoleFilter, setSelectedServiceRoleFilter] = useState<string>('all');
  const [selectedEvangelismFilter, setSelectedEvangelismFilter] = useState<'all' | EvangelismMemberStatus>('all');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>('all');
  const [selectedProfileMemberId, setSelectedProfileMemberId] = useState<number | null>(null);
  const [isNameCompareModalOpen, setIsNameCompareModalOpen] = useState<boolean>(false);
  const [isAgeModalOpen, setIsAgeModalOpen] = useState<boolean>(false);
  const [isDuplicatesModalOpen, setIsDuplicatesModalOpen] = useState<boolean>(false);
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState<boolean>(false);
  const [dismissedDuplicateSigs, setDismissedDuplicateSigs] = useState<Set<string>>(() =>
    loadDismissedDuplicateSignatures()
  );
  const [excelBaselineYear, setExcelBaselineYear] = useState<number>(2017);
  const [isClearDbModalOpen, setIsClearDbModalOpen] = useState<boolean>(false);
  const [alsoClearChildrenOnReset, setAlsoClearChildrenOnReset] = useState<boolean>(false);
  const [pendingImportBatch, setPendingImportBatch] = useState<{
    fileName: string;
    fileType: 'excel' | 'json';
    sheetCount: number;
    sheetCounts: Record<string, number>;
    members: ChurchMember[];
    children: Omit<ChurchChild, 'id'>[];
  } | null>(null);
  const [importReloadMode, setImportReloadMode] = useState<'replace' | 'refresh_merge'>('replace');
  const [replaceChildrenOnReload, setReplaceChildrenOnReload] = useState<boolean>(false);

  // Pagination for high capacity (5,300+ members)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);

  // Add / Edit Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [addMode, setAddMode] = useState<'new' | 'by_code'>('new');
  const [lookupCodeInput, setLookupCodeInput] = useState<string>('');
  const [lookupChapelHint, setLookupChapelHint] = useState<string>('');
  const [editingMember, setEditingMember] = useState<ChurchMember | null>(null);
  const [formName, setFormName] = useState<string>('');
  const [showNameSuggestions, setShowNameSuggestions] = useState<boolean>(false);
  const [nameSuggestionIdx, setNameSuggestionIdx] = useState<number>(0);
  const [formGender, setFormGender] = useState<string>('ወ');
  const [formAge, setFormAge] = useState<string>('30');
  const [formEducationLevel, setFormEducationLevel] = useState<string>('ዲግሪ');
  const [formOccupation, setFormOccupation] = useState<string>('የመንግሥት ሠራተኛ');
  const [formIsBaptized, setFormIsBaptized] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [formTakesLordsSupper, setFormTakesLordsSupper] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [formPaysTithe, setFormPaysTithe] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [formEvangelismStatus, setFormEvangelismStatus] = useState<EvangelismMemberStatus>('not_member');
  const [formServiceRoles, setFormServiceRoles] = useState<string[]>([]);
  const [formCustomRoleInput, setFormCustomRoleInput] = useState<string>('');
  const [formSpiritualCourses, setFormSpiritualCourses] = useState<string[]>([]);
  const [formCustomCourseInput, setFormCustomCourseInput] = useState<string>('');
  const [formMekhmaTypeInput, setFormMekhmaTypeInput] = useState<string>('');
  const [formChapel, setFormChapel] = useState<string>(officialLoggedInChapel || DEFAULT_CHAPELS[0]);
  const [formParent, setFormParent] = useState<string>('');
  const [formPhone, setFormPhone] = useState<string>('');
  const [formResidence, setFormResidence] = useState<string>('');
  const [formRelation, setFormRelation] = useState<string>('');
  const [formWomenCategory, setFormWomenCategory] = useState<'auto' | 'married' | 'female_head' | 'other'>('auto');
  const [formFamilyCode, setFormFamilyCode] = useState<string>('');
  const [formRegisteredDate, setFormRegisteredDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [formPhoto, setFormPhoto] = useState<PersonPhotoValue>({});
  const [copiedCodeId, setCopiedCodeId] = useState<number | null>(null);

  React.useEffect(() => {
    if (officialLoggedInChapel) {
      setSelectedChapelFilter(officialLoggedInChapel);
      setSelectedChapels([officialLoggedInChapel]);
      setFormChapel(officialLoggedInChapel);
    } else {
      setSelectedChapelFilter('all');
      setSelectedChapels([]);
      setFormChapel(DEFAULT_CHAPELS[0]);
    }
  }, [officialLoggedInChapel]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Demographic Stats Matrix: 4 Cohorts (0-14, 15-29, 30-59, 60+)
  const masterDemographicStats = useMemo(() => {
    const cohorts = [
      { key: '0-14', label: 'ከ0 - 14 ዓመት (ልጆች / Children)', min: 0, max: 14, male: 0, female: 0, total: 0, color: 'amber' },
      { key: '15-29', label: 'ከ15 - 29 ዓመት (ወጣቶች / Youth)', min: 15, max: 29, male: 0, female: 0, total: 0, color: 'blue' },
      { key: '30-59', label: 'ከ30 - 59 ዓመት (ጎልማሶች & ወላጆች / Adults)', min: 30, max: 59, male: 0, female: 0, total: 0, color: 'emerald' },
      { key: '60+', label: '60 እና ከዚያ በላይ (አረጋውያን / Seniors)', min: 60, max: 999, male: 0, female: 0, total: 0, color: 'purple' }
    ];

    let totalMale = 0;
    let totalFemale = 0;

    effectiveMembers.forEach((m) => {
      const parsed = parseChildAge(m.age, parseInt(currentYear, 10) || 2018, 'auto');
      let numAge = parsed.age;
      if (numAge === -1 && m.age) {
        const match = String(m.age).match(/\d+/);
        if (match) numAge = parseInt(match[0], 10);
      }
      if (numAge === -1) numAge = 35; // Default adult cohort

      const isMale = m.gender === 'ወ' || m.gender === 'ወንድ';
      const isFemale = m.gender === 'ሴ' || m.gender === 'ሴት';

      if (isMale) totalMale++;
      if (isFemale) totalFemale++;

      let assigned = false;
      for (const cohort of cohorts) {
        if (numAge >= cohort.min && numAge <= cohort.max) {
          cohort.total++;
          if (isMale) cohort.male++;
          if (isFemale) cohort.female++;
          assigned = true;
          break;
        }
      }
      if (!assigned) {
        const last = cohorts[cohorts.length - 1];
        last.total++;
        if (isMale) last.male++;
        if (isFemale) last.female++;
      }
    });

    const totalMembers = effectiveMembers.length;

    return {
      cohorts,
      totalMembers,
      totalMale,
      totalFemale
    };
  }, [effectiveMembers, currentYear]);

  // Chapel statistics for Church Members (Strictly locked to DEFAULT_CHAPELS, or single loggedInChapel)
  const chapelStats = useMemo(() => {
    const visibleChapels = officialLoggedInChapel ? [officialLoggedInChapel] : DEFAULT_CHAPELS;
    const statsMap: { [chapel: string]: { total: number; childrenCount: number; adultCount: number; male: number; female: number } } = {};
    visibleChapels.forEach((ch) => {
      statsMap[ch] = { total: 0, childrenCount: 0, adultCount: 0, male: 0, female: 0 };
    });

    effectiveMembers.forEach((m) => {
      const ch = mapToOfficialChapel(m.chapel || '');
      if (!statsMap[ch]) {
        statsMap[ch] = { total: 0, childrenCount: 0, adultCount: 0, male: 0, female: 0 };
      }
      statsMap[ch].total++;
      if (m.gender === 'ወ' || m.gender === 'ወንድ') statsMap[ch].male++;
      if (m.gender === 'ሴ' || m.gender === 'ሴት') statsMap[ch].female++;

      const parsed = parseChildAge(m.age, parseInt(currentYear, 10) || 2018, 'auto');
      const numAge = parsed.age !== -1 ? parsed.age : parseInt(String(m.age || '0'), 10) || 0;

      if (numAge >= 0 && numAge <= 14) statsMap[ch].childrenCount++;
      else statsMap[ch].adultCount++;
    });

    return {
      chapels: visibleChapels,
      statsMap
    };
  }, [effectiveMembers, currentYear, officialLoggedInChapel]);

  // Sunday School Index for pure name matching regardless of age
  const sundaySchoolIndex: SundaySchoolIndexStructure = useMemo(() => {
    return buildSundaySchoolIndex(studentsByClass || {});
  }, [studentsByClass]);

  // Unified Service Roles, Evangelism Membership Status & Spiritual Courses Index across the entire church
  const memberMinistryProfileMap = useMemo(
    () =>
      buildMemberMinistryProfileIndex({
        churchMembers: effectiveMembers,
        departmentDataMap,
        teachers,
        choirMembers,
        spiritualMembers,
        studentsByClass
      }),
    [effectiveMembers, departmentDataMap, teachers, choirMembers, spiritualMembers, studentsByClass]
  );

  // Per-Chapel Evangelism Breakdown (Paying / Unpaid / Discontinued / Not a Member)
  const chapelEvangelismBreakdown = useMemo(
    () =>
      computeChapelEvangelismBreakdown(
        effectiveMembers,
        memberMinistryProfileMap,
        chapelStats.chapels
      ),
    [effectiveMembers, memberMinistryProfileMap, chapelStats.chapels]
  );

  // Distinct Spiritual Courses discovered across all members for easy filtering
  const availableSpiritualCourseOptions = useMemo(() => {
    const set = new Set<string>(SUGGESTED_SPIRITUAL_COURSES);
    memberMinistryProfileMap.forEach((p) => {
      p.spiritualCourses.forEach((c) => {
        if (c.trim()) set.add(c.trim());
      });
    });
    return Array.from(set);
  }, [memberMinistryProfileMap]);

  // Members mapped with Sunday School enrollment status + Ministry Profile
  const churchMembersWithStatus = useMemo(() => {
    return effectiveMembers.map((m) => {
      const match = matchChildNameToSundaySchool(m.name, sundaySchoolIndex, {
        linkedMemberId: m.id,
        memberCode: m.memberCode,
        chapel: m.chapel
      });
      const parsed = parseChildAge(m.age, parseInt(currentYear, 10) || 2018, 'auto');
      let numAge = parsed.age;
      if (numAge === -1 && m.age) {
        const matchAge = String(m.age).match(/\d+/);
        if (matchAge) numAge = parseInt(matchAge[0], 10);
      }
      if (numAge === -1) numAge = 35;
      const isChild = numAge >= 0 && numAge <= 14;
      const resolvedClass = match ? match.className : m.sundaySchoolClass || null;
      const profile = memberMinistryProfileMap.get(m.id) || {
        serviceRoles: m.serviceRoles || [],
        autoServiceRoles: [],
        evangelismStatus: m.evangelismStatus || ('not_member' as EvangelismMemberStatus),
        evangelismFromDept: false,
        spiritualCourses: m.spiritualCourses || [],
        autoSpiritualCourses: [],
        linkedSectorRecords: m.linkedSectorRecords || [],
        linkedSectorIds: m.linkedSectorIds || []
      };

      return {
        ...m,
        numAge,
        isChild,
        isEnrolled: Boolean(match || m.sundaySchoolClass),
        enrolledClass: resolvedClass,
        matchedStudent: match ? match.student : null,
        matchLabel: match
          ? match.matchLabel
          : m.sundaySchoolClass
          ? 'በቋቱ የተመዘገበ የሰንበት ክፍል'
          : null,
        studentAge: match?.student?.age ?? null,
        profile
      };
    });
  }, [effectiveMembers, sundaySchoolIndex, currentYear, memberMinistryProfileMap]);

  const sundaySchoolCrossStats = useMemo(() => {
    let childrenTotal = 0;
    let childrenEnrolled = 0;
    let childrenNotEnrolled = 0;
    let totalMatchedAllAges = 0;

    churchMembersWithStatus.forEach((m) => {
      const memberChapel = mapToOfficialChapel(m.chapel || '');
      if (selectedChapels.length > 0 && !selectedChapels.includes(memberChapel)) return;
      if (selectedChapels.length === 0 && selectedChapelFilter !== 'all' && memberChapel !== selectedChapelFilter) {
        return;
      }

      if (m.isEnrolled) totalMatchedAllAges += 1;
      if (m.isChild) {
        childrenTotal += 1;
        if (m.isEnrolled) childrenEnrolled += 1;
        else childrenNotEnrolled += 1;
      }
    });

    const enrolledPercent =
      childrenTotal > 0 ? Math.round((childrenEnrolled / childrenTotal) * 100) : 0;

    return {
      childrenTotal,
      childrenEnrolled,
      childrenNotEnrolled,
      totalMatchedAllAges,
      totalStudentsInYear: sundaySchoolIndex.allStudentsList.length,
      enrolledPercent
    };
  }, [churchMembersWithStatus, selectedChapels, selectedChapelFilter, sundaySchoolIndex]);

  const availableSectorOptions = useMemo(() => {
    const labelById = new Map<string, string>(
      CHURCH_ORG_UNITS.map((u) => [u.id, u.name])
    );
    const countsById = new Map<string, number>();
    churchMembersWithStatus.forEach((m) => {
      const seenForMember = new Set<string>();
      (m.profile.linkedSectorRecords || []).forEach((rec) => {
        if (!labelById.has(rec.sectorId)) {
          labelById.set(rec.sectorId, rec.sectorLabel);
        }
        if (!seenForMember.has(rec.sectorId)) {
          seenForMember.add(rec.sectorId);
          countsById.set(rec.sectorId, (countsById.get(rec.sectorId) || 0) + 1);
        }
      });
    });
    return Array.from(countsById.entries())
      .map(([id, count]) => ({
        id,
        label: labelById.get(id) || id,
        count
      }))
      .sort((a, b) => b.count - a.count);
  }, [churchMembersWithStatus]);

  const [isHeadConflictsModalOpen, setIsHeadConflictsModalOpen] = useState<boolean>(false);
  const [dismissedHeadConflictSigs, setDismissedHeadConflictSigs] = useState<Set<string>>(() =>
    loadDismissedHeadConflictSignatures()
  );

  const headConflictReport = useMemo(
    () =>
      detectHeadInOtherHouseholdConflicts(
        effectiveMembers,
        churchChildren,
        parseInt(currentYear, 10) || 2019,
        dismissedHeadConflictSigs
      ),
    [effectiveMembers, churchChildren, currentYear, dismissedHeadConflictSigs]
  );

  const duplicateReport = useMemo(
    () => detectDuplicateChurchMembers(effectiveMembers, dismissedDuplicateSigs),
    [effectiveMembers, dismissedDuplicateSigs]
  );

  const handleDismissDuplicateGroup = (sig: string) => {
    setDismissedDuplicateSigs((prev) => {
      const next = new Set(prev);
      next.add(sig);
      saveDismissedDuplicateSignatures(next);
      return next;
    });
  };

  const handleRestoreDismissedDuplicates = () => {
    const empty = new Set<string>();
    saveDismissedDuplicateSignatures(empty);
    setDismissedDuplicateSigs(empty);
  };

  // Chapel-scoped members (used for Spiritual/Education/Occupation stats so clicking a category filters the directory without hiding other categories)
  const chapelScopedMembers = useMemo(() => {
    return effectiveMembers.filter((m) => {
      const memberChapel = mapToOfficialChapel(m.chapel || '');
      if (selectedChapels.length > 0) {
        return selectedChapels.includes(memberChapel);
      }
      if (selectedChapelFilter !== 'all') {
        return memberChapel === selectedChapelFilter;
      }
      return true;
    });
  }, [effectiveMembers, selectedChapels, selectedChapelFilter]);

  // Filtered members list
  const filteredMembers = useMemo(() => {
    return churchMembersWithStatus.filter((m) => {
      // Search term (Amharic homophones, multi-word names, phones, chapels, service roles, courses, cross-sector records)
      if (searchTerm.trim()) {
        const sectorSearchText = (m.profile.linkedSectorRecords || [])
          .map((r) =>
            [
              r.sectorLabel,
              r.placeOrChapel,
              r.serviceOrProgramType,
              r.roleOrTitle,
              r.status,
              r.detailNote
            ]
              .filter(Boolean)
              .join(' ')
          )
          .join(' ');
        const matchedSearch = matchesAmharicSearch(
          searchTerm,
          m.memberCode,
          m.familyCode,
          m.name,
          m.parentName,
          m.phone,
          m.residence,
          m.chapel,
          m.relationToHead,
          m.matchedStudent?.name,
          m.enrolledClass,
          m.educationLevel,
          m.occupation,
          m.profile.serviceRoles.join(' '),
          m.profile.spiritualCourses.join(' '),
          EVANGELISM_MASTER_STATUS_META[m.profile.evangelismStatus].am,
          sectorSearchText
        );
        if (!matchedSearch) return false;
      }

      // Multi-chapel / Chapel filter
      const memberChapel = mapToOfficialChapel(m.chapel || '');
      if (selectedChapels.length > 0) {
        if (!selectedChapels.includes(memberChapel)) return false;
      } else if (selectedChapelFilter !== 'all') {
        if (memberChapel !== selectedChapelFilter) return false;
      }

      // Age Cohort Filter
      if (selectedAgeCohort !== 'all') {
        const numAge = m.numAge;
        if (selectedAgeCohort === '0-14' && (numAge < 0 || numAge > 14)) return false;
        if (selectedAgeCohort === '15-29' && (numAge < 15 || numAge > 29)) return false;
        if (selectedAgeCohort === '30-59' && (numAge < 30 || numAge > 59)) return false;
        if (selectedAgeCohort === '60+' && numAge < 60) return false;
      }

      // Sunday School filter
      if (sundaySchoolFilter === 'enrolled' && !m.isEnrolled) return false;
      if (sundaySchoolFilter === 'not_enrolled_children' && (!m.isChild || m.isEnrolled)) return false;

      // Spiritual participation filter
      if (selectedSpiritualFilter !== 'all') {
        if (selectedSpiritualFilter === 'baptized_yes' && m.isBaptized !== true) return false;
        if (selectedSpiritualFilter === 'baptized_no' && m.isBaptized !== false) return false;
        if (selectedSpiritualFilter === 'baptized_unknown' && m.isBaptized !== undefined) return false;

        if (selectedSpiritualFilter === 'supper_yes' && m.takesLordsSupper !== true) return false;
        if (selectedSpiritualFilter === 'supper_no' && m.takesLordsSupper !== false) return false;
        if (selectedSpiritualFilter === 'supper_unknown' && m.takesLordsSupper !== undefined) return false;

        if (selectedSpiritualFilter === 'tithe_yes' && m.paysTithe !== true) return false;
        if (selectedSpiritualFilter === 'tithe_no' && m.paysTithe !== false) return false;
        if (selectedSpiritualFilter === 'tithe_unknown' && m.paysTithe !== undefined) return false;
      }

      // Service Role filter
      if (selectedServiceRoleFilter !== 'all') {
        const rolesJoined = normalizeAmharicSearchText(m.profile.serviceRoles.join(' '));
        if (selectedServiceRoleFilter === 'has_any') {
          if (m.profile.serviceRoles.length === 0) return false;
        } else if (selectedServiceRoleFilter === 'none') {
          if (m.profile.serviceRoles.length > 0) return false;
        } else if (selectedServiceRoleFilter === 'choir') {
          if (!rolesJoined.includes(normalizeAmharicSearchText('መዘምራን'))) return false;
        } else if (selectedServiceRoleFilter === 'worship_leader') {
          if (!rolesJoined.includes(normalizeAmharicSearchText('የመዝሙር መሪ'))) return false;
        } else if (selectedServiceRoleFilter === 'leader') {
          if (
            !rolesJoined.includes(normalizeAmharicSearchText('መሪ')) &&
            !rolesJoined.includes(normalizeAmharicSearchText('ሽማግሌ')) &&
            !rolesJoined.includes(normalizeAmharicSearchText('አስተባባሪ'))
          ) {
            return false;
          }
        } else if (selectedServiceRoleFilter === 'deacon') {
          if (!rolesJoined.includes(normalizeAmharicSearchText('ዲያቆን'))) return false;
        } else if (selectedServiceRoleFilter === 'teacher') {
          if (!rolesJoined.includes(normalizeAmharicSearchText('መምህር'))) return false;
        } else if (selectedServiceRoleFilter === 'missionary') {
          if (!rolesJoined.includes(normalizeAmharicSearchText('ሚሽነሪ'))) return false;
        }
      }

      // Evangelism Status filter
      if (selectedEvangelismFilter !== 'all') {
        if (m.profile.evangelismStatus !== selectedEvangelismFilter) return false;
      }

      // Spiritual Course filter
      if (selectedCourseFilter !== 'all') {
        if (selectedCourseFilter === 'has_any') {
          if (m.profile.spiritualCourses.length === 0) return false;
        } else if (selectedCourseFilter === 'none') {
          if (m.profile.spiritualCourses.length > 0) return false;
        } else {
          const targetCourseNorm = normalizeAmharicSearchText(selectedCourseFilter);
          const hasCourse = m.profile.spiritualCourses.some((c) =>
            normalizeAmharicSearchText(c).includes(targetCourseNorm)
          );
          if (!hasCourse) return false;
        }
      }

      // Sector Participation filter
      if (selectedSectorFilter !== 'all') {
        const links = m.profile.linkedSectorRecords || [];
        if (selectedSectorFilter === 'has_any_sector') {
          if (links.length === 0) return false;
        } else if (selectedSectorFilter === 'none_sector') {
          if (links.length > 0) return false;
        } else {
          if (!m.profile.linkedSectorIds.includes(selectedSectorFilter)) return false;
        }
      }

      // Education Level & Occupation Category Filters
      if (selectedEducationKey !== 'all') {
        if (normalizeMemberCategoryValue(m.educationLevel, 'education').key !== selectedEducationKey) return false;
      }
      if (selectedOccupationKey !== 'all') {
        if (normalizeMemberCategoryValue(m.occupation, 'occupation').key !== selectedOccupationKey) return false;
      }

      // Duplicate members filter
      if (showDuplicatesOnly && !duplicateReport.allDuplicateMemberIds.has(m.id)) {
        return false;
      }

      return true;
    });
  }, [
    churchMembersWithStatus,
    searchTerm,
    selectedChapels,
    selectedChapelFilter,
    selectedAgeCohort,
    sundaySchoolFilter,
    selectedSpiritualFilter,
    selectedServiceRoleFilter,
    selectedEvangelismFilter,
    selectedCourseFilter,
    selectedSectorFilter,
    selectedEducationKey,
    selectedOccupationKey,
    showDuplicatesOnly,
    duplicateReport.allDuplicateMemberIds
  ]);

  const sortedOrFilteredMembers = useMemo(() => {
    if (!showDuplicatesOnly) return filteredMembers;
    return [...filteredMembers].sort((a, b) =>
      normalizeAmharicFuzzyDuplicateName(a.name).localeCompare(
        normalizeAmharicFuzzyDuplicateName(b.name),
        'am'
      )
    );
  }, [filteredMembers, showDuplicatesOnly]);

  // Reset pagination when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    selectedChapelFilter,
    selectedChapels,
    selectedAgeCohort,
    sundaySchoolFilter,
    selectedSpiritualFilter,
    selectedServiceRoleFilter,
    selectedEvangelismFilter,
    selectedCourseFilter,
    selectedSectorFilter,
    selectedEducationKey,
    selectedOccupationKey,
    showDuplicatesOnly,
    pageSize
  ]);

  // Paginated members for high-performance rendering of 5,300+ items
  const paginatedMembers = useMemo(() => {
    if (pageSize === -1) return sortedOrFilteredMembers;
    const start = (currentPage - 1) * pageSize;
    return sortedOrFilteredMembers.slice(start, start + pageSize);
  }, [sortedOrFilteredMembers, currentPage, pageSize]);

  const totalPages = pageSize === -1 ? 1 : Math.ceil(sortedOrFilteredMembers.length / pageSize) || 1;

  // Group filtered members by chapel
  const membersGroupedByChapel = useMemo(() => {
    const groups: { [chapel: string]: typeof filteredMembers } = {};
    chapelStats.chapels.forEach((ch) => {
      groups[ch] = [];
    });
    filteredMembers.forEach((m) => {
      const ch = mapToOfficialChapel(m.chapel || '');
      if (!groups[ch]) groups[ch] = [];
      groups[ch].push(m);
    });
    return groups;
  }, [filteredMembers, chapelStats.chapels]);

  // Function to extract 0-14 children from church database to Children Registries
  const handleExtractChildren = () => {
    // Build fallback phone lookup from adult/parent members in case legacy stored rows lack phone
    const memberPhoneByNormName = new Map<string, string>();
    effectiveMembers.forEach((m) => {
      const p = String(m.phone || '').trim();
      const norm = normalizeAmharicSearchText(m.name);
      if (p && norm && !memberPhoneByNormName.has(norm)) {
        memberPhoneByNormName.set(norm, p);
      }
    });

    const childrenToExtract: Omit<ChurchChild, 'id'>[] = [];

    effectiveMembers.forEach((m) => {
      const parsed = parseChildAge(m.age, parseInt(currentYear, 10) || 2018, 'auto');
      let ageNum = parsed.age;

      if (ageNum === -1 && m.age !== undefined && m.age !== '') {
        const match = String(m.age).match(/\d+/);
        if (match) ageNum = parseInt(match[0], 10);
      }

      if (ageNum >= 0 && ageNum <= 14) {
        const officialChapel = mapToOfficialChapel(m.chapel || '');
        const resolvedPhone =
          String(m.phone || '').trim() ||
          (m.parentName ? memberPhoneByNormName.get(normalizeAmharicSearchText(m.parentName)) || '' : '');

        childrenToExtract.push({
          memberCode: m.memberCode || undefined,
          familyCode: m.familyCode || undefined,
          name: m.name,
          gender: m.gender === 'ሴ' || m.gender === 'ሴት' ? 'ሴ' : 'ወ',
          age: ageNum,
          educationLevel:
            canonicalizeEducationLevel(m.educationLevel) ||
            (ageNum <= 3 ? 'ጨቅላ/ያልጀመረ' : ageNum <= 6 ? 'መዋዕለ ሕፃናት (KG)' : `${ageNum - 6}ኛ ክፍል`),
          occupation: canonicalizeOccupation(m.occupation) || (ageNum <= 3 ? 'የቤት ውስጥ' : 'ተማሪ'),
          chapel: officialChapel,
          parentName: m.parentName || undefined,
          phone: resolvedPhone || undefined,
          residence: m.residence || undefined,
          fellowshipOrVillage: m.residence || undefined,
          registeredDate: m.registeredDate || new Date().toISOString().split('T')[0]
        });
      }
    });

    if (childrenToExtract.length === 0) {
      setActionErrorMsg('በቤተክርስቲያኒቱ አጠቃላይ መረጃ ቋት ውስጥ ከ0-14 ዕድሜ ውስጥ የሚገኙ ልጆች አልተገኙም!');
      setTimeout(() => setActionErrorMsg(''), 7000);
      return;
    }

    setActionErrorMsg('');
    onExtractChildrenToChildrenTab(childrenToExtract, 'append');
    setExtractedSuccessMsg(
      officialLoggedInChapel
        ? `✓ ${childrenToExtract.length} ልጆች (ከ0-14 ዕድሜ) ወደ ${officialLoggedInChapel} የልጆች ቋት በስኬት ገብተዋል!`
        : `✓ ${childrenToExtract.length} ልጆች (ከ0-14 ዕድሜ) ከቤተክርስቲያኒቱ መረጃ ቋት ተለይተው ወደ የልጆች ቋትና ወደ 10ሩም ቻፕሎች የልጆች ቋት በስኬት ገብተዋል!`
    );
    setTimeout(() => setExtractedSuccessMsg(''), 6000);
  };

  const scopedChildrenCount = useMemo(() => {
    if (!officialLoggedInChapel) return churchChildren.length;
    return churchChildren.filter(
      (c) => mapToOfficialChapel(c.chapel || '') === officialLoggedInChapel
    ).length;
  }, [churchChildren, officialLoggedInChapel]);

  // High-Capacity Multi-Sheet Excel / CSV / JSON Upload Handler -> opens Reload & Refresh Preview Modal
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setActionErrorMsg('');
    const lowerName = file.name.toLowerCase();
    const isJsonFile = lowerName.endsWith('.json');
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        let parsed;
        let sheetCount = 1;

        if (isJsonFile) {
          const text = String(evt.target?.result ?? '');
          parsed = parseChurchMembersJsonFile(text, {
            defaultChapelFallback: officialLoggedInChapel || undefined
          });
          sheetCount = Object.keys(parsed.sheetCounts || {}).length || 1;
        } else {
          const buffer = evt.target?.result;
          const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

          if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
            setActionErrorMsg('ፋይሉ ምንም ሺት (Sheet) አልያዘም!');
            return;
          }
          sheetCount = workbook.SheetNames.length;
          parsed = parseChurchWorkbookAllSheets(workbook, parseChildAge, {
            refYear: excelBaselineYear || 2017,
            ageMode: 'auto',
            defaultChapelFallback: officialLoggedInChapel || undefined
          });
        }

        const importedMembers = officialLoggedInChapel
          ? parsed.members.filter((m) => mapToOfficialChapel(m.chapel || '') === officialLoggedInChapel)
          : parsed.members;
        const autoChildrenToExtract = officialLoggedInChapel
          ? parsed.children.filter((c) => mapToOfficialChapel(c.chapel || '') === officialLoggedInChapel)
          : parsed.children;

        if (importedMembers.length === 0) {
          setActionErrorMsg(
            officialLoggedInChapel
              ? `በ"${file.name}" ውስጥ ለ${officialLoggedInChapel} የሚሆን ምንም የአባላት መረጃ አልተገኘም!`
              : `በ"${file.name}" ውስጥ ምንም የቤተክርስቲያን አባላት መረጃ አልተገኘም!`
          );
          return;
        }

        setPendingImportBatch({
          fileName: file.name,
          fileType: isJsonFile ? 'json' : 'excel',
          sheetCount,
          sheetCounts: parsed.sheetCounts || {},
          members: importedMembers,
          children: autoChildrenToExtract
        });
        setImportReloadMode(effectiveMembers.length > 0 ? 'refresh_merge' : 'replace');
        setReplaceChildrenOnReload(false);
      } catch {
        setActionErrorMsg(
          isJsonFile
            ? 'የJSON ፋይሉን በማንበብ ላይ ስህተት አጋጥሟል! እባክዎን ትክክለኛ የአባላት መረጃ JSON ፋይል መሆኑን ያረጋግጡ።'
            : 'የኤክሴል ፋይሉን በማንበብ ላይ ስህተት አጋጥሟል! እባክዎን ፋይሉ ትክክለኛ ኤክሴል (.xlsx/.xls/.csv) መሆኑን ያረጋግጡ።'
        );
      }
    };

    if (isJsonFile) {
      reader.readAsText(file, 'utf-8');
    } else {
      reader.readAsArrayBuffer(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmPendingImport = () => {
    if (!pendingImportBatch) return;
    const { fileName, sheetCount, sheetCounts, members, children } = pendingImportBatch;
    const modeToUse = effectiveMembers.length === 0 ? 'replace' : importReloadMode;

    onBatchAddMembers(members, modeToUse, excelBaselineYear);

    if (children.length > 0) {
      onExtractChildrenToChildrenTab(
        children,
        modeToUse === 'replace' && replaceChildrenOnReload ? 'replace' : 'append'
      );
    }

    const summaryBreakdown = Object.entries(sheetCounts)
      .map(([sh, cnt]) => `${sh}: ${cnt}`)
      .join(' | ');
    const phoneFilledCount = members.filter((m) => Boolean(m.phone)).length;

    const actionVerb =
      modeToUse === 'refresh_merge'
        ? 'ከነባሩ ጋር ተዋህደው ታድሰዋል'
        : 'የቀድሞውን ቋት በማጽዳት ሙሉ በሙሉ ታድሰው ተጭነዋል';

    setExtractedSuccessMsg(
      officialLoggedInChapel
        ? `✓ ከ"${fileName}" ለ${officialLoggedInChapel} የተሰበሰቡ ${members.length} አባላት (ስልክ ያላቸው፦ ${phoneFilledCount}) ${actionVerb}! (${children.length} ከ0-14 ልጆችም ተልከዋል)`
        : `✓ ከ"${fileName}" (${sheetCount} ሺቶች) የተሰበሰቡ ${members.length} አባላት (ስልክ ያላቸው፦ ${phoneFilledCount}) ${actionVerb}!${summaryBreakdown ? ` [${summaryBreakdown}]` : ''} በተጨማሪም ${children.length} ልጆች (0-14 ዕድሜ) ወደ የልጆች ቋት ተልከዋል።`
    );
    setPendingImportBatch(null);
    setTimeout(() => setExtractedSuccessMsg(''), 10000);
  };

  const handleConfirmClearDatabase = (andPickNewFile = false) => {
    const clearedCount = effectiveMembers.length;
    onClearChurchMembers();
    if (alsoClearChildrenOnReset && onClearChurchChildren) {
      onClearChurchChildren();
    }
    setIsClearDbModalOpen(false);
    setAlsoClearChildrenOnReset(false);
    setCurrentPage(1);
    setActionErrorMsg('');
    setExtractedSuccessMsg(
      officialLoggedInChapel
        ? `✓ የ${officialLoggedInChapel} የቀድሞ መረጃ ቋት (${clearedCount} አባላት${alsoClearChildrenOnReset ? ' እና የ0-14 ልጆች' : ''}) በስኬት ጸድቷል! አሁን አዲስ ወይም የታደሰ ፋይል መጫን ይችላሉ።`
        : `✓ የቀድሞ የቤተክርስቲያን መረጃ ቋት (${clearedCount} አባላት${alsoClearChildrenOnReset ? ' እና የ0-14 ልጆች' : ''}) በስኬት ጸድቷል! አሁን የታደሰ ፋይል እንደገና መጫን ይችላሉ።`
    );
    setTimeout(() => setExtractedSuccessMsg(''), 9000);
    if (andPickNewFile) {
      setTimeout(() => fileInputRef.current?.click(), 120);
    }
  };

  // Export Church Database to Excel (including Baptism, Lord's Supper, Tithe, Education & Occupation breakdowns)
  const handleExportExcel = () => {
    const headers = [
      'ተ.ቁ',
      'መለያ ኮድ',
      'የቤተሰብ ኮድ',
      activeNameMode === 'en' ? 'የአባሉ/የልጁ ሙሉ ስም (English)' : 'የአባሉ/የልጁ ሙሉ ስም',
      ...(activeNameMode === 'both' ? ['Full Name (English)'] : []),
      'ጾታ',
      'ዕድሜ',
      'የዕድሜ ምድብ',
      'የትምህርት ደረጃ',
      'የስራ ዓይነት',
      'የአገልግሎት ድርሻ',
      'የወንጌል አገልግሎት ሁኔታ',
      'በመማር ላይ ያለ መንፈሳዊ ትምህርት',
      'የተጠመቀ/ች',
      'የጌታ እራት',
      'አስራት',
      'ቻፕል (አጥቢያ)',
      activeNameMode === 'en' ? 'የወላጅ/የቤተሰብ መሪ ስም (English)' : 'የወላጅ/የቤተሰብ መሪ ስም',
      ...(activeNameMode === 'both' ? ['Parent / Head Name (English)'] : []),
      'የወላጅ/አባል ስልክ ቁጥር',
      'መኖሪያ ቀበሌ/መንደር',
      'የተሳተፈባቸው ዘርፎች',
      'የተያያዙ መዝገቦች ብዛት',
      'የኤክሴል ሺት'
    ];

    const boolToAmharic = (val: boolean | undefined) =>
      val === true ? 'አዎ' : val === false ? 'አይ' : '-';

    const rows = filteredMembers.map((m, idx) => {
      const parsedNum = parseInt(String(m.age ?? ''), 10);
      const numAge = isNaN(parsedNum) ? 0 : parsedNum;
      let ageGroup = '60+ አረጋውያን';
      if (numAge <= 14) ageGroup = 'ከ0-14 (ልጅ)';
      else if (numAge <= 29) ageGroup = 'ከ15-29 (ወጣት)';
      else if (numAge <= 59) ageGroup = 'ከ30-59 (ጎልማሳ/ወላጅ)';

      const ageDisplay = m.age !== undefined && m.age !== null && String(m.age).trim() !== '' ? m.age : '-';
      const enName = transliterateAmharicToEnglish(m.name);
      const enParent = m.parentName ? transliterateAmharicToEnglish(m.parentName) : '-';
      const sectorNames = Array.from(
        new Set((m.profile.linkedSectorRecords || []).map((r) => r.sectorLabel))
      );

      return [
        idx + 1,
        m.memberCode || '-',
        m.familyCode || '-',
        activeNameMode === 'en' ? enName : m.name,
        ...(activeNameMode === 'both' ? [enName] : []),
        m.gender || '-',
        ageDisplay,
        ageGroup,
        canonicalizeEducationLevel(m.educationLevel) || '-',
        canonicalizeOccupation(m.occupation) || '-',
        m.profile.serviceRoles.length > 0 ? m.profile.serviceRoles.join('፣ ') : '-',
        EVANGELISM_MASTER_STATUS_META[m.profile.evangelismStatus].am,
        m.profile.spiritualCourses.length > 0 ? m.profile.spiritualCourses.join('፣ ') : '-',
        boolToAmharic(m.isBaptized),
        boolToAmharic(m.takesLordsSupper),
        boolToAmharic(m.paysTithe),
        m.chapel || '-',
        activeNameMode === 'en' ? enParent : m.parentName || '-',
        ...(activeNameMode === 'both' ? [enParent] : []),
        m.phone || '-',
        m.residence || '-',
        sectorNames.length > 0 ? sectorNames.join('፣ ') : '-',
        m.profile.linkedSectorRecords.length,
        m.sheetName || '-'
      ];
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, 'አጠቃላይ የቤተክርስቲያን መረጃ');

    // Chapel-level Evangelism Breakdown sheet
    const chapelEvangRows: (string | number)[][] = [
      ['በቻፕል ደረጃ የወንጌል አገልግሎት አባልነትና የክፍያ ሁኔታ'],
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
        'አባል ያልሆነ (ድምር)'
      ],
      ...chapelEvangelismBreakdown.chapelRows.map((cr) => [
        cr.chapel,
        cr.totalMembers,
        cr.payingMale,
        cr.payingFemale,
        cr.payingTotal,
        cr.unpaidMale,
        cr.unpaidFemale,
        cr.unpaidTotal,
        cr.discontinuedTotal,
        cr.notMemberTotal
      ]),
      [
        chapelEvangelismBreakdown.totals.chapel,
        chapelEvangelismBreakdown.totals.totalMembers,
        chapelEvangelismBreakdown.totals.payingMale,
        chapelEvangelismBreakdown.totals.payingFemale,
        chapelEvangelismBreakdown.totals.payingTotal,
        chapelEvangelismBreakdown.totals.unpaidMale,
        chapelEvangelismBreakdown.totals.unpaidFemale,
        chapelEvangelismBreakdown.totals.unpaidTotal,
        chapelEvangelismBreakdown.totals.discontinuedTotal,
        chapelEvangelismBreakdown.totals.notMemberTotal
      ]
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chapelEvangRows), 'በየቻፕሉ_ወንጌል_ሁኔታ');

    const detailed = computeChurchMemberDetailedBreakdown(filteredMembers);
    const totalLen = detailed.totalMembers.total;
    const pct = (part: number) => (totalLen > 0 ? `${Math.round((part / totalLen) * 100)}%` : '0%');

    const spiritualSummaryRows: (string | number)[][] = [
      ['የመንፈሳዊ ተሳትፎ ማጠቃለያ (ወንድ / ሴት / ድምር)'],
      [],
      ['ምድብ', 'አዎ (ወንድ)', 'አዎ (ሴት)', 'አዎ (ድምር)', 'ድርሻ (%)', 'አይ (ወንድ)', 'አይ (ሴት)', 'አይ (ድምር)', 'ያልተገለጸ'],
      [
        'የተጠመቁ አባላት',
        detailed.baptized.yes.male,
        detailed.baptized.yes.female,
        detailed.baptized.yes.total,
        pct(detailed.baptized.yes.total),
        detailed.baptized.no.male,
        detailed.baptized.no.female,
        detailed.baptized.no.total,
        detailed.baptized.unknown.total
      ],
      [
        'የጌታ እራት የሚካፈሉ',
        detailed.lordsSupper.yes.male,
        detailed.lordsSupper.yes.female,
        detailed.lordsSupper.yes.total,
        pct(detailed.lordsSupper.yes.total),
        detailed.lordsSupper.no.male,
        detailed.lordsSupper.no.female,
        detailed.lordsSupper.no.total,
        detailed.lordsSupper.unknown.total
      ],
      [
        'አስራት የሚከፍሉ',
        detailed.tithe.yes.male,
        detailed.tithe.yes.female,
        detailed.tithe.yes.total,
        pct(detailed.tithe.yes.total),
        detailed.tithe.no.male,
        detailed.tithe.no.female,
        detailed.tithe.no.total,
        detailed.tithe.unknown.total
      ]
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(spiritualSummaryRows), 'ጥምቀት_እራት_አስራት');

    const eduRows: (string | number)[][] = [
      ['የትምህርት ደረጃ በዝርዝር (ወንድ / ሴት / ድምር)'],
      [],
      ['ተ.ቁ', 'የትምህርት ደረጃ', 'ወንድ', 'ሴት', 'ድምር', 'ድርሻ (%)'],
      ...detailed.educationLevels.map((r, i) => [i + 1, r.label, r.male, r.female, r.total, pct(r.total)]),
      ['', 'ጠቅላላ ድምር', detailed.totalMembers.male, detailed.totalMembers.female, detailed.totalMembers.total, totalLen > 0 ? '100%' : '0%']
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(eduRows), 'የትምህርት_ደረጃ_ዝርዝር');

    const occRows: (string | number)[][] = [
      ['የስራ ዓይነት በዝርዝር (ወንድ / ሴት / ድምር)'],
      [],
      ['ተ.ቁ', 'የስራ ዓይነት', 'ወንድ', 'ሴት', 'ድምር', 'ድርሻ (%)'],
      ...detailed.occupations.map((r, i) => [i + 1, r.label, r.male, r.female, r.total, pct(r.total)]),
      ['', 'ጠቅላላ ድምር', detailed.totalMembers.male, detailed.totalMembers.female, detailed.totalMembers.total, totalLen > 0 ? '100%' : '0%']
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(occRows), 'የስራ_ዓይነት_ዝርዝር');

    const sectorDetailRows: (string | number)[][] = [
      ['በየዘርፉ የተመዘገቡ አገልግሎቶች፣ ትምህርቶችና ክንውኖች (ከዋናው መረጃ ቋት ጋር የተያያዘ)'],
      [],
      [
        'ተ.ቁ',
        'መለያ ኮድ',
        'ሙሉ ስም',
        'አጥቢያ (ቻፕል)',
        'ዘርፍ',
        'ቦታ',
        'አገልግሎት / ትምህርት ዓይነት',
        'ድርሻ / ሁኔታ',
        'ዓመት / ቀን',
        'ዝርዝር ማስታወሻ'
      ]
    ];
    let sRowNum = 0;
    filteredMembers.forEach((m) => {
      (m.profile.linkedSectorRecords || []).forEach((rec) => {
        sRowNum++;
        sectorDetailRows.push([
          sRowNum,
          m.memberCode || '-',
          m.name,
          m.chapel || '-',
          rec.sectorLabel,
          rec.placeOrChapel || '-',
          rec.serviceOrProgramType || '-',
          [rec.roleOrTitle, rec.status].filter(Boolean).join(' · ') || '-',
          rec.date || rec.periodOrYear || '-',
          rec.detailNote || '-'
        ]);
      });
    });
    if (sRowNum > 0) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.aoa_to_sheet(sectorDetailRows),
        'የሁሉም_ዘርፍ_ተሳትፎ_ዝርዝር'
      );
    }

    XLSX.writeFile(wb, `የብርብር_ቤተክርስቲያን_አጠቃላይ_መረጃ_ቋት_${currentYear}.xlsx`);
  };

  const activeLookupChapelScope = useMemo(
    () => officialLoggedInChapel || lookupChapelHint || undefined,
    [officialLoggedInChapel, lookupChapelHint]
  );

  const matchedAllCodeMembers = useMemo(() => {
    if (!lookupCodeInput.trim()) return [];
    return findAllMatchingMembersByCode(effectiveMembers, lookupCodeInput, activeLookupChapelScope);
  }, [effectiveMembers, lookupCodeInput, activeLookupChapelScope]);

  const matchedCodeMember = useMemo(() => {
    if (matchedAllCodeMembers.length === 1) return matchedAllCodeMembers[0];
    return null;
  }, [matchedAllCodeMembers]);

  const matchedFamilyMembers = useMemo(() => {
    if (!matchedCodeMember) return [];
    const ch = mapToOfficialChapel(matchedCodeMember.chapel || '');
    const rootBase = getRootFamilyBaseCode(
      matchedCodeMember.familyCode || matchedCodeMember.memberCode || '',
      ch
    );
    const targetFamilyKey = normalizeCodeForLookup(rootBase);
    if (!targetFamilyKey) return [matchedCodeMember];
    return effectiveMembers.filter((m) => {
      if (mapToOfficialChapel(m.chapel || '') !== ch) return false;
      const mMemBase = normalizeCodeForLookup(getRootFamilyBaseCode(m.memberCode || '', ch));
      const mFamBase = normalizeCodeForLookup(getRootFamilyBaseCode(m.familyCode || '', ch));
      return mMemBase === targetFamilyKey || mFamBase === targetFamilyKey;
    });
  }, [matchedCodeMember, effectiveMembers]);

  const codeLookupSuggestions = useMemo(() => {
    const q = lookupCodeInput.trim();
    if (!q || matchedCodeMember || matchedAllCodeMembers.length > 0) return [];
    const normQ = normalizeCodeForLookup(q);
    return effectiveMembers
      .filter((m) => {
        if (activeLookupChapelScope && mapToOfficialChapel(m.chapel || '') !== activeLookupChapelScope) {
          return false;
        }
        return (
          (m.memberCode && normalizeCodeForLookup(m.memberCode).includes(normQ)) ||
          matchesAmharicSearch(q, m.name)
        );
      })
      .slice(0, 8);
  }, [effectiveMembers, lookupCodeInput, matchedCodeMember, matchedAllCodeMembers, activeLookupChapelScope]);

  const activeTargetChapelForForm = useMemo(() => {
    if (officialLoggedInChapel) return officialLoggedInChapel;
    if (!editingMember && addMode === 'by_code' && matchedCodeMember) {
      return mapToOfficialChapel(matchedCodeMember.chapel || '');
    }
    return mapToOfficialChapel(formChapel);
  }, [officialLoggedInChapel, editingMember, addMode, matchedCodeMember, formChapel]);

  // Used in Edit Modal when admin types/edits `formFamilyCode` to re-link an existing member into a family (e.g., 0514 -> 0513/1)
  const editMatchedFamilyHead = useMemo(() => {
    if (!editingMember || !formFamilyCode.trim()) return null;
    return findMemberByEnteredCode(effectiveMembers, formFamilyCode, activeTargetChapelForForm);
  }, [editingMember, formFamilyCode, effectiveMembers, activeTargetChapelForForm]);

  const editWillReassignSubCode = useMemo(() => {
    if (!editingMember) return false;
    const rawNext = formFamilyCode.trim();
    if (!rawNext) return false;
    const nextRoot = getRootFamilyBaseCode(rawNext, activeTargetChapelForForm);
    const prevRoot = editingMember.familyCode
      ? getRootFamilyBaseCode(editingMember.familyCode, activeTargetChapelForForm)
      : '';
    const selfRoot = editingMember.memberCode
      ? getRootFamilyBaseCode(editingMember.memberCode, activeTargetChapelForForm)
      : '';
    // Reassign if familyCode changed AND isn't equal to own base code
    return (
      normalizeCodeForLookup(nextRoot) !== normalizeCodeForLookup(prevRoot) &&
      normalizeCodeForLookup(nextRoot) !== normalizeCodeForLookup(selfRoot)
    );
  }, [editingMember, formFamilyCode, activeTargetChapelForForm]);

  const editHasExistingFamilyLinkOrSubCode = useMemo(() => {
    if (!editingMember) return false;
    const parts = parseChapelCodeParts(editingMember.memberCode, activeTargetChapelForForm);
    return Boolean(editingMember.familyCode || (parts && parts.subSeq !== null));
  }, [editingMember, activeTargetChapelForForm]);

  const editWillUnlinkToStandalone = useMemo(() => {
    if (!editingMember) return false;
    return editHasExistingFamilyLinkOrSubCode && !formFamilyCode.trim();
  }, [editingMember, editHasExistingFamilyLinkOrSubCode, formFamilyCode]);

  const nextAutoCodePreview = useMemo(() => {
    if (editingMember) {
      if (editWillUnlinkToStandalone) {
        return getNextMemberCodeForChapel(churchMembers, activeTargetChapelForForm);
      }
      if (editWillReassignSubCode) {
        const anchor = formFamilyCode.trim();
        return getNextFamilySubCode(churchMembers, anchor, activeTargetChapelForForm);
      }
      return editingMember.memberCode || getNextMemberCodeForChapel(churchMembers, activeTargetChapelForForm);
    }
    if (addMode === 'by_code' && matchedCodeMember) {
      return getNextFamilySubCode(
        churchMembers,
        matchedCodeMember.familyCode || matchedCodeMember.memberCode || '',
        activeTargetChapelForForm
      );
    }
    if (formFamilyCode.trim()) {
      return getNextFamilySubCode(churchMembers, formFamilyCode.trim(), activeTargetChapelForForm);
    }
    return getNextMemberCodeForChapel(churchMembers, activeTargetChapelForForm);
  }, [
    churchMembers,
    activeTargetChapelForForm,
    editingMember,
    addMode,
    matchedCodeMember,
    formFamilyCode,
    editWillReassignSubCode,
    editWillUnlinkToStandalone
  ]);

  const handleCopyMemberCode = (id: number, code: string) => {
    if (!code) return;
    void copyTextSafely(code);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 1800);
  };

  const applyMatchedFamilyToForm = (matched: ChurchMember) => {
    const officialCh = officialLoggedInChapel || mapToOfficialChapel(matched.chapel || '');
    const rootBase = getRootFamilyBaseCode(
      matched.familyCode || matched.memberCode || '',
      officialCh
    );
    setFormChapel(officialCh);
    setFormParent(matched.parentName || matched.name || '');
    setFormPhone(matched.phone || '');
    setFormResidence(matched.residence || '');
    setFormFamilyCode(rootBase);
  };

  const boolToTriState = (v: boolean | undefined): 'yes' | 'no' | 'unknown' =>
    v === true ? 'yes' : v === false ? 'no' : 'unknown';

  const triStateToBool = (v: 'yes' | 'no' | 'unknown'): boolean | undefined =>
    v === 'yes' ? true : v === 'no' ? false : undefined;

  const stripComputedMemberFields = (m: ChurchMember): ChurchMember => {
    const {
      numAge: _n,
      isChild: _c,
      isEnrolled: _e,
      enrolledClass: _ec,
      matchedStudent: _ms,
      matchLabel: _ml,
      studentAge: _sa,
      profile: _pf,
      ...cleanMember
    } = m as ChurchMember & Record<string, any>;
    return cleanMember as ChurchMember;
  };

  const handleToggleMemberSpiritualField = (
    m: ChurchMember,
    field: 'isBaptized' | 'takesLordsSupper' | 'paysTithe'
  ) => {
    const currentVal = m[field];
    const nextVal = currentVal === true ? false : true;
    const cleanMember = stripComputedMemberFields(m);
    onUpdateMember({
      ...cleanMember,
      [field]: nextVal
    });
  };

  const handleQuickChangeEvangelismStatus = (
    m: ChurchMember,
    nextStatus: EvangelismMemberStatus
  ) => {
    const cleanMember = stripComputedMemberFields(m);
    const updated: ChurchMember = {
      ...cleanMember,
      evangelismStatus: nextStatus
    };
    onUpdateMember(updated);
    if (onUpdateEvangelismMemberStatus) {
      onUpdateEvangelismMemberStatus(updated, nextStatus);
    }
  };

  const handleOpenAddModal = () => {
    setEditingMember(null);
    setAddMode('new');
    setLookupCodeInput('');
    setLookupChapelHint('');
    setFormName('');
    setFormGender('ወ');
    setFormAge('30');
    setFormEducationLevel('ዲግሪ');
    setFormOccupation('የመንግሥት ሠራተኛ');
    setFormIsBaptized('unknown');
    setFormTakesLordsSupper('unknown');
    setFormPaysTithe('unknown');
    setFormEvangelismStatus('not_member');
    setFormServiceRoles([]);
    setFormCustomRoleInput('');
    setFormSpiritualCourses([]);
    setFormCustomCourseInput('');
    setFormChapel(officialLoggedInChapel || DEFAULT_CHAPELS[0]);
    setFormParent('');
    setFormPhone('');
    setFormResidence('');
    setFormRelation('');
    setFormWomenCategory('auto');
    setFormFamilyCode('');
    setFormRegisteredDate(new Date().toISOString().split('T')[0]);
    setFormPhoto({});
    setIsAddModalOpen(true);
  };

  const handleOpenAddByCodeModal = (initialCode?: string) => {
    setEditingMember(null);
    setAddMode('by_code');
    const codeStr = (initialCode || '').trim();
    setLookupCodeInput(codeStr);
    setLookupChapelHint('');
    setFormName('');
    setFormGender('ወ');
    setFormAge('20');
    setFormEducationLevel('');
    setFormOccupation('');
    setFormIsBaptized('unknown');
    setFormTakesLordsSupper('unknown');
    setFormPaysTithe('unknown');
    setFormEvangelismStatus('not_member');
    setFormServiceRoles([]);
    setFormCustomRoleInput('');
    setFormSpiritualCourses([]);
    setFormCustomCourseInput('');
    setFormMekhmaTypeInput('');
    setFormChapel(officialLoggedInChapel || DEFAULT_CHAPELS[0]);
    setFormParent('');
    setFormPhone('');
    setFormResidence('');
    setFormRelation('የቤተሰብ አባል');
    setFormWomenCategory('auto');
    setFormFamilyCode('');
    setFormRegisteredDate(new Date().toISOString().split('T')[0]);
    setFormPhoto({});
    if (codeStr) {
      const matches = findAllMatchingMembersByCode(effectiveMembers, codeStr, officialLoggedInChapel);
      if (matches.length === 1) {
        if (!officialLoggedInChapel) {
          setLookupChapelHint(mapToOfficialChapel(matches[0].chapel || ''));
        }
        applyMatchedFamilyToForm(matches[0]);
      }
    }
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (m: ChurchMember) => {
    const cleanMember = stripComputedMemberFields(m);
    const existingProfile = memberMinistryProfileMap.get(cleanMember.id);
    setEditingMember(cleanMember);
    setAddMode('new');
    setLookupCodeInput('');
    setLookupChapelHint('');
    setFormName(cleanMember.name);
    setFormGender(cleanMember.gender || 'ወ');
    setFormAge(
      cleanMember.age !== undefined && cleanMember.age !== null && String(cleanMember.age).trim() !== ''
        ? String(cleanMember.age)
        : '30'
    );
    setFormEducationLevel(canonicalizeEducationLevel(cleanMember.educationLevel) || 'ዲግሪ');
    setFormOccupation(canonicalizeOccupation(cleanMember.occupation) || 'የመንግሥት ሠራተኛ');
    setFormIsBaptized(boolToTriState(cleanMember.isBaptized));
    setFormTakesLordsSupper(boolToTriState(cleanMember.takesLordsSupper));
    setFormPaysTithe(boolToTriState(cleanMember.paysTithe));
    setFormEvangelismStatus(
      cleanMember.evangelismStatus || existingProfile?.evangelismStatus || 'not_member'
    );
    setFormServiceRoles([...(cleanMember.serviceRoles || [])]);
    setFormCustomRoleInput('');
    setFormSpiritualCourses([...(cleanMember.spiritualCourses || [])]);
    setFormCustomCourseInput('');
    setFormMekhmaTypeInput('');
    setFormChapel(officialLoggedInChapel || mapToOfficialChapel(cleanMember.chapel || ''));
    setFormParent(cleanMember.parentName || '');
    setFormPhone(cleanMember.phone || '');
    setFormResidence(cleanMember.residence || '');
    setFormRelation(cleanMember.relationToHead || '');
    setFormWomenCategory(cleanMember.womenCategory || 'auto');
    setFormFamilyCode(cleanMember.familyCode || '');
    setFormRegisteredDate(cleanMember.registeredDate || new Date().toISOString().split('T')[0]);
    setFormPhoto({
      photoDataUrl: cleanMember.photoDataUrl,
      photoStorageKey: cleanMember.photoStorageKey,
      photoName: cleanMember.photoName,
      photoUpdatedAt: cleanMember.photoUpdatedAt
    });
    setIsAddModalOpen(true);
  };

  const handleToggleFormRole = (roleLabel: string) => {
    const clean = roleLabel.trim();
    if (!clean) return;
    setFormServiceRoles((prev) =>
      prev.includes(clean) ? prev.filter((r) => r !== clean) : [...prev, clean]
    );
  };

  const handleAddCustomRole = () => {
    const clean = formCustomRoleInput.trim();
    if (!clean) return;
    if (!formServiceRoles.includes(clean)) {
      setFormServiceRoles((prev) => [...prev, clean]);
    }
    setFormCustomRoleInput('');
  };

  const handleToggleFormCourse = (courseLabel: string) => {
    const clean = courseLabel.trim();
    if (!clean) return;
    setFormSpiritualCourses((prev) =>
      prev.includes(clean) ? prev.filter((c) => c !== clean) : [...prev, clean]
    );
  };

  const handleAddCustomCourse = () => {
    const clean = formCustomCourseInput.trim();
    if (!clean) return;
    if (!formSpiritualCourses.includes(clean)) {
      setFormSpiritualCourses((prev) => [...prev, clean]);
    }
    setFormCustomCourseInput('');
  };

  const handleAddMekhmaCourseType = () => {
    const clean = formMekhmaTypeInput.trim();
    if (!clean) return;
    const label = clean.startsWith('መቅህማ') ? clean : `መቅህማ (${clean})`;
    if (!formSpiritualCourses.includes(label)) {
      setFormSpiritualCourses((prev) => [...prev, label]);
    }
    setFormMekhmaTypeInput('');
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('እባክዎን የአባሉን ሙሉ ስም ያስገቡ!');
      return;
    }

    if (!editingMember && addMode === 'by_code' && !matchedCodeMember) {
      alert('እባክዎን ትክክለኛ የነባር አባል/ቤተሰብ ኮድ (ለምሳሌ፦ ብከቃሕቤክኤልሻዳይ 0513 ወይም 0513) ያስገቡና ቤተሰቡ መገኘቱን ያረጋግጡ!');
      return;
    }

    const officialChapel =
      officialLoggedInChapel ||
      (!editingMember && addMode === 'by_code' && matchedCodeMember
        ? mapToOfficialChapel(matchedCodeMember.chapel || '')
        : mapToOfficialChapel(formChapel));

    const resolvedFamilyCode =
      !editingMember && addMode === 'by_code' && matchedCodeMember
        ? getRootFamilyBaseCode(
            matchedCodeMember.familyCode || matchedCodeMember.memberCode || '',
            officialChapel
          )
        : formFamilyCode.trim()
        ? getRootFamilyBaseCode(formFamilyCode.trim(), officialChapel)
        : undefined;

    const resolvedParent =
      formParent.trim() ||
      (!editingMember && addMode === 'by_code' && matchedCodeMember
        ? matchedCodeMember.parentName || matchedCodeMember.name
        : '') ||
      undefined;

    const resolvedPhone =
      formPhone.trim() ||
      (!editingMember && addMode === 'by_code' && matchedCodeMember ? matchedCodeMember.phone || '' : '') ||
      undefined;

    const resolvedResidence =
      formResidence.trim() ||
      (!editingMember && addMode === 'by_code' && matchedCodeMember ? matchedCodeMember.residence || '' : '') ||
      undefined;

    const parsedFormAge = parseInt(formAge, 10);
    const shouldReassignCodeOnEdit = Boolean(
      editingMember && (editWillReassignSubCode || editWillUnlinkToStandalone)
    );

    const resolvedWomenCategory =
      formGender === 'ሴ' && formWomenCategory !== 'auto'
        ? formWomenCategory
        : editingMember?.womenCategory;
    const resolvedMaritalStatus =
      resolvedWomenCategory === 'married'
        ? 'ባለትዳር'
        : resolvedWomenCategory === 'female_head'
        ? 'ራሷ የቤቱ አባወራ'
        : editingMember?.maritalStatus;

    const cleanRoles = formServiceRoles.map((r) => r.trim()).filter(Boolean);
    const cleanCourses = formSpiritualCourses.map((c) => c.trim()).filter(Boolean);

    const payload: Omit<ChurchMember, 'id'> = {
      name: formName.trim(),
      gender: formGender,
      age: isNaN(parsedFormAge) ? 30 : Math.max(0, parsedFormAge),
      educationLevel: canonicalizeEducationLevel(formEducationLevel),
      occupation: canonicalizeOccupation(formOccupation),
      isBaptized: triStateToBool(formIsBaptized),
      takesLordsSupper: triStateToBool(formTakesLordsSupper),
      paysTithe: triStateToBool(formPaysTithe),
      evangelismStatus: formEvangelismStatus,
      serviceRoles: cleanRoles.length > 0 ? cleanRoles : undefined,
      spiritualCourses: cleanCourses.length > 0 ? cleanCourses : undefined,
      chapel: officialChapel,
      parentName: resolvedParent,
      phone: resolvedPhone,
      residence: resolvedResidence,
      relationToHead: formRelation.trim() || undefined,
      womenCategory: resolvedWomenCategory,
      maritalStatus: resolvedMaritalStatus,
      isYouth: editingMember?.isYouth,
      youthMinistryRole: editingMember?.youthMinistryRole,
      familyCode: resolvedFamilyCode,
      memberCode: shouldReassignCodeOnEdit ? undefined : editingMember?.memberCode,
      registeredDate: formRegisteredDate || editingMember?.registeredDate || new Date().toISOString().split('T')[0],
      photoDataUrl: formPhoto.photoDataUrl,
      photoStorageKey: formPhoto.photoStorageKey,
      photoName: formPhoto.photoName,
      photoUpdatedAt: formPhoto.photoUpdatedAt
    };

    if (editingMember) {
      const updatedMember: ChurchMember = {
        ...payload,
        id: editingMember.id
      };
      onUpdateMember(updatedMember);
      if (onUpdateEvangelismMemberStatus) {
        onUpdateEvangelismMemberStatus(updatedMember, formEvangelismStatus);
      }
      if (editWillUnlinkToStandalone) {
        setExtractedSuccessMsg(
          `✓ "${payload.name}" ራሱን የቻለ (1 ሰው ቤተሰብ) ሆኖ ቀጥታ የራሱ ኮድ (${nextAutoCodePreview}) ተሰጥቶታል!`
        );
        setTimeout(() => setExtractedSuccessMsg(''), 8000);
      } else if (shouldReassignCodeOnEdit) {
        setExtractedSuccessMsg(
          `✓ "${payload.name}" ወደ ቤተሰብ ኮድ ${resolvedFamilyCode} ተያይዞ አዲስ ንዑስ ኮድ (${nextAutoCodePreview}) ተሰጥቶታል!`
        );
        setTimeout(() => setExtractedSuccessMsg(''), 8000);
      }
    } else {
      const created = onAddMember(payload);
      if (onUpdateEvangelismMemberStatus && formEvangelismStatus !== 'not_member') {
        onUpdateEvangelismMemberStatus(
          { ...(payload as ChurchMember), id: created && 'id' in created ? created.id : Date.now() },
          formEvangelismStatus
        );
      }
      const assignedCode =
        (created && 'memberCode' in created && created.memberCode) ||
        (resolvedFamilyCode
          ? getNextFamilySubCode(churchMembers, resolvedFamilyCode, officialChapel)
          : getNextMemberCodeForChapel(churchMembers, officialChapel));
      setExtractedSuccessMsg(
        `✓ "${payload.name}" በስኬት ተመዝግቧል! የተሰጠው ኮድ፦ ${assignedCode}${
          resolvedFamilyCode ? ` (የቤተሰብ ኮድ፦ ${resolvedFamilyCode})` : ''
        }`
      );
      setTimeout(() => setExtractedSuccessMsg(''), 8000);
    }

    setIsAddModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-2xl p-5 sm:p-6 shadow-xl border border-blue-900/50 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300 whitespace-nowrap overflow-x-auto">
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>{officialLoggedInChapel ? `${officialLoggedInChapel} ቋት` : 'አጠቃላይ የመረጃ ቋት'}</span>
              <span className="text-blue-400">·</span>
              <span className="text-blue-200 tabular-nums">
                {effectiveMembers.length.toLocaleString('am-ET')} አባላት
              </span>
            </div>
            <h2
              title={
                officialLoggedInChapel
                  ? `${officialLoggedInChapel} - የቻፕል አባላትና ቤተሰብ መረጃ ቋት`
                  : 'የብርብር ከተማ ቃለ ሕይወት ቤተክርስቲያን - አጠቃላይ የመረጃ ቋት'
              }
              className="text-lg sm:text-2xl font-extrabold text-white tracking-tight sm:whitespace-nowrap truncate"
            >
              {officialLoggedInChapel
                ? `${officialLoggedInChapel} - የቻፕል አባላትና ቤተሰብ መረጃ ቋት`
                : 'የብርብር ከተማ ቃለ ሕይወት ቤተክርስቲያን - አጠቃላይ የመረጃ ቋት'}
            </h2>
            <p className="text-xs sm:text-sm text-blue-200/90 truncate">
              {officialLoggedInChapel
                ? `የ${officialLoggedInChapel} ብቻ ሙሉ የቤተሰብና የአባላት መረጃ መዝገብ። ሌሎች ቻፕሎች አይታዩም፤ የራስዎን ቻፕል መረጃ ብቻ ማስገባት፣ ማስተካከልና ማስተዳደር ይችላሉ።`
                : 'የ10ሩም ቻፕሎች ሙሉ የቤተሰብ መረጃ መዝገብ። እስከ 6,000+ አባላትን ከኤክሴል በአንድ ጊዜ ያነባል።'}
            </p>
          </div>

          {!officialLoggedInChapel && (
            <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-1.5 text-[11px] shrink-0 self-start lg:self-center">
              <span className="text-slate-300 font-semibold whitespace-nowrap">የኤክሴል መነሻ፦</span>
              <select
                value={excelBaselineYear}
                onChange={(e) => setExcelBaselineYear(Number(e.target.value))}
                className="bg-transparent text-amber-300 font-black focus:outline-none cursor-pointer"
                title="የኤክሴል መረጃው የተዘጋጀበት ዓ/ም"
              >
                <option value={2017} className="text-slate-900">2017 ዓ/ም</option>
                <option value={2018} className="text-slate-900">2018 ዓ/ም</option>
                <option value={2019} className="text-slate-900">2019 ዓ/ም</option>
              </select>
            </div>
          )}
        </div>

        <input
          type="file"
          ref={fileInputRef}
          accept=".xlsx, .xls, .csv, .json"
          onChange={handleFileUpload}
          className="hidden"
        />

        <div className="pt-3 border-t border-white/10">
          {(() => {
            const primaryItems: ActionMenuItem[] = [
              {
                id: 'add-member',
                label: 'አዲስ አባል መዝግብ',
                icon: UserPlus,
                onClick: handleOpenAddModal,
                buttonClass: 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm'
              },
              {
                id: 'add-by-code',
                label: 'በኮድ የቤተሰብ አባል ጨምር',
                icon: KeyRound,
                onClick: () => handleOpenAddByCodeModal(),
                buttonClass: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black border border-cyan-300',
                title: 'በነባር አባል/ቤተሰብ ኮድ ገብቶ አዲስ የቤተሰብ አባል መጨመሪያ'
              },
              {
                id: 'upload-excel',
                label: officialLoggedInChapel
                  ? effectiveMembers.length > 0
                    ? `ፋይል አድስ / ጫን (${officialLoggedInChapel})`
                    : `ኤክሴል / JSON ጫን (${officialLoggedInChapel})`
                  : effectiveMembers.length > 0
                  ? 'ፋይል አድስና ጫን'
                  : 'ኤክሴል / JSON ጫን (10 ቻፕል)',
                icon: effectiveMembers.length > 0 ? RefreshCw : Upload,
                onClick: () => fileInputRef.current?.click(),
                buttonClass: 'bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold border border-emerald-400/40',
                title: officialLoggedInChapel
                  ? `የ${officialLoggedInChapel}ን የነበረ ኤክሴል ወይም JSON ፋይል በማደስ እንደገና መጫኛ`
                  : 'የ10ሩንም ቻፕል ኤክሴል (.xlsx/.xls/.csv) ወይም JSON ፋይል በማደስ እንደገና መጫኛ'
              },
              {
                id: 'export-excel',
                label: 'ኤክሴል አውርድ',
                icon: Download,
                onClick: handleExportExcel,
                buttonClass: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              },
              ...(effectiveMembers.length > 0
                ? [
                    {
                      id: 'clear-database',
                      label: 'የቀድሞውን አጽዳ',
                      icon: Trash2,
                      onClick: () => {
                        setAlsoClearChildrenOnReset(false);
                        setIsClearDbModalOpen(true);
                      },
                      buttonClass: 'bg-rose-900/80 hover:bg-rose-700 text-rose-100 border border-rose-500/40',
                      title: 'የቀድሞውን የቤተክርስቲያን መረጃ ቋት ማጽጃ'
                    }
                  ]
                : [])
            ];

            const menuItems: ActionMenuItem[] = [
              {
                id: 'reload-refresh-file',
                label: 'የነበረውን ፋይል በማደስ ጫን (Excel/JSON)',
                icon: RefreshCw,
                onClick: () => fileInputRef.current?.click(),
                title: 'የነበረውን ወይም የታደሰውን የኤክሴል / JSON ፋይል በማዋሐድ ወይም በመተካት እንደገና ይጫናል'
              },
              ...(effectiveMembers.length > 0
                ? [
                    {
                      id: 'clear-database-menu',
                      label: 'የቀድሞ መረጃ ቋት አጽዳ (Reset)',
                      icon: Trash2,
                      onClick: () => {
                        setAlsoClearChildrenOnReset(false);
                        setIsClearDbModalOpen(true);
                      },
                      title: 'የቀድሞውን መረጃ ቋት ባክአፕ አውርዶ በጥንቃቄ ማጽጃ'
                    }
                  ]
                : []),
              ...(currentUserRole === 'admin' && onBulkIncrementAges && !officialLoggedInChapel
                ? [
                    {
                      id: 'age-increment',
                      label: `ዓመታዊ ዕድሜ ጨምር (${ageReferenceYear} ዓ/ም)`,
                      icon: Calendar,
                      onClick: () => setIsAgeModalOpen(true),
                      title: 'የ2017 ዓ/ም የአባላት መረጃ ላይ በየዓመቱ ዕድሜን በአንዴ መጨመሪያ'
                    }
                  ]
                : []),
              {
                id: 'extract-children',
                label: 'ከ0-14 ልጆችን ለይተህ ወደ ቋት አስገባ',
                icon: Sparkles,
                onClick: handleExtractChildren,
                title: 'ከ0-14 ዕድሜ ልጆችን ለይተህ ወደ የልጆች ቋትና ወደ ቻፕሎች ቋት አስገባ'
              },
              {
                id: 'duplicate-checker',
                label: 'የተደራረበ አባል መለያ',
                icon: GitMerge,
                badge: duplicateReport.totalGroups > 0 ? duplicateReport.totalGroups : undefined,
                onClick: () => setIsDuplicatesModalOpen(true),
                title: 'በሲስተሙ ውስጥ የተደራረቡ የቤተክርስቲያን አባላት ካሉ ለይቶ ያወጣል'
              },
              {
                id: 'head-household-conflicts',
                label: 'በሌላ ቤት የተመዘገቡ አባወራዎች',
                icon: AlertTriangle,
                badge: headConflictReport.totalCount > 0 ? headConflictReport.totalCount : undefined,
                onClick: () => setIsHeadConflictsModalOpen(true),
                title: 'በራሱ አባወራ ሆኖ በሌላ አባወራ ቤት ውስጥ የተመዘገበ ሰው ካለ ለይቶ ያስተካክላል'
              },
              {
                id: 'name-compare',
                label: 'በስም አስተያይ (ማመሳሰያ)',
                icon: GraduationCap,
                onClick: () => setIsNameCompareModalOpen(true),
                title: 'ከሰንበት ትምህርት ቤት ጋር በስም (ዕድሜው ባይገናኝም) አስተያይና አመሳክር'
              },
              ...(onOpenTransliterator
                ? [
                    {
                      id: 'transliterate',
                      label: 'ስም ወደ EN ቀይር',
                      icon: Languages,
                      onClick: onOpenTransliterator,
                      title: 'ስሞችን ያለ ትርጉም በቀጥታ ወደ እንግሊዝኛ ፊደል መቀየሪያ'
                    }
                  ]
                : [])
            ];

            return (
              <ActionMenuBar
                primaryItems={primaryItems}
                menuItems={menuItems}
                menuLabelAm="ተጨማሪ መሳሪያዎች"
                menuLabelEn="More Tools"
                menuButtonClass="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black border border-amber-200"
              />
            );
          })()}
        </div>

        {actionErrorMsg && (
          <div className="mt-4 p-3.5 bg-rose-950/90 border border-rose-500/70 text-rose-100 rounded-xl text-xs font-bold flex items-center justify-between gap-2.5 shadow-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="w-5 h-5 text-rose-300 shrink-0" />
              <span className="leading-relaxed">{actionErrorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionErrorMsg('')}
              className="p-1 rounded-lg hover:bg-rose-800/70 text-rose-200 cursor-pointer shrink-0"
              aria-label="ዝጋ"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {extractedSuccessMsg && (
          <div className="mt-4 p-3.5 bg-emerald-900/90 border border-emerald-500 text-emerald-100 rounded-xl text-xs font-bold flex items-center justify-between gap-2.5 shadow-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
              <span className="leading-relaxed">{extractedSuccessMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setExtractedSuccessMsg('')}
              className="p-1 rounded-lg hover:bg-emerald-800/70 text-emerald-200 cursor-pointer shrink-0"
              aria-label="ዝጋ"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Demographics Matrix Table: 4 Cohorts (ከ0-14፣ ከ15-29፣ ከ30-59 እና 60+) */}
      <div ref={ageStatsCardRef} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 mb-3.5 border-b border-slate-100 gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-900" />
              <span>የአባላት የዕድሜና የጾታ ስታቲስቲክስ (ከ0-14፣ ከ15-29፣ ከ30-59 እና 60+)</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              በአራቱ የዕድሜ ምድቦች፣ በጾታ (ወንድ/ሴት) እና በመቶኛ ድርሻ የተተነተነ ማጠቃለያ
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
            {selectedAgeCohort !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedAgeCohort('all')}
                className="text-xs font-bold text-blue-700 hover:text-blue-900 bg-blue-50 px-3 py-1 rounded-lg transition cursor-pointer print:hidden"
              >
                ✕ የዕድሜ ማጣሪያ አጽዳ
              </button>
            )}
            <ExportPhotoButton
              targetRef={ageStatsCardRef}
              fileName={`የአባላት_የዕድሜና_ጾታ_ስታቲስቲክስ${officialLoggedInChapel ? `_${officialLoggedInChapel}` : ''}_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-center">
                <th className="py-2.5 px-3 text-left">የዕድሜ ምድብ</th>
                <th className="py-2.5 px-3 bg-blue-50/60 text-blue-900">ወንድ (Male)</th>
                <th className="py-2.5 px-3 bg-rose-50/60 text-rose-900">ሴት (Female)</th>
                <th className="py-2.5 px-3 font-extrabold text-slate-900">ጠቅላላ ድምር</th>
                <th className="py-2.5 px-3">የመቶኛ ድርሻ (%)</th>
                <th className="py-2.5 px-3 text-right">ማጣሪያ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-center">
              {masterDemographicStats.cohorts.map((coh) => {
                const isSelected = selectedAgeCohort === coh.key;
                const percentage =
                  masterDemographicStats.totalMembers > 0
                    ? Math.round((coh.total / masterDemographicStats.totalMembers) * 100)
                    : 0;

                return (
                  <tr
                    key={coh.key}
                    onClick={() => setSelectedAgeCohort(isSelected ? 'all' : coh.key)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/80 font-bold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3 text-left font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-3 h-3 rounded-full ${
                            coh.key === '0-14'
                              ? 'bg-amber-500'
                              : coh.key === '15-29'
                              ? 'bg-blue-500'
                              : coh.key === '30-59'
                              ? 'bg-emerald-500'
                              : 'bg-purple-500'
                          }`}
                        />
                        <span>{coh.label}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-bold text-blue-900 bg-blue-50/30">
                      {coh.male.toLocaleString('am-ET')}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-bold text-rose-900 bg-rose-50/30">
                      {coh.female.toLocaleString('am-ET')}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-extrabold text-slate-900">
                      {coh.total.toLocaleString('am-ET')}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-semibold text-slate-600">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-20 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-blue-900 h-1.5 rounded-full"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <span>{percentage}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="text-[11px] text-blue-700 font-semibold hover:underline">
                        {isSelected ? '✓ ተመርጧል' : 'አሳይ →'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-black border-t-2 border-slate-300 text-center text-slate-900">
                <td className="py-2.5 px-3 text-left">ጠቅላላ የምዕመናን ድምር</td>
                <td className="py-2.5 px-3 text-blue-950 tabular-nums">{masterDemographicStats.totalMale.toLocaleString('am-ET')}</td>
                <td className="py-2.5 px-3 text-rose-950 tabular-nums">{masterDemographicStats.totalFemale.toLocaleString('am-ET')}</td>
                <td className="py-2.5 px-3 text-slate-950 tabular-nums">{masterDemographicStats.totalMembers.toLocaleString('am-ET')}</td>
                <td className="py-2.5 px-3 tabular-nums">100%</td>
                <td className="py-2.5 px-3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Spiritual Participation (Baptized / Lord's Supper / Tithe) + Detailed Education Level & Occupation Breakdown */}
      <ChurchMemberBreakdownSection
        members={chapelScopedMembers}
        scopeLabel={
          officialLoggedInChapel
            ? officialLoggedInChapel
            : selectedChapels.length === 1
            ? selectedChapels[0]
            : selectedChapels.length > 1
            ? `${selectedChapels.length} የተመረጡ ቻፕሎች`
            : selectedChapelFilter !== 'all'
            ? selectedChapelFilter
            : 'ሁሉም 10ሩ ቻፕሎች'
        }
        selectedSpiritualFilter={selectedSpiritualFilter}
        onSelectSpiritualFilter={setSelectedSpiritualFilter}
        selectedEducationKey={selectedEducationKey}
        onSelectEducationKey={setSelectedEducationKey}
        selectedOccupationKey={selectedOccupationKey}
        onSelectOccupationKey={setSelectedOccupationKey}
      />

      {/* Official 10 Chapels Breakdown Cards Strip */}
      <div ref={chapelSummaryCardRef} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 mb-3.5 border-b border-slate-100 gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Church className="w-4 h-4 text-blue-900" />
              <span>
                {officialLoggedInChapel
                  ? `የ${officialLoggedInChapel} አጠቃላይ የምዕመናን መረጃ ማጠቃለያ`
                  : 'የተመደቡት 10ሩ ቻፕሎች አጠቃላይ የምዕመናን መረጃ ማጠቃለያ'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              በየቻፕሉ ያሉ አባላት፣ ከ0-14 ያሉ ልጆች እና የወላጆች ስልክ መገናኛ
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!officialLoggedInChapel && (
              <button
                type="button"
                onClick={() => {
                  setSelectedChapels(chapelStats.chapels);
                  setSelectedChapelFilter('all');
                }}
                className="text-xs font-bold text-blue-900 bg-blue-100/80 hover:bg-blue-200 px-3 py-1.5 rounded-xl transition cursor-pointer border border-blue-300/80 flex items-center gap-1.5 shadow-2xs print:hidden"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-800" />
                <span>✓ ሁሉንም 10 ቻፕሎች ምረጥ</span>
              </button>
            )}

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 print:hidden">
              <button
                type="button"
                onClick={() => setDisplayLayoutMode('table')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  displayLayoutMode === 'table' ? 'bg-blue-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>📋 በአንድ ሰንጠረዥ</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayLayoutMode('grouped_chapels')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  displayLayoutMode === 'grouped_chapels' ? 'bg-blue-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Church className="w-3.5 h-3.5 text-amber-300" />
                <span>🏛️ በየቻፕሉ የተከፋፈለ</span>
              </button>
            </div>

            <ExportPhotoButton
              targetRef={chapelSummaryCardRef}
              fileName={`የቻፕሎች_ምዕመናን_ማጠቃለያ${officialLoggedInChapel ? `_${officialLoggedInChapel}` : ''}_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
        </div>

        <div className={`grid grid-cols-2 sm:grid-cols-3 ${officialLoggedInChapel ? 'lg:grid-cols-1 max-w-sm' : 'lg:grid-cols-5'} gap-3`}>
          {chapelStats.chapels.map((ch) => {
            const st = chapelStats.statsMap[ch];
            const isSelected = selectedChapels.includes(ch) || selectedChapelFilter === ch;

            return (
              <div
                key={`master_ch_stat_${ch}`}
                onClick={() => {
                  if (officialLoggedInChapel) return;
                  if (selectedChapels.includes(ch)) {
                    setSelectedChapels(selectedChapels.filter((c) => c !== ch));
                  } else {
                    setSelectedChapels([...selectedChapels, ch]);
                  }
                }}
                className={`p-3.5 rounded-2xl border ${officialLoggedInChapel ? 'cursor-default' : 'cursor-pointer'} transition-all text-left relative ${
                  isSelected
                    ? 'border-blue-800 bg-blue-50/90 ring-2 ring-blue-700/30 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-xs text-slate-900 break-words leading-snug pr-1" title={ch}>
                    {ch}
                  </h4>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {}}
                    className="w-3.5 h-3.5 text-blue-900 rounded focus:ring-blue-600 pointer-events-none shrink-0"
                  />
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-xl font-black text-slate-900 tabular-nums">{st.total} አባላት</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold pt-1.5 border-t border-slate-200/60">
                  <span className="text-amber-800">👶 {st.childrenCount} ልጆች</span>
                  <span className="text-blue-900">👥 {st.adultCount} አዋቂ</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chapel-level Evangelism Membership & Payment Breakdown (Paying / Unpaid / Discontinued / Not a Member) */}
      <div ref={evangChapelCardRef} className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-rose-700 shrink-0" />
              <span>
                {officialLoggedInChapel
                  ? `የ${officialLoggedInChapel} — የወንጌል አገልግሎት አባልነትና የክፍያ ሁኔታ`
                  : 'በ10ሩም ቻፕሎች ደረጃ የወንጌል አገልግሎት አባልነትና የክፍያ ሁኔታ ማጠቃለያ'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              አባል ሆነው የሚከፍል / የማይከፍል / ያቋረጠ / አባል ያልሆነ — በቻፕል ደረጃ ለመለየትና ለማጣራት የቁጥር ቁልፎቹን ይጫኑ
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
            {selectedEvangelismFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedEvangelismFilter('all')}
                className="text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1 rounded-lg cursor-pointer print:hidden"
              >
                ✕ የወንጌል አገልግሎት ማጣሪያ አጽዳ
              </button>
            )}
            <ExportPhotoButton
              targetRef={evangChapelCardRef}
              fileName={`የወንጌል_አገልግሎት_አባልነት_ማጠቃለያ${officialLoggedInChapel ? `_${officialLoggedInChapel}` : ''}_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                <th className="py-2 px-3 text-left">ቻፕል (አጥቢያ)</th>
                <th className="py-2 px-3 text-right">ጠቅላላ</th>
                <th className="py-2 px-3 text-center text-emerald-900 bg-emerald-50/70">አባል — የሚከፍል</th>
                <th className="py-2 px-3 text-center text-blue-900 bg-blue-50/70">አባል — የማይከፍል</th>
                <th className="py-2 px-3 text-center text-rose-900 bg-rose-50/70">ያቋረጠ</th>
                <th className="py-2 px-3 text-center text-slate-700 bg-slate-50">አባል ያልሆነ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {chapelEvangelismBreakdown.chapelRows.map((cr) => {
                const pickStatusForChapel = (status: EvangelismMemberStatus) => {
                  if (!officialLoggedInChapel) {
                    setSelectedChapels([cr.chapel]);
                    setSelectedChapelFilter('all');
                  }
                  setSelectedEvangelismFilter(
                    selectedEvangelismFilter === status &&
                      (officialLoggedInChapel || selectedChapels.includes(cr.chapel))
                      ? 'all'
                      : status
                  );
                };

                return (
                  <tr key={`ev_ch_${cr.chapel}`} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-extrabold text-slate-900">{cr.chapel}</td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums text-slate-800">
                      {cr.totalMembers.toLocaleString('am-ET')}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => pickStatusForChapel('paying')}
                        className="px-2 py-0.5 rounded-lg font-extrabold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 tabular-nums cursor-pointer"
                      >
                        {cr.payingTotal} ({cr.totalMembers > 0 ? Math.round((cr.payingTotal / cr.totalMembers) * 100) : 0}%)
                      </button>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => pickStatusForChapel('unpaid')}
                        className="px-2 py-0.5 rounded-lg font-extrabold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 tabular-nums cursor-pointer"
                      >
                        {cr.unpaidTotal} ({cr.totalMembers > 0 ? Math.round((cr.unpaidTotal / cr.totalMembers) * 100) : 0}%)
                      </button>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => pickStatusForChapel('discontinued')}
                        className="px-2 py-0.5 rounded-lg font-extrabold text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 tabular-nums cursor-pointer"
                      >
                        {cr.discontinuedTotal} ({cr.totalMembers > 0 ? Math.round((cr.discontinuedTotal / cr.totalMembers) * 100) : 0}%)
                      </button>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => pickStatusForChapel('not_member')}
                        className="px-2 py-0.5 rounded-lg font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 tabular-nums cursor-pointer"
                      >
                        {cr.notMemberTotal} ({cr.totalMembers > 0 ? Math.round((cr.notMemberTotal / cr.totalMembers) * 100) : 0}%)
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-black border-t-2 border-slate-300 text-slate-900">
                <td className="py-2 px-3">{chapelEvangelismBreakdown.totals.chapel}</td>
                <td className="py-2 px-3 text-right tabular-nums">{chapelEvangelismBreakdown.totals.totalMembers.toLocaleString('am-ET')}</td>
                <td className="py-2 px-3 text-center text-emerald-900 tabular-nums">{chapelEvangelismBreakdown.totals.payingTotal.toLocaleString('am-ET')}</td>
                <td className="py-2 px-3 text-center text-blue-900 tabular-nums">{chapelEvangelismBreakdown.totals.unpaidTotal.toLocaleString('am-ET')}</td>
                <td className="py-2 px-3 text-center text-rose-900 tabular-nums">{chapelEvangelismBreakdown.totals.discontinuedTotal.toLocaleString('am-ET')}</td>
                <td className="py-2 px-3 text-center text-slate-800 tabular-nums">{chapelEvangelismBreakdown.totals.notMemberTotal.toLocaleString('am-ET')}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="በኮድ (ብከቃሕቤክ...)፣ በስም፣ ድርሻ፣ ትምህርት ፈልግ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-base sm:text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50 focus:bg-white"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                title="ፍለጋውን አጽዳ"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Church className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={selectedChapelFilter}
              disabled={Boolean(officialLoggedInChapel)}
              onChange={(e) => {
                if (officialLoggedInChapel) return;
                setSelectedChapelFilter(e.target.value);
                setSelectedChapels([]);
              }}
              className={`w-full py-2 px-2.5 text-base sm:text-xs border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                officialLoggedInChapel ? 'bg-slate-100 cursor-not-allowed' : 'bg-white cursor-pointer'
              }`}
            >
              {!officialLoggedInChapel && <option value="all">ሁሉም 10ሩ ቻፕሎች (አጥቢያዎች)</option>}
              {chapelStats.chapels.map((ch) => (
                <option key={`ch_opt_${ch}`} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={sundaySchoolFilter}
              onChange={(e) => setSundaySchoolFilter(e.target.value as 'all' | 'enrolled' | 'not_enrolled_children')}
              className="w-full py-2 px-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="all">የሰንበት ት/ቤት ሁኔታ (ሁሉም)</option>
              <option value="enrolled">✓ ሰንበት ት/ቤት የገቡ ልጆች</option>
              <option value="not_enrolled_children">! ሰንበት ት/ቤት ያልገቡ (0-14)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={selectedSpiritualFilter}
              onChange={(e) => setSelectedSpiritualFilter(e.target.value as SpiritualFilterValue)}
              className="w-full py-2 px-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="all">ጥምቀት / ጌታ እራት / አስራት (ሁሉም)</option>
              <option value="baptized_yes">✓ የተጠመቁ</option>
              <option value="baptized_no">✗ ያልተጠመቁ</option>
              <option value="supper_yes">✓ የጌታ እራት የሚካፈሉ</option>
              <option value="supper_no">✗ የጌታ እራት የማይካፈሉ</option>
              <option value="tithe_yes">✓ አስራት የሚከፍሉ</option>
              <option value="tithe_no">✗ አስራት የማይከፍሉ</option>
              <option value="baptized_unknown">? ጥምቀት ያልተመዘገበ</option>
              <option value="supper_unknown">? የጌታ እራት ያልተመዘገበ</option>
              <option value="tithe_unknown">? አስራት ያልተመዘገበ</option>
            </select>
          </div>
        </div>

        {/* Second Filter Row: Service Roles, Evangelism Status, Enrolled Spiritual Education & Cross-Sector Link */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex items-center gap-1.5">
            <Award className="w-4 h-4 text-indigo-600 shrink-0" />
            <select
              value={selectedServiceRoleFilter}
              onChange={(e) => setSelectedServiceRoleFilter(e.target.value)}
              className="w-full py-2 px-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="all">የአገልግሎት ድርሻ (ሁሉም)</option>
              <option value="has_any">✓ የአገልግሎት ድርሻ ያላቸው</option>
              <option value="leader">👑 መሪዎች / ሽማግሌዎች / አስተባባሪዎች</option>
              <option value="choir">🎵 መዘምራን ህብረት</option>
              <option value="worship_leader">🎤 የመዝሙር መሪዎች ህብረት</option>
              <option value="deacon">🤝 ዲያቆናት</option>
              <option value="teacher">📚 የሰንበት/መጽሐፍ ቅዱስ መምህራን</option>
              <option value="missionary">🌍 ሚሽነሪዎች</option>
              <option value="none">— የአገልግሎት ድርሻ ያልተገለጸላቸው</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
            <select
              value={selectedEvangelismFilter}
              onChange={(e) => setSelectedEvangelismFilter(e.target.value as 'all' | EvangelismMemberStatus)}
              className="w-full py-2 px-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="all">የወንጌል አገልግሎት ሁኔታ (ሁሉም)</option>
              <option value="paying">✓ {EVANGELISM_MASTER_STATUS_META.paying.am}</option>
              <option value="unpaid">• {EVANGELISM_MASTER_STATUS_META.unpaid.am}</option>
              <option value="discontinued">✗ {EVANGELISM_MASTER_STATUS_META.discontinued.am}</option>
              <option value="not_member">— {EVANGELISM_MASTER_STATUS_META.not_member.am}</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-emerald-700 shrink-0" />
            <select
              value={selectedCourseFilter}
              onChange={(e) => setSelectedCourseFilter(e.target.value)}
              className="w-full py-2 px-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="all">በመማር ላይ ያለ መንፈሳዊ ትምህርት (ሁሉም)</option>
              <option value="has_any">✓ መንፈሳዊ ትምህርት እየተማሩ ያሉ</option>
              {availableSpiritualCourseOptions.map((c) => (
                <option key={`crs_opt_${c}`} value={c}>
                  📖 {c}
                </option>
              ))}
              <option value="none">— በመንፈሳዊ ትምህርት ያልተመዘገቡ</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <FolderOpen className="w-4 h-4 text-blue-700 shrink-0" />
            <select
              value={selectedSectorFilter}
              onChange={(e) => setSelectedSectorFilter(e.target.value)}
              className="w-full py-2 px-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              aria-label="በዘርፍ ተሳትፎ አጣራ"
            >
              <option value="all">የተሳተፈበት ዘርፍ (ሁሉም)</option>
              <option value="has_any_sector">✓ በማንኛውም ዘርፍ የተመዘገቡ</option>
              {availableSectorOptions.map((sec) => (
                <option key={`sec_opt_${sec.id}`} value={sec.id}>
                  {sec.label} ({sec.count})
                </option>
              ))}
              <option value="none_sector">— ከሌላ ዘርፍ ያልተያያዙ</option>
            </select>
          </div>
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 flex-wrap">
          <span>
            የተገኙ አባላት፦{' '}
            <strong className="text-blue-900 font-extrabold tabular-nums">
              {filteredMembers.length.toLocaleString('am-ET')}
            </strong>
          </span>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setIsDuplicatesModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                duplicateReport.totalGroups > 0
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              title="በሲስተሙ ውስጥ የተደራረቡ የቤተክርስቲያን አባላት ካሉ ለይቶ ያወጣል"
            >
              <GitMerge className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span className="tabular-nums">
                የተደራረቡ አባላትን አውጣ ({duplicateReport.totalGroups})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsHeadConflictsModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                headConflictReport.totalCount > 0
                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-300'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              title="በራሱ አባወራ ሆኖ በሌላ አባወራ ቤት ውስጥ የተመዘገበ ሰው ካለ ለይቶ ያስተካክላል"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span className="tabular-nums">
                በሌላ ቤት የተመዘገቡ አባወራዎች ({headConflictReport.totalCount})
              </span>
            </button>
            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-xl p-0.5" title="ስሞችን ያለ ትርጉም በቀጥታ ወደ እንግሊዝኛ መቀየሪያ">
              <Languages className="w-3.5 h-3.5 text-indigo-700 ml-1.5" />
              <button
                type="button"
                onClick={() => setActiveNameMode('am')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  activeNameMode === 'am' ? 'bg-blue-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                አማ
              </button>
              <button
                type="button"
                onClick={() => setActiveNameMode('both')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  activeNameMode === 'both' ? 'bg-blue-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                አማ+EN
              </button>
              <button
                type="button"
                onClick={() => setActiveNameMode('en')}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  activeNameMode === 'en' ? 'bg-blue-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>
            {(searchTerm ||
              (!officialLoggedInChapel && (selectedChapelFilter !== 'all' || selectedChapels.length > 0)) ||
              selectedAgeCohort !== 'all' ||
              sundaySchoolFilter !== 'all' ||
              selectedSpiritualFilter !== 'all' ||
              selectedServiceRoleFilter !== 'all' ||
              selectedEvangelismFilter !== 'all' ||
              selectedCourseFilter !== 'all' ||
              selectedSectorFilter !== 'all' ||
              selectedEducationKey !== 'all' ||
              selectedOccupationKey !== 'all' ||
              showDuplicatesOnly) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  if (!officialLoggedInChapel) {
                    setSelectedChapelFilter('all');
                    setSelectedChapels([]);
                  }
                  setSelectedAgeCohort('all');
                  setSundaySchoolFilter('all');
                  setSelectedSpiritualFilter('all');
                  setSelectedServiceRoleFilter('all');
                  setSelectedEvangelismFilter('all');
                  setSelectedCourseFilter('all');
                  setSelectedSectorFilter('all');
                  setSelectedEducationKey('all');
                  setSelectedOccupationKey('all');
                  setShowDuplicatesOnly(false);
                }}
                className="text-rose-600 hover:text-rose-800 hover:underline font-bold cursor-pointer"
              >
                ሁሉንም ማጣሪያ አጽዳ
              </button>
            )}
          </div>
        </div>

        {/* Sunday School Cross-Reference Summary Strip (no auto-creation of new members) */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-xl border border-slate-200 tabular-nums">
              <GraduationCap className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
              <span>በቋቱ ያሉ 0–14 ልጆች፦ {sundaySchoolCrossStats.childrenTotal.toLocaleString('am-ET')}</span>
            </span>
            <button
              type="button"
              onClick={() =>
                setSundaySchoolFilter(sundaySchoolFilter === 'enrolled' ? 'all' : 'enrolled')
              }
              className={`inline-flex items-center gap-1.5 font-bold px-2.5 py-1 rounded-xl border transition cursor-pointer tabular-nums ${
                sundaySchoolFilter === 'enrolled'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
              }`}
              title="በሰንበት ት/ቤት እየተማሩ ያሉትን ብቻ አሳይ"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                ሰንበት ት/ቤት የሚማሩ፦ {sundaySchoolCrossStats.childrenEnrolled.toLocaleString('am-ET')} ({sundaySchoolCrossStats.enrolledPercent}%)
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setSundaySchoolFilter(
                  sundaySchoolFilter === 'not_enrolled_children' ? 'all' : 'not_enrolled_children'
                )
              }
              className={`inline-flex items-center gap-1.5 font-bold px-2.5 py-1 rounded-xl border transition cursor-pointer tabular-nums ${
                sundaySchoolFilter === 'not_enrolled_children'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-200'
              }`}
              title="ሰንበት ት/ቤት ያልተገኙ (0–14) ልጆችን ብቻ አሳይ"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>
                የማይማሩ (0–14)፦ {sundaySchoolCrossStats.childrenNotEnrolled.toLocaleString('am-ET')}
              </span>
            </button>
            {sundaySchoolCrossStats.totalMatchedAllAges > sundaySchoolCrossStats.childrenEnrolled && (
              <span className="text-[11px] font-bold text-indigo-800 bg-indigo-50 px-2 py-1 rounded-xl border border-indigo-200 tabular-nums">
                ከሁሉም ዕድሜ የተመሳሰሉ፦ {sundaySchoolCrossStats.totalMatchedAllAges.toLocaleString('am-ET')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-slate-500">
              የሰንበት ተማሪዎች ({sundaySchoolCrossStats.totalStudentsInYear.toLocaleString('am-ET')}) በልጆች አገልግሎት ብቻ ተቀምጠው የሰንበት ክፍላቸውን በቋቱ ላይ ያያይዛሉ።
            </span>
            <button
              type="button"
              onClick={() => setIsNameCompareModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-900 hover:bg-indigo-800 text-white text-[11px] font-bold transition cursor-pointer shrink-0"
            >
              <GraduationCap className="w-3.5 h-3.5 text-amber-300" />
              <span>ከሰንበት ት/ቤት ጋር አስተያይ</span>
            </button>
          </div>
        </div>

        {duplicateReport.totalGroups > 0 && (
          <div className="pt-2.5 border-t border-amber-200/80 bg-amber-50/70 -mx-4 px-4 -mb-4 pb-3 rounded-b-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="text-amber-950 font-semibold leading-relaxed">
              <strong className="font-extrabold">የተደራረበ መረጃ ማስጠንቀቂያ፦</strong>{' '}
              <span className="tabular-nums">
                {duplicateReport.totalGroups.toLocaleString('am-ET')} የተደራረቡ ቡድኖች ({duplicateReport.extraRecordsCount.toLocaleString('am-ET')} ትርፍ መዝገቦች)
              </span>{' '}
              ተገኝተዋል።
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setShowDuplicatesOnly((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  showDuplicatesOnly
                    ? 'bg-amber-700 text-white border-amber-700'
                    : 'bg-white text-amber-950 border-amber-300 hover:bg-amber-100'
                }`}
              >
                {showDuplicatesOnly
                  ? '✓ የተደራረቡ ብቻ እየታዩ ነው'
                  : `በሰንጠረዥ ውስጥ ለይ (${duplicateReport.allDuplicateMemberIds.size})`}
              </button>
              <button
                type="button"
                onClick={() => setIsDuplicatesModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <GitMerge className="w-3.5 h-3.5" />
                <span>ለይተህ አውጣና አዋህድ</span>
              </button>
            </div>
          </div>
        )}
        {headConflictReport.totalCount > 0 && (
          <div className="pt-2.5 border-t border-rose-200/80 bg-rose-50/70 -mx-4 px-4 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="text-rose-950 font-semibold leading-relaxed">
              <strong className="font-extrabold">የአባወራ መደራረብ ማስጠንቀቂያ፦</strong>{' '}
              <span className="tabular-nums">
                {headConflictReport.totalCount.toLocaleString('am-ET')} በራሳቸው አባወራ ሆነው በሌላ አባወራ ቤት ውስጥ የተመዘገቡ
              </span>{' '}
              ተገኝተዋል።
            </div>
            <button
              type="button"
              onClick={() => setIsHeadConflictsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>ለይተህ አስተካክል ({headConflictReport.totalCount})</span>
            </button>
          </div>
        )}
        {(selectedSpiritualFilter !== 'all' ||
          selectedEducationKey !== 'all' ||
          selectedOccupationKey !== 'all' ||
          sundaySchoolFilter !== 'all' ||
          selectedServiceRoleFilter !== 'all' ||
          selectedEvangelismFilter !== 'all' ||
          selectedCourseFilter !== 'all' ||
          selectedSectorFilter !== 'all') && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-700">
            <span className="text-slate-500">ንቁ ማጣሪያዎች፦</span>
            {selectedSectorFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedSectorFilter('all')}
                className="px-2 py-0.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-900 cursor-pointer"
              >
                ዘርፍ ✕
              </button>
            )}
            {sundaySchoolFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSundaySchoolFilter('all')}
                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
              >
                ሰንበት ት/ቤት ✕
              </button>
            )}
            {selectedServiceRoleFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedServiceRoleFilter('all')}
                className="px-2 py-0.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 cursor-pointer"
              >
                የአገልግሎት ድርሻ ✕
              </button>
            )}
            {selectedEvangelismFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedEvangelismFilter('all')}
                className="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 cursor-pointer"
              >
                ወንጌል፦ {EVANGELISM_MASTER_STATUS_META[selectedEvangelismFilter].shortAm} ✕
              </button>
            )}
            {selectedCourseFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCourseFilter('all')}
                className="px-2 py-0.5 rounded-lg bg-teal-100 hover:bg-teal-200 text-teal-900 cursor-pointer"
              >
                መንፈሳዊ ትምህርት ✕
              </button>
            )}
            {selectedSpiritualFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedSpiritualFilter('all')}
                className="px-2 py-0.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 cursor-pointer"
              >
                መንፈሳዊ ተሳትፎ ✕
              </button>
            )}
            {selectedEducationKey !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedEducationKey('all')}
                className="px-2 py-0.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-900 cursor-pointer"
              >
                የትምህርት ደረጃ ✕
              </button>
            )}
            {selectedOccupationKey !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedOccupationKey('all')}
                className="px-2 py-0.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 cursor-pointer"
              >
                የስራ ዓይነት ✕
              </button>
            )}
          </div>
        )}
      </div>

      {/* Data Table / Grouped Layout */}
      {displayLayoutMode === 'grouped_chapels' ? (
        <div ref={membersTableRef} className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-2 shadow-sm">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-900" />
              <span>የአባላት ዝርዝር ሰንጠረዥ — በየቻፕሉ የተከፋፈለ ({filteredMembers.length.toLocaleString('am-ET')} አባላት)</span>
            </h3>
            <ExportPhotoButton
              targetRef={membersTableRef}
              fileName={`የአባላት_ዝርዝር_በቻፕል${officialLoggedInChapel ? `_${officialLoggedInChapel}` : ''}_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
          <div className="space-y-6">
          {chapelStats.chapels.map((chName) => {
            const chMembers = membersGroupedByChapel[chName] || [];
            const st = chapelStats.statsMap[chName] || { total: 0, childrenCount: 0, adultCount: 0, male: 0, female: 0 };

            return (
              <div key={`master_grp_${chName}`} className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Church className="w-5 h-5 text-amber-300" />
                    <div>
                      <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                        <span>{chName}</span>
                        <span className="bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-0.5 rounded-full">
                          {st.total} አባላት
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        ከ0-14 ልጆች፦ <strong className="text-amber-300">{st.childrenCount}</strong> | አዋቂዎች፦ <strong>{st.adultCount}</strong>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3 text-center w-10">ተ.ቁ</th>
                        <th className="py-2.5 px-3 min-w-[165px]">መለያ ኮድ</th>
                        <th className="py-2.5 px-4 font-extrabold text-[12pt] text-slate-900 min-w-[180px]">ሙሉ ስም</th>
                        <th className="py-2.5 px-3 text-center w-14">ጾታ</th>
                        <th className="py-2.5 px-3 text-center w-14">ዕድሜ</th>
                        <th className="py-2.5 px-3 min-w-[110px]">የትምህርት ደረጃ</th>
                        <th className="py-2.5 px-3 min-w-[110px]">የስራ ዓይነት</th>
                        <th className="py-2.5 px-3 min-w-[175px]">የአገልግሎት ድርሻ</th>
                        <th className="py-2.5 px-3 min-w-[165px]">የወንጌል አገልግሎት ሁኔታ</th>
                        <th className="py-2.5 px-3 min-w-[165px]">የሚማረው መንፈሳዊ ትምህርት</th>
                        <th className="py-2.5 px-3 min-w-[140px]">ጥምቀት / እራት / አስራት</th>
                        <th className="py-2.5 px-3 min-w-[145px]">የሰንበት ት/ቤት ሁኔታ</th>
                        <th className="py-2.5 px-3 min-w-[130px]">የወላጅ/አሳዳጊ ስም</th>
                        <th className="py-2.5 px-3 min-w-[130px]">የወላጅ/አባል ስልክ</th>
                        <th className="py-2.5 px-3 text-center w-28">እርምጃዎች</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {chMembers.length === 0 ? (
                        <tr>
                          <td colSpan={15} className="py-6 text-center text-slate-400 font-medium">
                            በዚህ ቻፕል እስካሁን የተመዘገበ አባል የለም።
                          </td>
                        </tr>
                      ) : (
                        chMembers.map((m, idx) => {
                          const parsed = parseChildAge(m.age, parseInt(currentYear, 10) || 2018, 'auto');
                          const numAge = parsed.age !== -1 ? parsed.age : parseInt(String(m.age || '0'), 10) || 0;
                          const isChild = numAge >= 0 && numAge <= 14;
                          const evMeta = EVANGELISM_MASTER_STATUS_META[m.profile.evangelismStatus];

                          return (
                            <tr key={`grp_mem_${m.id}`} className="hover:bg-blue-50/30 transition-colors">
                              <td className="py-2 px-3 text-center font-bold text-slate-500 bg-slate-50">{idx + 1}</td>
                              <td className="py-2 px-3 font-mono text-[11px]">
                                {m.memberCode ? (
                                  <div className="flex flex-col gap-0.5 items-start">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyMemberCode(m.id, m.memberCode!)}
                                      className="inline-flex items-center gap-1 font-bold text-indigo-950 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200 hover:bg-indigo-100 transition cursor-pointer"
                                      title="ኮዱን ለመቅዳት ይጫኑ"
                                    >
                                      <span>{m.memberCode}</span>
                                      {copiedCodeId === m.id ? (
                                        <Check className="w-3 h-3 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3 h-3 text-indigo-400" />
                                      )}
                                    </button>
                                    {m.familyCode && m.familyCode !== m.memberCode && (
                                      <span className="text-[10px] font-semibold text-cyan-800 bg-cyan-50 px-1.5 py-0.2 rounded border border-cyan-200">
                                        ቤተሰብ፦ {m.familyCode}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="py-2 px-4 font-bold text-[12pt] text-slate-900">
                                <div className="flex items-center gap-2">
                                  <PersonAvatarBadge
                                    name={m.name}
                                    gender={m.gender}
                                    photoDataUrl={m.photoDataUrl}
                                    photoStorageKey={m.photoStorageKey}
                                    size="sm"
                                  />
                                  <div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedProfileMemberId(m.id)}
                                        className="text-left hover:text-blue-700 hover:underline cursor-pointer"
                                        title="በሁሉም ዘርፎች ያለውን ሙሉ መረጃ ለማየት ይጫኑ"
                                      >
                                        {activeNameMode === 'en' ? transliterateAmharicToEnglish(m.name) : m.name}
                                      </button>
                                      {isChild && (
                                        <span className="bg-amber-100 text-amber-900 font-black text-[9px] px-1.5 py-0.2 rounded-full border border-amber-300">
                                          ልጅ (0-14)
                                        </span>
                                      )}
                                      {m.relationToHead && (
                                        <span className="bg-slate-100 text-slate-700 font-semibold text-[9px] px-1.5 py-0.2 rounded border border-slate-200">
                                          {m.relationToHead}
                                        </span>
                                      )}
                                    </div>
                                    {activeNameMode === 'both' && (
                                      <div className="text-[11px] font-semibold text-indigo-700 mt-0.5">
                                        {transliterateAmharicToEnglish(m.name)}
                                      </div>
                                    )}
                                    {m.profile.linkedSectorRecords.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedProfileMemberId(m.id)}
                                        className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer tabular-nums"
                                      >
                                        <FolderOpen className="w-3 h-3 shrink-0" />
                                        <span>
                                          {m.profile.linkedSectorIds.length} ዘርፍ · {m.profile.linkedSectorRecords.length} መዝገብ
                                        </span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-center font-bold">{m.gender || '-'}</td>
                              <td className="py-2 px-3 text-center font-bold text-slate-800">
                                {m.age !== undefined && m.age !== null && m.age !== '' ? `${m.age} ዓመት` : '-'}
                              </td>
                              <td className="py-2 px-3 text-slate-700">{canonicalizeEducationLevel(m.educationLevel) || '-'}</td>
                              <td className="py-2 px-3 text-slate-700">{canonicalizeOccupation(m.occupation) || '-'}</td>
                              <td className="py-2 px-3">
                                {m.profile.serviceRoles.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {m.profile.serviceRoles.map((sr, rIdx) => (
                                      <span
                                        key={`gr_sr_${m.id}_${rIdx}`}
                                        className="inline-block px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 text-[10px] font-bold"
                                      >
                                        {sr}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">-</span>
                                )}
                              </td>
                              <td className="py-2 px-3">
                                <select
                                  value={m.profile.evangelismStatus}
                                  onChange={(e) =>
                                    handleQuickChangeEvangelismStatus(m, e.target.value as EvangelismMemberStatus)
                                  }
                                  className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer max-w-[155px] ${evMeta.badgeClass}`}
                                  aria-label={`የ${m.name} የወንጌል አገልግሎት ሁኔታ`}
                                >
                                  <option value="paying">{EVANGELISM_MASTER_STATUS_META.paying.am}</option>
                                  <option value="unpaid">{EVANGELISM_MASTER_STATUS_META.unpaid.am}</option>
                                  <option value="discontinued">{EVANGELISM_MASTER_STATUS_META.discontinued.am}</option>
                                  <option value="not_member">{EVANGELISM_MASTER_STATUS_META.not_member.am}</option>
                                </select>
                              </td>
                              <td className="py-2 px-3">
                                {m.profile.spiritualCourses.length > 0 ? (
                                  <div className="flex flex-wrap gap-1">
                                    {m.profile.spiritualCourses.map((sc, cIdx) => (
                                      <span
                                        key={`gr_sc_${m.id}_${cIdx}`}
                                        className="inline-block px-1.5 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200 text-[10px] font-bold"
                                      >
                                        {sc}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">-</span>
                                )}
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1 text-[10px] font-bold">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMemberSpiritualField(m, 'isBaptized')}
                                    title="ጥምቀት (ለመቀየር ይጫኑ)"
                                    className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                                      m.isBaptized === true
                                        ? 'bg-sky-50 text-sky-900 border-sky-300'
                                        : m.isBaptized === false
                                        ? 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                                        : 'bg-white text-slate-400 border-dashed border-slate-300 hover:border-sky-300'
                                    }`}
                                  >
                                    ጥምቀት{m.isBaptized === true ? '✓' : m.isBaptized === false ? '✗' : '?'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMemberSpiritualField(m, 'takesLordsSupper')}
                                    title="የጌታ እራት (ለመቀየር ይጫኑ)"
                                    className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                                      m.takesLordsSupper === true
                                        ? 'bg-rose-50 text-rose-900 border-rose-300'
                                        : m.takesLordsSupper === false
                                        ? 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                                        : 'bg-white text-slate-400 border-dashed border-slate-300 hover:border-rose-300'
                                    }`}
                                  >
                                    እራት{m.takesLordsSupper === true ? '✓' : m.takesLordsSupper === false ? '✗' : '?'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMemberSpiritualField(m, 'paysTithe')}
                                    title="አስራት (ለመቀየር ይጫኑ)"
                                    className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                                      m.paysTithe === true
                                        ? 'bg-amber-50 text-amber-900 border-amber-300'
                                        : m.paysTithe === false
                                        ? 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                                        : 'bg-white text-slate-400 border-dashed border-slate-300 hover:border-amber-300'
                                    }`}
                                  >
                                    አስራት{m.paysTithe === true ? '✓' : m.paysTithe === false ? '✗' : '?'}
                                  </button>
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                {m.isEnrolled ? (
                                  <span
                                    className="inline-flex items-center gap-1 font-bold text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200"
                                    title={`በስም/በኮድ ተገናኝቷል (${m.matchLabel || ''})`}
                                  >
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                    <span>ይማራል ({m.enrolledClass})</span>
                                  </span>
                                ) : isChild ? (
                                  <span className="inline-flex items-center gap-1 font-bold text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                                    <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                                    <span>አይማርም</span>
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">-</span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-slate-700">
                                {m.parentName ? (
                                  <div>
                                    <div>
                                      {activeNameMode === 'en'
                                        ? transliterateAmharicToEnglish(m.parentName)
                                        : m.parentName}
                                    </div>
                                    {activeNameMode === 'both' && (
                                      <div className="text-[10px] font-semibold text-indigo-700">
                                        {transliterateAmharicToEnglish(m.parentName)}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  '-'
                                )}
                              </td>
                              <td className="py-2 px-3 font-mono text-[11px]">
                                {m.phone ? (
                                  <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 hover:underline">
                                    <PhoneCall className="w-3 h-3 text-emerald-600" />
                                    <span>{m.phone}</span>
                                  </a>
                                ) : (
                                  <span className="text-slate-400 italic">-</span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedProfileMemberId(m.id)}
                                    className="px-2 py-1 text-[10px] font-bold bg-blue-50 text-blue-800 hover:bg-blue-100 rounded border border-blue-200 cursor-pointer whitespace-nowrap tabular-nums"
                                    title="የሁሉም ዘርፎች ሙሉ መዝገብ ክፈት"
                                  >
                                    መዝገብ ({m.profile.linkedSectorRecords.length})
                                  </button>
                                  {m.memberCode && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenAddByCodeModal(m.memberCode)}
                                      className="px-2 py-1 text-[10px] font-bold bg-cyan-50 text-cyan-900 hover:bg-cyan-100 rounded border border-cyan-200 cursor-pointer whitespace-nowrap"
                                      title="በዚህ ኮድ አዲስ የቤተሰብ አባል ጨምር"
                                    >
                                      + ቤተሰብ
                                    </button>
                                  )}
                                  <button type="button" onClick={() => handleOpenEditModal(m)} className="p-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer" title="አስተካክል">
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" onClick={() => { if (window.confirm(`"${m.name}" ይሰረዝ?`)) onDeleteMember(m.id); }} className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer" title="ሰርዝ">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      ) : (
        <div ref={membersTableRef} className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-900" />
              <span>
                {officialLoggedInChapel
                  ? `የ${officialLoggedInChapel} አባላት ዝርዝር ሰንጠረዥ`
                  : 'የአባላት ዝርዝር ሰንጠረዥ'} ({filteredMembers.length.toLocaleString('am-ET')} አባላት)
              </span>
            </h3>
            <ExportPhotoButton
              targetRef={membersTableRef}
              fileName={`የአባላት_ዝርዝር_ሰንጠረዥ${officialLoggedInChapel ? `_${officialLoggedInChapel}` : ''}_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3 text-center w-12 font-bold">ተ.ቁ</th>
                  <th className="py-3 px-3 font-bold min-w-[175px]">መለያ ኮድ</th>
                  <th className="py-3 px-4 font-extrabold text-[13pt] text-white min-w-[200px]">አባል/ልጅ ሙሉ ስም</th>
                  <th className="py-3 px-3 font-bold min-w-[130px]">ቻፕል (አጥቢያ)</th>
                  <th className="py-3 px-3 text-center font-bold w-16">ጾታ</th>
                  <th className="py-3 px-3 text-center font-bold w-16">ዕድሜ</th>
                  <th className="py-3 px-3 font-bold min-w-[120px]">የትምህርት ደረጃ</th>
                  <th className="py-3 px-3 font-bold min-w-[110px]">የስራ ዓይነት</th>
                  <th className="py-3 px-3 font-bold min-w-[180px]">የአገልግሎት ድርሻ</th>
                  <th className="py-3 px-3 font-bold min-w-[175px]">የወንጌል አገልግሎት ሁኔታ</th>
                  <th className="py-3 px-3 font-bold min-w-[175px]">የሚማረው መንፈሳዊ ትምህርት</th>
                  <th className="py-3 px-3 font-bold min-w-[155px]">ጥምቀት / እራት / አስራት</th>
                  <th className="py-3 px-3 font-bold min-w-[150px]">የሰንበት ት/ቤት ሁኔታ</th>
                  <th className="py-3 px-3 font-bold min-w-[140px]">የወላጅ/የቤተሰብ መሪ ስም</th>
                  <th className="py-3 px-3 font-bold min-w-[140px]">የወላጅ/አባል ስልክ ቁጥር</th>
                  <th className="py-3 px-3 font-bold min-w-[145px]">የተመዘገበበት ቀን</th>
                  <th className="py-3 px-3 text-center font-bold w-28">እርምጃዎች</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedMembers.length === 0 ? (
                  <tr>
                    <td colSpan={17} className="py-12 text-center text-slate-500">
                      <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                      <p className="font-semibold text-sm">በአጠቃላይ መረጃ ቋቱ የተመዘገበ አባል የለም!</p>
                      <p className="text-xs text-slate-400 mt-1">የ10ሩንም ቻፕል ኤክሴል ፋይል በመጫን መረጃዎችን ያስገቡ።</p>
                    </td>
                  </tr>
                ) : (
                  paginatedMembers.map((m, idx) => {
                    const parsed = parseChildAge(m.age, parseInt(currentYear, 10) || 2018, 'auto');
                    const numAge = parsed.age !== -1 ? parsed.age : parseInt(String(m.age || '0'), 10) || 0;
                    const isChild = numAge >= 0 && numAge <= 14;
                    const globalIdx = (currentPage - 1) * (pageSize === -1 ? 0 : pageSize) + idx + 1;

                    return (
                      <tr key={`master_mem_${m.id}`} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-2.5 px-3 text-center font-bold text-slate-500 bg-slate-50">{globalIdx}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">
                          {m.memberCode ? (
                            <div className="flex flex-col gap-0.5 items-start">
                              <button
                                type="button"
                                onClick={() => handleCopyMemberCode(m.id, m.memberCode!)}
                                className="inline-flex items-center gap-1 font-bold text-indigo-950 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200 hover:bg-indigo-100 transition cursor-pointer whitespace-nowrap"
                                title="ኮዱን ለመቅዳት ይጫኑ"
                              >
                                <span>{m.memberCode}</span>
                                {copiedCodeId === m.id ? (
                                  <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                ) : (
                                  <Copy className="w-3 h-3 text-indigo-400 shrink-0" />
                                )}
                              </button>
                              {m.familyCode && m.familyCode !== m.memberCode && (
                                <span className="text-[10px] font-semibold text-cyan-800 bg-cyan-50 px-1.5 py-0.2 rounded border border-cyan-200 whitespace-nowrap">
                                  ቤተሰብ፦ {m.familyCode}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-[13pt] text-slate-900">
                          <div className="flex items-center gap-2.5">
                            <PersonAvatarBadge
                              name={m.name}
                              gender={m.gender}
                              photoDataUrl={m.photoDataUrl}
                              photoStorageKey={m.photoStorageKey}
                              size="sm"
                            />
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedProfileMemberId(m.id)}
                                  className="text-left hover:text-blue-700 hover:underline cursor-pointer"
                                  title="በሁሉም ዘርፎች ያለውን ሙሉ መረጃ ለማየት ይጫኑ"
                                >
                                  {activeNameMode === 'en' ? transliterateAmharicToEnglish(m.name) : m.name}
                                </button>
                                {isChild && (
                                  <span className="bg-amber-100 text-amber-900 font-black text-[9px] px-2 py-0.5 rounded-full border border-amber-300">
                                    ልጅ (0-14)
                                  </span>
                                )}
                                {m.relationToHead && (
                                  <span className="bg-slate-100 text-slate-700 font-semibold text-[10px] px-1.5 py-0.5 rounded border border-slate-200">
                                    {m.relationToHead}
                                  </span>
                                )}
                              </div>
                              {activeNameMode === 'both' && (
                                <div className="text-[11px] font-semibold text-indigo-700 mt-0.5">
                                  {transliterateAmharicToEnglish(m.name)}
                                </div>
                              )}
                              {m.profile.linkedSectorRecords.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedProfileMemberId(m.id)}
                                  className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer tabular-nums"
                                >
                                  <FolderOpen className="w-3 h-3 shrink-0" />
                                  <span>
                                    {m.profile.linkedSectorIds.length} ዘርፍ · {m.profile.linkedSectorRecords.length} መዝገብ
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-blue-900">{m.chapel || '-'}</td>
                        <td className="py-2.5 px-3 text-center font-bold">{m.gender || '-'}</td>
                        <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                          {m.age !== undefined && m.age !== null && m.age !== '' ? `${m.age} ዓመት` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{canonicalizeEducationLevel(m.educationLevel) || '-'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{canonicalizeOccupation(m.occupation) || '-'}</td>
                        <td className="py-2.5 px-3">
                          {m.profile.serviceRoles.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {m.profile.serviceRoles.map((sr, rIdx) => (
                                <span
                                  key={`tb_sr_${m.id}_${rIdx}`}
                                  className="inline-block px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 text-[10px] font-bold"
                                >
                                  {sr}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={m.profile.evangelismStatus}
                            onChange={(e) =>
                              handleQuickChangeEvangelismStatus(m, e.target.value as EvangelismMemberStatus)
                            }
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer max-w-[165px] ${EVANGELISM_MASTER_STATUS_META[m.profile.evangelismStatus].badgeClass}`}
                            aria-label={`የ${m.name} የወንጌል አገልግሎት ሁኔታ`}
                          >
                            <option value="paying">{EVANGELISM_MASTER_STATUS_META.paying.am}</option>
                            <option value="unpaid">{EVANGELISM_MASTER_STATUS_META.unpaid.am}</option>
                            <option value="discontinued">{EVANGELISM_MASTER_STATUS_META.discontinued.am}</option>
                            <option value="not_member">{EVANGELISM_MASTER_STATUS_META.not_member.am}</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          {m.profile.spiritualCourses.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {m.profile.spiritualCourses.map((sc, cIdx) => (
                                <span
                                  key={`tb_sc_${m.id}_${cIdx}`}
                                  className="inline-block px-1.5 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200 text-[10px] font-bold"
                                >
                                  {sc}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1 text-[10px] font-bold">
                            <button
                              type="button"
                              onClick={() => handleToggleMemberSpiritualField(m, 'isBaptized')}
                              title="ጥምቀት (ለመቀየር ይጫኑ)"
                              className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                                m.isBaptized === true
                                  ? 'bg-sky-50 text-sky-900 border-sky-300'
                                  : m.isBaptized === false
                                  ? 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                                  : 'bg-white text-slate-400 border-dashed border-slate-300 hover:border-sky-300'
                              }`}
                            >
                              ጥምቀት{m.isBaptized === true ? '✓' : m.isBaptized === false ? '✗' : '?'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleMemberSpiritualField(m, 'takesLordsSupper')}
                              title="የጌታ እራት (ለመቀየር ይጫኑ)"
                              className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                                m.takesLordsSupper === true
                                  ? 'bg-rose-50 text-rose-900 border-rose-300'
                                  : m.takesLordsSupper === false
                                  ? 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                                  : 'bg-white text-slate-400 border-dashed border-slate-300 hover:border-rose-300'
                              }`}
                            >
                              እራት{m.takesLordsSupper === true ? '✓' : m.takesLordsSupper === false ? '✗' : '?'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleMemberSpiritualField(m, 'paysTithe')}
                              title="አስራት (ለመቀየር ይጫኑ)"
                              className={`px-1.5 py-0.5 rounded border cursor-pointer transition ${
                                m.paysTithe === true
                                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                                  : m.paysTithe === false
                                  ? 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                                  : 'bg-white text-slate-400 border-dashed border-slate-300 hover:border-amber-300'
                              }`}
                            >
                              አስራት{m.paysTithe === true ? '✓' : m.paysTithe === false ? '✗' : '?'}
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {m.isEnrolled ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[11px] text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200" title={`በስም ተገናኝቷል (${m.matchLabel || ''})`}>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>ይማራል ({m.enrolledClass})</span>
                            </span>
                          ) : isChild ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                              <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>አይማርም</span>
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {m.parentName ? (
                            <div>
                              <div>
                                {activeNameMode === 'en'
                                  ? transliterateAmharicToEnglish(m.parentName)
                                  : m.parentName}
                              </div>
                              {activeNameMode === 'both' && (
                                <div className="text-[10px] font-semibold text-indigo-700">
                                  {transliterateAmharicToEnglish(m.parentName)}
                                </div>
                              )}
                            </div>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">
                          {m.phone ? (
                            <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 hover:underline">
                              <PhoneCall className="w-3 h-3 text-emerald-600" />
                              <span>{m.phone}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400 italic">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {m.registeredDate ? <DualDateBadge value={m.registeredDate} mode="stacked" /> : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedProfileMemberId(m.id)}
                              className="px-2 py-1 text-[10px] font-bold bg-blue-50 text-blue-800 hover:bg-blue-100 rounded-lg border border-blue-200 transition cursor-pointer whitespace-nowrap tabular-nums"
                              title="የሁሉም ዘርፎች ሙሉ መዝገብ ክፈት"
                            >
                              መዝገብ ({m.profile.linkedSectorRecords.length})
                            </button>
                            {m.memberCode && (
                              <button
                                type="button"
                                onClick={() => handleOpenAddByCodeModal(m.memberCode)}
                                className="px-2 py-1 text-[10px] font-bold bg-cyan-50 text-cyan-900 hover:bg-cyan-100 rounded-lg border border-cyan-200 transition cursor-pointer whitespace-nowrap"
                                title="በዚህ ኮድ አዲስ የቤተሰብ አባል ጨምር"
                              >
                                + ቤተሰብ
                              </button>
                            )}
                            <button type="button" onClick={() => handleOpenEditModal(m)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer" title="አስተካክል">
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => { if (window.confirm(`"${m.name}" ይሰረዝ?`)) onDeleteMember(m.id); }} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer" title="ሰርዝ">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* High-Performance Pagination Controls */}
          {filteredMembers.length > 0 && (
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <span>የገጽ መጠን፦</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold focus:ring-2 focus:ring-blue-600"
                >
                  <option value={50}>50 አባላት በገጽ</option>
                  <option value={100}>100 አባላት በገጽ</option>
                  <option value={250}>250 አባላት በገጽ</option>
                  <option value={-1}>ሁሉንም አሳይ ({filteredMembers.length})</option>
                </select>
                <span className="text-slate-500">
                  (ከ {((currentPage - 1) * (pageSize === -1 ? 0 : pageSize) + 1).toLocaleString('am-ET')} እስከ{' '}
                  {Math.min(currentPage * (pageSize === -1 ? filteredMembers.length : pageSize), filteredMembers.length).toLocaleString('am-ET')} ከ{' '}
                  {filteredMembers.length.toLocaleString('am-ET')} አባላት)
                </span>
              </div>

              {pageSize !== -1 && totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none transition"
                    title="የቀድሞ ገጽ"
                  >
                    <ChevronLeft className="w-4 h-4 text-slate-700" />
                  </button>

                  <span className="px-3 py-1 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800">
                    ገጽ {currentPage} ከ {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none transition"
                    title="ቀጣይ ገጽ"
                  >
                    <ChevronRight className="w-4 h-4 text-slate-700" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Member Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                {addMode === 'by_code' && !editingMember ? (
                  <KeyRound className="w-5 h-5 text-cyan-700" />
                ) : (
                  <UserPlus className="w-5 h-5 text-blue-900" />
                )}
                <span>
                  {editingMember
                    ? 'የአባል መረጃ ማስተካከያ'
                    : addMode === 'by_code'
                    ? 'በነባር ኮድ አዲስ የቤተሰብ አባል መጨመሪያ'
                    : 'አዲስ አባል መመዝገቢያ (ቀጣይ ኮድ በራሱ ይሰጠዋል)'}
                </span>
              </h3>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!editingMember && (
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl mt-3 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setAddMode('new')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    addMode === 'new'
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🆕 አዲስ / 1 ሰው ቤተሰብ (ራሱን ኮድ)
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('by_code')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    addMode === 'by_code'
                      ? 'bg-cyan-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🔑 በነባር ኮድ የቤተሰብ አባል
                </button>
              </div>
            )}

            <form onSubmit={handleSaveMember} className="space-y-3.5 mt-4">
              {/* Lookup existing member by Code when in 'by_code' mode */}
              {!editingMember && addMode === 'by_code' && (
                <div className="bg-cyan-50/70 border border-cyan-200 rounded-xl p-3.5 space-y-2.5">
                  <label className="block text-xs font-extrabold text-cyan-950">
                    1) የነባር አባል/ቤተሰብ ኮድ ወይም ስም ያስገቡ *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {!officialLoggedInChapel && (
                      <select
                        value={lookupChapelHint}
                        onChange={(e) => {
                          const ch = e.target.value;
                          setLookupChapelHint(ch);
                          if (lookupCodeInput.trim()) {
                            const found = findAllMatchingMembersByCode(
                              effectiveMembers,
                              lookupCodeInput,
                              ch || undefined
                            );
                            if (found.length === 1) applyMatchedFamilyToForm(found[0]);
                          }
                        }}
                        className="w-full px-2.5 py-2 text-xs border border-cyan-300 rounded-xl bg-white font-bold"
                      >
                        <option value="">ሁሉም ቻፕሎች (ራስ-ሰር ፍለጋ)</option>
                        {DEFAULT_CHAPELS.map((ch) => (
                          <option key={`lkp_ch_${ch}`} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className={`relative ${officialLoggedInChapel ? 'sm:col-span-2' : ''}`}>
                      <Hash className="w-4 h-4 text-cyan-700 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="ምሳሌ፦ ብከቃሕቤክኤልሻዳይ 0513 ወይም 0513"
                        value={lookupCodeInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLookupCodeInput(val);
                          const matches = findAllMatchingMembersByCode(
                            effectiveMembers,
                            val,
                            activeLookupChapelScope
                          );
                          if (matches.length === 1) {
                            applyMatchedFamilyToForm(matches[0]);
                          }
                        }}
                        className="w-full pl-9 pr-8 py-2 text-xs border border-cyan-300 rounded-xl font-mono font-bold bg-white focus:outline-none focus:ring-2 focus:ring-cyan-600"
                      />
                      {lookupCodeInput && (
                        <button
                          type="button"
                          onClick={() => setLookupCodeInput('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Multi-chapel disambiguation when typing short "0513" matches >1 chapel */}
                  {matchedAllCodeMembers.length > 1 && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 space-y-1.5">
                      <p className="text-[11px] font-extrabold text-amber-950">
                        ይህ ቁጥር ({lookupCodeInput.trim()}) በ{matchedAllCodeMembers.length} ቻፕሎች ተገኝቷል — የሚፈልጉትን ቻፕል/ቤተሰብ ይምረጡ፦
                      </p>
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {matchedAllCodeMembers.map((mc) => (
                          <button
                            key={`multi_mc_${mc.id}`}
                            type="button"
                            onClick={() => {
                              setLookupChapelHint(mapToOfficialChapel(mc.chapel || ''));
                              setLookupCodeInput(mc.memberCode || '');
                              applyMatchedFamilyToForm(mc);
                            }}
                            className="w-full text-left px-2.5 py-1.5 bg-white hover:bg-cyan-50 border border-amber-200 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <span className="font-bold text-slate-900">{mc.name}</span>
                              <span className="ml-1.5 text-[10px] font-bold text-blue-800">({mc.chapel})</span>
                            </div>
                            <span className="font-mono text-[11px] font-bold text-indigo-900 shrink-0">{mc.memberCode}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {codeLookupSuggestions.length > 0 && (
                    <div className="bg-white border border-cyan-200 rounded-lg divide-y divide-slate-100 max-h-40 overflow-y-auto">
                      {codeLookupSuggestions.map((s) => (
                        <button
                          key={`sug_${s.id}`}
                          type="button"
                          onClick={() => {
                            if (!officialLoggedInChapel) {
                              setLookupChapelHint(mapToOfficialChapel(s.chapel || ''));
                            }
                            setLookupCodeInput(s.memberCode || '');
                            applyMatchedFamilyToForm(s);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-cyan-50 text-xs flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="break-words leading-snug">
                            <span className="font-bold text-slate-900">{s.name}</span>
                            <span className="ml-1.5 text-[10px] text-slate-500">({s.chapel})</span>
                          </div>
                          <span className="font-mono text-[11px] font-bold text-indigo-800 shrink-0">{s.memberCode}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedCodeMember ? (
                    <div className="bg-white border border-emerald-300 rounded-xl p-3 space-y-1.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ቤተሰቡ ተገኝቷል!
                        </span>
                        <span className="font-mono text-[11px] font-extrabold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {matchedCodeMember.memberCode}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900">
                        መሪ/ነባር አባል፦ {matchedCodeMember.name}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        ቻፕል፦ <strong>{mapToOfficialChapel(matchedCodeMember.chapel || '')}</strong>
                        {matchedCodeMember.phone ? ` | ስልክ፦ ${matchedCodeMember.phone}` : ''}
                      </p>
                      {matchedFamilyMembers.length > 0 && (
                        <div className="text-[10px] text-cyan-900 font-semibold pt-1.5 border-t border-slate-100 space-y-0.5">
                          <div>በዚህ ቤተሰብ ውስጥ የተመዘገቡ አባላት ({matchedFamilyMembers.length})፦</div>
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {matchedFamilyMembers.slice(0, 6).map((fm) => (
                              <span
                                key={`mfm_${fm.id}`}
                                className="inline-flex items-center gap-1 bg-cyan-50 border border-cyan-200 rounded px-1.5 py-0.5 text-[10px] text-slate-800"
                              >
                                <span className="font-bold">{fm.name}</span>
                                <span className="font-mono text-indigo-900">({fm.memberCode})</span>
                              </span>
                            ))}
                            {matchedFamilyMembers.length > 6 && (
                              <span className="text-slate-500">+{matchedFamilyMembers.length - 6} ሌሎች</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : lookupCodeInput.trim() && matchedAllCodeMembers.length === 0 ? (
                    <p className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>ይህ ኮድ/ስም አልተገኘም! እባክዎ ትክክለኛውን የቻፕል ኮድ (ምሳሌ፦ ብከቃሕቤክኤልሻዳይ 0513 ወይም 0513) ያስገቡ።</span>
                    </p>
                  ) : !matchedAllCodeMembers.length ? (
                    <p className="text-[11px] text-cyan-900">
                      ነባሩን ኮድ (ምሳሌ፦ ብከቃሕቤክኤልሻዳይ 0513 ወይም 0513) ወይም የአባሉን ስም ሲያስገቡ ቻፕሉና መሪው በራሱ ይሞላል፤ ለባለቤት/ልጅም በቅደም ተከተል (0513/1፣ 0513/2 ...) ንዑስ ኮድ ይሰጠዋል።
                    </p>
                  ) : null}
                </div>
              )}

              {/* Edit Member: Link existing member to a family base code (e.g. 0514 -> 0513/1) */}
              {editingMember && (
                <div className="bg-cyan-50/70 border border-cyan-200 rounded-xl p-3 space-y-2">
                  <label className="block text-xs font-extrabold text-cyan-950">
                    ከነባር ቤተሰብ ኮድ ጋር አያይዝ / ንዑስ ኮድ ስጥ (አማራጭ)
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-cyan-700 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="ምሳሌ፦ 0513 ወይም ብከቃሕቤክኤልሻዳይ 0513"
                      value={formFamilyCode}
                      onChange={(e) => setFormFamilyCode(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 text-xs border border-cyan-300 rounded-xl font-mono font-bold bg-white focus:outline-none focus:ring-2 focus:ring-cyan-600"
                    />
                    {formFamilyCode && (
                      <button
                        type="button"
                        onClick={() => setFormFamilyCode('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="የቤተሰብ ኮድ አጽዳ"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {editMatchedFamilyHead && (
                    <div className="text-[11px] bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-emerald-900 font-bold break-words leading-snug">
                        ✓ የቤተሰብ መሪ፦ {editMatchedFamilyHead.name}
                      </span>
                      <span className="font-mono font-bold text-indigo-900 shrink-0">
                        {editMatchedFamilyHead.memberCode}
                      </span>
                    </div>
                  )}
                  <p className="text-[10px] text-cyan-900">
                    ነባሩን የቤተሰብ መሪ ኮድ (ለምሳሌ 0513) እዚህ ሲያስገቡ 0513/1፣ 0513/2 ይሆናል። በቤተሰብ ደረጃ 1 ሰው ብቻ ከሆነ ግን የቤተሰብ ኮዱን ያጽዱና ራሱን የቻለ ኮድ እንዲሰጠው ያድርጉ።
                  </p>
                  {editHasExistingFamilyLinkOrSubCode && formFamilyCode.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormFamilyCode('');
                        setFormRelation('ብቸኛ (1 ሰው ቤተሰብ)');
                      }}
                      className="text-[11px] font-bold bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    >
                      ↳ ከሌላ ቤተሰብ ነጥልና ራሱን የቻለ (1 ሰው) ኮድ ስጠው
                    </button>
                  )}
                </div>
              )}

              {/* Auto-generated Code Preview Badge */}
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold text-indigo-950">
                  {editingMember
                    ? editWillUnlinkToStandalone
                      ? 'ራሱን ችሎ (1 ሰው) የሚሰጠው አዲስ ኮድ፦'
                      : editWillReassignSubCode
                      ? 'ከተያያዘ በኋላ የሚሰጠው አዲስ ኮድ፦'
                      : 'የተመደበ መለያ ኮድ፦'
                    : 'ሲመዘገብ በራሱ የሚሰጠው ቀጣይ ኮድ፦'}
                </div>
                <span className="font-mono text-xs font-black text-indigo-900 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs">
                  {nextAutoCodePreview}
                </span>
              </div>

              <PersonPhotoField
                storagePrefix="member"
                personId={editingMember?.id || formName || 'new'}
                name={formName}
                value={formPhoto}
                onChange={setFormPhoto}
                labelAm="የአባሉ ፎቶ (Profile Photo)"
                labelEn="Member Photo"
              />

              <div className="relative">
                <label className="block text-xs font-bold text-slate-700 mb-1">ሙሉ ስም *</label>
                {(() => {
                  const nameMatches = (() => {
                    if (editingMember || !showNameSuggestions) return [] as ChurchMember[];
                    const q = normalizeAmharicSearchText(formName);
                    const pool = officialLoggedInChapel
                      ? effectiveMembers.filter(
                          (m) => mapToOfficialChapel(m.chapel || '') === officialLoggedInChapel
                        )
                      : effectiveMembers;
                    if (!q) return pool.slice(0, 12);
                    const hits: ChurchMember[] = [];
                    for (let i = 0; i < pool.length; i++) {
                      const m = pool[i];
                      const norm = normalizeAmharicSearchText(
                        `${m.name} ${m.memberCode || ''} ${m.phone || ''}`
                      );
                      if (norm.includes(q)) {
                        hits.push(m);
                        if (hits.length >= 15) break;
                      }
                    }
                    return hits;
                  })();

                  const isOpen = !editingMember && showNameSuggestions && nameMatches.length > 0;

                  return (
                    <>
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        value={formName}
                        placeholder="ስም ይጻፉ (ከነባር ቋት ለመምረጥም ይችላሉ)..."
                        onFocus={() => {
                          if (!editingMember) {
                            setShowNameSuggestions(true);
                            setNameSuggestionIdx(0);
                          }
                        }}
                        onBlur={() => {
                          window.setTimeout(() => setShowNameSuggestions(false), 120);
                        }}
                        onChange={(e) => {
                          setFormName(e.target.value);
                          setShowNameSuggestions(true);
                          setNameSuggestionIdx(0);
                        }}
                        onKeyDown={(e) => {
                          if (!isOpen) return;
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setNameSuggestionIdx((p) => (p + 1) % nameMatches.length);
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setNameSuggestionIdx(
                              (p) => (p - 1 + nameMatches.length) % nameMatches.length
                            );
                          } else if (e.key === 'Enter') {
                            const picked = nameMatches[nameSuggestionIdx];
                            if (picked) {
                              e.preventDefault();
                              setShowNameSuggestions(false);
                              handleOpenEditModal(picked);
                            }
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setShowNameSuggestions(false);
                          }
                        }}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 font-bold"
                      />
                      {isOpen && (
                        <div className="absolute left-0 right-0 mt-1 z-50 bg-white border border-blue-300 rounded-xl shadow-xl max-h-52 overflow-y-auto py-1 text-xs">
                          <div className="px-2.5 py-1 text-[10px] font-extrabold text-blue-800 bg-blue-50 border-b border-blue-100 sticky top-0">
                            ከአባላት መረጃ ቋት የተገኙ ስሞች ({nameMatches.length}) — ↑↓ Enter
                          </div>
                          {nameMatches.map((m, idx) => (
                            <button
                              key={`cm_name_sug_${m.id}_${idx}`}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setShowNameSuggestions(false);
                                handleOpenEditModal(m);
                              }}
                              onMouseEnter={() => setNameSuggestionIdx(idx)}
                              className={`w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 cursor-pointer ${
                                idx === nameSuggestionIdx
                                  ? 'bg-blue-100 text-blue-950'
                                  : 'hover:bg-slate-50 text-slate-800'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-extrabold truncate">{m.name}</div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {mapToOfficialChapel(m.chapel || '')}
                                  {m.phone ? ` · ${m.phone}` : ''}
                                </div>
                              </div>
                              {m.memberCode && (
                                <span className="font-mono text-[10px] font-bold text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded shrink-0">
                                  {m.memberCode}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
                {formName.trim() && (
                  <p className="mt-1 text-[11px] font-semibold text-indigo-800 bg-indigo-50/70 border border-indigo-200/70 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>
                      በእንግሊዝኛ (ቀጥታ)፦ <strong>{transliterateAmharicToEnglish(formName)}</strong>
                    </span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ጾታ *</label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="ወ">ወንድ</option>
                    <option value="ሴ">ሴት</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ዕድሜ *</label>
                  <input
                    type="number"
                    required
                    value={formAge}
                    onChange={(e) => setFormAge(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ቻፕል (አጥቢያ) *</label>
                  <select
                    value={activeTargetChapelForForm}
                    disabled={Boolean(officialLoggedInChapel) || (!editingMember && addMode === 'by_code' && Boolean(matchedCodeMember))}
                    onChange={(e) => {
                      if (!officialLoggedInChapel) setFormChapel(e.target.value);
                    }}
                    className={`w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-bold ${
                      officialLoggedInChapel || (!editingMember && addMode === 'by_code' && matchedCodeMember)
                        ? 'bg-slate-100 text-slate-600 cursor-not-allowed'
                        : ''
                    }`}
                  >
                    {(officialLoggedInChapel ? [officialLoggedInChapel] : DEFAULT_CHAPELS).map((ch) => (
                      <option key={`m_ch_${ch}`} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">በቤተሰቡ ውስጥ ያለው ዝምድና</label>
                  <select
                    value={formRelation}
                    onChange={(e) => setFormRelation(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-bold bg-white"
                  >
                    <option value="">ይምረጡ (አማራጭ)</option>
                    <option value="ብቸኛ (1 ሰው ቤተሰብ)">ብቸኛ (1 ሰው ቤተሰብ)</option>
                    <option value="የቤተሰብ መሪ">የቤተሰብ መሪ</option>
                    <option value="ባለቤት / ሚስት">ባለቤት / ሚስት</option>
                    <option value="ልጅ">ልጅ</option>
                    <option value="እናት / አባት">እናት / አባት</option>
                    <option value="ወንድም / እህት">ወንድም / እህት</option>
                    <option value="ሌላ የቤተሰብ አባል">ሌላ የቤተሰብ አባል</option>
                  </select>
                </div>
              </div>

              {formGender === 'ሴ' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    የሴቶች የቤተሰብ/የጋብቻ ምድብ (የሴቶች ቋት)
                  </label>
                  <select
                    value={formWomenCategory}
                    onChange={(e) =>
                      setFormWomenCategory(e.target.value as 'auto' | 'married' | 'female_head' | 'other')
                    }
                    className="w-full px-3 py-2 text-xs border border-rose-200 rounded-xl font-bold bg-rose-50/40 text-slate-800"
                  >
                    <option value="auto">በራስ-ሰር ከቤተሰብ ኮድ/ዝምድና ይለይ</option>
                    <option value="married">ባለትዳር የሆነች ሴት</option>
                    <option value="female_head">ራሷ የቤቱ አባወራ የሆነች ሴት</option>
                    <option value="other">ሌላ / ያላገባች</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">የወላጅ/የቤተሰብ መሪ ስም</label>
                <input
                  type="text"
                  value={formParent}
                  onChange={(e) => setFormParent(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
                {formParent.trim() && (
                  <p className="mt-1 text-[10px] font-semibold text-indigo-700">
                    English: {transliterateAmharicToEnglish(formParent)}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">የወላጅ/አባል ስልክ ቁጥር</label>
                  <input
                    type="text"
                    placeholder="0911223344"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">መኖሪያ ቀበሌ/መንደር</label>
                  <input
                    type="text"
                    placeholder="ቀበሌ 01..."
                    value={formResidence}
                    onChange={(e) => setFormResidence(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">የተመዘገበበት ቀን (ከሰኞ–እሁድ)</label>
                <DualDateInput value={formRegisteredDate} onChange={setFormRegisteredDate} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">የትምህርት ደረጃ</label>
                  <input
                    type="text"
                    list="church-education-suggestions"
                    value={formEducationLevel}
                    onChange={(e) => setFormEducationLevel(e.target.value)}
                    placeholder="ምሳሌ፦ ዲግሪ፣ 10ኛ ክፍል..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                  <datalist id="church-education-suggestions">
                    {SUGGESTED_EDUCATION_LEVELS.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">የስራ ዓይነት</label>
                  <input
                    type="text"
                    list="church-occupation-suggestions"
                    value={formOccupation}
                    onChange={(e) => setFormOccupation(e.target.value)}
                    placeholder="ምሳሌ፦ ነጋዴ፣ ተማሪ፣ ገበሬ..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                  <datalist id="church-occupation-suggestions">
                    {SUGGESTED_OCCUPATIONS.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Spiritual Participation Fields (Baptism, Lord's Supper, Tithe) */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <p className="text-[11px] font-extrabold text-slate-800">
                  መንፈሳዊ ተሳትፎ (ጥምቀት · የጌታ እራት · አስራት)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">የተጠመቀ/ች?</label>
                    <select
                      value={formIsBaptized}
                      onChange={(e) => setFormIsBaptized(e.target.value as 'yes' | 'no' | 'unknown')}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-bold text-slate-800"
                    >
                      <option value="unknown">ያልተገለጸ</option>
                      <option value="yes">አዎ (ተጠምቋል/ለች)</option>
                      <option value="no">አይ (አልተጠመቀም)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">የጌታ እራት ይካፈላል?</label>
                    <select
                      value={formTakesLordsSupper}
                      onChange={(e) => setFormTakesLordsSupper(e.target.value as 'yes' | 'no' | 'unknown')}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-bold text-slate-800"
                    >
                      <option value="unknown">ያልተገለጸ</option>
                      <option value="yes">አዎ (ይካፈላል/ትካፈላለች)</option>
                      <option value="no">አይ (አይካፈልም)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">አስራት ይከፍላል?</label>
                    <select
                      value={formPaysTithe}
                      onChange={(e) => setFormPaysTithe(e.target.value as 'yes' | 'no' | 'unknown')}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-bold text-slate-800"
                    >
                      <option value="unknown">ያልተገለጸ</option>
                      <option value="yes">አዎ (ይከፍላል/ትከፍላለች)</option>
                      <option value="no">አይ (አይከፍልም)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Evangelism Ministry Status */}
              <div className="bg-rose-50/50 border border-rose-200 rounded-xl p-3 space-y-2">
                <label className="block text-xs font-extrabold text-rose-950">
                  የወንጌል አገልግሎት አባልነትና የክፍያ ሁኔታ
                </label>
                <select
                  value={formEvangelismStatus}
                  onChange={(e) => setFormEvangelismStatus(e.target.value as EvangelismMemberStatus)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-rose-200 rounded-xl bg-white font-bold text-slate-900"
                >
                  <option value="not_member">{EVANGELISM_MASTER_STATUS_META.not_member.am}</option>
                  <option value="paying">{EVANGELISM_MASTER_STATUS_META.paying.am}</option>
                  <option value="unpaid">{EVANGELISM_MASTER_STATUS_META.unpaid.am}</option>
                  <option value="discontinued">{EVANGELISM_MASTER_STATUS_META.discontinued.am}</option>
                </select>
              </div>

              {/* Service Roles (የአገልግሎት ድርሻ) */}
              <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3 space-y-2">
                <label className="block text-xs font-extrabold text-indigo-950">
                  የአገልግሎት ድርሻ (መሪዎች / መዘምራን ህብረት / የመዝሙር መሪዎች ህብረት / ሌላም)
                </label>
                {editingMember && (memberMinistryProfileMap.get(editingMember.id)?.autoServiceRoles.length || 0) > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pb-1.5 border-b border-indigo-200/60">
                    <span className="text-[10px] font-bold text-indigo-800 mr-1">ከዘርፎች በራስ-ሰር የተገኘ፦</span>
                    {memberMinistryProfileMap.get(editingMember.id)?.autoServiceRoles.map((ar, idx) => (
                      <span
                        key={`ar_${idx}`}
                        className="px-2 py-0.5 rounded bg-white border border-indigo-200 text-[10px] font-bold text-indigo-900"
                      >
                        ✓ {ar}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_SERVICE_ROLES.map((roleOpt) => {
                    const active = formServiceRoles.includes(roleOpt);
                    return (
                      <button
                        key={`opt_sr_${roleOpt}`}
                        type="button"
                        onClick={() => handleToggleFormRole(roleOpt)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-indigo-900 text-white border-indigo-900'
                            : 'bg-white text-slate-700 border-indigo-200 hover:bg-indigo-100/70'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {roleOpt}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={formCustomRoleInput}
                    onChange={(e) => setFormCustomRoleInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomRole();
                      }
                    }}
                    placeholder="ሌላ የአገልግሎት ድርሻ ይጻፉ..."
                    className="flex-1 px-2.5 py-1.5 text-base sm:text-xs border border-indigo-200 rounded-lg bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomRole}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-900 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ጨምር</span>
                  </button>
                </div>
                {formServiceRoles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {formServiceRoles.map((sr) => (
                      <span
                        key={`sel_sr_${sr}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-900 text-white text-[10px] font-bold"
                      >
                        <span>{sr}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleFormRole(sr)}
                          className="hover:text-amber-300 cursor-pointer"
                          aria-label={`አስወግድ ${sr}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Enrolled Spiritual Education Courses */}
              <div className="bg-teal-50/60 border border-teal-200 rounded-xl p-3 space-y-2">
                <label className="block text-xs font-extrabold text-teal-950">
                  በቤተክርስቲያኒቱ በመማር ላይ ያለ መንፈሳዊ ትምህርት
                </label>
                {editingMember && (memberMinistryProfileMap.get(editingMember.id)?.autoSpiritualCourses.length || 0) > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pb-1.5 border-b border-teal-200/60">
                    <span className="text-[10px] font-bold text-teal-800 mr-1">ከት/ቤቶች/ቡድኖች የተገኘ፦</span>
                    {memberMinistryProfileMap.get(editingMember.id)?.autoSpiritualCourses.map((ac, idx) => (
                      <span
                        key={`ac_${idx}`}
                        className="px-2 py-0.5 rounded bg-white border border-teal-200 text-[10px] font-bold text-teal-900"
                      >
                        ✓ {ac}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_SPIRITUAL_COURSES.map((courseOpt) => {
                    const active = formSpiritualCourses.includes(courseOpt);
                    return (
                      <button
                        key={`opt_sc_${courseOpt}`}
                        type="button"
                        onClick={() => handleToggleFormCourse(courseOpt)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-teal-800 text-white border-teal-800'
                            : 'bg-white text-slate-700 border-teal-200 hover:bg-teal-100/70'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {courseOpt}
                      </button>
                    );
                  })}
                </div>
                {formSpiritualCourses.some((sc) => sc.includes('መቅህማ')) && (
                  <div className="bg-white/90 border border-teal-200 rounded-lg p-2 space-y-1.5">
                    <label className="block text-[11px] font-extrabold text-teal-950">
                      የመቅህማ ጥናት ዓይነት (የተለያየ ዓይነት ትምህርቶች ስላሉ እዚህ ይጻፉ)፦
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={formMekhmaTypeInput}
                        onChange={(e) => setFormMekhmaTypeInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMekhmaCourseType();
                          }
                        }}
                        placeholder="ለምሳሌ፦ ደረጃ 1፣ አዲስ ኪዳን፣ የእምነት መሠረት..."
                        className="flex-1 px-2.5 py-1.5 text-base sm:text-xs border border-teal-200 rounded-lg bg-teal-50/40 focus:bg-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddMekhmaCourseType}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>ዓይነት ጨምር</span>
                      </button>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={formCustomCourseInput}
                    onChange={(e) => setFormCustomCourseInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomCourse();
                      }
                    }}
                    placeholder="ሌላ መንፈሳዊ ትምህርት ይጻፉ..."
                    className="flex-1 px-2.5 py-1.5 text-base sm:text-xs border border-teal-200 rounded-lg bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomCourse}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ጨምር</span>
                  </button>
                </div>
                {formSpiritualCourses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {formSpiritualCourses.map((sc) => (
                      <span
                        key={`sel_sc_${sc}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-teal-800 text-white text-[10px] font-bold"
                      >
                        <span>{sc}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleFormCourse(sc)}
                          className="hover:text-amber-300 cursor-pointer"
                          aria-label={`አስወግድ ${sc}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  ሰርዝ
                </button>
                <button
                  type="submit"
                  disabled={!editingMember && addMode === 'by_code' && !matchedCodeMember}
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-900 hover:bg-blue-800 disabled:opacity-50 disabled:pointer-events-none rounded-xl shadow-md cursor-pointer"
                >
                  {editingMember ? 'ለውጡን አስቀምጥ' : 'መዝግብና ኮድ ስጥ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Name Cross-Reference Modal (Pure Name/Code Matching with Sunday School, Regardless of Age Differences) */}
      <NameCrossReferenceModal
        isOpen={isNameCompareModalOpen}
        onClose={() => setIsNameCompareModalOpen(false)}
        title={
          officialLoggedInChapel
            ? `${officialLoggedInChapel} እና የሰንበት ትምህርት ቤት የስም ማስተያያ ሰንጠረዥ`
            : 'አጠቃላይ የቤተክርስቲያን መዝገብ እና የሰንበት ትምህርት ቤት የስም ማስተያያ ሰንጠረዥ'
        }
        sourceLabel={officialLoggedInChapel ? `${officialLoggedInChapel} መዝገብ` : 'የቤተክርስቲያን አጠቃላይ መዝገብ'}
        churchItems={effectiveMembers}
        studentsByClass={studentsByClass}
        classList={classList}
        chapelList={chapelStats.chapels}
        defaultAgeScope="children_0_14"
      />

      {currentUserRole === 'admin' && onBulkIncrementAges && (
        <AnnualAgeIncrementModal
          isOpen={isAgeModalOpen}
          onClose={() => setIsAgeModalOpen(false)}
          currentYear={currentYear}
          ageReferenceYear={ageReferenceYear}
          totalMembersCount={churchMembers.length}
          totalChildrenCount={churchChildren.length}
          onApplyBulkIncrement={onBulkIncrementAges}
        />
      )}

      {selectedProfileMemberId !== null && (
        <MemberUnifiedProfileModal
          member={effectiveMembers.find((em) => em.id === selectedProfileMemberId) || null}
          profile={memberMinistryProfileMap.get(selectedProfileMemberId)}
          onClose={() => setSelectedProfileMemberId(null)}
          onEditMember={(memberToEdit) => handleOpenEditModal(memberToEdit)}
        />
      )}

      <DuplicateChurchMembersModal
        isOpen={isDuplicatesModalOpen}
        onClose={() => setIsDuplicatesModalOpen(false)}
        members={effectiveMembers}
        scopedChapel={officialLoggedInChapel}
        dismissedSignatures={dismissedDuplicateSigs}
        onDismissGroup={handleDismissDuplicateGroup}
        onRestoreDismissed={handleRestoreDismissedDuplicates}
        onResolveDuplicates={onResolveDuplicateMembers}
        onDeleteSingleMember={(id) => onDeleteMember(id)}
        onEditMember={(memberToEdit) => {
          setIsDuplicatesModalOpen(false);
          handleOpenEditModal(memberToEdit);
        }}
        onViewMemberProfile={(memberId) => setSelectedProfileMemberId(memberId)}
        headConflictCount={headConflictReport.totalCount}
        onOpenHeadConflicts={() => {
          setIsDuplicatesModalOpen(false);
          setIsHeadConflictsModalOpen(true);
        }}
      />

      <HeadHouseholdConflictsModal
        isOpen={isHeadConflictsModalOpen}
        onClose={() => setIsHeadConflictsModalOpen(false)}
        churchMembers={effectiveMembers}
        churchChildren={churchChildren}
        currentYearNum={parseInt(currentYear, 10) || 2019}
        scopedChapel={officialLoggedInChapel}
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
        onUpdateMember={onUpdateMember}
        onDeleteSingleMember={(id) => onDeleteMember(id)}
      />

      {/* Safe Clear Previous Database Confirmation Modal */}
      {isClearDbModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-church-db-title"
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-rose-50/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-700 shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 id="clear-church-db-title" className="text-sm font-extrabold text-slate-900 truncate">
                    የቀድሞ የቤተክርስቲያን መረጃ ቋት ማጽጃ
                  </h3>
                  <p className="text-[11px] text-slate-600 truncate">
                    {officialLoggedInChapel
                      ? `የ${officialLoggedInChapel} መዝገብ ብቻ ይጸዳል`
                      : 'የ10ሩም ቻፕሎች አጠቃላይ መረጃ ቋት ይጸዳል'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsClearDbModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer shrink-0"
                aria-label="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5 space-y-1.5">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-800 space-y-1">
                    <p className="font-extrabold text-rose-900">
                      {officialLoggedInChapel
                        ? `በ${officialLoggedInChapel} ውስጥ ያሉ ${effectiveMembers.length.toLocaleString()} አባላት ሙሉ በሙሉ ይሰረዛሉ።`
                        : `በቤተክርስቲያኒቱ ቋት ውስጥ ያሉ ${effectiveMembers.length.toLocaleString()} አባላት ሙሉ በሙሉ ይሰረዛሉ።`}
                    </p>
                    <p className="text-slate-600 leading-relaxed">
                      አዲስ ወይም የታደሰ የኤክሴል/JSON ፋይል ከመጫንዎ በፊት የቀድሞውን ቋት ባዶ ማድረግ ይችላሉ። ከማጽዳትዎ በፊት የኤክሴል ባክአፕ ማውረድ ይመከራል።
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-500 font-semibold">የሚጸዱ አባላት</div>
                  <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                    {effectiveMembers.length.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-500 font-semibold">የ0–14 ልጆች ቋት</div>
                  <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                    {scopedChildrenCount.toLocaleString()}
                  </div>
                </div>
              </div>

              {onClearChurchChildren && scopedChildrenCount > 0 && (
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs text-slate-800 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoClearChildrenOnReset}
                    onChange={(e) => setAlsoClearChildrenOnReset(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <span>
                    <span className="font-bold block">
                      የ0–14 ዕድሜ ልጆች ቋትንም (<span className="tabular-nums">{scopedChildrenCount.toLocaleString()}</span> ልጆች) አብሮ አጽዳ
                    </span>
                    <span className="text-[11px] text-slate-500">
                      ካልተመረጠ የልጆች ቋት ነባር መረጃ እንደተጠበቀ ይቆያል።
                    </span>
                  </span>
                </label>
              )}

              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-slate-700">
                  ከመሰረዝዎ በፊት ነባሩን መረጃ ያስቀምጡ፦
                </span>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ባክአፕ አውርድ</span>
                </button>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsClearDbModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200/70 rounded-xl cursor-pointer whitespace-nowrap"
              >
                ሰርዝ
              </button>
              <button
                type="button"
                onClick={() => handleConfirmClearDatabase(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>አጽድቶ አዲስ ፋይል ጫን</span>
              </button>
              <button
                type="button"
                onClick={() => handleConfirmClearDatabase(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>አረጋግጥና አጽዳ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refresh & Reload File Confirmation Modal (Excel / CSV / JSON) */}
      {pendingImportBatch && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reload-church-file-title"
        >
          <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 id="reload-church-file-title" className="text-sm font-extrabold text-slate-900 truncate">
                    የቤተክርስቲያን መረጃ ቋት ፋይል ማደሻና መጫኛ
                  </h3>
                  <p className="text-[11px] text-slate-600 truncate">
                    ፋይል፦ {pendingImportBatch.fileName} ({pendingImportBatch.fileType === 'json' ? 'JSON' : 'Excel / CSV'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingImportBatch(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer shrink-0"
                aria-label="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <div className="text-[11px] text-slate-500 font-semibold">በፋይሉ የተገኙ አባላት</div>
                  <div className="text-lg font-black text-emerald-700 tabular-nums mt-0.5">
                    {pendingImportBatch.members.length.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <div className="text-[11px] text-slate-500 font-semibold">0–14 ዕድሜ ልጆች</div>
                  <div className="text-lg font-black text-blue-900 tabular-nums mt-0.5">
                    {pendingImportBatch.children.length.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <div className="text-[11px] text-slate-500 font-semibold">ስልክ የተሞላላቸው</div>
                  <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                    {pendingImportBatch.members.filter((m) => Boolean(m.phone)).length.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <div className="text-[11px] text-slate-500 font-semibold">አሁን በቋት ያሉ</div>
                  <div className="text-lg font-black text-slate-700 tabular-nums mt-0.5">
                    {effectiveMembers.length.toLocaleString()}
                  </div>
                </div>
              </div>

              {Object.keys(pendingImportBatch.sheetCounts).length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3 bg-slate-50/50">
                  <div className="text-[11px] font-bold text-slate-600 mb-1.5">
                    በፋይሉ ውስጥ የተነበቡ ሺቶች / ቻፕሎች፦
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-700">
                    {Object.entries(pendingImportBatch.sheetCounts).map(([shName, cnt]) => (
                      <span key={shName} className="inline-flex items-center gap-1">
                        <span className="font-semibold">{shName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-black tabular-nums text-slate-900">{cnt}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {!officialLoggedInChapel && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
                  <span className="font-bold text-slate-700">የፋይሉ መነሻ ዓመት (ዕድሜ ማስተካከያ)፦</span>
                  <select
                    value={excelBaselineYear}
                    onChange={(e) => setExcelBaselineYear(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-bold focus:outline-none cursor-pointer"
                  >
                    <option value={2017}>2017 ዓ/ም</option>
                    <option value={2018}>2018 ዓ/ም</option>
                    <option value={2019}>2019 ዓ/ም</option>
                  </select>
                </div>
              )}

              {effectiveMembers.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold text-slate-800">
                    ፋይሉ እንዴት ይጫን? (አማራጭ ይምረጡ)፦
                  </div>

                  <button
                    type="button"
                    onClick={() => setImportReloadMode('refresh_merge')}
                    className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer ${
                      importReloadMode === 'refresh_merge'
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 text-blue-700 shrink-0" />
                        <span>ነባሩን ሳያጠፋ አዋህድና አድስ (Smart Refresh)</span>
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          importReloadMode === 'refresh_merge'
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {importReloadMode === 'refresh_merge' && <Check className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      በመለያ ኮድ ወይም በስም የሚገናኙ ነባር አባላት መረጃቸውን በዚህ ፋይል ያድሳሉ (የአባላት ፎቶ እና የዘርፍ ግንኙነቶች ይጠበቃሉ)፤ በፋይሉ ውስጥ ያሉ አዲስ አባላት ብቻ ይጨመራሉ።
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setImportReloadMode('replace')}
                    className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer ${
                      importReloadMode === 'replace'
                        ? 'border-rose-600 bg-rose-50/60'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                        <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>የቀድሞውን አጽድቶ በዚህ ፋይል ሙሉ በሙሉ ተካ (Clear & Reload)</span>
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          importReloadMode === 'replace'
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {importReloadMode === 'replace' && <Check className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      {officialLoggedInChapel
                        ? `የ${officialLoggedInChapel} የቀድሞ አባላት (${effectiveMembers.length.toLocaleString()}) ጸድተው በዚህ ፋይል ሙሉ በሙሉ ይተካሉ። ሌሎች ቻፕሎች አይነኩም።`
                        : `የቀድሞው ቋት (${effectiveMembers.length.toLocaleString()} አባላት) ጸድቶ በዚህ ፋይል ሙሉ በሙሉ በአዲስ መልክ ይተካል።`}
                    </p>
                  </button>

                  {importReloadMode === 'replace' && pendingImportBatch.children.length > 0 && (
                    <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs text-slate-800 hover:bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={replaceChildrenOnReload}
                        onChange={(e) => setReplaceChildrenOnReload(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <span>
                        <span className="font-bold block">
                          የ0–14 ዕድሜ ልጆች ቋትንም ከቀድሞው አጽድቶ በፋይሉ ልጆች ({pendingImportBatch.children.length.toLocaleString()}) ተካ
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ካልተመረጠ የፋይሉ ልጆች ከነባሩ የልጆች ቋት ጋር ይዋሐዳሉ።
                        </span>
                      </span>
                    </label>
                  )}

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-slate-700">
                      ከመቀየርዎ በፊት የነበረውን ባክአፕ ማውረድ ይፈልጋሉ?
                    </span>
                    <button
                      type="button"
                      onClick={handleExportExcel}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ነባሩን አውርድ</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingImportBatch(null);
                  setTimeout(() => fileInputRef.current?.click(), 80);
                }}
                className="px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200/70 rounded-xl cursor-pointer whitespace-nowrap"
              >
                ሌላ ፋይል ምረጥ
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingImportBatch(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200/70 rounded-xl cursor-pointer whitespace-nowrap"
                >
                  ሰርዝ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPendingImport}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {effectiveMembers.length === 0
                      ? `ፋይሉን ጫን (${pendingImportBatch.members.length.toLocaleString()})`
                      : importReloadMode === 'refresh_merge'
                      ? `አዋህድና አድስ (${pendingImportBatch.members.length.toLocaleString()})`
                      : `አጽድቶ በአዲሱ ጫን (${pendingImportBatch.members.length.toLocaleString()})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
