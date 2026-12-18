import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Info
} from 'lucide-react';
import {
  GUIDE_CATEGORY_LABELS,
  GuideCategory,
  GuideNavigationTarget,
  ORDERED_PAGE_GUIDE_IDS,
  PAGE_USER_GUIDES,
  SYSTEM_WORKFLOW_PILLARS
} from '../constants/webUserGuides';
import { useLanguage } from '../context/LanguageContext';

interface MasterWebUsageGuidePanelProps {
  onNavigate?: (target: GuideNavigationTarget) => void;
}

const PILLAR_COLORS = [
  'bg-gradient-to-br from-blue-50 to-white border-blue-200 text-blue-950',
  'bg-gradient-to-br from-emerald-50 to-white border-emerald-200 text-emerald-950',
  'bg-gradient-to-br from-indigo-50 to-white border-indigo-200 text-indigo-950',
  'bg-gradient-to-br from-amber-50 to-white border-amber-200 text-amber-950',
  'bg-gradient-to-br from-rose-50 to-white border-rose-200 text-rose-950'
];

const PILLAR_NUM_COLORS = [
  'bg-blue-900 text-white',
  'bg-emerald-700 text-white',
  'bg-indigo-800 text-white',
  'bg-amber-600 text-white',
  'bg-rose-700 text-white'
];

const CATEGORY_DOT_COLORS: Record<GuideCategory, string> = {
  overview: 'bg-blue-700',
  admin_tools: 'bg-indigo-700',
  governance_office: 'bg-amber-600',
  spiritual_ministries: 'bg-sky-600',
  schools_welfare: 'bg-emerald-600'
};

export const MasterWebUsageGuidePanel: React.FC<MasterWebUsageGuidePanelProps> = ({
  onNavigate
}) => {
  const { t } = useLanguage();
  const [isSectionExpanded, setIsSectionExpanded] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<GuideCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGuideId, setSelectedGuideId] = useState<string>('adminOverview');

  const allGuides = useMemo(
    () => ORDERED_PAGE_GUIDE_IDS.map((id) => PAGE_USER_GUIDES[id]).filter(Boolean),
    []
  );

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGuides.filter((g) => {
      if (selectedCategory !== 'all' && g.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        g.titleAm.toLowerCase().includes(q) ||
        g.titleEn.toLowerCase().includes(q) ||
        g.summaryAm.toLowerCase().includes(q) ||
        g.summaryEn.toLowerCase().includes(q) ||
        g.whoUsesAm.toLowerCase().includes(q) ||
        g.whoUsesEn.toLowerCase().includes(q)
      );
    });
  }, [allGuides, selectedCategory, searchQuery]);

  const activeGuide = useMemo(() => {
    const foundInFilter = filteredGuides.find((g) => g.id === selectedGuideId);
    if (foundInFilter) return foundInFilter;
    if (filteredGuides.length > 0) return filteredGuides[0];
    return PAGE_USER_GUIDES.adminOverview;
  }, [filteredGuides, selectedGuideId]);

  const activeSteps = useMemo(
    () => t(activeGuide.stepsAm.join('\n'), activeGuide.stepsEn.join('\n')).split('\n'),
    [activeGuide, t]
  );

  const categories: (GuideCategory | 'all')[] = [
    'all',
    'admin_tools',
    'governance_office',
    'spiritual_ministries',
    'schools_welfare'
  ];

  return (
    <section
      aria-label={t('ሙሉ የዌብ አጠቃቀም መመሪያ', 'Complete Web System User Guide')}
      className="bg-white border border-indigo-200/80 rounded-2xl overflow-hidden print:hidden shadow-xs"
    >
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-blue-950 via-indigo-900 to-slate-900 text-white px-5 py-4 border-b border-indigo-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-amber-300">
              {t('ሙሉ የዌብ አጠቃቀም መመሪያ (ቀላል እና ግልጽ)', 'Complete Web Usage Guide (Simple & Clear)')}
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              {t(
                'የሲስተሙ ጠቅላላ አሠራር እና የሁሉም ገጾች ዝርዝር መመሪያ',
                'How the System Works & Per-Page Instructions'
              )}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsSectionExpanded((v) => !v)}
          aria-expanded={isSectionExpanded}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition cursor-pointer shrink-0 self-start sm:self-center shadow-2xs"
        >
          <span>{isSectionExpanded ? t('መመሪያውን ዝጋ', 'Collapse Guide') : t('ሙሉ መመሪያውን ክፈት', 'Expand Full Guide')}</span>
          {isSectionExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isSectionExpanded && (
        <div className="divide-y divide-indigo-100">
          {/* Part 1: 5 Simple Pillars of How the Entire Web App Works */}
          <div className="p-5 space-y-3 bg-gradient-to-b from-sky-50/60 via-white to-white">
            <div className="text-xs font-extrabold text-indigo-950">
              {t('1. ዌቡ እንዴት ይሠራል? — በ5 ቀላል ደረጃዎች', '1. How This Web App Works — 5 Simple Steps')}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
              {SYSTEM_WORKFLOW_PILLARS.map((pillar, idx) => (
                <div
                  key={pillar.stepNumber}
                  className={`border rounded-xl p-3.5 space-y-2 ${PILLAR_COLORS[idx % PILLAR_COLORS.length]}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-lg font-mono text-[11px] font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                        PILLAR_NUM_COLORS[idx % PILLAR_NUM_COLORS.length]
                      }`}
                    >
                      {pillar.stepNumber}
                    </span>
                    <div className="text-xs font-extrabold leading-snug break-words">
                      {t(pillar.titleAm, pillar.titleEn)}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed break-words">
                    {t(pillar.descAm, pillar.descEn)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Part 2: Filterable Directory & Reader for Every Page in the App */}
          <div className="p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-indigo-950">
                  {t(
                    '2. የእያንዳንዱ ገጽ የአጠቃቀም መመሪያ — የሚፈልጉትን ገጽ ይምረጡ',
                    '2. Every Page Usage Guide — Select Any Page to Read'
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {t(
                    'በግራ በኩል ያለውን ገጽ ሲጫኑ ሙሉ መመሪያው በቀኝ በኩል ይታያል፤ በቀጥታ ገጹን መክፈትም ይችላሉ።',
                    'Click any page from the list to view its plain-language instructions and jump directly into it.'
                  )}
                </p>
              </div>

              <div className="relative w-full lg:w-72 shrink-0">
                <Search className="w-3.5 h-3.5 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('ገጽ ወይም ተግባር ፈልግ...', 'Search any page or feature...')}
                  className="w-full pl-8 pr-3 py-2 text-base sm:text-xs border border-indigo-200 rounded-xl bg-sky-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-indigo-50/80 border border-indigo-100 rounded-xl">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                const label =
                  cat === 'all'
                    ? t(`ሁሉም ገጾች (${allGuides.length})`, `All Pages (${allGuides.length})`)
                    : t(GUIDE_CATEGORY_LABELS[cat].am, GUIDE_CATEGORY_LABELS[cat].en);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-indigo-900 text-white shadow-xs'
                        : 'text-indigo-950/80 hover:bg-white hover:text-indigo-950'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Master-Detail Reader */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left List of All Pages */}
              <div className="lg:col-span-5 border border-indigo-200/80 rounded-xl divide-y divide-slate-100 max-h-[460px] overflow-y-auto bg-white">
                {filteredGuides.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-600 space-y-2">
                    <p>{t('በዚህ ፍለጋ የተገኘ ገጽ የለም።', 'No pages matched your search.')}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-950 font-bold cursor-pointer"
                    >
                      {t('ሁሉንም አሳይ', 'Reset Filters')}
                    </button>
                  </div>
                ) : (
                  filteredGuides.map((g, idx) => {
                    const isSelected = activeGuide.id === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setSelectedGuideId(g.id)}
                        className={`w-full text-left px-3.5 py-3 transition cursor-pointer flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-gradient-to-r from-indigo-900 to-blue-900 text-white'
                            : 'hover:bg-sky-50/70 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-start gap-2">
                            <span
                              className={`font-mono text-[11px] font-bold tabular-nums shrink-0 mt-0.5 ${
                                isSelected ? 'text-amber-300' : 'text-indigo-600'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span
                              className={`text-xs leading-snug break-words ${
                                isSelected ? 'font-extrabold text-white' : 'font-bold text-slate-900'
                              }`}
                            >
                              {t(g.titleAm, g.titleEn)}
                            </span>
                          </div>
                          <div
                            className={`text-[11px] pl-6 leading-snug break-words ${
                              isSelected ? 'text-indigo-100' : 'text-slate-600'
                            }`}
                          >
                            {t(g.whoUsesAm, g.whoUsesEn)}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Detail Guide Reader */}
              <div className="lg:col-span-7 border border-indigo-200/80 rounded-xl overflow-hidden bg-white">
                <div className="bg-gradient-to-r from-sky-50 via-indigo-50/70 to-amber-50/50 p-4 sm:p-5 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-[11px] font-bold text-indigo-800 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          CATEGORY_DOT_COLORS[activeGuide.category] || 'bg-blue-700'
                        }`}
                      />
                      <span>{t(GUIDE_CATEGORY_LABELS[activeGuide.category].am, GUIDE_CATEGORY_LABELS[activeGuide.category].en)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700 break-words">{t(activeGuide.whoUsesAm, activeGuide.whoUsesEn)}</span>
                    </div>
                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug break-words">
                      {t(activeGuide.titleAm, activeGuide.titleEn)}
                    </h4>
                  </div>

                  {onNavigate && activeGuide.navTarget && (
                    <button
                      type="button"
                      onClick={() => onNavigate(activeGuide.navTarget!)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-900 hover:bg-indigo-800 text-white transition cursor-pointer shrink-0 self-start shadow-2xs"
                    >
                      <span>{t('ይህንን ገጽ ክፈት', 'Open This Page')}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-amber-300" />
                    </button>
                  )}
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <p className="text-xs text-slate-800 leading-relaxed">
                    {t(activeGuide.summaryAm, activeGuide.summaryEn)}
                  </p>

                  <div className="space-y-2.5 pt-2.5 border-t border-slate-100">
                    <div className="text-xs font-extrabold text-indigo-950">
                      {t('በዚህ ገጽ ላይ የሚሠሩ ተግባራት (ደረጃ በደረጃ)', 'Step-by-Step Guide on This Page')}
                    </div>
                    <ol className="space-y-2.5 text-xs">
                      {activeSteps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-slate-800 leading-relaxed">
                          <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-900 font-mono text-[11px] font-extrabold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <span className="break-words">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {activeGuide.keyButtons.length > 0 && (
                    <div className="space-y-2.5 pt-3 border-t border-slate-100">
                      <div className="text-xs font-extrabold text-teal-950">
                        {t('ዋና ቁልፎችና ክፍሎች', 'Main Tabs & Actions')}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {activeGuide.keyButtons.map((btn, idx) => (
                          <div key={idx} className="bg-sky-50/70 border border-sky-200/70 rounded-xl p-3">
                            <div className="font-extrabold text-blue-950 break-words">
                              {t(btn.labelAm, btn.labelEn)}
                            </div>
                            <div className="text-[11px] text-slate-700 mt-1 leading-relaxed break-words">
                              {t(btn.descAm, btn.descEn)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(activeGuide.tipAm || activeGuide.tipEn) && (
                    <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                      <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">
                        <strong className="text-amber-950">{t('ጠቃሚ ማስታወሻ፦ ', 'Note: ')}</strong>
                        {t(activeGuide.tipAm || '', activeGuide.tipEn || '')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
