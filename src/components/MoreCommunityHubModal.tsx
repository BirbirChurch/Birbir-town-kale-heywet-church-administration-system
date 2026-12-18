import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bell } from 'lucide-react';
import {
  AppData,
  ChurchAnnouncement,
  NotificationSubscriber,
  OrgUnitId,
  Role,
  TelegramBotConfig
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { CommunityEmailTelegramPanel } from './CommunityEmailTelegramPanel';

interface MoreCommunityHubModalProps {
  isOpen: boolean;
  onClose: () => void;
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
  initialTab?: 'feed' | 'email' | 'telegram';
}

export const MoreCommunityHubModal: React.FC<MoreCommunityHubModalProps> = ({
  isOpen,
  onClose,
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
  initialTab = 'feed'
}) => {
  const { t } = useLanguage();

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.18 }}
            className="bg-white rounded-2xl w-full max-w-5xl max-h-[92dvh] flex flex-col border border-slate-200 overflow-hidden shadow-xl"
          >
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/35 text-amber-300 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-extrabold text-white break-words leading-snug">
                    {t(
                      'ተጨማሪ (More) — ማስታወቂያዎች፣ የገጽ መከታተያ፣ ኢሜይል እና ቴሌግራም ቦት',
                      'More — Announcements, Site Tracker, Email & Telegram Bot'
                    )}
                  </h2>
                  <p className="text-[11px] text-slate-300 break-words leading-snug">
                    {t(
                      'ሁሉም የድረ-ገጹ ተጠቃሚዎች ማስታወቂያዎችን እና የአገልግሎት ክንውኖችን በቀጥታ የሚከታተሉበት ማዕከል',
                      'Open portal for all users to follow announcements, church updates, email alerts & Telegram bot'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
                aria-label={t('ዝጋ', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body wrapping shared CommunityEmailTelegramPanel */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-slate-50/40">
              <CommunityEmailTelegramPanel
                appData={appData}
                currentYear={currentYear}
                currentUserRole={currentUserRole}
                loggedInUnit={loggedInUnit}
                loggedInChapel={loggedInChapel}
                loggedInTeacherName={loggedInTeacherName}
                onAddAnnouncement={onAddAnnouncement}
                onDeleteAnnouncement={onDeleteAnnouncement}
                onTogglePinAnnouncement={onTogglePinAnnouncement}
                onSaveSubscriber={onSaveSubscriber}
                onDeleteSubscriber={onDeleteSubscriber}
                onSaveTelegramSettings={onSaveTelegramSettings}
                initialTab={initialTab}
                syncKey={isOpen ? `open_${initialTab}` : 'closed'}
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
