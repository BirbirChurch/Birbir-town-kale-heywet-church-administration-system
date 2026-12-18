import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExportPhotoButton } from './ExportPhotoButton';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit2,
  FileSpreadsheet,
  GitBranch,
  Landmark,
  Printer,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import {
  DEFAULT_ELDERS_COUNCIL_PLANS,
  DEFAULT_ELDERS_INTERNAL_NOTES_TEXT,
  ELDERS_COUNCIL_CHARTER,
  ELDERS_GOVERNANCE_ARTICLES,
  EldersCouncilMandateItem,
  GovernanceArticleSection,
  PAGE_27_CHURCH_STRUCTURE_TREE,
  Page27StructureBranch
} from '../constants/churchStructure';
import { useLanguage } from '../context/LanguageContext';
import { OrgUnitId } from '../types';
import { ActionMenuBar, CompactMenuTabBar } from './CompactMenuTabBar';

interface EldersCharterPanelProps {
  currentYear: string;
  charterNotes: string;
  customMandates?: { [code: string]: string };
  membersCount: number;
  leadersCount: number;
  activitiesCount: number;
  plansCount: number;
  missingDefaultPlansCount: number;
  onSaveCharterNotes: (text: string) => void;
  onSaveCustomMandates: (nextMap: { [code: string]: string }) => void;
  onSyncDefaultPlans: () => void;
  onNavigateTab: (
    tab: 'overview' | 'members' | 'leaders' | 'activities' | 'plans' | 'executive_reports'
  ) => void;
  onOpenGovernanceConsole?: (
    section?: 'assembly_council' | 'expense_auth' | 'pastoral_ordinances' | 'secretary_desk' | 'auditor_fiscal'
  ) => void;
  onSelectUnit?: (unitId: OrgUnitId) => void;
  canNavigateToUnit?: (unitId: OrgUnitId) => boolean;
}

type CategoryFilter = 'all' | EldersCouncilMandateItem['category'];
type EldersCharterSectionView =
  | 'article23'
  | 'structure27'
  | 'assembly20_21'
  | 'elders22_24_25'
  | 'auditor37';

const CATEGORY_LABELS: Record<CategoryFilter, { am: string; en: string; badgeClass: string }> = {
  all: {
    am: 'ሁሉም (24)',
    en: 'All (24)',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-200'
  },
  spiritual_governance: {
    am: 'መንፈሳዊ አመራርና ሥርዓት',
    en: 'Spiritual Leadership & Order',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200'
  },
  planning_finance: {
    am: 'ዕቅድ፣ በጀት፣ ንብረትና ሪፖርት',
    en: 'Plan, Budget, Assets & Reports',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200'
  },
  evangelism_education_hr: {
    am: 'ወንጌል፣ ት/ቤቶች፣ ሥልጠናና ሰው ኃብት',
    en: 'Evangelism, Schools, Training & HR',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200'
  },
  ordinances_pastoral_external: {
    am: 'የጌታ እራት፣ ጥምቀት፣ ምክርና ውጫዊ ግንኙነት',
    en: 'Ordinances, Pastoral Care & External',
    badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-200'
  }
};

export const EldersCharterPanel: React.FC<EldersCharterPanelProps> = ({
  currentYear,
  charterNotes,
  customMandates = {},
  membersCount,
  leadersCount,
  activitiesCount,
  plansCount,
  missingDefaultPlansCount,
  onSaveCharterNotes,
  onSaveCustomMandates,
  onSyncDefaultPlans,
  onNavigateTab,
  onOpenGovernanceConsole,
  onSelectUnit,
  canNavigateToUnit
}) => {
  const { t } = useLanguage();
  const [sectionView, setSectionView] = useState<EldersCharterSectionView>('article23');
  const [notesDraft, setNotesDraft] = useState(
    charterNotes || DEFAULT_ELDERS_INTERNAL_NOTES_TEXT
  );
  const [savedBanner, setSavedBanner] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNotesDraft(charterNotes || DEFAULT_ELDERS_INTERNAL_NOTES_TEXT);
  }, [charterNotes]);

  const showNotice = (msg: string) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(''), 3500);
  };

  const handleSaveNotes = () => {
    const clean = notesDraft.trim() || DEFAULT_ELDERS_INTERNAL_NOTES_TEXT;
    onSaveCharterNotes(clean);
    setNotesDraft(clean);
    showNotice(t('የሽማግሌዎች ጉባኤ የአሠራር ማስታወሻ ተቀምጧል።', 'Council directive note saved.'));
  };

  const handleResetNotes = () => {
    setNotesDraft(DEFAULT_ELDERS_INTERNAL_NOTES_TEXT);
    onSaveCharterNotes(DEFAULT_ELDERS_INTERNAL_NOTES_TEXT);
    showNotice(t('ማስታወሻው ወደ ነባሪ ተመልሷል።', 'Note reset to default.'));
  };

  const handleStartEditMandate = (code: string, currentText: string) => {
    setEditingCode(code);
    setEditingText(currentText);
  };

  const handleSaveMandateEdit = (code: string) => {
    const clean = editingText.trim();
    if (!clean) return;
    const defaultItem = ELDERS_COUNCIL_CHARTER.mandates.find((m) => m.code === code);
    const next = { ...customMandates };
    if (defaultItem && clean === defaultItem.text) {
      delete next[code];
    } else {
      next[code] = clean;
    }
    onSaveCustomMandates(next);
    setEditingCode(null);
    setEditingText('');
    showNotice(t(`አንቀጽ ${code} ተስተካክሎ ተቀምጧል።`, `Article ${code} updated.`));
  };

  const handleResetMandate = (code: string) => {
    if (!customMandates[code]) return;
    const next = { ...customMandates };
    delete next[code];
    onSaveCustomMandates(next);
    if (editingCode === code) {
      setEditingCode(null);
      setEditingText('');
    }
    showNotice(t(`አንቀጽ ${code} ወደ ነባሪ ተመልሷል።`, `Article ${code} reset to default.`));
  };

  const resolvedMandates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ELDERS_COUNCIL_CHARTER.mandates
      .map((item) => ({
        ...item,
        resolvedText: customMandates[item.code] || item.text,
        isEdited: Boolean(customMandates[item.code])
      }))
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          item.code.toLowerCase().includes(q) ||
          item.resolvedText.toLowerCase().includes(q) ||
          CATEGORY_LABELS[item.category].am.toLowerCase().includes(q)
        );
      });
  }, [customMandates, searchQuery, categoryFilter]);

  const tryNavigateUnit = (unitId?: OrgUnitId) => {
    if (!unitId || !onSelectUnit) return;
    if (canNavigateToUnit && !canNavigateToUnit(unitId)) return;
    onSelectUnit(unitId);
  };

  const renderArticleSection = (sec: GovernanceArticleSection, accent: 'amber' | 'blue' | 'emerald' = 'amber') => {
    const badgeCls =
      accent === 'emerald'
        ? 'bg-emerald-100 text-emerald-900'
        : accent === 'blue'
        ? 'bg-blue-100 text-blue-900'
        : 'bg-amber-100 text-amber-900';
    const codeCls =
      accent === 'emerald'
        ? 'bg-emerald-800 text-white'
        : accent === 'blue'
        ? 'bg-blue-900 text-white'
        : 'bg-amber-900 text-amber-100';

    return (
      <section key={sec.id} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
              {sec.title}
            </h4>
            <div className="flex items-center gap-2 text-xs font-extrabold whitespace-nowrap shrink-0">
              <span className={accent === 'emerald' ? 'text-emerald-800' : accent === 'blue' ? 'text-blue-900' : 'text-amber-800'}>
                {sec.articleNumber}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600 font-bold">{sec.pages}</span>
            </div>
          </div>
          {sec.intro && (
            <p className="text-xs text-slate-600 font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 leading-relaxed">
              {sec.intro}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sec.clauses.map((cl) => (
            <div
              key={cl.code}
              className="bg-slate-50/80 border border-slate-200 rounded-xl p-3.5 flex items-start gap-2.5"
            >
              <span className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold tabular-nums shrink-0 ${codeCls}`}>
                {cl.code}
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-slate-800 leading-relaxed">{cl.text}</p>
                {cl.note && (
                  <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold">
                    {cl.note}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {sec.footerNote && (
          <p className="text-xs text-slate-600 font-semibold border-t border-slate-200 pt-3">
            {sec.footerNote}
          </p>
        )}
      </section>
    );
  };

  const renderStructureNode = (node: Page27StructureBranch, depth = 0) => {
    const allowed = Boolean(node.unitId && onSelectUnit && (!canNavigateToUnit || canNavigateToUnit(node.unitId)));
    const isRoot = depth === 0;
    const isLevel1 = depth === 1;

    return (
      <div
        key={node.id}
        className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${
          isRoot
            ? 'bg-amber-50/60 border-amber-300'
            : isLevel1
            ? 'bg-white border-slate-300 shadow-xs'
            : depth === 2
            ? 'bg-slate-50/90 border-slate-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900">{node.title}</span>
              {node.articleBadge && (
                <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 text-[10px] font-extrabold">
                  {node.articleBadge}
                </span>
              )}
            </div>
            {node.subtitle && (
              <p className="text-[11px] text-slate-600 font-medium mt-0.5 leading-relaxed">
                {node.subtitle}
              </p>
            )}
          </div>

          {node.unitId && onSelectUnit && (
            <button
              type="button"
              disabled={!allowed}
              onClick={() => tryNavigateUnit(node.unitId)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 print:hidden ${
                allowed
                  ? 'bg-slate-900 hover:bg-slate-800 text-amber-300 cursor-pointer'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>{t('ክፈት', 'Open')}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>

        {node.children && node.children.length > 0 && (
          <div
            className={`grid gap-3 pt-1 ${
              depth === 0
                ? 'grid-cols-1 lg:grid-cols-2'
                : depth === 1
                ? 'grid-cols-1 md:grid-cols-2'
                : depth === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1'
            }`}
          >
            {node.children.map((child) => renderStructureNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={exportRef} className="space-y-5 min-w-0 max-w-full">
      {/* Header & Quick Links */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6">
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2 min-w-0 leading-snug">
              <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0" />
              <span>{ELDERS_COUNCIL_CHARTER.title}</span>
            </h3>
            <div className="flex items-center gap-2 text-xs font-extrabold whitespace-nowrap shrink-0">
              <span className="text-amber-800">{t('ገጽ 27 መዋቅር እና አንቀጽ 20–37', 'Page 27 & Articles 20–37')}</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600 font-bold">
                {t(`አንቀጽ ${ELDERS_COUNCIL_CHARTER.articleNumber}`, `Article ${ELDERS_COUNCIL_CHARTER.articleNumber}`)}
              </span>
            </div>
          </div>

          <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-extrabold text-amber-950 shrink-0">
              {t('ተጠሪነት፦', 'Accountability:')}
            </span>
            <span>{ELDERS_COUNCIL_CHARTER.accountability}</span>
          </div>

          <div className="print:hidden">
            <ActionMenuBar
              primaryItems={[
                {
                  id: 'print',
                  label: t('አትም', 'Print'),
                  icon: Printer,
                  onClick: () => window.print(),
                  buttonClass: 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                },
                {
                  id: 'members',
                  label: t(`አባላት (${membersCount})`, `Members (${membersCount})`),
                  icon: Users,
                  onClick: () => onNavigateTab('members'),
                  buttonClass: 'bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200'
                },
                {
                  id: 'executive_reports',
                  label: t('የሁሉም ገጽ ሪፖርት', 'Executive Report'),
                  icon: FileSpreadsheet,
                  onClick: () => onNavigateTab('executive_reports'),
                  buttonClass: 'bg-slate-900 hover:bg-slate-800 text-amber-300'
                },
                ...(onOpenGovernanceConsole
                  ? [
                      {
                        id: 'execute_governance',
                        label: t('መዋቅራዊ ስልጣኖችን አስፈጽም →', 'Execute Governance →'),
                        icon: ShieldCheck,
                        onClick: () => onOpenGovernanceConsole('assembly_council'),
                        buttonClass: 'bg-amber-700 hover:bg-amber-600 text-white'
                      }
                    ]
                  : [])
              ]}
              menuItems={[
                {
                  id: 'leaders',
                  label: t(`መሪዎች (${leadersCount})`, `Leaders (${leadersCount})`),
                  icon: UserCheck,
                  onClick: () => onNavigateTab('leaders')
                },
                {
                  id: 'activities',
                  label: t(`ተግባራት (${activitiesCount})`, `Activities (${activitiesCount})`),
                  icon: ClipboardList,
                  onClick: () => onNavigateTab('activities')
                },
                {
                  id: 'plans',
                  label: t(`ዕቅድና ክንውን (${plansCount})`, `Plans (${plansCount})`),
                  icon: Target,
                  onClick: () => onNavigateTab('plans')
                }
              ]}
              menuLabelAm="ተጨማሪ ክፍሎች"
              menuLabelEn="More Sections"
              trailingNode={
                <ExportPhotoButton
                  targetRef={exportRef}
                  fileName={`የሽማግሌዎች_ጉባኤ_ተጠሪነትና_ተግባር_${currentYear}`}
                  variant="secondary"
                  compact
                />
              }
            />
          </div>
        </div>

        {/* Benchmarks */}
        <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-amber-800">
              {t('ተጠሪነት (23.1)', 'Accountability (23.1)')}
            </div>
            <div className="text-sm font-extrabold text-slate-900 mt-1">
              {t('ለጠቅላላ ጉባኤ እና ለበላይ ሥራ አስፈጻሚ', 'General Assembly & Higher Executive')}
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
              {t(
                'በየስድስት ወሩ የዕቅድ አፈጻጸምና የሂሣብ ሪፖርት ለጠቅላላ ጉባኤና ለኅብረቱ ጽ/ቤት ያቀርባል (23.1.3)',
                'Half-yearly execution & financial reports to General Assembly & Union Office (23.1.3)'
              )}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-bold text-slate-600">
              {t('የጉባኤ ስብጥር (አንቀጽ 22)', 'Council Composition (Art. 22)')}
            </div>
            <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
              {t('3–9 ሽማግሌዎች + 4 ዘርፎች (12 አባላት)', '3–9 Elders + 4 Sectors (12 Members)')}
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {t(`በመዝገብ ላይ ያሉ አባላት፦ ${membersCount}`, `Registered members: ${membersCount}`)}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-bold text-slate-600">
                {t('ስብሰባ እና የምርጫ ዘመን (24.1)', 'Meetings & Term (24.1)')}
              </div>
              <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                {t('ሳምንታዊ (ሐሙስ ምሽት) · 3 ዓመት', 'Weekly (Thursday) · 3 Years')}
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {t('2 ዙር + 1 ዙር እረፍት · በስምምነት ውሳኔ', '2 terms + 1 rest · Consensus decision')}
              </p>
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-emerald-800">
                {t('የ23.1 የስራ ተግባራት ዕቅድ', 'Article 23.1 Operational Plans')}
              </div>
              <div className="text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {t(
                  `${plansCount} ተግባራት በዕቅድ ውስጥ`,
                  `${plansCount} Active Council Tasks`
                )}
              </div>
            </div>
            {missingDefaultPlansCount > 0 ? (
              <button
                type="button"
                onClick={onSyncDefaultPlans}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer print:hidden"
              >
                <Target className="w-3.5 h-3.5" />
                <span>
                  {t(
                    `+${missingDefaultPlansCount} የ23.1 ዕቅድ ጨምር`,
                    `+Add ${missingDefaultPlansCount} 23.1 Tasks`
                  )}
                </span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t(
                    `ሁሉም ${DEFAULT_ELDERS_COUNCIL_PLANS.length}ቱ መነሻ ተግባራት ተካተዋል`,
                    `All ${DEFAULT_ELDERS_COUNCIL_PLANS.length} baseline tasks linked`
                  )}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Constitutional Section Tabs */}
        <div className="mt-5 pt-3.5 border-t border-slate-100">
          <CompactMenuTabBar
            items={[
              {
                id: 'article23',
                label: t('አንቀጽ 23 (24ቱ ተግባራት)', 'Article 23 (24 Mandates)'),
                icon: ClipboardList
              },
              {
                id: 'structure27',
                label: t('የአጥቢያ መዋቅር (ገጽ 27)', 'Church Structure (Page 27)'),
                icon: GitBranch
              },
              {
                id: 'assembly20_21',
                label: t('አንቀጽ 20–21 (ጠቅላላ ጉባኤ)', 'Articles 20–21 (Assembly)'),
                icon: Landmark
              },
              {
                id: 'elders22_24_25',
                label: t('አንቀጽ 22, 24 እና 25 (ስብጥር፣ ስብሰባ፣ ሰብሳቢ)', 'Articles 22, 24 & 25'),
                icon: Building2
              },
              {
                id: 'auditor37',
                label: t('አንቀጽ 37 (ገለልተኛ ኦዲተር)', 'Article 37 (Auditor)'),
                icon: ShieldCheck
              }
            ]}
            activeId={sectionView}
            onSelect={(id) => setSectionView(id as EldersCharterSectionView)}
            maxInline={5}
            activeButtonClass="bg-slate-900 text-amber-300 shadow-xs"
            inactiveButtonClass="bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100"
          />
        </div>
      </section>

      {savedBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* VIEW 1: Article 23 (23.1.1 - 23.1.24) */}
      {sectionView === 'article23' && (
        <>
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {t(
                      'የሽማግሌዎች ጉባኤ ኃላፊነቶችና ተግባራት (ከ 23.1.1 እስከ 23.1.24)',
                      'Elders Council Mandates & Functions (23.1.1 – 23.1.24)'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t(
                    'ከ23.1.1 እስከ 23.1.24 ያሉትን የስራ ድርሻዎች መፈለግ፣ በዘርፍ መለየት እና አስፈላጊ ሲሆን ቃላቱን ማስተካከል ይቻላል።',
                    'Search, filter by domain, or refine the wording of any Article 23.1 mandate.'
                  )}
                </p>
              </div>

              <div className="relative w-full md:w-72 print:hidden">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('በቁጥር (23.1.3) ወይም በቃል ፈልግ...', 'Search (23.1.3 or keyword)...')}
                  className="w-full pl-9 pr-8 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 print:hidden">
              {(Object.keys(CATEGORY_LABELS) as CategoryFilter[]).map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-amber-300 border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {t(CATEGORY_LABELS[cat].am, CATEGORY_LABELS[cat].en)}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {resolvedMandates.map((item) => {
                const catMeta = CATEGORY_LABELS[item.category];
                const isEditing = editingCode === item.code;
                return (
                  <div
                    key={item.code}
                    className="bg-slate-50/80 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-lg bg-amber-900 text-amber-100 text-[11px] font-extrabold tabular-nums">
                            {item.code}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${catMeta.badgeClass}`}
                          >
                            {t(catMeta.am, catMeta.en)}
                          </span>
                          {item.isEdited && (
                            <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold">
                              {t('የተስተካከለ', 'Customized')}
                            </span>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="flex items-center gap-1 print:hidden">
                            {item.isEdited && (
                              <button
                                type="button"
                                onClick={() => handleResetMandate(item.code)}
                                title={t('ወደ ነባሪ መልስ', 'Reset to default')}
                                className="p-1 rounded-lg text-slate-500 hover:text-amber-800 hover:bg-amber-50 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleStartEditMandate(item.code, item.resolvedText)}
                              title={t('ቃላቱን አስተካክል', 'Edit text')}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>{t('አስተካክል', 'Edit')}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="space-y-2 print:hidden">
                          <textarea
                            rows={3}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full px-3 py-2 text-base sm:text-xs border border-amber-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-600 leading-relaxed"
                          />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCode(null);
                                setEditingText('');
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              {t('ተው', 'Cancel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveMandateEdit(item.code)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-700 hover:bg-amber-600 text-white cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{t('አስቀምጥ', 'Save')}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                          {item.resolvedText}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {resolvedMandates.length === 0 && (
              <div className="text-center py-8 text-xs font-bold text-slate-500">
                {t('ከፍለጋው ጋር የሚዛመድ አንቀጽ አልተገኘም።', 'No matching articles found.')}
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {t(
                      'የሽማግሌዎች ጉባኤ የአሠራርና የውሳኔ አፈጻጸም ማስታወሻ',
                      'Elders Council Governance & Execution Directives'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t(
                    'የጉባኤውን ቋሚ የሐሙስ ምሽት ውሳኔ አሰጣጥ፣ የመንፈሳዊና የአስተዳደር ክትትል አሠራር እዚህ ማስተካከልና ማስቀመጥ ይቻላል።',
                    'Standing Thursday session procedures and oversight notes can be maintained and saved here.'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={handleResetNotes}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('ወደ ነባሪ መልስ', 'Reset Default')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-600 text-white cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{t('ማስታወሻ አስቀምጥ', 'Save Directive')}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              className="w-full px-3.5 py-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-600 leading-relaxed"
            />
          </section>
        </>
      )}

      {/* VIEW 2: Page 27 Official Church Structure Organogram */}
      {sectionView === 'structure27' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
              {t(
                'የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን የአጥቢያ ቤተ ክርስቲያን መዋቅር',
                'EKHC Local Church Organizational Structure'
              )}
            </h4>
            <span className="text-xs font-extrabold text-amber-800 whitespace-nowrap shrink-0">
              {t('ገጽ 27 · ኦፊሴላዊ መዋቅር', 'Page 27 · Official Structure')}
            </span>
          </div>

          {renderStructureNode(PAGE_27_CHURCH_STRUCTURE_TREE, 0)}
        </section>
      )}

      {/* VIEW 3: Articles 20 & 21 (General Assembly) */}
      {sectionView === 'assembly20_21' && (
        <div className="space-y-5">
          {onOpenGovernanceConsole && (
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <span className="text-xs font-bold text-blue-950">
                {t(
                  'አንቀጽ 20–21 ተግባራዊ አፈጻጸም፦ የ15 ቀን ጥሪ፣ >50% ምልዓተ ጉባኤ፣ ውሳኔዎች እና ለኅብረቱ ሪፖርት መላክ',
                  'Execute Art. 20–21: 15-day notice, >50% quorum, assembly resolutions & union reporting'
                )}
              </span>
              <button
                type="button"
                onClick={() => onOpenGovernanceConsole('assembly_council')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
              >
                <span>{t('የጠቅላላ ጉባኤ ማስፈጸሚያ ክፈት', 'Open Assembly Runner')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {renderArticleSection(ELDERS_GOVERNANCE_ARTICLES.article20, 'amber')}
          {renderArticleSection(ELDERS_GOVERNANCE_ARTICLES.article21, 'blue')}
        </div>
      )}

      {/* VIEW 4: Articles 22, 24 & 25 (Composition, Meetings/Terms, Chair & Vice Chair) */}
      {sectionView === 'elders22_24_25' && (
        <div className="space-y-5">
          {onOpenGovernanceConsole && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <span className="text-xs font-bold text-amber-950">
                {t(
                  'የሐሙስ ምሽት ጉባኤ (24)፣ የሰብሳቢ የጋራ ፊርማ ወጪ (25.1.4) እና የዲሲፕሊን/ምክር ውሳኔዎችን በቀጥታ ያስፈጽሙ',
                  'Execute Thursday Council (24), Chair Expense Sign-off (25.1.4) & Higher-Union Directives'
                )}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenGovernanceConsole('assembly_council')}
                  className="px-3 py-1.5 rounded-xl bg-amber-800 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  {t('ሐሙስ ስብሰባ (24)', 'Thursday Meeting')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenGovernanceConsole('expense_auth')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  {t('የሰብሳቢ ወጪ ፍቀድ (25.1.4)', 'Chair Expense Sign-Off')}
                </button>
              </div>
            </div>
          )}
          {renderArticleSection(ELDERS_GOVERNANCE_ARTICLES.article22, 'amber')}
          {renderArticleSection(ELDERS_GOVERNANCE_ARTICLES.article24, 'blue')}
          {renderArticleSection(ELDERS_GOVERNANCE_ARTICLES.article25, 'amber')}
        </div>
      )}

      {/* VIEW 5: Article 37 (Independent Auditor) */}
      {sectionView === 'auditor37' && (
        <div className="space-y-4">
          {renderArticleSection(ELDERS_GOVERNANCE_ARTICLES.article37, 'emerald')}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="text-xs font-bold text-emerald-950">
              {t(
                'የሂሣብ መዝገብ፣ የንብረት ቆጠራ እና ሰኔ 30 መዝጊያ ከአስተዳደርና ፋይናንስ ክፍል (አንቀጽ 36–37) ጋር ተገናኝተዋል።',
                'Ledger accounts, asset inventory, and June 30 closing link directly with Admin & Finance (Art. 36–37).'
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {onOpenGovernanceConsole && (
                <button
                  type="button"
                  onClick={() => onOpenGovernanceConsole('auditor_fiscal')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-bold cursor-pointer"
                >
                  <span>{t('የኦዲተር እና ሰኔ 30 ማስፈጸሚያ', 'Open Auditor Control')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {onSelectUnit && (!canNavigateToUnit || canNavigateToUnit('admin_finance')) && (
                <button
                  type="button"
                  onClick={() => tryNavigateUnit('admin_finance')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <span>{t('አስተዳደርና ፋይናንስን ክፈት', 'Open Admin & Finance')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
