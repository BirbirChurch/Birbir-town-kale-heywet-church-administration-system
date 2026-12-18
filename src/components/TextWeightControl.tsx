import React from 'react';
import { Bold, Minus, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  TEXT_WEIGHT_META,
  useTextWeight
} from '../context/TextWeightContext';

interface TextWeightControlProps {
  variant?: 'header' | 'login' | 'compact';
}

export const TextWeightControl: React.FC<TextWeightControlProps> = ({ variant = 'header' }) => {
  const { lang, t } = useLanguage();
  const { textWeight, increaseWeight, decreaseWeight, canIncrease, canDecrease } = useTextWeight();

  const meta = TEXT_WEIGHT_META[textWeight];

  const containerClass =
    variant === 'login'
      ? 'flex items-center gap-1 bg-white/10 border border-white/25 rounded-xl p-0.5 text-white'
      : 'flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl p-0.5 text-slate-100';

  const fullLabel = lang === 'am' ? meta.am : meta.en;

  return (
    <div
      className={containerClass}
      title={t(
        `የጽሑፍ ውፍረት ማስተካከያ (${fullLabel}) — (-) ለመቀነስ / (+) እስከ 10 ለማወፈር`,
        `Text Thickness (${fullLabel}) — (-) Lighter / (+) Bolder up to 10`
      )}
      role="group"
      aria-label={t('የጽሑፍ ውፍረት መቆጣጠሪያ (ከ1 እስከ 10)', 'Text Boldness Control (1 to 10)')}
    >
      {variant !== 'compact' && (
        <span className="hidden sm:inline-flex items-center gap-1 pl-2 pr-1 text-[11px] font-bold text-amber-300 whitespace-nowrap">
          <Bold className="w-3.5 h-3.5 shrink-0" />
          <span>{t('ውፍረት፦', 'Weight:')}</span>
        </span>
      )}

      <button
        type="button"
        onClick={decreaseWeight}
        disabled={!canDecrease}
        title={t('ጽሑፍ ቀንስ (ከ10 ወደ 1)', 'Decrease text thickness (toward 1)')}
        aria-label={t('ጽሑፍ ቀንስ', 'Decrease text thickness')}
        className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-bold transition whitespace-nowrap ${
          canDecrease
            ? 'bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-white cursor-pointer'
            : 'opacity-40 cursor-not-allowed text-slate-400'
        }`}
      >
        <Minus className="w-3 h-3 shrink-0" />
        {variant !== 'compact' && <span>{t('ቀንስ', 'Thin')}</span>}
      </button>

      <span className="px-1.5 text-[11px] font-extrabold text-amber-200 whitespace-nowrap select-none tabular-nums">
        {textWeight}/10
      </span>

      <button
        type="button"
        onClick={increaseWeight}
        disabled={!canIncrease}
        title={t('ጽሑፍ አወፍር (እስከ 10)', 'Make text bolder (up to 10)')}
        aria-label={t('ጽሑፍ አወፍር', 'Make text bolder')}
        className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-bold transition whitespace-nowrap ${
          canIncrease
            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
            : 'opacity-40 cursor-not-allowed bg-white/10 text-slate-400'
        }`}
      >
        <Plus className="w-3 h-3 shrink-0" />
        {variant !== 'compact' && <span>{t('አወፍር', 'Bold')}</span>}
      </button>
    </div>
  );
};
