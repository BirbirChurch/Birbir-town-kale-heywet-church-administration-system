import React from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-extrabold border-b border-amber-600/40 print:hidden"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center">
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>
          {t(
            'ከኢንተርኔት ውጭ ነዎት — የተቀመጡ መረጃዎችን መመልከት ይችላሉ፤ ኢንተርኔት ሲመለስ ለውጦች በራሳቸው ይላካሉ።',
            'You are currently offline — saved data remains viewable and changes will sync once reconnected.'
          )}
        </span>
      </div>
    </div>
  );
};
