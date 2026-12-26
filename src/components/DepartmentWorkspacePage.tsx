import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { LazyErrorBoundary, lazyWithRetry } from './LazyBoundary';
import { ExportPhotoButton } from './ExportPhotoButton';
import { formatDualDateText, formatDualDateTimeText, getTodayIsoDateTime } from '../utils/ethiopianDate';
import { DualDateBadge, DualDateInput } from './DualDate';
import {
  Users,
  Calendar,
  ClipboardList,
  Wallet,
  Target,
  Database,
  BarChart3,
  Plus,
  Search,
  Download,
  Trash2,
  Edit2,
  X,
  ArrowUpRight,
  UserPlus,
  CheckCircle2,
  Printer,
  Send,
  Inbox,
  Briefcase,
  Package,
  HeartHandshake,
  Globe,
  UserCheck,
  History,
  Building2,
  ShieldCheck,
  Calculator,
  FileSpreadsheet,
  Award,
  FileCheck2,
  FileText,
  GraduationCap,
  Mail,
  Bot,
  Phone,
  ArrowLeftRight,
  Gavel,
  Scale,
  FolderOpen,
  KeyRound,
  LogIn,
  Crown,
  Landmark,
  BookOpen,
  Loader2,
  Baby
} from 'lucide-react';
import {
  AnnualPlanItem,
  AppData,
  ChoirMember,
  ChurchAnnouncement,
  ChurchChild,
  ChurchGovernanceState,
  ChurchHRRecord,
  ChurchMember,
  DepartmentActivityRecord,
  DepartmentFinanceRecord,
  DepartmentMemberRecord,
  DepartmentWorkspaceData,
  MinistrySubmission,
  NotificationSubscriber,
  OfficialChurchLetterRecord,
  OrgUnitId,
  PageSettingsConfig,
  PageSettingsMap,
  PlanDispatchItem,
  PlanExecutionLogEntry,
  PlanQuarterKey,
  Role,
  SpiritualMember,
  SpiritualMovementCategory,
  Student,
  Teacher,
  TelegramBotConfig
} from '../types';
import {
  detectEthiopianQuarterFromDate,
  getHalfYearLabel,
  getQuarterShortLabel,
  reconcilePlanWithExecutionLogs
} from '../utils/planExecutionRollup';
import { buildUpperStructureReports } from '../utils/bibleSchoolUpperStructureSplit';
import {
  CHURCH_ORG_UNITS,
  createDefaultEldersCouncilWorkspaceData,
  createEmptyDepartmentWorkspaceData,
  DEFAULT_ELDERS_COUNCIL_PLANS,
  DEFAULT_ELDERS_INTERNAL_NOTES_TEXT,
  DEFAULT_WOMEN_INTERNAL_BYLAWS_TEXT,
  ELDERS_COUNCIL_CHARTER,
  UNIT_BYLAWS_CHARTERS,
  UNIT_DEFAULT_PLANS_BY_ID,
  getOrgUnitBreadcrumb,
  getOrgUnitById,
  getOrgUnitChildren,
  getOrgUnitTheme,
  isUnderSpiritualCouncil
} from '../constants/churchStructure';
import { generateUniqueId } from '../utils/idGenerator';
import { normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';
import { BulkAgeIncrementOptions, BulkAgeIncrementStats } from '../utils/ageUpdater';
import { NameScriptMode } from '../utils/amharicTransliterator';
import { useLanguage } from '../context/LanguageContext';
import {
  buildHouseholdContextMap,
  isFemaleMember,
  isMarriedWife,
  parseMemberNumericAge
} from '../utils/chapelDemographics';
import type { AutoApplyDispatchMode } from './PlanDispatchPanel';
import { CompactMenuTabBar, ActionMenuBar, ActionMenuItem } from './CompactMenuTabBar';
import {
  exportFinanceLedgerToExcel,
  exportFinanceLedgerToPdf,
  exportFinanceLedgerToWord
} from '../utils/financeLedgerExport';
import { syncPayingEvangelismToPartnerRecords } from '../utils/chapelEvangelismPartnerExport';

const ChurchMasterTab = lazyWithRetry(() =>
  import('./ChurchMasterTab').then((m) => ({ default: m.ChurchMasterTab }))
);
const ChurchStatisticsDashboardTab = lazyWithRetry(() =>
  import('./ChurchStatisticsDashboardTab').then((m) => ({ default: m.ChurchStatisticsDashboardTab }))
);
const MinistrySubmissionsPanel = lazyWithRetry(() =>
  import('./MinistrySubmissionsPanel').then((m) => ({ default: m.MinistrySubmissionsPanel }))
);
const AdminHRPanel = lazyWithRetry(() =>
  import('./AdminHRAssetsPanel').then((m) => ({ default: m.AdminHRPanel }))
);
const AdminAssetsPanel = lazyWithRetry(() =>
  import('./AdminHRAssetsPanel').then((m) => ({ default: m.AdminAssetsPanel }))
);
const AdminPayrollPanel = lazyWithRetry(() =>
  import('./AdminPayrollPanel').then((m) => ({ default: m.AdminPayrollPanel }))
);
const UnifiedPlanManager = lazyWithRetry(() =>
  import('./UnifiedPlanManager').then((m) => ({ default: m.UnifiedPlanManager }))
);
const ConsolidatedPlansMatrix = lazyWithRetry(() =>
  import('./ConsolidatedPlansMatrix').then((m) => ({ default: m.ConsolidatedPlansMatrix }))
);
const UnitLeadersRosterTab = lazyWithRetry(() =>
  import('./UnitLeadersRosterTab').then((m) => ({ default: m.UnitLeadersRosterTab }))
);
const SpiritualAllSectorsLeadersTab = lazyWithRetry(() =>
  import('./SpiritualAllSectorsLeadersTab').then((m) => ({ default: m.SpiritualAllSectorsLeadersTab }))
);
const HistoricalLeadersArchiveTab = lazyWithRetry(() =>
  import('./HistoricalLeadersArchiveTab').then((m) => ({ default: m.HistoricalLeadersArchiveTab }))
);
const SpiritualMemberMovementsPanel = lazyWithRetry(() =>
  import('./SpiritualMemberMovementsPanel').then((m) => ({
    default: m.SpiritualMemberMovementsPanel
  }))
);
const EvangelismParticipationStatsPanel = lazyWithRetry(() =>
  import('./EvangelismParticipationStatsPanel').then((m) => ({
    default: m.EvangelismParticipationStatsPanel
  }))
);
const EvangelismPaymentCollectionPanel = lazyWithRetry(() =>
  import('./EvangelismPaymentCollectionPanel').then((m) => ({
    default: m.EvangelismPaymentCollectionPanel
  }))
);
const ChapelEvangelismPartnerRegistryPanel = lazyWithRetry(() =>
  import('./ChapelEvangelismPartnerRegistryPanel').then((m) => ({
    default: m.ChapelEvangelismPartnerRegistryPanel
  }))
);
const MissionaryReportsPanel = lazyWithRetry(() =>
  import('./MissionaryReportsPanel').then((m) => ({ default: m.MissionaryReportsPanel }))
);
const WomenCharterPanel = lazyWithRetry(() =>
  import('./WomenCharterPanel').then((m) => ({ default: m.WomenCharterPanel }))
);
const ChildBirthRegistryPanel = lazyWithRetry(() =>
  import('./ChildBirthRegistryPanel').then((m) => ({ default: m.ChildBirthRegistryPanel }))
);
const EldersCharterPanel = lazyWithRetry(() =>
  import('./EldersCharterPanel').then((m) => ({ default: m.EldersCharterPanel }))
);
const ChurchUnitCharterPanel = lazyWithRetry(() =>
  import('./ChurchUnitCharterPanel').then((m) => ({ default: m.ChurchUnitCharterPanel }))
);
const SectorGuidelinesFolderPanel = lazyWithRetry(() =>
  import('./SectorGuidelinesFolderPanel').then((m) => ({ default: m.SectorGuidelinesFolderPanel }))
);
const FamilyDirectoryAndEditorPanel = lazyWithRetry(() =>
  import('./FamilyDirectoryAndEditorPanel').then((m) => ({
    default: m.FamilyDirectoryAndEditorPanel
  }))
);
const SpiritualMasterPlanSheet = lazyWithRetry(() =>
  import('./SpiritualMasterPlanSheet').then((m) => ({ default: m.SpiritualMasterPlanSheet }))
);
const SpiritualMasterNarrativesFooter = lazyWithRetry(() =>
  import('./SpiritualMasterPlanSheet').then((m) => ({ default: m.SpiritualMasterNarrativesFooter }))
);
const ChapelPerformanceAgreementPanel = lazyWithRetry(() =>
  import('./ChapelPerformanceAgreementPanel').then((m) => ({
    default: m.ChapelPerformanceAgreementPanel
  }))
);
const SectorPerformanceAgreementPanel = lazyWithRetry(() =>
  import('./SectorPerformanceAgreementPanel').then((m) => ({
    default: m.SectorPerformanceAgreementPanel
  }))
);
const ChapelQuarterlyComparisonChart = lazyWithRetry(() =>
  import('./ChapelQuarterlyComparisonChart').then((m) => ({
    default: m.ChapelQuarterlyComparisonChart
  }))
);
const OfficialLettersPanel = lazyWithRetry(() =>
  import('./OfficialLettersPanel').then((m) => ({ default: m.OfficialLettersPanel }))
);
const ExecutiveConsolidatedReportPanel = lazyWithRetry(() =>
  import('./ExecutiveConsolidatedReportPanel').then((m) => ({
    default: m.ExecutiveConsolidatedReportPanel
  }))
);
const BibleSchoolWorkspacePanel = lazyWithRetry(() =>
  import('./BibleSchoolWorkspacePanel').then((m) => ({ default: m.BibleSchoolWorkspacePanel }))
);
const BibleSchoolGradesPanel = lazyWithRetry(() =>
  import('./BibleSchoolGradesPanel').then((m) => ({ default: m.BibleSchoolGradesPanel }))
);
const CommunityEmailTelegramPanel = lazyWithRetry(() =>
  import('./CommunityEmailTelegramPanel').then((m) => ({
    default: m.CommunityEmailTelegramPanel
  }))
);
const ConstitutionalExecutionConsole = lazyWithRetry(() =>
  import('./ConstitutionalExecutionConsole').then((m) => ({
    default: m.ConstitutionalExecutionConsole
  }))
);
import {
  BibleSchoolPaymentFormPanel,
  EXPENSE_ORDER_TYPES,
  inferExpenseOrderTypeFromText,
  type PaymentFormExternalSeed
} from './BibleSchoolPaymentFormPanel';
import type { GovernanceConsoleSection } from './ConstitutionalExecutionConsole';
import { computeDemographicSyncPreview } from '../utils/constitutionalEngine';
import {
  annualPlansToMasterSheet,
  ensureChapelMasterAnnualPlans,
  exportSpiritualMasterPlanExcel,
  syncMasterPlanToAnnualPlans
} from '../utils/spiritualMasterPlan';
import { syncChurchMemberToEvangelismRecords } from '../utils/memberMinistryProfile';
import { getPlanDoneForPeriod, getPlanTargetForPeriod } from '../utils/planParser';
import { PersonPhotoField, PersonPhotoValue } from './PersonPhotoField';
import { PersonAvatarBadge } from './PersonAvatarBadge';
import { findMatchingChurchMemberForHR, stripEthiopianHonorificTitles } from '../utils/hrMemberMatcher';
import {
  findSectorCoordinatorHRRecords,
  getAgreementEligibleSectorUnits,
  isSectorEligibleForAgreement
} from '../utils/sectorPerformanceAgreement';
import {
  PageCustomNoteBanner,
  PageSettingField,
  PageSettingsControl,
  resolvePageSettings
} from './PageSettingsControl';
import { PageUsageGuideBar } from './PageUsageGuideBar';
import { buildFamilyDirectory, findFamiliesByQuery } from '../utils/familyDirectory';

const PlanBulkSenderPanel = lazyWithRetry(() =>
  import('./PlanDispatchPanel').then((m) => ({ default: m.PlanBulkSenderPanel }))
);
const CompassionBeneficiariesPanel = lazyWithRetry(() =>
  import('./MinistrySpecializedPanels').then((m) => ({
    default: m.CompassionBeneficiariesPanel
  }))
);
const EvangelismMissionariesPanel = lazyWithRetry(() =>
  import('./MinistrySpecializedPanels').then((m) => ({
    default: m.EvangelismMissionariesPanel
  }))
);

interface DepartmentWorkspacePageProps {
  unitId: OrgUnitId;
  currentYear: string;
  ageReferenceYear?: number;
  currentUserRole: Role;
  loggedInUnit?: OrgUnitId | null;
  departmentDataMap: { [unitId: string]: DepartmentWorkspaceData };
  childrenPlans?: AnnualPlanItem[];
  onUpdateDepartmentData: (
    unitId: OrgUnitId,
    updater: (prev: DepartmentWorkspaceData) => DepartmentWorkspaceData
  ) => void;
  canNavigateToUnit: (targetUnitId: OrgUnitId) => boolean;
  onSelectUnit: (targetUnitId: OrgUnitId) => void;
  // Shared Church Registry & Overview props (embedded inside 1, 1.1 Office, 1.2 Spiritual Council)
  churchMembers: ChurchMember[];
  churchChildren: ChurchChild[];
  chapelList: string[];
  classList: string[];
  studentsByClass: { [className: string]: Student[] };
  onBatchAddMembers: (members: ChurchMember[], mode?: 'append' | 'replace' | 'refresh_merge', baselineYear?: number) => void;
  onAddMember: (member: Omit<ChurchMember, 'id'>) => ChurchMember | void;
  onUpdateMember: (member: ChurchMember) => void;
  onAddChild?: (child: Omit<ChurchChild, 'id'>) => void;
  onUpdateChild?: (child: ChurchChild) => void;
  onDeleteChild?: (id: number) => void;
  onDeleteMember: (id: number) => void;
  onResolveDuplicateMembers?: (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => void;
  onBatchUpdateFamilyMembers?: (memberUpdates: ChurchMember[], childUpdates?: ChurchChild[]) => void;
  onDeleteFamilyGroup?: (memberIds: number[], childIdsToDelete?: number[]) => void;
  onClearChurchMembers: () => void;
  onClearChurchChildren?: (chapelFilter?: string | string[]) => void;
  onExtractChildrenToChildrenTab: (children: Omit<ChurchChild, 'id'>[], mode?: 'append' | 'replace') => void;
  onBulkIncrementAges?: (options: Omit<BulkAgeIncrementOptions, 'targetAcademicYear'>) => BulkAgeIncrementStats | null;
  nameScriptMode?: NameScriptMode;
  onChangeNameScriptMode?: (mode: NameScriptMode) => void;
  onOpenTransliterator?: () => void;
  // Ministry Plans / Reports / Letters workflow props
  submissions?: MinistrySubmission[];
  onCreateSubmission?: (
    payload: Omit<MinistrySubmission, 'id' | 'status' | 'submittedAt'>
  ) => void;
  onResubmitSubmission?: (id: number, updates: Partial<MinistrySubmission>) => void;
  onDeleteSubmission?: (id: number) => void;
  onSpiritualApprove?: (
    id: number,
    note?: string,
    forwardToAdmin?: boolean,
    forwardNote?: string
  ) => void;
  onSpiritualReturn?: (id: number, note: string) => void;
  onForwardToAdmin?: (id: number, note?: string) => void;
  onAdminAcknowledge?: (id: number, note?: string) => void;
  onForwardToElders?: (id: number, note?: string) => void;
  onEldersApprove?: (
    id: number,
    action: 'approve' | 'endorse_assembly' | 'forward_admin',
    note?: string
  ) => void;
  onEldersReturn?: (id: number, note: string) => void;
  governance?: ChurchGovernanceState;
  onUpdateGovernance?: (updater: (prev: ChurchGovernanceState) => ChurchGovernanceState) => void;
  // Bulk 2019 Plan Sender & Sector Receiver props
  planDispatches?: PlanDispatchItem[];
  onDispatchPlans?: (
    packets: Omit<PlanDispatchItem, 'id' | 'sentAt' | 'status'>[],
    autoApplyMode?: AutoApplyDispatchMode
  ) => void;
  onAcceptDispatch?: (dispatchId: number, mode: 'append' | 'replace') => void;
  onReturnDispatch?: (dispatchId: number, note: string) => void;
  onDeleteDispatch?: (id: number) => void;
  teachers?: Teacher[];
  choirMembers?: ChoirMember[];
  spiritualMembers?: SpiritualMember[];
  officialLetters?: OfficialChurchLetterRecord[];
  onSaveOfficialLetters?: (next: OfficialChurchLetterRecord[]) => void;
  pageSettingsMap?: PageSettingsMap;
  onUpdatePageSettings?: (pageKey: string, next: PageSettingsConfig) => void;
  fullAppData?: AppData;
  loggedInTeacherName?: string | null;
  onAddAnnouncement?: (announcement: Omit<ChurchAnnouncement, 'id' | 'createdAt'>) => ChurchAnnouncement;
  onDeleteAnnouncement?: (id: number) => void;
  onTogglePinAnnouncement?: (id: number) => void;
  onSaveSubscriber?: (sub: Omit<NotificationSubscriber, 'id' | 'createdAt'>) => void;
  onDeleteSubscriber?: (id: number) => void;
  onSaveTelegramSettings?: (next: TelegramBotConfig) => void;
  navigationTrigger?: {
    nonce: number;
    subTab?: string;
    movementCategory?: SpiritualMovementCategory;
  } | null;
}

type SubTabId =
  | 'overview'
  | 'executive_reports'
  | 'governance_exec'
  | 'auditor_control'
  | 'send_to_authority'
  | 'community_hub'
  | 'church_registry'
  | 'family_directory'
  | 'church_stats'
  | 'bible_students'
  | 'bible_fee_decisions'
  | 'bible_teachers'
  | 'bible_courses'
  | 'bible_grades'
  | 'bible_teacher_payments'
  | 'bible_payment_form'
  | 'bible_upper_split'
  | 'leaders'
  | 'members'
  | 'activities'
  | 'finances'
  | 'hr'
  | 'payroll'
  | 'assets'
  | 'beneficiaries'
  | 'evangelism_stats'
  | 'evangelism_partner_form'
  | 'evangelism_payments'
  | 'missionaries'
  | 'missionary_reports'
  | 'women_charter'
  | 'women_child_births'
  | 'elders_charter'
  | 'unit_charter'
  | 'guidelines_folder'
  | 'plans'
  | 'plan_dispatch'
  | 'spiritual_master_plan'
  | 'consolidated_plans'
  | 'send_to_spiritual'
  | 'spiritual_review'
  | 'spiritual_approved'
  | 'all_sector_leaders'
  | 'historical_leaders'
  | 'spiritual_movements'
  | 'admin_inbox'
  | 'elders_submissions'
  | 'chapel_agreements'
  | 'sector_agreement'
  | 'all_sector_agreements'
  | 'official_letters';

export const DepartmentWorkspacePage: React.FC<DepartmentWorkspacePageProps> = ({
  unitId,
  currentYear,
  ageReferenceYear = 2017,
  currentUserRole,
  loggedInUnit = null,
  departmentDataMap,
  childrenPlans = [],
  onUpdateDepartmentData,
  canNavigateToUnit,
  onSelectUnit,
  churchMembers,
  churchChildren,
  chapelList,
  classList,
  studentsByClass,
  onBatchAddMembers,
  onAddMember,
  onUpdateMember,
  onAddChild,
  onUpdateChild,
  onDeleteChild,
  onDeleteMember,
  onResolveDuplicateMembers,
  onBatchUpdateFamilyMembers,
  onDeleteFamilyGroup,
  onClearChurchMembers,
  onClearChurchChildren,
  onExtractChildrenToChildrenTab,
  onBulkIncrementAges,
  nameScriptMode,
  onChangeNameScriptMode,
  onOpenTransliterator,
  submissions = [],
  onCreateSubmission,
  onResubmitSubmission,
  onDeleteSubmission,
  onSpiritualApprove,
  onSpiritualReturn,
  onForwardToAdmin,
  onAdminAcknowledge,
  onForwardToElders,
  onEldersApprove,
  onEldersReturn,
  governance,
  onUpdateGovernance,
  planDispatches = [],
  onDispatchPlans,
  onAcceptDispatch,
  onReturnDispatch,
  onDeleteDispatch,
  teachers = [],
  choirMembers = [],
  spiritualMembers = [],
  officialLetters = [],
  onSaveOfficialLetters,
  pageSettingsMap,
  onUpdatePageSettings,
  fullAppData,
  loggedInTeacherName,
  onAddAnnouncement,
  onDeleteAnnouncement,
  onTogglePinAnnouncement,
  onSaveSubscriber,
  onDeleteSubscriber,
  onSaveTelegramSettings,
  navigationTrigger
}) => {
  const { t, unitName: getUnitLabel, chapelLabel } = useLanguage();
  const canManageFamilies =
    currentUserRole === 'admin' || loggedInUnit === 'spiritual_council';
  const unit = getOrgUnitById(unitId);
  const unitTheme = getOrgUnitTheme(unitId);
  const breadcrumb = useMemo(() => getOrgUnitBreadcrumb(unitId), [unitId]);
  const childUnits = useMemo(() => getOrgUnitChildren(unitId), [unitId]);
  const overviewUnits = useMemo(() => {
    if (unitId === 'general_assembly') {
      return CHURCH_ORG_UNITS.filter((u) => u.id !== 'general_assembly');
    }
    if (unitId === 'elders_council') {
      return CHURCH_ORG_UNITS.filter(
        (u) => u.id !== 'general_assembly' && u.id !== 'auditor' && u.id !== 'elders_council'
      );
    }
    if (unitId === 'office') {
      return CHURCH_ORG_UNITS.filter(
        (u) => u.id === 'holistic_community' || u.id === 'development' || u.id === 'admin_finance'
      );
    }
    if (unitId === 'spiritual_council') {
      return CHURCH_ORG_UNITS.filter((u) => isUnderSpiritualCouncil(u.id));
    }
    return childUnits;
  }, [unitId, childUnits]);

  const ws: DepartmentWorkspaceData =
    departmentDataMap[unitId] || createEmptyDepartmentWorkspaceData();
  const adminHrRecords = departmentDataMap.admin_finance?.hrRecords || [];

  const isUnitAgreementEligible = useMemo(
    () => isSectorEligibleForAgreement(unitId, adminHrRecords, ws.leaders || []),
    [unitId, adminHrRecords, ws.leaders]
  );

  const agreementEligibleUnitsCount = useMemo(
    () => getAgreementEligibleSectorUnits(departmentDataMap).length,
    [departmentDataMap]
  );

  const missingDefaultEldersPlans = useMemo(() => {
    if (unitId !== 'elders_council') return [];
    const existingKeys = new Set(
      (ws.plans || []).map((p) => normalizeAmharicSearchText(p.task))
    );
    return DEFAULT_ELDERS_COUNCIL_PLANS.filter(
      (dp) => !existingKeys.has(normalizeAmharicSearchText(dp.task))
    );
  }, [unitId, ws.plans]);

  const handleSyncDefaultEldersPlans = () => {
    if (unitId !== 'elders_council') return;
    onUpdateDepartmentData('elders_council', (prev) => {
      const existingPlans = Array.isArray(prev.plans) ? prev.plans : [];
      const existingKeys = new Set(existingPlans.map((p) => normalizeAmharicSearchText(p.task)));
      const missing = DEFAULT_ELDERS_COUNCIL_PLANS.filter(
        (dp) => !existingKeys.has(normalizeAmharicSearchText(dp.task))
      ).map((dp) => ({ ...dp, id: generateUniqueId() }));
      return {
        ...prev,
        plans: [...existingPlans, ...missing],
        eldersCharterNotes:
          prev.eldersCharterNotes && prev.eldersCharterNotes.trim() !== ''
            ? prev.eldersCharterNotes
            : DEFAULT_ELDERS_INTERNAL_NOTES_TEXT,
        eldersCharterSeeded: true,
        eldersDefaultPlansSeeded: true
      };
    });
  };

  const unitCharterDef = UNIT_BYLAWS_CHARTERS[unitId];
  const unitDefaultBaselinePlans = UNIT_DEFAULT_PLANS_BY_ID[unitId] || [];

  const missingDefaultUnitPlans = useMemo(() => {
    if (unitDefaultBaselinePlans.length === 0) return [];
    const existingKeys = new Set(
      (ws.plans || []).map((p) => normalizeAmharicSearchText(p.task))
    );
    return unitDefaultBaselinePlans.filter(
      (dp) => !existingKeys.has(normalizeAmharicSearchText(dp.task))
    );
  }, [unitDefaultBaselinePlans, ws.plans]);

  const handleSyncDefaultUnitPlans = () => {
    if (unitDefaultBaselinePlans.length === 0) return;
    onUpdateDepartmentData(unitId, (prev) => {
      const existingPlans = Array.isArray(prev.plans) ? prev.plans : [];
      const existingKeys = new Set(existingPlans.map((p) => normalizeAmharicSearchText(p.task)));
      const missing = unitDefaultBaselinePlans
        .filter((dp) => !existingKeys.has(normalizeAmharicSearchText(dp.task)))
        .map((dp) => ({ ...dp, id: generateUniqueId() }));
      return {
        ...prev,
        plans: [...existingPlans, ...missing],
        unitCharterPlansSeeded: true
      };
    });
  };

  const defaultTab: SubTabId = useMemo(() => {
    if (!unit) return 'members';
    if (unitId === 'auditor') return 'auditor_control';
    if (unitId === 'general_assembly') return 'overview';
    if (unitId === 'bible_school') return 'bible_students';
    if (unitId === 'love_compassion') return 'beneficiaries';
    if (unitId === 'evangelism') return 'evangelism_stats';
    if (unitId === 'women_ministry') return 'women_charter';
    if (unitId === 'spiritual_council' || unitId === 'holistic_community') return 'overview';
    if (unit.hasChurchRegistry && unit.kind === 'council_registry') return 'church_registry';
    if (unit.kind === 'governance' || unit.kind === 'special_hub') return 'overview';
    if (unit.kind === 'finance') return 'finances';
    return 'members';
  }, [unit, unitId]);

  const deptPageKey = `dept:${unitId}`;

  const deptSettingsFields: PageSettingField[] = useMemo(() => {
    const tabOptions: { value: string; labelAm: string; labelEn: string }[] = [];
    if (overviewUnits.length > 0) {
      tabOptions.push({ value: 'overview', labelAm: 'የመዋቅር ማጠቃለያ (Overview)', labelEn: 'Sub-Units Overview' });
    }
    if (unit?.hasChurchRegistry) {
      tabOptions.push(
        { value: 'church_registry', labelAm: 'የቤተክርስቲያን መረጃ ቋት', labelEn: 'Church Master Registry' },
        { value: 'church_stats', labelAm: 'አጠቃላይ ስታቲስቲክስ (ወ/ሴ/ድምር)', labelEn: 'Overview Statistics' }
      );
    }
    if (unitId === 'spiritual_council') {
      if (canManageFamilies) {
        tabOptions.push({
          value: 'family_directory',
          labelAm: 'የቤተሰቦች መለያ ኮድ እና አባወራ (በመለያ ግባ)',
          labelEn: 'Families & IDs (Enter/Edit)'
        });
      }
      tabOptions.push(
        { value: 'spiritual_master_plan', labelAm: 'ቋሚ የመንፈሳዊ ዘርፍ ዕቅድ', labelEn: 'Master Plan Sheet' },
        { value: 'all_sector_leaders', labelAm: 'የሁሉም ዘርፎች መሪዎች', labelEn: 'All Sectors Leaders' },
        { value: 'historical_leaders', labelAm: 'የየዘመናቱ መሪዎች መዝገብ', labelEn: 'Historical Leaders' },
        { value: 'spiritual_movements', labelAm: 'በመሸኛ የሚመጡ/የሚወጡ፣ የሚሞቱና ተጋቢዎች', labelEn: 'Transfers, Deceased & Newlyweds' },
        { value: 'spiritual_review', labelAm: 'የቀረቡ ዕቅድ/ሪፖርት/ደብዳቤ', labelEn: 'Pending Review' },
        { value: 'spiritual_approved', labelAm: 'የጸደቁ ሰነዶች ማህደር', labelEn: 'Approved Archive' },
        { value: 'consolidated_plans', labelAm: 'የ10ሩም ቻፕሎች እና ዘርፎች ዕቅድ/ክንውን', labelEn: 'Plans Matrix' }
      );
    }
    if (unitId === 'auditor') {
      tabOptions.push({
        value: 'auditor_control',
        labelAm: 'የኦዲት መቆጣጠሪያና ሰኔ 30 መዝጊያ (አንቀጽ 37)',
        labelEn: 'Audit Desk & Fiscal Close (Art. 37)'
      });
    }
    if (isUnderSpiritualCouncil(unitId)) {
      tabOptions.push({ value: 'send_to_spiritual', labelAm: 'ለመንፈሳዊ ዘርፍ መላኪያ', labelEn: 'Send to Spiritual' });
    } else if (unitId === 'auditor') {
      tabOptions.push({
        value: 'send_to_authority',
        labelAm: 'ለጠቅላላ ጉባኤ የኦዲት ሪፖርት ማቅረቢያ',
        labelEn: 'Submit Audit Report to General Assembly'
      });
    } else if (
      unitId === 'holistic_community' ||
      unitId === 'development' ||
      unitId === 'office' ||
      unitId === 'admin_finance'
    ) {
      tabOptions.push({
        value: 'send_to_authority',
        labelAm: 'ለሽማግሌዎች ጉባኤ / ምክትል ሰብሳቢ መላኪያ',
        labelEn: 'Submit to Elders / Vice Chair'
      });
    }
    if (unitId === 'admin_finance' || unitId === 'office') {
      tabOptions.push({ value: 'admin_inbox', labelAm: 'ከመንፈሳዊ ዘርፍ የጸደቁ', labelEn: 'Spiritual Approved' });
    }
    if (unitId === 'admin_finance') {
      tabOptions.push(
        { value: 'auditor_control', labelAm: 'ገለልተኛ ኦዲተርና ሰኔ 30 መዝጊያ (37)', labelEn: 'Auditor & Fiscal Close (37)' },
        { value: 'hr', labelAm: 'የሰው ኃይል (HR) እና ፕሮፋይል', labelEn: 'Church HR & Profiles' },
        { value: 'payroll', labelAm: 'የአገልጋዮች ደመወዝ ፔሮል', labelEn: 'Payroll' },
        { value: 'assets', labelAm: 'ንብረት (ቋሚና አላቂ)', labelEn: 'Assets' }
      );
    }
    if (unitId === 'women_ministry') {
      tabOptions.push(
        { value: 'women_charter', labelAm: 'የሴቶች አገልግሎት መተዳደሪያ ደንብ እና መመሪያ (28–29)', labelEn: 'Women Bylaws & Guide (28–29)' },
        { value: 'women_child_births', labelAm: 'የልጆች ልደት መመዘገቢያ & የልደት ካርድ', labelEn: 'Birth Registry & Birth Cards' }
      );
    }
    if (unitCharterDef) {
      tabOptions.push({
        value: 'unit_charter',
        labelAm: `የዘርፉ መተዳደሪያ ደንብ እና መመሪያ (${unitCharterDef.articleNumber})`,
        labelEn: `Sector Bylaws & Guide (${unitCharterDef.articleNumber})`
      });
    }
    if (unitId === 'love_compassion') {
      tabOptions.push({ value: 'beneficiaries', labelAm: 'ቋሚና ጊዜያዊ ተረጂዎች', labelEn: 'Beneficiaries' });
    }
    if (unitId === 'evangelism') {
      tabOptions.push(
        { value: 'evangelism_stats', labelAm: 'የአባላት ተሳትፎና መቶኛ (%)', labelEn: 'Participation & % Stats' },
        {
          value: 'evangelism_partner_form',
          labelAm: 'የወንጌል ማሕበርተኛ መመዝገቢያ ቅጽ',
          labelEn: 'Gospel Partner Membership Form'
        },
        { value: 'evangelism_payments', labelAm: 'የተሳትፎ ክፍያ መሰብሰቢያ ቅጽ (ሐምሌ–ሰኔ)', labelEn: 'Payment Collection Form' },
        { value: 'missionaries', labelAm: 'ሚሽነሪዎች', labelEn: 'Missionaries' }
      );
    }
    if (unitId === 'evangelism' || unitId === 'spiritual_council' || unitId === 'admin_finance' || unitId === 'office') {
      tabOptions.push({ value: 'missionary_reports', labelAm: 'የሚሽነሪዎች ሪፖርት', labelEn: 'Missionaries Report' });
    }
    if (
      unitId === 'general_assembly' ||
      unitId === 'auditor' ||
      unitId === 'elders_council' ||
      unitId === 'office' ||
      unitId === 'spiritual_council' ||
      unitId === 'holistic_community'
    ) {
      tabOptions.push({
        value: 'governance_exec',
        labelAm: 'የስልጣን እና የመመሪያ ማስፈጸሚያ (አንቀጽ 20–37)',
        labelEn: 'Governance Execution Console (20–37)'
      });
    }
    if (unitId === 'general_assembly' || unitId === 'elders_council') {
      tabOptions.push(
        {
          value: 'guidelines_folder',
          labelAm: 'የቤተክርስቲያን ሙሉ መተዳደሪያ ደንብ (የሁሉም)',
          labelEn: 'Full Church Constitution (All)'
        },
        {
          value: 'executive_reports',
          labelAm: 'የሁሉም ገጽ የተጠቃለለ ሪፖርት (Excel/PDF/Word/PPT)',
          labelEn: 'Executive All-Pages Report (Excel/PDF/Word/PPT)'
        },
        { value: 'elders_submissions', labelAm: 'የዘርፎች ዕቅድ/ሪፖርት/ደብዳቤ', labelEn: 'All Submissions' }
      );
    } else if (unitId === 'auditor') {
      tabOptions.push({
        value: 'executive_reports',
        labelAm: 'የሁሉም ገጽ የተጠቃለለ የፋይናንስ/ንብረት ሪፖርት',
        labelEn: 'Executive All-Pages Report (Excel/PDF/Word/PPT)'
      });
    }
    if (unitId === 'elders_council') {
      tabOptions.push({
        value: 'elders_charter',
        labelAm: 'ተጠሪነት፣ ኃላፊነት እና ተግባራት (23.1)',
        labelEn: 'Accountability & 24 Mandates (23.1)'
      });
    }
    if (unitId === 'bible_school') {
      tabOptions.push(
        { value: 'bible_students', labelAm: 'የድግሪ እና የድፕሎማ ተማሪዎች ስም ዝርዝር', labelEn: 'Degree & Diploma Students' },
        { value: 'bible_fee_decisions', labelAm: 'የሰሚስተሩ ክፍያ ውሳኔ', labelEn: 'Semester Fee Decisions' },
        { value: 'bible_teachers', labelAm: 'የትምህርት ቤት መምህራን ፕሮፋይል', labelEn: 'Bible School Teachers Profile' },
        { value: 'bible_courses', labelAm: 'የትምህርት ዓይነቶች (Courses)', labelEn: 'Courses & Subjects' },
        { value: 'bible_grades', labelAm: 'የተማሪዎች ውጤት ማስቀመጫ (JSON)', labelEn: 'Student Grades & JSON Hub' },
        { value: 'bible_teacher_payments', labelAm: 'የመምህራን ኮርስ ክፍያ (ድግሪ/ድፕሎማ)', labelEn: 'Teacher Course Payments' },
        { value: 'bible_payment_form', labelAm: 'የክፍያ እና የወጪ ማዘዣ ቅጽ', labelEn: 'Payment & Expense Order Form' },
        { value: 'bible_upper_split', labelAm: 'የላይኛው መዋቅር ክፍፍል (%)', labelEn: 'Upper Split (%)' }
      );
    }
    if (unitId === 'spiritual_council' || unitId === 'admin_finance' || unitId === 'elders_council') {
      tabOptions.push(
        { value: 'chapel_agreements', labelAm: 'የቻፕል አገልጋዮች ግብ ስምምነት', labelEn: 'Chapel Agreements' },
        {
          value: 'all_sector_agreements',
          labelAm: `የዘርፎች ግብ ስምምነት (${agreementEligibleUnitsCount}ቱ)`,
          labelEn: `Minister Sectors Agreements (${agreementEligibleUnitsCount})`
        },
        { value: 'plan_dispatch', labelAm: 'ዕቅድ መላኪያ', labelEn: 'Plan Dispatcher' }
      );
    }
    if (
      unitId === 'general_assembly' ||
      unitId === 'spiritual_council' ||
      unitId === 'admin_finance' ||
      unitId === 'elders_council'
    ) {
      tabOptions.push(
        { value: 'official_letters', labelAm: 'የቤተክርስቲያን ደብዳቤዎች (PDF/Word)', labelEn: 'Official Church Letters' },
        { value: 'community_hub', labelAm: 'ኢሜይል እና ቴሌግራም ቦት', labelEn: 'Email & Telegram Bot' }
      );
    }
    tabOptions.push(
      { value: 'leaders', labelAm: 'የመሪዎች ስም ዝርዝር', labelEn: 'Leaders Roster' },
      { value: 'members', labelAm: 'የአባላት ዝርዝር', labelEn: 'Members' },
      { value: 'activities', labelAm: 'የአገልግሎት ተግባራት', labelEn: 'Activities' },
      ...(unit?.supportsFinance
        ? [
            {
              value: 'finances',
              labelAm: unitId === 'bible_school' ? 'የገቢ እና የወጪ መዝገብ' : 'ፋይናንስና ሂሳብ',
              labelEn: unitId === 'bible_school' ? 'Income & Expense Ledger' : 'Finance & Budget'
            }
          ]
        : []),
      { value: 'plans', labelAm: 'ዕቅድና ክንውን', labelEn: 'Plans & Execution' },
      ...(isUnitAgreementEligible
        ? [{ value: 'sector_agreement', labelAm: 'የግብ ስምምነት (ከዕቅድ)', labelEn: 'Performance Agreement' }]
        : [])
    );

    const fields: PageSettingField[] = [
      {
        key: 'defaultSubTab',
        type: 'select',
        sectionAm: 'የዘርፉ ነባሪ መክፈቻ ገጽ',
        sectionEn: 'Default Starting Tab',
        labelAm: 'ገጹ ሲከፈት መጀመሪያ የሚታይ ክፍል',
        labelEn: 'Default Sub-Tab on Open',
        defaultValue: defaultTab,
        options: tabOptions
      },
      {
        key: 'showKpiCards',
        type: 'boolean',
        sectionAm: 'ዋና ካርዶች እና ስምምነት',
        sectionEn: 'Summary Cards & Agreement',
        labelAm: 'ዋና አሃዞችን (Key Figures Strip) በገጹ አናት ላይ አሳይ',
        labelEn: 'Show Unit Key Figures Strip in Header',
        defaultValue: true
      },
      {
        key: 'defaultActivityStatus',
        type: 'select',
        sectionAm: 'ተግባራት እና መዝገብ',
        sectionEn: 'Activities & Entry Defaults',
        labelAm: 'አዲስ የአገልግሎት ተግባር ሲመዘገብ የሚኖረው ነባሪ ሁኔታ',
        labelEn: 'Default Status for New Ministry Activity',
        defaultValue: 'ተጠናቋል',
        options: [
          { value: 'ተጠናቋል', labelAm: 'ተጠናቋል (Completed)', labelEn: 'Completed (ተጠናቋል)' },
          { value: 'በሂደት ላይ', labelAm: 'በሂደት ላይ (In Progress)', labelEn: 'In Progress (በሂደት ላይ)' },
          { value: 'ታቅዷል', labelAm: 'ታቅዷል (Planned)', labelEn: 'Planned (ታቅዷል)' }
        ]
      },
      ...(isUnitAgreementEligible
        ? [
            {
              key: 'showSectorPerformanceAgreement' as const,
              type: 'boolean' as const,
              sectionAm: 'ዋና ካርዶች እና ስምምነት',
              sectionEn: 'Summary Cards & Agreement',
              labelAm: 'የግብ ስምምነት (Performance Agreement) ክፍል አሳይ',
              labelEn: 'Show Sector Performance Agreement Tab',
              defaultValue: true
            }
          ]
        : [])
    ];

    if (unit?.supportsFinance) {
      fields.push({
        key: 'showFinanceLedgerSummary',
        type: 'boolean',
        sectionAm: 'ፋይናንስና የክፍሉ ልዩ ባህሪያት',
        sectionEn: 'Finance & Domain Modules',
        labelAm: 'የገቢ፣ የወጪና የቀሪ ሂሳብ ማጠቃለያ አሳይ',
        labelEn: 'Show Finance Balance KPI & Ledger Summary Row',
        defaultValue: true
      });
    }

    if (unitId === 'admin_finance') {
      fields.push({
        key: 'showHrPayrollQuickTotals',
        type: 'boolean',
        sectionAm: 'ፋይናንስና የክፍሉ ልዩ ባህሪያት',
        sectionEn: 'Finance & Domain Modules',
        labelAm: 'የሰው ኃይል ብዛትና የደመወዝ ፈጣን ማጠቃለያ በHR/Payroll ላይ አሳይ',
        labelEn: 'Show HR Staff Count & Monthly Salary Quick Summary Strip',
        defaultValue: true
      });
    }

    if (unitId === 'love_compassion') {
      fields.push({
        key: 'showCompassionAidTotals',
        type: 'boolean',
        sectionAm: 'ፋይናንስና የክፍሉ ልዩ ባህሪያት',
        sectionEn: 'Finance & Domain Modules',
        labelAm: 'የቋሚና ጊዜያዊ ተረጂዎች ብዛትና የወር ድጋፍ ብር ድምር አሳይ',
        labelEn: 'Show Permanent/Temp Beneficiaries & Monthly Aid Totals Strip',
        defaultValue: true
      });
    }

    if (unitId === 'evangelism') {
      fields.push(
        {
          key: 'showEvangelismParticipationStats',
          type: 'boolean',
          sectionAm: 'ፋይናንስና የክፍሉ ልዩ ባህሪያት',
          sectionEn: 'Finance & Domain Modules',
          labelAm: 'የወንጌል አባላት ተሳትፎና መቶኛ (%) ክፍል አሳይ',
          labelEn: 'Show Participation & Percentage Stats Tab',
          defaultValue: true
        },
        {
          key: 'showMissionariesOverview',
          type: 'boolean',
          sectionAm: 'ፋይናንስና የክፍሉ ልዩ ባህሪያት',
          sectionEn: 'Finance & Domain Modules',
          labelAm: 'የሚሽነሪዎች መዝገብ (አለም/አገር/ክልል/አከባቢ) ክፍል አሳይ',
          labelEn: 'Show Missionaries Registry Tab',
          defaultValue: true
        }
      );
    }

    if (unitId === 'spiritual_council') {
      fields.push(
        {
          key: 'showQuarterlyComparisonChart',
          type: 'boolean',
          sectionAm: 'የመንፈሳዊ ዘርፍ ማጠቃለያዎች',
          sectionEn: 'Spiritual Council Overviews',
          labelAm: 'የ10ሩ ቻፕሎች የሩብ ዓመት ማነጻጸሪያ ግራፍ አሳይ',
          labelEn: 'Show 10-Chapels Quarterly Comparison Chart',
          defaultValue: true
        },
        {
          key: 'showSpiritualCouncilMatrix',
          type: 'boolean',
          sectionAm: 'የመንፈሳዊ ዘርፍ ማጠቃለያዎች',
          sectionEn: 'Spiritual Council Overviews',
          labelAm: 'የሁሉም ቻፕሎች እና ዘርፎች የተጠቃለለ ዕቅድ ማትሪክስ አሳይ',
          labelEn: 'Show Consolidated Chapels & Ministries Plans Matrix',
          defaultValue: true
        }
      );
    }

    fields.push({
      key: 'compactTables',
      type: 'boolean',
      sectionAm: 'የገጹ አቀማመጥ',
      sectionEn: 'Table Layout',
      labelAm: 'የተጠጋጉ የሠንጠረዥ ረድፎች (Compact Rows)',
      labelEn: 'Use Compact Table Rows',
      defaultValue: false
    });

    return fields;
  }, [unitId, unit, overviewUnits.length, defaultTab, isUnitAgreementEligible, agreementEligibleUnitsCount, unitCharterDef, canManageFamilies]);

  const resolvedSettings = useMemo(
    () => resolvePageSettings(deptSettingsFields, pageSettingsMap?.[deptPageKey]),
    [deptSettingsFields, pageSettingsMap, deptPageKey]
  );

  const allowedSubTabValues = useMemo(
    () =>
      new Set<string>(
        (deptSettingsFields.find((f) => f.key === 'defaultSubTab')?.options || []).map((o) => o.value)
      ),
    [deptSettingsFields]
  );

  const [activeSubTab, setActiveSubTab] = useState<SubTabId>(() => {
    const savedDef = pageSettingsMap?.[deptPageKey]?.defaultSubTab as SubTabId | undefined;
    if (savedDef && allowedSubTabValues.has(savedDef)) return savedDef;
    return defaultTab;
  });
  const [lastUnitId, setLastUnitId] = useState<OrgUnitId>(unitId);
  if (lastUnitId !== unitId) {
    setLastUnitId(unitId);
    const savedDef = pageSettingsMap?.[deptPageKey]?.defaultSubTab as SubTabId | undefined;
    setActiveSubTab(savedDef && allowedSubTabValues.has(savedDef) ? savedDef : defaultTab);
  }

  useEffect(() => {
    const savedDef = pageSettingsMap?.[deptPageKey]?.defaultSubTab as SubTabId | undefined;
    if (savedDef && allowedSubTabValues.has(savedDef)) {
      setActiveSubTab(savedDef);
    }
  }, [deptPageKey, pageSettingsMap, allowedSubTabValues]);

  const [movementFilterPreset, setMovementFilterPreset] = useState<'all' | SpiritualMovementCategory>('all');
  useEffect(() => {
    if (!navigationTrigger?.nonce) return;
    if (navigationTrigger.subTab) {
      setActiveSubTab(navigationTrigger.subTab as SubTabId);
    }
    if (navigationTrigger.movementCategory) {
      setMovementFilterPreset(navigationTrigger.movementCategory);
    }
  }, [navigationTrigger?.nonce, navigationTrigger?.subTab, navigationTrigger?.movementCategory]);

  useEffect(() => {
    if (
      activeSubTab === 'sector_agreement' &&
      (!isUnitAgreementEligible || resolvedSettings.showSectorPerformanceAgreement === false)
    ) {
      setActiveSubTab(defaultTab);
    } else if (
      unitId === 'evangelism' &&
      activeSubTab === 'evangelism_stats' &&
      resolvedSettings.showEvangelismParticipationStats === false
    ) {
      setActiveSubTab('members');
    } else if (
      unitId === 'evangelism' &&
      activeSubTab === 'missionaries' &&
      resolvedSettings.showMissionariesOverview === false
    ) {
      setActiveSubTab('members');
    }
  }, [
    activeSubTab,
    isUnitAgreementEligible,
    resolvedSettings.showSectorPerformanceAgreement,
    resolvedSettings.showEvangelismParticipationStats,
    resolvedSettings.showMissionariesOverview,
    unitId,
    defaultTab
  ]);

  const rowPad = resolvedSettings.compactTables ? 'py-1.5' : 'py-2.5';
  const rowPadLg = resolvedSettings.compactTables ? 'py-2' : 'py-3';

  // Filters & search
  const [memberSearch, setMemberSearch] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [financeTypeFilter, setFinanceTypeFilter] = useState<'all' | 'ገቢ' | 'ወጪ'>('all');
  const [financeSearch, setFinanceSearch] = useState('');
  const [financeExporting, setFinanceExporting] = useState<'excel' | 'word' | 'pdf' | null>(null);
  const [financeExportError, setFinanceExportError] = useState('');
  const [syncNotice, setSyncNotice] = useState('');
  const [preselectedLetterSubjectHR, setPreselectedLetterSubjectHR] =
    useState<ChurchHRRecord | null>(null);
  const [consoleInitialSection, setConsoleInitialSection] =
    useState<GovernanceConsoleSection | undefined>(undefined);
  const [spiritualPreselectedFamilyKey, setSpiritualPreselectedFamilyKey] = useState<string | null>(null);
  const [spiritualFamilySearch, setSpiritualFamilySearch] = useState('');

  const spiritualFamiliesAll = useMemo(() => {
    if (unitId !== 'spiritual_council') return [];
    return buildFamilyDirectory(churchMembers, churchChildren, parseInt(currentYear, 10) || 2019);
  }, [unitId, churchMembers, churchChildren, currentYear]);

  const spiritualFilteredFamilies = useMemo(
    () => findFamiliesByQuery(spiritualFamiliesAll, spiritualFamilySearch, 'all'),
    [spiritualFamiliesAll, spiritualFamilySearch]
  );

  const evangelismPartnerCount = useMemo(() => {
    if (unitId !== 'evangelism') return 0;
    const merged = syncPayingEvangelismToPartnerRecords({
      year: currentYear,
      records: ws.chapelEvangelismPartnerRecords || [],
      evangPaymentRecords: ws.evangelismPaymentRecords || [],
      churchMembers,
      evangMembers: ws.members || []
    }).nextRecords;
    return merged.filter((r) => String(r.year || currentYear) === String(currentYear)).length;
  }, [
    unitId,
    currentYear,
    ws.chapelEvangelismPartnerRecords,
    ws.evangelismPaymentRecords,
    ws.members,
    churchMembers
  ]);

  const openGovernanceSection = (sec?: GovernanceConsoleSection) => {
    setConsoleInitialSection(sec);
    if ((unitId === 'admin_finance' || unitId === 'auditor') && sec === 'auditor_fiscal') {
      setActiveSubTab('auditor_control');
    } else {
      setActiveSubTab('governance_exec');
    }
  };

  const womenSyncPreview = useMemo(() => {
    if (unitId !== 'women_ministry') return null;
    return computeDemographicSyncPreview(
      'women_ministry',
      churchMembers,
      churchChildren,
      ws.members,
      ageReferenceYear
    );
  }, [unitId, churchMembers, churchChildren, ws.members, ageReferenceYear]);

  // Member Modal State
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [mName, setMName] = useState('');
  const [mGender, setMGender] = useState<'ወ' | 'ሴ'>('ወ');
  const [mAge, setMAge] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mRole, setMRole] = useState('');
  const [mEducation, setMEducation] = useState('');
  const [mStatus, setMStatus] = useState('ንቁ');
  const [mJoinDate, setMJoinDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [mNotes, setMNotes] = useState('');
  const [mPhoto, setMPhoto] = useState<PersonPhotoValue>({});

  // Activity Modal State
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<number | null>(null);
  const [aDate, setADate] = useState(() => new Date().toISOString().split('T')[0]);
  const [aTitle, setATitle] = useState('');
  const [aCategory, setACategory] = useState('');
  const [aLocation, setALocation] = useState('');
  const [aParticipants, setAParticipants] = useState('');
  const [aStatus, setAStatus] = useState<'ታቅዷል' | 'በሂደት ላይ' | 'ተጠናቋል'>('ተጠናቋል');
  const [aSummary, setASummary] = useState('');
  const [aLinkedPlanId, setALinkedPlanId] = useState<number | ''>('');
  const [aLinkedQuantity, setALinkedQuantity] = useState('1');
  const [confirmDeleteActivityId, setConfirmDeleteActivityId] = useState<number | null>(null);

  // Finance Modal State
  const [isFinanceModalOpen, setIsFinanceModalOpen] = useState(false);
  const [editingFinanceId, setEditingFinanceId] = useState<number | null>(null);
  const [fDate, setFDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [fType, setFType] = useState<'ገቢ' | 'ወጪ'>('ገቢ');
  const [fCategory, setFCategory] = useState('');
  const [fDescription, setFDescription] = useState('');
  const [fAmount, setFAmount] = useState('');
  const [fReceipt, setFReceipt] = useState('');
  const [biblePaymentFormSeed, setBiblePaymentFormSeed] = useState<PaymentFormExternalSeed | null>(null);
  const [deptExpenseVoucherSeed, setDeptExpenseVoucherSeed] = useState<PaymentFormExternalSeed | null>(null);
  const [isExpenseVoucherModalOpen, setIsExpenseVoucherModalOpen] = useState(false);


  // Derived Member Gender Counts (Male / Female / Total)
  const memberCounts = useMemo(() => {
    let male = 0;
    let female = 0;
    let unspecified = 0;
    ws.members.forEach((m) => {
      const g = String(m.gender || '').trim();
      if (g === 'ወ' || g.includes('ወንድ')) male += 1;
      else if (g === 'ሴ' || g.includes('ሴት')) female += 1;
      else unspecified += 1;
    });
    return { male, female, unspecified, total: ws.members.length };
  }, [ws.members]);

  // Derived Finance Summary
  const financeSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    ws.finances.forEach((f) => {
      const amt = Number(f.amount) || 0;
      if (f.type === 'ገቢ') income += amt;
      else expense += amt;
    });
    return { income, expense, balance: income - expense };
  }, [ws.finances]);

  const [showAllHeaderMinisters, setShowAllHeaderMinisters] = useState(false);

  const primarySectorLeaders = useMemo(() => {
    const list = ws.leaders || [];
    if (list.length === 0) return [];
    const active = list.filter(
      (l) => !l.status || l.status === 'ንቁ' || l.status === 'በአገልግሎት ላይ'
    );
    const pool = active.length > 0 ? active : list;
    const scoreRole = (role: string | undefined) => {
      const r = role || '';
      if (r.includes('ዋና ሰብሳቢ') || r.includes('ዘርፍ መሪ') || r.includes('መሪ /')) return 0;
      if (
        r.includes('ሰብሳቢ') ||
        r.includes('አስተባባሪ') ||
        r.includes('ኃላፊ') ||
        r.includes('ርዕሰ') ||
        r.includes('መሪ')
      ) {
        return 1;
      }
      return 2;
    };
    const sorted = [...pool].sort((a, b) => scoreRole(a.roleTitle) - scoreRole(b.roleTitle));
    return unitId === 'elders_council' ? sorted.slice(0, 1) : sorted.slice(0, 3);
  }, [ws.leaders, unitId]);

  const assignedSectorMinisters = useMemo(() => {
    if (unitId === 'admin_finance') return [];
    const leaderKeys = new Set(
      primarySectorLeaders
        .map((l) => stripEthiopianHonorificTitles(l.name))
        .filter(Boolean)
    );
    return findSectorCoordinatorHRRecords(unitId, adminHrRecords, ws.leaders || [])
      .matchedForSector.filter((r) => r.category !== 'admin_staff')
      .filter((r) => {
        const k = stripEthiopianHonorificTitles(r.name);
        return !k || !leaderKeys.has(k);
      });
  }, [unitId, adminHrRecords, ws.leaders, primarySectorLeaders]);

  // Filtered Lists
  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return ws.members.filter((m) => {
      if (memberRoleFilter !== 'all' && m.roleOrClass !== memberRoleFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        m.roleOrClass.toLowerCase().includes(q) ||
        (m.notes || '').toLowerCase().includes(q)
      );
    });
  }, [ws.members, memberSearch, memberRoleFilter]);

  const filteredActivities = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return [...ws.activities]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .filter((a) => {
        if (!q) return true;
        return (
          a.title.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          (a.locationOrGroup || '').toLowerCase().includes(q) ||
          (a.summary || '').toLowerCase().includes(q)
        );
      });
  }, [ws.activities, activitySearch]);

  const filteredFinances = useMemo(() => {
    const q = financeSearch.trim().toLowerCase();
    return [...ws.finances]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .filter((f) => {
        if (financeTypeFilter !== 'all' && f.type !== financeTypeFilter) return false;
        if (!q) return true;
        return (
          f.category.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          (f.receiptOrRef || '').toLowerCase().includes(q)
        );
      });
  }, [ws.finances, financeTypeFilter, financeSearch]);

  // Matching candidates from Church Master Registry for Women/Youth/Men ministries
  const churchSyncCandidates = useMemo(() => {
    if (!unit?.churchMemberSyncFilter) return [];
    const yearNum = parseInt(currentYear, 10) || 2018;
    const householdMap =
      unit.churchMemberSyncFilter === 'women' ||
      unit.churchMemberSyncFilter === 'women_ministry'
        ? buildHouseholdContextMap(churchMembers, yearNum)
        : null;

    return churchMembers.filter((cm) => {
      const g = String(cm.gender || '').trim();
      const ageNum = parseMemberNumericAge(cm.age, yearNum);
      if (unit.churchMemberSyncFilter === 'women_ministry' && householdMap) {
        if (!isFemaleMember(cm)) return false;
        if (ageNum !== null && ageNum > 29) return true;
        return isMarriedWife(cm, householdMap, yearNum);
      }
      if (unit.churchMemberSyncFilter === 'women' && householdMap) {
        // ሴቶች መተሳሰብ ዘርፍ ውስጥ መካተት ያለባቸው የባል ሚስት የሆኑ (ባለትዳር) ሴቶች ብቻ ናቸው
        return isMarriedWife(cm, householdMap, yearNum);
      }
      if (unit.churchMemberSyncFilter === 'men') {
        return (g === 'ወ' || g.includes('ወንድ')) && (ageNum === null || ageNum >= 18);
      }
      if (unit.churchMemberSyncFilter === 'youth') {
        return ageNum !== null && ageNum >= 15 && ageNum <= 29;
      }
      return false;
    });
  }, [churchMembers, unit?.churchMemberSyncFilter, currentYear]);

  if (!unit) return null;

  const handleSyncFromChurchMaster = () => {
    if (!unit.churchMemberSyncFilter || churchSyncCandidates.length === 0) return;
    const yearNum = parseInt(currentYear, 10) || 2018;
    const existingNames = new Set(ws.members.map((m) => m.name.trim()));
    const toAdd: DepartmentMemberRecord[] = [];
    churchSyncCandidates.forEach((cm) => {
      const cleanName = String(cm.name || '').trim();
      if (!cleanName || existingNames.has(cleanName)) return;
      existingNames.add(cleanName);
      const parsedAge = parseMemberNumericAge(cm.age, yearNum);
      const isOver29 = parsedAge !== null && parsedAge > 29;
      toAdd.push({
        id: generateUniqueId(),
        name: cleanName,
        gender: cm.gender === 'ሴ' || String(cm.gender).includes('ሴት') ? 'ሴ' : 'ወ',
        age: cm.age,
        phone: cm.phone,
        roleOrClass:
          unit.churchMemberSyncFilter === 'women_ministry'
            ? isOver29
              ? 'መደበኛ አባል (ከ29 ዓመት በላይ)'
              : 'ባለትዳር አባል (ከ29 ዓመት በታች - በፈቃድ)'
            : unit.roleOptions[unit.roleOptions.length - 1] || 'መደበኛ አባል',
        educationOrLevel: cm.educationLevel,
        status: 'ንቁ',
        notes:
          unit.churchMemberSyncFilter === 'women_ministry'
            ? `${cm.chapel ? `ከ${cm.chapel} ቋት · ` : ''}${
                isOver29 ? 'ጠቅላላ ጉባኤ (ከ29 ዓመት በላይ)' : 'ባለትዳር (ከ29 ዓመት በታች - በፈቃድ)'
              }`
            : unit.churchMemberSyncFilter === 'women'
            ? `${cm.chapel ? `ከ${cm.chapel} ቋት · ` : ''}የባል ሚስት (ባለትዳር)`
            : cm.chapel
            ? `ከ${cm.chapel} ቋት`
            : 'ከዋናው ቋት'
      });
    });

    if (toAdd.length === 0) {
      setSyncNotice('ሁሉም ተዛማጅ አባላት ቀድሞውኑ በዚህ ዝርዝር ውስጥ ተካተዋል።');
      setTimeout(() => setSyncNotice(''), 4000);
      return;
    }

    onUpdateDepartmentData(unitId, (prev) => ({
      ...prev,
      members: [...prev.members, ...toAdd]
    }));
    setSyncNotice(`✓ ${toAdd.length} አባላት ከዋናው የቤተክርስቲያን መረጃ ቋት ወደ ${unit.name} ገብተዋል!`);
    setTimeout(() => setSyncNotice(''), 6000);
  };

  // Member CRUD
  const openAddMember = () => {
    setEditingMemberId(null);
    setMName('');
    setMGender(
      unit.churchMemberSyncFilter === 'women' || unit.churchMemberSyncFilter === 'women_ministry'
        ? 'ሴ'
        : 'ወ'
    );
    setMAge('');
    setMPhone('');
    setMRole(unit.roleOptions[0] || 'አባል');
    setMEducation('');
    setMStatus('ንቁ');
    setMJoinDate(new Date().toISOString().split('T')[0]);
    setMNotes('');
    setMPhoto({});
    setIsMemberModalOpen(true);
  };

  const openEditMember = (rec: DepartmentMemberRecord) => {
    setEditingMemberId(rec.id);
    setMName(rec.name);
    setMGender(rec.gender === 'ሴ' ? 'ሴ' : 'ወ');
    setMAge(rec.age !== undefined ? String(rec.age) : '');
    setMPhone(rec.phone || '');
    setMRole(rec.roleOrClass || unit.roleOptions[0] || 'አባል');
    setMEducation(rec.educationOrLevel || '');
    setMStatus(rec.status || 'ንቁ');
    setMJoinDate(rec.joinDate || new Date().toISOString().split('T')[0]);
    setMNotes(rec.notes || '');
    setMPhoto({
      photoDataUrl: rec.photoDataUrl,
      photoStorageKey: rec.photoStorageKey,
      photoName: rec.photoName,
      photoUpdatedAt: rec.photoUpdatedAt
    });
    setIsMemberModalOpen(true);
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    const isWomenOnlyUnit =
      unit.churchMemberSyncFilter === 'women' || unit.churchMemberSyncFilter === 'women_ministry';
    const existingMember = editingMemberId ? ws.members.find((m) => m.id === editingMemberId) : undefined;
    const record: DepartmentMemberRecord = {
      ...(existingMember || {}),
      id: editingMemberId ?? generateUniqueId(),
      name: mName.trim(),
      gender: isWomenOnlyUnit ? 'ሴ' : mGender,
      age: mAge.trim() ? Number(mAge) || mAge.trim() : undefined,
      phone: mPhone.trim() || undefined,
      roleOrClass: mRole.trim() || 'አባል',
      educationOrLevel: mEducation.trim() || undefined,
      status: mStatus,
      joinDate: mJoinDate || existingMember?.joinDate || new Date().toISOString().split('T')[0],
      notes: mNotes.trim() || undefined,
      photoDataUrl: mPhoto.photoDataUrl,
      photoStorageKey: mPhoto.photoStorageKey,
      photoName: mPhoto.photoName,
      photoUpdatedAt: mPhoto.photoUpdatedAt
    };

    onUpdateDepartmentData(unitId, (prev) => ({
      ...prev,
      members: editingMemberId
        ? prev.members.map((m) => (m.id === editingMemberId ? record : m))
        : [...prev.members, record]
    }));
    setIsMemberModalOpen(false);
  };

  const handleDeleteMemberRow = (id: number) => {
    if (!window.confirm('ይህን አባል/መዝገብ መሰረዝ ይፈልጋሉ?')) return;
    onUpdateDepartmentData(unitId, (prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== id)
    }));
  };

  const detectedActivityQuarter = useMemo(
    () => detectEthiopianQuarterFromDate(aDate),
    [aDate]
  );

  // Activity CRUD
  const openAddActivity = () => {
    setEditingActivityId(null);
    setADate(getTodayIsoDateTime());
    setATitle('');
    setACategory(unit.activityCategories[0] || 'መደበኛ አገልግሎት');
    setALocation('');
    setAParticipants('');
    setAStatus(
      (resolvedSettings.defaultActivityStatus as 'ታቅዷል' | 'በሂደት ላይ' | 'ተጠናቋል') || 'ተጠናቋል'
    );
    setASummary('');
    setALinkedPlanId('');
    setALinkedQuantity('1');
    setIsActivityModalOpen(true);
  };

  const openEditActivity = (act: DepartmentActivityRecord) => {
    setEditingActivityId(act.id);
    setADate(act.date);
    setATitle(act.title);
    setACategory(act.category);
    setALocation(act.locationOrGroup || '');
    setAParticipants(act.participantsCount !== undefined ? String(act.participantsCount) : '');
    setAStatus(act.status);
    setASummary(act.summary || '');
    setALinkedPlanId(act.linkedPlanId ?? '');
    setALinkedQuantity(act.linkedQuantity !== undefined ? String(act.linkedQuantity) : '1');
    setIsActivityModalOpen(true);
  };

  const handleSaveActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aTitle.trim()) return;
    const actId = editingActivityId ?? generateUniqueId();
    const linkedPlan = aLinkedPlanId !== '' ? ws.plans.find((p) => p.id === aLinkedPlanId) : undefined;
    const parsedQty = Math.max(0, Number(aLinkedQuantity) || 0);
    const detected = detectEthiopianQuarterFromDate(aDate);
    const resolvedQuarter: PlanQuarterKey = detected?.quarter ?? 'q1';

    const record: DepartmentActivityRecord = {
      id: actId,
      date: aDate,
      title: aTitle.trim(),
      category: aCategory.trim() || 'አገልግሎት',
      locationOrGroup: aLocation.trim() || undefined,
      participantsCount: aParticipants.trim() ? parseInt(aParticipants, 10) || 0 : undefined,
      status: aStatus,
      summary: aSummary.trim() || undefined,
      linkedPlanId: linkedPlan ? linkedPlan.id : undefined,
      linkedPlanTask: linkedPlan ? linkedPlan.task : undefined,
      linkedQuarter: linkedPlan ? resolvedQuarter : undefined,
      linkedQuantity: linkedPlan ? parsedQty : undefined
    };

    onUpdateDepartmentData(unitId, (prev) => {
      const updatedActivities = editingActivityId
        ? prev.activities.map((a) => (a.id === editingActivityId ? record : a))
        : [record, ...prev.activities];

      const shouldSyncExecution = Boolean(linkedPlan && aStatus === 'ተጠናቋል' && parsedQty > 0);

      const updatedPlans = prev.plans.map((p) => {
        const existingLogs = p.executionLogs || [];
        const withoutLinked = existingLogs.filter((l) => l.linkedActivityId !== actId);
        const hadLinkedBefore = withoutLinked.length !== existingLogs.length;

        if (shouldSyncExecution && linkedPlan && p.id === linkedPlan.id) {
          const existingEntry = existingLogs.find((l) => l.linkedActivityId === actId);
          const nextEntry: PlanExecutionLogEntry = {
            id: existingEntry?.id ?? generateUniqueId(),
            date: aDate,
            quarter: resolvedQuarter,
            quantity: parsedQty,
            workTitle: aTitle.trim(),
            locationOrNotes: aLocation.trim() || aSummary.trim() || undefined,
            linkedActivityId: actId,
            recordedAt: existingEntry?.recordedAt || new Date().toISOString()
          };
          return reconcilePlanWithExecutionLogs(p, [...withoutLinked, nextEntry]);
        }

        if (hadLinkedBefore) {
          return reconcilePlanWithExecutionLogs(p, withoutLinked);
        }

        return p;
      });

      return {
        ...prev,
        activities: updatedActivities,
        plans: updatedPlans
      };
    });
    setIsActivityModalOpen(false);
  };

  const handleDeleteActivity = (id: number) => {
    onUpdateDepartmentData(unitId, (prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== id),
      plans: prev.plans.map((p) => {
        const logs = p.executionLogs || [];
        const filtered = logs.filter((l) => l.linkedActivityId !== id);
        if (filtered.length === logs.length) return p;
        return reconcilePlanWithExecutionLogs(p, filtered);
      })
    }));
    setConfirmDeleteActivityId(null);
  };

  // Finance CRUD
  const openAddFinance = () => {
    setEditingFinanceId(null);
    setFDate(getTodayIsoDateTime());
    setFType('ገቢ');
    setFCategory(unit.financeCategories[0] || 'መደበኛ ገቢ/ወጪ');
    setFDescription('');
    setFAmount('');
    setFReceipt('');
    setIsFinanceModalOpen(true);
  };

  const openEditFinance = (fin: DepartmentFinanceRecord) => {
    setEditingFinanceId(fin.id);
    setFDate(fin.date);
    setFType(fin.type);
    setFCategory(fin.category);
    setFDescription(fin.description);
    setFAmount(String(fin.amount));
    setFReceipt(fin.receiptOrRef || '');
    setIsFinanceModalOpen(true);
  };

  const handleSaveFinance = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = parseFloat(fAmount);
    if (!fDescription.trim() || isNaN(numericAmt) || numericAmt < 0) return;
    const record: DepartmentFinanceRecord = {
      id: editingFinanceId ?? generateUniqueId(),
      date: fDate,
      type: fType,
      category: fCategory.trim() || 'ጠቅላላ',
      description: fDescription.trim(),
      amount: numericAmt,
      receiptOrRef: fReceipt.trim() || undefined
    };
    onUpdateDepartmentData(unitId, (prev) => ({
      ...prev,
      finances: editingFinanceId
        ? prev.finances.map((f) => (f.id === editingFinanceId ? record : f))
        : [record, ...prev.finances]
    }));
    setIsFinanceModalOpen(false);
  };

  const handleDeleteFinance = (id: number) => {
    if (!window.confirm('ይህን የሂሳብ መዝገብ መሰረዝ ይፈልጋሉ?')) return;
    onUpdateDepartmentData(unitId, (prev) => ({
      ...prev,
      finances: prev.finances.filter((f) => f.id !== id)
    }));
  };

  const handleOpenExpenseOrderForm = (fin?: DepartmentFinanceRecord) => {
    const inferredType = fin
      ? inferExpenseOrderTypeFromText(fin.category, fin.description)
      : unitId === 'bible_school'
      ? 'teacher_payment'
      : 'goods_purchase';
    const seed: PaymentFormExternalSeed = {
      requestId: Date.now(),
      financeRecord: fin,
      expenseType: inferredType
    };
    if (unitId === 'bible_school') {
      setBiblePaymentFormSeed(seed);
      setActiveSubTab('bible_payment_form');
    } else {
      setDeptExpenseVoucherSeed(seed);
      setIsExpenseVoucherModalOpen(true);
    }
  };

  const handleExportDepartmentExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const memberRows = [
      [`${unit.name} — የአባላት ዝርዝር (${currentYear} ዓ/ም)`],
      [`ወንድ: ${memberCounts.male} | ሴት: ${memberCounts.female} | ጠቅላላ: ${memberCounts.total}`],
      [],
      ['ተ.ቁ', 'ሙሉ ስም', 'ጾታ', 'ዕድሜ', unit.roleColumnLabel, 'ትምህርት/ደረጃ', 'ስልክ', 'ሁኔታ', 'ማስታወሻ'],
      ...ws.members.map((m, i) => [
        i + 1,
        m.name,
        m.gender,
        m.age ?? '-',
        m.roleOrClass,
        m.educationOrLevel || '-',
        m.phone || '-',
        m.status,
        m.notes || '-'
      ])
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(memberRows), 'አባላት');

    const activityRows = [
      [`${unit.name} — የአገልግሎት እንቅስቃሴዎች`],
      [],
      ['ተ.ቁ', 'ቀን', 'ርዕስ / ተግባር', 'ምድብ', 'ቦታ/ቡድን', 'ተሳታፊ', 'ሁኔታ', 'ማብራሪያ'],
      ...ws.activities.map((a, i) => [
        i + 1,
        formatDualDateTimeText(a.date, '-'),
        a.title,
        a.category,
        a.locationOrGroup || '-',
        a.participantsCount ?? '-',
        a.status,
        a.summary || '-'
      ])
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(activityRows), 'እንቅስቃሴዎች');

    if (unit.supportsFinance) {
      const finRows = [
        [`${unit.name} — የፋይናንስ መዝገብ`],
        [`ጠቅላላ ገቢ: ${financeSummary.income} | ጠቅላላ ወጪ: ${financeSummary.expense} | ቀሪ ሂሳብ: ${financeSummary.balance}`],
        [],
        ['ተ.ቁ', 'ቀንና ሰዓት', 'ዓይነት', 'ምድብ', 'መግለጫ', 'መጠን (ብር)', 'ደረሰኝ/ማጣቀሻ'],
        ...ws.finances.map((f, i) => [
          i + 1,
          formatDualDateTimeText(f.date, '-'),
          f.type,
          f.category,
          f.description,
          f.amount,
          f.receiptOrRef || '-'
        ])
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(finRows), 'ፋይናንስ');
    }

    if (unitId === 'love_compassion' && (ws.beneficiaryRecords || []).length > 0) {
      const benRows = [
        [`ፍቅርና ርኅራሄ — ቋሚና ጊዜያዊ ተረጂዎች (${currentYear} ዓ/ም)`],
        [],
        ['ተ.ቁ', 'ዓይነት', 'ሙሉ ስም', 'ጾታ', 'ዕድሜ', 'የድጋፍ ዘርፍ', 'መጠን (ብር)', 'ቻፕል', 'ስልክ', 'ሁኔታ'],
        ...(ws.beneficiaryRecords || []).map((b, i) => [
          i + 1,
          b.supportType === 'permanent' ? 'ቋሚ ተረጂ' : 'ጊዜያዊ ተረጂ',
          b.name,
          b.gender,
          b.age ?? '-',
          b.aidCategory,
          b.monthlyAidAmount ?? 0,
          b.chapel || '-',
          b.phone || '-',
          b.status
        ])
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(benRows), 'ቋሚና_ጊዜያዊ_ተረጂ');
    }

    if (unitId === 'evangelism' && (ws.missionaryRecords || []).length > 0) {
      const misRows = [
        [`የወንጌል አገልግሎት — ሚሽነሪዎች (${currentYear} ዓ/ም)`],
        [],
        ['ተ.ቁ', 'የሚሽነሪ ምድብ', 'ሙሉ ስም', 'ጾታ', 'ስልክ ቁጥር', 'ያሉበት ክልል / የአገልግሎት ቦታ', 'የትምህርት ደረጃ', 'ላኪ አካል', 'ወርሃዊ ድጋፍ (ብር)', 'ሁኔታ'],
        ...(ws.missionaryRecords || []).map((mr, i) => [
          i + 1,
          mr.scope === 'international'
            ? 'አለም አቀፋዊ ሚሽነሪ'
            : mr.scope === 'national'
            ? 'አገር አቀፋዊ ሚሽነሪ'
            : mr.scope === 'regional'
            ? 'ክልላዊ ሚሽነሪ'
            : 'አከባቢያዊ ሚሽነሪ',
          mr.name,
          mr.gender,
          mr.phone || '-',
          mr.missionField,
          mr.educationLevel || '-',
          mr.sendingOrganization || '-',
          mr.monthlySupportAmount ?? 0,
          mr.status
        ])
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(misRows), 'ሚሽነሪዎች');
    }

    if ((ws.leaders || []).length > 0) {
      const leaderRows = [
        [`${unit.name} — የመሪዎች ስም ዝርዝር (${currentYear} ዓ/ም)`],
        [],
        ['ተ.ቁ', 'ሙሉ ስም', 'ጾታ', 'የአመራር ድርሻ / ኃላፊነት', 'ስልክ', 'የጀመሩበት ቀን', 'ሁኔታ', 'ማስታወሻ'],
        ...(ws.leaders || []).map((ldr, i) => [
          i + 1,
          ldr.name,
          ldr.gender,
          ldr.roleTitle,
          ldr.phone || '-',
          formatDualDateText(ldr.termOrStartDate, '-'),
          ldr.status,
          ldr.notes || '-'
        ])
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(leaderRows), 'የመሪዎች_ስም_ዝርዝር');
    }

    if (unitId === 'spiritual_council' && (ws.historicalLeaders || []).length > 0) {
      const histRows = [
        ['በየጊዜው ያገለገሉ መሪዎች መዝገብ (ዓ/ም · ዘርፍ · የተሰጠው ኃላፊነት)'],
        [],
        ['ተ.ቁ', 'ያገለገሉበት ዓ/ም', 'ሙሉ ስም', 'ጾታ', 'ያገለገሉበት ዘርፍ', 'ቻፕል', 'የተሰጠው ኃላፊነት', 'ስልክ', 'ሁኔታ', 'ማስታወሻ'],
        ...(ws.historicalLeaders || []).map((hl, i) => [
          i + 1,
          hl.serviceYear,
          hl.name,
          hl.gender,
          hl.sectorName,
          hl.chapelName || '-',
          hl.responsibility,
          hl.phone || '-',
          hl.status,
          hl.notes || '-'
        ])
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(histRows), 'የየዘመናቱ_መሪዎች');
    }

    if (unitId === 'spiritual_council' && (ws.spiritualMovements || []).length > 0) {
      const catNames: Record<string, string> = {
        incoming_transfer: 'በመሸኛ የሚመጡ',
        outgoing_transfer: 'በመሸኛ የሚወጡ',
        deceased: 'የሚሞቱ',
        newlywed: 'አዲስ ተጋቢዎች'
      };
      const movRows = [
        ['የመንፈሳዊ ዘርፍ — በመሸኛ የሚመጡ/የሚወጡ፣ የሚሞቱና አዲስ ተጋቢዎች'],
        [],
        ['ተ.ቁ', 'ዓ/ም', 'ምድብ', 'ሙሉ ስም', 'ሙሽራዋ / ተጓዳኝ', 'ጾታ', 'ቻፕል', 'ስልክ', 'ቀን', 'ቤተክርስቲያን / ቦታ', 'ቁጥር / ሁኔታ', 'ማስታወሻ'],
        ...(ws.spiritualMovements || []).map((sm, idx) => [
          idx + 1,
          sm.year || currentYear,
          catNames[sm.category] || sm.category,
          sm.personName,
          sm.spouseName || sm.bereavedFamilyContact || '-',
          sm.gender || '-',
          sm.chapel || '-',
          sm.phone || '-',
          formatDualDateText(sm.eventDate, '-'),
          sm.churchName || sm.burialPlace || sm.ceremonyPlace || '-',
          sm.letterRefNumber || sm.certificateNumber || sm.consolationVisitStatus || '-',
          sm.notes || '-'
        ])
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(movRows), 'መሸኛ_ሞት_አዲስ_ተጋቢዎች');
    }

    if (unitId === 'bible_school') {
      if ((ws.bibleSchoolStudents || []).length > 0) {
        const bsStudentRows = [
          [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የድግሪ እና የድፕሎማ ተማሪዎች (${currentYear} ዓ/ም)`],
          [],
          ['ተ.ቁ', 'መለያ ቁጥር', 'ሙሉ ስም', 'ጾታ', 'ፕሮግራም', 'ደረጃ', 'ሰሚስተር', 'ቻፕል', 'ስልክ', 'የተከፈለ (ብር)', 'ደረሰኝ', 'ሁኔታ'],
          ...(ws.bibleSchoolStudents || []).map((st, idx) => [
            idx + 1,
            st.studentCode || '-',
            st.name,
            st.gender,
            st.program === 'degree' ? 'ድግሪ (Degree)' : 'ድፕሎማ (Diploma)',
            st.yearLevel,
            st.semester === 'sem1' ? '1ኛ ሰሚስተር' : st.semester === 'sem2' ? '2ኛ ሰሚስተር' : 'ክረምት / ልዩ',
            st.chapel || '-',
            st.phone || '-',
            st.paidAmount || 0,
            st.receiptNumber || '-',
            st.status
          ])
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bsStudentRows), 'የድግሪና_ድፕሎማ_ተማሪዎች');
      }
      if ((ws.bibleSchoolFeeDecisions || []).length > 0) {
        const bsFeeRows = [
          [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የሰሚስተሩ ክፍያ ውሳኔ (${currentYear} ዓ/ም)`],
          [],
          ['ተ.ቁ', 'ዓ/ም', 'ሰሚስተር', 'ፕሮግራም', 'ትምህርት (ብር)', 'ምዝገባ (ብር)', 'መጽሐፍ/ፈተና', 'ጠቅላላ (ብር)', 'ውሳኔ ቁጥር', 'ያጸደቀው አካል'],
          ...(ws.bibleSchoolFeeDecisions || []).map((fd, idx) => [
            idx + 1,
            fd.year,
            fd.semester === 'sem1' ? '1ኛ ሰሚስተር' : fd.semester === 'sem2' ? '2ኛ ሰሚስተር' : 'ክረምት / ልዩ',
            fd.program === 'degree' ? 'ድግሪ (Degree)' : 'ድፕሎማ (Diploma)',
            fd.tuitionAmount,
            fd.registrationFee,
            fd.bookAndExamFee,
            (Number(fd.tuitionAmount) || 0) + (Number(fd.registrationFee) || 0) + (Number(fd.bookAndExamFee) || 0),
            fd.decisionRef || '-',
            fd.approvedBy || '-'
          ])
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bsFeeRows), 'የሰሚስተር_ክፍያ_ውሳኔ');
      }
      if ((ws.bibleSchoolTeachers || []).length > 0) {
        const bsTeacherRows = [
          [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የመምህራን ፕሮፋይል (${currentYear} ዓ/ም)`],
          [],
          ['ተ.ቁ', 'ሙሉ ስም', 'ጾታ', 'የትምህርት ደረጃ', 'ፕሮግራም', 'የሚያስተምሯቸው ትምህርቶች', 'ቅጥር', 'ወርሃዊ አበል (ብር)', 'ስልክ', 'ሁኔታ'],
          ...(ws.bibleSchoolTeachers || []).map((bt, idx) => [
            idx + 1,
            bt.name,
            bt.gender,
            bt.qualification,
            bt.programScope === 'both' ? 'ድግሪና ድፕሎማ' : bt.programScope === 'degree' ? 'ድግሪ' : 'ድፕሎማ',
            bt.coursesTaught,
            bt.employmentType,
            bt.monthlyCompensation || 0,
            bt.phone || '-',
            bt.status
          ])
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bsTeacherRows), 'የትቤት_መምህራን_ፕሮፋይል');
      }
      if ((ws.bibleSchoolCourses || []).length > 0) {
        const bsCourseRows = [
          [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የትምህርት ዓይነቶች ዝርዝር (${currentYear} ዓ/ም)`],
          [],
          ['ተ.ቁ', 'ኮድ / መለያ', 'የትምህርት ስም', 'English Title', 'ፕሮግራም', 'ዓ/ም', 'ደረጃ', 'ሰሚስተር', 'መርሐግብር', 'ክሬዲት ሰዓት', 'መምህር', 'ዘርፍ', 'ውጤት / ተማሪዎች', 'ሁኔታ'],
          ...(ws.bibleSchoolCourses || []).map((c, idx) => [
            idx + 1,
            c.courseCode || c.sourceId || '-',
            c.title,
            c.titleEn || '-',
            c.program === 'both' ? 'ድግሪና ድፕሎማ' : c.program === 'degree' ? 'ድግሪ' : 'ድፕሎማ',
            c.academicYear || '-',
            c.yearLevel || '-',
            c.semester || '-',
            c.schedule || '-',
            c.creditHours ?? '-',
            c.instructorName || 'አልተመደበም',
            c.category || '-',
            c.enrolledStudentCount !== undefined ? `${c.gradedStudentCount ?? 0}/${c.enrolledStudentCount}` : '-',
            c.status
          ])
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bsCourseRows), 'የትምህርት_ዓይነቶች');
      }
      if ((ws.bibleSchoolGrades || []).length > 0) {
        const bsGradeRows = [
          [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የተማሪዎች ውጤቶች (${currentYear} ዓ/ም)`],
          [],
          ['ተ.ቁ', 'መለያ ቁጥር', 'የተማሪ ስም', 'ጾታ', 'ፕሮግራም', 'ዓ/ም', 'ሰሚስተር', 'ደረጃ', 'ኮርስ ኮድ', 'የኮርስ ስም', 'ክሬዲት', 'መምህር', 'ጠቅላላ (100)', 'ፊደል', 'GP', 'ሁኔታ', 'ማስታወሻ'],
          ...(ws.bibleSchoolGrades || []).map((gr, idx) => [
            idx + 1,
            gr.studentCode || '-',
            gr.studentName,
            gr.gender || '-',
            gr.program === 'diploma' ? 'ድፕሎማ (Diploma)' : 'ድግሪ (Degree)',
            gr.academicYear,
            gr.semester === 'sem1' ? '1ኛ ሰሚስተር' : gr.semester === 'sem2' ? '2ኛ ሰሚስተር' : 'ክረምት / ልዩ',
            gr.yearLevel,
            gr.courseCode || '-',
            gr.courseTitle,
            gr.creditHours ?? 3,
            gr.instructorName || '-',
            gr.totalScore,
            gr.letterGrade,
            gr.gradePoint ?? 0,
            gr.status,
            gr.remarks || '-'
          ])
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bsGradeRows), 'የተማሪዎች_ውጤቶች');
      }
      if ((ws.bibleSchoolTeacherPayments || []).length > 0) {
        const bsPayRows = [
          [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የመምህራን ኮርስ ክፍያ (${currentYear} ዓ/ም)`],
          [],
          ['ተ.ቁ', 'ዓ/ም', 'ሰሚስተር', 'መምህር', 'ኮርስ', 'ፕሮግራም', 'ክሬዲት', 'ተመን', 'ጠቅላላ ክፍያ', 'የተከፈለ', 'ሁኔታ', 'ቀን'],
          ...(ws.bibleSchoolTeacherPayments || []).map((tp, idx) => [
            idx + 1,
            tp.academicYear,
            tp.semester,
            tp.teacherName,
            tp.courseTitle,
            tp.program === 'degree' ? 'ድግሪ' : 'ድፕሎማ',
            tp.creditHours,
            tp.rateUsed,
            tp.totalAmount,
            tp.paidAmount,
            tp.paymentStatus,
            tp.paymentDate
          ])
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bsPayRows), 'የመምህራን_ኮርስ_ክፍያ');
      }
      if ((ws.bibleSchoolStudents || []).length > 0 || ws.bibleSchoolUpperDistribution) {
        const splitReport = buildUpperStructureReports(
          ws.bibleSchoolStudents || [],
          ws.bibleSchoolUpperDistribution,
          currentYear,
          ws.bibleSchoolFeeDecisions
        );
        const semNameAm = (sem: string) =>
          sem === 'sem1' ? '1ኛ ሴሚስተር' : sem === 'sem2' ? '2ኛ ሴሚስተር' : 'ክረምት / ልዩ';
        const bsUpperRows = [
          [`የመጽሐፍ ቅዱስ ትምህርት ቤት — የላይኛው መዋቅር ተለዋዋጭ ክፍፍል (${currentYear} ዓ/ም) — ምዝገባና ሌላ ገቢ 100% ለት/ቤቱ`],
          ['ተከፋይ', 'ሴሚስተር / ፕሮግራም', 'ከፋይ ተማሪ', 'የተገለሉ', 'ጠቅላላ የተከፈለ', 'ምዝገባ/ሌላ (100% ት/ቤት)', 'የትምህርት ክፍያ መሠረት', 'ዋና ጽ/ቤት (ብር)', 'ቀጠና (ብር)', 'ጠቅላላ የላይኛው መዋቅር', 'ት/ቤቱ ጠቅላላ'],
          ...splitReport.combinedSemesterTotals.map((row) => [
            'ጠቅላላ ሴሚስተር (ድግሪ+ድፕሎማ)',
            `${row.academicYear} ${semNameAm(row.semester)}`,
            row.eligibleStudents,
            row.excludedStudents,
            row.grossCollectedTotal,
            row.excludedNonTuitionTotal,
            row.eligiblePaidTotal,
            row.headOfficeAmount,
            row.zonalOfficeAmount,
            row.totalUpperStructureAmount,
            row.schoolRetainedAmount
          ]),
          [],
          ['ፕሮግራም (ተለያይቶ)', 'ሴሚስተር', 'ከፋይ ተማሪ', 'ዋና %', 'ቀጠና %', 'ጠቅላላ የተከፈለ', 'ምዝገባ/ሌላ (100% ት/ቤት)', 'የትምህርት ክፍያ መሠረት', 'ዋና ጽ/ቤት (ብር)', 'ቀጠና (ብር)', 'ት/ቤቱ ጠቅላላ'],
          ...splitReport.separateByProgram.map((row) => [
            row.program === 'degree' ? 'ድግሪ (Degree)' : 'ድፕሎማ (Diploma)',
            `${row.academicYear} ${semNameAm(row.semester)}`,
            row.eligibleStudents,
            `${row.headOfficePct}%`,
            `${row.zonalOfficePct}%`,
            row.grossCollectedTotal,
            row.excludedNonTuitionTotal,
            row.eligiblePaidTotal,
            row.headOfficeAmount,
            row.zonalOfficeAmount,
            row.schoolRetainedAmount
          ])
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bsUpperRows), 'የላይኛው_መዋቅር_ክፍፍል');
      }
    }

    XLSX.writeFile(wb, `${unit.name}_${currentYear}.xlsx`);
  };

  const spiritualPendingCount = useMemo(
    () => submissions.filter((s) => s.status === 'pending_spiritual').length,
    [submissions]
  );

  const spiritualApprovedCount = useMemo(
    () =>
      submissions.filter(
        (s) =>
          s.status === 'approved_spiritual' ||
          s.status === 'forwarded_to_admin' ||
          s.status === 'acknowledged_by_admin'
      ).length,
    [submissions]
  );

  const adminInboxCount = useMemo(
    () =>
      submissions.filter(
        (s) =>
          s.status === 'approved_spiritual' ||
          s.forwardedToAdmin ||
          s.status === 'forwarded_to_admin' ||
          s.status === 'acknowledged_by_admin'
      ).length,
    [submissions]
  );

  const unitSentCount = useMemo(
    () => submissions.filter((s) => s.senderUnitId === unitId).length,
    [submissions, unitId]
  );

  const pendingUnitDispatches = useMemo(
    () => planDispatches.filter((d) => d.targetUnitId === unitId && d.status === 'pending'),
    [planDispatches, unitId]
  );

  const departmentSummaryText = useMemo(() => {
    const completedActs = ws.activities.filter((a) => a.status === 'ተጠናቋል').length;
    const recentActs = ws.activities
      .slice(0, 5)
      .map((a, idx) => `${idx + 1}. ${a.title} (${formatDualDateTimeText(a.date)} — ${a.status})`)
      .join('\n');
    const lines = [
      `የዘርፍ / ክፍል ማጠቃለያ — ${unit?.name || ''} (${currentYear} ዓ/ም)`,
      `- የክፍሉ አባላት፦ ጠቅላላ ${memberCounts.total} (ወንድ ${memberCounts.male}፣ ሴት ${memberCounts.female})`,
      `- የተመዘገቡ የአገልግሎት ተግባራት፦ ${ws.activities.length} (የተጠናቀቁ፦ ${completedActs})`,
      `- የዓመት ዕቅዶች፦ ${ws.plans.length}`
    ];
    if (unit?.supportsFinance) {
      lines.push(
        `- ፋይናንስ፦ ገቢ ${financeSummary.income.toLocaleString()} ብር | ወጪ ${financeSummary.expense.toLocaleString()} ብር | ቀሪ ሂሳብ ${financeSummary.balance.toLocaleString()} ብር`
      );
    }
    if (recentActs) {
      lines.push('', 'የቅርብ ጊዜ ተግባራት፦', recentActs);
    }
    return lines.join('\n');
  }, [unit, currentYear, memberCounts, ws.activities, ws.plans.length, financeSummary]);

  const tabs: { id: SubTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    ...(overviewUnits.length > 0
      ? [
          {
            id: 'overview' as SubTabId,
            label:
              unitId === 'general_assembly'
                ? t(`በጠቅላላ ጉባኤ ስር ያሉ አካላት (${overviewUnits.length})`, `Subordinate Bodies (${overviewUnits.length})`)
                : unitId === 'elders_council'
                ? t(`በሽማግሌዎች ስር ያሉ ክፍሎች (${overviewUnits.length})`, `Managed Units (${overviewUnits.length})`)
                : unitId === 'spiritual_council'
                ? t(
                    `በመንፈሳዊ ዘርፍ ስር ያሉ ዘርፎች እና ዕቅድ/ክንውን (${overviewUnits.length})`,
                    `Spiritual Sectors & Plans (${overviewUnits.length})`
                  )
                : unitId === 'holistic_community'
                ? t(
                    `በስሩ የሚመራ የልማት ዘርፍ (${overviewUnits.length})`,
                    `Managed Development Sector (${overviewUnits.length})`
                  )
                : t('የመዋቅር ማጠቃለያ', 'Sub-Units Overview'),
            icon: BarChart3
          }
        ]
      : []),
    ...(unitId === 'auditor'
      ? [
          {
            id: 'auditor_control' as SubTabId,
            label: t('የኦዲት መቆጣጠሪያና ሰኔ 30 መዝጊያ (አንቀጽ 37)', 'Audit Desk & Fiscal Close (Art. 37)'),
            icon: Scale
          }
        ]
      : []),
    ...(unit.hasChurchRegistry
      ? [
          { id: 'church_registry' as SubTabId, label: t('የቤተክርስቲያን መረጃ ቋት', 'Church Master Registry'), icon: Database },
          { id: 'church_stats' as SubTabId, label: t('አጠቃላይ ስታቲስቲክስ (ወ/ሴ/ድምር)', 'Overview Statistics (M/F/Total)'), icon: BarChart3 }
        ]
      : []),
    ...(unitId === 'spiritual_council'
      ? [
          ...(canManageFamilies
            ? [
                {
                  id: 'family_directory' as SubTabId,
                  label: t(
                    `የቤተሰቦች መለያ ኮድ እና አባወራ (${spiritualFamiliesAll.length})`,
                    `Families & Family IDs (${spiritualFamiliesAll.length})`
                  ),
                  icon: Users
                }
              ]
            : []),
          {
            id: 'spiritual_master_plan' as SubTabId,
            label: t(`የ${currentYear} የመንፈሳዊ ዘርፍ ቋሚ ዕቅድ`, `${currentYear} Spiritual Sector Master Plan`),
            icon: FileSpreadsheet
          },
          {
            id: 'all_sector_leaders' as SubTabId,
            label: t(
              `የሁሉም ዘርፎች መሪዎች (${CHURCH_ORG_UNITS.reduce((s, u) => s + (departmentDataMap[u.id]?.leaders?.length || 0), 0)})`,
              `All Sectors Leaders (${CHURCH_ORG_UNITS.reduce((s, u) => s + (departmentDataMap[u.id]?.leaders?.length || 0), 0)})`
            ),
            icon: Building2
          },
          {
            id: 'historical_leaders' as SubTabId,
            label: t(
              `የየዘመናቱ መሪዎች መዝገብ (${(ws.historicalLeaders || []).length})`,
              `Historical Leaders (${(ws.historicalLeaders || []).length})`
            ),
            icon: History
          },
          {
            id: 'spiritual_movements' as SubTabId,
            label: t(
              `መሸኛ / ሞት / ተጋቢዎች (${(ws.spiritualMovements || []).length})`,
              `Transfers / Deceased / Newlyweds (${(ws.spiritualMovements || []).length})`
            ),
            icon: ArrowLeftRight
          },
          {
            id: 'spiritual_review' as SubTabId,
            label: t(`የቀረቡ ዕቅድ/ሪፖርት/ደብዳቤ (${spiritualPendingCount})`, `Pending Review (${spiritualPendingCount})`),
            icon: Inbox
          },
          {
            id: 'spiritual_approved' as SubTabId,
            label: t(`የጸደቁ ሰነዶች ማህደር (${spiritualApprovedCount})`, `Approved Archive (${spiritualApprovedCount})`),
            icon: CheckCircle2
          },
          {
            id: 'consolidated_plans' as SubTabId,
            label: t('የ10ሩም ቻፕሎች እና ዘርፎች ዕቅድ/ክንውን', '10 Chapels & Ministries Plans Matrix'),
            icon: Target
          }
        ]
      : []),
    ...(isUnderSpiritualCouncil(unitId)
      ? [
          {
            id: 'send_to_spiritual' as SubTabId,
            label: t(`ለመንፈሳዊ ዘርፍ መላኪያ (${unitSentCount})`, `Send to Spiritual (${unitSentCount})`),
            icon: Send
          }
        ]
      : unitId === 'auditor'
      ? [
          {
            id: 'send_to_authority' as SubTabId,
            label: t(`ለጠቅላላ ጉባኤ የኦዲት ሪፖርት አቅርብ (${unitSentCount})`, `Submit Report to Assembly (${unitSentCount})`),
            icon: Send
          }
        ]
      : unitId === 'holistic_community' ||
        unitId === 'development' ||
        unitId === 'office' ||
        unitId === 'admin_finance'
      ? [
          {
            id: 'send_to_authority' as SubTabId,
            label: t(`ለሽማግሌዎች / ሰብሳቢ መላኪያ (${unitSentCount})`, `Submit to Elders (${unitSentCount})`),
            icon: Send
          }
        ]
      : []),
    ...(unitId === 'admin_finance' || unitId === 'office'
      ? [
          {
            id: 'admin_inbox' as SubTabId,
            label: t(`ከመንፈሳዊ ዘርፍ የጸደቁ (${adminInboxCount})`, `Spiritual Approved (${adminInboxCount})`),
            icon: Inbox
          }
        ]
      : []),
    ...(unitId === 'admin_finance'
      ? [
          {
            id: 'auditor_control' as SubTabId,
            label: t('ገለልተኛ ኦዲተርና ሰኔ 30 መዝጊያ (37)', 'Auditor & Fiscal Close (37)'),
            icon: Scale
          },
          {
            id: 'hr' as SubTabId,
            label: t(`የሰው ኃይል እና ፕሮፋይል (${(ws.hrRecords || []).length})`, `Church HR & Profiles (${(ws.hrRecords || []).length})`),
            icon: Briefcase
          },
          {
            id: 'payroll' as SubTabId,
            label: t('የአገልጋዮች ደመወዝ ፔሮል (18% ጡሬታ)', 'Payroll (18% Pension)'),
            icon: Calculator
          },
          {
            id: 'assets' as SubTabId,
            label: t(`ንብረት — ቋሚና አላቂ (${(ws.assetRecords || []).length})`, `Assets — Fixed/Consumable (${(ws.assetRecords || []).length})`),
            icon: Package
          }
        ]
      : []),
    ...(unitId === 'women_ministry'
      ? [
          {
            id: 'women_charter' as SubTabId,
            label: t('መተዳደሪያ ደንብ እና መመሪያ (28–29)', 'Bylaws & Guide (28–29)'),
            icon: ShieldCheck
          },
          {
            id: 'women_child_births' as SubTabId,
            label: t(
              `የልደት መዝገብና ካርድ (${(departmentDataMap.children_ministry?.childBirthRecords || []).length})`,
              `Birth Registry & Cards (${(departmentDataMap.children_ministry?.childBirthRecords || []).length})`
            ),
            icon: Baby
          }
        ]
      : []),
    ...(unitCharterDef
      ? [
          {
            id: 'unit_charter' as SubTabId,
            label: t(
              `መተዳደሪያ ደንብ እና መመሪያ (${unitCharterDef.articleNumber})`,
              `Bylaws & Guide (${unitCharterDef.articleNumber})`
            ),
            icon: ShieldCheck
          }
        ]
      : []),
    ...(unitId === 'love_compassion'
      ? [
          {
            id: 'beneficiaries' as SubTabId,
            label: t(
              `ቋሚና ጊዜያዊ ተረጂዎች (${(ws.beneficiaryRecords || []).length})`,
              `Permanent & Temporary Beneficiaries (${(ws.beneficiaryRecords || []).length})`
            ),
            icon: HeartHandshake
          }
        ]
      : []),
    ...(unitId === 'evangelism'
      ? [
          ...(resolvedSettings.showEvangelismParticipationStats !== false
            ? [
                {
                  id: 'evangelism_stats' as SubTabId,
                  label: t('የአባላት ተሳትፎና መቶኛ (%)', 'Participation & % Stats'),
                  icon: BarChart3
                }
              ]
            : []),
          {
            id: 'evangelism_partner_form' as SubTabId,
            label: t(
              `የወንጌል ማሕበርተኛ መመዝገቢያ ቅጽ (${evangelismPartnerCount})`,
              `Gospel Partner Form (${evangelismPartnerCount})`
            ),
            icon: FileText
          },
          {
            id: 'evangelism_payments' as SubTabId,
            label: t(
              `የተሳትፎ ክፍያ መሰብሰቢያ ቅጽ (${(ws.evangelismPaymentRecords || []).filter((r) => String(r.year || currentYear) === String(currentYear)).length})`,
              `Payment Collection Form (${(ws.evangelismPaymentRecords || []).filter((r) => String(r.year || currentYear) === String(currentYear)).length})`
            ),
            icon: Wallet
          },
          ...(resolvedSettings.showMissionariesOverview !== false
            ? [
                {
                  id: 'missionaries' as SubTabId,
                  label: t(
                    `ሚሽነሪዎች (አለም/አገር/ክልል/አከባቢ · ${(ws.missionaryRecords || []).length})`,
                    `Missionaries (${(ws.missionaryRecords || []).length})`
                  ),
                  icon: Globe
                }
              ]
            : [])
        ]
      : []),
    ...(unitId === 'evangelism' ||
    unitId === 'spiritual_council' ||
    unitId === 'admin_finance' ||
    unitId === 'office'
      ? [
          {
            id: 'missionary_reports' as SubTabId,
            label: t(
              `የሚሽነሪዎች ሪፖርት (${(departmentDataMap.evangelism?.missionaryReports || []).length})`,
              `Missionaries Report (${(departmentDataMap.evangelism?.missionaryReports || []).length})`
            ),
            icon: ClipboardList
          }
        ]
      : []),
    ...(unitId === 'general_assembly' ||
    unitId === 'auditor' ||
    unitId === 'elders_council' ||
    unitId === 'office' ||
    unitId === 'spiritual_council' ||
    unitId === 'holistic_community'
      ? [
          {
            id: 'governance_exec' as SubTabId,
            label:
              unitId === 'general_assembly'
                ? t('የጠቅላላ ጉባኤ ስብሰባና ውሳኔ (20–21)', 'Assembly Meetings & Votes (20–21)')
                : unitId === 'auditor'
                ? t('የርክክብና የበላይ ውሳኔ ክትትል', 'Handover & Governance Console')
                : t('የስልጣን ማስፈጸሚያ (20–37)', 'Governance Execution (20–37)'),
            icon: Gavel
          }
        ]
      : []),
    ...(unitId === 'elders_council'
      ? [
          {
            id: 'elders_charter' as SubTabId,
            label: t('ተጠሪነት፣ ኃላፊነት እና ተግባራት (23.1)', 'Mandates & Duties (23.1)'),
            icon: ShieldCheck
          }
        ]
      : []),
    ...(unitId === 'general_assembly' || unitId === 'elders_council'
      ? [
          {
            id: 'guidelines_folder' as SubTabId,
            label: t('ሙሉ መተዳደሪያ ደንብ (የሁሉም)', 'Full Constitution (All)'),
            icon: FolderOpen
          },
          {
            id: 'executive_reports' as SubTabId,
            label: t(
              'የሁሉም ገጽ የተጠቃለለ ሪፖርት (Excel · PDF · Word · PPT)',
              'All-Pages Executive Report (Excel · PDF · Word · PPT)'
            ),
            icon: FileSpreadsheet
          },
          {
            id: 'elders_submissions' as SubTabId,
            label:
              unitId === 'general_assembly'
                ? t(
                    `ለጠቅላላ ጉባኤ የቀረቡ (${submissions.filter((s) => s.status === 'endorsed_for_assembly').length} / ${submissions.length})`,
                    `Assembly Queue (${submissions.filter((s) => s.status === 'endorsed_for_assembly').length} / ${submissions.length})`
                  )
                : t(`የዘርፎች ዕቅድ/ሪፖርት/ደብዳቤ (${submissions.length})`, `All Submissions (${submissions.length})`),
            icon: Send
          }
        ]
      : unitId === 'auditor'
      ? [
          {
            id: 'executive_reports' as SubTabId,
            label: t(
              'የሁሉም ገጽ የተጠቃለለ የፋይናንስ ሪፖርት (Excel · PDF · Word · PPT)',
              'Consolidated Audit Export (Excel · PDF · Word · PPT)'
            ),
            icon: FileSpreadsheet
          }
        ]
      : []),
    ...(unitId === 'spiritual_council' ||
    unitId === 'admin_finance' ||
    unitId === 'elders_council'
      ? [
          {
            id: 'chapel_agreements' as SubTabId,
            label: t(
              'የቻፕል አገልጋዮች ግብ ስምምነት (2019)',
              'Chapel Servant Agreements (2019)'
            ),
            icon: Award
          },
          {
            id: 'all_sector_agreements' as SubTabId,
            label: t(
              `የዘርፎች ግብ ስምምነት (${agreementEligibleUnitsCount}ቱ ዘርፎች)`,
              `Minister Sectors Agreements (${agreementEligibleUnitsCount})`
            ),
            icon: FileCheck2
          }
        ]
      : []),
    ...(unitId === 'general_assembly' ||
    unitId === 'spiritual_council' ||
    unitId === 'admin_finance' ||
    unitId === 'elders_council'
      ? [
          {
            id: 'official_letters' as SubTabId,
            label: t(
              `የቤተክርስቲያን ደብዳቤዎች (${officialLetters.length})`,
              `Official Letters (${officialLetters.length})`
            ),
            icon: FileText
          },
          {
            id: 'community_hub' as SubTabId,
            label: t(
              `ኢሜይል እና ቴሌግራም ቦት (${(fullAppData?.notificationSubscribers || []).length})`,
              `Email & Telegram Bot (${(fullAppData?.notificationSubscribers || []).length})`
            ),
            icon: Mail
          }
        ]
      : []),
    ...(unitId === 'elders_council' || unitId === 'office' || unitId === 'spiritual_council'
      ? [
          {
            id: 'plan_dispatch' as SubTabId,
            label: t(`የ${currentYear} ዕቅድ መላኪያ (${planDispatches.length})`, `${currentYear} Plan Dispatcher (${planDispatches.length})`),
            icon: Send
          }
        ]
      : []),
    ...(unitId === 'bible_school'
      ? [
          {
            id: 'bible_students' as SubTabId,
            label: t(
              `የድግሪ እና የድፕሎማ ተማሪዎች (${(ws.bibleSchoolStudents || []).length})`,
              `Degree & Diploma Students (${(ws.bibleSchoolStudents || []).length})`
            ),
            icon: GraduationCap
          },
          {
            id: 'bible_fee_decisions' as SubTabId,
            label: t(
              `የሰሚስተሩ ክፍያ ውሳኔ (${(ws.bibleSchoolFeeDecisions || []).length})`,
              `Semester Fee Decisions (${(ws.bibleSchoolFeeDecisions || []).length})`
            ),
            icon: Wallet
          },
          {
            id: 'bible_teachers' as SubTabId,
            label: t(
              `የትምህርት ቤት መምህራን ፕሮፋይል (${(ws.bibleSchoolTeachers || []).length})`,
              `Teachers Profile (${(ws.bibleSchoolTeachers || []).length})`
            ),
            icon: UserCheck
          },
          {
            id: 'bible_courses' as SubTabId,
            label: t(
              `የትምህርት ዓይነቶች (${(ws.bibleSchoolCourses || []).length})`,
              `Courses (${(ws.bibleSchoolCourses || []).length})`
            ),
            icon: BookOpen
          },
          {
            id: 'bible_grades' as SubTabId,
            label: t(
              `የተማሪዎች ውጤት (${(ws.bibleSchoolGrades || []).length})`,
              `Student Grades (${(ws.bibleSchoolGrades || []).length})`
            ),
            icon: Award
          },
          {
            id: 'bible_teacher_payments' as SubTabId,
            label: t(
              `የመምህራን ኮርስ ክፍያ (${(ws.bibleSchoolTeacherPayments || []).length})`,
              `Teacher Payouts (${(ws.bibleSchoolTeacherPayments || []).length})`
            ),
            icon: Calculator
          },
          {
            id: 'bible_payment_form' as SubTabId,
            label: t(
              `የክፍያ እና የወጪ ማዘዣ ቅጽ (${(ws.bibleSchoolPaymentForms || []).length})`,
              `Payment & Expense Order (${(ws.bibleSchoolPaymentForms || []).length})`
            ),
            icon: FileText
          },
          {
            id: 'bible_upper_split' as SubTabId,
            label: t('የላይኛው መዋቅር ክፍፍል (%)', 'Upper Split (%)'),
            icon: Landmark
          }
        ]
      : []),
    { id: 'leaders' as SubTabId, label: t(`የመሪዎች ስም ዝርዝር (${(ws.leaders || []).length})`, `Leaders Roster (${(ws.leaders || []).length})`), icon: UserCheck },
    { id: 'members' as SubTabId, label: t(`የአባላት ዝርዝር (${ws.members.length})`, `Members (${ws.members.length})`), icon: Users },
    { id: 'activities' as SubTabId, label: t(`የአገልግሎት ተግባራት (${ws.activities.length})`, `Activities (${ws.activities.length})`), icon: ClipboardList },
    ...(unit.supportsFinance
      ? [
          {
            id: 'finances' as SubTabId,
            label:
              unitId === 'bible_school'
                ? t(
                    `የገቢ እና የወጪ መዝገብ (${ws.finances.length})`,
                    `Income & Expense Ledger (${ws.finances.length})`
                  )
                : t(`ፋይናንስና ሂሳብ (${ws.finances.length})`, `Finance & Budget (${ws.finances.length})`),
            icon: Wallet
          }
        ]
      : []),
    {
      id: 'plans' as SubTabId,
      label:
        pendingUnitDispatches.length > 0
          ? t(
              `ዕቅድና ክንውን (${ws.plans.length}) · ${pendingUnitDispatches.length} አዲስ`,
              `Plans & Execution (${ws.plans.length}) · ${pendingUnitDispatches.length} New`
            )
          : t(`ዕቅድና ክንውን (${ws.plans.length})`, `Plans & Execution (${ws.plans.length})`),
      icon: Target
    },
    ...(isUnitAgreementEligible && resolvedSettings.showSectorPerformanceAgreement !== false
      ? [
          {
            id: 'sector_agreement' as SubTabId,
            label: t('የግብ ስምምነት (ከዕቅድ)', 'Performance Agreement'),
            icon: FileCheck2
          }
        ]
      : [])
  ];

  const unitKpiRef = useRef<HTMLDivElement>(null);
  const eldersCharterRef = useRef<HTMLElement>(null);
  const overviewTableRef = useRef<HTMLElement>(null);
  const membersTableRef = useRef<HTMLElement>(null);
  const activitiesTableRef = useRef<HTMLElement>(null);
  const financesTableRef = useRef<HTMLElement>(null);

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {pendingUnitDispatches.length > 0 && activeSubTab !== 'plans' && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="text-xs font-extrabold text-amber-950 flex items-center gap-2">
            <Inbox className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {t(
                `ከማዕከል የተላከ ${pendingUnitDispatches.length} አዲስ የ${getUnitLabel(unitId, unit.name)} ዕቅድ መቀበያ ውስጥ ይጠብቃል!`,
                `${pendingUnitDispatches.length} new dispatched plan(s) waiting in ${getUnitLabel(unitId, unit.name)} inbox!`
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveSubTab('plans')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer"
          >
            {t('ዕቅዱን ክፈትና ተቀበል →', 'Open & Accept Plan →')}
          </button>
        </div>
      )}
      {/* Department Header & Contextual Breadcrumb */}
      <section className={`${unitTheme.surfaceBg} border ${unitTheme.surfaceBorder} rounded-2xl p-5 sm:p-6 shadow-xs`}>
        <div className="space-y-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 overflow-x-auto whitespace-nowrap">
                <span className="shrink-0">{t('የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን', 'Birbir Kale Heywot Church')}</span>
                {breadcrumb.map((b) => (
                  <React.Fragment key={b.id}>
                    <span className="text-slate-300 shrink-0">/</span>
                    {canNavigateToUnit(b.id) && b.id !== unitId ? (
                      <button
                        type="button"
                        onClick={() => onSelectUnit(b.id)}
                        className="hover:text-blue-800 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {getUnitLabel(b.id, b.name)}
                      </button>
                    ) : (
                      <span className={`shrink-0 whitespace-nowrap ${b.id === unitId ? 'text-blue-900 font-bold' : ''}`}>
                        {getUnitLabel(b.id, b.name)}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
              <h2
                title={getUnitLabel(unitId, unit.name)}
                className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight sm:whitespace-nowrap truncate"
              >
                {getUnitLabel(unitId, unit.name)}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0 overflow-x-auto print:hidden">
              <button
                type="button"
                onClick={handleExportDepartmentExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-600 text-white transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Excel አውርድ', 'Export Excel')}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>{t('አትም', 'Print')}</span>
              </button>
              {onUpdatePageSettings && (
                <PageSettingsControl
                  pageKey={deptPageKey}
                  pageTitleAm={getUnitLabel(unitId, unit.name)}
                  pageTitleEn={getUnitLabel(unitId, unit.name)}
                  pageSubtitleAm="የዚህን ዘርፍ ነባሪ ንዑስ-ገጽ፣ ዋና አሃዞች፣ ተግባራት እና የሠንጠረዥ አቀማመጥ ያስተካክሉ"
                  pageSubtitleEn="Configure default tab, KPI visibility, activity defaults & table density for this department"
                  fields={deptSettingsFields}
                  settings={resolvedSettings}
                  onSaveSettings={(next) => onUpdatePageSettings(deptPageKey, next)}
                />
              )}
            </div>
          </div>

          <PageCustomNoteBanner note={resolvedSettings.customHeaderNote} />

          {(primarySectorLeaders.length > 0 || assignedSectorMinisters.length > 0) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px]">
              {primarySectorLeaders.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                  <span className="inline-flex items-center gap-1 font-extrabold text-blue-900 whitespace-nowrap shrink-0">
                    <UserCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span>{t('የዘርፉ መሪ፦', 'Sector Leader:')}</span>
                  </span>
                  {primarySectorLeaders.slice(0, 2).map((ldr) => (
                    <span
                      key={ldr.id}
                      className="inline-flex items-center gap-1.5 font-bold bg-white/90 border border-slate-200 text-slate-800 px-2.5 py-0.5 rounded-lg whitespace-nowrap shrink-0"
                      title={`${ldr.name}${ldr.roleTitle && ldr.roleTitle !== '—' ? ` · ${ldr.roleTitle}` : ''}`}
                    >
                      <span className="font-extrabold text-slate-950">{ldr.name}</span>
                      {ldr.roleTitle && ldr.roleTitle !== '—' && (
                        <span className="text-blue-800 font-semibold max-w-[160px] truncate">· {ldr.roleTitle}</span>
                      )}
                      {ldr.phone && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-slate-600 tabular-nums">
                          <Phone className="w-2.5 h-2.5 text-blue-700" />
                          {ldr.phone}
                        </span>
                      )}
                    </span>
                  ))}
                  {primarySectorLeaders.length > 2 && (
                    <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap shrink-0">
                      +{primarySectorLeaders.length - 2}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('leaders')}
                    className="inline-flex items-center gap-1 font-extrabold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0 print:hidden"
                    title={t('የዘርፉን መሪዎች አስተካክል ወይም ቀይር', 'Edit or Change Sector Leader')}
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>{t('መሪ ቀይር', 'Change Leader')}</span>
                  </button>
                </div>
              )}

              {assignedSectorMinisters.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                  <span className="inline-flex items-center gap-1 font-extrabold text-teal-900 whitespace-nowrap shrink-0">
                    <UserCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span>{t('የተመደበ አገልጋይ (HR)፦', 'Assigned Minister (HR):')}</span>
                  </span>
                  {(showAllHeaderMinisters
                    ? assignedSectorMinisters
                    : assignedSectorMinisters.slice(0, 2)
                  ).map((hm) => (
                    <span
                      key={hm.id}
                      className="inline-flex items-center gap-1.5 font-bold bg-white/90 border border-slate-200 text-slate-800 px-2.5 py-0.5 rounded-lg whitespace-nowrap shrink-0"
                      title={hm.roleTitle}
                    >
                      <span className="font-extrabold text-slate-950">{hm.name}</span>
                      {hm.roleTitle && hm.roleTitle !== '—' && (
                        <span className="text-indigo-800 font-semibold max-w-[160px] truncate">· {hm.roleTitle}</span>
                      )}
                      {hm.phone && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-slate-600 tabular-nums">
                          <Phone className="w-2.5 h-2.5 text-teal-700" />
                          {hm.phone}
                        </span>
                      )}
                    </span>
                  ))}
                  {assignedSectorMinisters.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setShowAllHeaderMinisters((v) => !v)}
                      className="text-[11px] font-extrabold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {showAllHeaderMinisters
                        ? t('ቀንስ', 'Show Less')
                        : `+${assignedSectorMinisters.length - 2} ${t('ተጨማሪ', 'more')}`}
                    </button>
                  )}
                  {canNavigateToUnit('admin_finance') && (
                    <button
                      type="button"
                      onClick={() => onSelectUnit('admin_finance')}
                      className="inline-flex items-center gap-1 font-extrabold text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0 print:hidden"
                      title={t('በአስተዳደርና ፋይናንስ የምደባ መቀየሪያ ክፈት', 'Open Assignment Switcher in Admin & Finance')}
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>{t('ምደባ ቀይር', 'Reassign')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Unit KPI Strip */}
        {resolvedSettings.showKpiCards !== false && (
        <div ref={unitKpiRef} className="mt-5 p-4 border border-slate-200/80 space-y-2.5 bg-white/95 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">
              {t(`${getUnitLabel(unitId, unit.name)} — ዋና አሃዞች (${currentYear} ዓ/ም)`, `${getUnitLabel(unitId, unit.name)} Key Figures (${currentYear})`)}
            </span>
            <ExportPhotoButton
              targetRef={unitKpiRef}
              fileName={`${getUnitLabel(unitId, unit.name)}_ዋና_አሃዞች_${currentYear}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            {unitId === 'bible_school' ? (
              <>
                <div className="text-xs font-semibold text-slate-500">
                  {t('የድግሪና ድፕሎማ ተማሪዎች (መምህራን)', 'Degree & Diploma Students (Teachers)')}
                </div>
                <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">
                  {(ws.bibleSchoolStudents || []).length.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {t('ድግሪ', 'Deg')} {(ws.bibleSchoolStudents || []).filter((s) => s.program === 'degree').length} ·{' '}
                  {t('ድፕሎማ', 'Dip')} {(ws.bibleSchoolStudents || []).filter((s) => s.program === 'diploma').length} ·{' '}
                  {t('መምህራን', 'Instructors')} {(ws.bibleSchoolTeachers || []).length} ·{' '}
                  {t('ትምህርቶች', 'Courses')} {(ws.bibleSchoolCourses || []).length}
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-slate-500">{t('የክፍሉ አባላት (ወ/ሴ/ድምር)', 'Department Roster (M/F/Total)')}</div>
                <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">
                  {memberCounts.total.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {t('ወንድ', 'Male')} {memberCounts.male} · {t('ሴት', 'Female')} {memberCounts.female}
                </div>
              </>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-500">{t('የአገልግሎት ተግባራት', 'Ministry Activities')}</div>
            <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">
              {ws.activities.length.toLocaleString()}
            </div>
            <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {t('የተጠናቀቁ', 'Completed')} {ws.activities.filter((a) => a.status === 'ተጠናቋል').length}
            </div>
          </div>

          {unit.supportsFinance && resolvedSettings.showFinanceLedgerSummary !== false ? (
            <div>
              <div className="text-xs font-semibold text-slate-500">{t('ቀሪ ሂሳብ (ገቢ − ወጪ)', 'Net Balance (In − Out)')}</div>
              <div
                className={`text-xl font-extrabold tabular-nums mt-1 ${
                  financeSummary.balance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {financeSummary.balance.toLocaleString()} {t('ብር', 'ETB')}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {t('ገቢ', 'In')} {financeSummary.income.toLocaleString()} · {t('ወጪ', 'Out')} {financeSummary.expense.toLocaleString()}
              </div>
            </div>
          ) : (
            <div>
              <div className="text-xs font-semibold text-slate-500">{t('የዋናው ቤተክርስቲያን ቋት', 'Church Master Registry')}</div>
              <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">
                {churchMembers.length.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {t('ልጆች (0-14)፦', 'Children (0-14):')} {churchChildren.length.toLocaleString()}
              </div>
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-slate-500">{t(`የዓመት ዕቅድ (${currentYear} ዓ/ም)`, `Annual Plans (${currentYear})`)}</div>
            <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">
              {ws.plans.length.toLocaleString()}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">{t('የታቀዱ ዋና ተግባራት', 'Planned Activities')}</div>
          </div>
          </div>
        </div>
        )}

        {/* Sub-page Navigation Tabs */}
        <div className="mt-4 pt-3.5 border-t border-slate-100">
          <CompactMenuTabBar
            items={tabs}
            activeId={activeSubTab}
            onSelect={(id) => setActiveSubTab(id as SubTabId)}
            maxInline={5}
            activeButtonClass={`${unitTheme.buttonBg} text-white shadow-xs`}
            inactiveButtonClass="bg-white/95 border border-slate-200 text-slate-700 hover:bg-slate-100"
          />
        </div>
      </section>

      <PageUsageGuideBar pageKey={unitId} />

      {unitId === 'general_assembly' && (
        <section className="bg-gradient-to-r from-indigo-50/90 via-amber-50/60 to-white border border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-900 text-amber-300 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 sm:whitespace-nowrap truncate">
                  {t(
                    'የአጥቢያ ቤተ ክርስቲያን የአባላት ጠቅላላ ጉባኤ — ከሽማግሌዎችና ከኦዲተር በላይ ከፍተኛው ባለሥልጣን',
                    'Local Church General Assembly — Supreme Authority Above Elders Council & Independent Auditor'
                  )}
                </h3>
                <span className="text-[11px] font-extrabold text-indigo-800 whitespace-nowrap shrink-0">
                  {t('የሁሉም የበላይ ሥልጣን · አንቀጽ 20–21 (ገጽ 27–30)', 'Supreme Authority · Art. 20–21 (pp. 27–30)')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 print:hidden">
              {activeSubTab !== 'governance_exec' && (
                <button
                  type="button"
                  onClick={() => openGovernanceSection('assembly_council')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-900 hover:bg-indigo-800 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Gavel className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('የጠቅላላ ጉባኤ ስብሰባና ውሳኔ (20–21)', 'Run General Assembly (20–21)')}</span>
                </button>
              )}
              {activeSubTab !== 'unit_charter' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('unit_charter')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('መተዳደሪያ ደንብ (አንቀጽ 20–21)', 'Charter (Art. 20–21)')}</span>
                </button>
              )}
              {activeSubTab !== 'elders_submissions' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('elders_submissions')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t(
                      `ለጠቅላላ ጉባኤ የቀረቡ (${submissions.filter((s) => s.status === 'endorsed_for_assembly').length})`,
                      `Assembly Queue (${submissions.filter((s) => s.status === 'endorsed_for_assembly').length})`
                    )}
                  </span>
                </button>
              )}
              {activeSubTab !== 'executive_reports' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('executive_reports')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-950 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('የሁሉም ገጽ ሪፖርት', 'All-Pages Report')}</span>
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-indigo-200/80 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('የጉባኤ አባላትና ምልዓተ ጉባኤ (21.1, 21.3)', 'Assembly Members & Quorum (21.1, 21.3)')}
              </div>
              <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                {t(`${churchMembers.length.toLocaleString()} አባላት · ምልዓተ ጉባኤ (>50%)፦ ${Math.floor(churchMembers.length / 2) + 1}+`, `${churchMembers.length.toLocaleString()} Members · Quorum (>50%): ${Math.floor(churchMembers.length / 2) + 1}+`)}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {t('ሁሉም የአጥቢያ አባላት የጠቅላላ ጉባኤ አባላት ናቸው (21.1)', 'All local church members belong to General Assembly (21.1)')}
              </div>
            </div>
            <div className="bg-white border border-indigo-200/80 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('ቋሚ ስብሰባና የጥሪ ቀን (21.2, 21.6)', 'Regular Schedule & Notice (21.2, 21.6)')}
              </div>
              <div className="text-sm font-extrabold text-indigo-950 mt-1">
                {t('በየ6 ወሩ መደበኛ ጉባኤ · ከ15 ቀን በፊት ጥሪ', 'Every 6 Months Regular · 15-Day Advance Notice')}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {t('በሽማግሌዎች ወይም ከ50%+1 አባላት አስቸኳይ ጉባኤ ሊጠራ ይችላል', 'Emergency session possible via Elders or >50% member request')}
              </div>
            </div>
            <div className="bg-white border border-indigo-200/80 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('በቀጥታ ተጠሪ የሆኑ ዋና አካላት (ገጽ 27)', 'Directly Accountable Branches (Page 27)')}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 print:hidden">
                {canNavigateToUnit('auditor') && (
                  <button
                    type="button"
                    onClick={() => onSelectUnit('auditor')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-900 text-[11px] font-extrabold cursor-pointer"
                  >
                    <Scale className="w-3 h-3" />
                    <span>{t('ኦዲተር (37)', 'Auditor (37)')}</span>
                  </button>
                )}
                {canNavigateToUnit('elders_council') && (
                  <button
                    type="button"
                    onClick={() => onSelectUnit('elders_council')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 text-[11px] font-extrabold cursor-pointer"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>{t('የሽማግሌዎች ጉባኤ (22–25)', 'Elders Council (22–25)')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {unitId === 'auditor' && (
        <section className="bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-white border border-emerald-300 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <Scale className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 sm:whitespace-nowrap truncate">
                  {t(
                    'የአጥቢያ ቤተ ክርስቲያን ኦዲተር ኮሚቴ (2–3 ገለልተኛ አባላት · 3 ዓመት ዘመን)',
                    'Independent Church Audit Committee (2–3 Members · 3-Year Term)'
                  )}
                </h3>
                <span className="text-[11px] font-extrabold text-emerald-800 whitespace-nowrap shrink-0">
                  {t('ገለልተኛ ኦዲተር · ከጠቅላላ ጉባኤ በታች · አንቀጽ 37 (ገጽ 27, 53–54)', 'Under General Assembly · Art. 37')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 print:hidden">
              {activeSubTab !== 'auditor_control' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('auditor_control')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Scale className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('የኦዲት መቆጣጠሪያና ሰኔ 30 (37)', 'Audit Desk & Sene 30 (37)')}</span>
                </button>
              )}
              {activeSubTab !== 'unit_charter' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('unit_charter')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('ደንብና ሥልጣን (አንቀጽ 37)', 'Auditor Charter (Art. 37)')}</span>
                </button>
              )}
              {activeSubTab !== 'executive_reports' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('executive_reports')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-emerald-300 text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('የሁሉም ገጽ የፋይናንስ ሪፖርት', 'All-Pages Finance Report')}</span>
                </button>
              )}
              {activeSubTab !== 'send_to_authority' && (
                <button
                  type="button"
                  onClick={() => setActiveSubTab('send_to_authority')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('ለጠቅላላ ጉባኤ ሪፖርት አቅርብ', 'Report to General Assembly')}</span>
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-emerald-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('ተጠሪነት እና ገለልተኛነት (37.1, 37.2)', 'Accountability & Independence (37.1, 37.2)')}
              </div>
              <div className="text-sm font-extrabold text-emerald-900 mt-1">
                {t('ተጠሪነቱ በቀጥታ ለጠቅላላ ጉባኤ ብቻ', 'Accountable Directly to General Assembly')}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {t('በሽማግሌዎች አስመራጭነት በጠቅላላ ጉባኤ ይመረጣል', 'Elected by General Assembly; independent from Elders & Finance')}
              </div>
            </div>
            <div className="bg-white border border-emerald-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('የኮሚቴ አባላት ብዛትና ዘመን (37.3, 37.4)', 'Committee Size & Term (37.3, 37.4)')}
              </div>
              <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                {t('ከ 2 እስከ 3 አባላት · 3 ዓመት ዘመን (ለ2ኛ ጊዜ ይቻላል)', '2–3 Independent Members · 3-Year Term')}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                {t('በመዝገብ ላይ ያሉ የኦዲት ኮሚቴ መሪዎች፦', 'Registered Committee Leaders:')} {(ws.leaders || []).length}
              </div>
            </div>
            <div className="bg-white border border-emerald-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('ዋና የኦዲት ተግባራት (37.1.1–37.5)', 'Core Audit Mandates (37.1.1–37.5)')}
              </div>
              <div className="text-[12px] font-bold text-slate-800 mt-1 leading-relaxed">
                {t(
                  'ገቢ/ወጪ ምርመራ · ንብረት ቆጠራ · ሰኔ 30 መዝጊያ · የመሪዎች ርክክብ · የበላይ መዋቅር መዋጮ % እና ለቀጣይ መዋቅር ሪፖርት',
                  'Income/Expense · Asset Count · June 30 Close · Election Handover · Union % Remittance'
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {unitId === 'elders_council' && (
        <section ref={eldersCharterRef} className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="space-y-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-amber-800 uppercase tracking-wide whitespace-nowrap truncate">
                {t('የአመራር መዋቅር እና ቋሚ የስብሰባ መርሃግብር', 'Council Charter & Standing Meeting Schedule')}
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 sm:whitespace-nowrap truncate">
                {t(
                  'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚዎች (12 አባላት · 11 ወንድ እና 1 ሴት)',
                  'Elders Council / Executive Committee (12 Members · 11 Male & 1 Female)'
                )}
              </h3>
            </div>
            {(() => {
              const eldersPrimary: ActionMenuItem[] = [
                ...(activeSubTab !== 'elders_charter'
                  ? [
                      {
                        id: 'elders_charter',
                        label: t('ተጠሪነት እና 24ቱ ተግባራት (23.1)', 'Mandates & Charter (23.1)'),
                        icon: ShieldCheck,
                        onClick: () => setActiveSubTab('elders_charter'),
                        buttonClass: 'bg-amber-700 hover:bg-amber-600 text-white font-extrabold'
                      }
                    ]
                  : []),
                ...(activeSubTab !== 'guidelines_folder'
                  ? [
                      {
                        id: 'guidelines_folder',
                        label: t('ሙሉ መተዳደሪያ ደንብ', 'Full Constitution'),
                        icon: FolderOpen,
                        onClick: () => setActiveSubTab('guidelines_folder'),
                        buttonClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold'
                      }
                    ]
                  : []),
                ...(activeSubTab !== 'executive_reports'
                  ? [
                      {
                        id: 'executive_reports',
                        label: t('የሁሉም ገጽ ሪፖርት', 'All-Pages Report'),
                        icon: FileSpreadsheet,
                        onClick: () => setActiveSubTab('executive_reports'),
                        buttonClass: 'bg-slate-900 hover:bg-slate-800 text-amber-300 font-extrabold'
                      }
                    ]
                  : [])
              ];
              const eldersMore: ActionMenuItem[] = [
                ...(activeSubTab !== 'members'
                  ? [
                      {
                        id: 'members',
                        label: t(`የ${ws.members.length}ቱን አባላት ዝርዝር ክፈት`, `Open ${ws.members.length} Council Members`),
                        icon: Users,
                        onClick: () => setActiveSubTab('members')
                      }
                    ]
                  : []),
                ...(ws.members.length === 0
                  ? [
                      {
                        id: 'seed_elders',
                        label: t('ነባሪ 12 አባላትን ጫን', 'Load Default 12 Members'),
                        icon: UserPlus,
                        onClick: () => {
                          const seeded = createDefaultEldersCouncilWorkspaceData();
                          onUpdateDepartmentData('elders_council', (prev) => ({
                            ...prev,
                            members: seeded.members,
                            leaders: (prev.leaders?.length || 0) > 0 ? prev.leaders : seeded.leaders,
                            eldersDefaultSeeded: true
                          }));
                        }
                      }
                    ]
                  : [])
              ];

              return (
                <ActionMenuBar
                  primaryItems={eldersPrimary}
                  menuItems={eldersMore}
                  menuLabelAm="ተጨማሪ"
                  menuLabelEn="More"
                  menuButtonClass="bg-blue-900 hover:bg-blue-800 text-white border border-blue-900"
                  trailingNode={
                    <ExportPhotoButton
                      targetRef={eldersCharterRef}
                      fileName={`የሽማግሌዎች_ጉባኤ_መዋቅር_${currentYear}`}
                      labelAm="በፎቶ (PNG)"
                      labelEn="Photo (PNG)"
                      variant="secondary"
                      compact
                    />
                  }
                />
              );
            })()}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-amber-200/80 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('የአባላት ብዛትና ጾታዊ ስብጥር', 'Total Size & Gender Split')}
              </div>
              <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                {t('12 አባላት — 11 ወንድ · 1 ሴት', '12 Members — 11 Male · 1 Female')}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                {t('በመዝገብ ላይ፦', 'Registered:')} {memberCounts.total} ({t('ወ', 'M')} {memberCounts.male} ·{' '}
                {t('ሴ', 'F')} {memberCounts.female})
              </div>
            </div>

            <div className="bg-white border border-amber-200/80 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('የውክልና ስብጥር (9 + 1 + 1 + 1)', 'Representation Breakdown (9 + 1 + 1 + 1)')}
              </div>
              <div className="text-[12px] font-bold text-slate-800 mt-1 leading-relaxed">
                {t(
                  '9 የቤተክርስቲያን አባት መሪዎች · 1 ከሴቶች አገልግሎት · 1 ከወጣቶች አገልግሎት · 1 ከመንፈሳዊ ዘርፍ',
                  '9 Church Father Leaders · 1 Women Ministry · 1 Youth Ministry · 1 Spiritual Sector'
                )}
              </div>
            </div>

            <div className="bg-white border border-amber-200/80 rounded-xl p-3.5 flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500">
                  {t('ቋሚ የስብሰባ ቀን', 'Standing Meeting Schedule')}
                </div>
                <div className="text-sm font-extrabold text-amber-900 mt-0.5">
                  {t('ሐሙስ ምሽት', 'Every Thursday Evening')}
                </div>
                <div className="text-[11px] text-slate-600">
                  {t('የየሳምንቱ ቋሚ የስራ አስፈጻሚዎች ጉባኤ', 'Weekly Standing Executive Council Meeting')}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white/90 border border-amber-200/90 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-slate-700 leading-relaxed">
              <span className="font-extrabold text-amber-900">
                {t('ተጠሪነት (አንቀጽ 23.1)፦', 'Accountability (Art. 23.1):')}{' '}
              </span>
              <span className="font-semibold">{ELDERS_COUNCIL_CHARTER.accountability}</span>
            </div>
            {activeSubTab !== 'elders_charter' && (
              <button
                type="button"
                onClick={() => setActiveSubTab('elders_charter')}
                className="text-xs font-extrabold text-amber-800 hover:text-amber-950 hover:underline shrink-0 self-start sm:self-center cursor-pointer print:hidden"
              >
                {t('23.1.1 – 23.1.24 ሙሉ ዝርዝር →', 'Open 23.1.1 – 23.1.24 →')}
              </button>
            )}
          </div>
        </section>
      )}

      {syncNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{syncNotice}</span>
        </div>
      )}

      <LazyErrorBoundary compact>
      <Suspense
        fallback={
          <div className="bg-white border border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center gap-2.5 text-slate-600">
            <div className="w-7 h-7 border-3 border-blue-900 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-bold">
              {t('ክፍሉ በመከፈት ላይ ነው...', 'Loading section...')}
            </span>
          </div>
        }
      >
      {/* Sub-view: Organizational Child/Descendant Units Overview */}
      {activeSubTab === 'overview' && overviewUnits.length > 0 && (
        <div className="space-y-6">
          {unitId === 'spiritual_council' && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-sky-50/80 border border-sky-200 rounded-2xl px-4 py-3 print:hidden">
              <div className="text-xs font-bold text-sky-950">
                {t(
                  `በመንፈሳዊ ዘርፍ ስር ያሉ ሁሉም ${overviewUnits.length} ዘርፎች ዕቅድ፣ ክንውን እና ቀጥታ መዳረሻ (${currentYear} ዓ/ም)`,
                  `All ${overviewUnits.length} Spiritual Ministries Plans, Execution & Direct Access (${currentYear})`
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('spiritual_master_plan')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-800 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>
                    {t(`የ${currentYear} ቋሚ ዕቅድ (የሁሉም እና የየቻፕሉ)`, `${currentYear} Master Plan Sheet`)}
                  </span>
                </button>
                {canManageFamilies && (
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('family_directory')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                    <span>{t(`የቤተሰቦች መለያ ኮድ እና አባወራ (${spiritualFamiliesAll.length})`, `Families & Heads (${spiritualFamiliesAll.length})`)}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveSubTab('spiritual_movements')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sky-200 hover:bg-sky-100 text-sky-900 text-xs font-bold cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>
                    {t(
                      `በመሸኛ / ሞት / ተጋቢዎች (${(ws.spiritualMovements || []).length})`,
                      `Transfers / Deceased / Newlyweds (${(ws.spiritualMovements || []).length})`
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('church_registry')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sky-200 hover:bg-sky-100 text-sky-900 text-xs font-bold cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{t('የቤተክርስቲያን መረጃ ቋት', 'Church Master Registry')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('spiritual_review')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sky-200 hover:bg-sky-100 text-sky-900 text-xs font-bold cursor-pointer"
                >
                  <Inbox className="w-3.5 h-3.5" />
                  <span>{t(`የቀረቡ ሰነዶች (${spiritualPendingCount})`, `Pending Review (${spiritualPendingCount})`)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('plan_dispatch')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('ዕቅድ መላኪያ', 'Plan Dispatcher')}</span>
                </button>
              </div>
            </div>
          )}

          {unitId === 'spiritual_council' && canManageFamilies && (
            <section className="bg-white border border-emerald-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-4 sm:px-5 py-3.5 border-b border-emerald-100 bg-gradient-to-r from-emerald-50/80 via-white to-sky-50/50 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      {t(
                        `የሁሉም ቤተሰቦች አባወራ እና መለያ ኮድ ዝርዝር (${spiritualFilteredFamilies.length} / ${spiritualFamiliesAll.length})`,
                        `All Families — Heads of Household & Family IDs (${spiritualFilteredFamilies.length} / ${spiritualFamiliesAll.length})`
                      )}
                    </span>
                  </h4>
                  <span className="text-slate-300 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="text-xs font-extrabold text-emerald-900 whitespace-nowrap">
                    {t('የመንፈሳዊ ዘርፍ የቤተሰብ መቆጣጠሪያ', 'Spiritual Sector Family Directory')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={spiritualFamilySearch}
                      onChange={(e) => setSpiritualFamilySearch(e.target.value)}
                      placeholder={t('መለያ ኮድ ወይም አባወራ ፈልግ...', 'Search ID or Head...')}
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 w-56"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('family_directory')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t('ሙሉ የቤተሰብ ማስተካከያ ክፈት →', 'Open Family Portal →')}</span>
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold">
                    <tr>
                      <th className="py-2 px-3 text-left">#</th>
                      <th className="py-2 px-3 text-left">{t('የቤተሰብ መለያ ኮድ', 'Family ID Code')}</th>
                      <th className="py-2 px-3 text-left">{t('የቤተሰብ አባወራ', 'Head of Household')}</th>
                      <th className="py-2 px-3 text-left">{t('ቻፕል', 'Chapel')}</th>
                      <th className="py-2 px-3 text-center">{t('አባላት / ልጆች', 'Members / Children')}</th>
                      <th className="py-2 px-3 text-left">{t('ስልክ', 'Phone')}</th>
                      <th className="py-2 px-3 text-right print:hidden">{t('በመለያ ግባ', 'Enter')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {spiritualFilteredFamilies.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-500">
                          {t('ምንም ቤተሰብ አልተገኘም።', 'No families found.')}
                        </td>
                      </tr>
                    ) : (
                      spiritualFilteredFamilies.map((fam, idx) => (
                        <tr key={fam.familyKey} className="hover:bg-emerald-50/50 transition-colors">
                          <td className="py-2 px-3 font-bold text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="py-2 px-3 font-mono font-extrabold text-blue-950 whitespace-nowrap">
                            {fam.familyCode}
                          </td>
                          <td className="py-2 px-3 font-extrabold text-slate-900">{fam.headName}</td>
                          <td className="py-2 px-3 font-semibold text-slate-700 whitespace-nowrap">
                            {chapelLabel(fam.chapel)}
                          </td>
                          <td className="py-2 px-3 text-center font-bold tabular-nums">
                            {fam.members.length} {t('አባል', 'm')} · {fam.linkedChildren.length} {t('ልጅ', 'ch')}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-700">{fam.phone || '—'}</td>
                          <td className="py-2 px-3 text-right whitespace-nowrap print:hidden">
                            <button
                              type="button"
                              onClick={() => {
                                setSpiritualPreselectedFamilyKey(fam.familyKey);
                                setActiveSubTab('family_directory');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              <LogIn className="w-3 h-3" />
                              <span>{t('በመለያ ግባ / አስተካክል', 'Enter & Edit')}</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {unitId === 'spiritual_council' && resolvedSettings.showQuarterlyComparisonChart !== false && (
            <ChapelQuarterlyComparisonChart
              currentYear={currentYear}
              chapelList={chapelList}
              chapelPlansMap={departmentDataMap.chapels_dept?.chapelPlans}
              chapelPerformanceAgreements={
                departmentDataMap.chapels_dept?.chapelPerformanceAgreements
              }
              hrRecords={departmentDataMap.admin_finance?.hrRecords}
              onOpenAgreements={() => setActiveSubTab('chapel_agreements')}
            />
          )}

          {unitId === 'spiritual_council' && resolvedSettings.showSpiritualCouncilMatrix !== false && (
            <ConsolidatedPlansMatrix
              currentYear={currentYear}
              submissions={submissions}
              departmentDataMap={departmentDataMap}
              childrenPlans={childrenPlans}
              chapelList={chapelList}
              onlyApproved={false}
              onOpenUnit={(targetId) => {
                if (canNavigateToUnit(targetId)) {
                  onSelectUnit(targetId);
                }
              }}
            />
          )}

          <section ref={overviewTableRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  በ{unit.name} ስር የሚገኙ የአገልግሎት ዘርፎች ({overviewUnits.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  የእያንዳንዱ ክፍል የአባላት፣ የስራ ተግባራት፣ የዕቅድ/ክንውን እና የሂሳብ መረጃ በቀጥታ — ክፈት በመጫን ወደ ገጹ ይግቡ
                </p>
              </div>
              <ExportPhotoButton
                targetRef={overviewTableRef}
                fileName={`${getUnitLabel(unitId, unit.name)}_ስር_ያሉ_ዘርፎች_${currentYear}`}
                labelAm="በፎቶ (PNG)"
                labelEn="Photo (PNG)"
                variant="secondary"
                compact
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-3 px-4 text-left">የአገልግሎት ዘርፍ / ክፍል</th>
                    <th className="py-3 px-3 text-right">አባላት</th>
                    <th className="py-3 px-3 text-right">ተግባራት</th>
                    <th className="py-3 px-3 text-right">የዕቅድ ዝርዝር</th>
                    <th className="py-3 px-3 text-right">ዕቅድ</th>
                    <th className="py-3 px-3 text-right">ክንውን</th>
                    <th className="py-3 px-3 text-right">%</th>
                    <th className="py-3 px-3 text-right">ቀሪ ሂሳብ (ብር)</th>
                    <th className="py-3 px-4 text-right">ድርጊት</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overviewUnits.map((cu) => {
                    const cData = departmentDataMap[cu.id] || createEmptyDepartmentWorkspaceData();
                    const bal = cData.finances.reduce(
                      (acc, f) => acc + (f.type === 'ገቢ' ? Number(f.amount) || 0 : -(Number(f.amount) || 0)),
                      0
                    );
                    const memberDisplayCount =
                      cu.id === 'children_ministry'
                        ? churchChildren.length
                        : cu.id === 'chapels_dept'
                        ? churchMembers.length
                        : cu.id === 'bible_school'
                        ? (cData.bibleSchoolStudents || []).length || cData.members.length
                        : cData.members.length;
                    const rawUnitPlans: AnnualPlanItem[] =
                      cu.id === 'children_ministry'
                        ? childrenPlans
                        : cu.id === 'chapels_dept'
                        ? Object.values(cData.chapelPlans || {}).flat()
                        : cData.plans || [];
                    const yearPlans = rawUnitPlans.filter(
                      (p) => !currentYear || !p.year || p.year === currentYear
                    );
                    const unitTarget = yearPlans.reduce(
                      (s, p) => s + getPlanTargetForPeriod(p, 'year'),
                      0
                    );
                    const unitDone = yearPlans.reduce(
                      (s, p) => s + getPlanDoneForPeriod(p, 'year'),
                      0
                    );
                    const unitPct = unitTarget > 0 ? Math.round((unitDone / unitTarget) * 100) : 0;
                    const canOpen = canNavigateToUnit(cu.id);
                    const relativeIndent = Math.max(0, (cu.level - unit.level - 1) * 16);
                    const cLeaders = cData.leaders || [];
                    const activeUnitLeaders = cLeaders.filter(
                      (l) => !l.status || l.status === 'ንቁ' || l.status === 'በአገልግሎት ላይ'
                    );
                    const unitLeaderPool = activeUnitLeaders.length > 0 ? activeUnitLeaders : cLeaders;
                    const primaryUnitLeader =
                      unitLeaderPool.find(
                        (l) =>
                          (l.roleTitle || '').includes('ዋና ሰብሳቢ') ||
                          (l.roleTitle || '').includes('ዘርፍ መሪ') ||
                          (l.roleTitle || '').includes('መሪ /')
                      ) ||
                      unitLeaderPool.find(
                        (l) =>
                          (l.roleTitle || '').includes('ሰብሳቢ') ||
                          (l.roleTitle || '').includes('አስተባባሪ') ||
                          (l.roleTitle || '').includes('ኃላፊ') ||
                          (l.roleTitle || '').includes('ርዕሰ') ||
                          (l.roleTitle || '').includes('መሪ')
                      ) ||
                      unitLeaderPool[0];
                    const primaryLeaderKey = primaryUnitLeader
                      ? stripEthiopianHonorificTitles(primaryUnitLeader.name)
                      : '';
                    const unitMinisters =
                      cu.id !== 'admin_finance'
                        ? findSectorCoordinatorHRRecords(cu.id, adminHrRecords, cLeaders)
                            .matchedForSector.filter((r) => r.category !== 'admin_staff')
                            .filter(
                              (r) =>
                                !primaryLeaderKey ||
                                stripEthiopianHonorificTitles(r.name) !== primaryLeaderKey
                            )
                        : [];
                    return (
                      <tr key={cu.id} className="hover:bg-slate-50/70">
                        <td className={`${rowPadLg} px-4`} style={{ paddingLeft: `${16 + relativeIndent}px` }}>
                          <div className="font-bold text-slate-900">{cu.name}</div>
                          {primaryUnitLeader && (
                            <div className="text-[11px] font-bold text-blue-800 mt-0.5">
                              {t('መሪ፦ ', 'Leader: ')}
                              {primaryUnitLeader.name}
                              {primaryUnitLeader.phone ? ` (${primaryUnitLeader.phone})` : ''}
                            </div>
                          )}
                          {unitMinisters.length > 0 && (
                            <div className="text-[11px] font-semibold text-teal-800 mt-0.5">
                              {unitMinisters
                                .slice(0, 2)
                                .map((m) => `${m.name}${m.phone ? ` (${m.phone})` : ''}`)
                                .join(' · ')}
                              {unitMinisters.length > 2 && ` +${unitMinisters.length - 2}`}
                            </div>
                          )}
                        </td>
                        <td className={`${rowPadLg} px-3 text-right font-bold text-slate-900 tabular-nums`}>
                          {memberDisplayCount.toLocaleString()}
                        </td>
                        <td className={`${rowPadLg} px-3 text-right text-slate-700 tabular-nums`}>
                          {cData.activities.length.toLocaleString()}
                        </td>
                        <td className={`${rowPadLg} px-3 text-right text-slate-700 tabular-nums`}>
                          {yearPlans.length.toLocaleString()}
                        </td>
                        <td className={`${rowPadLg} px-3 text-right font-bold text-blue-900 tabular-nums`}>
                          {unitTarget.toLocaleString()}
                        </td>
                        <td className={`${rowPadLg} px-3 text-right font-extrabold text-emerald-700 tabular-nums`}>
                          {unitDone.toLocaleString()}
                        </td>
                        <td className={`${rowPadLg} px-3 text-right font-extrabold text-slate-900 tabular-nums`}>
                          {unitPct}%
                        </td>
                        <td className={`${rowPadLg} px-3 text-right font-semibold tabular-nums text-slate-800`}>
                          {cu.supportsFinance ? bal.toLocaleString() : '—'}
                        </td>
                        <td className={`${rowPadLg} px-4 text-right whitespace-nowrap`}>
                          {canOpen ? (
                            <button
                              type="button"
                              onClick={() => onSelectUnit(cu.id)}
                              className="inline-flex items-center gap-1 text-xs font-bold text-blue-800 hover:underline cursor-pointer"
                            >
                              <span>ክፈት</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">ራሱን የቻለ መግቢያ</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Sub-view: Spiritual Sector Family ID Directory & Editor */}
      {activeSubTab === 'family_directory' && unitId === 'spiritual_council' && (
        <FamilyDirectoryAndEditorPanel
          currentYear={currentYear}
          churchMembers={churchMembers}
          churchChildren={churchChildren}
          chapelList={chapelList}
          canManageFamilies={canManageFamilies}
          authorizedActorLabel={t(
            'የመንፈሳዊ ዘርፍ ጉባኤ — የቤተሰብ መለያ መቆጣጠሪያ',
            'Spiritual Sector — Family ID Control'
          )}
          initialSelectedFamilyKey={spiritualPreselectedFamilyKey}
          onClearInitialSelectedFamilyKey={() => setSpiritualPreselectedFamilyKey(null)}
          onAddMember={onAddMember}
          onUpdateMember={onUpdateMember}
          onDeleteMember={onDeleteMember}
          onAddChild={onAddChild}
          onUpdateChild={onUpdateChild}
          onDeleteChild={onDeleteChild}
          onBatchUpdateFamilyMembers={onBatchUpdateFamilyMembers}
          onDeleteFamilyGroup={onDeleteFamilyGroup}
          onResolveDuplicateMembers={onResolveDuplicateMembers}
          onBackToOverview={() => setActiveSubTab('overview')}
        />
      )}

      {/* Sub-view: Embedded Church Master Registry (inside 1.1 Office & 1.2 Spiritual Council & 1 Elders) */}
      {activeSubTab === 'church_registry' && unit.hasChurchRegistry && (
        <ChurchMasterTab
          currentYear={currentYear}
          ageReferenceYear={ageReferenceYear}
          churchMembers={churchMembers}
          chapelList={chapelList}
          churchChildren={churchChildren}
          studentsByClass={studentsByClass}
          classList={classList}
          departmentDataMap={departmentDataMap}
          teachers={teachers}
          choirMembers={choirMembers}
          spiritualMembers={spiritualMembers}
          onBatchAddMembers={onBatchAddMembers}
          onAddMember={onAddMember}
          onUpdateMember={onUpdateMember}
          onUpdateEvangelismMemberStatus={(member, nextStatus) =>
            onUpdateDepartmentData('evangelism', (prev) => ({
              ...prev,
              members: syncChurchMemberToEvangelismRecords(
                prev.members || [],
                member,
                nextStatus,
                generateUniqueId
              )
            }))
          }
          onDeleteMember={onDeleteMember}
          onResolveDuplicateMembers={onResolveDuplicateMembers}
          onClearChurchMembers={onClearChurchMembers}
          onClearChurchChildren={onClearChurchChildren ? () => onClearChurchChildren() : undefined}
          onExtractChildrenToChildrenTab={onExtractChildrenToChildrenTab}
          onBulkIncrementAges={onBulkIncrementAges}
          currentUserRole={currentUserRole}
          nameScriptMode={nameScriptMode}
          onChangeNameScriptMode={onChangeNameScriptMode}
          onOpenTransliterator={onOpenTransliterator}
        />
      )}

      {/* Sub-view: Church Overview Statistics (inside 1.1 Office & 1.2 Spiritual Council & 1 Elders) */}
      {activeSubTab === 'church_stats' && unit.hasChurchRegistry && (
        <ChurchStatisticsDashboardTab
          currentYear={currentYear}
          classList={classList}
          studentsByClass={studentsByClass}
          churchMembers={churchMembers}
          churchChildren={churchChildren}
          chapelList={chapelList}
          departmentDataMap={departmentDataMap}
          teachers={teachers}
          choirMembers={choirMembers}
          spiritualMembers={spiritualMembers}
          childrenPlans={childrenPlans}
          submissions={submissions}
          planDispatches={planDispatches}
          onNavigateUnit={(targetUid) => {
            if (canNavigateToUnit(targetUid)) {
              onSelectUnit(targetUid);
            }
          }}
          pageSettings={pageSettingsMap?.[`${deptPageKey}:stats`]}
          onUpdatePageSettings={
            onUpdatePageSettings
              ? (next) => onUpdatePageSettings(`${deptPageKey}:stats`, next)
              : undefined
          }
        />
      )}

      {/* Sub-view: Department Members / Roster */}
      {activeSubTab === 'members' && (
        <section ref={membersTableRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto print:hidden">
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="ስም፣ ስልክ ወይም ድርሻ ፈልግ..."
                  className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 w-full"
                />
              </div>
              {unit.roleOptions.length > 0 && (
                <select
                  value={memberRoleFilter}
                  onChange={(e) => setMemberRoleFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white font-semibold text-slate-700"
                >
                  <option value="all">ሁሉም ምድቦች</option>
                  {unit.roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unit.churchMemberSyncFilter && (
                <button
                  type="button"
                  onClick={handleSyncFromChurchMaster}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 transition cursor-pointer whitespace-nowrap print:hidden"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {unit.churchMemberSyncFilter === 'women_ministry'
                      ? t(
                          `ብቁ ሴቶችን (>29 እና ባለትዳር <29) ከቋት አስገባ (${churchSyncCandidates.length})`,
                          `Sync Eligible Women (${churchSyncCandidates.length})`
                        )
                      : unit.churchMemberSyncFilter === 'women'
                      ? t(`የባል ሚስት የሆኑትን ከቋት አስገባ (${churchSyncCandidates.length})`, `Sync Married Wives (${churchSyncCandidates.length})`)
                      : t(`ከዋናው ቋት አስገባ (${churchSyncCandidates.length})`, `Sync from Registry (${churchSyncCandidates.length})`)}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={openAddMember}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white transition cursor-pointer whitespace-nowrap print:hidden"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>አዲስ {unit.memberNoun} ጨምር</span>
              </button>
              <ExportPhotoButton
                targetRef={membersTableRef}
                fileName={`${getUnitLabel(unitId, unit.name)}_አባላት_ዝርዝር_${currentYear}`}
                labelAm="በፎቶ (PNG)"
                labelEn="Photo (PNG)"
                variant="secondary"
                compact
              />
            </div>
          </div>

          {unit.churchMemberSyncFilter === 'women_ministry' && (
            <div className="mx-5 mt-4 bg-pink-50/80 border border-pink-200 text-pink-950 rounded-xl px-4 py-2.5 text-xs font-bold leading-relaxed">
              {t(
                'የሴቶች አገልግሎት ጠቅላላ ጉባኤ ዕድሜያቸው ከ29 ዓመት በላይ የሆኑ የቤተ ክርስቲያኒቱ ሴት አባላትን ያቅፋል፤ ሆኖም ዕድሜያቸው ከ29 ዓመት በታች የሆኑ ባለ ትዳር ሴቶች በአገልግሎቱ መታቀፍ ከፈለጉ አይከለከሉም።',
                'Women Ministry general assembly includes female church members over 29; married women under 29 who wish to join are also welcomed.'
              )}
            </div>
          )}

          {unit.churchMemberSyncFilter === 'women' && (
            <div className="mx-5 mt-4 bg-rose-50/80 border border-rose-200 text-rose-950 rounded-xl px-4 py-2.5 text-xs font-bold">
              {t(
                'ማሳሰቢያ፦ በሴቶች ዘርፍ ውስጥ መካተት ያለባቸው የባል ሚስት የሆኑ (ባለትዳር) ሴቶች ብቻ ናቸው — ሌሎች አይካተቱም።',
                'Note: Only married women (wives) are included in the Women Ministry sector.'
              )}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-4 text-left w-12">ተ.ቁ</th>
                  <th className="py-2.5 px-4 text-left">ሙሉ ስም</th>
                  <th className="py-2.5 px-3 text-left">ጾታ</th>
                  <th className="py-2.5 px-3 text-right">ዕድሜ</th>
                  <th className="py-2.5 px-4 text-left">{unit.roleColumnLabel}</th>
                  <th className="py-2.5 px-4 text-left">ትምህርት / ደረጃ</th>
                  <th className="py-2.5 px-4 text-left">ስልክ</th>
                  <th className="py-2.5 px-3 text-left">ሁኔታ</th>
                  <th className="py-2.5 px-3 text-left">የተመዘገበበት ቀን</th>
                  <th className="py-2.5 px-4 text-right print:hidden">ማስተካከያ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-400">
                      <p className="font-semibold text-slate-500">
                        በ{unit.name} ውስጥ ገና ምንም አባል አልተመዘገበም።
                      </p>
                      <button
                        type="button"
                        onClick={openAddMember}
                        className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-900 text-white hover:bg-blue-800 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>የመጀመሪያውን መዝገብ ጨምር</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((m, idx) => {
                    const matchedMember =
                      !m.photoDataUrl ? findMatchingChurchMemberForHR(m.name, churchMembers).member : undefined;
                    return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className={`${rowPad} px-4 text-slate-500 tabular-nums`}>{idx + 1}</td>
                      <td className={`${rowPad} px-4 font-bold text-slate-900`}>
                        <div className="flex items-center gap-2">
                          <PersonAvatarBadge
                            name={m.name}
                            gender={m.gender}
                            photoDataUrl={m.photoDataUrl}
                            photoStorageKey={m.photoStorageKey}
                            fallbackPhotoDataUrl={matchedMember?.photoDataUrl}
                            fallbackPhotoStorageKey={matchedMember?.photoStorageKey}
                            size="xs"
                          />
                          <span>{m.name}</span>
                        </div>
                      </td>
                      <td className={`${rowPad} px-3 font-semibold text-slate-700`}>{m.gender}</td>
                      <td className={`${rowPad} px-3 text-right text-slate-700 tabular-nums`}>
                        {m.age ?? '—'}
                      </td>
                      <td className={`${rowPad} px-4 font-semibold text-slate-800`}>{m.roleOrClass}</td>
                      <td className={`${rowPad} px-4 text-slate-600`}>{m.educationOrLevel || '—'}</td>
                      <td className={`${rowPad} px-4 font-mono text-slate-700`}>{m.phone || '—'}</td>
                      <td className={`${rowPad} px-3 font-semibold text-slate-700`}>{m.status}</td>
                      <td className={`${rowPad} px-3 whitespace-nowrap`}>
                        {m.joinDate ? <DualDateBadge value={m.joinDate} mode="stacked" /> : '—'}
                      </td>
                      <td className={`${rowPad} px-4 text-right whitespace-nowrap print:hidden`}>
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditMember(m)}
                            className="p-1 text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
                            title="አስተካክል"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMemberRow(m.id)}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            title="ሰርዝ"
                          >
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
        </section>
      )}

      {/* Sub-view: Department Leaders Name Roster */}
      {activeSubTab === 'leaders' && (
        <UnitLeadersRosterTab
          unitId={unitId}
          unitTitle={getUnitLabel(unitId, unit.name)}
          currentYear={currentYear}
          leaders={ws.leaders || []}
          roleSuggestions={unit.roleOptions}
          churchMembers={churchMembers}
          adminHrRecords={adminHrRecords}
          structureNote={
            unitId === 'women_ministry'
              ? t(
                  'የሥራ አስፈጻሚ ኮሚቴ እንደ አስፈላጊነቱ ከ3 እስከ 7 አባላት ይኖረዋል · የሙሉ ጊዜ የሴቶች አገልግሎት አስተባባሪ ተጠሪነቱ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊና ለሰብሳቢ ነው · የሰብሳቢው አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን ለሁለተኛ ዙር ከተመረጡ እና አንድ የምርጫ ዙር ከተወረወሩ በኋላ በድጋሚ ሊመረጡ ይችላሉ · በመሪዎች ጉባኤ ላይ በሰብሳቢው አማካይነት በውሳኔ ሰጪነት ይሳተፋል።',
                  'Executive committee has 3–7 members · Full-time coordinator reports to Spiritual Sector Head and Chair · Chair serves a 3-year term (2 consecutive terms, eligible again after 1 rest term) · Participates in Leaders Council decisions through the Chair.'
                )
              : undefined
          }
          onSaveLeaders={(nextLeaders) =>
            onUpdateDepartmentData(unitId, (prev) => ({
              ...prev,
              leaders: nextLeaders
            }))
          }
        />
      )}

      {/* Sub-view: Department Activities / Meetings / Programs */}
      {activeSubTab === 'activities' && (
        <section ref={activitiesTableRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-64 print:hidden">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="ተግባር፣ ምድብ ወይም ማብራሪያ ፈልግ..."
                className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 w-full"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSubTab('plans')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 transition cursor-pointer whitespace-nowrap print:hidden"
              >
                <Target className="w-3.5 h-3.5" />
                <span>በዕቅድ የተሰሩ ስራዎች መመዝገቢያ</span>
              </button>
              <button
                type="button"
                onClick={openAddActivity}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white transition cursor-pointer whitespace-nowrap print:hidden"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>አዲስ የአገልግሎት ተግባር መዝግብ</span>
              </button>
              <ExportPhotoButton
                targetRef={activitiesTableRef}
                fileName={`${getUnitLabel(unitId, unit.name)}_ተግባራት_${currentYear}`}
                labelAm="በፎቶ (PNG)"
                labelEn="Photo (PNG)"
                variant="secondary"
                compact
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-4 text-left">ቀን</th>
                  <th className="py-2.5 px-4 text-left">ርዕስ / ተግባር</th>
                  <th className="py-2.5 px-4 text-left">ምድብ</th>
                  <th className="py-2.5 px-4 text-left">ቦታ / ቡድን</th>
                  <th className="py-2.5 px-3 text-right">ተሳታፊ</th>
                  <th className="py-2.5 px-3 text-left">ሁኔታ</th>
                  <th className="py-2.5 px-4 text-right print:hidden">ማስተካከያ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredActivities.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      <p className="font-semibold text-slate-500">ምንም የአገልግሎት ተግባር አልተመዘገበም።</p>
                      <button
                        type="button"
                        onClick={openAddActivity}
                        className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-900 text-white hover:bg-blue-800 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>ተግባር መዝግብ</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredActivities.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50/70">
                      <td className={`${rowPad} px-4 text-slate-600 whitespace-nowrap`}>
                        <DualDateBadge value={act.date} mode="stacked" showTime />
                      </td>
                      <td className={`${rowPad} px-4`}>
                        <div className="font-bold text-slate-900">{act.title}</div>
                        {act.summary && <div className="text-[11px] text-slate-500 mt-0.5">{act.summary}</div>}
                        {act.linkedPlanTask && (
                          <div className="mt-1 inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-900">
                            <Target className="w-3 h-3 shrink-0" />
                            <span>
                              ዕቅድ: {act.linkedPlanTask}
                              {act.linkedQuarter ? ` · ${getQuarterShortLabel(act.linkedQuarter)}` : ''}
                              {act.linkedQuantity !== undefined ? ` · ብዛት: ${act.linkedQuantity}` : ''}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className={`${rowPad} px-4 text-slate-700`}>{act.category}</td>
                      <td className={`${rowPad} px-4 text-slate-600`}>{act.locationOrGroup || '—'}</td>
                      <td className={`${rowPad} px-3 text-right font-semibold tabular-nums text-slate-800`}>
                        {act.participantsCount ?? '—'}
                      </td>
                      <td className={`${rowPad} px-3 font-bold text-slate-800 whitespace-nowrap`}>{act.status}</td>
                      <td className={`${rowPad} px-4 text-right whitespace-nowrap print:hidden`}>
                        {confirmDeleteActivityId === act.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteActivity(act.id)}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              ሰርዝ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteActivityId(null)}
                              className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                            >
                              ተው
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditActivity(act)}
                              className="p-1 text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteActivityId(act.id)}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Sub-view: Finance Ledger (Income / Expense / Balance) */}
      {activeSubTab === 'finances' && unit.supportsFinance && (
        <div className="space-y-4">
          {unitId === 'bible_school' && (
            <div className="bg-blue-50/80 border border-blue-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-extrabold text-blue-950">
                  {t(
                    'የመጽሐፍ ቅዱስ ትምህርት ቤት የገቢ እና የወጪ መዝገብ (ከተማሪዎች ክፍያ ጋር የተያያዘ)',
                    'Bible School Income & Expense Ledger (Linked with Student Tuition)'
                  )}
                </div>
                <div className="text-slate-700 tabular-nums font-semibold">
                  {t('ከድግሪና ድፕሎማ ተማሪዎች የተሰበሰበ፦', 'Collected from Students:')}{' '}
                  <strong className="text-emerald-800">
                    {(ws.bibleSchoolStudents || [])
                      .reduce((s, st) => s + (Number(st.paidAmount) || 0), 0)
                      .toLocaleString()}{' '}
                    {t('ብር', 'ETB')}
                  </strong>{' '}
                  · {t('የመዝገብ ገቢ፦', 'Ledger Income:')}{' '}
                  <strong className="text-emerald-900">{financeSummary.income.toLocaleString()}</strong> ·{' '}
                  {t('ወጪ፦', 'Expense:')}{' '}
                  <strong className="text-rose-700">{financeSummary.expense.toLocaleString()}</strong> ·{' '}
                  {t('ቀሪ ሂሳብ፦', 'Net Balance:')}{' '}
                  <strong className="text-blue-950">{financeSummary.balance.toLocaleString()} {t('ብር', 'ETB')}</strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('bible_students')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-blue-200 hover:bg-blue-100 text-blue-900 font-bold cursor-pointer"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{t('ተማሪዎች ዝርዝር', 'Students Roster')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('bible_fee_decisions')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{t('የሰሚስተሩ ክፍያ ውሳኔ', 'Semester Fee Decisions')}</span>
                </button>
              </div>
            </div>
          )}
        <section ref={financesTableRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
                {(['all', 'ገቢ', 'ወጪ'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFinanceTypeFilter(t)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      financeTypeFilter === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t === 'all' ? 'ሁሉም' : t}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={financeSearch}
                  onChange={(e) => setFinanceSearch(e.target.value)}
                  placeholder="ምድብ፣ መግለጫ ወይም ደረሰኝ ፈልግ..."
                  className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white w-56"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenExpenseOrderForm()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition cursor-pointer whitespace-nowrap print:hidden"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>የወጪ ማዘዣ ቅጽ</span>
              </button>
              <button
                type="button"
                onClick={openAddFinance}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white transition cursor-pointer whitespace-nowrap print:hidden"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ገቢ / ወጪ መዝግብ</span>
              </button>
              <button
                type="button"
                disabled={filteredFinances.length === 0 || financeExporting !== null}
                onClick={() => {
                  setFinanceExportError('');
                  setFinanceExporting('excel');
                  try {
                    const parts: string[] = [];
                    if (financeTypeFilter !== 'all') parts.push(`ዓይነት፦ ${financeTypeFilter}`);
                    if (financeSearch.trim()) parts.push(`ፍለጋ፦ ${financeSearch.trim()}`);
                    exportFinanceLedgerToExcel({
                      records: filteredFinances,
                      unitName: getUnitLabel(unitId, unit.name),
                      currentYear,
                      filterLabel: parts.length > 0 ? parts.join(' · ') : undefined
                    });
                  } catch (err) {
                    console.error('Excel ledger export failed:', err);
                    setFinanceExportError('የኤክሴል መዝገብ ማውረድ አልተቻለም። እባክዎ እንደገና ይሞክሩ።');
                  } finally {
                    setFinanceExporting(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer whitespace-nowrap print:hidden"
                title="የገቢና ወጪ መዝገቡን በኤክሴል ሰንጠረዥ (.xlsx) አውርድ"
              >
                {financeExporting === 'excel' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                <span>Excel</span>
              </button>
              <button
                type="button"
                disabled={filteredFinances.length === 0 || financeExporting !== null}
                onClick={() => {
                  setFinanceExportError('');
                  setFinanceExporting('word');
                  try {
                    const parts: string[] = [];
                    if (financeTypeFilter !== 'all') parts.push(`ዓይነት፦ ${financeTypeFilter}`);
                    if (financeSearch.trim()) parts.push(`ፍለጋ፦ ${financeSearch.trim()}`);
                    exportFinanceLedgerToWord({
                      records: filteredFinances,
                      unitName: getUnitLabel(unitId, unit.name),
                      currentYear,
                      filterLabel: parts.length > 0 ? parts.join(' · ') : undefined
                    });
                  } catch (err) {
                    console.error('Word ledger export failed:', err);
                    setFinanceExportError('የወርድ መዝገብ ማውረድ አልተቻለም። እባክዎ እንደገና ይሞክሩ።');
                  } finally {
                    setFinanceExporting(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-sky-700 hover:bg-sky-800 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer whitespace-nowrap print:hidden"
                title="የገቢና ወጪ መዝገቡን በወርድ ሰንጠረዥ (.doc) አውርድ"
              >
                {financeExporting === 'word' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>Word</span>
              </button>
              <button
                type="button"
                disabled={filteredFinances.length === 0 || financeExporting !== null}
                onClick={async () => {
                  setFinanceExportError('');
                  setFinanceExporting('pdf');
                  try {
                    const parts: string[] = [];
                    if (financeTypeFilter !== 'all') parts.push(`ዓይነት፦ ${financeTypeFilter}`);
                    if (financeSearch.trim()) parts.push(`ፍለጋ፦ ${financeSearch.trim()}`);
                    await exportFinanceLedgerToPdf({
                      records: filteredFinances,
                      unitName: getUnitLabel(unitId, unit.name),
                      currentYear,
                      filterLabel: parts.length > 0 ? parts.join(' · ') : undefined
                    });
                  } catch (err) {
                    console.error('PDF ledger export failed:', err);
                    setFinanceExportError('የፒዲኤፍ መዝገብ ማውረድ አልተቻለም። እባክዎ እንደገና ይሞክሩ።');
                  } finally {
                    setFinanceExporting(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-700 hover:bg-rose-800 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer whitespace-nowrap print:hidden"
                title="የገቢና ወጪ መዝገቡን በፒዲኤፍ ሰንጠረዥ (.pdf) አውርድ"
              >
                {financeExporting === 'pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>PDF</span>
              </button>
              <ExportPhotoButton
                targetRef={financesTableRef}
                fileName={`${getUnitLabel(unitId, unit.name)}_ፋይናንስ_${currentYear}`}
                labelAm="በፎቶ (PNG)"
                labelEn="Photo (PNG)"
                variant="secondary"
                compact
              />
            </div>
          </div>
          {financeExportError && (
            <div className="px-5 py-2.5 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-2 print:hidden">
              <span>{financeExportError}</span>
              <button
                type="button"
                onClick={() => setFinanceExportError('')}
                className="text-rose-600 hover:text-rose-900 cursor-pointer"
                aria-label="ዝጋ"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-4 text-left">ቀን</th>
                  <th className="py-2.5 px-3 text-left">ዓይነት</th>
                  <th className="py-2.5 px-4 text-left">የሂሳብ ምድብ</th>
                  <th className="py-2.5 px-4 text-left">መግለጫ</th>
                  <th className="py-2.5 px-4 text-left">ደረሰኝ / ኦዲት</th>
                  <th className="py-2.5 px-4 text-right">መጠን (ብር)</th>
                  <th className="py-2.5 px-4 text-right print:hidden">ማስተካከያ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFinances.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      <p className="font-semibold text-slate-500">ምንም የገቢ ወይም የወጪ መዝገብ የለም።</p>
                      <button
                        type="button"
                        onClick={openAddFinance}
                        className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-900 text-white hover:bg-blue-800 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>የመጀመሪያውን የሂሳብ መዝገብ አስገባ</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredFinances.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/70">
                      <td className={`${rowPad} px-4 text-slate-600 whitespace-nowrap`}>
                        <DualDateBadge value={f.date} mode="stacked" showTime />
                      </td>
                      <td
                        className={`${rowPad} px-3 font-extrabold ${
                          f.type === 'ገቢ' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {f.type}
                      </td>
                      <td className={`${rowPad} px-4 font-bold text-slate-800`}>{f.category}</td>
                      <td className={`${rowPad} px-4 text-slate-700`}>
                        <div>{f.description}</div>
                        {f.type === 'ወጪ' && f.approvalStatus === 'approved_chair' && (
                          <div className="text-[10px] font-bold text-blue-800 mt-0.5">
                            ✓ በሰብሳቢ የጋራ ፊርማ የተፈቀደ (25.1.4)
                          </div>
                        )}
                      </td>
                      <td className={`${rowPad} px-4 font-mono text-slate-500`}>
                        <div>{f.receiptOrRef || '—'}</div>
                        <div className="font-sans text-[10px] font-bold mt-0.5">
                          {f.auditStatus === 'verified' ? (
                            <span className="text-emerald-800">✓ በኦዲተር የተረጋገጠ</span>
                          ) : f.auditStatus === 'flagged' ? (
                            <span className="text-rose-700">! ኦዲት ምልክት</span>
                          ) : (
                            <span className="text-slate-400">ኦዲት ይጠብቃል</span>
                          )}
                        </div>
                      </td>
                      <td
                        className={`${rowPad} px-4 text-right font-extrabold tabular-nums ${
                          f.type === 'ገቢ' ? 'text-emerald-800' : 'text-rose-800'
                        }`}
                      >
                        {f.type === 'ወጪ' ? '−' : '+'}
                        {Number(f.amount).toLocaleString()}
                      </td>
                      <td className={`${rowPad} px-4 text-right whitespace-nowrap print:hidden`}>
                        <div className="inline-flex items-center gap-1.5">
                          {f.type === 'ወጪ' && (
                            <button
                              type="button"
                              onClick={() => handleOpenExpenseOrderForm(f)}
                              title="ለዚህ ወጪ የወጪ ማዘዣ ቅጽ አዘጋጅ"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              <FileText className="w-3 h-3" />
                              <span>ማዘዣ ቅጽ</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDepartmentData(unitId, (prev) => ({
                                ...prev,
                                finances: prev.finances.map((x) =>
                                  x.id === f.id
                                    ? {
                                        ...x,
                                        auditStatus: x.auditStatus === 'verified' ? 'unverified' : 'verified',
                                        auditedBy: 'ኦዲተር (37.1.1)',
                                        auditedAt: new Date().toISOString().split('T')[0]
                                      }
                                    : x
                                )
                              }))
                            }
                            title="በኦዲተር አረጋግጥ (አንቀጽ 37)"
                            className={`p-1 rounded cursor-pointer ${
                              f.auditStatus === 'verified'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'text-slate-500 hover:bg-emerald-50 hover:text-emerald-800'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditFinance(f)}
                            className="p-1 text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteFinance(f.id)}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredFinances.length > 0 && resolvedSettings.showFinanceLedgerSummary !== false && (
                <tfoot>
                  <tr className="bg-slate-900 text-white font-extrabold">
                    <td colSpan={5} className="py-3 px-4">
                      ጠቅላላ ማጠቃለያ (ገቢ {financeSummary.income.toLocaleString()} ብር · ወጪ{' '}
                      {financeSummary.expense.toLocaleString()} ብር)
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      ቀሪ፦ {financeSummary.balance.toLocaleString()} ብር
                    </td>
                    <td className="print:hidden" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
        </div>
      )}

      {/* Sub-view: Admin HR, Payroll & Assets */}
      {activeSubTab === 'hr' && unitId === 'admin_finance' && (
        <div className="space-y-4">
          {resolvedSettings.showHrPayrollQuickTotals !== false && (
            <div className="bg-teal-50/70 border border-teal-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-teal-950 tabular-nums">
              <span>
                {t('ጠቅላላ የሰው ኃይል (HR)፦', 'Total HR Staff:')}{' '}
                <strong>{(ws.hrRecords || []).length}</strong>{' '}
                ({t('ወንድ', 'M')}{' '}
                {(ws.hrRecords || []).filter((r) => r.gender === 'ወ').length} ·{' '}
                {t('ሴት', 'F')}{' '}
                {(ws.hrRecords || []).filter((r) => r.gender === 'ሴ').length})
              </span>
              <span>
                {t('ጠቅላላ ወርሃዊ ደመወዝ (Gross)፦', 'Total Monthly Gross Payroll:')}{' '}
                <strong>
                  {(ws.hrRecords || [])
                    .reduce((s, r) => s + (Number(r.monthlySalary) || 0), 0)
                    .toLocaleString()}{' '}
                  {t('ብር', 'ETB')}
                </strong>
              </span>
            </div>
          )}
          <AdminHRPanel
            currentYear={currentYear}
            records={ws.hrRecords || []}
            evangelismMissionaries={departmentDataMap.evangelism?.missionaryRecords || []}
            churchMembers={churchMembers}
            churchChildren={churchChildren}
            onUpdateChurchMember={onUpdateMember}
            onUpdateChurchChild={onUpdateChild}
            chapelList={chapelList}
            chapelPlansMap={departmentDataMap.chapels_dept?.chapelPlans}
            chapelPerformanceAgreements={
              departmentDataMap.chapels_dept?.chapelPerformanceAgreements
            }
            onOpenChapelAgreements={() => setActiveSubTab('chapel_agreements')}
            onPrepareLetter={(hrRec) => {
              setPreselectedLetterSubjectHR(hrRec);
              setActiveSubTab('official_letters');
            }}
            onSaveRecords={(next) =>
              onUpdateDepartmentData(unitId, (prev) => ({ ...prev, hrRecords: next }))
            }
            onOpenPayroll={() => setActiveSubTab('payroll')}
          />
        </div>
      )}

      {activeSubTab === 'payroll' && unitId === 'admin_finance' && (
        <div className="space-y-4">
          {resolvedSettings.showHrPayrollQuickTotals !== false && (
            <div className="bg-teal-50/70 border border-teal-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-teal-950 tabular-nums">
              <span>
                {t('በፔሮል ውስጥ ያሉ አገልጋዮች፦', 'Active Payroll Staff:')}{' '}
                <strong>{(ws.hrRecords || []).filter((r) => r.status !== 'የለቀቀ').length}</strong>
              </span>
              <span>
                {t('ጠቅላላ የወር ደመወዝ መነሻ፦', 'Total Monthly Gross Salary:')}{' '}
                <strong>
                  {(ws.hrRecords || [])
                    .reduce((s, r) => s + (Number(r.monthlySalary) || 0), 0)
                    .toLocaleString()}{' '}
                  {t('ብር', 'ETB')}
                </strong>
              </span>
            </div>
          )}
          <AdminPayrollPanel
            currentYear={currentYear}
            records={ws.hrRecords || []}
            churchMembers={churchMembers}
            churchChildren={churchChildren}
            onUpdateChurchMember={onUpdateMember}
            onUpdateChurchChild={onUpdateChild}
            onSaveRecords={(next) =>
              onUpdateDepartmentData(unitId, (prev) => ({ ...prev, hrRecords: next }))
            }
            onRecordFinanceExpense={(entry) =>
              onUpdateDepartmentData(unitId, (prev) => ({
                ...prev,
                finances: [
                  {
                    ...entry,
                    id: generateUniqueId()
                  },
                  ...(prev.finances || [])
                ]
              }))
            }
          />
        </div>
      )}

      {activeSubTab === 'assets' && unitId === 'admin_finance' && (
        <AdminAssetsPanel
          currentYear={currentYear}
          records={ws.assetRecords || []}
          onSaveRecords={(next) =>
            onUpdateDepartmentData(unitId, (prev) => ({ ...prev, assetRecords: next }))
          }
        />
      )}

      {/* Sub-view: Women Ministry Structure, Accountability, Mandates & Bylaws */}
      {activeSubTab === 'women_charter' && unitId === 'women_ministry' && (
        <WomenCharterPanel
          currentYear={currentYear}
          internalBylaws={ws.womenInternalBylaws || DEFAULT_WOMEN_INTERNAL_BYLAWS_TEXT}
          membersCount={ws.members.length}
          leadersCount={(ws.leaders || []).length}
          plansCount={ws.plans.length}
          onSaveInternalBylaws={(nextText) =>
            onUpdateDepartmentData('women_ministry', (prev) => ({
              ...prev,
              womenInternalBylaws: nextText,
              womenCharterSeeded: true
            }))
          }
          onNavigateTab={(tab) => setActiveSubTab(tab)}
          missingQualifyingWomenCount={womenSyncPreview?.missingRecords.length || 0}
          qualifyingWomenTotal={womenSyncPreview?.qualifyingTotal || 0}
          onSyncQualifyingWomen={() => {
            if (!womenSyncPreview || womenSyncPreview.missingRecords.length === 0) return;
            onUpdateDepartmentData('women_ministry', (prev) => ({
              ...prev,
              members: [...prev.members, ...womenSyncPreview.missingRecords]
            }));
            setSyncNotice(
              `✓ ${womenSyncPreview.missingRecords.length} ብቁ እህቶች (አንቀጽ 28.1–28.2) ወደ የሴቶች ጉባኤ መዝገብ ገብተዋል!`
            );
            setTimeout(() => setSyncNotice(''), 5000);
          }}
        />
      )}

      {/* Sub-view: Shared Children's Birth Registry & Birth Cards (Women & Children) */}
      {activeSubTab === 'women_child_births' && unitId === 'women_ministry' && (
        <ChildBirthRegistryPanel
          sourceUnit="women_ministry"
          currentYear={currentYear}
          records={departmentDataMap.children_ministry?.childBirthRecords || []}
          departmentDataMap={departmentDataMap}
          churchMembers={churchMembers}
          churchChildren={churchChildren}
          chapelList={chapelList}
          onAddChurchMember={onAddMember}
          onSaveRecords={(nextRecords) =>
            onUpdateDepartmentData('children_ministry', (prev) => ({
              ...prev,
              childBirthRecords: nextRecords
            }))
          }
        />
      )}

      {/* Sub-view: Elders Council Accountability, Responsibilities & 24 Work Functions (Article 23.1) */}
      {activeSubTab === 'elders_charter' && unitId === 'elders_council' && (
        <EldersCharterPanel
          currentYear={currentYear}
          charterNotes={ws.eldersCharterNotes || DEFAULT_ELDERS_INTERNAL_NOTES_TEXT}
          customMandates={ws.eldersCharterCustomMandates || {}}
          membersCount={ws.members.length}
          leadersCount={(ws.leaders || []).length}
          activitiesCount={ws.activities.length}
          plansCount={ws.plans.length}
          missingDefaultPlansCount={missingDefaultEldersPlans.length}
          onSaveCharterNotes={(nextText) =>
            onUpdateDepartmentData('elders_council', (prev) => ({
              ...prev,
              eldersCharterNotes: nextText,
              eldersCharterSeeded: true
            }))
          }
          onSaveCustomMandates={(nextMap) =>
            onUpdateDepartmentData('elders_council', (prev) => ({
              ...prev,
              eldersCharterCustomMandates: nextMap,
              eldersCharterSeeded: true
            }))
          }
          onSyncDefaultPlans={handleSyncDefaultEldersPlans}
          onNavigateTab={(tab) => setActiveSubTab(tab)}
          onOpenGovernanceConsole={(sec) => openGovernanceSection(sec)}
          onSelectUnit={(targetId) => {
            if (canNavigateToUnit(targetId)) {
              onSelectUnit(targetId);
            }
          }}
          canNavigateToUnit={canNavigateToUnit}
        />
      )}

      {/* Sub-view: Official Unit Charter, Accountability & Mandates (Articles 26–37) */}
      {activeSubTab === 'unit_charter' && unitCharterDef && (
        <ChurchUnitCharterPanel
          unitId={unitId}
          currentYear={currentYear}
          charterNotes={ws.unitCharterNotes}
          customMandates={ws.unitCharterCustomMandates || {}}
          plansCount={ws.plans.length}
          membersCount={ws.members.length}
          leadersCount={(ws.leaders || []).length}
          activitiesCount={ws.activities.length}
          supportsFinance={unit.supportsFinance}
          hasSyncableDefaultPlans={unitDefaultBaselinePlans.length > 0}
          missingDefaultPlansCount={missingDefaultUnitPlans.length}
          onSaveCharterNotes={(nextText) =>
            onUpdateDepartmentData(unitId, (prev) => ({
              ...prev,
              unitCharterNotes: nextText
            }))
          }
          onSaveCustomMandates={(nextMap) =>
            onUpdateDepartmentData(unitId, (prev) => ({
              ...prev,
              unitCharterCustomMandates: nextMap
            }))
          }
          onSyncDefaultPlans={handleSyncDefaultUnitPlans}
          onNavigateTab={(tab) => setActiveSubTab(tab)}
          onNavigateToUnit={(targetId) => {
            if (canNavigateToUnit(targetId)) {
              onSelectUnit(targetId);
            }
          }}
          canNavigateToUnit={canNavigateToUnit}
          onOpenGovernanceConsole={
            unitId === 'general_assembly' ||
            unitId === 'auditor' ||
            unitId === 'office' ||
            unitId === 'admin_finance' ||
            unitId === 'spiritual_council' ||
            unitId === 'holistic_community'
              ? (sec) => openGovernanceSection(sec)
              : undefined
          }
          onOpenAuthoritySubmit={
            unitId === 'auditor' ||
            unitId === 'holistic_community' ||
            unitId === 'development' ||
            unitId === 'office' ||
            unitId === 'admin_finance'
              ? () => setActiveSubTab('send_to_authority')
              : isUnderSpiritualCouncil(unitId)
              ? () => setActiveSubTab('send_to_spiritual')
              : undefined
          }
        />
      )}

      {/* Sub-view: Full Church Constitution Folder (General Assembly & Executive Elders Council) */}
      {activeSubTab === 'guidelines_folder' &&
        (unitId === 'general_assembly' || unitId === 'elders_council') && (
        <SectorGuidelinesFolderPanel
          currentYear={currentYear}
          departmentDataMap={departmentDataMap}
          initialSelectedId="page_27_structure"
          canOpenUnit={canNavigateToUnit}
          onOpenUnit={onSelectUnit}
        />
      )}

      {/* Sub-view: Love & Compassion Permanent & Temporary Beneficiaries */}
      {activeSubTab === 'beneficiaries' && unitId === 'love_compassion' && (
        <div className="space-y-4">
          {resolvedSettings.showCompassionAidTotals !== false && (
            <div className="bg-rose-50/70 border border-rose-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-rose-950 tabular-nums">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  {t('ቋሚ ተረጂዎች፦', 'Permanent:')}{' '}
                  <strong>
                    {(ws.beneficiaryRecords || []).filter((b) => b.supportType === 'permanent').length}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  {t('ጊዜያዊ ተረጂዎች፦', 'Temporary:')}{' '}
                  <strong>
                    {(ws.beneficiaryRecords || []).filter((b) => b.supportType === 'temporary').length}
                  </strong>
                </span>
              </div>
              <span>
                {t('ጠቅላላ ወርሃዊ የእርዳታ ወጪ፦', 'Total Monthly Aid Support:')}{' '}
                <strong>
                  {(ws.beneficiaryRecords || [])
                    .reduce((s, b) => s + (Number(b.monthlyAidAmount) || 0), 0)
                    .toLocaleString()}{' '}
                  {t('ብር/ወር', 'ETB/mo')}
                </strong>
              </span>
            </div>
          )}
          <LazyErrorBoundary compact>
          <Suspense fallback={null}>
            <CompassionBeneficiariesPanel
              currentYear={currentYear}
              records={ws.beneficiaryRecords || []}
              chapelList={chapelList}
              onSaveRecords={(next) =>
                onUpdateDepartmentData(unitId, (prev) => ({ ...prev, beneficiaryRecords: next }))
              }
            />
          </Suspense>
          </LazyErrorBoundary>
        </div>
      )}

      {/* Sub-view: Evangelism Participation & Percentage Statistics */}
      {activeSubTab === 'evangelism_stats' && unitId === 'evangelism' && (
        <EvangelismParticipationStatsPanel
          currentYear={currentYear}
          churchMembers={churchMembers}
          evangMembers={ws.members}
          onSaveMembers={(nextMembers) =>
            onUpdateDepartmentData('evangelism', (prev) => ({
              ...prev,
              members: nextMembers
            }))
          }
          onUpdateChurchMember={onUpdateMember}
          onOpenAddMember={openAddMember}
        />
      )}

      {/* Sub-view: Unified Gospel Partner Membership Registration Form (all 10 chapels) */}
      {activeSubTab === 'evangelism_partner_form' && unitId === 'evangelism' && (
        <LazyErrorBoundary compact>
          <Suspense fallback={null}>
            <ChapelEvangelismPartnerRegistryPanel
              currentYear={currentYear}
              lockedChapel={null}
              chapelList={chapelList}
              churchMembers={churchMembers}
              evangPaymentRecords={ws.evangelismPaymentRecords || []}
              evangMembers={ws.members || []}
              records={ws.chapelEvangelismPartnerRecords || []}
              onSaveRecords={(next) =>
                onUpdateDepartmentData('evangelism', (prev) => ({
                  ...prev,
                  chapelEvangelismPartnerRecords: next
                }))
              }
            />
          </Suspense>
        </LazyErrorBoundary>
      )}

      {/* Sub-view: Evangelism Monthly Participation Payment Collection Form (Hamle - Sene) */}
      {activeSubTab === 'evangelism_payments' && unitId === 'evangelism' && (
        <EvangelismPaymentCollectionPanel
          currentYear={currentYear}
          records={ws.evangelismPaymentRecords || []}
          churchMembers={churchMembers}
          chapelList={chapelList}
          evangMembers={ws.members}
          overdueAlerts={ws.evangelismOverdueAlerts || []}
          onSaveOverdueAlerts={(next) =>
            onUpdateDepartmentData('evangelism', (prev) => ({
              ...prev,
              evangelismOverdueAlerts: next
            }))
          }
          onSaveRecords={(next) =>
            onUpdateDepartmentData('evangelism', (prev) => ({
              ...prev,
              evangelismPaymentRecords: next
            }))
          }
          onSaveEvangMembers={(nextMembers) =>
            onUpdateDepartmentData('evangelism', (prev) => ({
              ...prev,
              members: nextMembers
            }))
          }
          onUpdateChurchMember={onUpdateMember}
        />
      )}

      {/* Sub-view: Evangelism Missionaries (International, National, Regional, Local) */}
      {activeSubTab === 'missionaries' && unitId === 'evangelism' && (
        <LazyErrorBoundary compact>
        <Suspense fallback={null}>
          <EvangelismMissionariesPanel
            currentYear={currentYear}
            records={ws.missionaryRecords || []}
            onSaveRecords={(next) =>
              onUpdateDepartmentData(unitId, (prev) => ({
                ...prev,
                missionaryRecords: next,
                evangelismMissionariesDefaultSeeded: true
              }))
            }
          />
        </Suspense>
        </LazyErrorBoundary>
      )}

      {/* Sub-view: Missionaries Quarterly / Half-Year / Annual Report (Editable in Evangelism, Live View in Spiritual Council & Admin) */}
      {activeSubTab === 'missionary_reports' &&
        (unitId === 'evangelism' ||
          unitId === 'spiritual_council' ||
          unitId === 'admin_finance' ||
          unitId === 'office') && (
          <MissionaryReportsPanel
            currentYear={currentYear}
            missionaries={departmentDataMap.evangelism?.missionaryRecords || []}
            reports={departmentDataMap.evangelism?.missionaryReports || []}
            readOnly={unitId !== 'evangelism'}
            viewerContextLabel={getUnitLabel(unitId, unit.name)}
            onSaveReports={
              unitId === 'evangelism'
                ? (nextReports) =>
                    onUpdateDepartmentData('evangelism', (prev) => ({
                      ...prev,
                      missionaryReports: nextReports
                    }))
                : undefined
            }
            onOpenEvangelismUnit={
              unitId !== 'evangelism' && canNavigateToUnit('evangelism')
                ? () => onSelectUnit('evangelism')
                : undefined
            }
          />
        )}

      {/* Sub-view: Spiritual Council Permanent Official Master Plan (All Combined + Per Chapel + Excel) */}
      {activeSubTab === 'spiritual_master_plan' && unitId === 'spiritual_council' && (
        <SpiritualMasterPlanSheet
          mode="spiritual_council"
          currentYear={currentYear}
          chapelList={chapelList}
          centralSheetData={ws.spiritualMasterPlansByYear?.[currentYear]}
          onSaveCentralSheet={(nextSheet) =>
            onUpdateDepartmentData('spiritual_council', (prev) => ({
              ...prev,
              spiritualMasterPlansByYear: {
                ...(prev.spiritualMasterPlansByYear || {}),
                [currentYear]: nextSheet
              },
              plans: syncMasterPlanToAnnualPlans(
                nextSheet,
                currentYear,
                getUnitLabel('spiritual_council', unit.name),
                prev.plans || []
              )
            }))
          }
          chapelMasterPlans={departmentDataMap.chapels_dept?.chapelMasterPlans || {}}
          chapelPlansMap={departmentDataMap.chapels_dept?.chapelPlans || {}}
          centralPlans={ws.plans}
          onSaveChapelSheet={(targetChapel, nextSheet) =>
            onUpdateDepartmentData('chapels_dept', (prev) => {
              const prevMasterMap = prev.chapelMasterPlans || {};
              const prevChapelYears = prevMasterMap[targetChapel] || {};
              const prevPlansMap = prev.chapelPlans || {};
              return {
                ...prev,
                chapelMasterPlans: {
                  ...prevMasterMap,
                  [targetChapel]: {
                    ...prevChapelYears,
                    [currentYear]: nextSheet
                  }
                },
                chapelPlans: {
                  ...prevPlansMap,
                  [targetChapel]: syncMasterPlanToAnnualPlans(
                    nextSheet,
                    currentYear,
                    targetChapel,
                    prevPlansMap[targetChapel] || []
                  )
                }
              };
            })
          }
          onBatchSaveChapelSheets={(sheetsByChapel) =>
            onUpdateDepartmentData('chapels_dept', (prev) => {
              const nextMasterMap = { ...(prev.chapelMasterPlans || {}) };
              const nextPlansMap = { ...(prev.chapelPlans || {}) };
              Object.entries(sheetsByChapel).forEach(([targetChapel, nextSheet]) => {
                nextMasterMap[targetChapel] = {
                  ...(nextMasterMap[targetChapel] || {}),
                  [currentYear]: nextSheet
                };
                nextPlansMap[targetChapel] = syncMasterPlanToAnnualPlans(
                  nextSheet,
                  currentYear,
                  targetChapel,
                  nextPlansMap[targetChapel] || []
                );
              });
              return {
                ...prev,
                chapelMasterPlans: nextMasterMap,
                chapelPlans: nextPlansMap
              };
            })
          }
          churchMembers={churchMembers}
          churchChildren={churchChildren}
        />
      )}

      {/* Sub-view: Spiritual Council Consolidated Chapels & Ministries Plans/Execution Matrix */}
      {activeSubTab === 'consolidated_plans' && unitId === 'spiritual_council' && (
        <div className="space-y-6">
          {resolvedSettings.showQuarterlyComparisonChart !== false && (
            <ChapelQuarterlyComparisonChart
              currentYear={currentYear}
              chapelList={chapelList}
              chapelPlansMap={departmentDataMap.chapels_dept?.chapelPlans}
              chapelPerformanceAgreements={
                departmentDataMap.chapels_dept?.chapelPerformanceAgreements
              }
              hrRecords={departmentDataMap.admin_finance?.hrRecords}
              onOpenAgreements={() => setActiveSubTab('chapel_agreements')}
            />
          )}
          {resolvedSettings.showSpiritualCouncilMatrix !== false && (
            <ConsolidatedPlansMatrix
              currentYear={currentYear}
              submissions={submissions}
              departmentDataMap={departmentDataMap}
              childrenPlans={childrenPlans}
              chapelList={chapelList}
              onlyApproved={false}
              onOpenUnit={(targetId) => {
                if (canNavigateToUnit(targetId)) {
                  onSelectUnit(targetId);
                }
              }}
            />
          )}
        </div>
      )}

      {/* Sub-view: Department Annual Plan & Quarterly Execution */}
      {activeSubTab === 'plans' && (() => {
        const isSpiritualCouncil = unitId === 'spiritual_council';
        const effectivePlans = isSpiritualCouncil
          ? ensureChapelMasterAnnualPlans(
              ws.plans,
              currentYear,
              getUnitLabel(unitId, unit.name),
              ws.spiritualMasterPlansByYear?.[currentYear]
            )
          : ws.plans;
        return (
          <div className="space-y-5">
            {isSpiritualCouncil && (
              <div className="bg-sky-50 border border-sky-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
                <span className="text-xs font-extrabold text-sky-950">
                  {t(
                    `የ${currentYear} ዓ.ም ቋሚ የመንፈሳዊ ዘርፍ ዕቅድ ቅጽ (የሁሉም ቻፕሎች ድምር እና የየቻፕሉ)`,
                    `${currentYear} Permanent Spiritual Sector Master Plan (All Chapels & Individual Views)`
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('spiritual_master_plan')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-800 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{t('የሁሉም ቻፕሎች ድምር ክፈት →', 'Open All Chapels Consolidated View →')}</span>
                </button>
              </div>
            )}
            <UnifiedPlanManager
              unitId={unitId}
              unitName={getUnitLabel(unitId, unit.name)}
              currentYear={currentYear}
              plans={effectivePlans}
              onSavePlans={(nextPlans) =>
                onUpdateDepartmentData(unitId, (prev) => {
                  if (!isSpiritualCouncil) {
                    return { ...prev, plans: nextPlans };
                  }
                  const syncedSheet = annualPlansToMasterSheet(
                    nextPlans,
                    currentYear,
                    prev.spiritualMasterPlansByYear?.[currentYear],
                    false
                  );
                  return {
                    ...prev,
                    plans: nextPlans,
                    spiritualMasterPlansByYear: {
                      ...(prev.spiritualMasterPlansByYear || {}),
                      [currentYear]: syncedSheet
                    }
                  };
                })
              }
              onMasterSheetImported={
                isSpiritualCouncil
                  ? (importedSheet) =>
                      onUpdateDepartmentData('spiritual_council', (prev) => {
                        const existingMeta = prev.spiritualMasterPlansByYear?.[currentYear];
                        return {
                          ...prev,
                          spiritualMasterPlansByYear: {
                            ...(prev.spiritualMasterPlansByYear || {}),
                            [currentYear]: {
                              ...importedSheet,
                              narratives: importedSheet.narratives,
                              signOff: importedSheet.signOff?.reporterName
                                ? importedSheet.signOff
                                : existingMeta?.signOff || importedSheet.signOff
                            }
                          }
                        };
                      })
                  : undefined
              }
              extraHeaderActions={
                isSpiritualCouncil ? (
                  <button
                    type="button"
                    onClick={() => {
                      const sheet = annualPlansToMasterSheet(
                        effectivePlans,
                        currentYear,
                        ws.spiritualMasterPlansByYear?.[currentYear],
                        false
                      );
                      exportSpiritualMasterPlanExcel({
                        year: currentYear,
                        sheet,
                        subtitleLabel: getUnitLabel(unitId, unit.name),
                        fileName: `የመንፈሳዊ_ዘርፍ_ማዕከላዊ_ዕቅድ_${currentYear}.xlsx`
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-sky-800 hover:bg-sky-700 text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('የ2019 ቋሚ Excel ቅጽ አውርድ', 'Download 2019 Excel Form')}</span>
                  </button>
                ) : unitId === 'elders_council' && missingDefaultEldersPlans.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleSyncDefaultEldersPlans}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-600 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {t(
                        `የ23.1 ነባሪ ተግባራትን አሟላ (+${missingDefaultEldersPlans.length})`,
                        `Load 23.1 Tasks (+${missingDefaultEldersPlans.length})`
                      )}
                    </span>
                  </button>
                ) : unitDefaultBaselinePlans.length > 0 && missingDefaultUnitPlans.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleSyncDefaultUnitPlans}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-blue-800 hover:bg-blue-700 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {t(
                        `የአንቀጽ ነባሪ ዕቅዶችን አሟላ (+${missingDefaultUnitPlans.length})`,
                        `Load Charter Plans (+${missingDefaultUnitPlans.length})`
                      )}
                    </span>
                  </button>
                ) : undefined
              }
              footerSlot={
                isSpiritualCouncil ? (
                  <SpiritualMasterNarrativesFooter
                    currentYear={currentYear}
                    sheetData={ws.spiritualMasterPlansByYear?.[currentYear]}
                    onSaveSheet={(nextSheet) =>
                      onUpdateDepartmentData('spiritual_council', (prev) => ({
                        ...prev,
                        spiritualMasterPlansByYear: {
                          ...(prev.spiritualMasterPlansByYear || {}),
                          [currentYear]: nextSheet
                        }
                      }))
                    }
                  />
                ) : undefined
              }
              onSendToSpiritual={isUnderSpiritualCouncil(unitId) ? onCreateSubmission : undefined}
              planDispatches={planDispatches}
              onAcceptDispatch={onAcceptDispatch}
              onReturnDispatch={onReturnDispatch}
            />
          </div>
        );
      })()}

      {/* Sub-view: Central 2019 Plan Bulk Sender & Sector Distributor */}
      {activeSubTab === 'plan_dispatch' &&
        (unitId === 'elders_council' || unitId === 'office' || unitId === 'spiritual_council') &&
        onDispatchPlans && (
          <LazyErrorBoundary compact>
          <Suspense fallback={null}>
            <PlanBulkSenderPanel
              currentYear={currentYear}
              sentByUnitId={unitId}
              sentByName={getUnitLabel(unitId, unit.name)}
              chapelList={chapelList}
              dispatches={planDispatches}
              onDispatchPlans={onDispatchPlans}
              onDeleteDispatch={onDeleteDispatch}
              pageSettings={pageSettingsMap?.planDispatch}
              onUpdatePageSettings={
                onUpdatePageSettings ? (next) => onUpdatePageSettings('planDispatch', next) : undefined
              }
            />
          </Suspense>
          </LazyErrorBoundary>
        )}

      {/* Sub-view: Send Plans, Reports & Letters to Spiritual Council */}
      {activeSubTab === 'send_to_spiritual' && isUnderSpiritualCouncil(unitId) && (
        <MinistrySubmissionsPanel
          mode="sender"
          unitId={unitId}
          unitName={unit.name}
          currentYear={currentYear}
          submissions={submissions}
          availablePlans={ws.plans}
          activitiesSummaryText={departmentSummaryText}
          senderTargetAuthority="spiritual_council"
          onCreateSubmission={onCreateSubmission}
          onResubmitSubmission={onResubmitSubmission}
          onDeleteSubmission={onDeleteSubmission}
        />
      )}

      {/* Sub-view: Send Plans, Reports & Letters Directly to General Assembly / Elders Council / Vice Chair (Art. 26, 34, 36, 37) */}
      {activeSubTab === 'send_to_authority' &&
        (unitId === 'auditor' ||
          unitId === 'holistic_community' ||
          unitId === 'development' ||
          unitId === 'office' ||
          unitId === 'admin_finance') && (
          <MinistrySubmissionsPanel
            mode="sender"
            unitId={unitId}
            unitName={unit.name}
            currentYear={currentYear}
            submissions={submissions}
            availablePlans={ws.plans}
            activitiesSummaryText={departmentSummaryText}
            senderTargetAuthority={
              unitId === 'auditor'
                ? 'general_assembly'
                : unitId === 'holistic_community' || unitId === 'development'
                ? 'vice_chair'
                : 'elders_council'
            }
            onCreateSubmission={onCreateSubmission}
            onResubmitSubmission={onResubmitSubmission}
            onDeleteSubmission={onDeleteSubmission}
          />
        )}

      {/* Sub-view: Constitutional Governance & Auditor Execution Console (Articles 20–37) */}
      {(activeSubTab === 'governance_exec' || activeSubTab === 'auditor_control') &&
        governance &&
        onUpdateGovernance && (
          <ConstitutionalExecutionConsole
            key={`${unitId}:${activeSubTab}`}
            unitId={unitId}
            currentYear={currentYear}
            currentUserRole={currentUserRole}
            governance={governance}
            onUpdateGovernance={onUpdateGovernance}
            departmentDataMap={departmentDataMap}
            onUpdateDepartmentData={onUpdateDepartmentData}
            churchMembers={churchMembers}
            churchChildren={churchChildren}
            chapelList={chapelList}
            submissions={submissions}
            onNavigateToUnit={(targetId) => {
              if (canNavigateToUnit(targetId)) {
                onSelectUnit(targetId);
              }
            }}
            initialSection={
              activeSubTab === 'auditor_control'
                ? 'auditor_fiscal'
                : consoleInitialSection
            }
          />
        )}

      {/* Sub-view: Spiritual Council Incoming Review Queue */}
      {activeSubTab === 'spiritual_review' && unitId === 'spiritual_council' && (
        <MinistrySubmissionsPanel
          mode="spiritual_council"
          unitId={unitId}
          unitName={unit.name}
          currentYear={currentYear}
          submissions={submissions}
          initialViewFilter="pending"
          onSpiritualApprove={onSpiritualApprove}
          onSpiritualReturn={onSpiritualReturn}
          onForwardToAdmin={onForwardToAdmin}
          onForwardToElders={onForwardToElders}
        />
      )}

      {/* Sub-view: Spiritual Council Permanent Approved Archive */}
      {activeSubTab === 'spiritual_approved' && unitId === 'spiritual_council' && (
        <MinistrySubmissionsPanel
          mode="spiritual_council"
          unitId={unitId}
          unitName={unit.name}
          currentYear={currentYear}
          submissions={submissions}
          initialViewFilter="approved"
          onSpiritualApprove={onSpiritualApprove}
          onSpiritualReturn={onSpiritualReturn}
          onForwardToAdmin={onForwardToAdmin}
          onForwardToElders={onForwardToElders}
        />
      )}

      {/* Sub-view: Spiritual Council — All Sectors Leaders Central Hub */}
      {activeSubTab === 'all_sector_leaders' && unitId === 'spiritual_council' && (
        <SpiritualAllSectorsLeadersTab
          currentYear={currentYear}
          departmentDataMap={departmentDataMap}
          churchMembers={churchMembers}
          onUpdateDepartmentData={onUpdateDepartmentData}
          canNavigateToUnit={canNavigateToUnit}
          onSelectUnit={onSelectUnit}
          onOpenHistoricalArchive={() => setActiveSubTab('historical_leaders')}
        />
      )}

      {/* Sub-view: Spiritual Council — Historical Leaders Service Archive (ዓ/ም · ዘርፍ · ኃላፊነት) */}
      {activeSubTab === 'historical_leaders' && unitId === 'spiritual_council' && (
        <HistoricalLeadersArchiveTab
          currentYear={currentYear}
          chapelList={chapelList}
          churchMembers={churchMembers}
          departmentDataMap={departmentDataMap}
          records={ws.historicalLeaders || []}
          onSaveRecords={(nextRecords) =>
            onUpdateDepartmentData('spiritual_council', (prev) => ({
              ...prev,
              historicalLeaders: nextRecords
            }))
          }
        />
      )}

      {/* Sub-view: Spiritual Council — Incoming/Outgoing Transfers, Deceased & Newlyweds */}
      {activeSubTab === 'spiritual_movements' && unitId === 'spiritual_council' && (
        <SpiritualMemberMovementsPanel
          currentYear={currentYear}
          records={ws.spiritualMovements || []}
          onSaveRecords={(nextRecords) =>
            onUpdateDepartmentData('spiritual_council', (prev) => ({
              ...prev,
              spiritualMovements: nextRecords
            }))
          }
          churchMembers={churchMembers}
          chapelList={chapelList}
          officialLetters={officialLetters}
          onAddChurchMember={onAddMember}
          initialCategoryFilter={movementFilterPreset}
        />
      )}

      {/* Sub-view: Administration Department Spiritual-Approved & Forwarded Archive */}
      {activeSubTab === 'admin_inbox' && (unitId === 'admin_finance' || unitId === 'office') && (
        <div className="space-y-6">
          <ConsolidatedPlansMatrix
            currentYear={currentYear}
            submissions={submissions}
            departmentDataMap={departmentDataMap}
            childrenPlans={childrenPlans}
            chapelList={chapelList}
            onlyApproved={true}
          />
          <MinistrySubmissionsPanel
            mode="admin_dept"
            unitId={unitId}
            unitName={unit.name}
            currentYear={currentYear}
            submissions={submissions}
            initialViewFilter="all"
            onAdminAcknowledge={onAdminAcknowledge}
          />
        </div>
      )}

      {/* Sub-view: Executive Consolidated All-Pages Report (Work Execution, Income, Expense, Chapels & 4 Exports) */}
      {activeSubTab === 'executive_reports' &&
        (unitId === 'general_assembly' ||
          unitId === 'auditor' ||
          unitId === 'elders_council') && (
        <ExecutiveConsolidatedReportPanel
          appData={
            fullAppData || {
              years: [currentYear],
              pins: { admin: '', leader: '' },
              teachers,
              subjects: [],
              choirGroups: [],
              choirMembers,
              spiritualGroups: [],
              spiritualMembers,
              attendance: [],
              plans: childrenPlans,
              students: { [currentYear]: studentsByClass },
              chapels: chapelList,
              churchChildren,
              churchMembers,
              departmentData: departmentDataMap,
              submissions,
              officialLetters
            }
          }
          currentYear={currentYear}
          onSelectUnit={(targetId) => {
            if (canNavigateToUnit(targetId)) {
              onSelectUnit(targetId);
            }
          }}
          canNavigateToUnit={canNavigateToUnit}
        />
      )}

      {/* Sub-view: Elders Council & General Assembly Full Submissions Oversight */}
      {activeSubTab === 'elders_submissions' &&
        (unitId === 'general_assembly' || unitId === 'elders_council') && (
        <MinistrySubmissionsPanel
          mode="elders_overview"
          unitId={unitId}
          unitName={unit.name}
          currentYear={currentYear}
          submissions={submissions}
          initialViewFilter={unitId === 'general_assembly' ? 'assembly_endorsed' : 'all'}
          onEldersApprove={onEldersApprove}
          onEldersReturn={onEldersReturn}
        />
      )}

      {/* Sub-view: Chapel Servants 2019 Performance Goal Agreement (Spiritual, Admin & Elders) */}
      {activeSubTab === 'chapel_agreements' &&
        (unitId === 'spiritual_council' ||
          unitId === 'admin_finance' ||
          unitId === 'elders_council') && (
          <ChapelPerformanceAgreementPanel
            mode={unitId}
            currentYear={currentYear}
            chapelList={chapelList}
            departmentDataMap={departmentDataMap}
            onUpdateDepartmentData={onUpdateDepartmentData}
            onNavigateToUnit={(targetId) => {
              if (canNavigateToUnit(targetId)) {
                onSelectUnit(targetId);
              }
            }}
          />
        )}

      {/* Sub-view: Consolidated 17 Non-Chapel Sectors Performance Agreements (Spiritual, Admin & Elders) */}
      {activeSubTab === 'all_sector_agreements' &&
        (unitId === 'spiritual_council' ||
          unitId === 'admin_finance' ||
          unitId === 'elders_council') && (
          <SectorPerformanceAgreementPanel
            mode={unitId}
            currentYear={currentYear}
            departmentDataMap={departmentDataMap}
            childrenPlans={childrenPlans}
            onUpdateDepartmentData={onUpdateDepartmentData}
            onNavigateToUnit={(targetId) => {
              if (canNavigateToUnit(targetId)) {
                onSelectUnit(targetId);
              }
            }}
            onGoToUnitPlans={(targetId) => {
              if (targetId === unitId) {
                setActiveSubTab('plans');
              } else if (canNavigateToUnit(targetId)) {
                onSelectUnit(targetId);
              }
            }}
          />
        )}

      {/* Sub-view: Official Church Letters Studio (General Assembly, Spiritual, Admin & Executive Council) */}
      {activeSubTab === 'official_letters' &&
        (unitId === 'general_assembly' ||
          unitId === 'spiritual_council' ||
          unitId === 'admin_finance' ||
          unitId === 'elders_council') && (
          <OfficialLettersPanel
            currentYear={currentYear}
            workspaceUnitId={unitId}
            canFreelySelectSignatory={
              currentUserRole === 'admin' ||
              loggedInUnit === 'elders_council' ||
              loggedInUnit === 'admin_finance' ||
              loggedInUnit === 'spiritual_council'
            }
            letters={officialLetters}
            onSaveLetters={(next) => onSaveOfficialLetters?.(next)}
            hrRecords={departmentDataMap.admin_finance?.hrRecords || []}
            evangelismMissionaries={departmentDataMap.evangelism?.missionaryRecords || []}
            churchMembers={churchMembers}
            churchChildren={churchChildren}
            departmentDataMap={departmentDataMap}
            spiritualMembers={spiritualMembers}
            preselectedHRRecord={preselectedLetterSubjectHR}
            onClearPreselectedHR={() => setPreselectedLetterSubjectHR(null)}
          />
        )}

      {/* Sub-view: This Sector's Own Auto-Generated Performance Agreement */}
      {activeSubTab === 'sector_agreement' && isUnitAgreementEligible && (
        <SectorPerformanceAgreementPanel
          mode="sector_scoped"
          unitId={unitId}
          currentYear={currentYear}
          departmentDataMap={departmentDataMap}
          childrenPlans={childrenPlans}
          onUpdateDepartmentData={onUpdateDepartmentData}
          onGoToUnitPlans={() => setActiveSubTab('plans')}
        />
      )}

      {/* Sub-view: Bible School Modules (Students, Semester Fee Decisions, Teachers Profile, Courses, Teacher Course Payments, Upper Structure Split %) */}
      {unitId === 'bible_school' &&
        (activeSubTab === 'bible_students' ||
          activeSubTab === 'bible_fee_decisions' ||
          activeSubTab === 'bible_teachers' ||
          activeSubTab === 'bible_courses' ||
          activeSubTab === 'bible_teacher_payments' ||
          activeSubTab === 'bible_payment_form' ||
          activeSubTab === 'bible_upper_split') && (
          <BibleSchoolWorkspacePanel
            mode={
              activeSubTab === 'bible_students'
                ? 'students'
                : activeSubTab === 'bible_fee_decisions'
                ? 'fee_decisions'
                : activeSubTab === 'bible_teachers'
                ? 'teachers'
                : activeSubTab === 'bible_courses'
                ? 'courses'
                : activeSubTab === 'bible_teacher_payments'
                ? 'teacher_payments'
                : activeSubTab === 'bible_payment_form'
                ? 'payment_form'
                : 'upper_split'
            }
            currentYear={currentYear}
            students={ws.bibleSchoolStudents || []}
            feeDecisions={ws.bibleSchoolFeeDecisions || []}
            teachers={ws.bibleSchoolTeachers || []}
            courses={ws.bibleSchoolCourses || []}
            teacherRates={ws.bibleSchoolTeacherRates}
            teacherPayments={ws.bibleSchoolTeacherPayments || []}
            paymentForms={ws.bibleSchoolPaymentForms || []}
            paymentFormSeed={biblePaymentFormSeed}
            upperDistribution={ws.bibleSchoolUpperDistribution}
            finances={ws.finances || []}
            churchMembers={churchMembers}
            hrRecords={departmentDataMap.admin_finance?.hrRecords || []}
            chapelList={chapelList}
            compactTables={Boolean(resolvedSettings.compactTables)}
            onSaveStudents={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolStudents: next
              }))
            }
            onSaveFeeDecisions={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolFeeDecisions: next
              }))
            }
            onSaveTeachers={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolTeachers: next
              }))
            }
            onSaveCourses={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolCourses: next
              }))
            }
            onSaveTeacherRates={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolTeacherRates: next
              }))
            }
            onSaveTeacherPayments={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolTeacherPayments: next
              }))
            }
            onSavePaymentForms={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolPaymentForms: next
              }))
            }
            onSaveUpperDistribution={(next) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                bibleSchoolUpperDistribution: next
              }))
            }
            onAddFinanceEntry={(entry) =>
              onUpdateDepartmentData('bible_school', (prev) => ({
                ...prev,
                finances: [{ ...entry, id: generateUniqueId() }, ...(prev.finances || [])]
              }))
            }
            onNavigateToFinanceLedger={() => setActiveSubTab('finances')}
            onNavigateMode={(target) => {
              const map: Record<string, SubTabId> = {
                students: 'bible_students',
                fee_decisions: 'bible_fee_decisions',
                teachers: 'bible_teachers',
                courses: 'bible_courses',
                teacher_payments: 'bible_teacher_payments',
                payment_form: 'bible_payment_form',
                upper_split: 'bible_upper_split'
              };
              if (map[target]) setActiveSubTab(map[target]);
            }}
          />
        )}

      {/* Sub-view: Bible School Student Grades & JSON Receiver Hub */}
      {unitId === 'bible_school' && activeSubTab === 'bible_grades' && (
        <LazyErrorBoundary>
          <Suspense
            fallback={
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                የተማሪዎች ውጤት ማስቀመጫ በመጫን ላይ...
              </div>
            }
          >
            <BibleSchoolGradesPanel
              currentYear={currentYear}
              grades={ws.bibleSchoolGrades || []}
              students={ws.bibleSchoolStudents || []}
              courses={ws.bibleSchoolCourses || []}
              compactTables={Boolean(resolvedSettings.compactTables)}
              onSaveGrades={(next) =>
                onUpdateDepartmentData('bible_school', (prev) => ({
                  ...prev,
                  bibleSchoolGrades: next
                }))
              }
            />
          </Suspense>
        </LazyErrorBoundary>
      )}

      {/* Sub-view: Embedded Email & Telegram Bot Hub (General Assembly, Elders Council, Spiritual Council, Admin & Finance) */}
      {activeSubTab === 'community_hub' &&
        (unitId === 'general_assembly' ||
          unitId === 'elders_council' ||
          unitId === 'spiritual_council' ||
          unitId === 'admin_finance') && (
          <div className="space-y-3">
            <div className="bg-slate-900 text-white rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/30 text-amber-300 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold">
                    {t(
                      `${getUnitLabel(unitId, unit.name)} — የኢሜይል እና የቴሌግራም ቦት ማዕከል`,
                      `${getUnitLabel(unitId, unit.name)} — Email & Telegram Bot Center`
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {t(
                      'ማስታወቂያዎችን ያሰራጩ፣ የኢሜይል ተመዝጋቢዎችን ያስተዳድሩ እና የቴሌግራም ቦት ቅንብሮችንና ቀጥታ መልዕክቶችን ይቆጣጠሩ።',
                      'Broadcast announcements, manage email subscribers, and control Telegram bot settings & alerts.'
                    )}
                  </p>
                </div>
              </div>
            </div>
            <CommunityEmailTelegramPanel
              appData={
                fullAppData || {
                  years: [currentYear],
                  pins: { admin: '', leader: '' },
                  teachers,
                  subjects: [],
                  choirGroups: [],
                  choirMembers,
                  spiritualGroups: [],
                  spiritualMembers,
                  attendance: [],
                  plans: childrenPlans,
                  students: { [currentYear]: studentsByClass },
                  chapels: chapelList,
                  churchChildren,
                  churchMembers,
                  departmentData: departmentDataMap,
                  submissions,
                  officialLetters
                }
              }
              currentYear={currentYear}
              currentUserRole={currentUserRole}
              loggedInUnit={unitId}
              loggedInTeacherName={loggedInTeacherName}
              onAddAnnouncement={
                onAddAnnouncement ||
                ((draft) => ({ ...draft, id: generateUniqueId(), createdAt: new Date().toISOString() }))
              }
              onDeleteAnnouncement={onDeleteAnnouncement || (() => {})}
              onTogglePinAnnouncement={onTogglePinAnnouncement || (() => {})}
              onSaveSubscriber={onSaveSubscriber || (() => {})}
              onDeleteSubscriber={onDeleteSubscriber || (() => {})}
              onSaveTelegramSettings={onSaveTelegramSettings || (() => {})}
              initialTab="email"
              syncKey={unitId}
            />
          </div>
        )}
      </Suspense>
      </LazyErrorBoundary>

      {/* Member Modal */}
      {isMemberModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingMemberId ? `${unit.memberNoun} አስተካክል` : `አዲስ ${unit.memberNoun} ጨምር`}
              </h3>
              <button
                type="button"
                onClick={() => setIsMemberModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMember} className="space-y-3 mt-4 text-xs">
              {unit.churchMemberSyncFilter === 'women_ministry' && (
                <div className="bg-pink-50 border border-pink-200 text-pink-950 rounded-xl px-3 py-2 text-[11px] font-bold">
                  {t(
                    'ዕድሜያቸው ከ29 ዓመት በላይ የሆኑ ሴት አባላት እንዲሁም መታቀፍ የሚፈልጉ ከ29 ዓመት በታች ባለትዳር ሴቶች እዚህ ይመዘገባሉ።',
                    'Women over 29 and married women under 29 who wish to join may be registered here.'
                  )}
                </div>
              )}
              {unit.churchMemberSyncFilter === 'women' && (
                <div className="bg-rose-50 border border-rose-200 text-rose-950 rounded-xl px-3 py-2 text-[11px] font-bold">
                  {t(
                    'በሴቶች ዘርፍ ውስጥ የሚመዘገቡት የባል ሚስት የሆኑ (ባለትዳር) ሴቶች ብቻ ናቸው።',
                    'Only married women (wives) may be registered here.'
                  )}
                </div>
              )}
              <PersonPhotoField
                storagePrefix={`dept_${unitId}`}
                personId={editingMemberId || mName || 'new'}
                name={mName}
                value={mPhoto}
                onChange={setMPhoto}
                compact
                labelAm={`የ${unit.memberNoun} ፎቶ`}
                labelEn="Member Photo"
              />
              <div>
                <label className="block font-bold text-slate-700 mb-1">ሙሉ ስም *</label>
                <input
                  type="text"
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ጾታ</label>
                  <select
                    value={
                      unit.churchMemberSyncFilter === 'women' ||
                      unit.churchMemberSyncFilter === 'women_ministry'
                        ? 'ሴ'
                        : mGender
                    }
                    disabled={
                      unit.churchMemberSyncFilter === 'women' ||
                      unit.churchMemberSyncFilter === 'women_ministry'
                    }
                    onChange={(e) => setMGender(e.target.value as 'ወ' | 'ሴ')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold disabled:bg-slate-100"
                  >
                    {unit.churchMemberSyncFilter !== 'women' &&
                      unit.churchMemberSyncFilter !== 'women_ministry' && (
                        <option value="ወ">ወንድ</option>
                      )}
                    <option value="ሴ">
                      {unit.churchMemberSyncFilter === 'women'
                        ? 'ሴት (የባል ሚስት)'
                        : 'ሴት'}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ዕድሜ</label>
                  <input
                    type="number"
                    min={0}
                    value={mAge}
                    onChange={(e) => setMAge(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{unit.roleColumnLabel}</label>
                <input
                  type="text"
                  list="deptRoleSuggestions"
                  value={mRole}
                  onChange={(e) => setMRole(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                />
                <datalist id="deptRoleSuggestions">
                  {unit.roleOptions.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ትምህርት / ደረጃ</label>
                  <input
                    type="text"
                    value={mEducation}
                    onChange={(e) => setMEducation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ስልክ ቁጥር</label>
                  <input
                    type="text"
                    value={mPhone}
                    onChange={(e) => setMPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ሁኔታ</label>
                <select
                  value={mStatus}
                  onChange={(e) => setMStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                >
                  {unitId === 'evangelism' ? (
                    <>
                      <option value="እየከፈለ ያለ">አባል — እየከፈለ ያለ</option>
                      <option value="ንቁ">አባል — በአገልግሎት ላይ (ንቁ)</option>
                      <option value="ሙሉ በሙሉ ያቋረጠ">አገልግሎቱን ሙሉ በሙሉ ያቋረጠ</option>
                      <option value="ሙሉ በሙሉ ያልተሳተፈ">በአገልግሎቱ ሙሉ በሙሉ ያልተሳተፈ</option>
                    </>
                  ) : (
                    <>
                      <option value="ንቁ">ንቁ</option>
                      <option value="በእረፍት">በእረፍት</option>
                      <option value="ተመራቂ">ተመራቂ</option>
                      <option value="ተጠናቋል">ተጠናቋል</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">የተመዘገበበት ቀን (ከሰኞ–እሁድ)</label>
                <DualDateInput value={mJoinDate} onChange={setMJoinDate} />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ማስታወሻ</label>
                <input
                  type="text"
                  value={mNotes}
                  onChange={(e) => setMNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsMemberModalOpen(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  ሰርዝ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-xl cursor-pointer"
                >
                  አስቀምጥ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activity Modal */}
      {isActivityModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingActivityId ? 'የአገልግሎት ተግባር አስተካክል' : 'አዲስ የአገልግሎት ተግባር መዝግብ'}
              </h3>
              <button
                type="button"
                onClick={() => setIsActivityModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveActivity} className="space-y-3 mt-4 text-xs">
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ቀንና ሰዓት *</label>
                  <DualDateInput required includeTime value={aDate} onChange={setADate} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ሁኔታ</label>
                  <select
                    value={aStatus}
                    onChange={(e) =>
                      setAStatus(e.target.value as 'ታቅዷል' | 'በሂደት ላይ' | 'ተጠናቋል')
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="ታቅዷል">ታቅዷል</option>
                    <option value="በሂደት ላይ">በሂደት ላይ</option>
                    <option value="ተጠናቋል">ተጠናቋል</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ርዕስ / ተግባር *</label>
                <input
                  type="text"
                  required
                  value={aTitle}
                  onChange={(e) => setATitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ምድብ</label>
                <input
                  type="text"
                  list="deptActivityCatSuggestions"
                  value={aCategory}
                  onChange={(e) => setACategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
                <datalist id="deptActivityCatSuggestions">
                  {unit.activityCategories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ቦታ / ቡድን</label>
                  <input
                    type="text"
                    value={aLocation}
                    onChange={(e) => setALocation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">የተሳታፊ ብዛት</label>
                  <input
                    type="number"
                    min={0}
                    value={aParticipants}
                    onChange={(e) => setAParticipants(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">አጭር ማብራሪያ</label>
                <textarea
                  rows={2}
                  value={aSummary}
                  onChange={(e) => setASummary(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-base sm:text-xs"
                />
              </div>

              {ws.plans.length > 0 && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-emerald-700" />
                      <span>ከዓመታዊ ዕቅድ ጋር አያይዝ (አማራጭ)</span>
                    </label>
                    {detectedActivityQuarter && (
                      <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold">
                        {getQuarterShortLabel(detectedActivityQuarter.quarter)} · {detectedActivityQuarter.ethMonthAm} (የ{detectedActivityQuarter.fiscalPlanYear} ዕቅድ)
                      </span>
                    )}
                  </div>
                  <select
                    value={aLinkedPlanId}
                    onChange={(e) =>
                      setALinkedPlanId(e.target.value ? Number(e.target.value) : '')
                    }
                    className="w-full px-3 py-2 border border-emerald-200 bg-white rounded-xl font-semibold text-base sm:text-xs"
                  >
                    <option value="">— ከዕቅድ ጋር አልተያያዘም —</option>
                    {ws.plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.task} (ዕቅድ: {p.yearPlan} {p.unit})
                      </option>
                    ))}
                  </select>
                  {aLinkedPlanId !== '' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end pt-1">
                      <div>
                        <label className="block font-bold text-emerald-900 mb-1">የተሰራው ብዛት</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={aLinkedQuantity}
                          onChange={(e) => setALinkedQuantity(e.target.value)}
                          className="w-full px-3 py-2 border border-emerald-200 bg-white rounded-xl font-bold text-base sm:text-xs"
                        />
                      </div>
                      <div className="text-[11px] text-emerald-900 bg-white/80 border border-emerald-200 rounded-xl px-2.5 py-2 leading-snug">
                        {aStatus === 'ተጠናቋል' ? (
                          <span>
                            በራሱ ወደ{' '}
                            <strong>
                              {getQuarterShortLabel(
                                detectedActivityQuarter?.quarter ?? 'q1',
                                'am',
                                detectedActivityQuarter?.fiscalPlanYear
                              )}
                            </strong>{' '}
                            →{' '}
                            <strong>
                              {getHalfYearLabel(
                                detectedActivityQuarter?.halfYear ?? 'h1',
                                'am',
                                detectedActivityQuarter?.fiscalPlanYear
                              )}
                            </strong>{' '}
                            → <strong>ዓመታዊ ክንውን</strong> ይገባል።
                          </span>
                        ) : (
                          <span>ሁኔታው &quot;ተጠናቋል&quot; ሲሆን በራሱ በክንውን ሪፖርቱ ላይ ይመዘገባል።</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsActivityModalOpen(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  ሰርዝ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-xl cursor-pointer"
                >
                  አስቀምጥ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Finance Modal */}
      {isFinanceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-6 border border-slate-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingFinanceId ? 'የሂሳብ መዝገብ አስተካክል' : 'አዲስ ገቢ / ወጪ መዝግብ'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFinanceModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveFinance} className="space-y-3 mt-4 text-xs">
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ቀንና ሰዓት *</label>
                  <DualDateInput required includeTime value={fDate} onChange={setFDate} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ዓይነት *</label>
                  <select
                    value={fType}
                    onChange={(e) => setFType(e.target.value as 'ገቢ' | 'ወጪ')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="ገቢ">ገቢ (Income)</option>
                    <option value="ወጪ">ወጪ (Expense)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">የሂሳብ ምድብ</label>
                {fType === 'ወጪ' && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {EXPENSE_ORDER_TYPES.filter((et) => et.key !== 'general_mixed').map((et) => (
                      <button
                        key={et.key}
                        type="button"
                        onClick={() => setFCategory(et.labelAm)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          fCategory === et.labelAm
                            ? 'bg-amber-600 text-white border-amber-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                        }`}
                      >
                        {et.labelAm}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  list="deptFinanceCatSuggestions"
                  value={fCategory}
                  onChange={(e) => setFCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                />
                <datalist id="deptFinanceCatSuggestions">
                  {unit.financeCategories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                  {EXPENSE_ORDER_TYPES.filter((et) => et.key !== 'general_mixed').map((et) => (
                    <option key={`exp_${et.key}`} value={et.labelAm} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">መግለጫ *</label>
                <input
                  type="text"
                  required
                  value={fDescription}
                  onChange={(e) => setFDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">መጠን (ብር) *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={fAmount}
                    onChange={(e) => setFAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ደረሰኝ ቁጥር</label>
                  <input
                    type="text"
                    value={fReceipt}
                    onChange={(e) => setFReceipt(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFinanceModalOpen(false)}
                  className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  ሰርዝ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-900 hover:bg-blue-800 rounded-xl cursor-pointer"
                >
                  መዝግብ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Department Expense Order Voucher Modal (All Departments) */}
      {isExpenseVoucherModalOpen && unitId !== 'bible_school' && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-slate-50 rounded-2xl max-w-6xl w-full border border-slate-200 shadow-2xl my-4 overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 sticky top-0 z-20">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {t(
                      `${getUnitLabel(unitId, unit.name)} — የክፍያ እና የወጪ ማዘዣ ቅጽ`,
                      `${getUnitLabel(unitId, unit.name)} — Payment & Expense Order Form`
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {t(
                      'ለመምህራን፣ ለዕቃ ግዥ፣ ለትራንስፖርት፣ ለውሎ አበል፣ ለመስተንግዶ፣ ለእጅ ኪራይ እና ለሌሎች ወጪዎች',
                      'For teacher payouts, goods purchase, transport, per diem, hospitality, labor hire, and other expenses'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExpenseVoucherModalOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 sm:p-5">
              <BibleSchoolPaymentFormPanel
                isBibleSchoolContext={false}
                defaultServiceSector={getUnitLabel(unitId, unit.name)}
                currentYear={currentYear}
                forms={ws.expenseOrderForms || []}
                churchMembers={churchMembers}
                externalSeed={deptExpenseVoucherSeed}
                onSaveForms={(next) =>
                  onUpdateDepartmentData(unitId, (prev) => ({
                    ...prev,
                    expenseOrderForms: next
                  }))
                }
                onAddFinanceEntry={(entry) =>
                  onUpdateDepartmentData(unitId, (prev) => ({
                    ...prev,
                    finances: [{ ...entry, id: generateUniqueId() }, ...(prev.finances || [])]
                  }))
                }
                onNavigateToFinanceLedger={() => setIsExpenseVoucherModalOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
