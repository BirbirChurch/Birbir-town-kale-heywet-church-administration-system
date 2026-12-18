import React, { useMemo, useRef, useState } from 'react';
import {
  Shield,
  KeyRound,
  Database,
  BarChart3,
  Users,
  Baby,
  GraduationCap,
  Wallet,
  ArrowUpRight,
  Search,
  Send,
  ShieldAlert,
  Mail,
  Bot,
  Megaphone,
  BookOpen,
  FolderOpen,
  LogIn,
  Crown,
  GitMerge
} from 'lucide-react';
import { AppData, ChurchMember, OrgUnitId, PageSettingsConfig } from '../types';
import { CHURCH_ORG_UNITS, createEmptyDepartmentWorkspaceData, DEFAULT_ORG_UNIT_PINS, getOrgUnitTheme } from '../constants/churchStructure';
import { DEFAULT_TELEGRAM_BOT_USERNAME } from '../constants/initialData';
import { countStudentsInData } from '../services/appwrite';
import { computeMemberAgeCohorts } from '../utils/chapelDemographics';
import { buildFamilyDirectory, findFamiliesByQuery } from '../utils/familyDirectory';
import { useLanguage } from '../context/LanguageContext';
import { ExportPhotoButton } from './ExportPhotoButton';
import { MasterWebUsageGuidePanel } from './MasterWebUsageGuidePanel';
import { GuideNavigationTarget } from '../constants/webUserGuides';
import {
  PageCustomNoteBanner,
  PageSettingField,
  PageSettingsControl,
  resolvePageSettings
} from './PageSettingsControl';
import { ActionMenuBar, ActionMenuItem } from './CompactMenuTabBar';
import { DuplicateChurchMembersModal } from './DuplicateChurchMembersModal';
import {
  detectDuplicateChurchMembers,
  loadDismissedDuplicateSignatures,
  saveDismissedDuplicateSignatures
} from '../utils/churchMemberDeduplicator';

const SUPER_ADMIN_SETTINGS_FIELDS: PageSettingField[] = [
  {
    key: 'showKpiCards',
    type: 'boolean',
    sectionAm: 'የገጹ ካርዶች እና መቆጣጠሪያዎች',
    sectionEn: 'Dashboard Panels & Visibility',
    labelAm: 'ዋና የቤተክርስቲያን አሃዞች (4 KPI Cards) አሳይ',
    labelEn: 'Show Church Key Figures Summary Cards',
    descriptionAm: 'በገጹ አናት ላይ የሚታዩትን የአባላት፣ የልጆች፣ የሰንበት ተማሪዎች እና የፋይናንስ ካርዶችን ያሳያል።',
    descriptionEn: 'Toggle the top summary cards for members, children, Sunday school, and finance.',
    defaultValue: true
  },
  {
    key: 'showFinanceSnapshotOnDashboard',
    type: 'boolean',
    sectionAm: 'የገጹ ካርዶች እና መቆጣጠሪያዎች',
    sectionEn: 'Dashboard Panels & Visibility',
    labelAm: 'በKPI ካርዶች ውስጥ የፋይናንስ ቀሪ ሂሳብ አሳይ',
    labelEn: 'Show Departments Finance Balance Card',
    descriptionAm: 'ጠቅላላ የገቢ፣ የወጪና የቀሪ ሂሳብ ካርዱን በዋናው ዳሽቦርድ ላይ ያሳያል።',
    descriptionEn: 'Display net finance balance card inside the executive summary strip.',
    defaultValue: true
  },
  {
    key: 'showSecurityBadgeOnDashboard',
    type: 'boolean',
    sectionAm: 'የገጹ ካርዶች እና መቆጣጠሪያዎች',
    sectionEn: 'Dashboard Panels & Visibility',
    labelAm: 'የብራውዘር ደህንነትና እገዳ ቁልፍ በአናት ላይ አሳይ',
    labelEn: 'Show Browser Security Button in Header',
    defaultValue: true
  },
  {
    key: 'showAllOrgUnitsTree',
    type: 'boolean',
    sectionAm: 'ሠንጠረዥ እና አቀራረብ',
    sectionEn: 'Structure Table & Layout',
    labelAm: 'የ17ቱ መምሪያዎች ሙሉ መዋቅር ሠንጠረዥ አሳይ',
    labelEn: 'Show Complete 17-Unit Structure Table',
    defaultValue: true
  },
  {
    key: 'showWebUsageGuide',
    type: 'boolean',
    sectionAm: 'ሠንጠረዥ እና አቀራረብ',
    sectionEn: 'Structure Table & Layout',
    labelAm: 'ሙሉ የዌብ አጠቃቀም መመሪያን በዋና አዲሚን ገጽ ላይ አሳይ',
    labelEn: 'Show Complete Web Usage Guide on Admin Home',
    defaultValue: true
  },
  {
    key: 'compactTables',
    type: 'boolean',
    sectionAm: 'ሠንጠረዥ እና አቀራረብ',
    sectionEn: 'Structure Table & Layout',
    labelAm: 'የሠንጠረዥ ረድፎችን በጥቅል (Compact) አሳይ',
    labelEn: 'Use Compact Table Spacing',
    defaultValue: false
  }
];

interface SuperAdminDashboardProps {
  appData: AppData;
  currentYear: string;
  onOpenUnit: (unitId: OrgUnitId) => void;
  onOpenPinManager: () => void;
  onOpenOverviewStats: () => void;
  onOpenSyncModal: () => void;
  onOpenPlanDispatcher?: () => void;
  onOpenSecurityMonitor?: () => void;
  onOpenCommunityHub?: (tab?: 'feed' | 'email' | 'telegram') => void;
  onOpenGuidelinesFolder?: () => void;
  onOpenFamilyDirectory?: (familyKey?: string) => void;
  onUpdateMember?: (member: ChurchMember) => void;
  onDeleteMember?: (id: number) => void;
  onResolveDuplicateMembers?: (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => void;
  pageSettings?: PageSettingsConfig;
  onUpdatePageSettings?: (next: PageSettingsConfig) => void;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  appData,
  currentYear,
  onOpenUnit,
  onOpenPinManager,
  onOpenOverviewStats,
  onOpenSyncModal,
  onOpenPlanDispatcher,
  onOpenSecurityMonitor,
  onOpenCommunityHub,
  onOpenGuidelinesFolder,
  onOpenFamilyDirectory,
  onUpdateMember: _onUpdateMember,
  onDeleteMember,
  onResolveDuplicateMembers,
  pageSettings,
  onUpdatePageSettings
}) => {
  const { t, unitName, unitDesc, chapelLabel } = useLanguage();
  const kpiSummaryRef = useRef<HTMLElement | null>(null);
  const orgTableRef = useRef<HTMLElement | null>(null);
  const guideSectionRef = useRef<HTMLDivElement | null>(null);
  const [unitSearch, setUnitSearch] = useState('');
  const [familyQuickSearch, setFamilyQuickSearch] = useState('');
  const [isDuplicatesModalOpen, setIsDuplicatesModalOpen] = useState(false);
  const [dismissedDuplicateSigs, setDismissedDuplicateSigs] = useState<Set<string>>(() =>
    loadDismissedDuplicateSignatures()
  );
  const resolvedSettings = useMemo(
    () => resolvePageSettings(SUPER_ADMIN_SETTINGS_FIELDS, pageSettings),
    [pageSettings]
  );
  const rowPad = resolvedSettings.compactTables ? 'py-2' : 'py-3';

  const handleGuideNavigate = (target: GuideNavigationTarget) => {
    if (target.kind === 'unit') {
      onOpenUnit(target.unitId);
      return;
    }
    if (target.kind === 'syncModal') {
      onOpenSyncModal();
      return;
    }
    if (target.kind === 'adminView') {
      if (target.view === 'adminOverview') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (target.view === 'pinManageTab') {
        onOpenPinManager();
      } else if (target.view === 'churchOverviewStatsTab') {
        onOpenOverviewStats();
      } else if (target.view === 'planDispatchTab' && onOpenPlanDispatcher) {
        onOpenPlanDispatcher();
      } else if (target.view === 'securityMonitorTab' && onOpenSecurityMonitor) {
        onOpenSecurityMonitor();
      } else if (target.view === 'communityHubTab' && onOpenCommunityHub) {
        onOpenCommunityHub('email');
      } else if (target.view === 'sectorGuidelinesFolderTab' && onOpenGuidelinesFolder) {
        onOpenGuidelinesFolder();
      } else if (target.view === 'familyDirectoryTab' && onOpenFamilyDirectory) {
        onOpenFamilyDirectory();
      }
    }
  };

  const churchMembers = appData.churchMembers || [];
  const churchChildren = appData.churchChildren || [];
  const duplicateReport = useMemo(
    () => detectDuplicateChurchMembers(churchMembers, dismissedDuplicateSigs),
    [churchMembers, dismissedDuplicateSigs]
  );
  const allFamilies = useMemo(
    () => buildFamilyDirectory(churchMembers, churchChildren, parseInt(currentYear, 10) || 2019),
    [churchMembers, churchChildren, currentYear]
  );
  const filteredQuickFamilies = useMemo(
    () => findFamiliesByQuery(allFamilies, familyQuickSearch, 'all'),
    [allFamilies, familyQuickSearch]
  );
  const totalSundayStudents = useMemo(() => countStudentsInData(appData), [appData]);
  const memberAgeCohorts = useMemo(
    () => computeMemberAgeCohorts(churchMembers, parseInt(currentYear, 10) || 2019),
    [churchMembers, currentYear]
  );
  const deptMap = appData.departmentData || {};
  const unitPins = appData.pins?.units || DEFAULT_ORG_UNIT_PINS;

  const aggregateFinance = useMemo(() => {
    let income = 0;
    let expense = 0;
    Object.values(deptMap).forEach((ws) => {
      (ws.finances || []).forEach((f) => {
        const amt = Number(f.amount) || 0;
        if (f.type === 'ገቢ') income += amt;
        else expense += amt;
      });
    });
    return { income, expense, balance: income - expense };
  }, [deptMap]);

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return CHURCH_ORG_UNITS;
    return CHURCH_ORG_UNITS.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        unitName(u.id, u.name).toLowerCase().includes(q) ||
        u.shortDesc.toLowerCase().includes(q) ||
        unitDesc(u.id, u.shortDesc).toLowerCase().includes(q)
    );
  }, [unitSearch, unitName, unitDesc]);

  return (
    <div className="space-y-6">
      {/* Super Admin Control Center Header */}
      <section className="bg-gradient-to-br from-white via-sky-50/60 to-indigo-50/50 border border-indigo-200/80 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-900 whitespace-nowrap">
              <Shield className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{t('የዋና አዲሚን መቆጣጠሪያ ማዕከል (Super Admin)', 'Super Admin Control Center')}</span>
            </div>
            <h2
              title={t(
                'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን — ሙሉ የመዋቅር መቆጣጠሪያ',
                'Birbir Town Kale Heywet Church — Complete Structure Control'
              )}
              className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight sm:whitespace-nowrap truncate"
            >
              {t(
                'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን — ሙሉ የመዋቅር መቆጣጠሪያ',
                'Birbir Town Kale Heywet Church — Complete Structure Control'
              )}
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed truncate">
              {t(
                'ሁሉንም የአጥቢያ ቤተ ክርስቲያን መምሪያዎች፣ 10ሩን ቻፕሎች፣ የሰንበት ትምህርት ቤት ክፍሎችን እና የሁሉንም መግቢያ ቁልፎች (PIN) ከአንድ ቦታ ያስተዳድሩ።',
                'Manage all church ministries, all 10 chapels, Sunday school classes, and all access PINs from one unified portal.'
              )}
            </p>
            <PageCustomNoteBanner note={resolvedSettings.customHeaderNote} />
          </div>

          {onUpdatePageSettings && (
            <div className="shrink-0">
              <PageSettingsControl
                pageKey="adminOverview"
                pageTitleAm="የዋና አዲሚን መቆጣጠሪያ ማዕከል"
                pageTitleEn="Super Admin Control Center"
                pageSubtitleAm="የዳሽቦርዱን ካርዶች፣ የደህንነት ቁልፍ እና የመዋቅር ሠንጠረዥ አቀራረብ ያስተካክሉ"
                pageSubtitleEn="Customize dashboard cards, security badge, and structure table display"
                fields={SUPER_ADMIN_SETTINGS_FIELDS}
                settings={resolvedSettings}
                onSaveSettings={onUpdatePageSettings}
              />
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-indigo-100/90">
          {(() => {
            const primaryItems: ActionMenuItem[] = [
              {
                id: 'pins',
                label: t('የሁሉም መግቢያ ቁልፎች (PINs)', 'All Access PINs'),
                icon: KeyRound,
                onClick: onOpenPinManager,
                buttonClass: 'bg-blue-900 hover:bg-blue-800 text-white'
              },
              ...(onOpenFamilyDirectory
                ? [
                    {
                      id: 'families',
                      label: t(`የቤተሰቦች መለያ ኮድ እና አባወራ (${allFamilies.length})`, `Families & Heads (${allFamilies.length})`),
                      icon: Users,
                      onClick: () => onOpenFamilyDirectory(),
                      buttonClass: 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-2xs'
                    }
                  ]
                : []),
              {
                id: 'stats',
                label: t('አጠቃላይ ማጠቃለያ ሠንጠረዥ', 'Full Summary Table'),
                icon: BarChart3,
                onClick: onOpenOverviewStats,
                buttonClass: 'border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-950'
              },
              ...(onOpenGuidelinesFolder
                ? [
                    {
                      id: 'constitution',
                      label: t('ሙሉ መተዳደሪያ ደንብ', 'Full Constitution'),
                      icon: FolderOpen,
                      onClick: onOpenGuidelinesFolder,
                      buttonClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shadow-2xs'
                    }
                  ]
                : [])
            ];

            const menuItems: ActionMenuItem[] = [
              ...(onOpenCommunityHub
                ? [
                    {
                      id: 'community',
                      label: t('ኢሜይል እና ቴሌግራም ቦት', 'Email & Telegram Bot'),
                      icon: Mail,
                      onClick: () => onOpenCommunityHub('email')
                    }
                  ]
                : []),
              ...(onOpenPlanDispatcher
                ? [
                    {
                      id: 'plan-dispatch',
                      label: t(`የ${currentYear} ዕቅድ መላኪያ`, `${currentYear} Plan Sender`),
                      icon: Send,
                      onClick: onOpenPlanDispatcher
                    }
                  ]
                : []),
              {
                id: 'duplicates',
                label: t('የተደራረበ አባል መለያ', 'Duplicate Member Checker'),
                icon: GitMerge,
                onClick: () => setIsDuplicatesModalOpen(true),
                badge: duplicateReport.totalGroups > 0 ? duplicateReport.totalGroups : undefined
              },
              {
                id: 'sync',
                label: t('ዳታቤዝ & JSON', 'Database & JSON'),
                icon: Database,
                onClick: onOpenSyncModal
              },
              ...(onOpenSecurityMonitor && resolvedSettings.showSecurityBadgeOnDashboard !== false
                ? [
                    {
                      id: 'security',
                      label: t('የብራውዘር እገዳና ደህንነት', 'Browser Security'),
                      icon: ShieldAlert,
                      onClick: onOpenSecurityMonitor,
                      badge: (appData.failedLoginAttempts?.length || 0) > 0 ? appData.failedLoginAttempts?.length : undefined
                    }
                  ]
                : []),
              {
                id: 'guide',
                label: t('የዌብ አጠቃቀም መመሪያ', 'Web Usage Guide'),
                icon: BookOpen,
                onClick: () => guideSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            ];

            return (
              <ActionMenuBar
                primaryItems={primaryItems}
                menuItems={menuItems}
                menuLabelAm="ተጨማሪ መቆጣጠሪያ"
                menuLabelEn="More Controls"
                menuButtonClass="bg-slate-900 hover:bg-slate-800 text-white border border-slate-800"
              />
            );
          })()}
        </div>
      </section>

      {/* Top KPIs */}
      {resolvedSettings.showKpiCards !== false && (
      <section ref={kpiSummaryRef} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-800">
            {t(`ዋና የቤተክርስቲያን አሃዞች ማጠቃለያ (${currentYear} ዓ/ም)`, `Church Key Figures Summary (${currentYear})`)}
          </h3>
          <ExportPhotoButton
            targetRef={kpiSummaryRef}
            fileName={`ዋና_የቤተክርስቲያን_አሃዞች_${currentYear}`}
            labelAm="በፎቶ (PNG)"
            labelEn="Photo (PNG)"
            variant="secondary"
            compact
          />
        </div>
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${resolvedSettings.showFinanceSnapshotOnDashboard !== false ? 'xl:grid-cols-4' : 'xl:grid-cols-3'} gap-4`}>
        <div className="bg-gradient-to-br from-blue-50/80 via-white to-white border border-blue-200 rounded-2xl p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-blue-950">
            <span>{t('የቤተክርስቲያን ዋና ቋት አባላት', 'Church Master Members')}</span>
            <div className="w-8 h-8 rounded-lg bg-blue-900 text-white flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-blue-950 tabular-nums">
            {churchMembers.length.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-700 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{t('ወጣቶች (15-29)', 'Youth 15-29')}: <strong className="text-blue-900">{memberAgeCohorts.youth15to29.toLocaleString()}</strong></span>
            <span className="text-slate-300">·</span>
            <span>{t('ጎልማሶች (30-59)', 'Adults 30-59')}: <strong className="text-emerald-800">{memberAgeCohorts.adults30to59.toLocaleString()}</strong></span>
            <span className="text-slate-300">·</span>
            <span>{t('አዛውንቶች (60+)', 'Seniors 60+')}: <strong className="text-purple-800">{memberAgeCohorts.seniors60Plus.toLocaleString()}</strong></span>
          </div>
          <div className="text-xs text-slate-600 pt-2 border-t border-blue-100 flex items-center justify-between gap-2">
            {duplicateReport.totalGroups > 0 ? (
              <button
                type="button"
                onClick={() => setIsDuplicatesModalOpen(true)}
                className="font-bold text-amber-800 hover:underline cursor-pointer tabular-nums text-left"
              >
                {t(
                  `የተደራረቡ ${duplicateReport.totalGroups} ቡድኖች ተገኝተዋል`,
                  `${duplicateReport.totalGroups} duplicate groups`
                )}
              </button>
            ) : (
              <span>{t('በ10 ቻፕሎች የተደራጁ', 'Organized in 10 chapels')}</span>
            )}
            <button
              type="button"
              onClick={() => onOpenUnit('office')}
              className="font-bold text-blue-800 hover:underline cursor-pointer shrink-0"
            >
              {t('ክፈት →', 'Open →')}
            </button>
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50/85 via-white to-white border border-amber-200 rounded-2xl p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-amber-950">
            <span>{t('የልጆች ቋት (0–14 ዓመት)', 'Children Registry (0–14)')}</span>
            <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0">
              <Baby className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-amber-950 tabular-nums">
            {churchChildren.length.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 pt-2 border-t border-amber-100 flex items-center justify-between">
            <span>{unitName('children_ministry')}</span>
            <button
              type="button"
              onClick={() => onOpenUnit('children_ministry')}
              className="font-bold text-amber-800 hover:underline cursor-pointer"
            >
              {t('ክፈት →', 'Open →')}
            </button>
          </div>
        </div>

        <div className="bg-gradient-to-br from-indigo-50/85 via-white to-white border border-indigo-200 rounded-2xl p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-indigo-950">
            <span>{t(`የሰንበት ት/ቤት ተማሪዎች (${currentYear})`, `Sunday School Students (${currentYear})`)}</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-700 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-indigo-950 tabular-nums">
            {totalSundayStudents.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 pt-2 border-t border-indigo-100 flex items-center justify-between">
            <span>{t('መምህራን፦', 'Teachers:')} {(appData.teachers || []).length}</span>
            <button
              type="button"
              onClick={() => onOpenUnit('children_ministry')}
              className="font-bold text-indigo-800 hover:underline cursor-pointer"
            >
              {t('ክፈት →', 'Open →')}
            </button>
          </div>
        </div>

        {resolvedSettings.showFinanceSnapshotOnDashboard !== false && (
        <div className="bg-gradient-to-br from-emerald-50/85 via-white to-white border border-emerald-200 rounded-2xl p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-extrabold text-emerald-950">
            <span>{t('የመምሪያዎች ፋይናንስ ቀሪ ሂሳብ', 'Departments Net Balance')}</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-emerald-950 tabular-nums">
            {aggregateFinance.balance.toLocaleString()} <span className="text-base font-bold text-emerald-700">{t('ብር', 'ETB')}</span>
          </div>
          <div className="text-xs text-slate-600 pt-2 border-t border-emerald-100 flex items-center justify-between tabular-nums">
            <span>{t('ገቢ', 'In')} {aggregateFinance.income.toLocaleString()} · {t('ወጪ', 'Out')} {aggregateFinance.expense.toLocaleString()}</span>
            <button
              type="button"
              onClick={() => onOpenUnit('admin_finance')}
              className="font-bold text-emerald-800 hover:underline cursor-pointer"
            >
              {t('ክፈት →', 'Open →')}
            </button>
          </div>
        </div>
        )}
        </div>
      </section>
      )}

      {/* Email & Telegram Bot Quick Control Strip */}
      {onOpenCommunityHub && (
        <section className="bg-slate-900 text-white border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300 whitespace-nowrap truncate">
              <Bot className="w-4 h-4 shrink-0" />
              <span>{t('የዌብ ተጠቃሚዎች ኢሜይል እና የቴሌግራም ቦት መቆጣጠሪያ', 'Email Subscription & Telegram Bot Hub')}</span>
            </div>
            <p className="text-xs text-slate-300 tabular-nums whitespace-nowrap truncate">
              {t('የተመዘገቡ ተቀባዮች፦', 'Registered Subscribers:')}{' '}
              <strong className="text-white">{(appData.notificationSubscribers || []).length}</strong> ·{' '}
              {t('የተለጠፉ ማስታወቂያዎች፦', 'Announcements:')}{' '}
              <strong className="text-white">{(appData.announcements || []).length}</strong>
              {` · @${(appData.telegramSettings?.botUsername || DEFAULT_TELEGRAM_BOT_USERNAME).replace(/^@/, '')}`}
            </p>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => onOpenCommunityHub('email')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>{t('ኢሜይል ማስገቢያ (Email)', 'Email Subscription')}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCommunityHub('telegram')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span>{t('የቴሌግራም ቦት (Bot)', 'Telegram Bot')}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCommunityHub('feed')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Megaphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{t('ማስታወቂያዎች እና መከታተያ', 'Announcements & Tracker')}</span>
            </button>
          </div>
        </section>
      )}

      {/* Complete Organizational Hierarchy Control Table */}
      {resolvedSettings.showAllOrgUnitsTree !== false && (
      <section ref={orgTableRef} className="bg-white border border-indigo-200/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-sky-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 sm:whitespace-nowrap truncate">
              {t(
                `የአጥቢያ ቤተ ክርስቲያን ሙሉ መዋቅር እና የመምሪያዎች መቆጣጠሪያ (${CHURCH_ORG_UNITS.length} ክፍሎች)`,
                `Full Church Structure & Departments Control (${CHURCH_ORG_UNITS.length} Units)`
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {t(
                'እያንዳንዱ ዘርፍ የራሱ የሆነ ራሱን የቻለ ገጽ እና የመግቢያ ቁልፍ (PIN) አለው፤ ዋና አዲሚን ሁሉንም መክፈትና ማስተዳደር ይችላል።',
                'Each department has its own independent page and PIN login; Super Admin can open and manage all units.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative print:hidden">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder={t('የክፍል ወይም የአገልግሎት ስም ፈልግ...', 'Search unit or ministry...')}
                className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 w-56 sm:w-64"
              />
            </div>
            <ExportPhotoButton
              targetRef={orgTableRef}
              fileName={`የቤተክርስቲያን_መዋቅር_መቆጣጠሪያ_${currentYear}`}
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
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold whitespace-nowrap">
                <th className="py-3 px-4 text-left">{t('የመዋቅር ክፍል / አገልግሎት', 'Organizational Unit')}</th>
                <th className="py-3 px-3 text-right">{t('አባላት / ተማሪዎች', 'Members / Students')}</th>
                <th className="py-3 px-3 text-right">{t('ተግባራት', 'Activities')}</th>
                <th className="py-3 px-3 text-right">{t('ዕቅዶች', 'Plans')}</th>
                <th className="py-3 px-3 text-right">{t('ቀሪ ሂሳብ (ብር)', 'Balance (ETB)')}</th>
                <th className="py-3 px-3 text-center">{t('መግቢያ PIN', 'Access PIN')}</th>
                <th className="py-3 px-4 text-right">{t('ገጽ', 'Page')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUnits.map((u) => {
                const ws = deptMap[u.id] || createEmptyDepartmentWorkspaceData();
                const indentPx = (u.level - 1) * 18;

                let primaryCount = ws.members.length;
                let extraNote = '';
                if (u.id === 'general_assembly') {
                  primaryCount = churchMembers.length;
                  extraNote = t('ከሁሉም የበላይ · አንቀጽ 20–21', 'Supreme Authority · Art. 20–21');
                } else if (u.id === 'auditor') {
                  primaryCount = (ws.leaders || []).length || ws.members.length;
                  extraNote = t(
                    'ከጠቅላላ ጉባኤ በታች · ገለልተኛ (2–3 አባላት · አንቀጽ 37)',
                    'Under General Assembly · Independent (2–3 Members · Art. 37)'
                  );
                } else if (u.id === 'office' || u.id === 'spiritual_council') {
                  extraNote = `${t('የቤተክርስቲያን ቋት', 'Church Registry')} (${churchMembers.length})`;
                } else if (u.id === 'children_ministry') {
                  primaryCount = churchChildren.length;
                  extraNote = `${t('ሰንበት ተማሪዎች', 'Sunday Students')} (${totalSundayStudents})`;
                } else if (u.id === 'youth_ministry') {
                  const subCount =
                    (ws.youthChoirMembers?.length || 0) +
                    (ws.youthWorshipLeaders?.length || 0) +
                    (ws.youthDiscipleshipMembers?.length || 0);
                  extraNote = `${t('ህብረቶችና ትምህርት', 'Choirs, Leaders & Discipleship')} (${subCount})`;
                } else if (u.id === 'love_compassion') {
                  const benList = ws.beneficiaryRecords || [];
                  const permCnt = benList.filter((b) => b.supportType === 'permanent').length;
                  const tempCnt = benList.filter((b) => b.supportType === 'temporary').length;
                  extraNote = `${t('ቋሚ ተረጂ', 'Permanent')} (${permCnt}) · ${t('ጊዜያዊ', 'Temporary')} (${tempCnt})`;
                } else if (u.id === 'evangelism') {
                  const misCnt = (ws.missionaryRecords || []).length;
                  extraNote = `${t('ሚሽነሪዎች', 'Missionaries')} (${misCnt})`;
                } else if (u.id === 'chapels_dept') {
                  primaryCount = (appData.chapels || []).length;
                  extraNote = `${t('10 ቻፕሎች', '10 Chapels')} · ${churchMembers.length} ${t('አባላት', 'members')}`;
                } else if (u.id === 'bible_school') {
                  const bsStudents = ws.bibleSchoolStudents || [];
                  const degCount = bsStudents.filter((s) => s.program === 'degree').length;
                  const dipCount = bsStudents.filter((s) => s.program === 'diploma').length;
                  const tCount = (ws.bibleSchoolTeachers || []).length;
                  if (bsStudents.length > 0) primaryCount = bsStudents.length;
                  extraNote = `${t('ድግሪ', 'Deg')} (${degCount}) · ${t('ድፕሎማ', 'Dip')} (${dipCount}) · ${t('መምህራን', 'Instructors')} (${tCount})`;
                }

                const finBal = ws.finances.reduce(
                  (acc, f) =>
                    acc + (f.type === 'ገቢ' ? Number(f.amount) || 0 : -(Number(f.amount) || 0)),
                  0
                );

                const pinValue =
                  u.id === 'children_ministry'
                    ? unitPins.children_ministry || appData.pins?.leader || u.defaultPin
                    : unitPins[u.id] || u.defaultPin;

                const uTheme = getOrgUnitTheme(u.id);
                return (
                  <tr
                    key={u.id}
                    className={`hover:bg-sky-50/70 transition-colors ${
                      u.level === 1 ? 'bg-amber-50/60' : u.level === 2 ? 'bg-indigo-50/35' : ''
                    }`}
                  >
                    <td className={`${rowPad} px-4`}>
                      <div style={{ paddingLeft: `${indentPx}px` }} className="flex items-start gap-2">
                        <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${uTheme.iconBg}`} />
                        <div>
                          <div className="font-bold text-slate-900 whitespace-nowrap">{unitName(u.id, u.name)}</div>
                          {extraNote && (
                            <div className={`text-[11px] font-semibold whitespace-nowrap ${uTheme.subtleText}`}>{extraNote}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={`${rowPad} px-3 text-right font-bold text-slate-900 tabular-nums`}>
                      {primaryCount.toLocaleString()}
                    </td>
                    <td className={`${rowPad} px-3 text-right text-slate-700 tabular-nums`}>
                      {ws.activities.length.toLocaleString()}
                    </td>
                    <td className={`${rowPad} px-3 text-right text-slate-700 tabular-nums`}>
                      {u.id === 'children_ministry'
                        ? (appData.plans || []).length.toLocaleString()
                        : u.id === 'chapels_dept'
                        ? (
                            ws.plans.length +
                            Object.values(ws.chapelPlans || {}).reduce(
                              (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
                              0
                            )
                          ).toLocaleString()
                        : ws.plans.length.toLocaleString()}
                    </td>
                    <td className={`${rowPad} px-3 text-right font-semibold tabular-nums text-slate-800`}>
                      {u.supportsFinance ? finBal.toLocaleString() : '—'}
                    </td>
                    <td className={`${rowPad} px-3 text-center font-mono font-bold text-slate-600 tabular-nums`}>
                      <div>{pinValue}</div>
                      {u.id === 'children_ministry' && (
                        <div className="text-[10px] font-sans font-bold text-emerald-700">
                          {t('አስተባባሪ:', 'Coordinator:')} <span className="font-mono">{appData.pins?.childrenCoordinator || '5679'}</span>
                        </div>
                      )}
                      {u.id === 'youth_ministry' && (
                        <div className="text-[10px] font-sans font-bold text-purple-700">
                          {t('አስተባባሪ:', 'Coordinator:')} <span className="font-mono">{appData.pins?.youthCoordinator || '3214'}</span>
                        </div>
                      )}
                    </td>
                    <td className={`${rowPad} px-4 text-right whitespace-nowrap`}>
                      <button
                        type="button"
                        onClick={() => onOpenUnit(u.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white transition cursor-pointer"
                      >
                        <span>{t('ገጽ ክፈት', 'Open Page')}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* Complete Local Church Constitution Card for Super Admin */}
      {onOpenGuidelinesFolder && (
        <section className="bg-gradient-to-r from-amber-50 via-white to-blue-50 border border-amber-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {t(
                    'የአንቀጽ 20–37፣ የገጽ 27 መዋቅር እና የ18ቱም ዘርፎች ሙሉ መተዳደሪያ ደንብ ማህደር',
                    'Articles 20–37, Page 27 Hierarchy & All 18 Sectors Bylaws Folder'
                  )}
                </span>
              </h3>
              <span className="text-xs font-extrabold text-amber-900 whitespace-nowrap">
                · {t('የሁሉም ዘርፎች ሙሉ መተዳደሪያ ደንብ', 'All Sectors Constitution')}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed max-w-3xl">
              {t(
                'ሁሉንም የአጥቢያ ቤተ ክርስቲያን መተዳደሪያ ደንብ አንቀጾች እና የየዘርፉን ተጠሪነት፣ ተግባራት፣ ውስጣዊ ደንቦች እና የአጠቃቀም መመሪያዎች በአንድ ቦታ ያንብቡ፣ ይፈልጉ ወይም ያትሙ።',
                'Read, search, export, or print the full church constitution and every department bylaw, accountability, mandate, and guide from one archive.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenGuidelinesFolder}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-amber-300 transition cursor-pointer shrink-0 self-start md:self-center shadow-xs whitespace-nowrap"
          >
            <FolderOpen className="w-4 h-4" />
            <span>{t('ሙሉ መተዳደሪያ ደንቡን ክፈት →', 'Open Full Constitution →')}</span>
          </button>
        </section>
      )}

      {/* Complete Families Head of Household & Family ID Directory (Super Admin Authorized View) */}
      {onOpenFamilyDirectory && (
        <section className="bg-white border border-emerald-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-emerald-100 bg-gradient-to-r from-emerald-50/80 via-white to-blue-50/50 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {t(
                      `የሁሉም ቤተሰቦች አባወራ እና የቤተሰብ መለያ ኮድ ዝርዝር (${filteredQuickFamilies.length} / ${allFamilies.length})`,
                      `All Families — Heads of Household & Family IDs (${filteredQuickFamilies.length} / ${allFamilies.length})`
                    )}
                  </span>
                </h3>
                <span className="text-xs font-extrabold text-emerald-900 whitespace-nowrap">
                  · {t('የዋና አዲሚን የቤተሰብ መቆጣጠሪያ', 'Super Admin Family Directory')}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {t(
                  'ማንኛውንም ቤተሰብ በመለያ ኮዱ በመግባት የቤተሰቡን መረጃ ማየት፣ ማስተካከል፣ ማረም (Edit) እና ማጥፋት ይችላሉ።',
                  'Enter any family by its ID code to view, adjust, correct, edit, or delete its household records.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={familyQuickSearch}
                  onChange={(e) => setFamilyQuickSearch(e.target.value)}
                  placeholder={t('መለያ ኮድ (0513) ወይም አባወራ ፈልግ...', 'Search Family ID or Head...')}
                  className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 w-64"
                />
              </div>
              <button
                type="button"
                onClick={() => onOpenFamilyDirectory()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-700 hover:bg-emerald-600 text-white transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t('ሙሉ የቤተሰብ ማስተካከያ ገጽ ክፈት →', 'Open Full Family Portal →')}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-700 font-extrabold">
                <tr>
                  <th className="py-2.5 px-3 text-left">#</th>
                  <th className="py-2.5 px-3 text-left">{t('የቤተሰብ መለያ ኮድ', 'Family ID Code')}</th>
                  <th className="py-2.5 px-3 text-left">{t('የቤተሰብ አባወራ', 'Head of Household')}</th>
                  <th className="py-2.5 px-3 text-left">{t('ቻፕል', 'Chapel')}</th>
                  <th className="py-2.5 px-3 text-center">{t('አባላት / ልጆች', 'Members / Children')}</th>
                  <th className="py-2.5 px-3 text-left">{t('ስልክ', 'Phone')}</th>
                  <th className="py-2.5 px-4 text-right">{t('በመለያ ግባ', 'Enter')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQuickFamilies.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      {t('ምንም ቤተሰብ አልተገኘም።', 'No matching families found.')}
                    </td>
                  </tr>
                ) : (
                  filteredQuickFamilies.map((fam, idx) => (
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
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenFamilyDirectory(fam.familyKey)}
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

      {/* Complete Web Usage Guide for All Pages & Workflows */}
      {resolvedSettings.showWebUsageGuide !== false && (
        <div ref={guideSectionRef}>
          <MasterWebUsageGuidePanel onNavigate={handleGuideNavigate} />
        </div>
      )}

      <DuplicateChurchMembersModal
        isOpen={isDuplicatesModalOpen}
        onClose={() => setIsDuplicatesModalOpen(false)}
        members={churchMembers}
        dismissedSignatures={dismissedDuplicateSigs}
        onDismissGroup={(sig) => {
          setDismissedDuplicateSigs((prev) => {
            const next = new Set(prev);
            next.add(sig);
            saveDismissedDuplicateSignatures(next);
            return next;
          });
        }}
        onRestoreDismissed={() => {
          const empty = new Set<string>();
          saveDismissedDuplicateSignatures(empty);
          setDismissedDuplicateSigs(empty);
        }}
        onResolveDuplicates={onResolveDuplicateMembers}
        onDeleteSingleMember={onDeleteMember}
      />
    </div>
  );
};
