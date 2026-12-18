import React, { useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  Mail,
  Send,
  Activity,
  CheckCircle2,
  AlertCircle,
  Pin,
  Trash2,
  Search,
  ExternalLink,
  RefreshCw,
  Bot,
  Users,
  Wallet,
  Target,
  Church,
  Plus,
  Terminal,
  Loader2,
  ShieldCheck,
  Lock,
  Unlock,
  KeyRound
} from 'lucide-react';
import {
  AppData,
  ChurchAnnouncement,
  ChurchAnnouncementCategory,
  NotificationSubscriber,
  NotificationTopicKey,
  OrgUnitId,
  Role,
  TelegramBotConfig
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { DualDateBadge } from './DualDate';
import { generateUniqueId } from '../utils/idGenerator';
import { buildExecutiveConsolidatedReport } from '../utils/executiveReportAggregator';
import { DEFAULT_CHAPELS, DEFAULT_TELEGRAM_BOT_USERNAME } from '../constants/initialData';
import { normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';
import {
  TelegramBotTarget,
  TelegramSectorSection,
  findBotTargetCandidates,
  verifyTargetPinForClient,
  formatBotSectorsDirectory,
  formatUnlockedTargetSection
} from '../utils/telegramSectorBotMatcher';
import { PageUsageGuideBar } from './PageUsageGuideBar';

export type CommunityHubTab = 'feed' | 'email' | 'telegram';

export interface CommunityEmailTelegramPanelProps {
  appData: AppData;
  currentYear: string;
  currentUserRole: Role | null;
  loggedInUnit?: OrgUnitId | null;
  loggedInChapel?: string | null;
  loggedInTeacherName?: string | null;
  onAddAnnouncement: (announcement: Omit<ChurchAnnouncement, 'id' | 'createdAt'>) => ChurchAnnouncement;
  onDeleteAnnouncement: (id: number) => void;
  onTogglePinAnnouncement: (id: number) => void;
  onSaveSubscriber: (sub: Omit<NotificationSubscriber, 'id' | 'createdAt'>) => void;
  onDeleteSubscriber: (id: number) => void;
  onSaveTelegramSettings: (next: TelegramBotConfig) => void;
  initialTab?: CommunityHubTab;
  syncKey?: number | string;
}

interface ServerNotificationStatus {
  emailConfigured: boolean;
  emailTransport: string;
  telegramConfigured: boolean;
  botUsername: string;
  defaultChatConfigured: boolean;
}

interface BotMessageItem {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
}

const ANNOUNCEMENT_CATEGORIES: ChurchAnnouncementCategory[] = [
  'አጠቃላይ',
  'መንፈሳዊ',
  'ፋይናንስ',
  'የልጆች',
  'የወጣቶች',
  'ቻፕሎች',
  'አስቸኳይ'
];

export const CommunityEmailTelegramPanel: React.FC<CommunityEmailTelegramPanelProps> = ({
  appData,
  currentYear,
  currentUserRole,
  loggedInUnit,
  loggedInChapel,
  loggedInTeacherName,
  onAddAnnouncement,
  onDeleteAnnouncement,
  onTogglePinAnnouncement,
  onSaveSubscriber,
  onDeleteSubscriber,
  onSaveTelegramSettings,
  initialTab = 'feed',
  syncKey
}) => {
  const { lang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<CommunityHubTab>(initialTab);
  const [trackerFilter, setTrackerFilter] = useState<'all' | 'activities' | 'plans' | 'submissions' | 'chapels'>('all');
  const [trackerSearch, setTrackerSearch] = useState('');

  const [serverStatus, setServerStatus] = useState<ServerNotificationStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  const canPublish = Boolean(
    currentUserRole &&
      (currentUserRole === 'admin' ||
        currentUserRole === 'children_coordinator' ||
        currentUserRole === 'youth_coordinator' ||
        currentUserRole === 'leader')
  );

  const canManageAdmin = Boolean(
    currentUserRole === 'admin' ||
      loggedInUnit === 'elders_council' ||
      loggedInUnit === 'office' ||
      loggedInUnit === 'spiritual_council' ||
      loggedInUnit === 'admin_finance'
  );

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState<ChurchAnnouncementCategory>('አጠቃላይ');
  const [annTarget, setAnnTarget] = useState('ለሁሉም የቤተ ክርስቲያን አባላት እና አገልጋዮች');
  const [annBody, setAnnBody] = useState('');
  const [annPinned, setAnnPinned] = useState(false);
  const [annSendEmail, setAnnSendEmail] = useState(true);
  const [annSendTelegram, setAnnSendTelegram] = useState(true);
  const [broadcastFeedback, setBroadcastFeedback] = useState('');
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  const [subName, setSubName] = useState('');
  const [subEmail, setSubEmail] = useState('');
  const [subTelegramChatId, setSubTelegramChatId] = useState('');
  const [subTelegramUsername, setSubTelegramUsername] = useState('');
  const [subAffiliation, setSubAffiliation] = useState(loggedInChapel || '');
  const [subTopics, setSubTopics] = useState<NotificationTopicKey[]>([
    'announcements',
    'activities',
    'reports'
  ]);
  const [subSaving, setSubSaving] = useState(false);
  const [subFeedback, setSubFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [botUsernameInput, setBotUsernameInput] = useState(
    appData.telegramSettings?.botUsername || DEFAULT_TELEGRAM_BOT_USERNAME
  );
  const [channelChatIdInput, setChannelChatIdInput] = useState(
    appData.telegramSettings?.channelOrGroupChatId || ''
  );
  const [allowPublicFinance, setAllowPublicFinance] = useState(
    appData.telegramSettings?.allowPublicFinancialSummary !== false
  );
  const [tgTestChatId, setTgTestChatId] = useState('');
  const [tgFeedback, setTgFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [tgLoading, setTgLoading] = useState(false);
  const [discoveredChats, setDiscoveredChats] = useState<
    Array<{ chatId: string; displayName: string; username: string; lastText: string }>
  >([]);

  const [botCommandInput, setBotCommandInput] = useState('');
  const [botMessages, setBotMessages] = useState<BotMessageItem[]>([]);
  const [botPendingTarget, setBotPendingTarget] = useState<TelegramBotTarget | null>(null);
  const [botAmbiguousTargets, setBotAmbiguousTargets] = useState<TelegramBotTarget[]>([]);
  const [botUnlockedTarget, setBotUnlockedTarget] = useState<TelegramBotTarget | null>(null);
  const [botPinAttempts, setBotPinAttempts] = useState(0);
  const [botLockedUntil, setBotLockedUntil] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, syncKey]);

  useEffect(() => {
    setBotUsernameInput(appData.telegramSettings?.botUsername || DEFAULT_TELEGRAM_BOT_USERNAME);
    setChannelChatIdInput(appData.telegramSettings?.channelOrGroupChatId || '');
    setAllowPublicFinance(appData.telegramSettings?.allowPublicFinancialSummary !== false);
  }, [appData.telegramSettings]);

  const fetchServerStatus = async () => {
    setStatusLoading(true);
    try {
      const resp = await fetch('/api/notifications/status');
      if (resp.ok) {
        const json = (await resp.json()) as ServerNotificationStatus;
        setServerStatus(json);
      }
    } catch {
      // ignore network error
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    void fetchServerStatus();
  }, [syncKey]);

  const executiveDigest = useMemo(
    () => buildExecutiveConsolidatedReport(appData, currentYear, 'all', lang),
    [appData, currentYear, lang]
  );

  const sortedAnnouncements = useMemo(() => {
    const list = [...(appData.announcements || [])];
    list.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    return list;
  }, [appData.announcements]);

  const subscribers = appData.notificationSubscribers || [];

  const effectiveBotUsername = useMemo(() => {
    const raw = (botUsernameInput || serverStatus?.botUsername || DEFAULT_TELEGRAM_BOT_USERNAME)
      .trim()
      .replace(/^@/, '');
    return raw || DEFAULT_TELEGRAM_BOT_USERNAME;
  }, [botUsernameInput, serverStatus?.botUsername]);

  const canSeeFinance = Boolean(currentUserRole) || allowPublicFinance;

  const buildBotReply = (rawCmd: string): { reply: string; nextUserEcho?: string } => {
    const trimmed = rawCmd.trim();
    const cmd = trimmed.toLowerCase();
    const { totals } = executiveDigest;

    if (cmd === '/start' || cmd === '/help' || cmd === 'help' || cmd === 'መመሪያ') {
      setBotPendingTarget(null);
      setBotAmbiguousTargets([]);
      return {
        reply: [
          '✝ እንኳን ወደ የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን የቴሌግራም መከታተያ ቦት በደህና መጡ!',
          '',
          '🔐 የትኛውንም ዘርፍ ወይም ቻፕል ስም በመጻፍና የገጹን ምስጢር ቁጥር (PIN) በማስገባት የገጹን ሙሉ መረጃ ማግኘት ይችላሉ።',
          '• /sectors — የሁሉም ዘርፎች እና 10ሩ ቻፕሎች ዝርዝር',
          '• /announcements — የቅርብ ጊዜ ማስታወቂያዎች',
          '• /summary — የሁሉም ገጽ አጠቃላይ ማጠቃለያ',
          '• /plans — የዕቅድ እና የስራ ክንውን ሁኔታ',
          '• /activities — የቅርብ ጊዜ የአገልግሎት ተግባራት',
          '• /chapels — የ10ሩ ቻፕሎች አጭር መግለጫ',
          ...(canSeeFinance ? ['• /finance — የገቢ፣ ወጪ እና ቀሪ ሂሳብ ማጠቃለያ'] : []),
          '• /logout — የተከፈተ ዘርፍ መዝጋት'
        ].join('\n')
      };
    }

    if (cmd === '/logout' || cmd === '/lock' || cmd === '/cancel' || cmd === 'ውጣ' || cmd === 'ሰርዝ') {
      setBotPendingTarget(null);
      setBotAmbiguousTargets([]);
      setBotUnlockedTarget(null);
      return {
        reply: '🔒 የተከፈተው ገጽ ተዘግቷል። አዲስ ዘርፍ ለመጠየቅ የዘርፉን ስም ወይም /sectors ይጻፉ።'
      };
    }

    if (botPendingTarget && !trimmed.startsWith('/')) {
      const nowMs = Date.now();
      if (botLockedUntil > nowMs) {
        const minsLeft = Math.max(1, Math.ceil((botLockedUntil - nowMs) / 60_000));
        return {
          nextUserEcho: '🔐 ••••',
          reply: `⛔ በተደጋጋሚ የተሳሳተ PIN ስለገባ ለ${minsLeft} ደቂቃ ታግዷል። ከዚያ በኋላ እንደገና ይሞክሩ።`
        };
      }

      const check = verifyTargetPinForClient(botPendingTarget, trimmed, appData);
      if (check.ok) {
        const target = botPendingTarget;
        setBotPinAttempts(0);
        setBotLockedUntil(0);
        setBotPendingTarget(null);
        setBotAmbiguousTargets([]);
        setBotUnlockedTarget(target);
        return {
          nextUserEcho: '🔐 ••••',
          reply: formatUnlockedTargetSection(target, 'overview', executiveDigest, appData, currentYear)
        };
      }

      const nextAttempts = botPinAttempts + 1;
      setBotPinAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setBotLockedUntil(nowMs + 10 * 60_000);
        setBotPendingTarget(null);
        return {
          nextUserEcho: '🔐 ••••',
          reply: '⛔ 5 ጊዜ የተሳሳተ ምስጢር ቁጥር ስለገባ ለ10 ደቂቃ ታግዷል።'
        };
      }

      return {
        nextUserEcho: '🔐 ••••',
        reply: `❌ ያስገቡት የ"${botPendingTarget.label}" ምስጢር ቁጥር ትክክል አይደለም። የቀሩት ሙከራዎች፦ ${5 - nextAttempts}። እንደገና ይሞክሩ ወይም ለመሰረዝ /cancel ይጻፉ።`
      };
    }

    if (cmd === '/sectors' || cmd === 'ዘርፎች') {
      setBotPendingTarget(null);
      setBotAmbiguousTargets([]);
      return { reply: formatBotSectorsDirectory(appData.chapels) };
    }

    if (botUnlockedTarget) {
      const norm = normalizeAmharicSearchText(trimmed);
      let section: TelegramSectorSection | null = null;
      if (trimmed === '1' || norm === 'እቅዶች' || norm === 'ስራ ክንውን' || cmd === '/plans') section = 'plans';
      else if (trimmed === '2' || norm === 'ተግባራት' || cmd === '/activities') section = 'activities';
      else if (trimmed === '3' || norm === 'ገቢ' || norm === 'ወጪ' || norm === 'ፋይናንስ' || cmd === '/finance') section = 'finance';
      else if (trimmed === '4' || norm === 'አባላት' || norm === 'መሪዎች' || cmd === '/members') section = 'members';
      else if (trimmed === '5' || norm === 'ሪፖርቶች' || cmd === '/reports') section = 'submissions';
      else if (trimmed === '0' || trimmed === '6' || norm === 'አጠቃላይ') section = 'overview';

      if (section) {
        return {
          reply: formatUnlockedTargetSection(
            botUnlockedTarget,
            section,
            executiveDigest,
            appData,
            currentYear
          )
        };
      }
    }

    if (botAmbiguousTargets.length > 0 && /^\d{1,2}$/.test(trimmed)) {
      const idx = parseInt(trimmed, 10) - 1;
      if (idx >= 0 && idx < botAmbiguousTargets.length) {
        const picked = botAmbiguousTargets[idx];
        setBotAmbiguousTargets([]);
        setBotPendingTarget(picked);
        setBotUnlockedTarget(null);
        return {
          reply: `🔐 [${picked.label}]\nየዚህን ገጽ መረጃ ለማግኘት የገጹን ምስጢር ቁጥር (PIN) ያስገቡ፦`
        };
      }
    }

    if (cmd.startsWith('/ann') || cmd.includes('ማስታወቂያ')) {
      if (sortedAnnouncements.length === 0) {
        return {
          reply: '📢 በአሁኑ ጊዜ የተለጠፈ ማስታወቂያ የለም። አዲስ ማስታወቂያ ሲለጠፍ እዚህ ይታያል።'
        };
      }
      return {
        reply: [
          `📢 ሁሉም የቤተ ክርስቲያን ማስታወቂያዎች (${sortedAnnouncements.length})`,
          '',
          ...sortedAnnouncements.map(
            (a, i) =>
              `${i + 1}. [${a.category}] ${a.title}\n   ${a.body}${a.postedBy ? `\n   ላኪ: ${a.postedBy}` : ''}`
          )
        ].join('\n\n')
      };
    }

    if (cmd.startsWith('/sum') || cmd.includes('ማጠቃለያ')) {
      const lines = [
        `📊 የቤተ ክርስቲያን ሙሉ መከታተያ (${currentYear} ዓ/ም)`,
        `• የቤ/ክ አባላት፦ ${totals.totalChurchMembers.toLocaleString()} | ልጆች (0–14)፦ ${totals.totalChurchChildren.toLocaleString()}`,
        `• ሰንበት ተማሪዎች፦ ${totals.totalSundayStudents.toLocaleString()} | ቻፕሎች፦ ${(appData.chapels || DEFAULT_CHAPELS).length}`,
        `• አጠቃላይ የስራ ክንውን፦ ${totals.overallExecutionPct}% (${totals.totalPlanDone.toLocaleString()} / ${totals.totalPlanTarget.toLocaleString()})`,
        `• የተመዘገቡ ተግባራት፦ ${totals.completedActivities} የተጠናቀቁ / ${totals.totalActivities} ጠቅላላ`,
        `• ማስታወቂያዎች፦ ${sortedAnnouncements.length} | የቀረቡ ሪፖርቶች፦ ${totals.totalSubmissions}`
      ];
      if (canSeeFinance) {
        lines.push(
          `• ፋይናንስ፦ ገቢ ${totals.totalCombinedIncome.toLocaleString()} ብር | ወጪ ${totals.totalCombinedExpense.toLocaleString()} ብር | ቀሪ ${totals.netCombinedBalance.toLocaleString()} ብር`
        );
      }
      lines.push('', '🏛 የሁሉም ዘርፎች አፈጻጸም፦');
      executiveDigest.sectorRows.forEach((s, idx) => {
        lines.push(
          `${idx + 1}. [${s.code}] ${s.nameAm} — ዕቅድ ${s.executionPct}% (${s.planDone}/${s.planTarget}) · ተግባር ${s.activitiesCount}${canSeeFinance ? ` · ገቢ ${s.income.toLocaleString()} / ወጪ ${s.expense.toLocaleString()} ብር` : ''}`
        );
      });
      return { reply: lines.join('\n') };
    }

    if (cmd.startsWith('/plan') || cmd === 'ዕቅድ' || cmd === 'ክንውን') {
      const allSectorPlans = executiveDigest.sectorRows
        .filter((s) => s.plansCount > 0 || s.planTarget > 0)
        .map((s, idx) => `${idx + 1}. [${s.code}] ${s.nameAm}: ${s.planDone.toLocaleString()}/${s.planTarget.toLocaleString()} (${s.executionPct}%)`);
      return {
        reply: [
          `🎯 የሁሉም ዘርፎች የስራ ክንውን አፈጻጸም (አጠቃላይ ${totals.overallExecutionPct}%)`,
          ...(allSectorPlans.length > 0 ? allSectorPlans : ['• ምንም የታቀደ ዒላማ አልተገኘም።'])
        ].join('\n')
      };
    }

    if (cmd.startsWith('/act') || cmd === 'ተግባር') {
      const allActs = executiveDigest.activityEntries.map(
        (a, idx) => `${idx + 1}. [${a.unitNameAm}] ${a.title} (${a.status} · ${a.date})${a.summary ? ` — ${a.summary}` : ''}`
      );
      return {
        reply: [
          `📋 ሁሉም የአገልግሎት ተግባራት (ጠቅላላ ${totals.totalActivities})`,
          ...(allActs.length > 0 ? allActs : ['• እስካሁን የተመዘገበ ተግባር የለም።'])
        ].join('\n')
      };
    }

    if (cmd.startsWith('/fin') || cmd === 'ፋይናንስ' || cmd === 'ገቢ') {
      if (!canSeeFinance) {
        return { reply: '🔒 የፋይናንስ ዝርዝር ለተፈቀደላቸው አገልጋዮች ብቻ የተገደበ ነው።' };
      }
      return {
        reply: [
          '💰 የፋይናንስ ሙሉ ማጠቃለያ (ሁሉም ዘርፎች)',
          `• ጠቅላላ ገቢ፦ ${totals.totalCombinedIncome.toLocaleString()} ብር`,
          `• ጠቅላላ ወጪ፦ ${totals.totalCombinedExpense.toLocaleString()} ብር`,
          `• የተጣራ ቀሪ ሂሳብ፦ ${totals.netCombinedBalance.toLocaleString()} ብር`,
          `• የወንጌል ተሳትፎ ገቢ፦ ${totals.evangelismCollections.toLocaleString()} ብር`,
          '',
          ...executiveDigest.sectorRows
            .filter((s) => s.income > 0 || s.expense > 0)
            .map((s, idx) => `${idx + 1}. ${s.nameAm} — ገቢ ${s.income.toLocaleString()} | ወጪ ${s.expense.toLocaleString()} | ቀሪ ${s.balance.toLocaleString()} ብር`)
        ].join('\n')
      };
    }

    if (cmd.startsWith('/chap') || cmd === 'ቻፕል') {
      return {
        reply: [
          '⛪ የ10ሩ ቻፕሎች አጠቃላይ ሁኔታ',
          ...executiveDigest.chapelRows.map(
            (c) => `• ${c.chapelName} — አባላት ${c.churchMembersCount} · ልጆች ${c.churchChildrenCount} · ሰንበት ${c.sundayStudentsCount} · ዕቅድ ${c.executionPct}%`
          )
        ].join('\n')
      };
    }

    // Try matching any church sector, chapel, or Super Admin -> initiate PIN challenge
    const sectorMatches = findBotTargetCandidates(trimmed, appData.chapels);
    if (sectorMatches.length === 1) {
      const chosen = sectorMatches[0];
      setBotAmbiguousTargets([]);
      setBotPendingTarget(chosen);
      setBotUnlockedTarget(null);
      return {
        reply: `🔐 [${chosen.label}]\nየዚህን ገጽ መረጃ ለማግኘት የገጹን ምስጢር ቁጥር (PIN) ያስገቡ፦`
      };
    }
    if (sectorMatches.length > 1) {
      setBotAmbiguousTargets(sectorMatches);
      return {
        reply: [
          '🔍 ከጥያቄዎ ጋር የሚመሳሰሉ ገጾች ተገኝተዋል። የሚፈልጉትን ከታች ይምረጡ ወይም ቁጥሩን ይጻፉ፦',
          '',
          ...sectorMatches.map((c, idx) => `${idx + 1}. ${c.label}`)
        ].join('\n')
      };
    }

    const matchingAnn = sortedAnnouncements.filter(
      (a) => a.title.toLowerCase().includes(cmd) || a.body.toLowerCase().includes(cmd)
    );
    const matchingAct = executiveDigest.activityEntries.filter(
      (a) => a.title.toLowerCase().includes(cmd) || a.unitNameAm.toLowerCase().includes(cmd)
    );

    if (matchingAnn.length === 0 && matchingAct.length === 0) {
      return {
        reply: `ለ"${rawCmd}" የሚዛመድ ዘርፍ ወይም መረጃ አልተገኘም። ሁሉንም ዘርፎች ለማየት /sectors ወይም መመሪያ ለማየት /help ይጻፉ።`
      };
    }

    const resLines: string[] = [`🔍 "${rawCmd}" ላይ የተገኙ ሙሉ ውጤቶች፦`];
    matchingAnn.forEach((a) => {
      resLines.push(`• ማስታወቂያ: ${a.title} — ${a.body}`);
    });
    matchingAct.forEach((a) => {
      resLines.push(`• ተግባር (${a.unitNameAm}): ${a.title} (${a.status} · ${a.date})`);
    });
    return { reply: resLines.join('\n') };
  };

  useEffect(() => {
    if (botMessages.length === 0) {
      setBotMessages([
        {
          id: 'welcome_bot_msg',
          sender: 'bot',
          text: buildBotReply('/start').reply,
          timestamp: new Date().toISOString()
        }
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendBotCommand = (commandText: string) => {
    const clean = commandText.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    const { reply, nextUserEcho } = buildBotReply(clean);
    const userMsg: BotMessageItem = {
      id: `u_${generateUniqueId()}`,
      sender: 'user',
      text: nextUserEcho || clean,
      timestamp: now
    };
    const botReply: BotMessageItem = {
      id: `b_${generateUniqueId()}`,
      sender: 'bot',
      text: reply,
      timestamp: now
    };
    setBotMessages((prev) => [...prev, userMsg, botReply]);
    setBotCommandInput('');
  };

  const selectBotTargetForPin = (picked: TelegramBotTarget) => {
    const now = new Date().toISOString();
    setBotAmbiguousTargets([]);
    setBotPendingTarget(picked);
    setBotUnlockedTarget(null);
    setBotMessages((prev) => [
      ...prev,
      { id: `u_${generateUniqueId()}`, sender: 'user', text: picked.label, timestamp: now },
      {
        id: `b_${generateUniqueId()}`,
        sender: 'bot',
        text: `🔐 [${picked.label}]\nየዚህን ገጽ መረጃ ለማግኘት የገጹን ምስጢር ቁጥር (PIN) ያስገቡ፦`,
        timestamp: now
      }
    ]);
  };

  const openUnlockedSection = (section: TelegramSectorSection) => {
    if (!botUnlockedTarget) return;
    const now = new Date().toISOString();
    const sectionLabels: Record<TelegramSectorSection, string> = {
      overview: '📊 አጠቃላይ',
      plans: '🎯 1. ዕቅዶች',
      activities: '📋 2. ተግባራት',
      finance: '💰 3. ገቢ እና ወጪ',
      members: '👥 4. አባላት እና መሪዎች',
      submissions: '📄 5. ሪፖርቶች'
    };
    const reply = formatUnlockedTargetSection(
      botUnlockedTarget,
      section,
      executiveDigest,
      appData,
      currentYear
    );
    setBotMessages((prev) => [
      ...prev,
      { id: `u_${generateUniqueId()}`, sender: 'user', text: sectionLabels[section], timestamp: now },
      { id: `b_${generateUniqueId()}`, sender: 'bot', text: reply, timestamp: now }
    ]);
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setIsBroadcasting(true);
    setBroadcastFeedback('');

    const posterName =
      loggedInTeacherName ||
      loggedInChapel ||
      (currentUserRole === 'admin'
        ? 'ዋና አዲሚን (Super Admin)'
        : currentUserRole === 'children_coordinator'
        ? 'የልጆች አገልግሎት አስተባባሪ'
        : currentUserRole === 'youth_coordinator'
        ? 'የወጣቶች አገልግሎት አስተባባሪ'
        : 'የቤተ ክርስቲያን አመራር');

    const created = onAddAnnouncement({
      title: annTitle.trim(),
      body: annBody.trim(),
      category: annCategory,
      targetAudience: annTarget.trim() || undefined,
      postedBy: posterName,
      postedByRole: currentUserRole || 'leader',
      pinned: annPinned,
      sentToEmail: annSendEmail,
      sentToTelegram: annSendTelegram
    });

    const emails = annSendEmail
      ? subscribers
          .filter((s) => s.active !== false && s.email)
          .map((s) => s.email as string)
      : [];
    const chatIds = annSendTelegram
      ? [
          ...(channelChatIdInput.trim() ? [channelChatIdInput.trim()] : []),
          ...subscribers
            .filter((s) => s.active !== false && s.telegramChatId)
            .map((s) => s.telegramChatId as string)
        ]
      : [];

    if ((annSendEmail && emails.length > 0) || annSendTelegram) {
      try {
        const resp = await fetch('/api/notifications/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: created.title,
            category: created.category,
            message: created.body,
            postedBy: posterName,
            emails,
            telegramChatIds: chatIds
          })
        });
        const resJson = (await resp.json()) as {
          ok?: boolean;
          email?: { sentCount?: number; transport?: string; error?: string };
          telegram?: { configured?: boolean; sentCount?: number; error?: string };
        };
        const notes: string[] = [t('ማስታወቂያው በገጹ ላይ ተለጥፏል።', 'Announcement published.')];
        if (annSendEmail) {
          if ((resJson.email?.sentCount || 0) > 0) {
            notes.push(t(`ለ${resJson.email?.sentCount} ኢሜይሎች ተልኳል።`, `Sent to ${resJson.email?.sentCount} emails.`));
          } else if (emails.length > 0 && resJson.email?.transport === 'none') {
            notes.push(t('ኢሜይል ለመላክ SMTP/Resend በSecrets ውስጥ አልተሞላም።', 'Email transport not configured in Secrets.'));
          }
        }
        if (annSendTelegram) {
          if ((resJson.telegram?.sentCount || 0) > 0) {
            notes.push(
              t(
                `በቴሌግራም ለ${resJson.telegram?.sentCount} ተቀባዮች ተልኳል።`,
                `Sent to ${resJson.telegram?.sentCount} Telegram chats.`
              )
            );
          } else if (!resJson.telegram?.configured) {
            notes.push(
              t(
                'የቴሌግራም ቦት ቶከን (TELEGRAM_BOT_TOKEN) ገና በSecrets ላይ አልተሞላም።',
                'Telegram Bot Token not set in Secrets yet.'
              )
            );
          }
        }
        setBroadcastFeedback(notes.join(' '));
      } catch {
        setBroadcastFeedback(
          t(
            'ማስታወቂያው በድረ-ገጹ ላይ ተለጥፏል (የሰርቨር ኢሜይል/ቴሌግራም መላኪያ ግንኙነት አልተገኘም)።',
            'Announcement saved on portal (server broadcast skipped).'
          )
        );
      }
    } else {
      setBroadcastFeedback(t('ማስታወቂያው በተሳካ ሁኔታ ተለጥፏል።', 'Announcement published successfully.'));
    }

    setAnnTitle('');
    setAnnBody('');
    setAnnPinned(false);
    setIsComposerOpen(false);
    setIsBroadcasting(false);
  };

  const handleSubscribeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = subEmail.trim();
    const cleanTg = subTelegramChatId.trim();
    if (!subName.trim()) {
      setSubFeedback({ type: 'err', text: t('እባክዎ ስምዎን ያስገቡ።', 'Please enter your name.') });
      return;
    }
    if (!cleanEmail && !cleanTg) {
      setSubFeedback({
        type: 'err',
        text: t(
          'እባክዎ ቢያንስ የኢሜይል አድራሻ ወይም የቴሌግራም Chat ID ያስገቡ።',
          'Please enter an Email address or Telegram Chat ID.'
        )
      });
      return;
    }
    setSubSaving(true);
    setSubFeedback(null);

    onSaveSubscriber({
      name: subName.trim(),
      email: cleanEmail || undefined,
      telegramChatId: cleanTg || undefined,
      telegramUsername: subTelegramUsername.trim() || undefined,
      roleOrChapel: subAffiliation.trim() || undefined,
      topics: subTopics.length > 0 ? subTopics : ['announcements'],
      active: true
    });

    try {
      const resp = await fetch('/api/notifications/welcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: subName.trim(),
          email: cleanEmail,
          telegramChatId: cleanTg
        })
      });
      const data = (await resp.json()) as {
        email?: { attempted?: boolean; sent?: boolean };
        telegram?: { attempted?: boolean; sent?: boolean };
      };
      const parts: string[] = [
        t(
          'ምዝገባዎ በተሳካ ሁኔታ ተቀምጧል! አዳዲስ ማስታወቂያዎች እና የአገልግሎት ዝማኔዎች ይደርስዎታል።',
          'Subscribed successfully! You will receive church announcements and updates.'
        )
      ];
      if (data.email?.sent) {
        parts.push(t('የማረጋገጫ ኢሜይል ተልኮልዎታል።', 'Confirmation email sent.'));
      }
      if (data.telegram?.sent) {
        parts.push(t('በቴሌግራም መልዕክት ተልኮልዎታል።', 'Welcome Telegram message sent.'));
      }
      setSubFeedback({ type: 'ok', text: parts.join(' ') });
      setSubName('');
      setSubEmail('');
      setSubTelegramChatId('');
      setSubTelegramUsername('');
    } catch {
      setSubFeedback({
        type: 'ok',
        text: t('ምዝገባዎ በተሳካ ሁኔታ በመረጃ ቋት ውስጥ ተቀምጧል።', 'Subscription saved in church registry.')
      });
    } finally {
      setSubSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    setTgLoading(true);
    setTgFeedback(null);
    try {
      const resp = await fetch('/api/notifications/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: tgTestChatId.trim() || channelChatIdInput.trim()
        })
      });
      const json = (await resp.json()) as { ok?: boolean; chatId?: string; error?: string };
      if (!resp.ok || !json.ok) {
        setTgFeedback({ type: 'err', text: json.error || 'Telegram test failed' });
      } else {
        setTgFeedback({
          type: 'ok',
          text: t(
            `የሙከራ መልዕክት ወደ Telegram (${json.chatId}) በተሳካ ሁኔታ ተልኳል!`,
            `Test message sent to Telegram (${json.chatId}) successfully!`
          )
        });
      }
    } catch {
      setTgFeedback({ type: 'err', text: t('የሰርቨር ግንኙነት አልተሳካም።', 'Network error contacting server.') });
    } finally {
      setTgLoading(false);
    }
  };

  const handleLookupTelegramUpdates = async () => {
    setTgLoading(true);
    setTgFeedback(null);
    try {
      const resp = await fetch('/api/notifications/telegram/updates');
      const json = (await resp.json()) as {
        ok?: boolean;
        chats?: Array<{ chatId: string; displayName: string; username: string; lastText: string }>;
        error?: string;
      };
      if (!resp.ok || !json.ok) {
        setTgFeedback({ type: 'err', text: json.error || 'Failed to read Telegram updates' });
      } else {
        setDiscoveredChats(json.chats || []);
        if ((json.chats || []).length === 0) {
          setTgFeedback({
            type: 'ok',
            text: t(
              'እስካሁን ለቦቱ /start የላከ ሰው አልተገኘም። በቴሌግራም ለቦቱ መልዕክት ከላኩ በኋላ እንደገና ይጫኑ።',
              'No recent chats found yet. Send /start to your Telegram bot first and refresh.'
            )
          });
        }
      }
    } catch {
      setTgFeedback({ type: 'err', text: t('የቴሌግራም መረጃ ማምጣት አልተቻለም።', 'Failed to contact Telegram endpoint.') });
    } finally {
      setTgLoading(false);
    }
  };

  const handleBroadcastLiveSummary = async () => {
    setTgLoading(true);
    setTgFeedback(null);
    const emails = subscribers
      .filter((s) => s.active !== false && s.email)
      .map((s) => s.email as string);
    const chatIds = [
      ...(channelChatIdInput.trim() ? [channelChatIdInput.trim()] : []),
      ...subscribers
        .filter((s) => s.active !== false && s.telegramChatId)
        .map((s) => s.telegramChatId as string)
    ];

    const summaryMessage = buildBotReply('/summary').reply;

    try {
      const resp = await fetch('/api/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `የቤተ ክርስቲያን አጠቃላይ ሪፖርት እና መከታተያ (${currentYear} ዓ/ም)`,
          category: 'አጠቃላይ ማጠቃለያ',
          message: summaryMessage,
          postedBy: 'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ሲስተም',
          emails,
          telegramChatIds: chatIds
        })
      });
      const json = (await resp.json()) as {
        email?: { sentCount?: number };
        telegram?: { sentCount?: number; error?: string };
      };
      setTgFeedback({
        type: 'ok',
        text: t(
          `ጠቅላላ መከታተያ ማጠቃለያ ተልኳል — ኢሜይል: ${json.email?.sentCount || 0} | ቴሌግራም: ${json.telegram?.sentCount || 0}`,
          `Digest dispatched — Emails: ${json.email?.sentCount || 0} | Telegram: ${json.telegram?.sentCount || 0}`
        )
      });
    } catch {
      setTgFeedback({ type: 'err', text: t('ማጠቃለያውን መላክ አልተቻለም።', 'Failed to broadcast digest.') });
    } finally {
      setTgLoading(false);
    }
  };

  const qSearch = trackerSearch.trim().toLowerCase();

  return (
    <div className="space-y-5">
      {/* Top Sub-Navigation Bar */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
              activeTab === 'feed'
                ? 'bg-blue-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>
              {t(
                `ማስታወቂያዎች እና መከታተያ (${sortedAnnouncements.length})`,
                `Announcements & Tracker (${sortedAnnouncements.length})`
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
              activeTab === 'email'
                ? 'bg-blue-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{t(`ኢሜይል ማስገቢያ (${subscribers.filter((s) => s.email).length})`, `Email Hub (${subscribers.filter((s) => s.email).length})`)}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('telegram')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
              activeTab === 'telegram'
                ? 'bg-sky-700 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>{t('የቴሌግራም ቦት (Telegram Bot)', 'Telegram Bot')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
          <span className="tabular-nums">
            {t('ተመዝጋቢዎች፦', 'Subscribers:')} {subscribers.length}
          </span>
          <button
            type="button"
            onClick={fetchServerStatus}
            disabled={statusLoading}
            className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
            title={t('ሁኔታ አድስ', 'Refresh connection status')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <PageUsageGuideBar pageKey="communityHubTab" />

      {/* TAB 1: ANNOUNCEMENTS + SITE-WIDE TRACKER */}
      {activeTab === 'feed' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-blue-800" />
                  <span>{t('የቤተ ክርስቲያን ማስታወቂያዎች', 'Church Announcements Board')}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'በአመራሮች እና በክፍሎች የሚለጠፉ አጠቃላይ መልዕክቶች እና ጥሪዎች',
                    'Official notices, program schedules, and announcements from church leadership'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('email')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-950 text-xs font-bold cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{t('በኢሜይል ተቀበል', 'Get via Email')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('telegram')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-950 text-xs font-bold cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>{t('በቴሌግራም ቦት ተከታተል', 'Track on Telegram Bot')}</span>
                </button>
                {canPublish && (
                  <button
                    type="button"
                    onClick={() => setIsComposerOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('አዲስ ማስታወቂያ ልጠፍ', 'Post Announcement')}</span>
                  </button>
                )}
              </div>
            </div>

            {broadcastFeedback && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{broadcastFeedback}</span>
              </div>
            )}

            {canPublish && isComposerOpen && (
              <form
                onSubmit={handlePublishAnnouncement}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('የማስታወቂያው ርዕስ *', 'Announcement Title *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder={t('ምሳሌ፦ የሩብ ዓመት ጠቅላላ ጉባኤ ጥሪ', 'e.g., Quarterly General Assembly')}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('ምድብ', 'Category')}
                    </label>
                    <select
                      value={annCategory}
                      onChange={(e) => setAnnCategory(e.target.value as ChurchAnnouncementCategory)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold"
                    >
                      {ANNOUNCEMENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ዝርዝር መልዕክት *', 'Message Details *')}
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder={t('ሙሉ የማስታወቂያውን መልዕክት እዚህ ይጻፉ...', 'Write the full announcement details here...')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t('የሚመለከታቸው (Target Audience)', 'Target Audience')}
                    </label>
                    <input
                      type="text"
                      value={annTarget}
                      onChange={(e) => setAnnTarget(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pt-4">
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={annPinned}
                        onChange={(e) => setAnnPinned(e.target.checked)}
                      />
                      <span>{t('ከላይ ሰካ (Pin)', 'Pin to top')}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={annSendEmail}
                        onChange={(e) => setAnnSendEmail(e.target.checked)}
                      />
                      <span>{t('በኢሜይል ላክ', 'Email')}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={annSendTelegram}
                        onChange={(e) => setAnnSendTelegram(e.target.checked)}
                      />
                      <span>{t('በቴሌግራም ላክ', 'Telegram')}</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsComposerOpen(false)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold cursor-pointer"
                  >
                    {t('ተው', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isBroadcasting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {isBroadcasting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{t('ልጠፍ እና አሰራጭ', 'Publish & Broadcast')}</span>
                  </button>
                </div>
              </form>
            )}

            {sortedAnnouncements.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                {t(
                  'እስካሁን የተለጠፈ ማስታወቂያ የለም። አዳዲስ ማስታወቂያዎች እዚህ ይቀመጣሉ።',
                  'No announcements have been posted yet. New announcements will appear here.'
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {sortedAnnouncements.map((ann) => (
                  <div
                    key={ann.id}
                    className={`rounded-xl border p-4 space-y-1.5 ${
                      ann.pinned
                        ? 'bg-amber-50/70 border-amber-300'
                        : 'bg-slate-50/60 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          <span className="text-blue-900">[{ann.category}]</span>
                          {ann.pinned && (
                            <span className="inline-flex items-center gap-1 text-amber-800">
                              <Pin className="w-3 h-3" />
                              <span>{t('ተሰክቷል', 'Pinned')}</span>
                            </span>
                          )}
                          <span className="text-slate-400">·</span>
                          <DualDateBadge value={ann.createdAt} mode="inline" />
                        </div>
                        <h4 className="text-sm font-extrabold text-slate-900">{ann.title}</h4>
                      </div>
                      {canPublish && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePinAnnouncement(ann.id)}
                            className="p-1.5 rounded-lg hover:bg-white text-slate-600 cursor-pointer"
                            title={t('ሰካ / አንሳ', 'Pin / Unpin')}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAnnouncement(ann.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                            title={t('ሰርዝ', 'Delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {ann.body}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-semibold">
                      <span>{t('ላኪ፦', 'By:')} {ann.postedBy}</span>
                      {ann.targetAudience && (
                        <span>{t('የሚመለከታቸው፦', 'For:')} {ann.targetAudience}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-700" />
                  <span>
                    {t(
                      'በገጹ ላይ ያለውን ሁሉንም እንቅስቃሴ የቀጥታ መከታተያ',
                      'Live Church Portal Activity & Progress Tracker'
                    )}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t(
                    'በሁሉም ዘርፎች እና ቻፕሎች ያለውን የስራ ክንውን፣ ተግባራት፣ ሪፖርቶች እና ማጠቃለያ በቀጥታ ይከታተሉ',
                    'Follow live execution progress, activities, chapels, and reports across all pages'
                  )}
                </p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trackerSearch}
                  onChange={(e) => setTrackerSearch(e.target.value)}
                  placeholder={t('በሁሉም ገጾች ፈልግ...', 'Search across portal...')}
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white w-56"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                  <Target className="w-3.5 h-3.5 text-blue-800" />
                  <span>{t('ጠቅላላ የስራ ክንውን', 'Overall Execution')}</span>
                </div>
                <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
                  {executiveDigest.totals.overallExecutionPct}%
                </div>
                <div className="text-[11px] text-slate-600 tabular-nums">
                  {executiveDigest.totals.totalPlanDone.toLocaleString()} /{' '}
                  {executiveDigest.totals.totalPlanTarget.toLocaleString()}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-amber-700" />
                  <span>{t('አባላት እና ልጆች', 'Members & Children')}</span>
                </div>
                <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
                  {executiveDigest.totals.totalChurchMembers.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-600 tabular-nums">
                  {t('ልጆች', 'Children')} {executiveDigest.totals.totalChurchChildren.toLocaleString()} ·{' '}
                  {t('ሰንበት', 'SS')} {executiveDigest.totals.totalSundayStudents.toLocaleString()}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{t('የአገልግሎት ተግባራት', 'Ministry Activities')}</span>
                </div>
                <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
                  {executiveDigest.totals.completedActivities} / {executiveDigest.totals.totalActivities}
                </div>
                <div className="text-[11px] text-slate-600 tabular-nums">
                  {t('ሪፖርቶች፦', 'Submissions:')} {executiveDigest.totals.totalSubmissions}
                </div>
              </div>

              {canSeeFinance ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{t('ፋይናንስ (ገቢ / ወጪ)', 'Finance (In / Out)')}</span>
                  </div>
                  <div className="text-lg font-extrabold text-emerald-800 tabular-nums mt-1">
                    {executiveDigest.totals.netCombinedBalance.toLocaleString()} {t('ብር', 'ETB')}
                  </div>
                  <div className="text-[11px] text-slate-600 tabular-nums">
                    +{executiveDigest.totals.totalCombinedIncome.toLocaleString()} / −
                    {executiveDigest.totals.totalCombinedExpense.toLocaleString()}
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <Church className="w-3.5 h-3.5 text-blue-800" />
                    <span>{t('አጥቢያ ቻፕሎች', 'Local Chapels')}</span>
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-1">
                    {executiveDigest.chapelRows.length}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {t('ሁሉም የአገልግሎት ዘርፎች', 'All active church chapels')}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: t('ሁሉም ክፍሎች', 'All Updates') },
                  { id: 'activities', label: t(`ተግባራት (${executiveDigest.activityEntries.length})`, `Activities (${executiveDigest.activityEntries.length})`) },
                  { id: 'plans', label: t(`ዘርፎች ዕቅድ (${executiveDigest.sectorRows.length})`, `Sector Plans (${executiveDigest.sectorRows.length})`) },
                  { id: 'submissions', label: t(`ሪፖርቶች (${executiveDigest.submissions.length})`, `Reports (${executiveDigest.submissions.length})`) },
                  { id: 'chapels', label: t(`10ሩ ቻፕሎች (${executiveDigest.chapelRows.length})`, `10 Chapels (${executiveDigest.chapelRows.length})`) }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTrackerFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    trackerFilter === f.id
                      ? 'bg-blue-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(trackerFilter === 'all' || trackerFilter === 'activities') &&
                executiveDigest.activityEntries
                  .filter(
                    (a) =>
                      !qSearch ||
                      a.title.toLowerCase().includes(qSearch) ||
                      a.unitNameAm.toLowerCase().includes(qSearch)
                  )
                  .slice(0, trackerFilter === 'activities' ? 40 : 8)
                  .map((act) => (
                    <div
                      key={act.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-500 text-[11px]">
                          {act.unitNameAm} · {act.category}
                        </div>
                        <div className="font-extrabold text-slate-900">{act.title}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-[11px] font-bold">
                        <DualDateBadge value={act.date} mode="inline" />
                        <span className="text-emerald-800">{act.status}</span>
                      </div>
                    </div>
                  ))}

              {(trackerFilter === 'all' || trackerFilter === 'plans') &&
                executiveDigest.sectorRows
                  .filter(
                    (s) =>
                      (s.planTarget > 0 || s.activitiesCount > 0) &&
                      (!qSearch || s.nameAm.toLowerCase().includes(qSearch))
                  )
                  .slice(0, trackerFilter === 'plans' ? 20 : 6)
                  .map((s) => (
                    <div
                      key={`trk_sec_${s.unitId}`}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 break-words leading-snug">{s.nameAm}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {t('ዕቅድ ክንውን', 'Plans')}: {s.planDone}/{s.planTarget} · {t('ተግባራት', 'Activities')}: {s.activitiesCount}
                        </div>
                      </div>
                      <div className="text-right font-extrabold text-blue-900 tabular-nums shrink-0">
                        {s.executionPct}%
                      </div>
                    </div>
                  ))}

              {(trackerFilter === 'all' || trackerFilter === 'submissions') &&
                executiveDigest.submissions
                  .filter(
                    (s) =>
                      !qSearch ||
                      s.title.toLowerCase().includes(qSearch) ||
                      s.senderUnitName.toLowerCase().includes(qSearch)
                  )
                  .slice(0, trackerFilter === 'submissions' ? 30 : 5)
                  .map((sub) => (
                    <div
                      key={`trk_sub_${sub.id}`}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="text-[11px] font-bold text-slate-500">
                          {sub.senderChapel
                            ? `${sub.senderUnitName} (${sub.senderChapel})`
                            : sub.senderUnitName}
                        </div>
                        <div className="font-extrabold text-slate-900">{sub.title}</div>
                      </div>
                      <div className="text-[11px] font-bold text-blue-900 shrink-0">
                        <DualDateBadge value={sub.submittedAt} mode="inline" />
                      </div>
                    </div>
                  ))}

              {trackerFilter === 'chapels' &&
                executiveDigest.chapelRows
                  .filter((c) => !qSearch || c.chapelName.toLowerCase().includes(qSearch))
                  .map((c) => (
                    <div
                      key={`trk_ch_${c.chapelName}`}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-slate-900">{c.chapelName}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {t('አባላት', 'Members')} {c.churchMembersCount} · {t('ልጆች', 'Children')} {c.churchChildrenCount} · {t('ሰንበት', 'SS')} {c.sundayStudentsCount}
                        </div>
                      </div>
                      <div className="font-extrabold text-amber-800 tabular-nums">
                        {t('ዕቅድ', 'Plans')} {c.executionPct}%
                      </div>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EMAIL SUBSCRIPTION */}
      {activeTab === 'email' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-800" />
                <span>
                  {t(
                    'የኢሜይል ማስገቢያ — ማስታወቂያዎችን እና የገጹን እንቅስቃሴ በኢሜይል ይቀበሉ',
                    'Email Registration — Receive Announcements & Portal Updates'
                  )}
                </span>
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {t(
                  'ማንኛውም የዌቡ ተጠቃሚ ኢሜይሉን በማስገባት የቤተ ክርስቲያኒቱን ማስታወቂያዎች፣ የስራ ክንውን ሪፖርቶችን እና መርሃግብሮችን በቀጥታ መከታተል ይችላል።',
                  'Any portal user can enter their email to receive church announcements, activity updates, and report summaries.'
                )}
              </p>
            </div>

            {subFeedback && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-bold flex items-center gap-2 border ${
                  subFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {subFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                )}
                <span>{subFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleSubscribeSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ሙሉ ስም *', 'Full Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder={t('ሙሉ ስምዎን ያስገቡ', 'Enter your full name')}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የኢሜይል አድራሻ *', 'Email Address *')}
                  </label>
                  <input
                    type="email"
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ቻፕል / ዘርፍ (አማራጭ)', 'Chapel / Ministry (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={subAffiliation}
                    onChange={(e) => setSubAffiliation(e.target.value)}
                    placeholder={t('ምሳሌ፦ ኤልሮኢ ቻፕል / ወጣቶች', 'e.g., Elroi Chapel / Youth')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('Telegram Chat ID (አማራጭ)', 'Telegram Chat ID (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={subTelegramChatId}
                    onChange={(e) => setSubTelegramChatId(e.target.value)}
                    placeholder="e.g. 123456789"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('Telegram Username (አማራጭ)', 'Telegram @username (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={subTelegramUsername}
                    onChange={(e) => setSubTelegramUsername(e.target.value)}
                    placeholder="@username"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-700 mb-2">
                  {t('መከታተል የሚፈልጓቸው መረጃዎች፦', 'Topics to receive:')}
                </div>
                <div className="flex flex-wrap gap-3">
                  {(
                    [
                      { key: 'announcements', label: t('ማስታወቂያዎች', 'Announcements') },
                      { key: 'activities', label: t('የአገልግሎት ተግባራት', 'Activities') },
                      { key: 'reports', label: t('የስራ ክንውን ሪፖርቶች', 'Execution Reports') },
                      { key: 'finance', label: t('የፋይናንስ ማጠቃለያ', 'Finance Summary') }
                    ] as const
                  ).map((item) => {
                    const checked = subTopics.includes(item.key);
                    return (
                      <label
                        key={item.key}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSubTopics((prev) =>
                              prev.includes(item.key)
                                ? prev.filter((k) => k !== item.key)
                                : [...prev, item.key]
                            )
                          }
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-[11px] text-slate-500">
                  {serverStatus?.emailConfigured
                    ? t(
                        `የኢሜይል መላኪያ ተገናኝቷል (${serverStatus.emailTransport.toUpperCase()})`,
                        `Email delivery active (${serverStatus.emailTransport.toUpperCase()})`
                      )
                    : t(
                        'ምዝገባዎ ይቀመጣል፤ ቀጥታ ኢሜይል መላኪያ በሰርቨር ሲሞላ ወዲያውኑ መልዕክት ይልካል።',
                        'Saved in church registry; live email dispatch activates once SMTP/Resend secrets are set.'
                      )}
                </div>
                <button
                  type="submit"
                  disabled={subSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold transition cursor-pointer disabled:opacity-60"
                >
                  {subSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{t('ኢሜይል መዝግብ (Subscribe)', 'Register Email')}</span>
                </button>
              </div>
            </form>
          </div>

          {canManageAdmin && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-slate-900">
                  {t(
                    `የተመዘገቡ የኢሜይል እና የቴሌግራም ተከታታዮች (${subscribers.length})`,
                    `Registered Email & Telegram Subscribers (${subscribers.length})`
                  )}
                </div>
                <button
                  type="button"
                  disabled={tgLoading || subscribers.length === 0}
                  onClick={handleBroadcastLiveSummary}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('ለሁሉም የአገልግሎት ማጠቃለያ ላክ', 'Broadcast Summary to All')}</span>
                </button>
              </div>
              {subscribers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  {t('እስካሁን የተመዘገበ ተጠቃሚ የለም።', 'No subscribers registered yet.')}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="py-2 px-3 text-left">{t('ስም', 'Name')}</th>
                        <th className="py-2 px-3 text-left">{t('ኢሜይል', 'Email')}</th>
                        <th className="py-2 px-3 text-left">{t('ቴሌግራም', 'Telegram')}</th>
                        <th className="py-2 px-3 text-left">{t('ክፍል / ቻፕል', 'Affiliation')}</th>
                        <th className="py-2 px-3 text-right">{t('አስወግድ', 'Remove')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subscribers.map((sub) => (
                        <tr key={sub.id}>
                          <td className="py-2 px-3 font-bold text-slate-900">{sub.name}</td>
                          <td className="py-2 px-3 font-mono text-slate-700">{sub.email || '—'}</td>
                          <td className="py-2 px-3 font-mono text-sky-800">
                            {sub.telegramChatId || sub.telegramUsername || '—'}
                          </td>
                          <td className="py-2 px-3 text-slate-600">{sub.roleOrChapel || '—'}</td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteSubscriber(sub.id)}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TELEGRAM BOT */}
      {activeTab === 'telegram' && (
        <div className="space-y-6">
          <div className="bg-sky-950 text-white rounded-2xl p-5 border border-sky-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                <Bot className="w-4 h-4" />
                <span>{t('የቤተ ክርስቲያን ኦፊሴላዊ የቴሌግራም ቦት', 'Official Church Telegram Bot')}</span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold">
                {effectiveBotUsername
                  ? `@${effectiveBotUsername}`
                  : t('የቴሌግራም መከታተያ ቦት (በቀጥታ መልዕክትና ዝማኔ)', 'Church Telegram Tracker Bot')}
              </h3>
              <p className="text-xs text-sky-100/85">
                {t(
                  'ማስታወቂያዎችን፣ የስራ ክንውን ሪፖርቶችን፣ የገቢና ወጪ ሁኔታን እና የቻፕሎችን መረጃ በቴሌግራም ወይም እዚህ በቀጥታ ይከታተሉ።',
                  'Track church announcements, execution plans, finances, and chapel updates right here or on Telegram.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {effectiveBotUsername && (
                <a
                  href={`https://t.me/${effectiveBotUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t('በቴሌግራም ቦቱን ክፈት', 'Open in Telegram')}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('email')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{t('Chat ID በመዝገብ አገናኝ', 'Link Your Chat ID')}</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <Terminal className="w-4 h-4 text-sky-400" />
                <span>
                  {t(
                    'የቴሌግራም ቦት የቀጥታ መከታተያ (Sector PIN Access)',
                    'Live Telegram Bot Interactive Console'
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {botUnlockedTarget && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                    <Unlock className="w-3 h-3" />
                    <span>{botUnlockedTarget.label}</span>
                  </span>
                )}
                {botPendingTarget && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                    <KeyRound className="w-3 h-3" />
                    <span>PIN፦ {botPendingTarget.label}</span>
                  </span>
                )}
                {!botUnlockedTarget && !botPendingTarget && (
                  <span className="text-[11px] text-slate-300">
                    {t('የዘርፍ ስም ጽፈው በገጹ PIN ይክፈቱ', 'Type any sector name & enter its page PIN')}
                  </span>
                )}
              </div>
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5">
              {[
                { cmd: '/sectors', label: '/sectors · ሁሉም ዘርፎች' },
                { cmd: '/announcements', label: '/announcements · ማስታወቂያዎች' },
                { cmd: '/summary', label: '/summary · ጠቅላላ ማጠቃለያ' },
                { cmd: '/chapels', label: '/chapels · 10ሩ ቻፕሎች' },
                { cmd: '/help', label: '/help · መመሪያ' },
                ...(botUnlockedTarget || botPendingTarget ? [{ cmd: '/logout', label: '🔒 ዝጋ / ውጣ' }] : [])
              ].map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => sendBotCommand(item.cmd)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-sky-500 hover:text-sky-800 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {botUnlockedTarget && (
              <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-emerald-900 mr-1">
                  {t('የተከፈተ ገጽ፦', 'Unlocked Sector:')}
                </span>
                {(
                  [
                    ['overview', '📊 አጠቃላይ'],
                    ['plans', '🎯 1. ዕቅዶች'],
                    ...(botUnlockedTarget.kind !== 'chapel' ? [['activities', '📋 2. ተግባራት']] : []),
                    ['finance', '💰 3. ገቢ/ወጪ'],
                    ['members', '👥 4. አባላት/መሪዎች'],
                    ...(botUnlockedTarget.kind !== 'chapel' ? [['submissions', '📄 5. ሪፖርቶች']] : [])
                  ] as Array<[TelegramSectorSection, string]>
                ).map(([secKey, secLabel]) => (
                  <button
                    key={secKey}
                    type="button"
                    onClick={() => openUnlockedSection(secKey)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-[11px] font-bold text-emerald-900 cursor-pointer"
                  >
                    {secLabel}
                  </button>
                ))}
              </div>
            )}

            {botAmbiguousTargets.length > 0 && (
              <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-amber-950 mr-1">
                  {t('የሚፈልጉትን ዘርፍ ይምረጡ፦', 'Select matching sector:')}
                </span>
                {botAmbiguousTargets.map((choice, idx) => (
                  <button
                    key={`${choice.kind}_${choice.id}`}
                    type="button"
                    onClick={() => selectBotTargetForPin(choice)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-[11px] font-bold text-slate-900 cursor-pointer"
                  >
                    {idx + 1}. {choice.label}
                  </button>
                ))}
              </div>
            )}

            <div className="p-4 space-y-3 max-h-[32rem] overflow-y-auto bg-slate-50/50">
              {botMessages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[95%] sm:max-w-[90%] rounded-2xl px-4 py-2.5 text-xs whitespace-pre-wrap break-words leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-blue-900 text-white font-bold'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendBotCommand(botCommandInput);
              }}
              className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
            >
              {botPendingTarget && <Lock className="w-4 h-4 text-amber-600 shrink-0" />}
              <input
                type={botPendingTarget ? 'password' : 'text'}
                value={botCommandInput}
                onChange={(e) => setBotCommandInput(e.target.value)}
                autoComplete={botPendingTarget ? 'off' : 'on'}
                placeholder={
                  botPendingTarget
                    ? t(
                        `የ${botPendingTarget.label} ምስጢር ቁጥር (PIN) ያስገቡ...`,
                        `Enter secret PIN for ${botPendingTarget.label}...`
                      )
                    : t(
                        'የዘርፍ ስም ወይም ትዕዛዝ ይጻፉ (ምሳሌ፦ የልጆች አገልግሎት, አስተዳደርና ፋይናንስ, ኤልሮኢ ቻፕል, /sectors)...',
                        'Type any sector name, chapel name, or /sectors...'
                      )
                }
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
              />
              {botPendingTarget && (
                <button
                  type="button"
                  onClick={() => sendBotCommand('/cancel')}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  {t('ሰርዝ', 'Cancel')}
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-extrabold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{botPendingTarget ? t('ክፈት', 'Unlock') : t('ላክ', 'Send')}</span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sky-700" />
                  <span>
                    {t(
                      'የቴሌግራም ቦት ግንኙነት እና የቀጥታ መልዕክት ሙከራ',
                      'Telegram Bot Connection & Live Push Testing'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {serverStatus?.telegramConfigured
                    ? t(
                        'የቴሌግራም ቦት ቶከን በሰርቨር Secrets ውስጥ ተገናኝቷል — ቀጥታ መልዕክት መላክ ይችላሉ።',
                        'Telegram Bot Token is configured on the server — live Telegram delivery is ready.'
                      )
                    : t(
                        'ቀጥታ ወደ Telegram App ለመላክ በSettings -> Secrets ላይ TELEGRAM_BOT_TOKEN ያስገቡ።',
                        'Configure TELEGRAM_BOT_TOKEN in server Secrets to enable direct Telegram push messages.'
                      )}
                </p>
              </div>
              {canManageAdmin && (
                <button
                  type="button"
                  disabled={tgLoading}
                  onClick={handleBroadcastLiveSummary}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('የገጹን ማጠቃለያ በቴሌግራም ላክ', 'Send Portal Digest Now')}</span>
                </button>
              )}
            </div>

            {tgFeedback && (
              <div
                className={`rounded-xl px-4 py-2.5 font-bold flex items-center gap-2 border ${
                  tgFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {tgFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                )}
                <span>{tgFeedback.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-end gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="flex-1 min-w-[210px]">
                <label className="block font-bold text-slate-700 mb-1">
                  {t('የሙከራ መልዕክት መላኪያ Telegram Chat ID / @Channel', 'Test Telegram Chat ID or @Channel')}
                </label>
                <input
                  type="text"
                  value={tgTestChatId}
                  onChange={(e) => setTgTestChatId(e.target.value)}
                  placeholder={channelChatIdInput || 'e.g. 123456789 or @yourchannel'}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-mono"
                />
              </div>
              <button
                type="button"
                disabled={tgLoading}
                onClick={handleTestTelegram}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('የሙከራ መልዕክት ላክ', 'Send Test')}</span>
              </button>
              {canManageAdmin && (
                <button
                  type="button"
                  disabled={tgLoading}
                  onClick={handleLookupTelegramUpdates}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('አዳዲስ Chat ID ፈልግ', 'Discover Chat IDs')}</span>
                </button>
              )}
            </div>

            {discoveredChats.length > 0 && (
              <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 space-y-2">
                <div className="font-bold text-sky-950">
                  {t('ከቴሌግራም ቦት የተገኙ ተጠቃሚዎች/ግሩፖች (ለመምረጥ ይጫኑ)፦', 'Discovered Telegram Chats (click to select):')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {discoveredChats.map((ch) => (
                    <button
                      key={ch.chatId}
                      type="button"
                      onClick={() => setTgTestChatId(ch.chatId)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-sky-300 hover:bg-sky-100 text-left cursor-pointer"
                    >
                      <div className="font-extrabold text-slate-900">
                        {ch.displayName} {ch.username}
                      </div>
                      <div className="font-mono text-[10px] text-sky-800">ID: {ch.chatId}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {canManageAdmin && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('የቴሌግራም ቦት Username (ያለ @)', 'Telegram Bot Username (without @)')}
                  </label>
                  <input
                    type="text"
                    value={botUsernameInput}
                    onChange={(e) => setBotUsernameInput(e.target.value)}
                    placeholder={DEFAULT_TELEGRAM_BOT_USERNAME}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {t('ነባሪ የቤተ ክርስቲያን ቻናል / ግሩፕ Chat ID', 'Default Church Channel / Group Chat ID')}
                  </label>
                  <input
                    type="text"
                    value={channelChatIdInput}
                    onChange={(e) => setChannelChatIdInput(e.target.value)}
                    placeholder="-100xxxxxxxxxx or @channel"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowPublicFinance}
                      onChange={(e) => setAllowPublicFinance(e.target.checked)}
                    />
                    <span>
                      {t(
                        'በሞር ገጽ ላይ የፋይናንስ ጠቅላላ ማጠቃለያ (ገቢ/ወጪ) ለሁሉም ተጠቃሚዎች እንዲታይ ፍቀድ',
                        'Allow overall financial summary totals to appear in More Hub for all visitors'
                      )}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveTelegramSettings({
                        botUsername:
                          botUsernameInput.trim().replace(/^@/, '') || DEFAULT_TELEGRAM_BOT_USERNAME,
                        channelOrGroupChatId: channelChatIdInput.trim(),
                        autoBroadcastAnnouncements: true,
                        allowPublicFinancialSummary: allowPublicFinance,
                        updatedAt: new Date().toISOString()
                      });
                      setTgFeedback({
                        type: 'ok',
                        text: t('የቴሌግራም ቦት ቅንብሮች ተቀምጠዋል።', 'Telegram bot settings saved.')
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold cursor-pointer"
                  >
                    {t('ቅንብሮችን አስቀምጥ', 'Save Bot Settings')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
