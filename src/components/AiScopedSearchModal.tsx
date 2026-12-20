import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Sparkles,
  X,
  ShieldCheck,
  Lock,
  ArrowUpRight,
  Loader2,
  AlertCircle,
  Send,
  Users,
  FileText,
  Wallet,
  Target,
  Building2,
  BookOpen,
  Megaphone,
  ShieldAlert,
  UserCheck,
  Baby,
  GraduationCap,
  HeartHandshake,
  Briefcase,
  Package,
  RotateCcw,
  Copy,
  Check,
  Award
} from 'lucide-react';
import { AppData, OrgUnitId, Role, Teacher } from '../types';
import { useLanguage } from '../context/LanguageContext';
import {
  AiSearchApiResponse,
  AiSearchCategory,
  AiSearchNavTarget,
  AiSearchRecord,
  buildCompleteListText,
  buildScopedSearchIndex,
  rankScopedSearchRecordsDetailed,
  serializeForAiPayload
} from '../utils/aiScopedSearch';

interface AiScopedSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  appData: AppData;
  currentYear: string;
  currentUserRole: Role | null;
  loggedInUnit: OrgUnitId | null;
  loggedInChapel: string | null;
  loggedInTeacher: Teacher | null;
  onNavigateTarget: (target: AiSearchNavTarget) => void;
}

const CATEGORY_ICON: Record<AiSearchCategory, React.FC<{ className?: string }>> = {
  member: Users,
  child: Baby,
  student: GraduationCap,
  leader: UserCheck,
  teacher: GraduationCap,
  plan: Target,
  activity: FileText,
  finance: Wallet,
  letter: FileText,
  submission: Send,
  announcement: Megaphone,
  hr: Briefcase,
  asset: Package,
  bible_school: BookOpen,
  bible_school_teacher: GraduationCap,
  bible_school_course: BookOpen,
  bible_school_grade: Award,
  bible_school_payment: Wallet,
  evangelism: Sparkles,
  compassion: HeartHandshake,
  security: ShieldAlert,
  unit: Building2
};

const CATEGORY_BADGE_STYLE: Record<AiSearchCategory, string> = {
  member: 'bg-blue-50 text-blue-800 border-blue-200',
  child: 'bg-pink-50 text-pink-800 border-pink-200',
  student: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  leader: 'bg-amber-50 text-amber-900 border-amber-200',
  teacher: 'bg-teal-50 text-teal-800 border-teal-200',
  plan: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  activity: 'bg-slate-100 text-slate-700 border-slate-200',
  finance: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  letter: 'bg-purple-50 text-purple-800 border-purple-200',
  submission: 'bg-sky-50 text-sky-800 border-sky-200',
  announcement: 'bg-amber-50 text-amber-800 border-amber-200',
  hr: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  asset: 'bg-orange-50 text-orange-800 border-orange-200',
  bible_school: 'bg-violet-50 text-violet-800 border-violet-200',
  bible_school_teacher: 'bg-indigo-50 text-indigo-900 border-indigo-300',
  bible_school_course: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
  bible_school_grade: 'bg-amber-50 text-amber-900 border-amber-300',
  bible_school_payment: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  evangelism: 'bg-rose-50 text-rose-800 border-rose-200',
  compassion: 'bg-rose-50 text-rose-700 border-rose-200',
  security: 'bg-red-50 text-red-800 border-red-200',
  unit: 'bg-slate-100 text-slate-800 border-slate-300'
};

const INITIAL_RENDER_CAP = 200;

export const AiScopedSearchModal: React.FC<AiScopedSearchModalProps> = ({
  isOpen,
  onClose,
  appData,
  currentYear,
  currentUserRole,
  loggedInUnit,
  loggedInChapel,
  loggedInTeacher,
  onNavigateTarget
}) => {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [aiResult, setAiResult] = useState<AiSearchApiResponse | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | AiSearchCategory>('all');
  const [showAllRecords, setShowAllRecords] = useState(false);
  const [copiedAnswer, setCopiedAnswer] = useState(false);
  const [copiedList, setCopiedList] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Build scoped index lazily only while modal is open
  const builtIndex = useMemo(() => {
    if (!isOpen || !currentUserRole) return null;
    return buildScopedSearchIndex(
      appData,
      {
        currentUserRole,
        loggedInUnit,
        loggedInChapel,
        loggedInTeacher
      },
      currentYear
    );
  }, [isOpen, appData, currentUserRole, loggedInUnit, loggedInChapel, loggedInTeacher, currentYear]);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const rankedResult = useMemo(() => {
    if (!builtIndex) return null;
    const effectiveQ = query.trim() || submittedQuery.trim();
    if (!effectiveQ) return null;
    return rankScopedSearchRecordsDetailed(builtIndex.records, effectiveQ, 5000);
  }, [builtIndex, query, submittedQuery]);

  const liveMatches = useMemo(() => rankedResult?.matches || [], [rankedResult]);

  const orderedMatches = useMemo(() => {
    const aiPickedIds = new Set(aiResult?.ok ? aiResult.matchedIds || [] : []);
    let base: AiSearchRecord[] = liveMatches;
    if (aiPickedIds.size > 0 && builtIndex) {
      const byId = new Map<string, AiSearchRecord>();
      builtIndex.records.forEach((r) => byId.set(r.id, r));
      const pickedFirst: AiSearchRecord[] = [];
      aiPickedIds.forEach((id) => {
        const rec = byId.get(id);
        if (rec) pickedFirst.push(rec);
      });
      const seen = new Set(pickedFirst.map((r) => r.id));
      const rest = liveMatches.filter((r) => !seen.has(r.id));
      base = [...pickedFirst, ...rest];
    }
    if (categoryFilter === 'all') return base;
    return base.filter((r) => r.category === categoryFilter);
  }, [liveMatches, aiResult, builtIndex, categoryFilter]);

  const displayedRecords = useMemo(() => {
    if (showAllRecords || orderedMatches.length <= INITIAL_RENDER_CAP) {
      return orderedMatches;
    }
    return orderedMatches.slice(0, INITIAL_RENDER_CAP);
  }, [orderedMatches, showAllRecords]);

  const availableCategories = useMemo(() => {
    const counts = new Map<AiSearchCategory, { am: string; en: string; count: number }>();
    liveMatches.forEach((r) => {
      const prev = counts.get(r.category);
      if (prev) prev.count += 1;
      else counts.set(r.category, { am: r.categoryLabelAm, en: r.categoryLabelEn, count: 1 });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 8);
  }, [liveMatches]);

  const copyText = useCallback(async (text: string, target: 'answer' | 'list') => {
    try {
      await navigator.clipboard.writeText(text);
      if (target === 'answer') {
        setCopiedAnswer(true);
        window.setTimeout(() => setCopiedAnswer(false), 1800);
      } else {
        setCopiedList(true);
        window.setTimeout(() => setCopiedList(false), 1800);
      }
    } catch {
      // clipboard unavailable
    }
  }, []);

  const runAiSearch = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || !builtIndex) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setQuery(trimmed);
      setSubmittedQuery(trimmed);
      setCategoryFilter('all');
      setShowAllRecords(false);
      setIsLoadingAi(true);
      setAiResult(null);

      const detailed = rankScopedSearchRecordsDetailed(builtIndex.records, trimmed, 5000);
      const serverItems = detailed.matches.slice(0, 500);

      try {
        const resp = await fetch('/api/ai-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: trimmed,
            lang: lang === 'en' ? 'en' : 'am',
            scope: {
              role: builtIndex.scope.role,
              unitId: loggedInUnit || undefined,
              chapel: builtIndex.scope.restrictedChapel || undefined,
              className: builtIndex.scope.restrictedClass || undefined,
              label: lang === 'en' ? builtIndex.scope.labelEn : builtIndex.scope.labelAm
            },
            summaryText: builtIndex.summaryText,
            isFullListQuery: detailed.isFullListQuery,
            totalCount: detailed.totalCount,
            completeListText:
              detailed.totalCount > serverItems.length ? detailed.completeListText : '',
            items: serializeForAiPayload(serverItems)
          })
        });

        const data = (await resp.json().catch(() => ({}))) as AiSearchApiResponse;
        if (!controller.signal.aborted) {
          if (resp.ok && data.ok) {
            setAiResult(data);
          } else {
            setAiResult({
              ok: false,
              source: data.source || 'error',
              error:
                data.error ||
                t('የAI ፍለጋ አሁን አልተሳካም። እባክዎ እንደገና ይሞክሩ።', 'AI search failed. Please try again.')
            });
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setAiResult({
          ok: false,
          source: 'error',
          error: t(
            'ከሰርቨር ጋር መገናኘት አልተቻለም። እባክዎ ኢንተርኔትዎን ያረጋግጡ።',
            'Could not reach the AI search server. Please check your connection.'
          )
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingAi(false);
        }
      }
    },
    [builtIndex, lang, loggedInUnit, t]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAiSearch(query);
  };

  const handleReset = () => {
    abortRef.current?.abort();
    setQuery('');
    setSubmittedQuery('');
    setAiResult(null);
    setIsLoadingAi(false);
    setCategoryFilter('all');
    setShowAllRecords(false);
    inputRef.current?.focus();
  };

  if (!isOpen || !builtIndex) return null;

  const { scope } = builtIndex;
  const starterPrompts = lang === 'en' ? scope.starterPromptsEn : scope.starterPromptsAm;
  const aiMatchedIdSet = new Set(aiResult?.ok ? aiResult.matchedIds || [] : []);
  const hiddenRemainingCount = Math.max(0, orderedMatches.length - displayedRecords.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 backdrop-blur-sm p-2 sm:p-5 overflow-y-auto print:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t('AI መረጃ ፈልጎ ማግኛ', 'AI Smart Finder')}
    >
      <div className="w-full max-w-4xl my-2 sm:my-6 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 text-white px-4 sm:px-6 py-4 border-b border-amber-400/40 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center flex-wrap gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                </div>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                  {scope.isFullAdmin
                    ? t('የዋና አዲሚን ሙሉ AI መረጃ ፈልጎ ማግኛ', 'Super Admin Full AI Finder')
                    : t('AI መረጃ ፈልጎ ማግኛ (በተፈቀደው መጠን)', 'AI Scoped Smart Finder')}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold border whitespace-nowrap ${
                    scope.isFullAdmin
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                      : 'bg-sky-500/20 text-sky-100 border-sky-400/40'
                  }`}
                >
                  {scope.isFullAdmin ? (
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                  ) : (
                    <Lock className="w-3 h-3 shrink-0" />
                  )}
                  <span>{lang === 'en' ? scope.badgeEn : scope.badgeAm}</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-snug">
                {lang === 'en' ? scope.labelEn : scope.labelAm}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition cursor-pointer shrink-0"
              aria-label={t('ዝጋ', 'Close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search Input Form */}
          <form onSubmit={handleSubmit} className="mt-3.5 flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowAllRecords(false);
                }}
                placeholder={
                  scope.isFullAdmin
                    ? t(
                        'ምሳሌ፦ የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን ስም ዝርዝር አምጣልኝ...',
                        'e.g., List all Bible School teachers...'
                      )
                    : t(
                        'በተፈቀደልዎት መረጃ ውስጥ የሚፈልጉትን ሙሉ ዝርዝር ወይም ጥያቄ ይጠይቁ...',
                        'Ask for any full list or question inside your allowed scope...'
                      )
                }
                className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 shadow-inner"
              />
              {query && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  title={t('አጽዳ', 'Clear')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!query.trim() || isLoadingAi}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-600 disabled:text-slate-300 text-slate-950 font-extrabold text-sm transition cursor-pointer shrink-0 whitespace-nowrap shadow"
            >
              {isLoadingAi ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">{t('በAI ፈልግ', 'AI Search')}</span>
            </button>
          </form>

          {/* Scope Quick KPI Bar */}
          {builtIndex.stats.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              {builtIndex.stats.map((st) => (
                <span
                  key={st.labelEn}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-slate-100 font-bold tabular-nums"
                >
                  <span className="text-slate-300">{lang === 'en' ? st.labelEn : st.labelAm}:</span>
                  <span className="text-amber-300">{st.value}</span>
                </span>
              ))}
              <span className="ml-auto text-[10px] text-slate-400 tabular-nums hidden sm:inline">
                {t('የተፈቀዱ መዝገቦች፦', 'Indexed records:')}{' '}
                {builtIndex.records.length.toLocaleString()}
              </span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/60">
          {/* Starter Prompts when empty */}
          {!submittedQuery && !query.trim() && (
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-600">
                {t('ፈጣን ጥያቄዎች (በተፈቀደልዎት መረጃ ላይ የተመሠረቱ)፦', 'Quick questions for your scope:')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void runAiSearch(prompt)}
                    className="text-left p-3 rounded-xl bg-white hover:bg-amber-50/70 border border-slate-200 hover:border-amber-300 transition text-xs font-bold text-slate-800 flex items-start justify-between gap-2 cursor-pointer shadow-xs"
                  >
                    <span className="leading-relaxed">{prompt}</span>
                    <ArrowUpRight className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/70 text-[11px] text-blue-950 leading-relaxed flex items-start gap-2">
                <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  {scope.isFullAdmin
                    ? t(
                        'እንደ ዋና አዲሚን የማንኛውንም ዘርፍ ሙሉ ዝርዝር (መምህራን፣ ተማሪዎች፣ አባላት፣ ፋይናንስ፣ ዕቅዶች፣ ደብዳቤዎች፣ መሪዎች...) ሳይቆረጥ በAI ማየት ይችላሉ። የይለፍ ቁጥሮች (PIN) ለደህንነት ሲባል አይታዩም።',
                        'As Super Admin, AI returns complete untruncated lists across all units, chapels, members, finances, plans, and letters. PINs and secrets are always excluded.'
                      )
                    : t(
                        'የAI ፍለጋው በጥብቅ ለእርስዎ ሚናና ፍቃድ የተመደበውን መረጃ ብቻ ሳይቆርጥ በሙሉ ያሳያል። ከእርስዎ ሥልጣን ውጭ ያለ ሌላ ዘርፍ ወይም ቻፕል መረጃ በፍጹም አይታይም።',
                        'AI search strictly accesses only data permitted for your role and shows complete matching lists without truncation.'
                      )}
                </span>
              </div>
            </div>
          )}

          {/* AI Loading State */}
          {isLoadingAi && (
            <div className="p-4 rounded-2xl bg-white border border-indigo-200 shadow-sm flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                <Loader2 className="w-5 h-5 text-indigo-700 animate-spin" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-indigo-950">
                  {t('AI ሙሉውን መረጃ እየፈለገና እያጠናቀረ ነው...', 'AI is compiling the complete list from your allowed records...')}
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  {submittedQuery}
                </div>
              </div>
            </div>
          )}

          {/* AI Error State (honest, never fake fallback) */}
          {!isLoadingAi && aiResult && !aiResult.ok && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0 flex-1">
                <div className="font-extrabold">
                  {t('የAI ትንተና አልተገኘም', 'AI Summary Unavailable')}
                </div>
                <p className="text-[11px] leading-relaxed">{aiResult.error}</p>
                {liveMatches.length > 0 && (
                  <p className="text-[11px] text-rose-700 font-semibold">
                    {t(
                      `ከታች ያሉት ሙሉ ${liveMatches.length} ቀጥተኛ ውጤቶች ግን በትክክል ይታያሉ።`,
                      `All ${liveMatches.length} direct matching records inside your scope are still shown below.`
                    )}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* AI Answer Card */}
          {!isLoadingAi && aiResult?.ok && aiResult.answer && (
            <div className="rounded-2xl bg-gradient-to-br from-indigo-950 via-slate-900 to-blue-950 text-white p-4 sm:p-5 shadow-md border border-indigo-700/50 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Sparkles className="w-4 h-4" />
                  <span>{t('የAI ሙሉ መልስ እና ዝርዝር', 'AI Complete Answer & List')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(aiResult.answer || '', 'answer')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-slate-100 border border-white/15 cursor-pointer"
                  >
                    {copiedAnswer ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedAnswer ? t('ተቀድቷል', 'Copied') : t('መልስ ኮፒ', 'Copy')}</span>
                  </button>
                  <span className="text-[10px] font-bold text-slate-300 px-2 py-0.5 rounded bg-white/10">
                    {scope.isFullAdmin
                      ? t('ሙሉ መረጃ', 'All Data')
                      : lang === 'en'
                      ? scope.badgeEn
                      : scope.badgeAm}
                  </span>
                </div>
              </div>

              <div className="text-sm text-slate-100 leading-relaxed whitespace-pre-line max-h-[340px] overflow-y-auto pr-1">
                {aiResult.answer}
              </div>

              {aiResult.highlights && aiResult.highlights.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {aiResult.highlights.map((h, i) => (
                    <div
                      key={`${h.label}_${i}`}
                      className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 min-w-0"
                    >
                      <div className="text-[10px] text-slate-300 truncate">{h.label}</div>
                      <div className="text-xs font-extrabold text-amber-300 mt-0.5 truncate tabular-nums">
                        {h.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {aiResult.followUpSuggestions && aiResult.followUpSuggestions.length > 0 && (
                <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                  {aiResult.followUpSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void runAiSearch(s)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-slate-100 border border-white/15 transition cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Complete Matched Records List (NEVER arbitrarily truncated!) */}
          {(query.trim() || submittedQuery) && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="text-xs font-extrabold text-slate-800 tabular-nums">
                    {aiMatchedIdSet.size > 0
                      ? t(
                          `ሙሉ የተገኙ ውጤቶች (${orderedMatches.length.toLocaleString()})`,
                          `Complete Matching Records (${orderedMatches.length.toLocaleString()})`
                        )
                      : t(
                          `ሙሉ ቀጥተኛ የመረጃ ዝርዝር (${orderedMatches.length.toLocaleString()})`,
                          `Complete Scoped Matches (${orderedMatches.length.toLocaleString()})`
                        )}
                  </div>
                  {orderedMatches.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void copyText(buildCompleteListText(orderedMatches, 120000), 'list')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-bold cursor-pointer"
                    >
                      {copiedList ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedList ? t('ዝርዝሩ ተቀድቷል', 'List Copied') : t('ሙሉ ዝርዝር ኮፒ', 'Copy Full List')}</span>
                    </button>
                  )}
                </div>

                {availableCategories.length > 1 && (
                  <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('all')}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border ${
                        categoryFilter === 'all'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t('ሁሉም', 'All')} ({liveMatches.length})
                    </button>
                    {availableCategories.map(([cat, meta]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border ${
                          categoryFilter === cat
                            ? 'bg-blue-900 text-white border-blue-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {lang === 'en' ? meta.en : meta.am} ({meta.count})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {orderedMatches.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                  <Search className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                  <p className="font-bold text-slate-600">
                    {t(
                      'በተፈቀደልዎት መረጃ ውስጥ ይህንን የሚመስል መዝገብ አልተገኘም።',
                      'No matching records found within your allowed scope.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {displayedRecords.map((rec, idx) => {
                    const Icon = CATEGORY_ICON[rec.category] || FileText;
                    const badgeClass =
                      CATEGORY_BADGE_STYLE[rec.category] || 'bg-slate-100 text-slate-700 border-slate-200';
                    const isAiTop = aiMatchedIdSet.has(rec.id);
                    const clickable = Boolean(rec.navTarget);

                    return (
                      <button
                        key={rec.id}
                        type="button"
                        disabled={!clickable}
                        onClick={() => {
                          if (!rec.navTarget) return;
                          onNavigateTarget(rec.navTarget);
                          onClose();
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition flex items-start gap-2.5 ${
                          isAiTop
                            ? 'bg-amber-50/70 border-amber-300 shadow-xs'
                            : 'bg-white border-slate-200'
                        } ${
                          clickable
                            ? 'hover:border-blue-400 hover:bg-sky-50/50 cursor-pointer'
                            : 'cursor-default'
                        }`}
                      >
                        <span className="min-w-[26px] h-6 px-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-black tabular-nums flex items-center justify-center shrink-0 mt-1">
                          {idx + 1}
                        </span>
                        <div
                          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${badgeClass}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${badgeClass}`}
                            >
                              {lang === 'en' ? rec.categoryLabelEn : rec.categoryLabelAm}
                            </span>
                            {isAiTop && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                                <Sparkles className="w-2.5 h-2.5" />
                                {t('AI ምርጫ', 'AI Match')}
                              </span>
                            )}
                          </div>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                            {rec.title}
                          </div>
                          {rec.subtitle && (
                            <div className="text-[11px] font-semibold text-slate-600 truncate">
                              {rec.subtitle}
                            </div>
                          )}
                          {rec.details && (
                            <div className="text-[11px] text-slate-500 line-clamp-2 leading-snug">
                              {rec.details}
                            </div>
                          )}
                        </div>
                        {clickable && (
                          <ArrowUpRight className="w-4 h-4 text-blue-700 shrink-0 mt-1" />
                        )}
                      </button>
                    );
                  })}

                  {hiddenRemainingCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllRecords(true)}
                      className="w-full py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold transition cursor-pointer shadow-sm"
                    >
                      {t(
                        `ቀሪዎቹን በሙሉ አሳይ (+${hiddenRemainingCount.toLocaleString()} መዝገቦች)`,
                        `Show All Remaining (+${hiddenRemainingCount.toLocaleString()} records)`
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
