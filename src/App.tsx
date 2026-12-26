/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { LazyErrorBoundary, lazyWithRetry } from './components/LazyBoundary';
import {
  Shield,
  KeyRound,
  Calendar,
  Languages,
  BarChart3,
  X,
  Building2,
  Send,
  ShieldAlert,
  Mail,
  Bot,
  FolderOpen,
  Users,
  ChevronDown,
  Database,
  Bell,
  ArrowUpRight,
  CheckCheck,
  PenTool
} from 'lucide-react';
import {
  Role,
  OrgUnitId,
  Teacher,
  Student,
  AbsenteeRecord,
  ChoirMember,
  SpiritualMember,
  AnnualPlanItem,
  AppData,
  WeeklyAttendanceStatus,
  ChurchChild,
  ChurchMember,
  DepartmentWorkspaceData,
  MinistrySubmission,
  PlanDispatchItem,
  FailedLoginAttemptRecord,
  BlockedBrowserRule,
  BrowserDeviceType,
  PageSettingsConfig,
  OfficialChurchLetterRecord,
  OfficialSignatureRoleKey,
  PageCorrespondenceLetterRecord,
  PageOfficialSignatureRecord,
  ChurchAnnouncement,
  NotificationSubscriber,
  TelegramBotConfig,
  ChurchGovernanceState,
  SignatureActorControl
} from './types';
import type { AutoApplyDispatchMode } from './components/PlanDispatchPanel';
import { resolveCurrentSignatureActor } from './utils/signaturePermissions';
import { syncMissionariesToHR } from './utils/missionaryHrSync';
import { CLASS_LIST, DEFAULT_ANNUAL_PLAN, DEFAULT_CHAPELS, DEFAULT_CHAPEL_PINS } from './constants/initialData';
import {
  CHURCH_ORG_UNITS,
  DEFAULT_ORG_UNIT_PINS,
  createEmptyDepartmentWorkspaceData,
  getOrgUnitById,
  getOrgUnitTheme,
  isUnderSpiritualCouncil
} from './constants/churchStructure';
import {
  subscribeToAppData,
  syncAppDataToAppwrite,
  reconnectAppwriteSync,
  type SyncDiagnosticInfo,
  saveToLocalStorage,
  markLocalDataDirty,
  countStudentsInData,
  exportBackupJSON,
  importBackupJSON
} from './services/appwrite';
import { generateUniqueId } from './utils/idGenerator';
import { syncAllSectorsToChurchDatabase } from './utils/unifiedMemberSync';
import { applyDuplicateResolutionsToAppData } from './utils/churchMemberDeduplicator';
import { normalizeAmharicSearchText, mapToOfficialChapel } from './utils/amharicSearchAndChapel';
import {
  assignSequentialCodesAndSortMembers,
  getNextFamilySubCode,
  getNextMemberCodeForChapel,
  getRootFamilyBaseCode,
  normalizeCodeForLookup,
  parseChapelCodeParts
} from './utils/memberCodeGenerator';
import {
  applyBulkAgeIncrementToAppData,
  BulkAgeIncrementOptions,
  BulkAgeIncrementStats
} from './utils/ageUpdater';
import { Header } from './components/Header';
import { LoginPortal } from './components/LoginPortal';
import { ChurchLogoBadge } from './components/ChurchLogoBadge';
import { NameScriptMode } from './utils/amharicTransliterator';
import { getCurrentEthiopianFiscalPlanYear } from './utils/planExecutionRollup';
import {
  getPassedFiscalMonths,
  reconcileEvangelismOverdueAlerts
} from './utils/evangelismOverdueAlerts';
import { installGlobalArrowKeyNavigation } from './utils/globalKeyboardNavigation';
import { computeMemberAgeCohorts } from './utils/chapelDemographics';
import { findActiveBrowserBlock, getCurrentBrowserInfo } from './utils/browserIdentity';
import { useLanguage } from './context/LanguageContext';
import { AppwriteSyncModal } from './components/AppwriteSyncModal';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  AppNotificationItem,
  buildUserNotifications,
  getNotificationScopeKey,
  loadSeenNotificationIds,
  saveSeenNotificationIds
} from './utils/notificationsFeed';
import type { AiSearchNavTarget } from './utils/aiScopedSearch';

const AdminSecurityMonitorTab = lazyWithRetry(() =>
  import('./components/AdminSecurityMonitorTab').then((m) => ({
    default: m.AdminSecurityMonitorTab
  }))
);
const PinManageTab = lazyWithRetry(() =>
  import('./components/PinManageTab').then((m) => ({ default: m.PinManageTab }))
);
const NameTransliteratorModal = lazyWithRetry(() =>
  import('./components/NameTransliteratorModal').then((m) => ({ default: m.NameTransliteratorModal }))
);
const ChurchStatisticsDashboardTab = lazyWithRetry(() =>
  import('./components/ChurchStatisticsDashboardTab').then((m) => ({
    default: m.ChurchStatisticsDashboardTab
  }))
);
const DepartmentWorkspacePage = lazyWithRetry(() =>
  import('./components/DepartmentWorkspacePage').then((m) => ({
    default: m.DepartmentWorkspacePage
  }))
);
const ChildrenMinistryPortal = lazyWithRetry(() =>
  import('./components/ChildrenMinistryPortal').then((m) => ({
    default: m.ChildrenMinistryPortal
  }))
);
const YouthMinistryPortal = lazyWithRetry(() =>
  import('./components/YouthMinistryPortal').then((m) => ({
    default: m.YouthMinistryPortal
  }))
);
const ChapelsHubPage = lazyWithRetry(() =>
  import('./components/ChapelsHubPage').then((m) => ({ default: m.ChapelsHubPage }))
);
const PlanBulkSenderPanel = lazyWithRetry(() =>
  import('./components/PlanDispatchPanel').then((m) => ({ default: m.PlanBulkSenderPanel }))
);
const MoreCommunityHubModal = lazyWithRetry(() =>
  import('./components/MoreCommunityHubModal').then((m) => ({ default: m.MoreCommunityHubModal }))
);
const CommunityEmailTelegramPanel = lazyWithRetry(() =>
  import('./components/CommunityEmailTelegramPanel').then((m) => ({
    default: m.CommunityEmailTelegramPanel
  }))
);
const SectorGuidelinesFolderPanel = lazyWithRetry(() =>
  import('./components/SectorGuidelinesFolderPanel').then((m) => ({
    default: m.SectorGuidelinesFolderPanel
  }))
);
const FamilyDirectoryAndEditorPanel = lazyWithRetry(() =>
  import('./components/FamilyDirectoryAndEditorPanel').then((m) => ({
    default: m.FamilyDirectoryAndEditorPanel
  }))
);
const PageCorrespondenceAndSignaturesSection = lazyWithRetry(() =>
  import('./components/PageCorrespondenceAndSignaturesSection').then((m) => ({
    default: m.PageCorrespondenceAndSignaturesSection
  }))
);
const AiScopedSearchModal = lazyWithRetry(() =>
  import('./components/AiScopedSearchModal').then((m) => ({
    default: m.AiScopedSearchModal
  }))
);

export default function App() {
  const { t, unitName, chapelLabel } = useLanguage();
  const [appData, setAppData] = useState<AppData | null>(null);
  const [syncStatus, setSyncStatus] = useState<'connected' | 'saving' | 'offline' | 'error'>('connected');
  const [syncDiag, setSyncDiag] = useState<SyncDiagnosticInfo | null>(null);
  const [dismissedPermBanner, setDismissedPermBanner] = useState(false);
  const [currentYear, setCurrentYear] = useState<string>(() =>
    String(getCurrentEthiopianFiscalPlanYear())
  );
  const [currentUserRole, setCurrentUserRole] = useState<Role | null>(null);
  const [loggedInTeacher, setLoggedInTeacher] = useState<Teacher | null>(null);
  const [selectedClass, setSelectedClass] = useState<string>(CLASS_LIST[1] || CLASS_LIST[0]); // 1ኛ ክፍል ሀ
  const [loggedInUnit, setLoggedInUnit] = useState<OrgUnitId | null>(null);
  const [activeOrgUnit, setActiveOrgUnit] = useState<OrgUnitId>('office');
  const [activeAdminView, setActiveAdminView] = useState<
    | 'adminOverview'
    | 'sectorGuidelinesFolderTab'
    | 'familyDirectoryTab'
    | 'pinManageTab'
    | 'churchOverviewStatsTab'
    | 'planDispatchTab'
    | 'securityMonitorTab'
    | 'communityHubTab'
    | 'unitPage'
  >('adminOverview');
  const [adminPreselectedFamilyKey, setAdminPreselectedFamilyKey] = useState<string | null>(null);
  const [adminCommunityTab, setAdminCommunityTab] = useState<'feed' | 'email' | 'telegram'>('email');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState<boolean>(false);
  const [isTransliteratorModalOpen, setIsTransliteratorModalOpen] = useState<boolean>(false);
  const [isMoreHubOpen, setIsMoreHubOpen] = useState<boolean>(false);
  const [moreHubInitialTab, setMoreHubInitialTab] = useState<'feed' | 'email' | 'telegram'>('feed');
  const [isAiSearchOpen, setIsAiSearchOpen] = useState<boolean>(false);
  const openMoreHub = useCallback((tab: 'feed' | 'email' | 'telegram' = 'feed') => {
    setMoreHubInitialTab(tab);
    setIsMoreHubOpen(true);
  }, []);
  useEffect(() => {
    if (!currentUserRole) return;
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsAiSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [currentUserRole]);
  const [nameScriptMode, setNameScriptMode] = useState<NameScriptMode>(() => {
    try {
      const saved = localStorage.getItem('bk_name_script_mode');
      if (saved === 'am' || saved === 'both' || saved === 'en') return saved;
    } catch {
      // ignore storage failure
    }
    return 'am';
  });
  const handleChangeNameScriptMode = useCallback((mode: NameScriptMode) => {
    setNameScriptMode(mode);
    try {
      localStorage.setItem('bk_name_script_mode', mode);
    } catch {
      // ignore storage failure
    }
  }, []);
  const [dismissedAgeBannerYear, setDismissedAgeBannerYear] = useState<string | null>(null);
  const [ageSyncFeedback, setAgeSyncFeedback] = useState<string>('');

  // Connect to Firebase Cloud Firestore & Realtime
  useEffect(() => {
    const unsubscribe = subscribeToAppData(
      (data) => {
        setAppData(data);
        if (data.years && data.years.length > 0 && !data.years.includes(currentYear)) {
          setCurrentYear(data.years[data.years.length - 1]);
        }
      },
      (status, diag) => {
        setSyncStatus(status);
        if (diag) {
          setSyncDiag(diag);
          if (diag.status === 'connected') {
            setDismissedPermBanner(false);
          }
        }
      }
    );


return () => {
      unsubscribe();
    };
  }, []);

  const localSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const latestDataRef = useRef<AppData | null>(null);

  // Keep latestDataRef in sync with state
  useEffect(() => {
    latestDataRef.current = appData;
  }, [appData]);

  // Flush any pending unsynced changes if page is closed, hidden, or reloaded
  useEffect(() => {
    const flushPendingSaves = () => {
      if (localSaveTimeoutRef.current && latestDataRef.current) {
        clearTimeout(localSaveTimeoutRef.current);
        localSaveTimeoutRef.current = null;
        saveToLocalStorage(latestDataRef.current, { skipSanitize: true });
      }
      if (syncTimeoutRef.current && latestDataRef.current) {
        clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
        void syncAppDataToAppwrite(latestDataRef.current);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingSaves();
      }
    };
    window.addEventListener('beforeunload', flushPendingSaves);
    window.addEventListener('pagehide', flushPendingSaves);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', flushPendingSaves);
      window.removeEventListener('pagehide', flushPendingSaves);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushPendingSaves();
    };
  }, []);

  // Pre-warm DepartmentWorkspacePage silently after login to prevent lazy-fetch stalls
  useEffect(() => {
    if (!currentUserRole) return;
    const timer = window.setTimeout(() => {
      void import('./components/DepartmentWorkspacePage').catch(() => {});
    }, 300);

    return () => window.clearTimeout(timer);
  }, [currentUserRole]);

  // Instant in-memory state update with debounced localStorage & cloud sync
  const updateAppData = useCallback(
    (
      updater: (prev: AppData) => AppData,
      options?: { immediate?: boolean; skipUnifiedSync?: boolean }
    ) => {
      const DEPT_PERSON_KEYS = [
        'beneficiaryRecords',
        'bibleSchoolStudents',
        'bibleSchoolTeachers',
        'chapelLeaders',
        'childrenAcademicAwards',
        'childrenCompassionRecords',
        'childrenEvangelismRecords',
        'evangelismPaymentRecords',
        'historicalLeaders',
        'hrRecords',
        'leaders',
        'members',
        'missionaryRecords',
        'missionaryReports',
        'plans',
        'spiritualMovements',
        'youthChoirMembers',
        'youthDiscipleshipMembers',
        'youthWorshipLeaders'
      ] as const;

      const deptPersonSourcesChanged = (
        prevDepts: AppData['departmentData'],
        nextDepts: AppData['departmentData']
      ): boolean => {
        if (prevDepts === nextDepts) return false;
        const prevMap = prevDepts || {};
        const nextMap = nextDepts || {};
        const allKeys = new Set([...Object.keys(prevMap), ...Object.keys(nextMap)]);
        for (const deptId of allKeys) {
          const p = prevMap[deptId];
          const n = nextMap[deptId];
          if (p === n) continue;
          if (!p || !n) return true;
          for (const field of DEPT_PERSON_KEYS) {
            if (p[field] !== n[field]) return true;
          }
        }
        return false;
      };

      setAppData((prev) => {
        if (!prev) return prev;
        const rawUpdated = updater(prev);
        const personSourcesChanged =
          deptPersonSourcesChanged(prev.departmentData, rawUpdated.departmentData) ||
          rawUpdated.teachers !== prev.teachers ||
          rawUpdated.students !== prev.students ||
          rawUpdated.choirMembers !== prev.choirMembers ||
          rawUpdated.spiritualMembers !== prev.spiritualMembers ||
          rawUpdated.churchChildren !== prev.churchChildren ||
          rawUpdated.officialLetters !== prev.officialLetters ||
          rawUpdated.governance !== prev.governance ||
          rawUpdated.churchMembers !== prev.churchMembers ||
          rawUpdated.plans !== prev.plans;

        const updated =
          !options?.skipUnifiedSync && personSourcesChanged
            ? syncAllSectorsToChurchDatabase(rawUpdated, generateUniqueId).data
            : rawUpdated;

        latestDataRef.current = updated;
        markLocalDataDirty();

        if (localSaveTimeoutRef.current) {
          clearTimeout(localSaveTimeoutRef.current);
          localSaveTimeoutRef.current = null;
        }
        if (syncTimeoutRef.current) {
          clearTimeout(syncTimeoutRef.current);
          syncTimeoutRef.current = null;
        }

        if (options?.immediate) {
          saveToLocalStorage(
            updated,
            options?.skipUnifiedSync ? { skipSanitize: true } : undefined
          );
          setSyncStatus('saving');
          syncAppDataToAppwrite(updated)
            .then((ok) => setSyncStatus(ok ? 'connected' : 'offline'))
            .catch(() => setSyncStatus('offline'));
        } else {
          localSaveTimeoutRef.current = setTimeout(() => {
            localSaveTimeoutRef.current = null;
            if (latestDataRef.current) {
              saveToLocalStorage(latestDataRef.current, { skipSanitize: true });
            }
          }, 450);

          syncTimeoutRef.current = setTimeout(() => {
            syncTimeoutRef.current = null;
            if (latestDataRef.current) {
              setSyncStatus('saving');
              syncAppDataToAppwrite(latestDataRef.current)
                .then((ok) => setSyncStatus(ok ? 'connected' : 'offline'))
                .catch(() => setSyncStatus('offline'));
            }
          }, 1800);
        }

        return updated;
      });
    },
    []
  );

  // Install universal arrow-key navigation once (single delegated listener, zero lag)
  useEffect(() => installGlobalArrowKeyNavigation(), []);

  // Periodic hourly check so month rollovers auto-notify chapels even if tab stays open
  const [overdueCheckTick, setOverdueCheckTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      setOverdueCheckTick((t) => t + 1);
    }, 60 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  // Automatically detect overdue paying Gospel Ministry members per passed fiscal month
  // and record paid-confirmation messages directly on chapel alerts when they pay.
  // Deferred inside a timeout so it never blocks typing, clicking, or tab switching.
  const evangPaymentRecordsRef = appData?.departmentData?.evangelism?.evangelismPaymentRecords;
  const evangOverdueAlertsRef = appData?.departmentData?.evangelism?.evangelismOverdueAlerts;
  const churchMembersRef = appData?.churchMembers;
  useEffect(() => {
    if (!currentUserRole || !appData) return;
    const records = evangPaymentRecordsRef || [];
    const alerts = evangOverdueAlertsRef || [];
    const members = churchMembersRef || [];
    if (records.length === 0 && alerts.length === 0 && !members.some((m) => m.evangelismStatus === 'paying')) {
      return;
    }
    const timer = window.setTimeout(() => {
      const passedInfo = getPassedFiscalMonths(currentYear);
      const autoCreateYear = String(passedInfo.currentFiscalYear);
      const result = reconcileEvangelismOverdueAlerts({
        alerts,
        records,
        churchMembers: members,
        autoCreateYear
      });
      if (!result.changed) return;

      updateAppData(
        (prev) => {
          const prevEvang =
            prev.departmentData?.evangelism || createEmptyDepartmentWorkspaceData();
          return {
            ...prev,
            departmentData: {
              ...(prev.departmentData || {}),
              evangelism: {
                ...prevEvang,
                evangelismOverdueAlerts: result.nextAlerts
              }
            }
          };
        },
        { skipUnifiedSync: true }
      );
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    currentUserRole,
    currentYear,
    overdueCheckTick,
    evangPaymentRecordsRef,
    evangOverdueAlertsRef,
    churchMembersRef,
    updateAppData
  ]);

  const currentBrowserInfo = useMemo(() => getCurrentBrowserInfo(), []);

  const activeBrowserBlock = useMemo(
    () => findActiveBrowserBlock(appData?.blockedBrowsers, currentBrowserInfo),
    [appData?.blockedBrowsers, currentBrowserInfo]
  );

  const [loggedInChapel, setLoggedInChapel] = useState<string | null>(null);

  const handleLogout = useCallback(() => {
    setCurrentUserRole(null);
    setLoggedInTeacher(null);
    setLoggedInChapel(null);
    setLoggedInUnit(null);
    setActiveAdminView('adminOverview');
    setActiveOrgUnit('office');
    setIsMobileSidebarOpen(false);
  }, []);

  // Enforce browser blocking in real time for non-admin sessions
  useEffect(() => {
    if (currentUserRole && currentUserRole !== 'admin' && activeBrowserBlock?.isBlocked) {
      handleLogout();
    }
  }, [currentUserRole, activeBrowserBlock, handleLogout]);

  // Handlers for Login
  const handleLoginSuccess = (
    role: Role,
    teacher?: Teacher,
    chapel?: string,
    unitId?: OrgUnitId
  ) => {
    if (role !== 'admin' && activeBrowserBlock?.isBlocked) {
      return;
    }
    setCurrentUserRole(role);
    setIsMobileSidebarOpen(false);
    if (role === 'admin') {
      setLoggedInTeacher(null);
      setLoggedInChapel(null);
      setLoggedInUnit(null);
      setActiveAdminView('adminOverview');
      setActiveOrgUnit('office');
    } else if (role === 'children_coordinator') {
      setLoggedInTeacher(null);
      setLoggedInChapel(null);
      setLoggedInUnit('children_ministry');
      setActiveOrgUnit('children_ministry');
    } else if (role === 'youth_coordinator') {
      setLoggedInTeacher(null);
      setLoggedInChapel(null);
      setLoggedInUnit('youth_ministry');
      setActiveOrgUnit('youth_ministry');
    } else if (role === 'teacher' && teacher) {
      setLoggedInTeacher(teacher);
      setSelectedClass(
        CLASS_LIST.includes(teacher.assignedClass)
          ? teacher.assignedClass
          : (CLASS_LIST[1] || CLASS_LIST[0])
      );
      setLoggedInChapel(null);
      setLoggedInUnit('children_ministry');
      setActiveOrgUnit('children_ministry');
    } else {
      setLoggedInTeacher(null);
      setLoggedInChapel(chapel || null);
      const resolvedUnit: OrgUnitId =
        unitId || (chapel ? 'chapels_dept' : 'children_ministry');
      setLoggedInUnit(resolvedUnit);
      setActiveOrgUnit(resolvedUnit);
      if (
        resolvedUnit === 'general_assembly' ||
        resolvedUnit === 'auditor' ||
        resolvedUnit === 'elders_council'
      ) {
        setActiveAdminView('unitPage');
      }
    }
  };

  // Security Monitor & Browser Block / Allow handlers
  const handleFailedLoginAttempt = useCallback(
    (attempt: Omit<FailedLoginAttemptRecord, 'id'>) => {
      const record: FailedLoginAttemptRecord = {
        ...attempt,
        id: generateUniqueId()
      };
      updateAppData(
        (prev) => ({
          ...prev,
          failedLoginAttempts: [record, ...(prev.failedLoginAttempts || [])].slice(0, 300)
        }),
        { immediate: true }
      );
      const secSettings = latestDataRef.current?.pageSettings?.securityMonitor;
      const sendEmail = secSettings?.autoEmailOnFailedLogin !== false;
      const sendSms = secSettings?.autoSmsOnFailedLogin !== false;
      if (typeof fetch !== 'undefined' && (sendEmail || sendSms)) {
        fetch('/api/security-alert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'failed_login',
            sendEmail,
            sendSms,
            timestamp: attempt.timestamp,
            attemptedTarget: attempt.attemptedTarget,
            attemptedRoleOrUnit: attempt.attemptedRoleOrUnit,
            browserId: attempt.browserId,
            browserFingerprint: attempt.browserFingerprint,
            browserName: attempt.browserName,
            osName: attempt.osName,
            deviceType: attempt.deviceType,
            screenResolution: attempt.screenResolution,
            timezone: attempt.timezone
          })
        }).catch(() => {
          // Non-blocking background security notification
        });
      }
    },
    [updateAppData]
  );

  const handleBlockBrowser = useCallback(
    (
      browserInfo: {
        browserId: string;
        browserFingerprint?: string;
        browserName: string;
        osName: string;
        deviceType: BrowserDeviceType;
        screenResolution?: string;
        timezone?: string;
        userAgent?: string;
        lastTargetAttempted?: string;
      },
      reason?: string,
      matchFingerprintToo = true
    ) => {
      if (browserInfo.browserId === currentBrowserInfo.browserId) return;
      updateAppData(
        (prev) => {
          const existing = prev.blockedBrowsers || [];
          const idx = existing.findIndex((r) => r.browserId === browserInfo.browserId);
          const nowIso = new Date().toISOString();
          if (idx >= 0) {
            const next = [...existing];
            next[idx] = {
              ...next[idx],
              browserFingerprint: browserInfo.browserFingerprint || next[idx].browserFingerprint,
              matchFingerprintToo,
              browserName: browserInfo.browserName,
              osName: browserInfo.osName,
              deviceType: browserInfo.deviceType,
              screenResolution: browserInfo.screenResolution || next[idx].screenResolution,
              timezone: browserInfo.timezone || next[idx].timezone,
              userAgent: browserInfo.userAgent || next[idx].userAgent,
              lastTargetAttempted: browserInfo.lastTargetAttempted || next[idx].lastTargetAttempted,
              isBlocked: true,
              reason: reason || next[idx].reason,
              updatedAt: nowIso,
              updatedBy: 'ዋና አዲሚን (Super Admin)'
            };
            return { ...prev, blockedBrowsers: next };
          }
          const newRule: BlockedBrowserRule = {
            id: generateUniqueId(),
            browserId: browserInfo.browserId,
            browserFingerprint: browserInfo.browserFingerprint,
            matchFingerprintToo,
            browserName: browserInfo.browserName,
            osName: browserInfo.osName,
            deviceType: browserInfo.deviceType,
            screenResolution: browserInfo.screenResolution,
            timezone: browserInfo.timezone,
            userAgent: browserInfo.userAgent,
            lastTargetAttempted: browserInfo.lastTargetAttempted,
            isBlocked: true,
            reason: reason || 'በአዲሚን ታግዷል',
            updatedAt: nowIso,
            updatedBy: 'ዋና አዲሚን (Super Admin)'
          };
          return { ...prev, blockedBrowsers: [newRule, ...existing] };
        },
        { immediate: true }
      );
      const secSettings = latestDataRef.current?.pageSettings?.securityMonitor;
      const sendEmail = secSettings?.autoEmailOnBrowserBlock !== false;
      const sendSms = secSettings?.autoSmsOnBrowserBlock !== false;
      if (typeof fetch !== 'undefined' && (sendEmail || sendSms)) {
        fetch('/api/security-alert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'browser_blocked',
            sendEmail,
            sendSms,
            timestamp: new Date().toISOString(),
            attemptedTarget: browserInfo.lastTargetAttempted || 'ብራውዘር እገዳ',
            attemptedRoleOrUnit: 'browser_block',
            browserId: browserInfo.browserId,
            browserFingerprint: browserInfo.browserFingerprint,
            browserName: browserInfo.browserName,
            osName: browserInfo.osName,
            deviceType: browserInfo.deviceType,
            screenResolution: browserInfo.screenResolution,
            timezone: browserInfo.timezone,
            reason: reason || 'በአዲሚን ታግዷል'
          })
        }).catch(() => {
          // Non-blocking background security notification
        });
      }
    },
    [currentBrowserInfo.browserId, updateAppData]
  );

  const handleAllowBrowser = useCallback(
    (browserId: string) => {
      updateAppData(
        (prev) => ({
          ...prev,
          blockedBrowsers: (prev.blockedBrowsers || []).map((r) =>
            r.browserId === browserId
              ? {
                  ...r,
                  isBlocked: false,
                  updatedAt: new Date().toISOString(),
                  updatedBy: 'ዋና አዲሚን (Super Admin)'
                }
              : r
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleToggleFingerprintMatch = useCallback(
    (ruleId: number) => {
      updateAppData(
        (prev) => ({
          ...prev,
          blockedBrowsers: (prev.blockedBrowsers || []).map((r) =>
            r.id === ruleId
              ? {
                  ...r,
                  matchFingerprintToo: !r.matchFingerprintToo,
                  updatedAt: new Date().toISOString()
                }
              : r
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleDeleteBrowserRule = useCallback(
    (ruleId: number) => {
      updateAppData(
        (prev) => ({
          ...prev,
          blockedBrowsers: (prev.blockedBrowsers || []).filter((r) => r.id !== ruleId)
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleClearFailedAttempts = useCallback(() => {
    updateAppData(
      (prev) => ({
        ...prev,
        failedLoginAttempts: []
      }),
      { immediate: true }
    );
  }, [updateAppData]);

  const handleUpdatePageSettings = useCallback(
    (pageKey: string, next: PageSettingsConfig) => {
      updateAppData(
        (prev) => ({
          ...prev,
          pageSettings: {
            ...(prev.pageSettings || {}),
            [pageKey]: {
              ...next,
              updatedAt: new Date().toISOString()
            }
          }
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const canNavigateToUnit = useCallback(
    (targetUnitId: OrgUnitId): boolean => {
      if (currentUserRole === 'admin') return true;
      if (currentUserRole === 'children_coordinator') {
        return targetUnitId === 'children_ministry';
      }
      if (currentUserRole === 'youth_coordinator') {
        return targetUnitId === 'youth_ministry';
      }
      if (currentUserRole === 'teacher' || loggedInChapel) return false;
      if (!loggedInUnit) return false;
      if (targetUnitId === loggedInUnit) return true;
      if (loggedInUnit === 'general_assembly') return true;
      if (loggedInUnit === 'elders_council') {
        return targetUnitId !== 'general_assembly' && targetUnitId !== 'auditor';
      }
      if (loggedInUnit === 'office') {
        return (
          targetUnitId === 'holistic_community' ||
          targetUnitId === 'development' ||
          targetUnitId === 'admin_finance'
        );
      }
      if (loggedInUnit === 'holistic_community') {
        return targetUnitId === 'development';
      }
      if (loggedInUnit === 'spiritual_council') {
        const target = getOrgUnitById(targetUnitId);
        return target?.parentId === 'spiritual_council';
      }
      return false;
    },
    [currentUserRole, loggedInChapel, loggedInUnit]
  );

  const handleSelectUnit = useCallback(
    (targetUnitId: OrgUnitId) => {
      if (!canNavigateToUnit(targetUnitId)) return;
      setActiveOrgUnit(targetUnitId);
      if (
        currentUserRole === 'admin' ||
        loggedInUnit === 'general_assembly' ||
        loggedInUnit === 'auditor' ||
        loggedInUnit === 'elders_council'
      ) {
        setActiveAdminView('unitPage');
      }
      setIsMobileSidebarOpen(false);
    },
    [canNavigateToUnit, currentUserRole, loggedInUnit]
  );

  // Global New-Message Notifications (across all pages & roles)
  const notifScopeKey = useMemo(
    () =>
      getNotificationScopeKey(
        currentUserRole,
        loggedInUnit,
        loggedInChapel,
        loggedInTeacher
      ),
    [currentUserRole, loggedInUnit, loggedInChapel, loggedInTeacher]
  );
  const [seenNotificationIds, setSeenNotificationIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    setSeenNotificationIds(loadSeenNotificationIds(notifScopeKey));
  }, [notifScopeKey]);

  const userNotifications = useMemo(
    () =>
      buildUserNotifications({
        appData,
        currentUserRole,
        loggedInUnit,
        loggedInChapel,
        loggedInTeacher
      }),
    [appData, currentUserRole, loggedInUnit, loggedInChapel, loggedInTeacher]
  );
  const unreadNotifications = useMemo(
    () => userNotifications.filter((n) => !seenNotificationIds.has(n.id)),
    [userNotifications, seenNotificationIds]
  );
  const [dismissedBannerUnreadSig, setDismissedBannerUnreadSig] = useState<string | null>(null);
  const [portalNavTrigger, setPortalNavTrigger] = useState<{
    nonce: number;
    subTab?: string;
    chapelName?: string;
  } | null>(null);

  const markNotificationRead = useCallback(
    (id: string) => {
      setSeenNotificationIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        saveSeenNotificationIds(notifScopeKey, next);
        return next;
      });
    },
    [notifScopeKey]
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    setSeenNotificationIds((prev) => {
      const next = new Set(prev);
      userNotifications.forEach((n) => next.add(n.id));
      saveSeenNotificationIds(notifScopeKey, next);
      return next;
    });
  }, [notifScopeKey, userNotifications]);

  const handleNotificationClick = useCallback(
    (item: AppNotificationItem) => {
      markNotificationRead(item.id);
      const tgt = item.target;
      if (tgt.kind === 'community_feed') {
        openMoreHub('feed');
        return;
      }
      if (tgt.kind === 'admin_view') {
        if (currentUserRole === 'admin') {
          setActiveAdminView(tgt.view);
        }
        return;
      }
      if (tgt.kind === 'children_portal') {
        if (
          canNavigateToUnit('children_ministry') ||
          currentUserRole === 'teacher' ||
          currentUserRole === 'children_coordinator'
        ) {
          handleSelectUnit('children_ministry');
          setPortalNavTrigger({ nonce: Date.now(), subTab: tgt.subTab });
        }
        return;
      }
      if (tgt.kind === 'youth_portal') {
        if (canNavigateToUnit('youth_ministry') || currentUserRole === 'youth_coordinator') {
          handleSelectUnit('youth_ministry');
          setPortalNavTrigger({ nonce: Date.now(), subTab: tgt.subTab });
        }
        return;
      }
      if (tgt.kind === 'chapels_portal') {
        if (canNavigateToUnit('chapels_dept') || loggedInChapel) {
          if (!loggedInChapel) {
            handleSelectUnit('chapels_dept');
          }
          setPortalNavTrigger({
            nonce: Date.now(),
            subTab: tgt.subTab,
            chapelName: tgt.chapelName
          });
        }
        return;
      }
      if (tgt.kind === 'unit') {
        if (canNavigateToUnit(tgt.unitId)) {
          handleSelectUnit(tgt.unitId);
          setPortalNavTrigger({ nonce: Date.now(), subTab: tgt.subTab });
        }
      }
    },
    [
      markNotificationRead,
      openMoreHub,
      currentUserRole,
      canNavigateToUnit,
      handleSelectUnit,
      loggedInChapel
    ]
  );

  const handleAiSearchNavigate = useCallback(
    (target: AiSearchNavTarget) => {
      if (target.kind === 'community_feed') {
        openMoreHub('feed');
        return;
      }
      if (target.kind === 'family') {
        if (currentUserRole === 'admin') {
          setAdminPreselectedFamilyKey(target.familyKey);
          setActiveAdminView('familyDirectoryTab');
        }
        return;
      }
      if (target.kind === 'admin_view') {
        if (currentUserRole === 'admin') {
          setActiveAdminView(target.view);
        }
        return;
      }
      if (target.kind === 'children_portal') {
        if (
          canNavigateToUnit('children_ministry') ||
          currentUserRole === 'teacher' ||
          currentUserRole === 'children_coordinator'
        ) {
          handleSelectUnit('children_ministry');
          if (target.subTab) {
            setPortalNavTrigger({ nonce: Date.now(), subTab: target.subTab });
          }
        }
        return;
      }
      if (target.kind === 'youth_portal') {
        if (canNavigateToUnit('youth_ministry') || currentUserRole === 'youth_coordinator') {
          handleSelectUnit('youth_ministry');
          if (target.subTab) {
            setPortalNavTrigger({ nonce: Date.now(), subTab: target.subTab });
          }
        }
        return;
      }
      if (target.kind === 'chapels_portal') {
        if (canNavigateToUnit('chapels_dept') || loggedInChapel) {
          if (!loggedInChapel) {
            handleSelectUnit('chapels_dept');
          }
          if (target.subTab || target.chapelName) {
            setPortalNavTrigger({
              nonce: Date.now(),
              subTab: target.subTab,
              chapelName: target.chapelName
            });
          }
        }
        return;
      }
      if (target.kind === 'unit' && canNavigateToUnit(target.unitId)) {
        handleSelectUnit(target.unitId);
      }
    },
    [
      openMoreHub,
      currentUserRole,
      canNavigateToUnit,
      handleSelectUnit,
      loggedInChapel
    ]
  );

  const handleUpdateDepartmentData = useCallback(
    (
      unitId: OrgUnitId,
      updater: (prev: DepartmentWorkspaceData) => DepartmentWorkspaceData
    ) => {
      updateAppData(
        (prev) => {
          const currentMap = prev.departmentData || {};
          const existing = currentMap[unitId] || createEmptyDepartmentWorkspaceData();
          const updatedUnit = updater(existing);
          const nextMap: { [id: string]: DepartmentWorkspaceData } = {
            ...currentMap,
            [unitId]: updatedUnit
          };

          if (unitId === 'evangelism' && Array.isArray(updatedUnit.missionaryRecords)) {
            const existingAdmin =
              currentMap.admin_finance || createEmptyDepartmentWorkspaceData();
            const synced = syncMissionariesToHR(
              existingAdmin.hrRecords || [],
              updatedUnit.missionaryRecords,
              prev.churchMembers || []
            );
            if (synced.changed) {
              nextMap.admin_finance = {
                ...existingAdmin,
                hrRecords: synced.updated
              };
            }
          }

          return {
            ...prev,
            departmentData: nextMap
          };
        },
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleSaveOfficialLetters = useCallback(
    (nextLetters: OfficialChurchLetterRecord[]) => {
      updateAppData(
        (prev) => ({
          ...prev,
          officialLetters: nextLetters
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleSavePageCorrespondence = useCallback(
    (pageKey: string, nextRecords: PageCorrespondenceLetterRecord[]) => {
      updateAppData(
        (prev) => ({
          ...prev,
          pageCorrespondenceLogs: {
            ...(prev.pageCorrespondenceLogs || {}),
            [pageKey]: nextRecords
          }
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleSavePageSignature = useCallback(
    (
      pageKey: string,
      roleKey: OfficialSignatureRoleKey,
      record: PageOfficialSignatureRecord
    ) => {
      updateAppData(
        (prev) => ({
          ...prev,
          pageSignatures: {
            ...(prev.pageSignatures || {}),
            [pageKey]: {
              ...(prev.pageSignatures?.[pageKey] || {}),
              [roleKey]: record
            }
          }
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleClearPageSignature = useCallback(
    (pageKey: string, roleKey: OfficialSignatureRoleKey) => {
      updateAppData(
        (prev) => {
          const existingPage = { ...(prev.pageSignatures?.[pageKey] || {}) };
          delete existingPage[roleKey];
          return {
            ...prev,
            pageSignatures: {
              ...(prev.pageSignatures || {}),
              [pageKey]: existingPage
            }
          };
        },
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleSaveSignatureActorControl = useCallback(
    (scopeKey: string, nextControl: SignatureActorControl) => {
      updateAppData(
        (prev) => ({
          ...prev,
          signatureActorControls: {
            ...(prev.signatureActorControls || {}),
            [scopeKey]: nextControl
          }
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleUpdateChapelPlans = useCallback(
    (chapelName: string, plans: AnnualPlanItem[]) => {
      handleUpdateDepartmentData('chapels_dept', (prev) => ({
        ...prev,
        chapelPlans: {
          ...(prev.chapelPlans || {}),
          [chapelName]: plans
        }
      }));
    },
    [handleUpdateDepartmentData]
  );

  // Ministry Plans, Reports & Letters Workflow Handlers
  const handleCreateSubmission = useCallback(
    (payload: Omit<MinistrySubmission, 'id' | 'status' | 'submittedAt'>) => {
      const now = new Date().toISOString();
      const mustRouteViaSpiritual =
        isUnderSpiritualCouncil(payload.senderUnitId) || Boolean(payload.senderChapel);
      const effectiveTargetAuthority = mustRouteViaSpiritual
        ? 'spiritual_council'
        : payload.targetAuthority;
      const goesDirectToAssembly =
        !mustRouteViaSpiritual && effectiveTargetAuthority === 'general_assembly';
      const goesDirectToElders =
        !mustRouteViaSpiritual &&
        (effectiveTargetAuthority === 'elders_council' ||
          effectiveTargetAuthority === 'vice_chair');
      const newSubmission: MinistrySubmission = {
        ...payload,
        targetAuthority: effectiveTargetAuthority,
        id: generateUniqueId(),
        status: goesDirectToAssembly
          ? 'endorsed_for_assembly'
          : goesDirectToElders
          ? 'forwarded_to_elders'
          : 'pending_spiritual',
        ...(goesDirectToAssembly
          ? {
              forwardedToElders: true,
              forwardedToEldersAt: now,
              endorsedForAssembly: true,
              endorsedForAssemblyAt: now
            }
          : goesDirectToElders
          ? { forwardedToElders: true, forwardedToEldersAt: now }
          : {}),
        submittedAt: now
      };
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: [newSubmission, ...(prev.submissions || [])]
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleResubmitSubmission = useCallback(
    (id: number, updates: Partial<MinistrySubmission>) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) => {
            if (s.id !== id) return s;
            const mustRouteViaSpiritual =
              isUnderSpiritualCouncil(s.senderUnitId) || Boolean(s.senderChapel);
            const targetAuth = mustRouteViaSpiritual
              ? 'spiritual_council'
              : updates.targetAuthority || s.targetAuthority;
            const goesDirectToAssembly =
              !mustRouteViaSpiritual && targetAuth === 'general_assembly';
            const goesDirectToElders =
              !mustRouteViaSpiritual &&
              (targetAuth === 'elders_council' || targetAuth === 'vice_chair');
            return {
              ...s,
              ...updates,
              targetAuthority: targetAuth,
              status: goesDirectToAssembly
                ? 'endorsed_for_assembly'
                : goesDirectToElders
                ? 'forwarded_to_elders'
                : 'pending_spiritual',
              ...(goesDirectToAssembly
                ? {
                    forwardedToElders: true,
                    forwardedToEldersAt: s.forwardedToEldersAt || now,
                    endorsedForAssembly: true,
                    endorsedForAssemblyAt: now
                  }
                : goesDirectToElders
                ? {
                    forwardedToElders: true,
                    forwardedToEldersAt: s.forwardedToEldersAt || now
                  }
                : {}),
              updatedAt: now
            };
          })
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleDeleteSubmission = useCallback(
    (id: number) => {
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).filter((s) => s.id !== id)
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleSpiritualApproveSubmission = useCallback(
    (id: number, note?: string, forwardToAdmin?: boolean, forwardNote?: string) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === id
              ? {
                  ...s,
                  status: forwardToAdmin ? 'forwarded_to_admin' : 'approved_spiritual',
                  updatedAt: now,
                  spiritualReviewedAt: now,
                  spiritualNote: note ?? s.spiritualNote,
                  forwardedToAdmin: Boolean(forwardToAdmin) || s.forwardedToAdmin,
                  forwardedToAdminAt: forwardToAdmin ? now : s.forwardedToAdminAt,
                  forwardedToAdminNote: forwardToAdmin ? forwardNote : s.forwardedToAdminNote
                }
              : s
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleSpiritualReturnSubmission = useCallback(
    (id: number, note: string) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === id
              ? {
                  ...s,
                  status: 'returned_by_spiritual',
                  updatedAt: now,
                  spiritualReviewedAt: now,
                  spiritualNote: note
                }
              : s
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleForwardSubmissionToAdmin = useCallback(
    (id: number, note?: string) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === id
              ? {
                  ...s,
                  status: 'forwarded_to_admin',
                  updatedAt: now,
                  spiritualReviewedAt: s.spiritualReviewedAt || now,
                  forwardedToAdmin: true,
                  forwardedToAdminAt: now,
                  forwardedToAdminNote: note ?? s.forwardedToAdminNote
                }
              : s
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleAdminAcknowledgeSubmission = useCallback(
    (id: number, note?: string) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === id
              ? {
                  ...s,
                  status: 'acknowledged_by_admin',
                  updatedAt: now,
                  adminReviewedAt: now,
                  adminNote: note ?? s.adminNote
                }
              : s
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleForwardSubmissionToElders = useCallback(
    (id: number, note?: string) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === id
              ? {
                  ...s,
                  status: 'forwarded_to_elders',
                  updatedAt: now,
                  spiritualReviewedAt: s.spiritualReviewedAt || now,
                  forwardedToElders: true,
                  forwardedToEldersAt: now,
                  forwardedToEldersNote: note ?? s.forwardedToEldersNote
                }
              : s
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleEldersApproveSubmission = useCallback(
    (
      id: number,
      action: 'approve' | 'endorse_assembly' | 'forward_admin' = 'approve',
      note?: string
    ) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) => {
            if (s.id !== id) return s;
            if (action === 'endorse_assembly') {
              return {
                ...s,
                status: 'endorsed_for_assembly',
                updatedAt: now,
                eldersReviewedAt: now,
                eldersNote: note || s.eldersNote,
                endorsedForAssemblyAt: now,
                endorsedForAssemblyNote: note || s.endorsedForAssemblyNote
              };
            }
            if (action === 'forward_admin') {
              return {
                ...s,
                status: 'forwarded_to_admin',
                updatedAt: now,
                eldersReviewedAt: now,
                eldersNote: note || s.eldersNote,
                forwardedToAdmin: true,
                forwardedToAdminAt: now,
                forwardedToAdminNote: note || s.forwardedToAdminNote
              };
            }
            return {
              ...s,
              status: 'approved_by_elders',
              updatedAt: now,
              eldersReviewedAt: now,
              eldersNote: note || s.eldersNote
            };
          })
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleEldersReturnSubmission = useCallback(
    (id: number, note: string) => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => ({
          ...prev,
          submissions: (prev.submissions || []).map((s) =>
            s.id === id
              ? {
                  ...s,
                  status: 'returned_by_elders',
                  updatedAt: now,
                  eldersReviewedAt: now,
                  eldersNote: note
                }
              : s
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleUpdateGovernance = useCallback(
    (updater: (prev: ChurchGovernanceState) => ChurchGovernanceState) => {
      updateAppData(
        (prev) => {
          const emptyGov: ChurchGovernanceState = {
            assemblyMeetings: [],
            councilSessions: [],
            disbursementAuthorizations: [],
            pastoralCases: [],
            ordinanceLogs: [],
            higherUnionDirectives: [],
            correspondenceLogs: [],
            handoverRecords: [],
            fiscalClosings: []
          };
          const currentGov = prev.governance || emptyGov;
          return {
            ...prev,
            governance: updater({
              assemblyMeetings: currentGov.assemblyMeetings || [],
              councilSessions: currentGov.councilSessions || [],
              disbursementAuthorizations: currentGov.disbursementAuthorizations || [],
              pastoralCases: currentGov.pastoralCases || [],
              ordinanceLogs: currentGov.ordinanceLogs || [],
              higherUnionDirectives: currentGov.higherUnionDirectives || [],
              correspondenceLogs: currentGov.correspondenceLogs || [],
              handoverRecords: currentGov.handoverRecords || [],
              fiscalClosings: currentGov.fiscalClosings || []
            })
          };
        },
        { immediate: true }
      );
    },
    [updateAppData]
  );

  // 2019 Master Plan Distribution (Sender -> Sector Receiver Inbox & DB)
  const applyPlansToTargetUnit = (
    prev: AppData,
    targetUnitId: OrgUnitId,
    targetChapel: string | undefined,
    incomingPlans: AnnualPlanItem[],
    mode: 'append' | 'replace'
  ): AppData => {
    const stamped = incomingPlans.map((p) => ({
      ...p,
      id: generateUniqueId()
    }));

    if (targetUnitId === 'children_ministry') {
      const nextPlans =
        mode === 'replace' ? stamped : [...(prev.plans || []), ...stamped];
      return { ...prev, plans: nextPlans };
    }

    const deptMap = { ...(prev.departmentData || {}) };
    if (targetUnitId === 'chapels_dept' && targetChapel) {
      const ws = deptMap.chapels_dept || createEmptyDepartmentWorkspaceData();
      const chPlansMap = { ...(ws.chapelPlans || {}) };
      const existingCh = chPlansMap[targetChapel] || [];
      chPlansMap[targetChapel] = mode === 'replace' ? stamped : [...existingCh, ...stamped];
      deptMap.chapels_dept = { ...ws, chapelPlans: chPlansMap };
      return { ...prev, departmentData: deptMap };
    }

    const ws = deptMap[targetUnitId] || createEmptyDepartmentWorkspaceData();
    deptMap[targetUnitId] = {
      ...ws,
      plans: mode === 'replace' ? stamped : [...(ws.plans || []), ...stamped]
    };
    return { ...prev, departmentData: deptMap };
  };

  const handleDispatchPlans = useCallback(
    (
      packets: Omit<PlanDispatchItem, 'id' | 'sentAt' | 'status'>[],
      autoApplyMode: AutoApplyDispatchMode = 'inbox_only'
    ) => {
      if (!packets.length) return;
      const now = new Date().toISOString();
      const isDirectPush = autoApplyMode === 'push_append' || autoApplyMode === 'push_replace';
      const applyMode: 'append' | 'replace' =
        autoApplyMode === 'push_replace' ? 'replace' : 'append';

      updateAppData(
        (prev) => {
          let nextState = { ...prev };
          const created: PlanDispatchItem[] = packets.map((pkt) => {
            if (isDirectPush) {
              nextState = applyPlansToTargetUnit(
                nextState,
                pkt.targetUnitId,
                pkt.targetChapel,
                pkt.plans,
                applyMode
              );
            }
            return {
              ...pkt,
              id: generateUniqueId(),
              sentAt: now,
              status: isDirectPush ? 'accepted' : 'pending',
              ...(isDirectPush ? { acceptedAt: now, acceptedMode: applyMode } : {})
            };
          });

          return {
            ...nextState,
            planDispatches: [...created, ...(nextState.planDispatches || [])]
          };
        },
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleAcceptDispatchedPlan = useCallback(
    (dispatchId: number, mode: 'append' | 'replace') => {
      const now = new Date().toISOString();
      updateAppData(
        (prev) => {
          const target = (prev.planDispatches || []).find((d) => d.id === dispatchId);
          if (!target) return prev;

          const nextWithPlans = applyPlansToTargetUnit(
            prev,
            target.targetUnitId,
            target.targetChapel,
            target.plans || [],
            mode
          );

          return {
            ...nextWithPlans,
            planDispatches: (nextWithPlans.planDispatches || []).map((d) =>
              d.id === dispatchId
                ? { ...d, status: 'accepted', acceptedAt: now, acceptedMode: mode }
                : d
            )
          };
        },
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleReturnDispatchedPlan = useCallback(
    (dispatchId: number, note: string) => {
      updateAppData(
        (prev) => ({
          ...prev,
          planDispatches: (prev.planDispatches || []).map((d) =>
            d.id === dispatchId ? { ...d, status: 'returned', receiverNote: note } : d
          )
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  const handleDeleteDispatchedPlan = useCallback(
    (dispatchId: number) => {
      updateAppData(
        (prev) => ({
          ...prev,
          planDispatches: (prev.planDispatches || []).filter((d) => d.id !== dispatchId)
        }),
        { immediate: true }
      );
    },
    [updateAppData]
  );

  // Add academic year
  const handleAddYear = (newYear: string) => {
    updateAppData(
      (prev) => ({
        ...prev,
        years: prev.years.includes(newYear) ? prev.years : [...prev.years, newYear]
      }),
      { immediate: true }
    );
    setCurrentYear(newYear);
  };

  // Students handlers
  const currentClassStudents = useMemo(() => {
    if (!appData) return [];
    return appData.students?.[currentYear]?.[selectedClass] || [];
  }, [appData, currentYear, selectedClass]);

  const handleUpdateStudent = (updatedStudent: Student) => {
    updateAppData((prev) => {
      const yearStudents = prev.students?.[currentYear] || {};
      const updatedYearStudents: { [cName: string]: Student[] } = {};

      Object.entries(yearStudents).forEach(([cName, sList]) => {
        updatedYearStudents[cName] = (sList || []).map((s) =>
          String(s.id) === String(updatedStudent.id) ? updatedStudent : s
        );
      });

      return {
        ...prev,
        students: {
          ...prev.students,
          [currentYear]: updatedYearStudents
        }
      };
    });
  };

  const handleAddStudent = (newStudent: Omit<Student, 'id'>) => {
    const studentWithId: Student = {
      ...newStudent,
      id: generateUniqueId()
    };

    updateAppData(
      (prev) => {
        const yearStudents = prev.students?.[currentYear] || {};
        const classStudents = yearStudents[selectedClass] || [];

        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: {
              ...yearStudents,
              [selectedClass]: [...classStudents, studentWithId]
            }
          }
        };
      },
      { immediate: true }
    );
  };

  const handleAddStudentToClass = (targetClass: string, newStudent: Omit<Student, 'id'>) => {
    const studentWithId: Student = {
      ...newStudent,
      id: generateUniqueId()
    };

    updateAppData(
      (prev) => {
        const yearStudents = prev.students?.[currentYear] || {};
        const classStudents = yearStudents[targetClass] || [];

        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: {
              ...yearStudents,
              [targetClass]: [...classStudents, studentWithId]
            }
          }
        };
      },
      { immediate: true }
    );
  };

  const handleAddStudentsBatch = (
    newStudents: Omit<Student, 'id'>[],
    targetClass?: string,
    replaceExisting?: boolean
  ) => {
    if (!newStudents.length) return;
    const destClass = targetClass || selectedClass;
    const studentsWithIds: Student[] = newStudents.map((s) => ({
      ...s,
      id: generateUniqueId()
    }));

    updateAppData(
      (prev) => {
        const yearStudents = { ...(prev.students?.[currentYear] || {}) };
        const existingClassStudents = replaceExisting ? [] : (yearStudents[destClass] || []);

        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: {
              ...yearStudents,
              [destClass]: [...existingClassStudents, ...studentsWithIds]
            }
          }
        };
      },
      { immediate: true }
    );
  };

  const handleAddStudentsMultiClass = (
    studentsByClass: { [className: string]: Omit<Student, 'id'>[] },
    replaceExisting?: boolean
  ) => {
    if (!Object.keys(studentsByClass).length) return;

    updateAppData(
      (prev) => {
        const yearStudents = { ...(prev.students?.[currentYear] || {}) };

        Object.entries(studentsByClass).forEach(([cName, list]) => {
          if (!list || list.length === 0) return;
          const existing = replaceExisting ? [] : (yearStudents[cName] || []);
          const withIds: Student[] = list.map((s) => ({
            ...s,
            id: generateUniqueId()
          }));
          yearStudents[cName] = [...existing, ...withIds];
        });

        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: yearStudents
          }
        };
      },
      { immediate: true }
    );
  };

  const handleDeleteStudent = (studentId: number | string) => {
    updateAppData(
      (prev) => {
        const yearStudents = prev.students?.[currentYear] || {};
        const updatedYearStudents: { [cName: string]: Student[] } = {};

        Object.entries(yearStudents).forEach(([cName, sList]) => {
          updatedYearStudents[cName] = (sList || []).filter(
            (s) => String(s.id) !== String(studentId)
          );
        });

        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: updatedYearStudents
          }
        };
      },
      { immediate: true }
    );
  };

  const handleMoveStudentClass = (
    studentId: number | string,
    sourceClass: string,
    targetClass: string
  ) => {
    if (sourceClass === targetClass) return;
    updateAppData(
      (prev) => {
        const yearStudents = { ...(prev.students?.[currentYear] || {}) };
        const srcList = yearStudents[sourceClass] || [];
        const studentToMove = srcList.find((s) => String(s.id) === String(studentId));
        if (!studentToMove) return prev;

        const newSrcList = srcList.filter((s) => String(s.id) !== String(studentId));
        const destList = yearStudents[targetClass] || [];

        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: {
              ...yearStudents,
              [sourceClass]: newSrcList,
              [targetClass]: [...destList, studentToMove]
            }
          }
        };
      },
      { immediate: true }
    );
  };

  const handleClearClassStudents = (className: string) => {
    updateAppData(
      (prev) => {
        const yearStudents = prev.students?.[currentYear] || {};
        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: {
              ...yearStudents,
              [className]: []
            }
          }
        };
      },
      { immediate: true }
    );
  };

  const handleClearClassScores = (className: string) => {
    updateAppData(
      (prev) => {
        const yearStudents = prev.students?.[currentYear] || {};
        const classStudents = yearStudents[className] || [];
        const cleared = classStudents.map((s) => ({
          ...s,
          m1: 0,
          m2: 0,
          m3: 0,
          m4: 0,
          m5: 0,
          m6: 0,
          m7: 0
        }));
        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: {
              ...yearStudents,
              [className]: cleared
            }
          }
        };
      },
      { immediate: true }
    );
  };

  const handleSetClassAge = (className: string, newAge: string) => {
    updateAppData(
      (prev) => {
        const yearStudents = prev.students?.[currentYear] || {};
        const classStudents = yearStudents[className] || [];
        const updatedList = classStudents.map((s) => ({
          ...s,
          age: newAge
        }));

        return {
          ...prev,
          students: {
            ...prev.students,
            [currentYear]: {
              ...yearStudents,
              [className]: updatedList
            }
          }
        };
      },
      { immediate: true }
    );
  };

  // Attendance handlers
  const handleAddAttendance = (record: Omit<AbsenteeRecord, 'id'>) => {
    const recWithId: AbsenteeRecord = {
      ...record,
      id: generateUniqueId()
    };
    updateAppData((prev) => ({
      ...prev,
      attendance: [...(prev.attendance || []), recWithId]
    }));
  };

  const handleAddAttendanceBatch = (records: Omit<AbsenteeRecord, 'id'>[]) => {
    if (!records.length) return;
    const withIds: AbsenteeRecord[] = records.map((r) => ({
      ...r,
      id: generateUniqueId()
    }));
    updateAppData((prev) => ({
      ...prev,
      attendance: [...(prev.attendance || []), ...withIds]
    }));
  };

  const handleDeleteAttendance = (id: number) => {
    updateAppData((prev) => ({
      ...prev,
      attendance: (prev.attendance || []).filter((a) => a.id !== id)
    }));
  };

  // 40-Week Structured Attendance Handlers
  const handleUpdateStudentWeeklyAttendance = (
    year: string,
    className: string,
    studentId: number | string,
    week: number,
    status: WeeklyAttendanceStatus
  ) => {
    updateAppData((prev) => {
      const yearAtt = prev.weeklyAttendance?.[year] || {};
      const classAtt = yearAtt[className] || {};
      const studentAtt = classAtt[studentId] || {};

      const updatedStudentAtt = {
        ...studentAtt,
        [week]: status
      };

      return {
        ...prev,
        weeklyAttendance: {
          ...prev.weeklyAttendance,
          [year]: {
            ...yearAtt,
            [className]: {
              ...classAtt,
              [studentId]: updatedStudentAtt
            }
          }
        }
      };
    });
  };

  const handleBatchUpdateWeeklyAttendance = (
    year: string,
    className: string,
    week: number,
    statusUpdates: { [studentId: string]: WeeklyAttendanceStatus },
    weekDate?: string
  ) => {
    updateAppData((prev) => {
      const yearAtt = prev.weeklyAttendance?.[year] || {};
      const classAtt = { ...(yearAtt[className] || {}) };

      Object.entries(statusUpdates).forEach(([sId, stat]) => {
        const studentAtt = classAtt[sId] || {};
        classAtt[sId] = {
          ...studentAtt,
          [week]: stat
        };
      });

      const updatedDates = weekDate
        ? {
            ...prev.weekDates,
            [year]: {
              ...(prev.weekDates?.[year] || {}),
              [week]: weekDate
            }
          }
        : prev.weekDates;

      return {
        ...prev,
        weekDates: updatedDates,
        weeklyAttendance: {
          ...prev.weeklyAttendance,
          [year]: {
            ...yearAtt,
            [className]: classAtt
          }
        }
      };
    });
  };

  const handleSetWeekDate = (year: string, week: number, dateStr: string) => {
    updateAppData((prev) => ({
      ...prev,
      weekDates: {
        ...prev.weekDates,
        [year]: {
          ...(prev.weekDates?.[year] || {}),
          [week]: dateStr
        }
      }
    }));
  };

  const handleClearWeekAttendance = (year: string, className: string, week: number) => {
    updateAppData((prev) => {
      const yearAtt = prev.weeklyAttendance?.[year] || {};
      const classAtt = { ...(yearAtt[className] || {}) };

      Object.keys(classAtt).forEach((sId) => {
        if (classAtt[sId] && classAtt[sId][week]) {
          const updatedStudent = { ...classAtt[sId] };
          delete updatedStudent[week];
          classAtt[sId] = updatedStudent;
        }
      });

      return {
        ...prev,
        weeklyAttendance: {
          ...prev.weeklyAttendance,
          [year]: {
            ...yearAtt,
            [className]: classAtt
          }
        }
      };
    });
  };

  // Choir handlers
  const handleAddChoirMember = (member: Omit<ChoirMember, 'id'>) => {
    const mWithId: ChoirMember = {
      ...member,
      id: generateUniqueId()
    };
    updateAppData((prev) => ({
      ...prev,
      choirMembers: [...(prev.choirMembers || []), mWithId]
    }));
  };

  const handleAddChoirMembersBatch = (members: Omit<ChoirMember, 'id'>[]) => {
    if (!members.length) return;
    const withIds: ChoirMember[] = members.map((m) => ({
      ...m,
      id: generateUniqueId()
    }));
    updateAppData((prev) => ({
      ...prev,
      choirMembers: [...(prev.choirMembers || []), ...withIds]
    }));
  };

  const handleUpdateChoirMember = (updated: ChoirMember) => {
    updateAppData((prev) => ({
      ...prev,
      choirMembers: (prev.choirMembers || []).map((m) => (m.id === updated.id ? updated : m))
    }));
  };

  const handleDeleteChoirMember = (id: number) => {
    updateAppData((prev) => ({
      ...prev,
      choirMembers: (prev.choirMembers || []).filter((m) => m.id !== id)
    }));
  };

  const handleAddChoirGroup = (groupName: string) => {
    updateAppData((prev) => ({
      ...prev,
      choirGroups: [...(prev.choirGroups || []), groupName]
    }));
  };

  // Spiritual handlers
  const handleAddSpiritualMember = (member: Omit<SpiritualMember, 'id'>) => {
    const mWithId: SpiritualMember = {
      ...member,
      id: generateUniqueId()
    };
    updateAppData((prev) => ({
      ...prev,
      spiritualMembers: [...(prev.spiritualMembers || []), mWithId]
    }));
  };

  const handleAddSpiritualMembersBatch = (members: Omit<SpiritualMember, 'id'>[]) => {
    if (!members.length) return;
    const withIds: SpiritualMember[] = members.map((m) => ({
      ...m,
      id: generateUniqueId()
    }));
    updateAppData((prev) => ({
      ...prev,
      spiritualMembers: [...(prev.spiritualMembers || []), ...withIds]
    }));
  };

  const handleUpdateSpiritualMember = (updated: SpiritualMember) => {
    updateAppData((prev) => ({
      ...prev,
      spiritualMembers: (prev.spiritualMembers || []).map((m) => (m.id === updated.id ? updated : m))
    }));
  };

  const handleDeleteSpiritualMember = (id: number) => {
    updateAppData((prev) => ({
      ...prev,
      spiritualMembers: (prev.spiritualMembers || []).filter((m) => m.id !== id)
    }));
  };

  const handleAddSpiritualGroup = (groupName: string) => {
    updateAppData((prev) => ({
      ...prev,
      spiritualGroups: [...(prev.spiritualGroups || []), groupName]
    }));
  };

  // Church Children handlers (strictly scoped when loggedInChapel is active)
  const handleAddChurchChild = (newChild: Omit<ChurchChild, 'id'>) => {
    const enforcedChapel = loggedInChapel
      ? mapToOfficialChapel(loggedInChapel)
      : mapToOfficialChapel(newChild.chapel || DEFAULT_CHAPELS[0]);
    const childWithId: ChurchChild = {
      ...newChild,
      chapel: enforcedChapel,
      id: generateUniqueId()
    };
    updateAppData(
      (prev) => ({
        ...prev,
        chapels: DEFAULT_CHAPELS,
        churchChildren: [...(prev.churchChildren || []), childWithId]
      }),
      { immediate: true }
    );
  };

  const handleUpdateChurchChild = (updatedChild: ChurchChild) => {
    const enforcedChapel = loggedInChapel
      ? mapToOfficialChapel(loggedInChapel)
      : mapToOfficialChapel(updatedChild.chapel || DEFAULT_CHAPELS[0]);

    updateAppData((prev) => ({
      ...prev,
      chapels: DEFAULT_CHAPELS,
      churchChildren: (prev.churchChildren || []).map((c) => {
        if (c.id !== updatedChild.id) return c;
        if (loggedInChapel && mapToOfficialChapel(c.chapel || '') !== enforcedChapel) {
          return c;
        }
        return { ...updatedChild, chapel: enforcedChapel };
      })
    }));
  };

  const handleDeleteChurchChild = (id: number) => {
    updateAppData((prev) => ({
      ...prev,
      churchChildren: (prev.churchChildren || []).filter((c) => {
        if (c.id !== id) return true;
        if (loggedInChapel && mapToOfficialChapel(c.chapel || '') !== mapToOfficialChapel(loggedInChapel)) {
          return true;
        }
        return false;
      })
    }));
  };

  const handleBatchAddChurchChildren = (
    children: Omit<ChurchChild, 'id'>[],
    mode: 'append' | 'replace' = 'append'
  ) => {
    if (!children.length) return;
    const targetChapel = loggedInChapel ? mapToOfficialChapel(loggedInChapel) : null;
    const filteredIncoming = (targetChapel
      ? children.filter((c) => mapToOfficialChapel(c.chapel || targetChapel) === targetChapel)
      : children
    ).map((c) => ({
      ...c,
      chapel: targetChapel || mapToOfficialChapel(c.chapel || DEFAULT_CHAPELS[0])
    }));
    if (!filteredIncoming.length) return;

    updateAppData(
      (prev) => {
        if (mode === 'replace') {
          const withIds: ChurchChild[] = filteredIncoming.map((c) => ({
            ...c,
            id: generateUniqueId()
          }));
          if (targetChapel) {
            // Only replace the logged-in chapel's children, preserving other chapels
            const others = (prev.churchChildren || []).filter(
              (c) => mapToOfficialChapel(c.chapel || '') !== targetChapel
            );
            return {
              ...prev,
              chapels: DEFAULT_CHAPELS,
              churchChildren: [...others, ...withIds]
            };
          }
          return {
            ...prev,
            chapels: DEFAULT_CHAPELS,
            churchChildren: withIds
          };
        }

        // Smart merge on append: enrich missing fields (e.g. phone, parentName, residence) on matching children and avoid duplicates
        const existingList = [...(prev.churchChildren || [])];
        const keyToIndex = new Map<string, number>();
        existingList.forEach((item, idx) => {
          const key = `${normalizeAmharicSearchText(item.name)}|${mapToOfficialChapel(item.chapel || '')}`;
          if (!keyToIndex.has(key)) keyToIndex.set(key, idx);
        });

        filteredIncoming.forEach((incoming) => {
          const key = `${normalizeAmharicSearchText(incoming.name)}|${mapToOfficialChapel(incoming.chapel || '')}`;
          const existingIdx = keyToIndex.get(key);
          if (existingIdx !== undefined) {
            const cur = existingList[existingIdx];
            existingList[existingIdx] = {
              ...cur,
              memberCode: cur.memberCode || incoming.memberCode,
              familyCode: cur.familyCode || incoming.familyCode,
              gender: cur.gender || incoming.gender,
              age:
                cur.age !== undefined && cur.age !== null && cur.age !== ''
                  ? cur.age
                  : incoming.age,
              educationLevel: cur.educationLevel || incoming.educationLevel,
              occupation: cur.occupation || incoming.occupation,
              parentName: cur.parentName || incoming.parentName,
              phone: cur.phone || incoming.phone,
              residence: cur.residence || incoming.residence,
              fellowshipOrVillage: cur.fellowshipOrVillage || incoming.fellowshipOrVillage
            };
          } else {
            keyToIndex.set(key, existingList.length);
            existingList.push({
              ...incoming,
              id: generateUniqueId()
            });
          }
        });

        return {
          ...prev,
          chapels: DEFAULT_CHAPELS,
          churchChildren: existingList
        };
      },
      { immediate: true }
    );
  };

  const handleClearChurchChildren = (chapelFilter?: string | string[]) => {
    updateAppData(
      (prev) => {
        // When a chapel leader is logged in, NEVER allow clearing any other chapel
        if (loggedInChapel) {
          const ownTarget = mapToOfficialChapel(loggedInChapel);
          return {
            ...prev,
            churchChildren: (prev.churchChildren || []).filter(
              (child) => mapToOfficialChapel(child.chapel || '') !== ownTarget
            )
          };
        }

        if (Array.isArray(chapelFilter) && chapelFilter.length > 0) {
          const normTargets = chapelFilter.map((c) => mapToOfficialChapel(c || ''));
          return {
            ...prev,
            churchChildren: (prev.churchChildren || []).filter(
              (child) => !normTargets.includes(mapToOfficialChapel(child.chapel || ''))
            )
          };
        }

        if (typeof chapelFilter === 'string' && chapelFilter && chapelFilter !== 'all') {
          const normTarget = mapToOfficialChapel(chapelFilter);
          return {
            ...prev,
            churchChildren: (prev.churchChildren || []).filter(
              (child) => mapToOfficialChapel(child.chapel || '') !== normTarget
            )
          };
        }

        return {
          ...prev,
          churchChildren: []
        };
      },
      { immediate: true }
    );
  };

  const handleEnrollChildToSundaySchool = (child: ChurchChild, targetClass: string) => {
    handleAddStudentToClass(targetClass, {
      name: child.name,
      gender: child.gender || 'ወ',
      age: child.age !== undefined && child.age !== '' ? child.age : 7,
      chapel: child.chapel,
      parentName: child.parentName,
      phone: child.phone,
      m1: 0,
      m2: 0,
      m3: 0,
      m4: 0,
      m5: 0,
      m6: 0,
      m7: 0,
      total: 0
    });
  };

  const handleImportMissingStudentsToChurchChildren = (
    missingStudents: { name: string; gender: string; age: number | string; className: string; chapel?: string; phone?: string }[]
  ) => {
    if (!missingStudents.length) return;
    const toAdd: ChurchChild[] = missingStudents.map((st) => ({
      id: generateUniqueId(),
      name: st.name,
      gender: st.gender || 'ወ',
      age: st.age !== undefined && st.age !== '' ? st.age : 7,
      chapel: loggedInChapel ? mapToOfficialChapel(loggedInChapel) : (st.chapel ? mapToOfficialChapel(st.chapel) : DEFAULT_CHAPELS[0]),
      phone: st.phone,
      residence: 'ብርብር ከተማ',
      notes: `ከሰንበት ት/ቤት (${st.className}) የተወሰደ`,
      registeredDate: new Date().toISOString().split('T')[0]
    }));
    updateAppData(
      (prev) => ({
        ...prev,
        churchChildren: [...(prev.churchChildren || []), ...toAdd]
      }),
      { immediate: true }
    );
  };

  const handleDeleteChapel = (chapelName: string) => {
    if (loggedInChapel) return; // Chapel leaders cannot delete chapels
    updateAppData(
      (prev) => {
        const currentChapels = prev.chapels || DEFAULT_CHAPELS;
        const updatedChapels = currentChapels.filter((c) => c !== chapelName);
        const fallbackChapel = updatedChapels.length > 0 ? updatedChapels[0] : 'ያልተገለጸ ቻፕል';
        const updatedChildren = (prev.churchChildren || []).map((child) => {
          if (child.chapel === chapelName) {
            return { ...child, chapel: fallbackChapel };
          }
          return child;
        });
        return {
          ...prev,
          chapels: updatedChapels.length > 0 ? updatedChapels : ['ዋናው ማዕከል ቻፕል'],
          churchChildren: updatedChildren
        };
      },
      { immediate: true }
    );
  };

  // General Church Members handlers (strictly locked to 10 official chapels, auto-coded & chapel-ordered)
  const handleBatchAddChurchMembers = (
    members: ChurchMember[],
    mode: 'append' | 'replace' | 'refresh_merge' = 'append',
    baselineYear?: number
  ) => {
    if (!members.length) return;
    const targetChapel = loggedInChapel ? mapToOfficialChapel(loggedInChapel) : null;
    const sanitizedMembers = members
      .map((m) => ({
        ...m,
        chapel: targetChapel || mapToOfficialChapel(m.chapel || '')
      }))
      .filter((m) => !targetChapel || mapToOfficialChapel(m.chapel || '') === targetChapel);

    if (!sanitizedMembers.length) return;

    updateAppData(
      (prev) => {
        if (mode === 'replace') {
          if (targetChapel) {
            const others = (prev.churchMembers || []).filter(
              (m) => mapToOfficialChapel(m.chapel || '') !== targetChapel
            );
            const combined = assignSequentialCodesAndSortMembers([...others, ...sanitizedMembers]);
            return {
              ...prev,
              chapels: DEFAULT_CHAPELS,
              churchMembers: combined
            };
          }
          return {
            ...prev,
            chapels: DEFAULT_CHAPELS,
            ageReferenceYear: baselineYear ?? prev.ageReferenceYear ?? 2017,
            churchMembers: assignSequentialCodesAndSortMembers(sanitizedMembers)
          };
        }

        if (mode === 'refresh_merge') {
          const existingList = [...(prev.churchMembers || [])];
          const indexByCode = new Map<string, number>();
          const indexByNameChapel = new Map<string, number>();

          existingList.forEach((em, idx) => {
            const chapelKey = mapToOfficialChapel(em.chapel || '');
            if (targetChapel && chapelKey !== targetChapel) return;
            const normCode = em.memberCode ? normalizeCodeForLookup(em.memberCode) : '';
            if (normCode && !indexByCode.has(normCode)) {
              indexByCode.set(normCode, idx);
            }
            const nameKey = `${normalizeAmharicSearchText(em.name)}|${chapelKey}`;
            if (em.name && !indexByNameChapel.has(nameKey)) {
              indexByNameChapel.set(nameKey, idx);
            }
          });

          sanitizedMembers.forEach((inc) => {
            const incChapel = mapToOfficialChapel(inc.chapel || '');
            const incCodeNorm = inc.memberCode ? normalizeCodeForLookup(inc.memberCode) : '';
            const incNameKey = `${normalizeAmharicSearchText(inc.name)}|${incChapel}`;

            let matchIdx = incCodeNorm ? indexByCode.get(incCodeNorm) : undefined;
            if (matchIdx === undefined) {
              matchIdx = indexByNameChapel.get(incNameKey);
            }

            if (matchIdx !== undefined) {
              const cur = existingList[matchIdx];
              const mergedServiceRoles =
                inc.serviceRoles && inc.serviceRoles.length > 0
                  ? Array.from(new Set([...(cur.serviceRoles || []), ...inc.serviceRoles]))
                  : cur.serviceRoles;
              const mergedCourses =
                inc.spiritualCourses && inc.spiritualCourses.length > 0
                  ? Array.from(new Set([...(cur.spiritualCourses || []), ...inc.spiritualCourses]))
                  : cur.spiritualCourses;

              existingList[matchIdx] = {
                ...cur,
                memberCode: cur.memberCode || inc.memberCode,
                familyCode: inc.familyCode || cur.familyCode,
                name: inc.name || cur.name,
                gender: inc.gender || cur.gender,
                age:
                  inc.age !== undefined && inc.age !== null && String(inc.age).trim() !== ''
                    ? inc.age
                    : cur.age,
                educationLevel: inc.educationLevel || cur.educationLevel,
                occupation: inc.occupation || cur.occupation,
                isBaptized: inc.isBaptized !== undefined ? inc.isBaptized : cur.isBaptized,
                takesLordsSupper:
                  inc.takesLordsSupper !== undefined ? inc.takesLordsSupper : cur.takesLordsSupper,
                paysTithe: inc.paysTithe !== undefined ? inc.paysTithe : cur.paysTithe,
                chapel: incChapel,
                parentName: inc.parentName || cur.parentName,
                phone: inc.phone || cur.phone,
                residence: inc.residence || cur.residence,
                relationToHead: inc.relationToHead || cur.relationToHead,
                maritalStatus: inc.maritalStatus || cur.maritalStatus,
                womenCategory: inc.womenCategory || cur.womenCategory,
                serviceRoles: mergedServiceRoles,
                evangelismStatus: inc.evangelismStatus || cur.evangelismStatus,
                spiritualCourses: mergedCourses,
                sheetName: inc.sheetName || cur.sheetName
              };
            } else {
              const nextIdx = existingList.length;
              existingList.push({
                ...inc,
                id: inc.id && inc.id > 0 ? inc.id : generateUniqueId(),
                chapel: incChapel
              });
              if (incCodeNorm && !indexByCode.has(incCodeNorm)) {
                indexByCode.set(incCodeNorm, nextIdx);
              }
              if (inc.name && !indexByNameChapel.has(incNameKey)) {
                indexByNameChapel.set(incNameKey, nextIdx);
              }
            }
          });

          return {
            ...prev,
            chapels: DEFAULT_CHAPELS,
            ageReferenceYear:
              !targetChapel && baselineYear !== undefined
                ? baselineYear
                : prev.ageReferenceYear ?? 2017,
            churchMembers: assignSequentialCodesAndSortMembers(existingList)
          };
        }

        return {
          ...prev,
          chapels: DEFAULT_CHAPELS,
          churchMembers: assignSequentialCodesAndSortMembers([...(prev.churchMembers || []), ...sanitizedMembers])
        };
      },
      { immediate: true }
    );
  };

  // Annual bulk age increment across all members/children (STRICTLY ADMIN-ONLY)
  const handleBulkIncrementAges = useCallback(
    (options: Omit<BulkAgeIncrementOptions, 'targetAcademicYear'>): BulkAgeIncrementStats | null => {
      if (currentUserRole !== 'admin') return null;
      const currentSnapshot = latestDataRef.current || appData;
      if (!currentSnapshot) return null;

      const { stats } = applyBulkAgeIncrementToAppData(currentSnapshot, {
        ...options,
        targetAcademicYear: currentYear
      });

      updateAppData(
        (prev) =>
          applyBulkAgeIncrementToAppData(prev, {
            ...options,
            targetAcademicYear: currentYear
          }).updatedData,
        { immediate: true }
      );

      setAgeSyncFeedback(
        `✓ የሁሉም አባላት ዕድሜ ከ${stats.fromYear} ወደ ${stats.toYear} ዓ/ም (${stats.deltaYears > 0 ? `+${stats.deltaYears}` : stats.deltaYears} ዓመት) በአንዴ ዘምኗል! (አባላት፦ ${stats.membersUpdated}፣ ልጆች፦ ${stats.childrenUpdated})`
      );
      setTimeout(() => setAgeSyncFeedback(''), 8000);
      return stats;
    },
    [appData, currentUserRole, currentYear, updateAppData]
  );

  const handleAddChurchMember = (newMember: Omit<ChurchMember, 'id'>): ChurchMember => {
    const enforcedChapel = loggedInChapel
      ? mapToOfficialChapel(loggedInChapel)
      : mapToOfficialChapel(newMember.chapel || '');
    const currentList = (latestDataRef.current || appData)?.churchMembers || [];
    const normalizedFamilyCode = newMember.familyCode
      ? getRootFamilyBaseCode(newMember.familyCode, enforcedChapel)
      : undefined;

    const assignedCode =
      (newMember.memberCode && newMember.memberCode.trim()) ||
      (normalizedFamilyCode
        ? getNextFamilySubCode(currentList, normalizedFamilyCode, enforcedChapel)
        : getNextMemberCodeForChapel(currentList, enforcedChapel));

    const newId = generateUniqueId();
    const initialMember: ChurchMember = {
      ...newMember,
      familyCode: normalizedFamilyCode,
      memberCode: assignedCode,
      chapel: enforcedChapel,
      id: newId
    };

    let finalSavedMember: ChurchMember = initialMember;

    updateAppData(
      (prev) => {
        const prevMembers = prev.churchMembers || [];
        // Avoid stale-ref code collision: if assignedCode already exists in prevMembers, clear so Pass 2 computes fresh next code
        const normAssigned = normalizeCodeForLookup(assignedCode);
        const hasCollision =
          Boolean(normAssigned) &&
          prevMembers.some((m) => normalizeCodeForLookup(m.memberCode) === normAssigned);

        const candidate: ChurchMember = {
          ...initialMember,
          memberCode: hasCollision ? undefined : initialMember.memberCode
        };

        const nextMembers = assignSequentialCodesAndSortMembers([...prevMembers, candidate]);
        const saved = nextMembers.find((m) => m.id === newId) || candidate;
        finalSavedMember = saved;

        // Also sync 0-14 children directly into churchChildren ("የልጆች ቋት") with their memberCode & familyCode
        const ageNum =
          typeof saved.age === 'number' ? saved.age : parseInt(String(saved.age ?? ''), 10);
        let nextChildren = prev.churchChildren || [];
        if (!isNaN(ageNum) && ageNum >= 0 && ageNum <= 14) {
          const normChildName = normalizeAmharicSearchText(saved.name);
          const existingIdx = nextChildren.findIndex(
            (c) =>
              (c.memberCode &&
                saved.memberCode &&
                normalizeCodeForLookup(c.memberCode) === normalizeCodeForLookup(saved.memberCode)) ||
              (normalizeAmharicSearchText(c.name) === normChildName &&
                mapToOfficialChapel(c.chapel || '') === enforcedChapel)
          );
          const syncedChildFields: Omit<ChurchChild, 'id'> = {
            memberCode: saved.memberCode,
            familyCode: saved.familyCode,
            name: saved.name,
            gender: saved.gender === 'ሴ' ? 'ሴ' : 'ወ',
            age: ageNum,
            educationLevel:
              saved.educationLevel ||
              (ageNum <= 3
                ? 'ጨቅላ/ያልጀመረ'
                : ageNum <= 6
                ? `መዋዕለ ሕፃናት (KG ${Math.min(3, Math.max(1, ageNum - 3))})`
                : `${ageNum - 6}ኛ ክፍል`),
            occupation: saved.occupation || (ageNum <= 3 ? 'የቤት ውስጥ' : 'ተማሪ'),
            chapel: enforcedChapel,
            parentName: saved.parentName,
            phone: saved.phone,
            residence: saved.residence,
            fellowshipOrVillage: saved.residence,
            registeredDate: saved.registeredDate || new Date().toISOString().split('T')[0]
          };

          if (existingIdx >= 0) {
            nextChildren = nextChildren.map((c, idx) =>
              idx === existingIdx
                ? {
                    ...c,
                    ...syncedChildFields,
                    memberCode: saved.memberCode || c.memberCode,
                    familyCode: saved.familyCode || c.familyCode
                  }
                : c
            );
          } else {
            nextChildren = [...nextChildren, { ...syncedChildFields, id: generateUniqueId() }];
          }
        }

        return {
          ...prev,
          chapels: DEFAULT_CHAPELS,
          churchMembers: nextMembers,
          churchChildren: nextChildren
        };
      },
      { immediate: true }
    );

    return finalSavedMember;
  };

  const handleUpdateChurchMember = (updatedMember: ChurchMember) => {
    const enforcedChapel = loggedInChapel
      ? mapToOfficialChapel(loggedInChapel)
      : mapToOfficialChapel(updatedMember.chapel || '');

    updateAppData(
      (prev) => {
        const prevMembers = prev.churchMembers || [];
        const targetExisting = prevMembers.find((m) => m.id === updatedMember.id);
        const oldMemberCode = targetExisting?.memberCode;
        const oldNormName = targetExisting ? normalizeAmharicSearchText(targetExisting.name) : '';

        const mapped = prevMembers.map((m) => {
          if (m.id !== updatedMember.id) return m;
          if (loggedInChapel && mapToOfficialChapel(m.chapel || '') !== enforcedChapel) {
            return m;
          }
          const chapelChanged = mapToOfficialChapel(m.chapel || '') !== enforcedChapel;
          const resolvedFamilyCode = updatedMember.familyCode
            ? getRootFamilyBaseCode(updatedMember.familyCode, enforcedChapel)
            : undefined;
          const prevFamilyNorm = normalizeCodeForLookup(m.familyCode);
          const nextFamilyNorm = normalizeCodeForLookup(resolvedFamilyCode);
          const prevSubSeq = parseChapelCodeParts(m.memberCode, enforcedChapel)?.subSeq ?? null;
          const familyLinkedChanged = Boolean(nextFamilyNorm) && nextFamilyNorm !== prevFamilyNorm;
          const familyUnlinkedToStandalone =
            Boolean(prevFamilyNorm || prevSubSeq !== null) && !nextFamilyNorm;
          const explicitClearCode =
            updatedMember.memberCode === '' || updatedMember.memberCode === undefined;

          return {
            ...updatedMember,
            chapel: enforcedChapel,
            familyCode: resolvedFamilyCode,
            memberCode:
              chapelChanged || explicitClearCode || familyLinkedChanged || familyUnlinkedToStandalone
                ? undefined
                : updatedMember.memberCode
          };
        });

        const nextMembers = assignSequentialCodesAndSortMembers(mapped);
        const savedUpdated = nextMembers.find((m) => m.id === updatedMember.id);

        // Keep matching churchChildren row synced with updated memberCode / familyCode
        let nextChildren = prev.churchChildren || [];
        if (savedUpdated) {
          nextChildren = nextChildren.map((c) => {
            const matchesByCode =
              Boolean(oldMemberCode) &&
              Boolean(c.memberCode) &&
              normalizeCodeForLookup(c.memberCode) === normalizeCodeForLookup(oldMemberCode);
            const matchesByName =
              oldNormName &&
              normalizeAmharicSearchText(c.name) === oldNormName &&
              mapToOfficialChapel(c.chapel || '') === enforcedChapel;

            if (!matchesByCode && !matchesByName) return c;
            return {
              ...c,
              memberCode: savedUpdated.memberCode,
              familyCode: savedUpdated.familyCode,
              name: savedUpdated.name,
              gender: savedUpdated.gender === 'ሴ' ? 'ሴ' : 'ወ',
              age: savedUpdated.age ?? c.age,
              chapel: enforcedChapel,
              parentName: savedUpdated.parentName ?? c.parentName,
              phone: savedUpdated.phone ?? c.phone,
              residence: savedUpdated.residence ?? c.residence
            };
          });
        }

        return {
          ...prev,
          churchMembers: nextMembers,
          churchChildren: nextChildren
        };
      },
      { immediate: true }
    );
  };

  const handleDeleteChurchMember = (id: number) => {
    updateAppData(
      (prev) => ({
        ...prev,
        churchMembers: (prev.churchMembers || []).filter((m) => {
          if (m.id !== id) return true;
          if (loggedInChapel && mapToOfficialChapel(m.chapel || '') !== mapToOfficialChapel(loggedInChapel)) {
            return true;
          }
          return false;
        })
      }),
      { skipUnifiedSync: true }
    );
  };

  const handleResolveDuplicateChurchMembers = (
    updatedPrimaries: ChurchMember[],
    mergePairs: Array<{ fromId: number; intoId: number }>
  ) => {
    updateAppData(
      (prev) => applyDuplicateResolutionsToAppData(prev, updatedPrimaries, mergePairs, loggedInChapel),
      { immediate: true }
    );
  };

  const handleBatchUpdateFamilyMembers = (
    memberUpdates: ChurchMember[],
    childUpdates: ChurchChild[] = []
  ) => {
    const scopedChapel = loggedInChapel ? mapToOfficialChapel(loggedInChapel) : null;
    const memberMap = new Map<number, ChurchMember>();
    memberUpdates.forEach((m) => {
      if (scopedChapel && mapToOfficialChapel(m.chapel || '') !== scopedChapel) return;
      memberMap.set(m.id, m);
    });
    const childMap = new Map<number, ChurchChild>();
    childUpdates.forEach((c) => {
      if (scopedChapel && mapToOfficialChapel(c.chapel || '') !== scopedChapel) return;
      childMap.set(c.id, c);
    });

    updateAppData(
      (prev) => {
        const nextMembersRaw = (prev.churchMembers || []).map((m) => {
          const upd = memberMap.get(m.id);
          if (!upd) return m;
          return {
            ...upd,
            chapel: mapToOfficialChapel(upd.chapel || m.chapel || '')
          };
        });
        const nextMembers = assignSequentialCodesAndSortMembers(nextMembersRaw);
        const nextChildren = (prev.churchChildren || []).map((c) => {
          const upd = childMap.get(c.id);
          if (!upd) return c;
          return {
            ...upd,
            chapel: mapToOfficialChapel(upd.chapel || c.chapel || '')
          };
        });
        return {
          ...prev,
          churchMembers: nextMembers,
          churchChildren: nextChildren
        };
      },
      { immediate: true }
    );
  };

  const handleDeleteFamilyGroup = (memberIds: number[], childIdsToDelete: number[] = []) => {
    if (loggedInChapel) return;
    const memberIdSet = new Set(memberIds);
    const childIdSet = new Set(childIdsToDelete);
    updateAppData(
      (prev) => ({
        ...prev,
        churchMembers: (prev.churchMembers || []).filter((m) => !memberIdSet.has(m.id)),
        churchChildren:
          childIdSet.size > 0
            ? (prev.churchChildren || []).filter((c) => !childIdSet.has(c.id))
            : prev.churchChildren || []
      }),
      { immediate: true, skipUnifiedSync: true }
    );
  };

  const handleClearChurchMembers = (chapelFilter?: string) => {
    updateAppData(
      (prev) => {
        const scoped = loggedInChapel || chapelFilter;
        if (scoped) {
          const targetChapel = mapToOfficialChapel(scoped);
          return {
            ...prev,
            churchMembers: (prev.churchMembers || []).filter(
              (m) => mapToOfficialChapel(m.chapel || '') !== targetChapel
            )
          };
        }
        return {
          ...prev,
          churchMembers: []
        };
      },
      { immediate: true, skipUnifiedSync: true }
    );
  };

  // Plan handlers
  const handleUpdatePlan = (updatedPlan: AnnualPlanItem) => {
    updateAppData((prev) => ({
      ...prev,
      plans: (prev.plans || []).map((p) => (p.id === updatedPlan.id ? updatedPlan : p))
    }));
  };

  const handleAddPlan = (newPlan: Omit<AnnualPlanItem, 'id'>) => {
    const planWithId: AnnualPlanItem = {
      ...newPlan,
      id: generateUniqueId()
    };
    updateAppData((prev) => ({
      ...prev,
      plans: [...(prev.plans || []), planWithId]
    }));
  };

  const handleDeletePlan = (id: number) => {
    updateAppData((prev) => ({
      ...prev,
      plans: (prev.plans || []).filter((p) => p.id !== id)
    }));
  };

  const handleImportPlans = (newPlans: AnnualPlanItem[]) => {
    updateAppData((prev) => ({
      ...prev,
      plans: newPlans
    }));
  };

  // Teacher handlers
  const handleUpdateTeacher = (updatedTeacher: Teacher) => {
    updateAppData((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === updatedTeacher.id ? updatedTeacher : t))
    }));
  };

  const handleBulkUpdateTeacherPins = (newPin: string) => {
    const cleaned = newPin.trim();
    if (!cleaned) return;
    updateAppData(
      (prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => ({ ...t, pin: cleaned }))
      }),
      { immediate: true }
    );
  };

  const handleAddTeacher = (newTeacher: Omit<Teacher, 'id'>) => {
    const tWithId: Teacher = {
      ...newTeacher,
      id: generateUniqueId()
    };
    updateAppData((prev) => ({
      ...prev,
      teachers: [...prev.teachers, tWithId]
    }));
  };

  const handleDeleteTeacher = (id: number) => {
    updateAppData((prev) => ({
      ...prev,
      teachers: prev.teachers.filter((t) => t.id !== id)
    }));
  };

  // Subjects handlers
  const handleAddSubject = (subjectName: string) => {
    updateAppData((prev) => ({
      ...prev,
      subjects: [...prev.subjects, subjectName]
    }));
  };

  const handleDeleteSubject = (index: number) => {
    updateAppData((prev) => {
      const nextSubs = [...prev.subjects];
      nextSubs.splice(index, 1);
      return {
        ...prev,
        subjects: nextSubs
      };
    });
  };

  const handleUpdateClassSubjects = (newClassSubjects: { [className: string]: string[] }) => {
    updateAppData((prev) => ({
      ...prev,
      classSubjects: newClassSubjects
    }));
  };

  const handleReorderTeachers = (reorderedTeachers: Teacher[]) => {
    updateAppData((prev) => ({
      ...prev,
      teachers: reorderedTeachers
    }));
  };

  // Save Role, Organizational Units & Chapel PINs (Super Admin Controlled)
  const handleSavePins = (
    adminPin: string,
    leaderPin: string,
    chapelPins?: { [chapelName: string]: string },
    unitPins?: { [unitId: string]: string },
    childrenCoordinatorPin?: string,
    youthCoordinatorPin?: string
  ) => {
    updateAppData(
      (prev) => {
        const mergedUnits = {
          ...DEFAULT_ORG_UNIT_PINS,
          ...(prev.pins?.units || {}),
          ...(unitPins || {}),
          children_ministry: unitPins?.children_ministry || leaderPin
        };
        return {
          ...prev,
          pins: {
            admin: adminPin,
            leader: mergedUnits.children_ministry || leaderPin,
            childrenCoordinator:
              childrenCoordinatorPin ?? prev.pins?.childrenCoordinator ?? '5679',
            youthCoordinator:
              youthCoordinatorPin ?? prev.pins?.youthCoordinator ?? '3214',
            chapels: chapelPins || prev.pins?.chapels || DEFAULT_CHAPEL_PINS,
            units: mergedUnits
          }
        };
      },
      { immediate: true }
    );
  };

  const handleSaveChildrenPins = (coordinatorPin: string, leaderPin: string) => {
    updateAppData(
      (prev) => {
        const mergedUnits = {
          ...DEFAULT_ORG_UNIT_PINS,
          ...(prev.pins?.units || {}),
          children_ministry: leaderPin
        };
        return {
          ...prev,
          pins: {
            ...prev.pins,
            admin: prev.pins?.admin || '1234',
            leader: leaderPin,
            childrenCoordinator: coordinatorPin,
            chapels: prev.pins?.chapels || DEFAULT_CHAPEL_PINS,
            units: mergedUnits
          }
        };
      },
      { immediate: true }
    );
  };

  const handleSaveYouthPins = (coordinatorPin: string, leaderPin: string) => {
    updateAppData(
      (prev) => {
        const mergedUnits = {
          ...DEFAULT_ORG_UNIT_PINS,
          ...(prev.pins?.units || {}),
          youth_ministry: leaderPin
        };
        return {
          ...prev,
          pins: {
            ...prev.pins,
            admin: prev.pins?.admin || '1234',
            leader: prev.pins?.leader || '5678',
            youthCoordinator: coordinatorPin,
            chapels: prev.pins?.chapels || DEFAULT_CHAPEL_PINS,
            units: mergedUnits
          }
        };
      },
      { immediate: true }
    );
  };

  // Community Hub ("ሞር / More"): Announcements, Email & Telegram Bot Subscribers
  const handleAddAnnouncement = (
    draft: Omit<ChurchAnnouncement, 'id' | 'createdAt'>
  ): ChurchAnnouncement => {
    const created: ChurchAnnouncement = {
      ...draft,
      id: generateUniqueId(),
      createdAt: new Date().toISOString()
    };
    updateAppData(
      (prev) => ({
        ...prev,
        announcements: [created, ...(prev.announcements || [])]
      }),
      { immediate: true }
    );
    return created;
  };

  const handleDeleteAnnouncement = (id: number) => {
    updateAppData(
      (prev) => ({
        ...prev,
        announcements: (prev.announcements || []).filter((a) => a.id !== id)
      }),
      { immediate: true }
    );
  };

  const handleTogglePinAnnouncement = (id: number) => {
    updateAppData(
      (prev) => ({
        ...prev,
        announcements: (prev.announcements || []).map((a) =>
          a.id === id ? { ...a, pinned: !a.pinned } : a
        )
      }),
      { immediate: true }
    );
  };

  const handleSaveSubscriber = (sub: Omit<NotificationSubscriber, 'id' | 'createdAt'>) => {
    const normEmail = (sub.email || '').trim().toLowerCase();
    const normTg = (sub.telegramChatId || '').trim();
    updateAppData(
      (prev) => {
        const list = prev.notificationSubscribers || [];
        const existingIdx = list.findIndex(
          (item) =>
            (normEmail && (item.email || '').trim().toLowerCase() === normEmail) ||
            (normTg && (item.telegramChatId || '').trim() === normTg)
        );
        if (existingIdx >= 0) {
          const updatedList = [...list];
          updatedList[existingIdx] = {
            ...updatedList[existingIdx],
            ...sub,
            email: sub.email || updatedList[existingIdx].email,
            telegramChatId: sub.telegramChatId || updatedList[existingIdx].telegramChatId,
            telegramUsername: sub.telegramUsername || updatedList[existingIdx].telegramUsername,
            active: true
          };
          return { ...prev, notificationSubscribers: updatedList };
        }
        const created: NotificationSubscriber = {
          ...sub,
          id: generateUniqueId(),
          createdAt: new Date().toISOString()
        };
        return {
          ...prev,
          notificationSubscribers: [created, ...list]
        };
      },
      { immediate: true }
    );
  };

  const handleDeleteSubscriber = (id: number) => {
    updateAppData(
      (prev) => ({
        ...prev,
        notificationSubscribers: (prev.notificationSubscribers || []).filter((s) => s.id !== id)
      }),
      { immediate: true }
    );
  };

  const handleSaveTelegramSettings = (next: TelegramBotConfig) => {
    updateAppData(
      (prev) => ({
        ...prev,
        telegramSettings: {
          ...(prev.telegramSettings || { botUsername: 'BirbirtownkhcurchBot', isEnabled: true }),
          ...next
        }
      }),
      { immediate: true }
    );
  };

  const quickJsonInputRef = useRef<HTMLInputElement>(null);
  const [quickJsonFeedback, setQuickJsonFeedback] = useState<string>('');
  const [quickJsonError, setQuickJsonError] = useState<string>('');
  const [isJsonMenuOpen, setIsJsonMenuOpen] = useState(false);
  const jsonMenuRef = useRef<HTMLDivElement>(null);
  const [sidebarGroupsOpen, setSidebarGroupsOpen] = useState<{
    admin: boolean;
    governance: boolean;
    office: boolean;
    spiritual: boolean;
  }>({
    admin: true,
    governance: true,
    office: true,
    spiritual: true
  });

  useEffect(() => {
    if (!isJsonMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (jsonMenuRef.current && !jsonMenuRef.current.contains(e.target as Node)) {
        setIsJsonMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsJsonMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [isJsonMenuOpen]);

  const handleQuickJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !appData) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      const restored = importBackupJSON(content, appData, 'merge');
      if (restored) {
        setAppData(restored);
        void syncAppDataToAppwrite(restored);
        setQuickJsonError('');
        setQuickJsonFeedback(
          `✓ JSON ፋይል በተሳካ ሁኔታ ወደ Firebase ገብቷል! (ተማሪዎች፦ ${countStudentsInData(restored)}፣ አባላት፦ ${restored.churchMembers?.length || 0}፣ ልጆች፦ ${restored.churchChildren?.length || 0})`
        );
        setTimeout(() => setQuickJsonFeedback(''), 6000);
      } else {
        setQuickJsonFeedback('');
        setQuickJsonError('የተመረጠው ፋይል ትክክለኛ JSON ፎርማት አይደለም!');
        setTimeout(() => setQuickJsonError(''), 6000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const memberAgeCohorts = useMemo(
    () =>
      computeMemberAgeCohorts(
        appData?.churchMembers || [],
        parseInt(currentYear, 10) || 2019
      ),
    [appData?.churchMembers, currentYear]
  );

  const activePageMeta = useMemo(() => {
    if (currentUserRole === 'admin' && activeAdminView === 'adminOverview') {
      return {
        key: 'admin:overview',
        labelAm: 'ዋና አዲሚን — አጠቃላይ መቆጣጠሪያ ገጽ',
        labelEn: 'Super Admin — Overview'
      };
    }
    if (currentUserRole === 'admin' && activeAdminView === 'familyDirectoryTab') {
      return {
        key: 'admin:familyDirectory',
        labelAm: 'የቤተሰብ መለያ እና ማስተካከያ ገጽ',
        labelEn: 'Family Directory & Editor'
      };
    }
    if (
      (currentUserRole === 'admin' ||
        loggedInUnit === 'general_assembly' ||
        loggedInUnit === 'elders_council') &&
      activeAdminView === 'sectorGuidelinesFolderTab'
    ) {
      return {
        key: 'admin:sectorGuidelines',
        labelAm: 'የዘርፎች እና ክፍሎች መመሪያ ፎልደር ገጽ',
        labelEn: 'Sector Guidelines Folder'
      };
    }
    if (currentUserRole === 'admin' && activeAdminView === 'communityHubTab') {
      return {
        key: 'admin:communityHub',
        labelAm: 'የኢሜይል እና ቴሌግራም ማዕከል ገጽ',
        labelEn: 'Email & Telegram Hub'
      };
    }
    if (currentUserRole === 'admin' && activeAdminView === 'securityMonitorTab') {
      return {
        key: 'admin:securityMonitor',
        labelAm: 'የደህንነት እና የመግቢያ መቆጣጠሪያ ገጽ',
        labelEn: 'Security Monitor'
      };
    }
    if (currentUserRole === 'admin' && activeAdminView === 'planDispatchTab') {
      return {
        key: 'admin:planDispatch',
        labelAm: 'የዕቅድ ማሰራጫ ገጽ',
        labelEn: 'Plan Dispatcher'
      };
    }
    if (currentUserRole === 'admin' && activeAdminView === 'pinManageTab') {
      return {
        key: 'admin:pinManage',
        labelAm: 'የፒን (PIN) ማስተካከያ ገጽ',
        labelEn: 'PIN Management'
      };
    }
    if (
      (currentUserRole === 'admin' ||
        loggedInUnit === 'general_assembly' ||
        loggedInUnit === 'elders_council') &&
      activeAdminView === 'churchOverviewStatsTab'
    ) {
      return {
        key: 'admin:churchStats',
        labelAm: 'የቤተክርስቲያን ጠቅላላ ስታቲስቲክስ ገጽ',
        labelEn: 'Church Overview Statistics'
      };
    }
    if (activeOrgUnit === 'children_ministry' || currentUserRole === 'teacher') {
      return {
        key: 'unit:children_ministry',
        labelAm: 'የልጆች አገልግሎት እና ሰንበት ት/ቤት ገጽ',
        labelEn: 'Children Ministry Portal'
      };
    }
    if (activeOrgUnit === 'chapels_dept' || loggedInChapel) {
      if (loggedInChapel) {
        return {
          key: `chapel:${loggedInChapel}`,
          labelAm: `${chapelLabel(loggedInChapel)} — የቻፕል ገጽ`,
          labelEn: `${chapelLabel(loggedInChapel)} Portal`
        };
      }
      return {
        key: 'unit:chapels_dept',
        labelAm: 'የቻፕሎች ማዕከል ገጽ',
        labelEn: 'Chapels Hub'
      };
    }
    if (activeOrgUnit === 'youth_ministry' && !loggedInChapel) {
      return {
        key: 'unit:youth_ministry',
        labelAm: 'የወጣቶች አገልግሎት ገጽ',
        labelEn: 'Youth Ministry Portal'
      };
    }
    const unitDef = getOrgUnitById(activeOrgUnit);
    return {
      key: `unit:${activeOrgUnit}`,
      labelAm: unitName(activeOrgUnit, unitDef?.name || activeOrgUnit),
      labelEn: unitName(activeOrgUnit, unitDef?.name || activeOrgUnit)
    };
  }, [
    activeAdminView,
    activeOrgUnit,
    chapelLabel,
    currentUserRole,
    loggedInChapel,
    loggedInUnit,
    unitName
  ]);

  const pageLabelsMap = useMemo(() => {
    const map: Record<string, string> = {
      'admin:overview': 'ዋና አዲሚን — አጠቃላይ ገጽ',
      'admin:familyDirectory': 'የቤተሰብ መለያ እና ማስተካከያ',
      'admin:sectorGuidelines': 'የዘርፎች መመሪያ ፎልደር',
      'admin:communityHub': 'የኢሜይል እና ቴሌግራም ማዕከል',
      'admin:securityMonitor': 'የደህንነት መቆጣጠሪያ',
      'admin:planDispatch': 'የዕቅድ ማሰራጫ',
      'admin:pinManage': 'የፒን (PIN) ማስተካከያ',
      'admin:churchStats': 'የቤተክርስቲያን ጠቅላላ ስታቲስቲክስ'
    };
    CHURCH_ORG_UNITS.forEach((u) => {
      map[`unit:${u.id}`] = unitName(u.id, u.name);
    });
    (appData?.chapels || DEFAULT_CHAPELS).forEach((ch) => {
      map[`chapel:${ch}`] = `${chapelLabel(ch)} (ቻፕል)`;
    });
    return map;
  }, [appData?.chapels, chapelLabel, unitName]);

  const currentSignatureActor = useMemo(() => {
    const unitDef = loggedInUnit ? getOrgUnitById(loggedInUnit) : undefined;
    return resolveCurrentSignatureActor({
      currentUserRole,
      loggedInUnit,
      loggedInChapel,
      loggedInTeacherId: loggedInTeacher?.id || null,
      loggedInTeacherName: loggedInTeacher?.name || null,
      unitLabelAm: loggedInUnit ? unitName(loggedInUnit, unitDef?.name || loggedInUnit) : undefined
    });
  }, [
    currentUserRole,
    loggedInChapel,
    loggedInTeacher?.id,
    loggedInTeacher?.name,
    loggedInUnit,
    unitName
  ]);

  if (!appData) {

return (
      <div className="min-h-screen min-h-[100dvh] bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 flex flex-col items-center justify-center text-white p-4">
        <ChurchLogoBadge className="w-20 h-20 rounded-2xl mb-4" />
        <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-lg font-bold text-center">የብርብር ከተማ ቃለ ሕይወት ቤተክርስቲያን</h2>
        <p className="text-xs text-amber-200 mt-1">ዳታቤዝ በመገናኘት ላይ ነው...</p>
      </div>
    );
  }

  const sidebarUnits = CHURCH_ORG_UNITS.filter((u) => canNavigateToUnit(u.id));
  const showSidebar =
    currentUserRole === 'admin' ||
    (currentUserRole === 'leader' && !loggedInChapel && sidebarUnits.length > 1);


return (
    <div className="min-h-screen min-h-[100dvh] overflow-x-clip bg-gradient-to-br from-slate-50 via-sky-50/45 to-amber-50/35 text-slate-900 flex flex-col font-sans print:min-h-0 print:bg-white print:block">
      <OfflineIndicator />
      {!currentUserRole ? (
        // CLEAN OUTSIDE LOGIN SCREEN: Nothing from dashboard/database is visible outside!
        <div className="flex-1 flex flex-col justify-start items-center pt-4 sm:pt-7 pb-8 px-3 sm:px-5">
          <LoginPortal
            teachers={appData.teachers}
            adminPin={appData.pins?.admin || '1234'}
            leaderPin={appData.pins?.leader || '5678'}
            childrenCoordinatorPin={appData.pins?.childrenCoordinator || '5679'}
            youthCoordinatorPin={appData.pins?.youthCoordinator || '3214'}
            chapelPins={appData.pins?.chapels || DEFAULT_CHAPEL_PINS}
            unitPins={appData.pins?.units || DEFAULT_ORG_UNIT_PINS}
            chapelList={appData.chapels || DEFAULT_CHAPELS}
            blockedRule={activeBrowserBlock}
            currentBrowserInfo={currentBrowserInfo}
            onFailedLoginAttempt={handleFailedLoginAttempt}
            onLoginSuccess={handleLoginSuccess}
          />
        </div>
      ) : (
        <>
          <Header
            currentUserRole={currentUserRole}
            loggedInTeacherName={loggedInTeacher?.name}
            loggedInChapel={loggedInChapel}
            loggedInUnit={loggedInUnit}
            onLogout={handleLogout}
            syncStatus={syncStatus}
            onOpenSyncModal={
              currentUserRole === 'admin' ||
              (!loggedInChapel &&
                currentUserRole !== 'teacher' &&
                (loggedInUnit === 'general_assembly' ||
                  loggedInUnit === 'elders_council' ||
                  loggedInUnit === 'office' ||
                  loggedInUnit === 'spiritual_council' ||
                  loggedInUnit === 'children_ministry'))
                ? () => setIsSyncModalOpen(true)
                : undefined
            }
            onToggleSidebar={showSidebar ? () => setIsMobileSidebarOpen(!isMobileSidebarOpen) : undefined}
            onOpenMoreHub={openMoreHub}
            announcementsCount={(appData.announcements || []).length}
            notifications={userNotifications}
            seenNotificationIds={seenNotificationIds}
            onNotificationClick={handleNotificationClick}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            onOpenAiSearch={() => setIsAiSearchOpen(true)}
          />

          {syncDiag?.status === 'permission_denied' &&
            !dismissedPermBanner &&
            (currentUserRole === 'admin' ||
              (!loggedInChapel &&
                currentUserRole !== 'teacher' &&
                (loggedInUnit === 'general_assembly' ||
                  loggedInUnit === 'elders_council' ||
                  loggedInUnit === 'office' ||
                  loggedInUnit === 'spiritual_council' ||
                  loggedInUnit === 'children_ministry'))) && (
              <div className="bg-rose-50 border-b border-rose-200 px-3 sm:px-6 py-2.5 text-xs text-rose-950 print:hidden">
                <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 leading-relaxed">
                    <span className="font-bold">
                      {t('የFirebase Firestore ፍቃድ ተከልክሏል', 'Firebase Firestore permission denied')}
                    </span>{' '}
                    —{' '}
                    <span className="font-mono text-[11px]">{syncDiag.projectId}</span>{' '}
                    {t(
                      '(`app_data/kaleheywet_data`)። በFirebase Console Rules ውስጥ ፍቃድ ይክፈቱ፤ እስከዚያ መረጃው በLocal Storage ይቀመጣል።',
                      '(`app_data/kaleheywet_data`). Update your Firestore Rules to enable cloud sync; local edits stay saved in this browser.'
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <a
                      href={`https://console.firebase.google.com/project/${syncDiag.projectId}/firestore/databases/-default-/rules`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-rose-700 hover:bg-rose-600 text-white font-bold px-2.5 py-1 rounded-lg text-[11px]"
                    >
                      {t('Rules ገጽ ክፈት ↗', 'Open Rules ↗')}
                    </a>
                    <button
                      type="button"
                      onClick={() => setIsSyncModalOpen(true)}
                      className="bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 font-bold px-2.5 py-1 rounded-lg text-[11px] cursor-pointer"
                    >
                      {t('Rules ኮፒ አድርግ', 'Copy Rules')}
                    </button>
                    <button
                      type="button"
                      onClick={() => reconnectAppwriteSync()}
                      className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold px-2.5 py-1 rounded-lg text-[11px] cursor-pointer"
                    >
                      {t('እንደገና ሞክር', 'Retry')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedPermBanner(true)}
                      className="text-rose-700 hover:text-rose-950 font-bold px-1.5 py-0.5 text-sm cursor-pointer"
                      aria-label={t('ዝጋ', 'Dismiss')}
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            )}

          {/* Single-Line Scope, Name Script & JSON Menu Bar */}
          {appData && (
            <div className="relative z-20 bg-gradient-to-r from-indigo-950 via-slate-900 to-blue-950 text-white px-3 sm:px-6 py-2 border-b border-indigo-800/60 print:hidden text-xs">
              <div className="max-w-[1440px] mx-auto flex flex-wrap md:flex-nowrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {loggedInChapel ? (
                    <span className="font-bold text-amber-200 truncate whitespace-nowrap">
                      {chapelLabel(loggedInChapel)} — {t('የቻፕሉ መረጃ ብቻ ገጽ', 'Chapel Scoped View')}
                    </span>
                  ) : currentUserRole === 'children_coordinator' ? (
                    <span className="font-bold text-emerald-200 truncate whitespace-nowrap">
                      {t('የልጆች አገልግሎት › አስተባባሪ (ሙሉ መቆጣጠሪያ)', 'Children Ministry › Coordinator (Full Control)')}
                    </span>
                  ) : currentUserRole === 'youth_coordinator' ? (
                    <span className="font-bold text-emerald-200 truncate whitespace-nowrap">
                      {t('የወጣቶች አገልግሎት › አስተባባሪ (ሙሉ መቆጣጠሪያ)', 'Youth Ministry › Coordinator (Full Control)')}
                    </span>
                  ) : loggedInUnit === 'youth_ministry' ? (
                    <span className="font-bold text-purple-200 truncate whitespace-nowrap">
                      {t('የወጣቶች አገልግሎት › የመሪዎች ገጽ', 'Youth Ministry › Leaders Page')}
                    </span>
                  ) : loggedInUnit ? (
                    <span className="font-bold text-slate-100 truncate whitespace-nowrap">
                      {unitName(loggedInUnit, getOrgUnitById(loggedInUnit)?.name || t('የቤተክርስቲያን ፖርታል', 'Church Portal'))}
                    </span>
                  ) : (
                    <span
                      className="font-bold text-emerald-200 tabular-nums truncate whitespace-nowrap"
                      title={`${t('ዋና አዲሚን', 'Super Admin')} — ${t('አባላት፦', 'Members:')} ${(appData.churchMembers || []).length} · ${t('ወጣቶች (15-29)፦', 'Youth:')} ${memberAgeCohorts.youth15to29} · ${t('ጎልማሶች (30-59)፦', 'Adults:')} ${memberAgeCohorts.adults30to59} · ${t('አዛውንቶች (60+)፦', 'Seniors:')} ${memberAgeCohorts.seniors60Plus} · ${t('ልጆች፦', 'Children:')} ${(appData.churchChildren || []).length} · ${t('ሰንበት ተማሪዎች፦', 'Students:')} ${countStudentsInData(appData)}`}
                    >
                      {t('ዋና አዲሚን', 'Super Admin')} · {t('አባላት', 'Members')} {(appData.churchMembers || []).length} · {t('ወጣት', 'Youth')} {memberAgeCohorts.youth15to29} · {t('ጎልማሳ', 'Adults')} {memberAgeCohorts.adults30to59} · {t('ልጆች', 'Children')} {(appData.churchChildren || []).length} · {t('ተማሪ', 'Students')} {countStudentsInData(appData)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Direct Amharic <-> English Name Script Mode Switcher */}
                  <div
                    className="flex items-center gap-0.5 bg-slate-800 border border-slate-700 rounded-lg p-0.5 shrink-0"
                    title="ስሞችን ያለ ትርጉም በቀጥታ ወደ እንግሊዝኛ ፊደል መቀየሪያ ምርጫ"
                  >
                    <span className="px-1.5 text-[10px] font-bold text-slate-300 flex items-center gap-1 whitespace-nowrap">
                      <Languages className="w-3 h-3 text-amber-300 shrink-0" />
                      <span className="hidden sm:inline">ስም፦</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleChangeNameScriptMode('am')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer whitespace-nowrap ${
                        nameScriptMode === 'am' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      አማርኛ
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeNameScriptMode('both')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer whitespace-nowrap ${
                        nameScriptMode === 'both' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      አማ+EN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeNameScriptMode('en')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer whitespace-nowrap ${
                        nameScriptMode === 'en' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      English
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('page-letters-and-signatures')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-2.5 py-1 rounded-lg text-[11px] transition flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    title={t(
                      'ወደዚህ ገጽ የደብዳቤ ወጪ/ገቢ መዝገብ እና የ7ቱ አመራሮች ፊርማ ቦታ ይዝለሉ',
                      'Jump to this page Letters Registry & 7 Leadership Signatures'
                    )}
                  >
                    <PenTool className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('ደብዳቤ & ፊርማ', 'Letters & Sign')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsTransliteratorModalOpen(true)}
                    className="bg-cyan-700 hover:bg-cyan-600 text-white font-bold px-2.5 py-1 rounded-lg text-[11px] transition flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    title="ማንኛውንም ስም ያለ ትርጉም ቀጥታ ወደ እንግሊዝኛ መቀየሪያ መሳሪያ"
                  >
                    <Languages className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('ስም ወደ EN', 'Name → EN')}</span>
                  </button>

                  {currentUserRole === 'admin' && (
                    <div className="relative shrink-0" ref={jsonMenuRef}>
                      <input
                        ref={quickJsonInputRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={handleQuickJsonUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => setIsJsonMenuOpen((v) => !v)}
                        aria-expanded={isJsonMenuOpen}
                        className="bg-indigo-700 hover:bg-indigo-600 text-amber-200 border border-indigo-500/60 font-bold px-3 py-1 rounded-lg text-[11px] transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Database className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('JSON / ባክአፕ ሜኑ', 'JSON / Backup')}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${isJsonMenuOpen ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {isJsonMenuOpen && (
                        <div className="absolute right-0 top-full mt-2 z-50 w-56 bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-xl p-1.5 space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsJsonMenuOpen(false);
                              quickJsonInputRef.current?.click();
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-indigo-50 text-indigo-950 transition cursor-pointer whitespace-nowrap"
                          >
                            {t('JSON ፋይል ጫን', 'Upload JSON File')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsJsonMenuOpen(false);
                              exportBackupJSON(appData);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-emerald-50 text-emerald-900 transition cursor-pointer whitespace-nowrap"
                          >
                            {t('ባክአፕ አውርድ (JSON)', 'Download Backup (JSON)')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsJsonMenuOpen(false);
                              setIsSyncModalOpen(true);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-blue-50 text-blue-950 transition cursor-pointer whitespace-nowrap"
                          >
                            {t('ዳታቤዝ & JSON መቀበያ', 'Database & JSON Sync')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              {quickJsonFeedback && (
                <div className="max-w-[1440px] mx-auto mt-2 bg-emerald-800/90 border border-emerald-400/50 text-emerald-100 px-3 py-1.5 rounded-lg font-bold text-[11px]">
                  {quickJsonFeedback}
                </div>
              )}
              {quickJsonError && (
                <div className="max-w-[1440px] mx-auto mt-2 bg-rose-800/95 border border-rose-400/60 text-rose-100 px-3 py-1.5 rounded-lg font-bold text-[11px]">
                  {quickJsonError}
                </div>
              )}
              {ageSyncFeedback && (
                <div className="max-w-[1440px] mx-auto mt-2 bg-amber-500/95 border border-amber-300 text-slate-950 px-3 py-1.5 rounded-lg font-extrabold text-[11px]">
                  {ageSyncFeedback}
                </div>
              )}
            </div>
          )}

          {/* Global Live New-Message Notification Strip (Visible on ALL logged-in pages when unread > 0) */}
          {appData &&
            currentUserRole &&
            unreadNotifications.length > 0 &&
            (() => {
              const latest = unreadNotifications[0];
              const sig = `${unreadNotifications.length}_${latest.id}`;
              if (dismissedBannerUnreadSig === sig) return null;
              return (
                <div className="bg-gradient-to-r from-sky-900 via-blue-900 to-indigo-900 text-white border-b border-sky-400/40 px-3 sm:px-6 py-2 print:hidden text-xs">
                  <div className="max-w-[1440px] mx-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-black shrink-0 tabular-nums">
                        <Bell className="w-3 h-3 shrink-0" />
                        <span>
                          {unreadNotifications.length} {t('አዲስ መልዕክት', 'New')}
                        </span>
                      </span>
                      <span className="font-extrabold text-amber-200 whitespace-nowrap shrink-0">
                        {t(latest.badgeLabelAm, latest.badgeLabelEn)}፦
                      </span>
                      <span className="font-bold text-white truncate">{latest.title}</span>
                      <span className="hidden md:inline text-sky-200 truncate">
                        · {latest.senderLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleNotificationClick(latest)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black transition cursor-pointer whitespace-nowrap"
                      >
                        <span>{t('ክፈት', 'Open')}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={handleMarkAllNotificationsRead}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                        title={t('ሁሉንም አንብቤያለሁ', 'Mark all read')}
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span className="hidden sm:inline">{t('አንብቤያለሁ', 'Mark read')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDismissedBannerUnreadSig(sig)}
                        className="p-1 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
                        aria-label={t('ዝጋ', 'Dismiss')}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* Annual Age Increment Banner (STRICTLY ADMIN-ONLY) */}
          {appData &&
            currentUserRole === 'admin' &&
            (parseInt(currentYear, 10) || 0) > (appData.ageReferenceYear || 2017) &&
            dismissedAgeBannerYear !== currentYear && (
              <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 print:hidden text-xs">
                <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-amber-950 font-bold">
                    <Calendar className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      የአባላት ዕድሜ በ<strong>{appData.ageReferenceYear || 2017} ዓ/ም</strong> መረጃ ላይ ነው ያለው። ወደ{' '}
                      <strong>{currentYear} ዓ/ም</strong> ለማዘመን (+
                      {(parseInt(currentYear, 10) || 2019) - (appData.ageReferenceYear || 2017)} ዓመት) በሁሉም አባላት ላይ በአንድ ጊዜ መጨመር ይችላሉ።
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const refYear = appData.ageReferenceYear || 2017;
                        const targetYr = parseInt(currentYear, 10) || refYear;
                        const delta = targetYr - refYear;
                        if (delta > 0) {
                          handleBulkIncrementAges({
                            deltaYears: delta,
                            targetReferenceYear: targetYr,
                            includeChurchMembers: true,
                            includeChurchChildren: true,
                            includeStudents: true,
                            includeChoirAndSpiritual: true
                          });
                        }
                      }}
                      className="bg-amber-600 hover:bg-amber-500 text-white font-black text-[11px] px-3 py-1.5 rounded-lg transition cursor-pointer"
                    >
                      +{(parseInt(currentYear, 10) || 2019) - (appData.ageReferenceYear || 2017)} ዓመት አሁን ጨምር
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedAgeBannerYear(currentYear)}
                      className="text-amber-800 hover:text-amber-950 font-bold text-[11px] px-2 py-1 rounded hover:bg-amber-100 transition cursor-pointer"
                    >
                      በኋላ
                    </button>
                  </div>
                </div>
              </div>
            )}

          <div className="flex-1 max-w-[1440px] w-full mx-auto px-2.5 sm:px-6 lg:px-8 py-3 sm:py-6 print:max-w-none print:w-full print:p-0 print:m-0">
            <div className={showSidebar ? 'flex flex-col lg:flex-row gap-6 items-start' : 'space-y-6'}>
              {/* Hierarchical Sidebar (Super Admin & Governing Councils) */}
              {showSidebar && (
                <>
                  {isMobileSidebarOpen && (
                    <div
                      className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                      onClick={() => setIsMobileSidebarOpen(false)}
                    />
                  )}
                  <aside
                    className={`${
                      isMobileSidebarOpen
                        ? 'fixed inset-y-0 left-0 z-50 w-80 max-w-[88vw] bg-white border-r border-indigo-200 p-4 overflow-y-auto shadow-xl'
                        : 'hidden lg:block lg:w-80 shrink-0 bg-gradient-to-b from-white via-white to-sky-50/35 border border-indigo-200/80 rounded-2xl p-3.5 sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-xs'
                    } print:hidden`}
                  >
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 lg:hidden">
                      <span className="text-xs font-extrabold text-slate-900">የአጥቢያ መዋቅር ማውጫ</span>
                      <button
                        type="button"
                        onClick={() => setIsMobileSidebarOpen(false)}
                        className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {currentUserRole === 'admin' && (
                      <div className="pb-2.5 mb-2.5 border-b border-slate-200">
                        <button
                          type="button"
                          onClick={() =>
                            setSidebarGroupsOpen((prev) => ({ ...prev, admin: !prev.admin }))
                          }
                          className="w-full px-2 py-1.5 flex items-center justify-between text-[11px] font-extrabold text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5 whitespace-nowrap">
                            <Shield className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                            <span>{t('የዋና አዲሚን ሜኑ (8)', 'Super Admin Menu (8)')}</span>
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              sidebarGroupsOpen.admin ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {sidebarGroupsOpen.admin && (
                        <div className="mt-1 space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('adminOverview');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t('የዋና አዲሚን ገጽ (Overview)', 'Super Admin Overview')}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'adminOverview'
                              ? 'bg-blue-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t('የዋና አዲሚን ገጽ', 'Super Admin Overview')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('familyDirectoryTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t('የቤተሰቦች መለያ ኮድ እና አባወራ', 'Families & Family IDs')}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'familyDirectoryTab'
                              ? 'bg-emerald-700 text-white'
                              : 'text-slate-700 hover:bg-emerald-50'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t('የቤተሰቦች መለያ ኮድ', 'Families & IDs')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('sectorGuidelinesFolderTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t('ሙሉ መተዳደሪያ ደንብ (የሁሉም)', 'Full Constitution (All)')}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'sectorGuidelinesFolderTab'
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-700 hover:bg-amber-50'
                          }`}
                        >
                          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t('ሙሉ መተዳደሪያ ደንብ', 'Full Constitution')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('churchOverviewStatsTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t('አጠቃላይ ስታቲስቲክስ (ወ/ሴ/ድምር)', 'Overview Statistics (M/F/Total)')}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'churchOverviewStatsTab'
                              ? 'bg-blue-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t('አጠቃላይ ስታቲስቲክስ', 'Overview Statistics')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('planDispatchTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t(`የ${currentYear} ዕቅድ መላኪያ`, `${currentYear} Plan Sender`)}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'planDispatchTab'
                              ? 'bg-blue-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t(`የ${currentYear} ዕቅድ መላኪያ`, `${currentYear} Plan Sender`)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('pinManageTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t('የሁሉም መግቢያ ቁልፎች (PINs)', 'Access PIN Manager')}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'pinManageTab'
                              ? 'bg-blue-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <KeyRound className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t('የመግቢያ ቁልፎች (PINs)', 'Access PINs')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminCommunityTab('email');
                            setActiveAdminView('communityHubTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t('ኢሜይል እና ቴሌግራም ቦት', 'Email & Telegram Bot')}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'communityHubTab'
                              ? 'bg-sky-700 text-white'
                              : 'text-slate-700 hover:bg-sky-50'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Mail className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{t('ኢሜይል & ቴሌግራም', 'Email & Telegram')}</span>
                          </span>
                          {(appData.notificationSubscribers?.length || 0) > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold tabular-nums shrink-0 ${
                                activeAdminView === 'communityHubTab'
                                  ? 'bg-white text-sky-900'
                                  : 'bg-sky-100 text-sky-900'
                              }`}
                            >
                              {appData.notificationSubscribers?.length}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('securityMonitorTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          title={t('የደህንነት ቁጥጥር እና ብራውዘር እገዳ', 'Security & Browser Block')}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'securityMonitorTab'
                              ? 'bg-rose-800 text-white'
                              : 'text-slate-700 hover:bg-rose-50'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{t('የደህንነት ቁጥጥር', 'Security Monitor')}</span>
                          </span>
                          {(appData.failedLoginAttempts?.length || 0) > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold tabular-nums shrink-0 ${
                                activeAdminView === 'securityMonitorTab'
                                  ? 'bg-white text-rose-900'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {appData.failedLoginAttempts?.length}
                            </span>
                          )}
                        </button>
                        </div>
                        )}
                      </div>
                    )}

                    {currentUserRole !== 'admin' &&
                      (loggedInUnit === 'general_assembly' || loggedInUnit === 'elders_council') && (
                      <div className="space-y-1 pb-2.5 mb-2.5 border-b border-slate-200">
                        <div className="px-2 pb-1 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider truncate">
                          {loggedInUnit === 'general_assembly'
                            ? t('የጠቅላላ ጉባኤ አጠቃላይ እይታ', 'General Assembly Oversight')
                            : t('የሽማግሌዎች ጉባኤ አጠቃላይ እይታ', 'Elders Council Oversight')}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('churchOverviewStatsTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'churchOverviewStatsTab'
                              ? 'bg-blue-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t('አጠቃላይ ስታቲስቲክስ', 'Overview Statistics')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAdminView('sectorGuidelinesFolderTab');
                            setIsMobileSidebarOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                            activeAdminView === 'sectorGuidelinesFolderTab'
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-700 hover:bg-amber-50'
                          }`}
                        >
                          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t('ሙሉ መተዳደሪያ ደንብ', 'Full Constitution')}</span>
                        </button>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="px-2 pb-0.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span>{t('የቤተ ክርስቲያን መዋቅር', 'Church Structure')}</span>
                      </div>

                      {(() => {
                        const renderUnitBtn = (u: (typeof CHURCH_ORG_UNITS)[number], indentLevel = 0) => {
                          const isActive =
                            ((currentUserRole !== 'admin' &&
                              loggedInUnit !== 'general_assembly' &&
                              loggedInUnit !== 'elders_council') ||
                              activeAdminView === 'unitPage') &&
                            activeOrgUnit === u.id;
                          const uTheme = getOrgUnitTheme(u.id);
                          const label = unitName(u.id, u.name);
                          const routeNote = isUnderSpiritualCouncil(u.id)
                            ? t(
                                'በመንፈሳዊ ዘርፍ ስር ያለ ክፍል (ደብዳቤዎችንና ሪፖርቶችን በመንፈሳዊ ዘርፍ በኩል ያቀርባል)',
                                'Subordinate unit under Spiritual Council (routes letters & reports through Spiritual Council)'
                              )
                            : u.id === 'spiritual_council'
                            ? t(
                                'የመንፈሳዊ ዘርፍ ጉባኤ (ከስሩ ያሉትን ደብዳቤዎች ተቀብሎ ወደ ስራ አስፈጻሚ ያስተላልፋል)',
                                'Spiritual Council (receives subordinate letters and escalates to Executive Committee)'
                              )
                            : u.id === 'elders_council'
                            ? t(
                                'የሽማግሌዎች / ስራ አስፈጻሚ ጉባኤ (ከመንፈሳዊ ዘርፍ የሚተላለፉ ጉዳዮችን ይቀበላል)',
                                'Elders / Executive Committee (reviews items escalated from Spiritual Council)'
                              )
                            : u.shortDesc || label;
                          return (
                            <button
                              key={`nav_unit_${u.id}`}
                              type="button"
                              onClick={() => handleSelectUnit(u.id)}
                              title={label}
                              data-hover-info={routeNote}
                              style={{ paddingLeft: `${10 + indentLevel * 10}px` }}
                              className={`w-full text-left pr-2.5 py-1.5 rounded-xl text-xs transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                                isActive
                                  ? `${uTheme.buttonBg} text-white font-bold shadow-xs`
                                  : `text-slate-800 ${uTheme.surfaceHover} hover:bg-indigo-50/70 font-semibold`
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isActive ? 'bg-amber-300' : uTheme.iconBg
                                }`}
                              />
                              <span className="truncate">{label}</span>
                            </button>
                          );
                        };

                        const topUnits = sidebarUnits.filter(
                          (u) =>
                            u.id === 'general_assembly' ||
                            u.id === 'auditor' ||
                            u.id === 'elders_council'
                        );
                        const officeGroupUnits = sidebarUnits.filter(
                          (u) =>
                            u.id === 'office' ||
                            u.parentId === 'office' ||
                            u.parentId === 'holistic_community'
                        );
                        const spiritualGroupUnits = sidebarUnits.filter(
                          (u) =>
                            u.id === 'spiritual_council' || u.parentId === 'spiritual_council'
                        );

                        return (
                          <div className="space-y-1.5">
                            {topUnits.length > 0 && (
                              <div className="space-y-0.5">
                                {topUnits.map((u) => renderUnitBtn(u, u.level - 1))}
                              </div>
                            )}

                            {officeGroupUnits.length > 0 && (
                              <div className="pt-1 border-t border-slate-100">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSidebarGroupsOpen((prev) => ({ ...prev, office: !prev.office }))
                                  }
                                  className="w-full px-2 py-1 flex items-center justify-between text-[11px] font-extrabold text-indigo-900 hover:bg-indigo-50/70 rounded-lg transition cursor-pointer whitespace-nowrap"
                                >
                                  <span className="truncate">
                                    {t(`ጽሕፈት ቤት (${officeGroupUnits.length})`, `Church Office (${officeGroupUnits.length})`)}
                                  </span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                      sidebarGroupsOpen.office ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                                {sidebarGroupsOpen.office && (
                                  <div className="mt-0.5 space-y-0.5">
                                    {officeGroupUnits.map((u) =>
                                      renderUnitBtn(u, Math.max(0, u.level - 3))
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                            {spiritualGroupUnits.length > 0 && (
                              <div className="pt-1 border-t border-slate-100">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSidebarGroupsOpen((prev) => ({
                                      ...prev,
                                      spiritual: !prev.spiritual
                                    }))
                                  }
                                  className="w-full px-2 py-1 flex items-center justify-between text-[11px] font-extrabold text-sky-900 hover:bg-sky-50/70 rounded-lg transition cursor-pointer whitespace-nowrap"
                                >
                                  <span className="truncate">
                                    {t(
                                      `የመንፈሳዊ ዘርፍ ጉባኤ (${spiritualGroupUnits.length})`,
                                      `Spiritual Council (${spiritualGroupUnits.length})`
                                    )}
                                  </span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                      sidebarGroupsOpen.spiritual ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                                {sidebarGroupsOpen.spiritual && (
                                  <div className="mt-0.5 space-y-0.5">
                                    {spiritualGroupUnits.map((u) =>
                                      renderUnitBtn(u, Math.max(0, u.level - 3))
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </aside>
                </>
              )}

              {/* Main Content Area */}
              <main className="flex-1 min-w-0 w-full">
                <LazyErrorBoundary>
                <Suspense
                  fallback={
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-slate-600">
                      <div className="w-8 h-8 border-3 border-blue-900 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-bold">
                        {t('ገጹ በመከፈት ላይ ነው...', 'Loading workspace...')}
                      </span>
                    </div>
                  }
                >
                {currentUserRole === 'admin' && activeAdminView === 'adminOverview' ? (
                  <SuperAdminDashboard
                    appData={appData}
                    currentYear={currentYear}
                    onOpenUnit={handleSelectUnit}
                    onOpenPinManager={() => setActiveAdminView('pinManageTab')}
                    onOpenOverviewStats={() => setActiveAdminView('churchOverviewStatsTab')}
                    onOpenSyncModal={() => setIsSyncModalOpen(true)}
                    onOpenPlanDispatcher={() => setActiveAdminView('planDispatchTab')}
                    onOpenSecurityMonitor={() => setActiveAdminView('securityMonitorTab')}
                    onOpenCommunityHub={(tab) => {
                      setAdminCommunityTab(tab || 'email');
                      setActiveAdminView('communityHubTab');
                    }}
                    onOpenGuidelinesFolder={() => setActiveAdminView('sectorGuidelinesFolderTab')}
                    onOpenFamilyDirectory={(familyKey) => {
                      if (familyKey) setAdminPreselectedFamilyKey(familyKey);
                      setActiveAdminView('familyDirectoryTab');
                    }}
                    onUpdateMember={handleUpdateChurchMember}
                    onDeleteMember={handleDeleteChurchMember}
                    onResolveDuplicateMembers={handleResolveDuplicateChurchMembers}
                    pageSettings={appData.pageSettings?.adminOverview}
                    onUpdatePageSettings={(next) => handleUpdatePageSettings('adminOverview', next)}
                  />
                ) : currentUserRole === 'admin' && activeAdminView === 'familyDirectoryTab' ? (
                  <FamilyDirectoryAndEditorPanel
                    currentYear={currentYear}
                    churchMembers={appData.churchMembers || []}
                    churchChildren={appData.churchChildren || []}
                    chapelList={appData.chapels || DEFAULT_CHAPELS}
                    canManageFamilies={currentUserRole === 'admin'}
                    authorizedActorLabel={t(
                      'የዋና አዲሚን (Super Admin) — የቤተሰብ መለያ መቆጣጠሪያ',
                      'Super Admin — Family ID Control'
                    )}
                    initialSelectedFamilyKey={adminPreselectedFamilyKey}
                    onClearInitialSelectedFamilyKey={() => setAdminPreselectedFamilyKey(null)}
                    onAddMember={handleAddChurchMember}
                    onUpdateMember={handleUpdateChurchMember}
                    onDeleteMember={handleDeleteChurchMember}
                    onAddChild={handleAddChurchChild}
                    onUpdateChild={handleUpdateChurchChild}
                    onDeleteChild={handleDeleteChurchChild}
                    onBatchUpdateFamilyMembers={handleBatchUpdateFamilyMembers}
                    onDeleteFamilyGroup={handleDeleteFamilyGroup}
                    onResolveDuplicateMembers={handleResolveDuplicateChurchMembers}
                    onBackToOverview={() => setActiveAdminView('adminOverview')}
                  />
                ) : (currentUserRole === 'admin' ||
                    loggedInUnit === 'general_assembly' ||
                    loggedInUnit === 'elders_council') &&
                  activeAdminView === 'sectorGuidelinesFolderTab' ? (
                  <SectorGuidelinesFolderPanel
                    currentYear={currentYear}
                    departmentDataMap={appData.departmentData || {}}
                    onOpenUnit={handleSelectUnit}
                    canOpenUnit={canNavigateToUnit}
                    onBackToOverview={
                      currentUserRole === 'admin'
                        ? () => setActiveAdminView('adminOverview')
                        : undefined
                    }
                  />
                ) : currentUserRole === 'admin' && activeAdminView === 'communityHubTab' ? (
                  <div className="space-y-4">
                    <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/35 text-amber-300 flex items-center justify-center shrink-0">
                          <Bot className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="text-base sm:text-lg font-extrabold">
                            {t(
                              'ዋና አዲሚን — የኢሜይል እና የቴሌግራም ቦት ማዕከል',
                              'Super Admin — Email Subscription & Telegram Bot Center'
                            )}
                          </h2>
                          <p className="text-xs text-slate-300">
                            {t(
                              'የድረ-ገጹን ማስታወቂያዎች፣ የኢሜይል ተመዝጋቢዎችን እና የቴሌግራም ቦት ቅንብሮችንና ቀጥታ ስርጭትን ያስተዳድሩ።',
                              'Manage announcements, email subscribers, Telegram bot configuration & broadcasts.'
                            )}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveAdminView('adminOverview')}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100 cursor-pointer"
                      >
                        {t('← ወደ ዋና አዲሚን ገጽ ተመለስ', '← Back to Overview')}
                      </button>
                    </div>
                    <CommunityEmailTelegramPanel
                      appData={appData}
                      currentYear={currentYear}
                      currentUserRole={currentUserRole}
                      loggedInUnit={loggedInUnit}
                      loggedInChapel={loggedInChapel}
                      loggedInTeacherName={loggedInTeacher?.name || null}
                      onAddAnnouncement={handleAddAnnouncement}
                      onDeleteAnnouncement={handleDeleteAnnouncement}
                      onTogglePinAnnouncement={handleTogglePinAnnouncement}
                      onSaveSubscriber={handleSaveSubscriber}
                      onDeleteSubscriber={handleDeleteSubscriber}
                      onSaveTelegramSettings={handleSaveTelegramSettings}
                      initialTab={adminCommunityTab}
                      syncKey={adminCommunityTab}
                    />
                  </div>
                ) : currentUserRole === 'admin' && activeAdminView === 'securityMonitorTab' ? (
                  <AdminSecurityMonitorTab
                    failedAttempts={appData.failedLoginAttempts || []}
                    blockedBrowsers={appData.blockedBrowsers || []}
                    currentBrowserInfo={currentBrowserInfo}
                    onBlockBrowser={handleBlockBrowser}
                    onAllowBrowser={handleAllowBrowser}
                    onToggleFingerprintMatch={handleToggleFingerprintMatch}
                    onDeleteBrowserRule={handleDeleteBrowserRule}
                    onClearFailedAttempts={handleClearFailedAttempts}
                    pageSettings={appData.pageSettings?.securityMonitor}
                    onUpdatePageSettings={(next) => handleUpdatePageSettings('securityMonitor', next)}
                  />
                ) : currentUserRole === 'admin' && activeAdminView === 'planDispatchTab' ? (
                  <PlanBulkSenderPanel
                    currentYear={currentYear}
                    sentByName={t('ዋና አዲሚን (Super Admin)', 'Super Admin')}
                    chapelList={appData.chapels || DEFAULT_CHAPELS}
                    dispatches={appData.planDispatches || []}
                    onDispatchPlans={handleDispatchPlans}
                    onDeleteDispatch={handleDeleteDispatchedPlan}
                    pageSettings={appData.pageSettings?.planDispatch}
                    onUpdatePageSettings={(next) => handleUpdatePageSettings('planDispatch', next)}
                  />
                ) : currentUserRole === 'admin' && activeAdminView === 'pinManageTab' ? (
                  <PinManageTab
                    adminPin={appData.pins?.admin || '1234'}
                    leaderPin={appData.pins?.leader || '5678'}
                    childrenCoordinatorPin={appData.pins?.childrenCoordinator || '5679'}
                    youthCoordinatorPin={appData.pins?.youthCoordinator || '3214'}
                    chapelPins={appData.pins?.chapels || DEFAULT_CHAPEL_PINS}
                    unitPins={appData.pins?.units || DEFAULT_ORG_UNIT_PINS}
                    chapelList={appData.chapels || DEFAULT_CHAPELS}
                    teachers={appData.teachers}
                    onSavePins={handleSavePins}
                    onUpdateTeacher={handleUpdateTeacher}
                    onBulkUpdateTeacherPins={handleBulkUpdateTeacherPins}
                    pageSettings={appData.pageSettings?.pinManage}
                    onUpdatePageSettings={(next) => handleUpdatePageSettings('pinManage', next)}
                  />
                ) : (currentUserRole === 'admin' ||
                    loggedInUnit === 'general_assembly' ||
                    loggedInUnit === 'elders_council') &&
                  activeAdminView === 'churchOverviewStatsTab' ? (
                  <ChurchStatisticsDashboardTab
                    currentYear={currentYear}
                    classList={CLASS_LIST}
                    studentsByClass={appData.students?.[currentYear] || {}}
                    churchMembers={appData.churchMembers || []}
                    churchChildren={appData.churchChildren || []}
                    chapelList={appData.chapels || DEFAULT_CHAPELS}
                    loggedInChapel={loggedInChapel}
                    departmentDataMap={appData.departmentData || {}}
                    teachers={appData.teachers || []}
                    choirMembers={appData.choirMembers || []}
                    spiritualMembers={appData.spiritualMembers || []}
                    childrenPlans={appData.plans || []}
                    submissions={appData.submissions || []}
                    planDispatches={appData.planDispatches || []}
                    onNavigateUnit={handleSelectUnit}
                    onNavigateTab={(tabId) => {
                      if (tabId === 'churchMasterTab') {
                        handleSelectUnit('office');
                      } else if (tabId === 'churchChildrenTab' || tabId === 'allStudentsMasterTab') {
                        handleSelectUnit('children_ministry');
                      }
                    }}
                    pageSettings={appData.pageSettings?.churchStats}
                    onUpdatePageSettings={(next) => handleUpdatePageSettings('churchStats', next)}
                  />
                ) : activeOrgUnit === 'children_ministry' || currentUserRole === 'teacher' ? (
                  <ChildrenMinistryPortal
                    appData={appData}
                    currentYear={currentYear}
                    years={appData.years || ['2019']}
                    onYearChange={setCurrentYear}
                    onAddYear={handleAddYear}
                    classList={CLASS_LIST}
                    selectedClass={selectedClass}
                    onSelectClass={setSelectedClass}
                    currentClassStudents={currentClassStudents}
                    currentUserRole={currentUserRole}
                    loggedInTeacher={loggedInTeacher}
                    nameScriptMode={nameScriptMode}
                    onChangeNameScriptMode={handleChangeNameScriptMode}
                    onOpenTransliterator={() => setIsTransliteratorModalOpen(true)}
                    onUpdateStudent={handleUpdateStudent}
                    onAddStudent={handleAddStudent}
                    onAddStudentToClass={handleAddStudentToClass}
                    onAddStudentsBatch={handleAddStudentsBatch}
                    onAddStudentsMultiClass={handleAddStudentsMultiClass}
                    onDeleteStudent={handleDeleteStudent}
                    onMoveStudentClass={handleMoveStudentClass}
                    onClearClassStudents={handleClearClassStudents}
                    onClearClassScores={handleClearClassScores}
                    onSetClassAge={handleSetClassAge}
                    onAddChild={handleAddChurchChild}
                    onAddChurchMember={handleAddChurchMember}
                    onUpdateChild={handleUpdateChurchChild}
                    onDeleteChild={handleDeleteChurchChild}
                    onClearChurchChildren={handleClearChurchChildren}
                    onBatchAddChildren={handleBatchAddChurchChildren}
                    onEnrollToSundaySchool={handleEnrollChildToSundaySchool}
                    onImportMissingStudentsToChurchChildren={handleImportMissingStudentsToChurchChildren}
                    onBulkIncrementAges={currentUserRole === 'admin' ? handleBulkIncrementAges : undefined}
                    onDeleteChapel={handleDeleteChapel}
                    onUpdateStudentWeeklyAttendance={handleUpdateStudentWeeklyAttendance}
                    onBatchUpdateWeeklyAttendance={handleBatchUpdateWeeklyAttendance}
                    onSetWeekDate={handleSetWeekDate}
                    onClearWeekAttendance={handleClearWeekAttendance}
                    onAddAttendance={handleAddAttendance}
                    onAddAttendanceBatch={handleAddAttendanceBatch}
                    onDeleteAttendance={handleDeleteAttendance}
                    onAddChoirMember={handleAddChoirMember}
                    onAddChoirMembersBatch={handleAddChoirMembersBatch}
                    onUpdateChoirMember={handleUpdateChoirMember}
                    onDeleteChoirMember={handleDeleteChoirMember}
                    onAddChoirGroup={handleAddChoirGroup}
                    onAddSpiritualMember={handleAddSpiritualMember}
                    onAddSpiritualMembersBatch={handleAddSpiritualMembersBatch}
                    onUpdateSpiritualMember={handleUpdateSpiritualMember}
                    onDeleteSpiritualMember={handleDeleteSpiritualMember}
                    onAddSpiritualGroup={handleAddSpiritualGroup}
                    onUpdatePlan={handleUpdatePlan}
                    onAddPlan={handleAddPlan}
                    onDeletePlan={handleDeletePlan}
                    onImportPlans={handleImportPlans}
                    onUpdateTeacher={handleUpdateTeacher}
                    onAddTeacher={handleAddTeacher}
                    onDeleteTeacher={handleDeleteTeacher}
                    onReorderTeachers={handleReorderTeachers}
                    onUpdateClassSubjects={handleUpdateClassSubjects}
                    onAddSubject={handleAddSubject}
                    onDeleteSubject={handleDeleteSubject}
                    submissions={appData.submissions || []}
                    onCreateSubmission={handleCreateSubmission}
                    onResubmitSubmission={handleResubmitSubmission}
                    onDeleteSubmission={handleDeleteSubmission}
                    childrenCoordinatorPin={appData.pins?.childrenCoordinator || '5679'}
                    childrenLeaderPin={appData.pins?.units?.children_ministry || appData.pins?.leader || '5678'}
                    onSaveChildrenPins={handleSaveChildrenPins}
                    planDispatches={appData.planDispatches || []}
                    onAcceptDispatch={handleAcceptDispatchedPlan}
                    onReturnDispatch={handleReturnDispatchedPlan}
                    departmentDataMap={appData.departmentData || {}}
                    onUpdateDepartmentData={handleUpdateDepartmentData}
                    pageSettings={appData.pageSettings?.childrenMinistry}
                    onUpdatePageSettings={(next) => handleUpdatePageSettings('childrenMinistry', next)}
                    navigationTrigger={portalNavTrigger}
                  />
                ) : activeOrgUnit === 'chapels_dept' || loggedInChapel ? (
                  <ChapelsHubPage
                    currentYear={currentYear}
                    ageReferenceYear={appData.ageReferenceYear || 2017}
                    currentUserRole={currentUserRole}
                    chapelList={appData.chapels || DEFAULT_CHAPELS}
                    classList={CLASS_LIST}
                    studentsByClass={appData.students?.[currentYear] || {}}
                    churchMembers={appData.churchMembers || []}
                    churchChildren={appData.churchChildren || []}
                    lockedChapel={loggedInChapel}
                    onBatchAddMembers={handleBatchAddChurchMembers}
                    onAddMember={handleAddChurchMember}
                    onUpdateMember={handleUpdateChurchMember}
                    onDeleteMember={handleDeleteChurchMember}
                    onResolveDuplicateMembers={handleResolveDuplicateChurchMembers}
                    onClearChurchMembers={handleClearChurchMembers}
                    onAddChild={handleAddChurchChild}
                    onUpdateChild={handleUpdateChurchChild}
                    onDeleteChild={handleDeleteChurchChild}
                    onClearChurchChildren={handleClearChurchChildren}
                    onBatchAddChildren={handleBatchAddChurchChildren}
                    onEnrollToSundaySchool={handleEnrollChildToSundaySchool}
                    onImportMissingStudentsToChurchChildren={handleImportMissingStudentsToChurchChildren}
                    onBulkIncrementAges={currentUserRole === 'admin' && !loggedInChapel ? handleBulkIncrementAges : undefined}
                    onDeleteChapel={handleDeleteChapel}
                    nameScriptMode={nameScriptMode}
                    onChangeNameScriptMode={handleChangeNameScriptMode}
                    onOpenTransliterator={() => setIsTransliteratorModalOpen(true)}
                    submissions={appData.submissions || []}
                    onCreateSubmission={handleCreateSubmission}
                    onResubmitSubmission={handleResubmitSubmission}
                    onDeleteSubmission={handleDeleteSubmission}
                    chapelPlansMap={appData.departmentData?.chapels_dept?.chapelPlans || {}}
                    onUpdateChapelPlans={handleUpdateChapelPlans}
                    departmentDataMap={appData.departmentData || {}}
                    teachers={appData.teachers || []}
                    choirMembers={appData.choirMembers || []}
                    spiritualMembers={appData.spiritualMembers || []}
                    childrenPlans={appData.plans || DEFAULT_ANNUAL_PLAN}
                    planDispatches={appData.planDispatches || []}
                    onAcceptDispatch={handleAcceptDispatchedPlan}
                    onReturnDispatch={handleReturnDispatchedPlan}
                    onUpdateDepartmentData={handleUpdateDepartmentData}
                    pageSettingsMap={appData.pageSettings || {}}
                    onUpdatePageSettings={handleUpdatePageSettings}
                    navigationTrigger={portalNavTrigger}
                  />
                ) : activeOrgUnit === 'youth_ministry' && !loggedInChapel ? (
                  <YouthMinistryPortal
                    currentYear={currentYear}
                    currentUserRole={currentUserRole}
                    departmentDataMap={appData.departmentData || {}}
                    onUpdateDepartmentData={handleUpdateDepartmentData}
                    churchMembers={appData.churchMembers || []}
                    chapelList={appData.chapels || DEFAULT_CHAPELS}
                    submissions={appData.submissions || []}
                    onCreateSubmission={handleCreateSubmission}
                    onResubmitSubmission={handleResubmitSubmission}
                    onDeleteSubmission={handleDeleteSubmission}
                    planDispatches={appData.planDispatches || []}
                    onAcceptDispatch={handleAcceptDispatchedPlan}
                    onReturnDispatch={handleReturnDispatchedPlan}
                    youthCoordinatorPin={appData.pins?.youthCoordinator || '3214'}
                    youthLeaderPin={appData.pins?.units?.youth_ministry || '3204'}
                    onSaveYouthPins={handleSaveYouthPins}
                    pageSettings={appData.pageSettings?.youthMinistry}
                    onUpdatePageSettings={(next) => handleUpdatePageSettings('youthMinistry', next)}
                    navigationTrigger={portalNavTrigger}
                  />
                ) : (
                  <DepartmentWorkspacePage
                    unitId={activeOrgUnit}
                    currentYear={currentYear}
                    ageReferenceYear={appData.ageReferenceYear || 2017}
                    currentUserRole={currentUserRole}
                    loggedInUnit={loggedInUnit}
                    departmentDataMap={appData.departmentData || {}}
                    childrenPlans={appData.plans || DEFAULT_ANNUAL_PLAN}
                    onUpdateDepartmentData={handleUpdateDepartmentData}
                    canNavigateToUnit={canNavigateToUnit}
                    onSelectUnit={handleSelectUnit}
                    churchMembers={appData.churchMembers || []}
                    churchChildren={appData.churchChildren || []}
                    chapelList={appData.chapels || DEFAULT_CHAPELS}
                    classList={CLASS_LIST}
                    studentsByClass={appData.students?.[currentYear] || {}}
                    onBatchAddMembers={handleBatchAddChurchMembers}
                    onAddMember={handleAddChurchMember}
                    onUpdateMember={handleUpdateChurchMember}
                    onAddChild={handleAddChurchChild}
                    onUpdateChild={handleUpdateChurchChild}
                    onDeleteChild={handleDeleteChurchChild}
                    onDeleteMember={handleDeleteChurchMember}
                    onResolveDuplicateMembers={handleResolveDuplicateChurchMembers}
                    onBatchUpdateFamilyMembers={handleBatchUpdateFamilyMembers}
                    onDeleteFamilyGroup={handleDeleteFamilyGroup}
                    onClearChurchMembers={handleClearChurchMembers}
                    onClearChurchChildren={handleClearChurchChildren}
                    onExtractChildrenToChildrenTab={handleBatchAddChurchChildren}
                    onBulkIncrementAges={currentUserRole === 'admin' ? handleBulkIncrementAges : undefined}
                    nameScriptMode={nameScriptMode}
                    onChangeNameScriptMode={handleChangeNameScriptMode}
                    onOpenTransliterator={() => setIsTransliteratorModalOpen(true)}
                    submissions={appData.submissions || []}
                    onCreateSubmission={handleCreateSubmission}
                    onResubmitSubmission={handleResubmitSubmission}
                    onDeleteSubmission={handleDeleteSubmission}
                    onSpiritualApprove={handleSpiritualApproveSubmission}
                    onSpiritualReturn={handleSpiritualReturnSubmission}
                    onForwardToAdmin={handleForwardSubmissionToAdmin}
                    onAdminAcknowledge={handleAdminAcknowledgeSubmission}
                    onForwardToElders={handleForwardSubmissionToElders}
                    onEldersApprove={handleEldersApproveSubmission}
                    onEldersReturn={handleEldersReturnSubmission}
                    governance={appData.governance}
                    onUpdateGovernance={handleUpdateGovernance}
                    planDispatches={appData.planDispatches || []}
                    onDispatchPlans={handleDispatchPlans}
                    onAcceptDispatch={handleAcceptDispatchedPlan}
                    onReturnDispatch={handleReturnDispatchedPlan}
                    onDeleteDispatch={handleDeleteDispatchedPlan}
                    teachers={appData.teachers || []}
                    choirMembers={appData.choirMembers || []}
                    spiritualMembers={appData.spiritualMembers || []}
                    officialLetters={appData.officialLetters || []}
                    onSaveOfficialLetters={handleSaveOfficialLetters}
                    pageSettingsMap={appData.pageSettings || {}}
                    onUpdatePageSettings={handleUpdatePageSettings}
                    fullAppData={appData}
                    loggedInTeacherName={loggedInTeacher?.name || null}
                    onAddAnnouncement={handleAddAnnouncement}
                    onDeleteAnnouncement={handleDeleteAnnouncement}
                    onTogglePinAnnouncement={handleTogglePinAnnouncement}
                    onSaveSubscriber={handleSaveSubscriber}
                    onDeleteSubscriber={handleDeleteSubscriber}
                    onSaveTelegramSettings={handleSaveTelegramSettings}
                    navigationTrigger={portalNavTrigger}
                  />
                )}
                <PageCorrespondenceAndSignaturesSection
                  pageScopeKey={activePageMeta.key}
                  pageLabelAm={activePageMeta.labelAm}
                  pageLabelEn={activePageMeta.labelEn}
                  currentYear={currentYear}
                  appData={appData}
                  currentActor={currentSignatureActor}
                  defaultHandledBy={
                    loggedInTeacher?.name ||
                    (loggedInChapel ? `${chapelLabel(loggedInChapel)} መሪ` : '')
                  }
                  pageLabelsMap={pageLabelsMap}
                  onSavePageCorrespondence={handleSavePageCorrespondence}
                  onSavePageSignature={handleSavePageSignature}
                  onClearPageSignature={handleClearPageSignature}
                  onSaveActorControl={handleSaveSignatureActorControl}
                />
                </Suspense>
                </LazyErrorBoundary>
              </main>
            </div>
          </div>
        </>
      )}

      <footer className="mt-auto py-6 border-t border-slate-200/80 bg-white text-center text-xs text-slate-500 print:hidden">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            © {currentYear}{' '}
            {t(
              'የብርብር ከተማ ቃለ ሕይወት ቤተክርስቲያን — አጥቢያዊ መዋቅር እና አገልግሎት ፖርታል',
              'Birbir Town Kale Heywet Church — Parish Structure & Ministry Portal'
            )}
          </span>
          <span className="text-[11px] text-slate-400">
            {t(
              'የአጥቢያ መረጃ፣ የዕቅድ/ክንውን እና የአገልግሎት ማኔጅመንት ሲስተም',
              'Church Information, Plans/Execution & Ministry Management System'
            )}
          </span>
        </div>
      </footer>

      {appData && isSyncModalOpen && (
        <LazyErrorBoundary compact>
        <Suspense fallback={null}>
          <AppwriteSyncModal
            isOpen={isSyncModalOpen}
            onClose={() => setIsSyncModalOpen(false)}
            appData={appData}
            onDataRestored={(newData) => {
              setAppData(newData);
              void syncAppDataToAppwrite(newData);
            }}
            syncStatus={syncStatus}
          />
        </Suspense>
        </LazyErrorBoundary>
      )}

      {appData && isTransliteratorModalOpen && (
        <LazyErrorBoundary compact>
        <Suspense fallback={null}>
          <NameTransliteratorModal
            isOpen={isTransliteratorModalOpen}
            onClose={() => setIsTransliteratorModalOpen(false)}
            churchMembers={
              loggedInChapel
                ? (appData.churchMembers || []).filter(
                    (m) => mapToOfficialChapel(m.chapel || '') === mapToOfficialChapel(loggedInChapel)
                  )
                : currentUserRole === 'teacher'
                ? []
                : appData.churchMembers || []
            }
            churchChildren={
              loggedInChapel
                ? (appData.churchChildren || []).filter(
                    (c) => mapToOfficialChapel(c.chapel || '') === mapToOfficialChapel(loggedInChapel)
                  )
                : currentUserRole === 'teacher'
                ? []
                : appData.churchChildren || []
            }
          />
        </Suspense>
        </LazyErrorBoundary>
      )}
      {appData && isMoreHubOpen && (
        <LazyErrorBoundary compact>
        <Suspense fallback={null}>
          <MoreCommunityHubModal
            isOpen={isMoreHubOpen}
            onClose={() => setIsMoreHubOpen(false)}
            appData={appData}
            currentYear={currentYear}
            currentUserRole={currentUserRole}
            loggedInUnit={loggedInUnit}
            loggedInChapel={loggedInChapel}
            loggedInTeacherName={loggedInTeacher?.name || null}
            onAddAnnouncement={handleAddAnnouncement}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            onTogglePinAnnouncement={handleTogglePinAnnouncement}
            onSaveSubscriber={handleSaveSubscriber}
            onDeleteSubscriber={handleDeleteSubscriber}
            onSaveTelegramSettings={handleSaveTelegramSettings}
            initialTab={moreHubInitialTab}
          />
        </Suspense>
        </LazyErrorBoundary>
      )}
      {appData && currentUserRole && isAiSearchOpen && (
        <LazyErrorBoundary compact>
        <Suspense fallback={null}>
          <AiScopedSearchModal
            isOpen={isAiSearchOpen}
            onClose={() => setIsAiSearchOpen(false)}
            appData={appData}
            currentYear={currentYear}
            currentUserRole={currentUserRole}
            loggedInUnit={loggedInUnit}
            loggedInChapel={loggedInChapel}
            loggedInTeacher={loggedInTeacher}
            onNavigateTarget={handleAiSearchNavigate}
          />
        </Suspense>
        </LazyErrorBoundary>
      )}
    </div>
  );
}
