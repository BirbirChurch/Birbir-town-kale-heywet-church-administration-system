import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { PAGE_USER_GUIDES } from '../constants/webUserGuides';
import { useLanguage } from '../context/LanguageContext';

interface PageUsageGuideBarProps {
  pageKey: string;
  contextualNoteAm?: string;
  contextualNoteEn?: string;
  defaultExpanded?: boolean;
  className?: string;
}

export const PageUsageGuideBar: React.FC<PageUsageGuideBarProps> = ({
  pageKey,
  contextualNoteAm,
  contextualNoteEn,
  defaultExpanded = false,
  className = ''
}) => {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(defaultExpanded);

  const guide = PAGE_USER_GUIDES[pageKey];
  if (!guide) return null;

  const steps = t(guide.stepsAm.join('\n'), guide.stepsEn.join('\n')).split('\n');
  const contextNote =
    contextualNoteAm || contextualNoteEn
      ? t(contextualNoteAm || contextualNoteEn || '', contextualNoteEn || contextualNoteAm || '')
      : '';

  return (
    <section
      aria-label={t('የዚህ ገጽ አጠቃቀም መመሪያ', 'Page Usage Guide')}
      className={`bg-gradient-to-r from-sky-50/90 via-indigo-50/70 to-amber-50/50 border border-indigo-200/80 rounded-2xl print:hidden shadow-xs ${className}`}
    >
      <div className="px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-900 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-extrabold text-indigo-950">
                {t('የዚህ ገጽ አጠቃቀም መመሪያ', 'How to Use This Page')}
              </span>
              <span className="text-indigo-300" aria-hidden="true">
                ·
              </span>
              <span className="font-bold text-blue-900 break-words">
                {t(guide.titleAm, guide.titleEn)}
              </span>
            </div>
            {!isOpen && (
              <p className="text-xs text-slate-700 leading-relaxed break-words">
                {t(guide.summaryAm, guide.summaryEn)}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-indigo-200 bg-white hover:bg-indigo-900 hover:text-white text-indigo-950 transition cursor-pointer shrink-0 self-start sm:self-center shadow-2xs"
        >
          <span>{isOpen ? t('መመሪያ ዝጋ', 'Hide Guide') : t('መመሪያ ክፈት', 'Read Guide')}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {isOpen && (
        <div className="bg-white/95 px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5 border-t border-indigo-200/70 rounded-b-2xl space-y-4 text-xs">
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-indigo-800">
              {t('ተጠቃሚዎች፦', 'Used by:')}{' '}
              <span className="text-slate-900">{t(guide.whoUsesAm, guide.whoUsesEn)}</span>
            </div>
            <p className="text-slate-800 leading-relaxed">{t(guide.summaryAm, guide.summaryEn)}</p>
          </div>

          {contextNote && (
            <div className="py-2.5 px-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 flex items-start gap-2">
              <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-semibold">{contextNote}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2.5 border-t border-slate-100">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-extrabold text-indigo-950">
                {t('ቀላል የአጠቃቀም ደረጃዎች', 'Simple Step-by-Step Instructions')}
              </div>
              <ol className="space-y-2.5">
                {steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-slate-800 leading-relaxed">
                    <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-900 font-mono text-[11px] font-extrabold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="break-words">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {guide.keyButtons.length > 0 && (
              <div className="lg:col-span-5 space-y-2.5 lg:border-l lg:border-indigo-100 lg:pl-5">
                <div className="text-xs font-extrabold text-teal-950">
                  {t('ዋና ትሮች እና ቁልፎች', 'Key Tabs & Buttons')}
                </div>
                <dl className="space-y-2">
                  {guide.keyButtons.map((btn, bIdx) => (
                    <div key={bIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <dt className="font-extrabold text-blue-950 break-words">{t(btn.labelAm, btn.labelEn)}</dt>
                      <dd className="text-[11px] text-slate-700 leading-relaxed mt-0.5 break-words">
                        {t(btn.descAm, btn.descEn)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {(guide.tipAm || guide.tipEn) && (
            <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                <strong className="text-amber-950">{t('ማስታወሻ፦ ', 'Tip: ')}</strong>
                {t(guide.tipAm || '', guide.tipEn || '')}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
