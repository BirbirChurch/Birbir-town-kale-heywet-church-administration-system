import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LogOut,
  Database,
  Shield,
  User,
  Menu,
  Globe,
  Bell,
  Megaphone,
  Mail,
  Send,
  ChevronDown,
  CheckCheck,
  FileText,
  Target,
  ArrowUpRight,
  MousePointerClick,
  Sparkles
} from 'lucide-react';
import { OrgUnitId, Role } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { DualLiveClock } from './DualDate';
import { formatDualDateTimeText } from '../utils/ethiopianDate';
import { ChurchLogoBadge } from './ChurchLogoBadge';
import { TextWeightControl } from './TextWeightControl';
import { PWAInstallButton } from './PWAInstallButton';
import { useHoverInfoReader } from './HoverInfoReader';
import type { AppNotificationCategory, AppNotificationItem } from '../utils/notificationsFeed';

interface HeaderProps {
  currentUserRole: Role | null;
  loggedInTeacherName?: string;
  loggedInChapel?: string | null;
  loggedInUnit?: OrgUnitId | null;
  onLogout: () => void;
  syncStatus: 'connected' | 'saving' | 'offline' | 'error';
  onOpenSyncModal?: () => void;
  onToggleSidebar?: () => void;
  onOpenMoreHub?: (tab?: 'feed' | 'email' | 'telegram') => void;
  announcementsCount?: number;
  notifications?: AppNotificationItem[];
  seenNotificationIds?: Set<string>;
  onNotificationClick?: (item: AppNotificationItem) => void;
  onMarkAllNotificationsRead?: () => void;
  onOpenAiSearch?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUserRole,
  loggedInTeacherName,
  loggedInChapel,
  loggedInUnit,
  onLogout,
  syncStatus,
  onOpenSyncModal,
  onToggleSidebar,
  onOpenMoreHub,
  announcementsCount = 0,
  notifications = [],
  seenNotificationIds = new Set(),
  onNotificationClick,
  onMarkAllNotificationsRead,
  onOpenAiSearch
}) => {
  const { lang, setLang, t, unitName, chapelLabel } = useLanguage();
  const { enabled: hoverReaderEnabled, toggleEnabled: toggleHoverReader } = useHoverInfoReader();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | AppNotificationCategory>('all');
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !seenNotificationIds.has(n.id)).length,
    [notifications, seenNotificationIds]
  );

  const filteredNotifications = useMemo(() => {
    const base =
      notifFilter === 'all'
        ? notifications
        : notifications.filter((n) => n.category === notifFilter);
    return base.slice(0, 35);
  }, [notifications, notifFilter]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [moreMenuOpen]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [notifOpen]);

  const getRoleLabel = () => {
    if (currentUserRole === 'admin') return t('ዋና አዲሚን (Super Admin)', 'Super Admin');
    if (currentUserRole === 'children_coordinator') {
      return t('የልጆች አገልግሎት አስተባባሪ', 'Children Coordinator');
    }
    if (currentUserRole === 'youth_coordinator') {
      return t('የወጣቶች አገልግሎት አስተባባሪ', 'Youth Coordinator');
    }
    if (currentUserRole === 'leader') {
      if (loggedInChapel) return chapelLabel(loggedInChapel);
      if (loggedInUnit) return unitName(loggedInUnit);
      return t('የቤተክርስቲያን መሪ', 'Church Leader');
    }
    if (currentUserRole === 'teacher') {
      return t(
        `የልጆች አገልግሎት › መምህር ${loggedInTeacherName || ''}`,
        `Children › Teacher ${loggedInTeacherName || ''}`
      );
    }
    return t('ያልገቡ', 'Signed Out');
  };

  const toneBadgeClass = (tone: AppNotificationItem['tone']) => {
    switch (tone) {
      case 'rose':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'emerald':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'indigo':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'amber':
        return 'bg-amber-100 text-amber-900 border-amber-200';
      default:
        return 'bg-sky-100 text-sky-900 border-sky-200';
    }
  };

  return (
    <header className="relative z-30 bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 text-white print:hidden border-b-2 border-amber-400/60 shadow-sm">
      {/* Tier 1: Primary Church Identity & Account Exit (Locked single-line title so text scaling never drops it downward) */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-3">
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 border border-white/20 cursor-pointer shrink-0"
                aria-label={t('መዋቅር ማውጫ ክፈት', 'Open navigation menu')}
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <ChurchLogoBadge className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl shrink-0 ring-1 ring-amber-400/40" />
            <div className="min-w-0 flex-1">
              <h1 className="text-[clamp(15px,2vw,22px)] font-extrabold tracking-tight text-white leading-tight sm:whitespace-nowrap truncate">
                {t(
                  'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን',
                  'Birbir Town Kale Heywet Church'
                )}
              </h1>
              <p className="text-slate-300 text-[11px] font-medium mt-0.5 truncate">
                {t(
                  'የአጥቢያ ቤተ ክርስቲያን መዋቅር እና የተቀናጀ የአገልግሎት መረጃ ሥርዓት',
                  'Local Church Structure & Integrated Ministry Information System'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentUserRole && (
              <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-900/65 border border-blue-700/60 text-slate-100 text-xs font-bold whitespace-nowrap max-w-[260px]">
                {currentUserRole === 'admin' ||
                currentUserRole === 'children_coordinator' ||
                currentUserRole === 'youth_coordinator' ? (
                  <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <User className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                )}
                <span className="truncate">{getRoleLabel()}</span>
              </div>
            )}

            {currentUserRole && (
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1.5 bg-rose-600/90 hover:bg-rose-500 text-white text-xs px-3 py-2 rounded-xl font-bold transition shadow cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{t('ውጣ', 'Sign Out')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tier 2: Single-Row Utility, Clock & Menu Controls */}
      <div className="bg-slate-950/55 border-t border-white/10">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {currentUserRole && (
              <div className="flex md:hidden items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-900/65 border border-blue-700/60 text-slate-100 text-[11px] font-bold whitespace-nowrap max-w-[190px]">
                <User className="w-3 h-3 text-cyan-400 shrink-0" />
                <span className="truncate">{getRoleLabel()}</span>
              </div>
            )}
            <DualLiveClock variant="header" className="shrink-0" />
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
            {/* Language Switcher */}
            <div
              className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl p-0.5 shrink-0"
              title={t('ቋንቋ ቀይር (አማርኛ / English)', 'Switch language (Amharic / English)')}
            >
              <Globe className="w-3.5 h-3.5 text-amber-300 ml-1.5 mr-0.5 shrink-0" />
              <button
                type="button"
                onClick={() => setLang('am')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                  lang === 'am' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                አማርኛ
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                  lang === 'en' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                English
              </button>
            </div>

            <TextWeightControl variant="header" />

            <button
              type="button"
              onClick={toggleHoverReader}
              aria-pressed={hoverReaderEnabled}
              data-hover-info={t(
                'ከርሰሩ በሚዞርበት ቦታ ሁሉ የእያንዳንዱን መረጃ፣ አዝራር እና ሠንጠረዥ ዝርዝር ማስነበቢያ መቆጣጠሪያ።',
                'Toggle the global cursor hover information reader for buttons, tables, and form fields.'
              )}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 border ${
                hoverReaderEnabled
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50 hover:bg-cyan-500/30'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
              <span>
                {hoverReaderEnabled
                  ? t('መረጃ አንባቢ: ክፍት', 'Reader: ON')
                  : t('መረጃ አንባቢ: ዝግ', 'Reader: OFF')}
              </span>
            </button>

            <PWAInstallButton variant="header" />

            {/* AI Smart Finder (Full System for Admin, Strictly Scoped for Other Roles) */}
            {currentUserRole && onOpenAiSearch && (
              <button
                type="button"
                onClick={onOpenAiSearch}
                data-hover-info={
                  currentUserRole === 'admin'
                    ? t(
                        'በመላው ሲስተም ውስጥ ያለውን ማንኛውንም መረጃ በAI በፍጥነት ይፈልጉ (Ctrl+K)',
                        'Search all church system data using AI (Ctrl+K)'
                      )
                    : t(
                        'ለእርስዎ በተፈቀደው መጠን ውስጥ ያለውን መረጃ ብቻ በAI ይፈልጉ (Ctrl+K)',
                        'Search only data inside your allowed scope using AI (Ctrl+K)'
                      )
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 border shadow-sm ${
                  currentUserRole === 'admin'
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 border-amber-200'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400/70'
                }`}
                title={
                  currentUserRole === 'admin'
                    ? t('ሙሉ የAI መረጃ ፈልጎ ማግኛ (Ctrl+K)', 'Full AI Smart Finder (Ctrl+K)')
                    : t('የተፈቀደ AI መረጃ ፈልጎ ማግኛ (Ctrl+K)', 'Scoped AI Smart Finder (Ctrl+K)')
                }
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {currentUserRole === 'admin'
                    ? t('AI ፈልግ (ሁሉም)', 'AI Search All')
                    : t('AI ፈልግ', 'AI Finder')}
                </span>
              </button>
            )}

            {/* Global New-Message Notification Bell Center */}
            {currentUserRole && (
              <div className="relative shrink-0" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setMoreMenuOpen(false);
                  }}
                  aria-expanded={notifOpen}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap border ${
                    unreadCount > 0
                      ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400/70 shadow-sm'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
                  }`}
                  title={t('የአዲስ መልዕክቶች ማሳወቂያ (Notifications)', 'New Messages & Notifications')}
                >
                  <Bell className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('ማሳወቂያ', 'Alerts')}</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-white text-rose-700 text-[10px] font-black tabular-nums leading-none">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[118px] sm:top-full sm:mt-2 z-50 sm:w-[400px] bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
                    <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Bell className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-xs font-extrabold truncate">
                          {t('የአዲስ መልዕክቶች ማሳወቂያ', 'Messages & Alerts')}
                        </span>
                        {unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-black tabular-nums">
                            {unreadCount} {t('አዲስ', 'New')}
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && onMarkAllNotificationsRead && (
                        <button
                          type="button"
                          onClick={onMarkAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>{t('ሁሉንም አንብቤያለሁ', 'Mark all read')}</span>
                        </button>
                      )}
                    </div>

                    {/* Filter Bar */}
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
                      {[
                        { id: 'all' as const, label: t('ሁሉም', 'All') },
                        { id: 'announcement' as const, label: t('ማስታወቂያ', 'Notices') },
                        { id: 'submission' as const, label: t('ሪፖርት/ደብዳቤ', 'Submissions') },
                        { id: 'dispatch' as const, label: t('ዕቅዶች', 'Plans') }
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setNotifFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                            notifFilter === tab.id
                              ? 'bg-blue-900 text-white'
                              : 'text-slate-600 hover:bg-slate-200/70'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="max-h-[60dvh] overflow-y-auto divide-y divide-slate-100">
                      {filteredNotifications.length === 0 ? (
                        <div className="py-10 px-4 text-center text-xs text-slate-400">
                          <Bell className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                          <p className="font-bold text-slate-500">
                            {t('በአሁኑ ጊዜ ምንም መልዕክት የለም።', 'No notifications right now.')}
                          </p>
                        </div>
                      ) : (
                        filteredNotifications.map((item) => {
                          const isUnread = !seenNotificationIds.has(item.id);
                          const CatIcon =
                            item.category === 'announcement'
                              ? Megaphone
                              : item.category === 'dispatch'
                              ? Target
                              : FileText;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                onNotificationClick?.(item);
                              }}
                              className={`w-full text-left px-4 py-3 transition flex items-start gap-2.5 cursor-pointer ${
                                isUnread
                                  ? 'bg-sky-50/85 hover:bg-sky-100/70'
                                  : 'bg-white hover:bg-slate-50'
                              }`}
                            >
                              <div className="mt-0.5 shrink-0">
                                <CatIcon
                                  className={`w-4 h-4 ${
                                    isUnread ? 'text-blue-800' : 'text-slate-400'
                                  }`}
                                />
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-extrabold whitespace-nowrap ${toneBadgeClass(
                                      item.tone
                                    )}`}
                                  >
                                    {t(item.badgeLabelAm, item.badgeLabelEn)}
                                  </span>
                                  {isUnread && (
                                    <span className="text-[10px] font-black text-rose-600 whitespace-nowrap">
                                      {t('● አዲስ', '● NEW')}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-extrabold text-slate-900 line-clamp-1">
                                  {item.title}
                                </div>
                                {item.body && (
                                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                                    {item.body}
                                  </p>
                                )}
                                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 pt-0.5">
                                  <span className="font-semibold truncate">{item.senderLabel}</span>
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-mono">
                                    {item.timestamp ? formatDualDateTimeText(item.timestamp, '') : ''}
                                    <ArrowUpRight className="w-3 h-3 text-blue-700" />
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Grouped More Menu (Announcements, Email, Telegram Bot) */}
            {onOpenMoreHub && (
              <div className="relative shrink-0" ref={moreMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-expanded={moreMenuOpen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('ሞር / መገናኛ', 'More Menu')}</span>
                  {announcementsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-950/15 text-[10px] font-black tabular-nums">
                      {announcementsCount}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {moreMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-60 bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-xl p-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenMoreHub('feed');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-amber-50 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <Megaphone className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>{t('ማስታወቂያዎች እና መከታተያ', 'Announcements & Feed')}</span>
                      </span>
                      {announcementsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-black tabular-nums">
                          {announcementsCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenMoreHub('email');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-emerald-50 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>{t('ኢሜይል ማስገቢያ', 'Email Subscription')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenMoreHub('telegram');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-sky-50 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                      <span>{t('የቴሌግራም ቦት', 'Telegram Bot')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenSyncModal}
              disabled={!onOpenSyncModal}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold backdrop-blur-md transition-all whitespace-nowrap shrink-0 ${
                onOpenSyncModal ? 'hover:bg-white/10 cursor-pointer' : 'cursor-default opacity-90'
              } ${
                syncStatus === 'connected'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : syncStatus === 'saving'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}
              title={
                onOpenSyncModal
                  ? t('የዳታቤዝ ሁኔታን ለማየትና ባክአፕ ለማውረድ ይጫኑ', 'Click to view database sync & download backup')
                  : t('የFirebase Firestore ዳታቤዝ ግንኙነት ሁኔታ', 'Firebase Firestore connection status')
              }
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>
                {syncStatus === 'connected'
                  ? t('ዳታቤዝ ተገናኝቷል', 'DB Connected')
                  : syncStatus === 'saving'
                  ? t('በመመዝገብ ላይ...', 'Saving...')
                  : syncStatus === 'error'
                  ? t('የዳታቤዝ ፍቃድ ስህተት', 'DB Permission Error')
                  : t('ከመስመር ውጭ', 'Offline')}
              </span>
            </button>

            {onOpenSyncModal && (
              <button
                type="button"
                onClick={onOpenSyncModal}
                className="bg-blue-800/85 hover:bg-blue-700 text-amber-300 border border-blue-700/60 text-xs px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 shadow cursor-pointer whitespace-nowrap shrink-0"
                title={t('የJSON ማስገቢያ፣ ባክአፕ ማውረጃና የFirebase ሁኔታ', 'JSON Import, Backup Export & Firebase Status')}
              >
                <span>{t('ዳታቤዝ & JSON', 'DB & JSON')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
