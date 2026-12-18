import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'login' | 'header';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'login' }) => {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, isIOSChrome, isAndroid, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [guidePlatform, setGuidePlatform] = useState<'android' | 'iphone'>(() =>
    isIOS ? 'iphone' : 'android'
  );

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') return;
    }
    setGuidePlatform(isIOS ? 'iphone' : 'android');
    setShowGuideModal(true);
  };

  const buttonClasses =
    variant === 'header'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 text-xs font-bold transition cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition shadow-xs cursor-pointer whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={buttonClasses}
        title={t(
          'ይህን ሲስተም በአንድሮይድ እና በአይፎን ስልክ ላይ ከChrome እንደ አፕ አውርደው ይጠቀሙ',
          'Install this app directly on Android or iPhone from Chrome'
        )}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>
          {variant === 'header'
            ? t('አፕ አውርድ', 'Install App')
            : t('አፕ አውርድ (Mobile)', 'Install App')}
        </span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="bg-white text-slate-900 rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 id="pwa-install-guide-title" className="text-sm font-extrabold leading-tight">
                    {t('በስልክ ላይ እንደ አፕ ማውረጃ', 'Install on Your Phone')}
                  </h3>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {t('Android እና iPhone (Chrome / Safari)', 'Android & iPhone (Chrome / Safari)')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label={t('ዝጋ', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Platform switcher */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setGuidePlatform('android')}
                  className={`py-2 px-3 rounded-lg font-extrabold transition cursor-pointer ${
                    guidePlatform === 'android'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white/60'
                  }`}
                >
                  {t('አንድሮይድ (Android Chrome)', 'Android Chrome')}
                </button>
                <button
                  type="button"
                  onClick={() => setGuidePlatform('iphone')}
                  className={`py-2 px-3 rounded-lg font-extrabold transition cursor-pointer ${
                    guidePlatform === 'iphone'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white/60'
                  }`}
                >
                  {t('አይፎን (iPhone Chrome / Safari)', 'iPhone Chrome / Safari')}
                </button>
              </div>

              {guidePlatform === 'android' ? (
                <div className="space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-emerald-950 font-semibold leading-relaxed">
                    {isAndroid
                      ? t(
                          'በAndroid Chrome ላይ ቀጥታ አፑን ለመጫን የሚከተሉትን ቀላል ደረጃዎች ይከተሉ፦',
                          'Follow these quick steps in Android Chrome to install the app:'
                        )
                      : t(
                          'ይህን ሊንክ በአንድሮይድ ስልክዎ በGoogle Chrome ይክፈቱና እነዚህን ደረጃዎች ይከተሉ፦',
                          'Open this address in Google Chrome on Android and follow these steps:'
                        )}
                  </div>

                  <ol className="space-y-2.5 text-slate-700">
                    <li className="flex items-start gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                      <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{t('የChrome ማውጫ (⋮) ይንኩ', 'Tap Chrome Menu (⋮)')}</span>
                          <MoreVertical className="w-3.5 h-3.5 text-slate-600 inline shrink-0" />
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {t(
                            'በማያ ገጹ ከላይ በስተቀኝ የሚገኘውን ባለ ሶስት ነጥብ ምልክት (⋮) ይጫኑ።',
                            'Tap the three vertical dots (⋮) at the top-right corner of Chrome.'
                          )}
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                      <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{t('«Add to Home screen» ወይም «Install app» ይምረጡ', 'Tap "Install app" or "Add to Home screen"')}</span>
                          <PlusSquare className="w-3.5 h-3.5 text-emerald-700 inline shrink-0" />
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {t(
                            'ከዚያ «Install» / «Add» የሚለውን ሲነኩ የቤተክርስቲያኑ አፕ ከስልክዎ አፖች ጋር ይቀመጣል።',
                            'Tap Install to add the church icon straight to your home screen and app drawer.'
                          )}
                        </p>
                      </div>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-blue-950 font-semibold leading-relaxed">
                    {isIOSChrome
                      ? t(
                          'በiPhone Chrome ላይ ነዎት — ከዚህ በታች ያሉትን 3 ቀላል ደረጃዎች በChrome ላይ ይተግብሩ፦',
                          'You are on iPhone Chrome — follow these 3 quick steps right inside Chrome:'
                        )
                      : t(
                          'በiPhone (Chrome ወይም Safari) ላይ እንደ አፕ ለማውረድ እነዚህን 3 ደረጃዎች ይከተሉ፦',
                          'To install as an app on iPhone (Chrome or Safari), follow these 3 steps:'
                        )}
                  </div>

                  <ol className="space-y-2.5 text-slate-700">
                    <li className="flex items-start gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                      <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                        1
                      </span>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{t('የShare (↑) ምልክቱን ይንኩ', 'Tap the Share (↑) button')}</span>
                          <Share className="w-3.5 h-3.5 text-blue-700 inline shrink-0" />
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {t(
                            'በChrome ላይ ከላይ በአድራሻ ሳጥኑ በስተቀኝ ያለውን (↑) ምልክት ይንኩ፤ በSafari ከሆነ ደግሞ ከታች መሃል ላይ ያለውን (↑) ይንኩ።',
                            'In iPhone Chrome, tap the Share icon (↑) at the top-right next to the address bar (or bottom center in Safari).'
                          )}
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                      <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                        2
                      </span>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{t('«Add to Home Screen» ይምረጡ', 'Select "Add to Home Screen"')}</span>
                          <PlusSquare className="w-3.5 h-3.5 text-emerald-700 inline shrink-0" />
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {t(
                            'ዝርዝሩን ወደ ታች ሸብልለው (Scroll) «Add to Home Screen» የሚለውን ይጫኑ።',
                            'Scroll down the share sheet and tap "Add to Home Screen".'
                          )}
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                      <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                        3
                      </span>
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{t('ከላይ በስተቀኝ «Add» ይንኩ', 'Tap "Add" at top right')}</span>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 inline shrink-0" />
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {t(
                            'የቃለ ሕይወት ቤተክርስቲያን አፕ በiPhone ስልክዎ መነሻ ገጽ ላይ ሙሉ ስክሪን ሆኖ ይቀመጣል።',
                            'The Kale Heywet Church icon will appear on your iPhone home screen and open full-screen.'
                          )}
                        </p>
                      </div>
                    </li>
                  </ol>
                </div>
              )}

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition cursor-pointer"
                >
                  {t('ተረድቻለሁ / ዝጋ', 'Got it')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
