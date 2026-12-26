import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { LazyErrorBoundary, lazyWithRetry } from './LazyBoundary';
import { ExportPhotoButton } from './ExportPhotoButton';
import { Church, Users, Baby, BarChart3, ArrowLeft, Send, Target, Sparkles, HeartHandshake, UserCheck, Download, Award, ShieldCheck, BellRing, CheckCircle2, Copy, RotateCcw, FileText } from 'lucide-react';
import {
  AnnualPlanItem,
  ChoirMember,
  ChurchChild,
  ChurchMember,
  DepartmentWorkspaceData,
  EvangelismOverdueAlert,
  MinistrySubmission,
  OrgUnitId,
  PageSettingsConfig,
  PageSettingsMap,
  PlanDispatchItem,
  Role,
  SpiritualMasterPlanSheetData,
  SpiritualMember,
  Student,
  Teacher
} from '../types';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { createEmptyDepartmentWorkspaceData } from '../constants/churchStructure';
import { computeChurchOverviewStatistics } from '../utils/churchOverviewStats';
import { computeChapelYouthWomenStats } from '../utils/chapelDemographics';
import { BulkAgeIncrementOptions, BulkAgeIncrementStats } from '../utils/ageUpdater';
import { NameScriptMode } from '../utils/amharicTransliterator';
import { useLanguage } from '../context/LanguageContext';
import { mapToOfficialChapel } from '../utils/amharicSearchAndChapel';
import { generateUniqueId } from '../utils/idGenerator';
import { syncChurchMemberToEvangelismRecords } from '../utils/memberMinistryProfile';
import {
  exportOverdueAlertToExcel,
  formatOverdueAlertSummaryText
} from '../utils/evangelismOverdueAlerts';
import { ChurchMasterTab } from './ChurchMasterTab';
import { ChurchChildrenTab } from './ChurchChildrenTab';
import { ChurchStatisticsDashboardTab } from './ChurchStatisticsDashboardTab';
import { MinistrySubmissionsPanel } from './MinistrySubmissionsPanel';
import { UnifiedPlanManager } from './UnifiedPlanManager';
import { ConsolidatedPlansMatrix } from './ConsolidatedPlansMatrix';
import { ChapelYouthRegistryTab, ChapelWomenRegistryTab } from './ChapelYouthWomenTabs';
import { ChapelLeadersTab } from './ChapelLeadersTab';
import { ChapelEvangelismPartnerRegistryPanel } from './ChapelEvangelismPartnerRegistryPanel';
import { syncPayingEvangelismToPartnerRecords } from '../utils/chapelEvangelismPartnerExport';
import { UnitLeadersRosterTab } from './UnitLeadersRosterTab';
import { SpiritualMasterNarrativesFooter } from './SpiritualMasterPlanSheet';
import { ChapelPerformanceAgreementPanel } from './ChapelPerformanceAgreementPanel';
import {
  annualPlansToMasterSheet,
  ensureChapelMasterAnnualPlans,
  exportSpiritualMasterPlanExcel,
  extractMasterCodeFromPlan,
  getFilledItemCountForSheet,
  recomputeSection1TotalsOnPlans
} from '../utils/spiritualMasterPlan';
import {
  PageCustomNoteBanner,
  PageSettingField,
  PageSettingsControl,
  resolvePageSettings
} from './PageSettingsControl';
import { PageUsageGuideBar } from './PageUsageGuideBar';
import { ChurchUnitCharterPanel } from './ChurchUnitCharterPanel';
import { CompactMenuTabBar, CompactMenuItem } from './CompactMenuTabBar';

const PlanSectorReceiverPanel = lazyWithRetry(() =>
  import('./PlanDispatchPanel').then((m) => ({ default: m.PlanSectorReceiverPanel }))
);

interface ChapelsHubPageProps {
  currentYear: string;
  ageReferenceYear?: number;
  currentUserRole: Role;
  chapelList: string[];
  classList: string[];
  studentsByClass: { [className: string]: Student[] };
  churchMembers: ChurchMember[];
  churchChildren: ChurchChild[];
  // Locked to a specific chapel when logged in as that chapel's leader
  lockedChapel?: string | null;
  onBatchAddMembers: (members: ChurchMember[], mode?: 'append' | 'replace' | 'refresh_merge', baselineYear?: number) => void;
  onAddMember: (member: Omit<ChurchMember, 'id'>) => ChurchMember | void;
  onUpdateMember: (member: ChurchMember) => void;
  onDeleteMember: (id: number) => void;
  onResolveDuplicateMembers?: (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => void;
  onClearChurchMembers: (chapelFilter?: string) => void;
  onAddChild: (c: Omit<ChurchChild, 'id'>) => void;
  onUpdateChild: (c: ChurchChild) => void;
  onDeleteChild: (id: number) => void;
  onClearChurchChildren: (chapelFilter?: string | string[]) => void;
  onBatchAddChildren: (children: Omit<ChurchChild, 'id'>[], mode?: 'append' | 'replace') => void;
  onEnrollToSundaySchool: (child: ChurchChild, targetClass: string) => void;
  onImportMissingStudentsToChurchChildren: (
    students: {
      name: string;
      gender: string;
      age: number | string;
      className: string;
      chapel?: string;
      phone?: string;
    }[]
  ) => void;
  onBulkIncrementAges?: (options: Omit<BulkAgeIncrementOptions, 'targetAcademicYear'>) => BulkAgeIncrementStats | null;
  onDeleteChapel?: (chapelName: string) => void;
  nameScriptMode?: NameScriptMode;
  onChangeNameScriptMode?: (mode: NameScriptMode) => void;
  onOpenTransliterator?: () => void;
  submissions?: MinistrySubmission[];
  onCreateSubmission?: (payload: Omit<MinistrySubmission, 'id' | 'status' | 'submittedAt'>) => void;
  onResubmitSubmission?: (id: number, updates: Partial<MinistrySubmission>) => void;
  onDeleteSubmission?: (id: number) => void;
  chapelPlansMap?: { [chapelName: string]: AnnualPlanItem[] };
  onUpdateChapelPlans?: (chapelName: string, plans: AnnualPlanItem[]) => void;
  departmentDataMap?: { [unitId: string]: DepartmentWorkspaceData };
  teachers?: Teacher[];
  choirMembers?: ChoirMember[];
  spiritualMembers?: SpiritualMember[];
  childrenPlans?: AnnualPlanItem[];
  planDispatches?: PlanDispatchItem[];
  onAcceptDispatch?: (dispatchId: number, mode: 'append' | 'replace') => void;
  onReturnDispatch?: (dispatchId: number, note: string) => void;
  onUpdateDepartmentData?: (
    unitId: OrgUnitId,
    updater: (prev: DepartmentWorkspaceData) => DepartmentWorkspaceData
  ) => void;
  pageSettingsMap?: PageSettingsMap;
  onUpdatePageSettings?: (pageKey: string, next: PageSettingsConfig) => void;
  navigationTrigger?: { nonce: number; subTab?: string; chapelName?: string } | null;
}

type ChapelTabId = 'overview_all' | 'stats' | 'members' | 'children' | 'youth' | 'women' | 'chapel_leaders' | 'evangelism_registry' | 'plans' | 'performance_agreement' | 'evangelism_alerts' | 'bylaws' | 'submissions';

export const ChapelsHubPage: React.FC<ChapelsHubPageProps> = ({
  currentYear,
  ageReferenceYear = 2017,
  currentUserRole,
  chapelList = DEFAULT_CHAPELS,
  classList,
  studentsByClass,
  churchMembers,
  churchChildren,
  lockedChapel,
  onBatchAddMembers,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onResolveDuplicateMembers,
  onClearChurchMembers,
  onAddChild,
  onUpdateChild,
  onDeleteChild,
  onClearChurchChildren,
  onBatchAddChildren,
  onEnrollToSundaySchool,
  onImportMissingStudentsToChurchChildren,
  onBulkIncrementAges,
  onDeleteChapel,
  nameScriptMode,
  onChangeNameScriptMode,
  onOpenTransliterator,
  submissions = [],
  onCreateSubmission,
  onResubmitSubmission,
  onDeleteSubmission,
  chapelPlansMap = {},
  onUpdateChapelPlans,
  departmentDataMap = {},
  teachers = [],
  choirMembers = [],
  spiritualMembers = [],
  childrenPlans = [],
  planDispatches = [],
  onAcceptDispatch,
  onReturnDispatch,
  onUpdateDepartmentData,
  pageSettingsMap,
  onUpdatePageSettings,
  navigationTrigger
}) => {
  const { t, unitName, chapelLabel } = useLanguage();
  const officialLockedChapel = lockedChapel ? mapToOfficialChapel(lockedChapel) : null;
  const [selectedChapel, setSelectedChapel] = useState<string | null>(officialLockedChapel);
  const effectiveChapelScope = officialLockedChapel || selectedChapel;
  const chapelPageKey = effectiveChapelScope ? `chapel:${effectiveChapelScope}` : 'chapelsHub';

  const chapelSettingsFields: PageSettingField[] = useMemo(() => {
    const isScoped = Boolean(effectiveChapelScope || officialLockedChapel);
    return [
      {
        key: 'defaultSubTab',
        type: 'select',
        sectionAm: 'የቻፕል ገጽ ነባሪ ክፍል',
        sectionEn: 'Default Starting Tab',
        labelAm: 'ገጹ ሲከፈት መጀመሪያ የሚታይ ክፍል',
        labelEn: 'Default Sub-Tab on Open',
        defaultValue: isScoped ? 'children' : 'overview_all',
        options: [
          ...(!isScoped
            ? [{ value: 'overview_all', labelAm: 'የ10ሩም ቻፕሎች ማውጫ', labelEn: 'All 10 Chapels Overview' }]
            : []),
          { value: 'children', labelAm: 'የልጆች ቋት (0–14)', labelEn: 'Children Registry (0–14)' },
          { value: 'youth', labelAm: 'የወጣቶች ቋት (15–29)', labelEn: 'Youth Registry (15–29)' },
          { value: 'women', labelAm: 'የሴቶች ቋት', labelEn: 'Women Registry' },
          { value: 'members', labelAm: 'የአባላት ቋት', labelEn: 'Members Registry' },
          { value: 'chapel_leaders', labelAm: 'የቻፕል መሪዎች (7 ክፍሎች)', labelEn: 'Chapel Leaders (7 Groups)' },
          { value: 'evangelism_registry', labelAm: 'የወንጌል አገልግሎት ቋት', labelEn: 'Gospel Partner Registry' },
          { value: 'stats', labelAm: 'ስታቲስቲክስ', labelEn: 'Statistics' },
          { value: 'plans', labelAm: 'ዕቅድና ክንውን', labelEn: 'Plans & Execution' },
          { value: 'performance_agreement', labelAm: 'የአገልጋዮች ግብ ስምምነት', labelEn: 'Servant Agreements' },
          { value: 'evangelism_alerts', labelAm: 'የወንጌል ክፍያ ማሳወቂያ', labelEn: 'Gospel Overdue Alerts' },
          { value: 'submissions', labelAm: 'ለመንፈሳዊ ዘርፍ መላኪያ', labelEn: 'Send to Spiritual Council' }
        ]
      },
      {
        key: 'showChapelPerformanceAgreement',
        type: 'boolean',
        sectionAm: 'የሚታዩ ገጾችና ስታቲስቲክስ',
        sectionEn: 'Tabs & Quick Statistics',
        labelAm: 'የአገልጋዮች ግብ ስምምነት (Performance Agreement) ክፍል አሳይ',
        labelEn: 'Show Servant Performance Agreement Tab',
        defaultValue: true
      },
      {
        key: 'showSpiritualParticipationStats',
        type: 'boolean',
        sectionAm: 'የሚታዩ ገጾችና ስታቲስቲክስ',
        sectionEn: 'Tabs & Quick Statistics',
        labelAm: 'የጥምቀት፣ የጌታ እራት እና የአስራት ተሳትፎ አጭር መግለጫ አናት ላይ አሳይ',
        labelEn: 'Show Baptism, Lord’s Supper & Tithe Participation Summary Strip',
        defaultValue: true
      },
      {
        key: 'compactTables',
        type: 'boolean',
        sectionAm: 'የገጽ አቀማመጥ',
        sectionEn: 'Table Layout',
        labelAm: 'የተጠጋጉ የሠንጠረዥ ረድፎች (Compact Rows)',
        labelEn: 'Use Compact Table Rows',
        defaultValue: false
      }
    ];
  }, [effectiveChapelScope, officialLockedChapel]);

  const resolvedSettings = useMemo(
    () => resolvePageSettings(chapelSettingsFields, pageSettingsMap?.[chapelPageKey]),
    [chapelSettingsFields, pageSettingsMap, chapelPageKey]
  );

  const [activeTab, setActiveTab] = useState<ChapelTabId>(() => {
    const def = pageSettingsMap?.[chapelPageKey]?.defaultSubTab as ChapelTabId | undefined;
    if (def && (!effectiveChapelScope || def !== 'overview_all')) return def;
    return officialLockedChapel ? 'children' : 'overview_all';
  });

  useEffect(() => {
    const def = pageSettingsMap?.[chapelPageKey]?.defaultSubTab as ChapelTabId | undefined;
    if (def) {
      if ((effectiveChapelScope || officialLockedChapel) && def === 'overview_all') {
        setActiveTab('children');
      } else {
        setActiveTab(def);
      }
    }
  }, [chapelPageKey, pageSettingsMap, effectiveChapelScope, officialLockedChapel]);

  useEffect(() => {
    if (activeTab === 'performance_agreement' && resolvedSettings.showChapelPerformanceAgreement === false) {
      setActiveTab(effectiveChapelScope ? 'children' : 'overview_all');
    }
  }, [activeTab, resolvedSettings.showChapelPerformanceAgreement, effectiveChapelScope]);

  useEffect(() => {
    if (!navigationTrigger?.nonce) return;
    if (navigationTrigger.chapelName && !officialLockedChapel) {
      setSelectedChapel(mapToOfficialChapel(navigationTrigger.chapelName));
    }
    if (navigationTrigger.subTab) {
      setActiveTab(navigationTrigger.subTab as ChapelTabId);
    }
  }, [
    navigationTrigger?.nonce,
    navigationTrigger?.subTab,
    navigationTrigger?.chapelName,
    officialLockedChapel
  ]);

  const spiritualSummary = useMemo(() => {
    const scoped = effectiveChapelScope
      ? churchMembers.filter((m) => mapToOfficialChapel(m.chapel || '') === effectiveChapelScope)
      : churchMembers;
    const total = scoped.length;
    const baptized = scoped.filter((m) => Boolean(m.isBaptized)).length;
    const lordsSupper = scoped.filter((m) => Boolean(m.takesLordsSupper)).length;
    const tithe = scoped.filter((m) => Boolean(m.paysTithe)).length;
    const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
    return { total, baptized, lordsSupper, tithe, baptizedPct: pct(baptized), supperPct: pct(lordsSupper), tithePct: pct(tithe) };
  }, [churchMembers, effectiveChapelScope]);

  const rowPad = resolvedSettings.compactTables ? 'py-1.5' : 'py-3';

  const chapelsWs = useMemo(
    () => departmentDataMap.chapels_dept || createEmptyDepartmentWorkspaceData(),
    [departmentDataMap]
  );

  const seededChapelPlans = useMemo(() => {
    if (!effectiveChapelScope) return [];
    return ensureChapelMasterAnnualPlans(
      chapelPlansMap[effectiveChapelScope] || [],
      currentYear,
      chapelLabel(effectiveChapelScope),
      chapelsWs.chapelMasterPlans?.[effectiveChapelScope]?.[currentYear]
    );
  }, [effectiveChapelScope, chapelPlansMap, currentYear, chapelLabel, chapelsWs.chapelMasterPlans]);

  const saveUnifiedChapelPlans = (targetChapel: string, nextPlans: AnnualPlanItem[]) => {
    if (onUpdateDepartmentData) {
      onUpdateDepartmentData('chapels_dept', (prev) => {
        const prevMasterMap = prev.chapelMasterPlans || {};
        const prevChapelYears = prevMasterMap[targetChapel] || {};
        const baseSheet = prevChapelYears[currentYear];
        const nextSheet = annualPlansToMasterSheet(nextPlans, currentYear, baseSheet, false);
        return {
          ...prev,
          chapelPlans: {
            ...(prev.chapelPlans || {}),
            [targetChapel]: nextPlans
          },
          chapelMasterPlans: {
            ...prevMasterMap,
            [targetChapel]: {
              ...prevChapelYears,
              [currentYear]: nextSheet
            }
          }
        };
      });
    } else {
      onUpdateChapelPlans?.(targetChapel, nextPlans);
    }
  };

  const saveChapelMasterSheetMeta = (
    targetChapel: string,
    nextSheet: SpiritualMasterPlanSheetData
  ) => {
    onUpdateDepartmentData?.('chapels_dept', (prev) => {
      const prevMasterMap = prev.chapelMasterPlans || {};
      const prevChapelYears = prevMasterMap[targetChapel] || {};
      return {
        ...prev,
        chapelMasterPlans: {
          ...prevMasterMap,
          [targetChapel]: {
            ...prevChapelYears,
            [currentYear]: nextSheet
          }
        }
      };
    });
  };

  const handleAutoFillSection1IntoUnified = (targetChapel: string) => {
    const matchingMembers = churchMembers.filter(
      (m) => mapToOfficialChapel(m.chapel || '') === targetChapel
    );
    const matchingChildren = churchChildren.filter(
      (c) => mapToOfficialChapel(c.chapel || '') === targetChapel
    );
    const youthCount = matchingMembers.filter(
      (m) =>
        m.isYouth ||
        (m.age !== undefined &&
          m.age !== '' &&
          Number(m.age) >= 15 &&
          Number(m.age) <= 35)
    ).length;
    const headCount = Math.max(0, matchingMembers.length - youthCount);
    const childCount = matchingChildren.length;

    const updated = seededChapelPlans.map((p) => {
      const code = extractMasterCodeFromPlan(p);
      if (code === '1.1') {
        return { ...p, yearPlan: headCount, q1Plan: headCount, q2Plan: 0, q3Plan: 0, q4Plan: 0 };
      }
      if (code === '1.2') {
        return { ...p, yearPlan: youthCount, q1Plan: youthCount, q2Plan: 0, q3Plan: 0, q4Plan: 0 };
      }
      if (code === '1.3') {
        return { ...p, yearPlan: childCount, q1Plan: childCount, q2Plan: 0, q3Plan: 0, q4Plan: 0 };
      }
      return p;
    });
    saveUnifiedChapelPlans(targetChapel, recomputeSection1TotalsOnPlans(updated, currentYear));
  };
  const allChapelLeaders = useMemo(() => chapelsWs.chapelLeaders || [], [chapelsWs.chapelLeaders]);
  const scopedChapelLeadersCount = useMemo(
    () =>
      effectiveChapelScope
        ? allChapelLeaders.filter((l) => l.chapel === effectiveChapelScope).length
        : allChapelLeaders.length,
    [allChapelLeaders, effectiveChapelScope]
  );
  const deptLeaders = useMemo(() => chapelsWs.leaders || [], [chapelsWs.leaders]);

  const overviewStats = useMemo(
    () =>
      computeChurchOverviewStatistics({
        currentYear,
        classList,
        studentsByClass,
        churchMembers,
        churchChildren,
        chapelList,
        scopedChapel: officialLockedChapel
      }),
    [currentYear, classList, studentsByClass, churchMembers, churchChildren, chapelList, officialLockedChapel]
  );

  const visibleChapelRows = useMemo(
    () => overviewStats.chapelRows.filter((r) => !r.isUnassignedBucket),
    [overviewStats.chapelRows]
  );

  const youthWomenByChapel = useMemo(
    () => computeChapelYouthWomenStats(churchMembers, chapelList, currentYear),
    [churchMembers, chapelList, currentYear]
  );

  const pendingChapelDispatches = useMemo(() => {
    return planDispatches.filter((d) => {
      if (d.targetUnitId !== 'chapels_dept' || d.status !== 'pending') return false;
      if (effectiveChapelScope) return d.targetChapel === effectiveChapelScope;
      return true;
    });
  }, [planDispatches, effectiveChapelScope]);

  const allOverdueAlerts = useMemo(
    () => departmentDataMap.evangelism?.evangelismOverdueAlerts || [],
    [departmentDataMap]
  );

  const scopedOverdueAlerts = useMemo(() => {
    return [...allOverdueAlerts]
      .filter((a) => {
        if (!effectiveChapelScope) return true;
        return mapToOfficialChapel(a.chapel || '') === effectiveChapelScope;
      })
      .sort((a, b) => (Date.parse(b.sentAt) || 0) - (Date.parse(a.sentAt) || 0));
  }, [allOverdueAlerts, effectiveChapelScope]);

  const activeOverdueAlerts = useMemo(
    () => scopedOverdueAlerts.filter((a) => a.status === 'active'),
    [scopedOverdueAlerts]
  );

  const totalActiveUnpaidCount = useMemo(
    () => activeOverdueAlerts.reduce((sum, a) => sum + (a.unpaidMembers?.length || 0), 0),
    [activeOverdueAlerts]
  );

  const activeUnpaidByChapel = useMemo(() => {
    const map = new Map<string, number>();
    allOverdueAlerts.forEach((a) => {
      if (a.status !== 'active') return;
      const official = mapToOfficialChapel(a.chapel || '');
      if (!official) return;
      map.set(official, (map.get(official) || 0) + (a.unpaidMembers?.length || 0));
    });
    return map;
  }, [allOverdueAlerts]);

  const evangelismPartnerRecords = useMemo(
    () => departmentDataMap.evangelism?.chapelEvangelismPartnerRecords || [],
    [departmentDataMap]
  );

  const evangelismPaymentRecords = useMemo(
    () => departmentDataMap.evangelism?.evangelismPaymentRecords || [],
    [departmentDataMap]
  );

  const evangelismDeptMembers = useMemo(
    () => departmentDataMap.evangelism?.members || [],
    [departmentDataMap]
  );

  const scopedPartnerCount = useMemo(() => {
    const merged = syncPayingEvangelismToPartnerRecords({
      year: currentYear,
      records: evangelismPartnerRecords,
      evangPaymentRecords: evangelismPaymentRecords,
      churchMembers,
      evangMembers: evangelismDeptMembers
    }).nextRecords;
    return merged.filter((r) => {
      if (String(r.year || currentYear) !== String(currentYear)) return false;
      if (effectiveChapelScope) {
        const recChapel = r.chapel ? mapToOfficialChapel(r.chapel) : '';
        return recChapel !== '' && recChapel === mapToOfficialChapel(effectiveChapelScope);
      }
      return true;
    }).length;
  }, [
    evangelismPartnerRecords,
    evangelismPaymentRecords,
    evangelismDeptMembers,
    churchMembers,
    currentYear,
    effectiveChapelScope
  ]);

  const [copiedAlertId, setCopiedAlertId] = useState<number | null>(null);

  const handleToggleResolveOverdueAlert = (alert: EvangelismOverdueAlert) => {
    if (!onUpdateDepartmentData) return;
    const nextStatus: 'active' | 'resolved' = alert.status === 'active' ? 'resolved' : 'active';
    onUpdateDepartmentData('evangelism', (prev) => ({
      ...prev,
      evangelismOverdueAlerts: (prev.evangelismOverdueAlerts || []).map((a) =>
        a.id === alert.id
          ? {
              ...a,
              status: nextStatus,
              resolvedAt: nextStatus === 'resolved' ? new Date().toISOString() : undefined
            }
          : a
      )
    }));
  };

  const handleCopyOverdueAlert = (alert: EvangelismOverdueAlert) => {
    const text = formatOverdueAlertSummaryText(alert);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedAlertId(alert.id);
    window.setTimeout(() => setCopiedAlertId((prev) => (prev === alert.id ? null : prev)), 2500);
  };

  const chapelsOverviewRef = useRef<HTMLElement>(null);

  return (
    <div className="space-y-5">
      {pendingChapelDispatches.length > 0 && activeTab !== 'plans' && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="text-xs font-extrabold text-amber-950 flex items-center gap-2">
            <Target className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {t(
                `ከማዕከል የተላከ ${pendingChapelDispatches.length} አዲስ የቻፕል ዕቅድ መቀበያ ውስጥ ይጠብቃል!`,
                `${pendingChapelDispatches.length} new dispatched chapel plan(s) waiting for acceptance!`
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('plans')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer"
          >
            {t('ዕቅዱን ክፈትና ተቀበል →', 'Open & Accept Plan →')}
          </button>
        </div>
      )}
      {activeOverdueAlerts.length > 0 && activeTab !== 'evangelism_alerts' && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="text-xs font-extrabold text-rose-950 flex items-center gap-2">
            <BellRing className="w-4 h-4 text-rose-700 shrink-0" />
            <span>
              {effectiveChapelScope
                ? t(
                    `የወንጌል አገልግሎት ማሳወቂያ፦ ${totalActiveUnpaidCount} አባላት ወርሃዊ ክፍያቸውን አልከፈሉም (${Array.from(new Set(activeOverdueAlerts.flatMap((a) => a.checkedMonthLabels))).join('፣ ')})`,
                    `Gospel Ministry Alert: ${totalActiveUnpaidCount} unpaid member(s) in ${chapelLabel(effectiveChapelScope)}.`
                  )
                : t(
                    `የወንጌል አገልግሎት ማሳወቂያ፦ በ${activeOverdueAlerts.length} ቻፕሎች ውስጥ ${totalActiveUnpaidCount} አባላት ወርሃዊ ክፍያቸውን አልከፈሉም።`,
                    `Gospel Ministry Alert: ${totalActiveUnpaidCount} unpaid member(s) across ${activeOverdueAlerts.length} chapel(s).`
                  )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('evangelism_alerts')}
            className="px-3.5 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            {t('ዝርዝሩን ክፈት →', 'Open Alert List →')}
          </button>
        </div>
      )}
      {/* Header & Chapel Selector */}
      <section className="bg-gradient-to-br from-amber-50/85 via-white to-sky-50/60 border border-amber-200/90 rounded-2xl p-5 sm:p-6 print:hidden shadow-xs space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-500 whitespace-nowrap overflow-x-auto">
              {unitName('elders_council')} / {unitName('spiritual_council')} /{' '}
              <span className="text-blue-900 font-bold">
                {unitName('chapels_dept')}
                {effectiveChapelScope ? ` / ${chapelLabel(effectiveChapelScope)}` : ''}
              </span>
            </div>
            <h2
              title={
                effectiveChapelScope
                  ? t(
                      `${effectiveChapelScope} — የአባላት፣ የልጆችና የቤተሰብ ገጽ`,
                      `${chapelLabel(effectiveChapelScope)} — Members, Children & Plans`
                    )
                  : t('የ10ሩም ቻፕሎች አገልግሎት ማዕከል', 'All 10 Chapels Ministry Hub')
              }
              className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2 min-w-0"
            >
              <Church className="w-5 h-5 text-blue-800 shrink-0" />
              <span className="sm:whitespace-nowrap truncate">
                {effectiveChapelScope
                  ? t(
                      `${effectiveChapelScope} — የአባላት፣ የልጆችና የቤተሰብ ገጽ`,
                      `${chapelLabel(effectiveChapelScope)} — Members, Children & Plans`
                    )
                  : t('የ10ሩም ቻፕሎች አገልግሎት ማዕከል', 'All 10 Chapels Ministry Hub')}
              </span>
            </h2>
            <p className="text-xs text-slate-600 truncate">
              {officialLockedChapel
                ? t(
                    `የ${officialLockedChapel} መረጃ ብቻ በልዩ መግቢያ ቁልፍ ተለይቶ ቀርቧል።`,
                    `Restricted to ${chapelLabel(officialLockedChapel)} data only.`
                  )
                : t(
                    'በሲስተሙ ውስጥ ያሉትን 10ሩም ቻፕሎች (ኤልሮኢ፣ ሻሎም፣ ቤቴል፣ ያህዌ፣ ኤዴን፣ አቤንኤዘር፣ ርኆቦት፣ ኤልሻዳይ፣ ሩሐማ፣ አዶናይ) በዚህ ስር ይከታተሉ።',
                    'Monitor and manage all 10 church chapels, plans, execution reports, members, and children under one hub.'
                  )}
            </p>
            <PageCustomNoteBanner note={resolvedSettings.customHeaderNote} />
            {resolvedSettings.showSpiritualParticipationStats !== false && spiritualSummary.total > 0 && (
              <div className="pt-1 flex items-center gap-3 text-[11px] font-bold tabular-nums overflow-x-auto whitespace-nowrap">
                <span className="text-blue-900 shrink-0">
                  {t('የተጠመቁ፦', 'Baptized:')} {spiritualSummary.baptized}/{spiritualSummary.total} ({spiritualSummary.baptizedPct}%)
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-emerald-900 shrink-0">
                  {t('የጌታ እራት፦', 'Lord’s Supper:')} {spiritualSummary.lordsSupper}/{spiritualSummary.total} ({spiritualSummary.supperPct}%)
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-amber-900 shrink-0">
                  {t('አስራት፦', 'Tithe:')} {spiritualSummary.tithe}/{spiritualSummary.total} ({spiritualSummary.tithePct}%)
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!officialLockedChapel && effectiveChapelScope && (
              <button
                type="button"
                onClick={() => {
                  setSelectedChapel(null);
                  setActiveTab('overview_all');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>{t('ወደ 10ሩም ቻፕሎች ማውጫ ተመለስ', 'Back to All 10 Chapels')}</span>
              </button>
            )}
            {onUpdatePageSettings && (
              <PageSettingsControl
                pageKey={chapelPageKey}
                pageTitleAm={
                  effectiveChapelScope
                    ? `የ${chapelLabel(effectiveChapelScope)} ገጽ ማስተካከያ`
                    : 'የ10ሩም ቻፕሎች ማዕከል ማስተካከያ'
                }
                pageTitleEn={
                  effectiveChapelScope
                    ? `${chapelLabel(effectiveChapelScope)} Settings`
                    : 'All 10 Chapels Hub Settings'
                }
                pageSubtitleAm="ለዚህ ቻፕል / ማዕከል የራሱን ነባሪ ክፍል፣ የግብ ስምምነት ዕይታ እና መንፈሳዊ ተሳትፎ መግለጫ ያስተካክሉ"
                pageSubtitleEn="Customize default view, performance agreement tab & spiritual stats strip for this chapel"
                fields={chapelSettingsFields}
                settings={resolvedSettings}
                onSaveSettings={(next) => onUpdatePageSettings(chapelPageKey, next)}
              />
            )}
          </div>
        </div>

        {/* Horizontal Navigation Strip + More Menu */}
        <div className="pt-3 border-t border-amber-100/90">
          {(() => {
            const chapelMenuItems: CompactMenuItem[] = [
              ...(!officialLockedChapel
                ? [{ id: 'overview_all', label: t('ሁሉም 10ሩ ቻፕሎች', 'All 10 Chapels'), icon: Church }]
                : []),
              {
                id: 'children',
                label: effectiveChapelScope
                  ? t(`የ${effectiveChapelScope} ልጆች ቋት`, `${chapelLabel(effectiveChapelScope)} Children`)
                  : t('የቻፕሎች ልጆች ቋት', 'Chapels Children Registry'),
                icon: Baby
              },
              {
                id: 'youth',
                label: effectiveChapelScope
                  ? t(`የ${effectiveChapelScope} ወጣቶች ቋት`, `${chapelLabel(effectiveChapelScope)} Youth`)
                  : t('የቻፕሎች ወጣቶች ቋት', 'Chapels Youth Registry'),
                icon: Sparkles
              },
              {
                id: 'women',
                label: effectiveChapelScope
                  ? t(`የ${effectiveChapelScope} ሴቶች ቋት`, `${chapelLabel(effectiveChapelScope)} Women`)
                  : t('የቻፕሎች ሴቶች ቋት', 'Chapels Women Registry'),
                icon: HeartHandshake
              },
              {
                id: 'members',
                label: effectiveChapelScope
                  ? t(`የ${effectiveChapelScope} አባላት ቋት`, `${chapelLabel(effectiveChapelScope)} Members`)
                  : t('የቻፕሎች አባላት ቋት', 'Chapels Members Registry'),
                icon: Users
              },
              {
                id: 'chapel_leaders',
                label: effectiveChapelScope
                  ? t(
                      `የ${effectiveChapelScope} መሪዎች (7 ክፍሎች · ${scopedChapelLeadersCount})`,
                      `${chapelLabel(effectiveChapelScope)} Leaders (${scopedChapelLeadersCount})`
                    )
                  : t(
                      `የቻፕሎች መሪዎች (7ቱ ክፍሎች · ${scopedChapelLeadersCount})`,
                      `Chapel Leaders (7 Groups · ${scopedChapelLeadersCount})`
                    ),
                icon: UserCheck
              },
              {
                id: 'stats',
                label: effectiveChapelScope
                  ? t(`የ${effectiveChapelScope} ስታቲስቲክስ`, `${chapelLabel(effectiveChapelScope)} Statistics`)
                  : t('የቻፕሎች ስታቲስቲክስ', 'Chapels Statistics'),
                icon: BarChart3
              },
              {
                id: 'plans',
                label: effectiveChapelScope
                  ? t(`የ${effectiveChapelScope} ዕቅድና ክንውን`, `${chapelLabel(effectiveChapelScope)} Plans & Execution`)
                  : t('ዕቅድና ክንውን (የ10ሩም ቻፕሎች)', 'Plans & Execution (10 Chapels)'),
                icon: Target,
                badge: pendingChapelDispatches.length > 0 ? pendingChapelDispatches.length : undefined,
                badgeHighlight: pendingChapelDispatches.length > 0
              },
              ...(resolvedSettings.showChapelPerformanceAgreement !== false
                ? [
                    {
                      id: 'performance_agreement',
                      label: effectiveChapelScope
                        ? t(
                            `የ${effectiveChapelScope} አገልጋዮች ግብ ስምምነት`,
                            `${chapelLabel(effectiveChapelScope)} Performance Agreement`
                          )
                        : t(
                            `የአገልጋዮች ግብ ስምምነት (${chapelList.length} ቻፕሎች)`,
                            `Servant Agreements (${chapelList.length} Chapels)`
                          ),
                      icon: Award
                    }
                  ]
                : []),
              {
                id: 'evangelism_registry',
                label: effectiveChapelScope
                  ? t(`የ${effectiveChapelScope} የወንጌል አገልግሎት ቋት`, `${chapelLabel(effectiveChapelScope)} Gospel Registry`)
                  : t('የወንጌል አገልግሎት ቋት', 'Gospel Partner Registry'),
                icon: FileText,
                badge: scopedPartnerCount > 0 ? scopedPartnerCount : undefined
              },
              {
                id: 'evangelism_alerts',
                label: t('የወንጌል ክፍያ ማሳወቂያ', 'Gospel Payment Alerts'),
                icon: BellRing,
                badge: totalActiveUnpaidCount > 0 ? totalActiveUnpaidCount : undefined,
                badgeHighlight: totalActiveUnpaidCount > 0
              },
              { id: 'bylaws', label: t('መተዳደሪያ ደንብ እና መመሪያ', 'Bylaws & Guide'), icon: ShieldCheck },
              { id: 'submissions', label: t('ለመንፈሳዊ ዘርፍ መላኪያ', 'Send to Spiritual Council'), icon: Send }
            ];

            return (
              <CompactMenuTabBar
                items={chapelMenuItems}
                activeId={activeTab}
                onSelect={(id) => setActiveTab(id as typeof activeTab)}
                maxInline={5}
                activeButtonClass="bg-blue-900 text-white shadow-xs"
                inactiveButtonClass="bg-white/95 border border-slate-200 text-slate-700 hover:bg-slate-100"
              />
            );
          })()}
        </div>
      </section>

      <PageUsageGuideBar
        pageKey="chapels_dept"
        contextualNoteAm={
          effectiveChapelScope
            ? `አሁን የሚታየው የ${chapelLabel(effectiveChapelScope)} ቻፕል ብቻ መረጃ ነው።`
            : 'አሁን የ10ሩም ቻፕሎች አጠቃላይ እይታ ላይ ነዎት፤ አንድን ቻፕል ለብቻው ለማስተዳደር ከታች ስሙን ይጫኑ።'
        }
        contextualNoteEn={
          effectiveChapelScope
            ? `Currently scoped to ${chapelLabel(effectiveChapelScope)} Chapel only.`
            : 'Viewing all 10 chapels together. Click any chapel card below to manage its dedicated workspace.'
        }
      />

      {/* Directory Grid of all 10 Chapels */}
      {activeTab === 'overview_all' && !officialLockedChapel && (
        <section ref={chapelsOverviewRef} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {t('የ10ሩም ቻፕሎች የቤተሰብ፣ የአባላት እና የልጆች (0–14) ማውጫ', 'Directory of All 10 Chapels: Households, Members & Children (0–14)')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  'የአንድን ቻፕል አባላት፣ ልጆች፣ ስታቲስቲክስ ወይም ዕቅድና ክንውን ለብቻው ለማየት ከቻፕሉ ስም ላይ ይጫኑ',
                  'Select Members, Children, Statistics, or Plans & Execution for any chapel'
                )}
              </p>
            </div>
            <div className="print:hidden shrink-0">
              <ExportPhotoButton
                targetRef={chapelsOverviewRef}
                fileName={`የ10ሩም_ቻፕሎች_ማውጫ_${currentYear}`}
                variant="secondary"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-4 text-left">{t('ተ.ቁ', '#')}</th>
                  <th className="py-3 px-4 text-left">{t('የቻፕል ስም', 'Chapel Name')}</th>
                  <th className="py-3 px-3 text-right">{t('ጠቅላላ ቤተሰብ', 'Households')}</th>
                  <th className="py-3 px-3 text-right">{t('አባላት (ወ/ሴ/ድምር)', 'Members (M/F/Total)')}</th>
                  <th className="py-3 px-3 text-right">{t('ልጆች 0–14', 'Children 0–14')}</th>
                  <th className="py-3 px-3 text-right">{t('ወጣቶች 15–29', 'Youth 15–29')}</th>
                  <th className="py-3 px-3 text-right">{t('ሴቶች (ባለትዳር / አባወራ)', 'Women (Married / Head)')}</th>
                  <th className="py-3 px-4 text-right">{t('ቻፕሉን ክፈት', 'Open Chapel')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleChapelRows.map((row, idx) => {
                  const yw = youthWomenByChapel.get(row.chapelName);
                  const unpaidCount = activeUnpaidByChapel.get(mapToOfficialChapel(row.chapelName)) || 0;
                  return (
                    <tr key={row.chapelName} className="hover:bg-slate-50/70">
                      <td className={`${rowPad} px-4 text-slate-500 tabular-nums`}>{idx + 1}</td>
                      <td className={`${rowPad} px-4 font-extrabold text-slate-900`}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{chapelLabel(row.chapelName)}</span>
                          {unpaidCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedChapel(row.chapelName);
                                setActiveTab('evangelism_alerts');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-800 text-[10px] font-extrabold cursor-pointer tabular-nums"
                              title={t('ያልከፈሉ የወንጌል አባላትን ዝርዝር ክፈት', 'View unpaid Gospel members')}
                            >
                              <BellRing className="w-3 h-3" />
                              {t(`ያልከፈሉ ${unpaidCount}`, `Unpaid ${unpaidCount}`)}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className={`${rowPad} px-3 text-right font-bold text-slate-800 tabular-nums`}>
                        {row.totalHouseholds.toLocaleString()}
                      </td>
                      <td className={`${rowPad} px-3 text-right tabular-nums text-slate-700`}>
                        {t('ወ', 'M')} {row.members.male} · {t('ሴ', 'F')} {row.members.female} ·{' '}
                        <strong className="text-slate-900">{row.members.total}</strong>
                      </td>
                      <td className={`${rowPad} px-3 text-right tabular-nums text-slate-700`}>
                        {t('ወ', 'M')} {row.children.male} · {t('ሴ', 'F')} {row.children.female} ·{' '}
                        <strong className="text-slate-900">{row.children.total}</strong>
                      </td>
                      <td className={`${rowPad} px-3 text-right tabular-nums text-slate-700`}>
                        {t('ወ', 'M')} {yw?.youthMale ?? 0} · {t('ሴ', 'F')} {yw?.youthFemale ?? 0} ·{' '}
                        <strong className="text-blue-900">{yw?.youthTotal ?? 0}</strong>
                      </td>
                      <td className={`${rowPad} px-3 text-right tabular-nums text-slate-700 whitespace-nowrap`}>
                        <span className="text-rose-800 font-bold">{yw?.womenMarried ?? 0}</span> /{' '}
                        <span className="text-purple-800 font-bold">{yw?.womenFemaleHead ?? 0}</span>
                      </td>
                      <td className={`${rowPad} px-4 text-right whitespace-nowrap`}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapel(row.chapelName);
                              setActiveTab('children');
                            }}
                            className="text-xs font-bold text-amber-800 hover:underline cursor-pointer"
                          >
                            {t('ልጆች', 'Children')}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapel(row.chapelName);
                              setActiveTab('youth');
                            }}
                            className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                          >
                            {t('ወጣቶች', 'Youth')}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapel(row.chapelName);
                              setActiveTab('women');
                            }}
                            className="text-xs font-bold text-rose-800 hover:underline cursor-pointer"
                          >
                            {t('ሴቶች', 'Women')}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapel(row.chapelName);
                              setActiveTab('members');
                            }}
                            className="text-xs font-bold text-slate-700 hover:underline cursor-pointer"
                          >
                            {t('አባላት', 'Members')}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapel(row.chapelName);
                              setActiveTab('chapel_leaders');
                            }}
                            className="text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
                          >
                            {t('መሪዎች', 'Leaders')}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapel(row.chapelName);
                              setActiveTab('plans');
                            }}
                            className="text-xs font-bold text-indigo-800 hover:underline cursor-pointer"
                          >
                            {t('ዕቅድና ክንውን', 'Plans')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'children' && (
        <ChurchChildrenTab
          currentYear={currentYear}
          ageReferenceYear={ageReferenceYear}
          classList={classList}
          churchChildren={churchChildren}
          churchMembers={churchMembers}
          chapelList={chapelList}
          studentsByClass={studentsByClass}
          onAddChild={onAddChild}
          onAddChurchMember={onAddMember}
          onUpdateChild={onUpdateChild}
          onDeleteChild={onDeleteChild}
          onClearChurchChildren={onClearChurchChildren}
          onBatchAddChildren={onBatchAddChildren}
          onEnrollToSundaySchool={onEnrollToSundaySchool}
          onImportMissingStudentsToChurchChildren={onImportMissingStudentsToChurchChildren}
          onBulkIncrementAges={!effectiveChapelScope ? onBulkIncrementAges : undefined}
          currentUserRole={currentUserRole}
          loggedInChapel={effectiveChapelScope}
          onDeleteChapel={onDeleteChapel}
          nameScriptMode={nameScriptMode}
          onChangeNameScriptMode={onChangeNameScriptMode}
          onOpenTransliterator={onOpenTransliterator}
        />
      )}

      {activeTab === 'youth' && (
        <ChapelYouthRegistryTab
          currentYear={currentYear}
          churchMembers={churchMembers}
          chapelList={chapelList}
          loggedInChapel={effectiveChapelScope}
          currentUserRole={currentUserRole}
          onAddMember={onAddMember}
          onUpdateMember={onUpdateMember}
          onDeleteMember={onDeleteMember}
          nameScriptMode={nameScriptMode}
        />
      )}

      {activeTab === 'women' && (
        <ChapelWomenRegistryTab
          currentYear={currentYear}
          churchMembers={churchMembers}
          chapelList={chapelList}
          loggedInChapel={effectiveChapelScope}
          currentUserRole={currentUserRole}
          onAddMember={onAddMember}
          onUpdateMember={onUpdateMember}
          onDeleteMember={onDeleteMember}
          nameScriptMode={nameScriptMode}
        />
      )}

      {activeTab === 'members' && (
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
            onUpdateDepartmentData?.('evangelism', (prev) => ({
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
          onClearChurchMembers={() => onClearChurchMembers(effectiveChapelScope || undefined)}
          onClearChurchChildren={() => onClearChurchChildren(effectiveChapelScope || undefined)}
          onExtractChildrenToChildrenTab={onBatchAddChildren}
          onBulkIncrementAges={!effectiveChapelScope ? onBulkIncrementAges : undefined}
          currentUserRole={currentUserRole}
          loggedInChapel={effectiveChapelScope}
          nameScriptMode={nameScriptMode}
          onChangeNameScriptMode={onChangeNameScriptMode}
          onOpenTransliterator={onOpenTransliterator}
        />
      )}

      {activeTab === 'chapel_leaders' && (
        <div className="space-y-6">
          <ChapelLeadersTab
            currentYear={currentYear}
            chapelList={chapelList}
            scopedChapel={effectiveChapelScope}
            chapelLeaders={allChapelLeaders}
            churchMembers={churchMembers}
            onSaveChapelLeaders={(nextChapelLeaders) =>
              onUpdateDepartmentData?.('chapels_dept', (prev) => ({
                ...prev,
                chapelLeaders: nextChapelLeaders
              }))
            }
          />
          {!effectiveChapelScope && (
            <UnitLeadersRosterTab
              unitTitle={t(
                'የ10ሩም ቻፕሎች አገልግሎት ዘርፍ አጠቃላይ አመራር ኮሚቴ',
                'Chapels Department Overall Leadership Committee'
              )}
              currentYear={currentYear}
              leaders={deptLeaders}
              churchMembers={churchMembers}
              onSaveLeaders={(nextLeaders) =>
                onUpdateDepartmentData?.('chapels_dept', (prev) => ({
                  ...prev,
                  leaders: nextLeaders
                }))
              }
            />
          )}
        </div>
      )}

      {activeTab === 'stats' && (
        <ChurchStatisticsDashboardTab
          currentYear={currentYear}
          classList={classList}
          studentsByClass={studentsByClass}
          churchMembers={churchMembers}
          churchChildren={churchChildren}
          chapelList={chapelList}
          loggedInChapel={effectiveChapelScope}
          departmentDataMap={departmentDataMap}
          childrenPlans={childrenPlans}
          submissions={submissions}
          planDispatches={planDispatches}
          pageSettings={pageSettingsMap?.[`${chapelPageKey}:stats`]}
          onUpdatePageSettings={
            onUpdatePageSettings
              ? (next) => onUpdatePageSettings(`${chapelPageKey}:stats`, next)
              : undefined
          }
        />
      )}

      {activeTab === 'plans' && (
        effectiveChapelScope ? (
          <UnifiedPlanManager
            unitId="chapels_dept"
            unitName={unitName('chapels_dept')}
            currentYear={currentYear}
            plans={seededChapelPlans}
            chapelName={effectiveChapelScope}
            onSavePlans={(nextPlans) => saveUnifiedChapelPlans(effectiveChapelScope, nextPlans)}
            onMasterSheetImported={(importedSheet) => {
              const existingMeta = chapelsWs.chapelMasterPlans?.[effectiveChapelScope]?.[currentYear];
              saveChapelMasterSheetMeta(effectiveChapelScope, {
                ...importedSheet,
                narratives: importedSheet.narratives,
                signOff: importedSheet.signOff?.reporterName ? importedSheet.signOff : existingMeta?.signOff || importedSheet.signOff
              });
            }}
            onSendToSpiritual={onCreateSubmission}
            planDispatches={planDispatches}
            onAcceptDispatch={onAcceptDispatch}
            onReturnDispatch={onReturnDispatch}
            extraHeaderActions={
              <>
                {churchMembers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleAutoFillSection1IntoUnified(effectiveChapelScope)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('1.1–1.4 ከመረጃ ቋት ሙላ', 'Fill 1.1–1.4 from Registry')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const sheet = annualPlansToMasterSheet(
                      seededChapelPlans,
                      currentYear,
                      chapelsWs.chapelMasterPlans?.[effectiveChapelScope]?.[currentYear],
                      false
                    );
                    exportSpiritualMasterPlanExcel({
                      year: currentYear,
                      sheet,
                      subtitleLabel: chapelLabel(effectiveChapelScope),
                      fileName: `የመንፈሳዊ_ዘርፍ_ዕቅድ_${chapelLabel(effectiveChapelScope)}_${currentYear}.xlsx`
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-sky-800 hover:bg-sky-700 text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('የ2019 ቋሚ Excel ቅጽ አውርድ', 'Download 2019 Excel Form')}</span>
                </button>
              </>
            }
            footerSlot={
              <SpiritualMasterNarrativesFooter
                currentYear={currentYear}
                sheetData={chapelsWs.chapelMasterPlans?.[effectiveChapelScope]?.[currentYear]}
                onSaveSheet={(nextSheet) => saveChapelMasterSheetMeta(effectiveChapelScope, nextSheet)}
              />
            }
          />
        ) : (
          <div className="space-y-5">
            {onAcceptDispatch && (
              <LazyErrorBoundary compact>
              <Suspense fallback={null}>
                <PlanSectorReceiverPanel
                  unitId="chapels_dept"
                  unitName={unitName('chapels_dept')}
                  currentYear={currentYear}
                  dispatches={planDispatches}
                  onAcceptDispatch={onAcceptDispatch}
                  onReturnDispatch={onReturnDispatch}
                />
              </Suspense>
              </LazyErrorBoundary>
            )}
            <section className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {t('የአንድ ቻፕል ዕቅድና ክንውን ለመክፈት/ለመሙላት ከታች ይምረጡ', 'Select a Chapel to Prepare or Edit Plans & Execution')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {t(
                      'እያንዳንዱ ቻፕል የ2019 መንፈሳዊ ዘርፍ ቋሚ ዕቅድ ቅጽን መሙላት እና በExcel መቀበል/መላክ ይችላል።',
                      'Each chapel fills the official Spiritual Sector Plan form (or imports Excel) and submits to Spiritual Council.'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {chapelList.map((ch) => {
                  const masterFilled = getFilledItemCountForSheet(chapelsWs.chapelMasterPlans?.[ch]?.[currentYear]);
                  const count = (chapelPlansMap[ch] || []).length;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setSelectedChapel(ch)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-xs font-bold text-slate-800 cursor-pointer transition"
                    >
                      {chapelLabel(ch)}{' '}
                      <span className="text-slate-500 font-semibold tabular-nums">
                        ({masterFilled > 0 ? `${masterFilled} ቅጽ` : count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <ConsolidatedPlansMatrix
              currentYear={currentYear}
              submissions={submissions}
              departmentDataMap={departmentDataMap}
              childrenPlans={childrenPlans}
              chapelList={chapelList}
              onlyApproved={false}
            />
          </div>
        )
      )}

      {activeTab === 'performance_agreement' && (
        <ChapelPerformanceAgreementPanel
          mode={effectiveChapelScope ? 'chapel_scoped' : 'chapels_overview'}
          currentYear={currentYear}
          chapelList={chapelList}
          lockedChapel={effectiveChapelScope}
          chapelPlansMap={chapelPlansMap}
          departmentDataMap={departmentDataMap}
          onUpdateDepartmentData={onUpdateDepartmentData}
        />
      )}

      {activeTab === 'bylaws' && (
        <ChurchUnitCharterPanel
          unitId="chapels_dept"
          currentYear={currentYear}
          charterNotes={chapelsWs.unitCharterNotes}
          customMandates={chapelsWs.unitCharterCustomMandates || {}}
          plansCount={(chapelsWs.plans || []).length}
          membersCount={overviewStats.membersSummary.total}
          leadersCount={(chapelsWs.leaders || []).length}
          activitiesCount={(chapelsWs.activities || []).length}
          onSaveCharterNotes={(nextText) =>
            onUpdateDepartmentData?.('chapels_dept', (prev) => ({
              ...prev,
              unitCharterNotes: nextText
            }))
          }
          onSaveCustomMandates={(nextMap) =>
            onUpdateDepartmentData?.('chapels_dept', (prev) => ({
              ...prev,
              unitCharterCustomMandates: nextMap
            }))
          }
          onNavigateTab={(tab) => {
            if (tab === 'leaders') setActiveTab('chapel_leaders');
            else if (tab === 'plans' || tab === 'activities') setActiveTab('plans');
            else setActiveTab('members');
          }}
        />
      )}

      {activeTab === 'evangelism_registry' && (
        <ChapelEvangelismPartnerRegistryPanel
          currentYear={currentYear}
          lockedChapel={effectiveChapelScope}
          chapelList={chapelList}
          churchMembers={churchMembers}
          evangPaymentRecords={evangelismPaymentRecords}
          evangMembers={evangelismDeptMembers}
          records={evangelismPartnerRecords}
          onSaveRecords={(next) =>
            onUpdateDepartmentData?.('evangelism', (prev) => ({
              ...prev,
              chapelEvangelismPartnerRecords: next
            }))
          }
        />
      )}

      {activeTab === 'evangelism_alerts' && (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {effectiveChapelScope
                    ? t(
                        `የ${chapelLabel(effectiveChapelScope)} — የወንጌል አገልግሎት ያልከፈሉ አባላት ማሳወቂያ`,
                        `${chapelLabel(effectiveChapelScope)} — Gospel Overdue Payment Alerts`
                      )
                    : t(
                        'የወንጌል አገልግሎት ያልከፈሉ አባላት ማሳወቂያዎች (ሁሉም ቻፕሎች)',
                        'Gospel Ministry Overdue Payment Alerts (All Chapels)'
                      )}
                </h3>
                <p className="text-xs text-slate-500">
                  {t(
                    'ወሩን ጠብቆ ራሱ በራሱ እና ከወንጌል አገልግሎት የሚላኩ የያልከፈሉ አባላት ማሳወቂያዎች — አባሉ ሲከፍል መክፈሉ እዚህ ይረጋገጣል።',
                    'Automatic monthly & Gospel Ministry overdue payment alerts — paid confirmations appear right inside each alert.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <span className="px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 tabular-nums">
                {t('ንቁ ያልከፈሉ፦', 'Active Unpaid:')} {totalActiveUnpaidCount}
              </span>
              <span className="px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 tabular-nums">
                {t('ጠቅላላ ማሳወቂያ፦', 'Total Alerts:')} {scopedOverdueAlerts.length}
              </span>
            </div>
          </div>

          {scopedOverdueAlerts.length === 0 ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <div className="text-sm font-extrabold text-emerald-950">
                {t(
                  'በአሁኑ ጊዜ የተላከ ያልከፈሉ የወንጌል አባላት ማሳወቂያ የለም።',
                  'No overdue Gospel Ministry payment alerts for this view.'
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {scopedOverdueAlerts.map((alert) => {
                const confirmations = alert.paymentConfirmations || [];
                return (
                <div
                  key={alert.id}
                  className={`bg-white border rounded-2xl overflow-hidden shadow-xs ${
                    alert.status === 'active' ? 'border-rose-300' : 'border-emerald-200'
                  }`}
                >
                  <div
                    className={`px-5 py-4 border-b flex flex-wrap items-start justify-between gap-3 ${
                      alert.status === 'active'
                        ? 'bg-rose-50/70 border-rose-200'
                        : 'bg-emerald-50/60 border-emerald-200'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {chapelLabel(alert.chapel)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                            alert.status === 'active'
                              ? 'bg-rose-600 text-white'
                              : 'bg-emerald-700 text-white'
                          }`}
                        >
                          {alert.status === 'active' ? t('ንቁ', 'Active') : t('ተፈትቷል ✓', 'Resolved ✓')}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            alert.isAutoGenerated
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          {alert.isAutoGenerated
                            ? t('ራሱ በራሱ የተላከ', 'Auto Monthly')
                            : t('ከወንጌል አገልግሎት', 'Gospel Ministry')}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 text-[11px] font-extrabold tabular-nums">
                          {alert.year} ዓ/ም · {t('ቀሪ ያልከፈሉ፦', 'Remaining:')} {alert.unpaidMembers.length}
                        </span>
                        {confirmations.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold tabular-nums">
                            ✓ {t(`${confirmations.length} ክፍያ ተፈጽሟል`, `${confirmations.length} paid`)}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600">
                        <span className="font-bold">{t('የተፈተሹ ወራት፦', 'Checked Months:')}</span>{' '}
                        {alert.checkedMonthLabels.join('፣ ')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {t('ላኪ፦', 'Sent by:')} {alert.sentByName || 'የወንጌል አገልግሎት'} ·{' '}
                        {new Date(alert.sentAt).toLocaleDateString()}
                        {alert.resolvedAt
                          ? ` · ${t('የተፈታበት፦', 'Resolved:')} ${new Date(alert.resolvedAt).toLocaleDateString()}`
                          : ''}
                      </div>
                      {alert.note && (
                        <div className="text-xs font-semibold text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 inline-block mt-1">
                          {t('ማሳሰቢያ፦', 'Note:')} {alert.note}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onUpdateDepartmentData && (
                        <button
                          type="button"
                          onClick={() => handleToggleResolveOverdueAlert(alert)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                            alert.status === 'active'
                              ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-700 text-white'
                              : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                          }`}
                        >
                          {alert.status === 'active' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('እንደተፈታ ምልክት አድርግ', 'Mark Resolved')}</span>
                            </>
                          ) : (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{t('እንደገና ክፈት', 'Reopen')}</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyOverdueAlert(alert)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          {copiedAlertId === alert.id
                            ? t('ተቀድቷል ✓', 'Copied ✓')
                            : t('ዝርዝሩን ቅዳ', 'Copy List')}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportOverdueAlertToExcel(alert)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('Excel አውርድ', 'Excel')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Paid Confirmation Messages */}
                  {confirmations.length > 0 && (
                    <div className="px-5 py-3.5 bg-emerald-50/80 border-b border-emerald-200 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          {t(
                            `የተከፈሉ / የተረጋገጡ ክፍያዎች (${confirmations.length})`,
                            `Payment Confirmations (${confirmations.length})`
                          )}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                        {confirmations.map((c, ci) => (
                          <div
                            key={`${alert.id}_conf_${c.memberName}_${c.monthKey}_${ci}`}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-200 text-xs text-emerald-950"
                          >
                            <span className="font-bold">✓ {c.message}</span>
                            <span className="text-[10px] text-emerald-700 whitespace-nowrap shrink-0 tabular-nums">
                              {new Date(c.confirmedAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {alert.unpaidMembers.length === 0 ? (
                    <div className="px-5 py-6 text-center text-xs font-extrabold text-emerald-900 bg-white flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>
                        {t(
                          'በዚህ ማሳወቂያ ላይ የነበሩ አባላት በሙሉ ክፍያቸውን ፈጽመዋል!',
                          'All members listed in this alert have completed their payments!'
                        )}
                      </span>
                    </div>
                  ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                          <th className="py-2.5 px-4 text-left w-10">#</th>
                          <th className="py-2.5 px-4 text-left">{t('የአባል ስም', 'Member Name')}</th>
                          <th className="py-2.5 px-3 text-left">{t('የአባል ኮድ', 'Code')}</th>
                          <th className="py-2.5 px-3 text-left">{t('ስልክ', 'Phone')}</th>
                          <th className="py-2.5 px-3 text-right">{t('ቃል (ብር/ወር)', 'Pledged')}</th>
                          <th className="py-2.5 px-4 text-left">
                            {t('ያልከፈሉበት ወር / ወራት', 'Unpaid Month(s)')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {alert.unpaidMembers.map((m, idx) => (
                          <tr key={`${alert.id}_${m.memberName}_${idx}`} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 text-slate-400 tabular-nums">{idx + 1}</td>
                            <td className="py-2.5 px-4 font-extrabold text-slate-900">
                              {m.memberName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 tabular-nums">
                              {m.memberCode || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 tabular-nums">
                              {m.phone || '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-blue-900 tabular-nums">
                              {m.pledgedAmount ? `${m.pledgedAmount.toLocaleString()} ብር` : '—'}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="flex flex-wrap gap-1">
                                {m.unpaidMonthLabels.map((lbl, li) => (
                                  <span
                                    key={`${m.unpaidMonthKeys[li]}_${li}`}
                                    className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-extrabold"
                                  >
                                    {lbl}
                                  </span>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'submissions' && (
        <MinistrySubmissionsPanel
          mode="sender"
          unitId="chapels_dept"
          unitName={unitName('chapels_dept')}
          currentYear={currentYear}
          lockedChapel={effectiveChapelScope}
          submissions={submissions}
          availablePlans={effectiveChapelScope ? (chapelPlansMap[effectiveChapelScope] || []) : []}
          activitiesSummaryText={
            effectiveChapelScope
              ? `${effectiveChapelScope} (${currentYear} ዓ/ም) ማጠቃለያ፦\n• አባላት፦ ${overviewStats.membersSummary.total} (ወንድ ${overviewStats.membersSummary.male} / ሴት ${overviewStats.membersSummary.female})\n• ልጆች (0–14)፦ ${overviewStats.childrenSummary.total}`
              : `የ10ሩም ቻፕሎች (${currentYear} ዓ/ም) ማጠቃለያ፦\n• ጠቅላላ አባላት፦ ${overviewStats.membersSummary.total}\n• ጠቅላላ ልጆች (0–14)፦ ${overviewStats.childrenSummary.total}`
          }
          onCreateSubmission={onCreateSubmission}
          onResubmitSubmission={onResubmitSubmission}
          onDeleteSubmission={onDeleteSubmission}
        />
      )}
    </div>
  );
};

