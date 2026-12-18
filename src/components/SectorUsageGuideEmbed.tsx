import React from 'react';
import { BookOpen, CheckCircle2, HelpCircle } from 'lucide-react';
import { PAGE_USER_GUIDES } from '../constants/webUserGuides';
import { useLanguage } from '../context/LanguageContext';
import { OrgUnitId } from '../types';

interface SectorUsageGuideEmbedProps {
  unitId: OrgUnitId;
  accent?: 'blue' | 'pink' | 'purple' | 'cyan' | 'amber';
}

const ACCENT_MAP: Record<
  NonNullable<SectorUsageGuideEmbedProps['accent']>,
  {
    wrapper: string;
    icon: string;
    title: string;
    stepBadge: string;
    keyCard: string;
  }
> = {
  blue: {
    wrapper: 'bg-indigo-50/50 border-indigo-200',
    icon: 'text-indigo-800',
    title: 'text-indigo-950',
    stepBadge: 'bg-indigo-900 text-white',
    keyCard: 'bg-white border-indigo-200/80'
  },
  pink: {
    wrapper: 'bg-pink-50/50 border-pink-200',
    icon: 'text-pink-700',
    title: 'text-pink-950',
    stepBadge: 'bg-pink-800 text-white',
    keyCard: 'bg-white border-pink-200/80'
  },
  purple: {
    wrapper: 'bg-purple-50/50 border-purple-200',
    icon: 'text-purple-700',
    title: 'text-purple-950',
    stepBadge: 'bg-purple-800 text-white',
    keyCard: 'bg-white border-purple-200/80'
  },
  cyan: {
    wrapper: 'bg-cyan-50/50 border-cyan-200',
    icon: 'text-cyan-700',
    title: 'text-cyan-950',
    stepBadge: 'bg-cyan-800 text-white',
    keyCard: 'bg-white border-cyan-200/80'
  },
  amber: {
    wrapper: 'bg-amber-50/60 border-amber-200',
    icon: 'text-amber-700',
    title: 'text-amber-950',
    stepBadge: 'bg-amber-800 text-white',
    keyCard: 'bg-white border-amber-200/80'
  }
};

export const SectorUsageGuideEmbed: React.FC<SectorUsageGuideEmbedProps> = ({
  unitId,
  accent = 'blue'
}) => {
  const { t } = useLanguage();
  const guide = PAGE_USER_GUIDES[unitId];
  if (!guide) return null;

  const theme = ACCENT_MAP[accent];

  return (
    <section className={`border rounded-2xl p-4 sm:p-6 space-y-4 ${theme.wrapper}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className={`text-sm font-extrabold flex items-center gap-2 ${theme.title}`}>
            <BookOpen className={`w-4 h-4 shrink-0 ${theme.icon}`} />
            <span>
              {t(
                `የዚህ ዘርፍ የገጽ አጠቃቀም መመሪያ — ${guide.titleAm}`,
                `Sector Workspace Usage Guide — ${guide.titleEn}`
              )}
            </span>
          </div>
          <p className="text-xs text-slate-700 mt-1 leading-relaxed">
            {t(guide.summaryAm, guide.summaryEn)}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 shrink-0">
          {t('ተጠቃሚ፦', 'Users:')} {t(guide.whoUsesAm, guide.whoUsesEn)}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-slate-900">
            {t('የአጠቃቀም ደረጃዎች (ቀላል መመሪያ)', 'Step-by-Step Instructions')}
          </div>
          <ol className="space-y-2">
            {guide.stepsAm.map((stepAm, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 bg-white border border-slate-200/90 rounded-xl p-3 text-xs text-slate-800 leading-relaxed"
              >
                <span
                  className={`w-5 h-5 rounded-md font-mono text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${theme.stepBadge}`}
                >
                  {idx + 1}
                </span>
                <span className="font-semibold">{t(stepAm, guide.stepsEn[idx] || stepAm)}</span>
              </li>
            ))}
          </ol>
        </div>

        {guide.keyButtons.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-900">
              {t('ዋና ዋና ቁልፎችና ተግባራቸው', 'Key Controls & Buttons')}
            </div>
            <div className="space-y-2">
              {guide.keyButtons.map((btn, idx) => (
                <div
                  key={idx}
                  className={`border rounded-xl p-3 text-xs space-y-0.5 ${theme.keyCard}`}
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${theme.icon}`} />
                    <span>{t(btn.labelAm, btn.labelEn)}</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed pl-5">
                    {t(btn.descAm, btn.descEn)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {(guide.tipAm || guide.tipEn) && (
        <div className="bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 flex items-start gap-2 leading-relaxed">
          <HelpCircle className={`w-4 h-4 shrink-0 mt-0.5 ${theme.icon}`} />
          <span>
            <strong className="text-slate-900">{t('ጠቃሚ ምክር፦', 'Tip:')} </strong>
            {t(guide.tipAm || '', guide.tipEn || guide.tipAm || '')}
          </span>
        </div>
      )}
    </section>
  );
};
