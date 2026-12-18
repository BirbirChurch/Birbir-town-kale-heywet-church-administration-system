import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit2,
  Printer,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  Wallet,
  X
} from 'lucide-react';
import {
  ELDERS_GOVERNANCE_ARTICLES,
  PAGE_27_CHURCH_STRUCTURE_TREE,
  UNIT_BYLAWS_CHARTERS
} from '../constants/churchStructure';
import { useLanguage } from '../context/LanguageContext';
import { OrgUnitId } from '../types';
import { ExportPhotoButton } from './ExportPhotoButton';
import { SectorUsageGuideEmbed } from './SectorUsageGuideEmbed';
import { ActionMenuBar } from './CompactMenuTabBar';

interface ChurchUnitCharterPanelProps {
  unitId: OrgUnitId;
  currentYear: string;
  charterNotes?: string;
  customMandates?: { [code: string]: string };
  plansCount: number;
  membersCount: number;
  leadersCount: number;
  activitiesCount: number;
  supportsFinance?: boolean;
  hasSyncableDefaultPlans?: boolean;
  missingDefaultPlansCount?: number;
  onSaveCharterNotes: (nextText: string) => void;
  onSaveCustomMandates: (nextMap: { [code: string]: string }) => void;
  onSyncDefaultPlans?: () => void;
  onNavigateTab: (tab: 'members' | 'leaders' | 'activities' | 'plans' | 'finances' | 'hr' | 'assets') => void;
  onNavigateToUnit?: (targetUnitId: OrgUnitId) => void;
  canNavigateToUnit?: (targetUnitId: OrgUnitId) => boolean;
  onOpenGovernanceConsole?: (
    section?: 'assembly_council' | 'expense_auth' | 'pastoral_ordinances' | 'secretary_desk' | 'auditor_fiscal'
  ) => void;
  onOpenAuthoritySubmit?: () => void;
}

export const ChurchUnitCharterPanel: React.FC<ChurchUnitCharterPanelProps> = ({
  unitId,
  currentYear,
  charterNotes,
  customMandates = {},
  plansCount,
  membersCount,
  leadersCount,
  activitiesCount,
  supportsFinance = false,
  hasSyncableDefaultPlans = false,
  missingDefaultPlansCount = 0,
  onSaveCharterNotes,
  onSaveCustomMandates,
  onSyncDefaultPlans,
  onNavigateTab,
  onNavigateToUnit,
  canNavigateToUnit,
  onOpenGovernanceConsole,
  onOpenAuthoritySubmit
}) => {
  const { t } = useLanguage();
  const charter = UNIT_BYLAWS_CHARTERS[unitId];
  const exportRef = useRef<HTMLDivElement>(null);

  const [notesDraft, setNotesDraft] = useState(charterNotes || charter?.defaultNotes || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setNotesDraft(charterNotes || charter?.defaultNotes || '');
  }, [unitId, charterNotes, charter?.defaultNotes]);

  if (!charter) {
    return null;
  }

  const notify = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const handleSaveNotes = () => {
    const clean = notesDraft.trim() || charter.defaultNotes;
    onSaveCharterNotes(clean);
    setNotesDraft(clean);
    notify(t('የክፍሉ የአሠራር መመሪያ ማስታወሻ ተቀምጧል።', 'Unit charter directive note saved.'));
  };

  const handleResetNotes = () => {
    setNotesDraft(charter.defaultNotes);
    onSaveCharterNotes(charter.defaultNotes);
    notify(t('ማስታወሻው ወደ ነባሪ መመሪያ ተመልሷል።', 'Note reset to default.'));
  };

  const handleSaveMandate = (code: string) => {
    const clean = editingText.trim();
    if (!clean) return;
    const defaultItem = charter.mandates.find((m) => m.code === code);
    const next = { ...customMandates };
    if (defaultItem && clean === defaultItem.text) {
      delete next[code];
    } else {
      next[code] = clean;
    }
    onSaveCustomMandates(next);
    setEditingCode(null);
    setEditingText('');
    notify(t(`ንዑስ አንቀጽ ${code} ተስተካክሎ ተቀምጧል።`, `Clause ${code} saved.`));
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
    notify(t(`ንዑስ አንቀጽ ${code} ወደ ነባሪ ተመልሷል።`, `Clause ${code} reset.`));
  };

  const filteredMandates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return charter.mandates
      .map((item) => ({
        ...item,
        resolvedText: customMandates[item.code] || item.text,
        isEdited: Boolean(customMandates[item.code])
      }))
      .filter((item) => {
        if (!q) return true;
        return (
          item.code.toLowerCase().includes(q) ||
          item.resolvedText.toLowerCase().includes(q) ||
          (item.note || '').toLowerCase().includes(q)
        );
      });
  }, [charter.mandates, customMandates, searchQuery]);

  const spiritualSubUnits: { id: OrgUnitId; label: string; article?: string }[] = [
    { id: 'evangelism', label: 'የወንጌል አገልግሎት', article: '23.1.4 · 27.1.8' },
    { id: 'deacons', label: 'የዲያቆናት አገልግሎት', article: 'አንቀጽ 35' },
    { id: 'women_ministry', label: 'የሴቶች አገልግሎት', article: 'አንቀጽ 28–29' },
    { id: 'youth_ministry', label: 'የወጣቶች አገልግሎት', article: 'አንቀጽ 30–31' },
    { id: 'children_ministry', label: 'የልጆች አገልግሎት', article: 'አንቀጽ 32–33' },
    { id: 'bible_school', label: 'የመጽሐፍ ቅዱስ ት/ቤት', article: '23.1.6 · ልዩ ልዩ' },
    { id: 'chapels_dept', label: '10ሩ ቻፕሎች', article: 'ልዩ ልዩ አገልግሎቶች' },
    { id: 'love_compassion', label: 'ፍቅርና ርኅራኄ', article: 'ልዩ ልዩ አገልግሎቶች' },
    { id: 'men_fellowship', label: 'የወንዶች መተሳሰብ', article: 'ልዩ ልዩ አገልግሎቶች' },
    { id: 'women_fellowship', label: 'የሴቶች መተሳሰብ', article: 'ልዩ ልዩ አገልግሎቶች' },
    { id: 'youth_children_dev_et1004', label: 'ኢት 1004 የወጣቶችና ልጆች ልማት', article: 'ልዩ ልዩ አገልግሎቶች' }
  ];

  return (
    <div ref={exportRef} className="space-y-5 min-w-0 max-w-full">
      {/* Header & Quick Navigation */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-slate-100">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2 min-w-0 leading-snug">
            <ShieldCheck className="w-5 h-5 text-blue-800 shrink-0" />
            <span>{charter.title}</span>
          </h3>
          <div className="flex items-center gap-2 text-xs font-extrabold whitespace-nowrap shrink-0">
            <span className="text-blue-900">{charter.articleNumber}</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-slate-600 font-bold">{charter.pages}</span>
          </div>
        </div>

        <div className="bg-blue-50/75 border border-blue-200/80 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-extrabold text-blue-950 shrink-0">
            {t('ተጠሪነት፦', 'Accountability:')}
          </span>
          <span>{charter.accountabilitySummary}</span>
        </div>

        <div className="pt-1 print:hidden">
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
                id: 'leaders',
                label: t(`መሪዎች (${leadersCount})`, `Leaders (${leadersCount})`),
                icon: UserCheck,
                onClick: () => onNavigateTab('leaders'),
                buttonClass: 'bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200'
              },
              {
                id: 'plans',
                label: t(`ዕቅድ (${plansCount})`, `Plans (${plansCount})`),
                icon: Target,
                onClick: () => onNavigateTab('plans'),
                buttonClass: 'bg-slate-900 hover:bg-slate-800 text-white'
              },
              ...(onOpenGovernanceConsole
                ? [
                    {
                      id: 'execute',
                      label: t('መመሪያውን ተግባራዊ አድርግ →', 'Execute Mandate →'),
                      icon: ShieldCheck,
                      onClick: () =>
                        onOpenGovernanceConsole(
                          unitId === 'general_assembly'
                            ? 'assembly_council'
                            : unitId === 'auditor' || unitId === 'admin_finance'
                            ? 'auditor_fiscal'
                            : unitId === 'office'
                            ? 'secretary_desk'
                            : unitId === 'spiritual_council'
                            ? 'pastoral_ordinances'
                            : 'expense_auth'
                        ),
                      buttonClass: 'bg-blue-900 hover:bg-blue-800 text-white'
                    }
                  ]
                : [])
            ]}
            menuItems={[
              {
                id: 'members',
                label: t(`አባላት (${membersCount})`, `Members (${membersCount})`),
                icon: Users,
                onClick: () => onNavigateTab('members')
              },
              {
                id: 'activities',
                label: t(`ተግባራት (${activitiesCount})`, `Activities (${activitiesCount})`),
                icon: ClipboardList,
                onClick: () => onNavigateTab('activities')
              },
              ...(supportsFinance
                ? [
                    {
                      id: 'finances',
                      label: t('ፋይናንስ', 'Finance'),
                      icon: Wallet,
                      onClick: () => onNavigateTab('finances')
                    }
                  ]
                : []),
              ...(onOpenAuthoritySubmit
                ? [
                    {
                      id: 'submit',
                      label: t('ለሽማግሌዎች / ሰብሳቢ አቅርብ', 'Submit to Authority'),
                      icon: ArrowRight,
                      onClick: onOpenAuthoritySubmit
                    }
                  ]
                : [])
            ]}
            menuLabelAm="ተጨማሪ ክፍሎች"
            menuLabelEn="More Actions"
            trailingNode={
              <ExportPhotoButton
                targetRef={exportRef}
                fileName={`${unitId}_ተጠሪነትና_ተግባር_${currentYear}`}
                variant="secondary"
                compact
              />
            }
          />
        </div>

        {/* Benchmarks */}
        <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {charter.committeeSizeSummary && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {t('መዋቅርና የኮሚቴ ስብጥር', 'Structure & Composition')}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1 leading-relaxed">
                {charter.committeeSizeSummary}
              </div>
            </div>
          )}

          {charter.termLimitSummary && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-bold text-amber-800">
                  {t('የአገልግሎትና የምርጫ ዘመን', 'Service & Election Term')}
                </div>
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5 leading-relaxed">
                  {charter.termLimitSummary}
                </div>
              </div>
            </div>
          )}

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-emerald-800">
                {t('የደንብ ተግባራት ከዓመታዊ ዕቅድ ጋር', 'Charter Mandates in Plans')}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {t(`${plansCount} ተግባራት በዕቅድ ተመዝግበዋል`, `${plansCount} Plans Registered`)}
              </div>
            </div>
            {hasSyncableDefaultPlans && onSyncDefaultPlans && (
              missingDefaultPlansCount > 0 ? (
                <button
                  type="button"
                  onClick={onSyncDefaultPlans}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer print:hidden"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>
                    {t(
                      `+${missingDefaultPlansCount} የአንቀጽ መነሻ ዕቅዶችን አሟላ`,
                      `+Sync ${missingDefaultPlansCount} Charter Plans`
                    )}
                  </span>
                </button>
              ) : (
                <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('ሁሉም የአንቀጽ መነሻ ዕቅዶች ተካተዋል', 'All baseline charter plans synced')}</span>
                </span>
              )
            )}
          </div>
        </div>

        {charter.relatedArticlesNote && (
          <div className="mt-4 bg-indigo-50/70 border border-indigo-200 rounded-xl px-3.5 py-2.5 text-xs text-indigo-950 font-semibold leading-relaxed">
            {charter.relatedArticlesNote}
          </div>
        )}
      </section>

      {savedNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Spiritual Council Connected Page 27 Special Ministries Directory */}
      {unitId === 'spiritual_council' && onNavigateToUnit && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h4 className="text-sm font-extrabold text-slate-900">
              {t(
                'በገጽ 27 መዋቅር መሠረት በመንፈሳዊ ዘርፍ ኃላፊ ሥር የሚመሩ አገልግሎቶች',
                'Ministries Under Spiritual Sector Head (Page 27)'
              )}
            </h4>
            <span className="text-xs font-extrabold text-sky-900 whitespace-nowrap shrink-0">
              {PAGE_27_CHURCH_STRUCTURE_TREE.title} · አንቀጽ 27
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {spiritualSubUnits.map((su) => {
              const allowed = !canNavigateToUnit || canNavigateToUnit(su.id);
              return (
                <button
                  key={su.id}
                  type="button"
                  disabled={!allowed}
                  onClick={() => allowed && onNavigateToUnit(su.id)}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition ${
                    allowed
                      ? 'bg-slate-50 hover:bg-blue-50/70 border-slate-200 hover:border-blue-300 cursor-pointer'
                      : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
                    <span className="text-xs font-extrabold text-slate-900 truncate">{su.label}</span>
                    {su.article && (
                      <span className="text-[10px] font-bold text-blue-800 whitespace-nowrap shrink-0">
                        {su.article}
                      </span>
                    )}
                  </div>
                  {allowed && <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Mandate Clauses */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-blue-800 shrink-0" />
              <span>
                {t(
                  `ዝርዝር ተጠሪነት፣ ኃላፊነት እና ተግባራት (${charter.mandates.length})`,
                  `Detailed Accountability, Mandates & Duties (${charter.mandates.length})`
                )}
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(
                'ከመተዳደሪያ ደንቡ የተወሰዱ ሙሉ አንቀጾች ናቸው፤ አስፈላጊ ሲሆን ቃላቱን መፈለግና ማስተካከል ይቻላል።',
                'Full clauses from the Church Constitution; search or customize wording anytime.'
              )}
            </p>
          </div>

          <div className="relative w-full md:w-72 print:hidden">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('በቁጥር ወይም በቃል ፈልግ...', 'Search clause or keyword...')}
              className="w-full pl-9 pr-8 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredMandates.map((item) => {
            const isEditing = editingCode === item.code;
            return (
              <div
                key={item.code}
                className="bg-slate-50/80 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-lg bg-blue-900 text-white text-[11px] font-extrabold tabular-nums">
                        {item.code}
                      </span>
                      {item.note && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold">
                          {item.note}
                        </span>
                      )}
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
                            title={t('ወደ ነባሪ መልስ', 'Reset')}
                            className="p-1 rounded-lg text-slate-500 hover:text-blue-800 hover:bg-blue-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCode(item.code);
                            setEditingText(item.resolvedText);
                          }}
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
                        className="w-full px-3 py-2 text-base sm:text-xs border border-blue-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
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
                          onClick={() => handleSaveMandate(item.code)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-800 hover:bg-blue-700 text-white cursor-pointer"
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

        {filteredMandates.length === 0 && (
          <div className="text-center py-8 text-xs font-bold text-slate-500">
            {t('ከፍለጋው ጋር የሚዛመድ ንዑስ አንቀጽ አልተገኘም።', 'No matching clause found.')}
          </div>
        )}
      </section>

      {/* Admin Finance Linked Independent Auditor Reference (Article 37) */}
      {unitId === 'admin_finance' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h4 className="text-sm font-extrabold text-slate-900">
              {ELDERS_GOVERNANCE_ARTICLES.article37.title}
            </h4>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-xs font-extrabold text-emerald-900 whitespace-nowrap">
                {ELDERS_GOVERNANCE_ARTICLES.article37.articleNumber} · {ELDERS_GOVERNANCE_ARTICLES.article37.pages}
              </span>
              <div className="flex items-center gap-2 print:hidden">
                {onOpenGovernanceConsole && (
                  <button
                    type="button"
                    onClick={() => onOpenGovernanceConsole('auditor_fiscal')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-800 hover:bg-emerald-700 text-white cursor-pointer whitespace-nowrap"
                  >
                    <span>{t('የኦዲት ማረጋገጫና ሰኔ 30 መዝጊያ →', 'Open Auditor & Closing →')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigateTab('assets')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 cursor-pointer whitespace-nowrap"
                >
                  <span>{t('ንብረት እና ሰኔ 30 ምርመራ →', 'Assets & June Audit →')}</span>
                </button>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {ELDERS_GOVERNANCE_ARTICLES.article37.clauses.map((cl) => (
              <div
                key={cl.code}
                className="bg-emerald-50/40 border border-emerald-200/80 rounded-xl p-3 text-xs flex items-start gap-2.5"
              >
                <span className="px-2 py-0.5 rounded-md bg-emerald-800 text-white text-[10px] font-extrabold shrink-0 tabular-nums">
                  {cl.code}
                </span>
                <span className="font-semibold text-slate-800 leading-relaxed">{cl.text}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Editable Internal Directive Notes */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-800 shrink-0" />
              <span>
                {t(
                  'የክፍሉ ውስጣዊ የአሠራር ደንብና ማስታወሻ',
                  'Unit Internal Procedures & Operational Notes'
                )}
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(
                'ከቤተ ክርስቲያኒቱ መተዳደሪያ ደንብ ጋር የማይጋጭ የክፍሉ የአሠራር መመሪያ እዚህ ይስተካከላል እና ይቀመጣል።',
                'Maintain and save operational procedures consistent with the church constitution.'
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
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-800 hover:bg-blue-700 text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t('ማስታወሻ አስቀምጥ', 'Save Notes')}</span>
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={notesDraft}
          onChange={(e) => setNotesDraft(e.target.value)}
          className="w-full px-3.5 py-2.5 text-base sm:text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
        />
      </section>

      {/* Embedded Sector Workspace Usage Guide */}
      <SectorUsageGuideEmbed unitId={unitId} accent="blue" />
    </div>
  );
};
