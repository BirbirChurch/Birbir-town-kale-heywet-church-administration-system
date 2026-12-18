import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import {
  FileSpreadsheet,
  FileText,
  Presentation,
  Download,
  BarChart3,
  Wallet,
  Target,
  ClipboardList,
  Church,
  Search,
  ArrowUpRight,
  Loader2,
  Printer,
  CheckCircle2,
  Calendar,
  ChevronDown,
  ChevronRight,
  Layers,
  Building2,
  Activity
} from 'lucide-react';
import { AppData, OrgUnitId } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { ExportPhotoButton } from './ExportPhotoButton';
import { DualDateBadge } from './DualDate';
import {
  buildExecutiveConsolidatedReport,
  EXECUTIVE_PERIOD_OPTIONS,
  ExecutivePeriodScope
} from '../utils/executiveReportAggregator';
import {
  exportExecutiveReportToExcel,
  exportExecutiveReportToPdf,
  exportExecutiveReportToPowerPoint,
  exportExecutiveReportToWord
} from '../utils/executiveReportExport';

interface ExecutiveConsolidatedReportPanelProps {
  appData: AppData;
  currentYear: string;
  onSelectUnit?: (unitId: OrgUnitId) => void;
  canNavigateToUnit?: (unitId: OrgUnitId) => boolean;
}

export const ExecutiveConsolidatedReportPanel: React.FC<ExecutiveConsolidatedReportPanelProps> = ({
  appData,
  currentYear,
  onSelectUnit,
  canNavigateToUnit
}) => {
  const { lang, t } = useLanguage();
  const [periodScope, setPeriodScope] = useState<ExecutivePeriodScope>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<OrgUnitId | 'all'>('all');
  const [onlyPopulatedSectors, setOnlyPopulatedSectors] = useState(false);
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
  const [exportingFormat, setExportingFormat] = useState<'excel' | 'pdf' | 'word' | 'ppt' | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string>('');
  const reportCanvasRef = useRef<HTMLDivElement>(null);

  const report = useMemo(
    () => buildExecutiveConsolidatedReport(appData, currentYear, periodScope, lang),
    [appData, currentYear, periodScope, lang]
  );

  const { totals } = report;

  const qLower = searchQuery.trim().toLowerCase();

  const filteredSectorDetails = useMemo(() => {
    return report.sectorDetails
      .filter((block) => {
        if (selectedSectorFilter !== 'all' && block.row.unitId !== selectedSectorFilter) {
          return false;
        }
        if (onlyPopulatedSectors && !block.hasAnyRecords) {
          return false;
        }
        if (!qLower) return true;
        const sectorMatch =
          block.row.nameAm.toLowerCase().includes(qLower) ||
          block.row.nameEn.toLowerCase().includes(qLower) ||
          block.row.code.toLowerCase().includes(qLower);
        if (sectorMatch) return true;
        const planMatch = block.plans.some(
          (p) =>
            p.task.toLowerCase().includes(qLower) ||
            p.role.toLowerCase().includes(qLower) ||
            (p.chapelName || '').toLowerCase().includes(qLower)
        );
        const actMatch = block.activities.some(
          (a) =>
            a.title.toLowerCase().includes(qLower) ||
            a.category.toLowerCase().includes(qLower) ||
            a.summary.toLowerCase().includes(qLower)
        );
        const finMatch = block.finances.some(
          (f) =>
            f.category.toLowerCase().includes(qLower) ||
            f.description.toLowerCase().includes(qLower) ||
            f.receiptOrRef.toLowerCase().includes(qLower)
        );
        const subMatch = block.submissions.some(
          (s) =>
            s.title.toLowerCase().includes(qLower) ||
            s.senderUnitName.toLowerCase().includes(qLower)
        );
        return planMatch || actMatch || finMatch || subMatch;
      })
      .map((block) => {
        if (!qLower) return block;
        const sectorMatch =
          block.row.nameAm.toLowerCase().includes(qLower) ||
          block.row.nameEn.toLowerCase().includes(qLower) ||
          block.row.code.toLowerCase().includes(qLower);
        if (sectorMatch) return block;
        return {
          ...block,
          plans: block.plans.filter(
            (p) =>
              p.task.toLowerCase().includes(qLower) ||
              p.role.toLowerCase().includes(qLower) ||
              (p.chapelName || '').toLowerCase().includes(qLower)
          ),
          activities: block.activities.filter(
            (a) =>
              a.title.toLowerCase().includes(qLower) ||
              a.category.toLowerCase().includes(qLower) ||
              a.summary.toLowerCase().includes(qLower)
          ),
          finances: block.finances.filter(
            (f) =>
              f.category.toLowerCase().includes(qLower) ||
              f.description.toLowerCase().includes(qLower) ||
              f.receiptOrRef.toLowerCase().includes(qLower)
          ),
          submissions: block.submissions.filter(
            (s) =>
              s.title.toLowerCase().includes(qLower) ||
              s.senderUnitName.toLowerCase().includes(qLower)
          )
        };
      });
  }, [report.sectorDetails, selectedSectorFilter, onlyPopulatedSectors, qLower]);

  const chapelTotals = useMemo(
    () =>
      report.chapelRows.reduce(
        (acc, c) => {
          acc.members += c.churchMembersCount;
          acc.children += c.churchChildrenCount;
          acc.sunday += c.sundayStudentsCount;
          acc.target += c.planTarget;
          acc.done += c.planDone;
          acc.evang += c.evangelismCollection;
          acc.chEvg += c.childrenCollection;
          return acc;
        },
        { members: 0, children: 0, sunday: 0, target: 0, done: 0, evang: 0, chEvg: 0 }
      ),
    [report.chapelRows]
  );

  const executionChartData = useMemo(
    () =>
      report.sectorRows
        .filter((s) => s.planTarget > 0 || s.planDone > 0)
        .slice(0, 8)
        .map((s) => ({
          name: s.nameAm.length > 16 ? `${s.nameAm.slice(0, 15)}…` : s.nameAm,
          ዒላማ: s.planTarget,
          ክንውን: s.planDone
        })),
    [report.sectorRows]
  );

  const financeChartData = useMemo(
    () =>
      report.sectorRows
        .filter((s) => s.income > 0 || s.expense > 0)
        .slice(0, 8)
        .map((s) => ({
          name: s.nameAm.length > 16 ? `${s.nameAm.slice(0, 15)}…` : s.nameAm,
          ገቢ: s.income,
          ወጪ: s.expense
        })),
    [report.sectorRows]
  );

  const toggleSectorCollapse = (unitId: string, currentlyCollapsed: boolean) => {
    setCollapsedUnits((prev) => ({ ...prev, [unitId]: !currentlyCollapsed }));
  };

  const setAllCollapsed = (collapsed: boolean) => {
    const next: Record<string, boolean> = {};
    report.sectorDetails.forEach((b) => {
      next[b.row.unitId] = collapsed;
    });
    setCollapsedUnits(next);
  };

  const handleExport = async (format: 'excel' | 'pdf' | 'word' | 'ppt') => {
    setExportingFormat(format);
    setExportFeedback('');
    try {
      if (format === 'excel') {
        await exportExecutiveReportToExcel(report, lang);
        setExportFeedback(t('የExcel (.xlsx) የተጠቃለለ ሪፖርት በተሳካ ሁኔታ ወርዷል።', 'Excel (.xlsx) report downloaded successfully.'));
      } else if (format === 'pdf') {
        await exportExecutiveReportToPdf(report, lang);
        setExportFeedback(t('የPDF (.pdf) የተጠቃለለ ሪፖርት በተሳካ ሁኔታ ወርዷል።', 'PDF (.pdf) report downloaded successfully.'));
      } else if (format === 'word') {
        exportExecutiveReportToWord(report, lang);
        setExportFeedback(t('የWord (.doc) የተጠቃለለ ሪፖርት በተሳካ ሁኔታ ወርዷል።', 'Word (.doc) report downloaded successfully.'));
      } else if (format === 'ppt') {
        await exportExecutiveReportToPowerPoint(report, lang);
        setExportFeedback(t('የPowerPoint (.pptx) አቀራረብ በተሳካ ሁኔታ ወርዷል።', 'PowerPoint (.pptx) presentation downloaded successfully.'));
      }
    } catch (err) {
      console.error('Executive report export error:', err);
      setExportFeedback(
        t(
          'ፋይሉን በማውረድ ላይ ችግር ተፈጥሯል፤ እባክዎ እንደገና ይሞክሩ።',
          'Failed to generate export file. Please try again.'
        )
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const scrollToOverallChurch = () => {
    const el = document.getElementById('overall-church-summary-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={reportCanvasRef} className="space-y-6">
      {/* Header & 4-Format Download Bar */}
      <section className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 border border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>
                {t(
                  'የስራ አስፈጻሚዎች የሁሉም ገጽ የተጠቃለለ ሪፖርት ማዕከል',
                  'Executive All-Pages Consolidated Reports Hub'
                )}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
              {t(
                'በእያንዳንዱ ዘርፍ ስም የተዘረዘሩ ስራዎች፣ ገቢ፣ ወጪ እና ሙሉ የቤተ ክርስቲያን ሪፖርት',
                'Sector-by-Sector Work Execution, Income, Expense & Full Church Report'
              )}
            </h3>
            <p className="text-xs text-slate-300">
              {lang === 'en' ? report.periodLabelEn : report.periodLabelAm} ·{' '}
              {t(`የ${currentYear} ዓ/ም ዕቅድ ዘመን`, `${currentYear} E.C. Fiscal Year`)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => handleExport('excel')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              {exportingFormat === 'excel' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
              <span>{t('ኤክሴል (Excel)', 'Excel (.xlsx)')}</span>
            </button>

            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              {exportingFormat === 'pdf' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{t('ፒዲኤፍ (PDF)', 'PDF (.pdf)')}</span>
            </button>

            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => handleExport('word')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              {exportingFormat === 'word' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              <span>{t('ወርድ (Word)', 'Word (.doc)')}</span>
            </button>

            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => handleExport('ppt')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              {exportingFormat === 'ppt' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Presentation className="w-4 h-4" />
              )}
              <span>{t('ፓወር ፖይንት (PPTX)', 'PowerPoint (.pptx)')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('አትም', 'Print')}</span>
            </button>

            <ExportPhotoButton
              targetRef={reportCanvasRef}
              fileName={`የስራ_አስፈጻሚዎች_ሪፖርት_${currentYear}_${periodScope}`}
              labelAm="በፎቶ (PNG)"
              labelEn="Photo (PNG)"
              variant="secondary"
              compact
            />
          </div>
        </div>

        {/* Period Selector Strip & Quick Navigation */}
        <div className="pt-4 border-t border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
              <Calendar className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {t(
                  'የሪፖርት ጊዜ ይምረጡ (ሁሉንም / የዓመቱን / ግማሽ ዓመት / ሩብ ዓመት)፦',
                  'Select Report Timeframe (All / Annual / Half-Year / Quarterly):'
                )}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EXECUTIVE_PERIOD_OPTIONS.map((opt) => {
                const active = periodScope === opt.scope;
                return (
                  <button
                    key={opt.scope}
                    type="button"
                    onClick={() => setPeriodScope(opt.scope)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {lang === 'en' ? opt.shortEn : opt.shortAm}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={scrollToOverallChurch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold transition cursor-pointer whitespace-nowrap self-start lg:self-end shrink-0"
          >
            <Church className="w-3.5 h-3.5" />
            <span>{t('ወደ ሙሉ የቤተ ክርስቲያን አጠቃላይ ድምር ይሂዱ', 'Jump to Full Church Overall Totals')}</span>
          </button>
        </div>

        {exportFeedback && (
          <div className="bg-emerald-500/20 border border-emerald-400/40 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-100 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{exportFeedback}</span>
          </div>
        )}
      </section>

      {/* =================================================================== */}
      {/* PART 1: BY EACH SECTOR NAME — ALL EXECUTED WORK, ACTIVITIES, INCOME & EXPENSE */}
      {/* =================================================================== */}
      <section className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>{t('ክፍል 1 — በእያንዳንዱ ዘርፍ ስም ዝርዝር', 'Part 1 — Itemized Breakdown by Each Sector Name')}</span>
            </div>
            <h4 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              {t(
                'በእያንዳንዱ ዘርፍ ስም የተዘረዘሩ የስራ ክንውን፣ የተከናወኑ ተግባራት፣ ገቢ እና ወጪ',
                'Executed Plans, Performed Activities, Income & Expense Listed Under Each Sector'
              )}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {t(
                `ጠቅላላ ${report.sectorDetails.length} የቤተ ክርስቲያን ዘርፎች በዝርዝር ቀርበዋል። ሙሉ የቤተ ክርስቲያን አጠቃላይ ድምር ከታች ክፍል 2 ላይ ይገኛል።`,
                `All ${report.sectorDetails.length} church sectors are itemized below. Full church-wide totals follow in Part 2.`
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('በዘርፍ፣ ተግባር ወይም ሂሳብ ፈልግ...', 'Search sector, task, or finance...')}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white w-56"
              />
            </div>

            <select
              value={selectedSectorFilter}
              onChange={(e) => setSelectedSectorFilter(e.target.value as OrgUnitId | 'all')}
              className="px-3 py-1.5 text-xs font-bold border border-slate-200 rounded-xl bg-slate-50 text-slate-800 max-w-xs"
            >
              <option value="all">{t('ሁሉም ዘርፎች (19)', 'All Sectors (19)')}</option>
              {report.sectorRows.map((s) => (
                <option key={s.unitId} value={s.unitId}>
                  {s.code} — {lang === 'en' ? s.nameEn : s.nameAm}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyPopulatedSectors((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                onlyPopulatedSectors
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {onlyPopulatedSectors
                ? t('መረጃ ያላቸው ብቻ', 'Populated Only')
                : t('ሁሉንም ዘርፎች አሳይ', 'Showing All Sectors')}
            </button>

            <div className="inline-flex border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setAllCollapsed(false)}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer border-r border-slate-200"
              >
                {t('ሁሉንም ዘርጋ', 'Expand All')}
              </button>
              <button
                type="button"
                onClick={() => setAllCollapsed(true)}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
              >
                {t('ሰብስብ', 'Collapse')}
              </button>
            </div>
          </div>
        </div>

        {/* Individual Sector Blocks */}
        {filteredSectorDetails.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
            {t('ለተመረጠው ማጣሪያ የተገኘ ዘርፍ የለም።', 'No sectors matched the current filter.')}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSectorDetails.map((block, sectorIdx) => {
              const { row, plans, activities, finances, submissions, missionaryReportsCount, hasAnyRecords } = block;
              const isCollapsed =
                collapsedUnits[row.unitId] !== undefined ? collapsedUnits[row.unitId] : false;

              return (
                <article
                  key={row.unitId}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                >
                  {/* Sector Named Header */}
                  <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleSectorCollapse(row.unitId, isCollapsed)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer print:hidden shrink-0"
                        aria-label={t('ዝርዝር ክፈት/ዝጋ', 'Toggle sector details')}
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-extrabold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                            {sectorIdx + 1}. {row.code}
                          </span>
                          <h5 className="text-sm sm:text-base font-extrabold text-slate-900">
                            {lang === 'en' ? row.nameEn : row.nameAm}
                          </h5>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
                          {t('አባላት/ተማሪዎች፦', 'Members/Students:')} {row.membersCount.toLocaleString()} ·{' '}
                          {t('መሪዎች፦', 'Leaders:')} {row.leadersCount.toLocaleString()} ·{' '}
                          {t('የቀረቡ ሪፖርቶች፦', 'Submissions:')} {row.submissionsCount}
                          {row.unitId === 'evangelism' && missionaryReportsCount > 0
                            ? ` · ${t('የሚሽነሪ ሪፖርቶች፦', 'Missionary Reports:')} ${missionaryReportsCount}`
                            : ''}
                        </div>
                      </div>
                    </div>

                    {/* Sector Subtotals Bar (Tabular Numerals) */}
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
                      <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 tabular-nums">
                        <span className="text-slate-500 font-semibold">{t('ክንውን:', 'Work:')} </span>
                        <span className="font-extrabold text-blue-900">
                          {row.planDone.toLocaleString()}/{row.planTarget.toLocaleString()} ({row.executionPct}%)
                        </span>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 tabular-nums">
                        <span className="text-slate-500 font-semibold">{t('ተግባራት:', 'Activities:')} </span>
                        <span className="font-extrabold text-slate-900">
                          {row.activitiesCompleted}/{row.activitiesCount}
                        </span>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 tabular-nums">
                        <span className="text-slate-500 font-semibold">{t('ገቢ:', 'Income:')} </span>
                        <span className="font-extrabold text-emerald-700">
                          {row.income.toLocaleString()} {t('ብር', 'ETB')}
                        </span>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 tabular-nums">
                        <span className="text-slate-500 font-semibold">{t('ወጪ:', 'Expense:')} </span>
                        <span className="font-extrabold text-rose-700">
                          {row.expense.toLocaleString()} {t('ብር', 'ETB')}
                        </span>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 tabular-nums">
                        <span className="text-slate-500 font-semibold">{t('ቀሪ:', 'Balance:')} </span>
                        <span
                          className={`font-extrabold ${
                            row.balance >= 0 ? 'text-slate-900' : 'text-rose-800'
                          }`}
                        >
                          {row.balance.toLocaleString()} {t('ብር', 'ETB')}
                        </span>
                      </div>

                      {onSelectUnit && (!canNavigateToUnit || canNavigateToUnit(row.unitId)) && (
                        <button
                          type="button"
                          onClick={() => onSelectUnit(row.unitId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-900 text-white text-[11px] font-bold transition cursor-pointer print:hidden whitespace-nowrap shrink-0"
                        >
                          <span>{t('ወደ ገጹ', 'Open')}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Sector Detailed Items */}
                  {!isCollapsed && (
                    <div className="p-4 sm:p-5 space-y-5">
                      {!hasAnyRecords ? (
                        <p className="text-xs text-slate-400 italic">
                          {t(
                            'ለተመረጠው የሪፖርት ጊዜ በዚህ ዘርፍ ስም የተመዘገበ የስራ ክንውን፣ ተግባር ወይም የገቢ/ወጪ መረጃ የለም።',
                            'No work execution plans, activities, or income/expense entries recorded under this sector for the selected timeframe.'
                          )}
                        </p>
                      ) : (
                        <>
                          {/* 1. Work Execution Plans */}
                          {plans.length > 0 && (
                            <div className="space-y-2">
                              <h6 className="text-xs font-extrabold text-blue-900 flex items-center gap-1.5">
                                <Target className="w-3.5 h-3.5" />
                                <span>
                                  {t(
                                    `ሀ) የስራ ክንውን (ዕቅድ እና አፈጻጸም — ${plans.length})`,
                                    `A) Work Execution Plans (${plans.length})`
                                  )}
                                </span>
                              </h6>
                              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                      <th className="py-2 px-3 text-left">{t('የታቀደ ተግባር', 'Planned Task')}</th>
                                      <th className="py-2 px-3 text-left">{t('መለኪያ', 'Unit')}</th>
                                      <th className="py-2 px-3 text-right">{t('ዒላማ', 'Target')}</th>
                                      <th className="py-2 px-3 text-right">{t('ክንውን', 'Done')}</th>
                                      <th className="py-2 px-3 text-right">%</th>
                                      <th className="py-2 px-3 text-left">{t('ኃላፊ / ቻፕል', 'Owner / Chapel')}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {plans.map((p) => (
                                      <tr key={p.id} className="hover:bg-slate-50/70">
                                        <td className="py-2 px-3 text-slate-900 font-medium">{p.task}</td>
                                        <td className="py-2 px-3 text-slate-600">{p.unit}</td>
                                        <td className="py-2 px-3 text-right tabular-nums">{p.target.toLocaleString()}</td>
                                        <td className="py-2 px-3 text-right tabular-nums font-bold text-slate-900">
                                          {p.done.toLocaleString()}
                                        </td>
                                        <td
                                          className={`py-2 px-3 text-right tabular-nums font-extrabold ${
                                            p.pct >= 75
                                              ? 'text-emerald-700'
                                              : p.pct >= 40
                                              ? 'text-amber-700'
                                              : 'text-slate-600'
                                          }`}
                                        >
                                          {p.pct}%
                                        </td>
                                        <td className="py-2 px-3 text-slate-600">
                                          {p.chapelName ? `${p.chapelName}${p.role ? ` · ${p.role}` : ''}` : p.role || '—'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {/* 2. Performed Activities */}
                          {activities.length > 0 && (
                            <div className="space-y-2">
                              <h6 className="text-xs font-extrabold text-indigo-900 flex items-center gap-1.5">
                                <Activity className="w-3.5 h-3.5" />
                                <span>
                                  {t(
                                    `ለ) የተከናወኑ ተግባራት (${activities.length})`,
                                    `B) Performed Activities (${activities.length})`
                                  )}
                                </span>
                              </h6>
                              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                      <th className="py-2 px-3 text-left">{t('ቀን', 'Date')}</th>
                                      <th className="py-2 px-3 text-left">{t('ርዕስ እና ማብራሪያ', 'Activity & Summary')}</th>
                                      <th className="py-2 px-3 text-left">{t('ምድብ / ቦታ', 'Category / Location')}</th>
                                      <th className="py-2 px-3 text-right">{t('ተሳታፊዎች', 'Participants')}</th>
                                      <th className="py-2 px-3 text-left">{t('ሁኔታ', 'Status')}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {activities.map((a) => (
                                      <tr key={a.id} className="hover:bg-slate-50/70">
                                        <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                                          <DualDateBadge value={a.date} mode="inline" />
                                        </td>
                                        <td className="py-2 px-3 text-slate-900">
                                          <div className="font-bold">{a.title}</div>
                                          {a.summary && (
                                            <div className="text-[11px] text-slate-500 mt-0.5">{a.summary}</div>
                                          )}
                                        </td>
                                        <td className="py-2 px-3 text-slate-600">
                                          {a.category}
                                          {a.locationOrGroup ? ` · ${a.locationOrGroup}` : ''}
                                        </td>
                                        <td className="py-2 px-3 text-right tabular-nums">
                                          {a.participantsCount > 0 ? a.participantsCount.toLocaleString() : '—'}
                                        </td>
                                        <td className="py-2 px-3 font-bold text-slate-800 whitespace-nowrap">{a.status}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {/* 3. Sector Income & Expense */}
                          {finances.length > 0 && (
                            <div className="space-y-2">
                              <h6 className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                                <Wallet className="w-3.5 h-3.5" />
                                <span>
                                  {t(
                                    `ሐ) የዘርፉ ገቢ እና ወጪ ዝርዝር (${finances.length})`,
                                    `C) Sector Income & Expense (${finances.length})`
                                  )}
                                </span>
                              </h6>
                              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                      <th className="py-2 px-3 text-left">{t('ቀን', 'Date')}</th>
                                      <th className="py-2 px-3 text-left">{t('ዓይነት', 'Type')}</th>
                                      <th className="py-2 px-3 text-left">{t('የሂሳብ ምድብ', 'Category')}</th>
                                      <th className="py-2 px-3 text-left">{t('መግለጫ', 'Description')}</th>
                                      <th className="py-2 px-3 text-left">{t('ደረሰኝ', 'Ref')}</th>
                                      <th className="py-2 px-3 text-right">{t('መጠን (ብር)', 'Amount (ETB)')}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {finances.map((f) => (
                                      <tr key={f.id} className="hover:bg-slate-50/70">
                                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                          {f.date.includes('-') ? <DualDateBadge value={f.date} mode="inline" /> : f.date}
                                        </td>
                                        <td
                                          className={`py-2 px-3 font-extrabold ${
                                            f.type === 'ገቢ' ? 'text-emerald-700' : 'text-rose-700'
                                          }`}
                                        >
                                          {f.type}
                                        </td>
                                        <td className="py-2 px-3 text-slate-800 font-semibold">{f.category}</td>
                                        <td className="py-2 px-3 text-slate-600">{f.description}</td>
                                        <td className="py-2 px-3 font-mono text-slate-500">{f.receiptOrRef || '—'}</td>
                                        <td
                                          className={`py-2 px-3 text-right tabular-nums font-extrabold ${
                                            f.type === 'ገቢ' ? 'text-emerald-800' : 'text-rose-800'
                                          }`}
                                        >
                                          {f.type === 'ወጪ' ? '−' : '+'}
                                          {f.amount.toLocaleString()}
                                        </td>
                                      </tr>
                                    ))}
                                    <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-slate-900">
                                      <td colSpan={5} className="py-2 px-3 text-right">
                                        {t('የዘርፉ ድምር፦', 'Sector Subtotal:')}{' '}
                                        <span className="text-emerald-700 tabular-nums">
                                          {t('ገቢ', 'In')} {row.income.toLocaleString()}
                                        </span>{' '}
                                        ·{' '}
                                        <span className="text-rose-700 tabular-nums">
                                          {t('ወጪ', 'Out')} {row.expense.toLocaleString()}
                                        </span>
                                      </td>
                                      <td
                                        className={`py-2 px-3 text-right tabular-nums ${
                                          row.balance >= 0 ? 'text-blue-900' : 'text-rose-800'
                                        }`}
                                      >
                                        {t('ቀሪ', 'Net')}: {row.balance.toLocaleString()}
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {/* 4. Sector Submissions */}
                          {submissions.length > 0 && (
                            <div className="space-y-2">
                              <h6 className="text-xs font-extrabold text-amber-800 flex items-center gap-1.5">
                                <ClipboardList className="w-3.5 h-3.5" />
                                <span>
                                  {t(
                                    `መ) በዘርፉ የቀረቡ ሪፖርቶች እና ዕቅዶች (${submissions.length})`,
                                    `D) Reports & Plans Submitted by Sector (${submissions.length})`
                                  )}
                                </span>
                              </h6>
                              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                      <th className="py-2 px-3 text-left">{t('ቀን', 'Date')}</th>
                                      <th className="py-2 px-3 text-left">{t('ላኪ / ቻፕል', 'Sender / Chapel')}</th>
                                      <th className="py-2 px-3 text-left">{t('ርዕስ', 'Title')}</th>
                                      <th className="py-2 px-3 text-left">{t('ጊዜ', 'Period')}</th>
                                      <th className="py-2 px-3 text-left">{t('ሁኔታ', 'Status')}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {submissions.map((s) => (
                                      <tr key={s.id}>
                                        <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                                          <DualDateBadge value={s.submittedAt} mode="inline" />
                                        </td>
                                        <td className="py-2 px-3 font-semibold text-slate-800">
                                          {s.senderChapel || s.senderUnitName}
                                        </td>
                                        <td className="py-2 px-3 text-slate-900 font-medium">{s.title}</td>
                                        <td className="py-2 px-3 text-slate-600">{s.period || s.year}</td>
                                        <td className="py-2 px-3 font-bold text-blue-900">{s.status}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* =================================================================== */}
      {/* PART 2: OVERALL CHURCH GRAND SUMMARY & TOTALS (FOLLOWING SECTORS)   */}
      {/* =================================================================== */}
      <section id="overall-church-summary-section" className="space-y-5 pt-2">
        <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800">
          <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            <span>{t('ክፍል 2 — ሙሉ የቤተ ክርስቲያን በአጠቃላይ', 'Part 2 — Overall Church-Wide Grand Totals')}</span>
          </div>
          <h4 className="text-base sm:text-lg font-extrabold text-white mt-1">
            {t(
              'ሙሉ የቤተ ክርስቲያን አጠቃላይ የስራ ክንውን፣ ገቢ፣ ወጪ፣ አባላት እና 10ሩ ቻፕሎች ጠቅላላ ድምር',
              'Full Church Consolidated Summary Across All 19 Sectors & All 10 Chapels'
            )}
          </h4>
          <p className="text-xs text-slate-300 mt-0.5">
            {lang === 'en' ? report.periodLabelEn : report.periodLabelAm} ·{' '}
            {t('የሁሉም ዘርፎች እና ቻፕሎች ጠቅላላ ድምር', 'Combined Totals from Every Sector & Chapel')}
          </p>
        </div>

        {/* 4 Church-Wide Grand KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-blue-800" />
              <span>{t('ጠቅላላ የቤተ ክርስቲያን ስራ ክንውን', 'Overall Church Work Execution')}</span>
            </div>
            <div className="text-2xl font-extrabold text-blue-900 tabular-nums">
              {totals.overallExecutionPct}%
            </div>
            <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
              {t('ክንውን', 'Done')} {totals.totalPlanDone.toLocaleString()} / {t('ዒላማ', 'Target')}{' '}
              {totals.totalPlanTarget.toLocaleString()} ({totals.totalPlansCount} {t('ዕቅዶች', 'plans')})
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-emerald-700" />
              <span>{t('ጠቅላላ የቤተ ክርስቲያን ገቢ', 'Total Church Income')}</span>
            </div>
            <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
              {totals.totalCombinedIncome.toLocaleString()} {t('ብር', 'ETB')}
            </div>
            <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
              {t('መዝገብ', 'Ledger')} {totals.ledgerIncome.toLocaleString()} · {t('ተሳትፎ', 'Collections')}{' '}
              {(
                totals.evangelismCollections +
                totals.childrenEvangCollections +
                totals.compassionSupporterCollections
              ).toLocaleString()}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-rose-700" />
              <span>{t('ጠቅላላ ወጪ እና የተጣራ ቀሪ ሂሳብ', 'Total Church Expense & Net Balance')}</span>
            </div>
            <div className="text-2xl font-extrabold text-rose-700 tabular-nums">
              {totals.totalCombinedExpense.toLocaleString()} {t('ብር', 'ETB')}
            </div>
            <div
              className={`text-[11px] font-extrabold tabular-nums ${
                totals.netCombinedBalance >= 0 ? 'text-emerald-800' : 'text-rose-800'
              }`}
            >
              {t('የተጣራ ቀሪ ሂሳብ፦', 'Net Balance:')}{' '}
              {totals.netCombinedBalance.toLocaleString()} {t('ብር', 'ETB')}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-amber-700" />
              <span>{t('ጠቅላላ ተግባራት፣ አባላት እና ሪፖርቶች', 'Total Activities, Members & Reports')}</span>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {totals.completedActivities}/{totals.totalActivities}{' '}
              <span className="text-sm font-bold text-slate-500">{t('ተግባራት', 'activities')}</span>
            </div>
            <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
              {totals.totalChurchMembers.toLocaleString()} {t('አባላት', 'members')} ·{' '}
              {totals.totalChurchChildren.toLocaleString()} {t('ልጆች', 'children')} ·{' '}
              {totals.totalSundayStudents.toLocaleString()} {t('ሰንበት ተማሪ', 'Sunday sch.')} ·{' '}
              {totals.totalSubmissions} {t('ሪፖርቶች', 'reports')}
            </div>
          </div>
        </div>

        {/* Charts */}
        {(executionChartData.length > 0 || financeChartData.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <h5 className="text-sm font-extrabold text-slate-900 mb-3">
                {t('የዘርፎች የስራ ክንውን ንጽጽር (ዒላማ vs ክንውን)', 'Sectors Work Execution Comparison (Target vs Done)')}
              </h5>
              {executionChartData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                  {t('ለተመረጠው ጊዜ የዕቅድ መረጃ የለም', 'No plan targets for selected period')}
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={executionChartData} margin={{ top: 8, right: 12, left: 0, bottom: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#334155' }} interval={0} angle={-12} textAnchor="end" height={48} />
                      <YAxis tick={{ fontSize: 10, fill: '#475569' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="ዒላማ" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="ክንውን" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <h5 className="text-sm font-extrabold text-slate-900 mb-3">
                {t('የዘርፎች ገቢ እና ወጪ ንጽጽር (በብር)', 'Sectors Income vs Expense Comparison (ETB)')}
              </h5>
              {financeChartData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                  {t('ለተመረጠው ጊዜ የገቢ/ወጪ መረጃ የለም', 'No finance records for selected period')}
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={financeChartData} margin={{ top: 8, right: 12, left: 0, bottom: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#334155' }} interval={0} angle={-12} textAnchor="end" height={48} />
                      <YAxis tick={{ fontSize: 10, fill: '#475569' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="ገቢ" fill="#047857" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="ወጪ" fill="#be123c" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Grand Summary Table 1: All 19 Sectors Comparative Grand Total */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h5 className="text-sm font-extrabold text-slate-900">
              {t('ሀ) የሁሉም 19 ዘርፎች አጠቃላይ ማጠቃለያ እና የቤተ ክርስቲያን ጠቅላላ ድምር', 'A) All 19 Sectors Overall Summary & Church Grand Total')}
            </h5>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-3 text-left">{t('መለያ', 'Code')}</th>
                  <th className="py-2.5 px-3 text-left">{t('የዘርፍ / መምሪያ ስም', 'Sector / Department')}</th>
                  <th className="py-2.5 px-3 text-right">{t('አባላት', 'Members')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ዒላማ', 'Target')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ክንውን', 'Done')}</th>
                  <th className="py-2.5 px-3 text-right">%</th>
                  <th className="py-2.5 px-3 text-right">{t('ተግባራት', 'Activities')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ገቢ (ብር)', 'Income')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ወጪ (ብር)', 'Expense')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ቀሪ ሂሳብ', 'Balance')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.sectorRows.map((s) => (
                  <tr key={s.unitId} className="hover:bg-slate-50/80">
                    <td className="py-2 px-3 font-mono font-bold text-slate-500">{s.code}</td>
                    <td className="py-2 px-3 font-bold text-slate-900">
                      {lang === 'en' ? s.nameEn : s.nameAm}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums text-slate-700">
                      {s.membersCount.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums text-slate-700">
                      {s.planTarget.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-slate-900">
                      {s.planDone.toLocaleString()}
                    </td>
                    <td
                      className={`py-2 px-3 text-right tabular-nums font-extrabold ${
                        s.executionPct >= 75
                          ? 'text-emerald-700'
                          : s.executionPct >= 40
                          ? 'text-amber-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {s.executionPct}%
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums text-slate-700">
                      {s.activitiesCompleted}/{s.activitiesCount}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-emerald-700">
                      {s.income.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-rose-700">
                      {s.expense.toLocaleString()}
                    </td>
                    <td
                      className={`py-2 px-3 text-right tabular-nums font-extrabold ${
                        s.balance >= 0 ? 'text-slate-900' : 'text-rose-800'
                      }`}
                    >
                      {s.balance.toLocaleString()}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-100 font-extrabold text-slate-900 border-t-2 border-slate-300">
                  <td colSpan={2} className="py-3 px-3">
                    {t('ሙሉ የቤተ ክርስቲያን ጠቅላላ ድምር (Grand Total)', 'Full Church Grand Total')}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.totalMembersInUnits.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.totalPlanTarget.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.totalPlanDone.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-blue-900">
                    {totals.overallExecutionPct}%
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.completedActivities}/{totals.totalActivities}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-emerald-800">
                    {totals.totalCombinedIncome.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-rose-800">
                    {totals.totalCombinedExpense.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {totals.netCombinedBalance.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Grand Summary Table 2: All 10 Chapels Overall Breakdown */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h5 className="text-sm font-extrabold text-slate-900">
              {t('ለ) የ10ሩ ቻፕሎች አባላት፣ ስራ ክንውን እና ተሳትፎ አጠቃላይ ድምር', 'B) All 10 Chapels Members, Execution & Collections Total')}
            </h5>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-3 text-center">#</th>
                  <th className="py-2.5 px-3 text-left">{t('ቻፕል', 'Chapel')}</th>
                  <th className="py-2.5 px-3 text-right">{t('የቤ/ክ አባላት', 'Church Members')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ልጆች (0–14)', 'Children')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ሰንበት ተማሪዎች', 'Sunday School')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ዒላማ', 'Target')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ክንውን (%)', 'Executed (%)')}</th>
                  <th className="py-2.5 px-3 text-right">{t('የወንጌል ተሳትፎ (ብር)', 'Evangelism (ETB)')}</th>
                  <th className="py-2.5 px-3 text-right">{t('የልጆች ገቢ (ብር)', 'Children (ETB)')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.chapelRows.map((c, idx) => (
                  <tr key={c.chapelName} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 text-center text-slate-500 font-bold">{idx + 1}</td>
                    <td className="py-2 px-3 font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Church className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{c.chapelName}</span>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">{c.churchMembersCount.toLocaleString()}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{c.churchChildrenCount.toLocaleString()}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{c.sundayStudentsCount.toLocaleString()}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{c.planTarget.toLocaleString()}</td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-blue-900">
                      {c.planDone.toLocaleString()} ({c.executionPct}%)
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-emerald-700">
                      {c.evangelismCollection.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-blue-800">
                      {c.childrenCollection.toLocaleString()}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-100 font-extrabold text-slate-900 border-t-2 border-slate-300">
                  <td colSpan={2} className="py-3 px-3">
                    {t('የ10ሩ ቻፕሎች ጠቅላላ ድምር', 'All 10 Chapels Total')}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{chapelTotals.members.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{chapelTotals.children.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{chapelTotals.sunday.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{chapelTotals.target.toLocaleString()}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-blue-900">
                    {chapelTotals.done.toLocaleString()} (
                    {chapelTotals.target > 0 ? Math.round((chapelTotals.done / chapelTotals.target) * 100) : 0}%)
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-emerald-800">
                    {chapelTotals.evang.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-blue-900">
                    {chapelTotals.chEvg.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
