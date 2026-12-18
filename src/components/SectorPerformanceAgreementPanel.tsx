import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Link2,
  Lock,
  Printer,
  RotateCcw,
  Search,
  Target,
  User,
  UserCheck,
  Users
} from 'lucide-react';
import {
  AnnualPlanItem,
  ChurchHRRecord,
  DepartmentWorkspaceData,
  OrgUnitId,
  SectorPerformanceAgreementData,
  SectorPerformanceAgreementSignOff
} from '../types';
import { getOrgUnitById } from '../constants/churchStructure';
import { getHRDepartments, getHRRoleTitles } from '../utils/hrMemberMatcher';
import { AgreementPeriodKey } from '../utils/chapelPerformanceAgreement';
import {
  SECTOR_AGREEMENT_FORM_TITLE,
  buildSectorAgreementRows,
  computeSectorAgreementSummary,
  ensureSectorAgreementData,
  exportAllSectorsPerformanceExcel,
  exportSectorPerformanceAgreementExcel,
  findSectorCoordinatorHRRecords,
  getAgreementEligibleSectorUnits,
  isSectorEligibleForAgreement,
  resolveSectorPlansForYear
} from '../utils/sectorPerformanceAgreement';
import { useLanguage } from '../context/LanguageContext';
import { ExportPhotoButton } from './ExportPhotoButton';
import {
  GridDirection,
  SpreadsheetCellInput,
  TableDirectionalPad,
  navigateGridCell
} from './SpreadsheetGridTools';

export type SectorAgreementViewMode =
  | 'sector_scoped'
  | 'spiritual_council'
  | 'admin_finance'
  | 'elders_council';

interface SectorPerformanceAgreementPanelProps {
  mode: SectorAgreementViewMode;
  unitId?: OrgUnitId;
  currentYear: string;
  departmentDataMap: { [unitId: string]: DepartmentWorkspaceData };
  childrenPlans?: AnnualPlanItem[];
  onUpdateDepartmentData?: (
    unitId: OrgUnitId,
    updater: (prev: DepartmentWorkspaceData) => DepartmentWorkspaceData
  ) => void;
  onGoToUnitPlans?: (targetUnitId: OrgUnitId) => void;
  onNavigateToUnit?: (targetUnitId: OrgUnitId) => void;
}

const PERIOD_OPTIONS: { id: AgreementPeriodKey; am: string; en: string }[] = [
  { id: 'year', am: 'ሙሉ ዓመት', en: 'Full Year' },
  { id: 'h1', am: '1ኛ ግማሽ (ሐምሌ–ታኅሣሥ)', en: 'H1 (Jul–Dec)' },
  { id: 'h2', am: '2ኛ ግማሽ (ጥር–ሰኔ)', en: 'H2 (Jan–Jun)' },
  { id: 'q1', am: '1ኛ ሩብ (ሐምሌ–መስከረም)', en: 'Q1' },
  { id: 'q2', am: '2ኛ ሩብ (ጥቅምት–ታኅሣሥ)', en: 'Q2' },
  { id: 'q3', am: '3ኛ ሩብ (ጥር–መጋቢት)', en: 'Q3' },
  { id: 'q4', am: '4ኛ ሩብ (ሚያዝያ–ሰኔ)', en: 'Q4' }
];

const pctBadgeClass = (pct: number | null): string => {
  if (pct === null) return 'bg-slate-100 text-slate-500 border-slate-200';
  if (pct >= 100) return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (pct >= 50) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
};

export const SectorPerformanceAgreementPanel: React.FC<
  SectorPerformanceAgreementPanelProps
> = ({
  mode,
  unitId,
  currentYear,
  departmentDataMap,
  childrenPlans = [],
  onUpdateDepartmentData,
  onGoToUnitPlans,
  onNavigateToUnit
}) => {
  const { t, unitName: getUnitLabel } = useLanguage();
  const exportRootRef = useRef<HTMLDivElement | null>(null);
  const chartExportRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  const handleGridNavigate = useCallback(
    (dir: GridDirection, row: number, col: number) => {
      navigateGridCell(tableScrollRef.current, dir, row, col);
    },
    []
  );

  const eligibleSectorUnits = useMemo(
    () => getAgreementEligibleSectorUnits(departmentDataMap),
    [departmentDataMap]
  );

  const isScoped = mode === 'sector_scoped';
  const [selectedUnitId, setSelectedUnitId] = useState<OrgUnitId>(
    unitId || eligibleSectorUnits[0]?.id || 'spiritual_council'
  );
  const [viewLayout, setViewLayout] = useState<'overview' | 'single'>(
    isScoped ? 'single' : 'overview'
  );
  const [period, setPeriod] = useState<AgreementPeriodKey>('year');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmResetGoalsOpen, setConfirmResetGoalsOpen] = useState(false);

  const effectiveSelectedUnitId: OrgUnitId = useMemo(() => {
    if (eligibleSectorUnits.some((u) => u.id === selectedUnitId)) {
      return selectedUnitId;
    }
    return eligibleSectorUnits[0]?.id || selectedUnitId;
  }, [eligibleSectorUnits, selectedUnitId]);

  const activeUnitId: OrgUnitId = isScoped && unitId ? unitId : effectiveSelectedUnitId;
  const activeUnit = getOrgUnitById(activeUnitId);
  const activeUnitLabel = getUnitLabel(
    activeUnitId,
    activeUnit?.name || activeUnitId
  );

  // Only Admin & Finance and Spiritual Sector can edit custom goal overrides, remarks & sign-offs;
  // all sectors' Plan & Execution numbers calculate automatically from their Plans & Execution.
  const canEdit =
    Boolean(onUpdateDepartmentData) &&
    (mode === 'admin_finance' ||
      mode === 'spiritual_council' ||
      (isScoped &&
        (activeUnitId === 'admin_finance' || activeUnitId === 'spiritual_council')));

  const rawHrRecords = departmentDataMap.admin_finance?.hrRecords;
  const hrRecords: ChurchHRRecord[] = useMemo(
    () => rawHrRecords || [],
    [rawHrRecords]
  );

  // Consolidated summaries strictly for sectors with an assigned Evangelist or Pastor
  const allSectorSummaries = useMemo(() => {
    if (isScoped || viewLayout !== 'overview') return [];
    return eligibleSectorUnits.map((u) => {
      const ws = departmentDataMap[u.id];
      const unitPlans = resolveSectorPlansForYear(
        u.id,
        departmentDataMap,
        childrenPlans,
        currentYear
      );
      const data = ensureSectorAgreementData(
        ws?.sectorPerformanceAgreements?.[currentYear],
        u.id,
        currentYear,
        hrRecords,
        ws?.leaders || []
      );
      const summary = computeSectorAgreementSummary({
        unitId: u.id,
        year: currentYear,
        unitPlans,
        agreementData: data
      });
      const { matchedForSector } = findSectorCoordinatorHRRecords(
        u.id,
        hrRecords,
        ws?.leaders || []
      );
      const linkedHr =
        (data.signOff.leaderHrId !== undefined
          ? hrRecords.find((r) => r.id === data.signOff.leaderHrId)
          : undefined) || matchedForSector[0];
      return {
        unit: u,
        label: getUnitLabel(u.id, u.name),
        data,
        summary,
        linkedHr
      };
    });
  }, [
    isScoped,
    viewLayout,
    eligibleSectorUnits,
    departmentDataMap,
    childrenPlans,
    currentYear,
    hrRecords,
    getUnitLabel
  ]);

  const consolidatedKpis = useMemo(() => {
    if (allSectorSummaries.length === 0) {
      return {
        sectorsWithPlans: 0,
        avgAnnual: 0,
        avgH1: 0,
        avgH2: 0,
        fullySigned: 0
      };
    }
    const withPlans = allSectorSummaries.filter((s) => s.summary.planCount > 0);
    const divisor = withPlans.length || 1;
    return {
      sectorsWithPlans: withPlans.length,
      avgAnnual: Math.round(
        withPlans.reduce((sum, s) => sum + s.summary.annualAvgPct, 0) / divisor
      ),
      avgH1: Math.round(
        withPlans.reduce((sum, s) => sum + s.summary.h1AvgPct, 0) / divisor
      ),
      avgH2: Math.round(
        withPlans.reduce((sum, s) => sum + s.summary.h2AvgPct, 0) / divisor
      ),
      fullySigned: allSectorSummaries.filter((s) => s.summary.signOffCount === 3)
        .length
    };
  }, [allSectorSummaries]);

  const chartData = useMemo(() => {
    return allSectorSummaries
      .filter((s) => s.summary.planCount > 0)
      .map((s) => ({
        unitId: s.unit.id,
        name: s.label.length > 18 ? `${s.label.slice(0, 17)}…` : s.label,
        fullName: s.label,
        annual: s.summary.annualAvgPct,
        h1: s.summary.h1AvgPct,
        h2: s.summary.h2AvgPct,
        q1: s.summary.q1AvgPct,
        q2: s.summary.q2AvgPct,
        q3: s.summary.q3AvgPct,
        q4: s.summary.q4AvgPct
      }));
  }, [allSectorSummaries]);

  // Active single-sector computed state
  const activeWs = departmentDataMap[activeUnitId];
  const activeLeaders = useMemo(() => activeWs?.leaders || [], [activeWs?.leaders]);

  const activeAgreementData: SectorPerformanceAgreementData = useMemo(
    () =>
      ensureSectorAgreementData(
        activeWs?.sectorPerformanceAgreements?.[currentYear],
        activeUnitId,
        currentYear,
        hrRecords,
        activeLeaders
      ),
    [
      activeWs?.sectorPerformanceAgreements,
      activeUnitId,
      currentYear,
      hrRecords,
      activeLeaders
    ]
  );

  const activeUnitPlans = useMemo(
    () =>
      resolveSectorPlansForYear(
        activeUnitId,
        departmentDataMap,
        childrenPlans,
        currentYear
      ),
    [activeUnitId, departmentDataMap, childrenPlans, currentYear]
  );

  const computedRows = useMemo(
    () => buildSectorAgreementRows(activeUnitPlans, activeAgreementData),
    [activeUnitPlans, activeAgreementData]
  );

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return computedRows;
    return computedRows.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.task.toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q) ||
        r.unit.toLowerCase().includes(q)
    );
  }, [computedRows, searchQuery]);

  const activeSummary = useMemo(
    () =>
      computeSectorAgreementSummary({
        unitId: activeUnitId,
        year: currentYear,
        unitPlans: activeUnitPlans,
        agreementData: activeAgreementData
      }),
    [activeUnitId, currentYear, activeUnitPlans, activeAgreementData]
  );

  const { matchedForSector, allCandidates, fallbackLeaderName, fallbackLeaderRole } =
    useMemo(
      () => findSectorCoordinatorHRRecords(activeUnitId, hrRecords, activeLeaders),
      [activeUnitId, hrRecords, activeLeaders]
    );

  const activeLinkedHr = useMemo(() => {
    if (activeAgreementData.signOff.leaderHrId !== undefined) {
      return hrRecords.find((r) => r.id === activeAgreementData.signOff.leaderHrId);
    }
    return matchedForSector[0];
  }, [activeAgreementData.signOff.leaderHrId, hrRecords, matchedForSector]);

  const customGoalCount = useMemo(
    () => computedRows.filter((r) => r.isCustomGoal).length,
    [computedRows]
  );

  const persistAgreement = (
    targetUnitId: OrgUnitId,
    nextData: SectorPerformanceAgreementData
  ) => {
    if (!canEdit || !onUpdateDepartmentData) return;
    onUpdateDepartmentData(targetUnitId, (prev) => ({
      ...prev,
      sectorPerformanceAgreements: {
        ...(prev.sectorPerformanceAgreements || {}),
        [currentYear]: {
          ...nextData,
          year: currentYear,
          unitId: targetUnitId,
          updatedAt: new Date().toISOString()
        }
      }
    }));
  };

  const handleGoalOverrideChange = (planIdStr: string, val: string) => {
    const nextOverrides = { ...(activeAgreementData.rowGoalOverrides || {}) };
    if (!val.trim()) {
      delete nextOverrides[planIdStr];
    } else {
      nextOverrides[planIdStr] = val;
    }
    persistAgreement(activeUnitId, {
      ...activeAgreementData,
      rowGoalOverrides: nextOverrides
    });
  };

  const handleRemarkChange = (planIdStr: string, val: string) => {
    const nextRemarks = { ...(activeAgreementData.rowRemarks || {}) };
    if (!val.trim()) {
      delete nextRemarks[planIdStr];
    } else {
      nextRemarks[planIdStr] = val;
    }
    persistAgreement(activeUnitId, {
      ...activeAgreementData,
      rowRemarks: nextRemarks
    });
  };

  const handleSignOffChange = (patch: Partial<SectorPerformanceAgreementSignOff>) => {
    persistAgreement(activeUnitId, {
      ...activeAgreementData,
      signOff: {
        ...activeAgreementData.signOff,
        ...patch
      }
    });
  };

  const handleSelectLinkedHRServant = (hrIdStr: string) => {
    if (!hrIdStr) {
      handleSignOffChange({ leaderHrId: undefined });
      return;
    }
    const idNum = Number(hrIdStr);
    const chosen = hrRecords.find((r) => r.id === idNum);
    if (!chosen) return;
    handleSignOffChange({
      leaderHrId: chosen.id,
      leaderName: chosen.name
    });
  };

  const handleResetGoalOverrides = () => {
    persistAgreement(activeUnitId, {
      ...activeAgreementData,
      rowGoalOverrides: {}
    });
    setConfirmResetGoalsOpen(false);
  };

  return (
    <div ref={exportRootRef} className="space-y-5">
      {/* Header Toolbar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2 min-w-0">
            <Award className="w-5 h-5 text-amber-700 shrink-0" />
            <span>
              {isScoped || viewLayout === 'single'
                ? `${activeUnitLabel} — ${SECTOR_AGREEMENT_FORM_TITLE}`
                : SECTOR_AGREEMENT_FORM_TITLE}
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-slate-600 whitespace-nowrap shrink-0">
            <span className="text-amber-800 font-extrabold">
              {t(`የ${currentYear} ዓ.ም ግብ ስምምነት`, `${currentYear} Agreement`)}
            </span>
            {!isScoped && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-sky-900">
                  {t(`${eligibleSectorUnits.length} ዘርፎች`, `${eligibleSectorUnits.length} Sectors`)}
                </span>
              </>
            )}
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-emerald-800">
              {t('ራስ-ሰር ከዕቅድና ክንውን', 'Auto-Synced')}
            </span>
            {!canEdit && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-slate-500">{t('ማየት ብቻ', 'View Only')}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <p className="text-xs text-slate-600 leading-relaxed">
            {t(
              'የእያንዳንዱ ዘርፍ የግብ ስምምነት ከዘርፉ የዓመት ዕቅድና ክንውን በራስ-ሰር ይመነጫል፤ አፈጻጸሙ ከተቀመጠው ግብ በላይ ከሆነ 100% ይያዛል፣ በከፊል ከተሰራ በተሰራው ልክ ከ100% ይሰላል።',
              'Automatically built from each sector’s own Plan & Execution; goals met or exceeded cap at 100% and partial progress computes out of 100%.'
            )}
          </p>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 shrink-0 print:hidden">
            {!isScoped && (
              <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewLayout('overview')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    viewLayout === 'overview'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {t('የሁሉም ዘርፎች ማጠቃለያ', 'All Sectors Overview')}
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout('single')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    viewLayout === 'single'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {t('የአንድ ዘርፍ ቅጽ', 'Single Sector Sheet')}
                </button>
              </div>
            )}

            <ExportPhotoButton
              targetRef={exportRootRef}
              fileName={
                !isScoped && viewLayout === 'overview'
                  ? `የዘርፎች_ግብ_ስምምነት_ማጠቃለያ_${currentYear}`
                  : `የዘርፍ_ግብ_ስምምነት_${activeUnitLabel}_${currentYear}`
              }
              labelAm="በፎቶ አውርድ"
              labelEn="Save Photo"
              compact
            />

            <button
              type="button"
              onClick={() => {
                if (!isScoped && viewLayout === 'overview') {
                  exportAllSectorsPerformanceExcel({
                    year: currentYear,
                    summaries: allSectorSummaries.map((s) => s.summary)
                  });
                } else {
                  exportSectorPerformanceAgreementExcel({
                    unitLabel: activeUnitLabel,
                    year: currentYear,
                    period,
                    rows: computedRows,
                    agreementData: activeAgreementData
                  });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Excel አውርድ', 'Export Excel')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('አትም', 'Print')}</span>
            </button>
          </div>
        </div>

        {/* Access & Auto-Sync Info Strip */}
        {!canEdit ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                {t(
                  'ማየት ብቻ (Read-Only) — ግብ፣ አስተባባሪና ፊርማ ኤዲት የሚያደርጉት አስተዳደርና ፋይናንስ እና መንፈሳዊ ዘርፍ ብቻ ናቸው። ዕቅድና ክንውን ግን ከዘርፉ ዕቅድ ገጽ በራስ-ሰር ይመጣል።',
                  'View Only for Goal Overrides & Sign-Offs — Plans & Execution sync automatically from the sector’s Plans page.'
                )}
              </span>
            </div>
            {onGoToUnitPlans && (
              <button
                type="button"
                onClick={() => onGoToUnitPlans(activeUnitId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-900 hover:bg-amber-800 text-white text-[11px] font-bold cursor-pointer print:hidden"
              >
                <Target className="w-3 h-3" />
                <span>{t('ወደ ዘርፉ ዕቅድና ክንውን ሂድ', 'Open Sector Plans')}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              {t(
                'የዘርፉ ዓመታዊ ዕቅድ፣ ግማሽ ዓመት (H1/H2) እና ሩብ ዓመት (Q1–Q4) ከዘርፉ ዕቅድና ክንውን በራስ-ሰር ይገባሉ፤ የዓመቱ ግብ ግን በልዩ ሁኔታ ካልተስተካከለ በስተቀር ከዓመታዊ ዕቅዱ ይወሰዳል።',
                'Plans and quarterly executions sync automatically from each sector’s Plan & Execution; annual goals default to annual plan unless overridden.'
              )}
            </span>
          </div>
        )}
      </section>

      {/* Consolidated Overview of All 17 Non-Chapel Sectors */}
      {!isScoped && viewLayout === 'overview' && (
        <div className="space-y-4">
          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">
                {t('ዕቅድ ያላቸው ዘርፎች', 'Sectors with Active Plans')}
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
                {consolidatedKpis.sectorsWithPlans} / {eligibleSectorUnits.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {t(`ሙሉ ፊርማ ያጠናቀቁ፦ ${consolidatedKpis.fullySigned}`, `Fully signed: ${consolidatedKpis.fullySigned}`)}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">
                {t('የዓመቱ አጠቃላይ አፈጻጸም', 'Annual Avg Achievement')}
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                {consolidatedKpis.avgAnnual}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {t('100% ጣሪያ የተጠበቀ', 'Capped at 100% per item')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">
                {t('የ1ኛ ግማሽ ዓመት አማካይ (H1)', 'H1 Average Execution')}
              </div>
              <div className="text-2xl font-extrabold text-blue-900 tabular-nums mt-1">
                {consolidatedKpis.avgH1}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {t('1ኛ + 2ኛ ሩብ ዓመት', 'Q1 + Q2 Combined')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-semibold text-slate-500">
                {t('የ2ኛ ግማሽ ዓመት አማካይ (H2)', 'H2 Average Execution')}
              </div>
              <div className="text-2xl font-extrabold text-indigo-800 tabular-nums mt-1">
                {consolidatedKpis.avgH2}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {t('3ኛ + 4ኛ ሩብ ዓመት', 'Q3 + Q4 Combined')}
              </div>
            </div>
          </section>

          {/* Recharts Comparison Chart */}
          {chartData.length > 0 && (
            <section
              ref={chartExportRef}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-900" />
                  <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    {t(
                      `የዘርፎች የ${currentYear} ዓ.ም ግብ ስምምነት አፈጻጸም ማወዳደሪያ (%)`,
                      `Sectors ${currentYear} Performance Agreement Comparison (%)`
                    )}
                  </h4>
                </div>
                <ExportPhotoButton
                  targetRef={chartExportRef}
                  fileName={`የዘርፎች_ግብ_ስምምነት_ግራፍ_${currentYear}`}
                  labelAm="ግራፉን በፎቶ አውርድ"
                  labelEn="Save Chart"
                />
              </div>
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 16, left: 0, bottom: 28 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#334155', fontWeight: 600 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      height={56}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      unit="%"
                    />
                    <Tooltip
                      formatter={(value) => [`${value ?? 0}%`, '']}
                      labelFormatter={(label, payload) =>
                        payload?.[0]?.payload?.fullName || String(label)
                      }
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px'
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                    <Bar
                      dataKey="annual"
                      name={t('የዓመቱ (%)', 'Annual %')}
                      fill="#047857"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="h1"
                      name={t('1ኛ ግማሽ (%)', 'H1 %')}
                      fill="#1e3a8a"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="h2"
                      name={t('2ኛ ግማሽ (%)', 'H2 %')}
                      fill="#4338ca"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Consolidated Table Across All 17 Non-Chapel Sectors */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {t(
                  `ወንጌላዊ እና መጋቢ የተመደቡባቸው ${eligibleSectorUnits.length} ዘርፎች የ${currentYear} ዓ.ም ግብ ስምምነት እና አፈጻጸም`,
                  `${eligibleSectorUnits.length} Evangelist & Pastor-Assigned Sectors ${currentYear} Performance Agreements`
                )}
              </h4>
              <span className="text-[11px] font-semibold text-slate-500">
                {canEdit
                  ? t(
                      'ዝርዝሩን ለማየት/ግብና ፊርማ ለማስገባት "ቅጹን ክፈት" ይጫኑ',
                      'Click "Open Form" to inspect, edit goals, or sign off'
                    )
                  : t('ዝርዝሩን ለማየት "ቅጹን እይ" ይጫኑ', 'Click "View Form" to inspect sector rows')}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-3 px-4 text-left">{t('ዘርፍ / ክፍል', 'Sector / Unit')}</th>
                    <th className="py-3 px-3 text-left">
                      {t('አስተባባሪ / ኃላፊ (HR)', 'Leader / Coordinator')}
                    </th>
                    <th className="py-3 px-2.5 text-center">{t('ተግባራት', 'Plans')}</th>
                    <th className="py-3 px-2.5 text-center bg-emerald-50/70 text-emerald-900">
                      {t('የዓመቱ %', 'Annual %')}
                    </th>
                    <th className="py-3 px-2.5 text-center bg-blue-50/70 text-blue-900">
                      {t('1ኛ ግማሽ', 'H1')}
                    </th>
                    <th className="py-3 px-2.5 text-center bg-indigo-50/70 text-indigo-900">
                      {t('2ኛ ግማሽ', 'H2')}
                    </th>
                    <th className="py-3 px-2.5 text-center">{t('1ኛ ሩብ', 'Q1')}</th>
                    <th className="py-3 px-2.5 text-center">{t('2ኛ ሩብ', 'Q2')}</th>
                    <th className="py-3 px-2.5 text-center">{t('3ኛ ሩብ', 'Q3')}</th>
                    <th className="py-3 px-2.5 text-center">{t('4ኛ ሩብ', 'Q4')}</th>
                    <th className="py-3 px-3 text-center">{t('ፊርማዎች', 'Sign-offs')}</th>
                    <th className="py-3 px-4 text-right print:hidden">{t('እርምጃ', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allSectorSummaries.map(({ unit, label, summary, linkedHr }) => {
                    const displayLeader = summary.leaderName || linkedHr?.name || '';
                    return (
                      <tr key={unit.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-extrabold text-slate-900">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700 tabular-nums">
                              {unit.code}
                            </span>
                            <span>{label}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {displayLeader ? (
                            <div className="flex items-center gap-2">
                              {linkedHr?.photoDataUrl ? (
                                <img
                                  src={linkedHr.photoDataUrl}
                                  alt={displayLeader}
                                  className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                                  <User className="w-3.5 h-3.5" />
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-slate-800 break-words leading-snug">
                                  {displayLeader}
                                </div>
                                {linkedHr && (
                                  <div className="text-[10px] text-slate-500 break-words leading-snug">
                                    {getHRRoleTitles(linkedHr).join(' · ') || linkedHr.roleTitle}
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              {t('አልተመደበም', 'Unassigned')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums font-bold text-slate-700">
                          {summary.planCount}
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums bg-emerald-50/40">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${pctBadgeClass(
                              summary.planCount > 0 ? summary.annualAvgPct : null
                            )}`}
                          >
                            {summary.planCount > 0 ? `${summary.annualAvgPct}%` : '—'}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums font-extrabold text-blue-900 bg-blue-50/40">
                          {summary.planCount > 0 ? `${summary.h1AvgPct}%` : '—'}
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums font-extrabold text-indigo-900 bg-indigo-50/40">
                          {summary.planCount > 0 ? `${summary.h2AvgPct}%` : '—'}
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums font-bold text-slate-700">
                          {summary.planCount > 0 ? `${summary.q1AvgPct}%` : '—'}
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums font-bold text-slate-700">
                          {summary.planCount > 0 ? `${summary.q2AvgPct}%` : '—'}
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums font-bold text-slate-700">
                          {summary.planCount > 0 ? `${summary.q3AvgPct}%` : '—'}
                        </td>
                        <td className="py-3 px-2.5 text-center tabular-nums font-bold text-slate-700">
                          {summary.planCount > 0 ? `${summary.q4AvgPct}%` : '—'}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold">
                            <span
                              title={t('የዘርፍ ኃላፊ', 'Sector Leader')}
                              className={`px-1.5 py-0.5 rounded border ${
                                summary.hasLeaderSigned
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-slate-50 text-slate-400 border-slate-200'
                              }`}
                            >
                              ዘር
                            </span>
                            <span
                              title={t('መንፈሳዊ ዘርፍ', 'Spiritual Sector')}
                              className={`px-1.5 py-0.5 rounded border ${
                                summary.hasSpiritualSigned
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : 'bg-slate-50 text-slate-400 border-slate-200'
                              }`}
                            >
                              መን
                            </span>
                            <span
                              title={t('አስተዳደር ዘርፍ', 'Admin Sector')}
                              className={`px-1.5 py-0.5 rounded border ${
                                summary.hasAdminSigned
                                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                                  : 'bg-slate-50 text-slate-400 border-slate-200'
                              }`}
                            >
                              አስ
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right print:hidden">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUnitId(unit.id);
                                setViewLayout('single');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {canEdit ? t('ቅጹን ክፈት', 'Open Form') : t('ቅጹን እይ', 'View Form')}
                            </button>
                            {onNavigateToUnit && (
                              <button
                                type="button"
                                onClick={() => onNavigateToUnit(unit.id)}
                                title={t('ወደ ዘርፉ ገጽ ሂድ', 'Open Sector Workspace')}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Single Sector Interactive Sheet */}
      {(isScoped || viewLayout === 'single') && (
        <div className="space-y-4">
          {/* Sector Switcher (when in consolidated mode) + Leader Link + Period KPIs */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            {!isScoped && (
              <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-100 print:hidden">
                {eligibleSectorUnits.map((u) => {
                  const isActive = u.id === activeUnitId;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setSelectedUnitId(u.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                        isActive
                          ? 'bg-blue-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {u.code} {getUnitLabel(u.id, u.name)}
                    </button>
                  );
                })}
              </div>
            )}
            {isScoped && !isSectorEligibleForAgreement(activeUnitId, hrRecords, activeLeaders) && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs font-bold text-amber-900">
                {t(
                  'ወደ የግብ ስምምነት የሚሄዱት ወንጌላዊ ወይም መጋቢ የተመደበባቸው ዘርፎች ብቻ ናቸው።',
                  'Performance Agreements apply only to sectors where an Evangelist or Pastor is assigned.'
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Linked HR / Sector Leader Card */}
              <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
                {activeLinkedHr?.photoDataUrl ? (
                  <img
                    src={activeLinkedHr.photoDataUrl}
                    alt={activeLinkedHr.name}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-300 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                    <UserCheck className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {t(
                        `${activeUnitLabel} — የዘርፍ አስተባባሪ / ኃላፊ (HR & መሪዎች)`,
                        `${activeUnitLabel} — Linked Coordinator / Leader`
                      )}
                    </span>
                  </div>
                  <select
                    value={activeAgreementData.signOff.leaderHrId ?? ''}
                    onChange={(e) => handleSelectLinkedHRServant(e.target.value)}
                    disabled={!canEdit}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-700 disabled:cursor-default text-base sm:text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">
                      {fallbackLeaderName
                        ? `${fallbackLeaderName}${
                            fallbackLeaderRole ? ` (${fallbackLeaderRole})` : ''
                          }`
                        : t(
                            '-- ከአስተዳደር ሰው ኃይል ቋት አገልጋይ ይምረጡ --',
                            '-- Select Coordinator from Admin HR --'
                          )}
                    </option>
                    {allCandidates.map((hr) => (
                      <option key={hr.id} value={hr.id}>
                        {hr.name} ({getHRRoleTitles(hr).join(', ') || hr.roleTitle}
                        {getHRDepartments(hr).length > 0
                          ? ` — ${getHRDepartments(hr).join(', ')}`
                          : ''}
                        )
                      </option>
                    ))}
                  </select>
                  {activeLinkedHr && (
                    <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>{getHRRoleTitles(activeLinkedHr).join(' · ')}</span>
                      {activeLinkedHr.phone && <span>📞 {activeLinkedHr.phone}</span>}
                      <span>{activeLinkedHr.status}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Period Achievement KPIs (Annual -> H1 -> H2 -> Sign-Offs) */}
              <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5">
                  <div className="text-[10px] font-bold text-emerald-800">
                    {t('የዓመቱ አፈጻጸም', 'Annual %')}
                  </div>
                  <div className="text-lg font-extrabold text-emerald-950 tabular-nums mt-0.5">
                    {activeSummary.planCount > 0 ? `${activeSummary.annualAvgPct}%` : '—'}
                  </div>
                  <div className="text-[10px] text-emerald-700 tabular-nums">
                    {activeSummary.executedItemsCount}/{activeSummary.planCount}{' '}
                    {t('ተግባራት', 'items')}
                  </div>
                </div>
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-2.5">
                  <div className="text-[10px] font-bold text-blue-800">
                    {t('1ኛ ግማሽ (H1)', 'H1 %')}
                  </div>
                  <div className="text-lg font-extrabold text-blue-950 tabular-nums mt-0.5">
                    {activeSummary.planCount > 0 ? `${activeSummary.h1AvgPct}%` : '—'}
                  </div>
                  <div className="text-[10px] text-blue-700 tabular-nums">
                    Q1: {activeSummary.q1AvgPct}% · Q2: {activeSummary.q2AvgPct}%
                  </div>
                </div>
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-2.5">
                  <div className="text-[10px] font-bold text-indigo-800">
                    {t('2ኛ ግማሽ (H2)', 'H2 %')}
                  </div>
                  <div className="text-lg font-extrabold text-indigo-950 tabular-nums mt-0.5">
                    {activeSummary.planCount > 0 ? `${activeSummary.h2AvgPct}%` : '—'}
                  </div>
                  <div className="text-[10px] text-indigo-700 tabular-nums">
                    Q3: {activeSummary.q3AvgPct}% · Q4: {activeSummary.q4AvgPct}%
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <div className="text-[10px] font-bold text-slate-600">
                    {t('የፊርማ ሁኔታ', 'Sign-Offs')}
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {activeSummary.signOffCount} / 3
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {t('ዘር / መን / አስ', 'Sec / Sp / Ad')}
                  </div>
                </div>
              </div>
            </div>

            {/* Period Tabs (Annual -> H1 -> H2 -> Q1..Q4) + Search */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 print:hidden">
              <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                {PERIOD_OPTIONS.map((p) => {
                  const isActive = period === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        isActive
                          ? 'bg-blue-900 text-white'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      {t(p.am, p.en)}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('በተግባር ወይም በኃላፊ ፈልግ...', 'Search activity or owner...')}
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-base sm:text-xs font-semibold text-slate-800 w-52 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {canEdit && customGoalCount > 0 && !confirmResetGoalsOpen && (
                  <button
                    type="button"
                    onClick={() => setConfirmResetGoalsOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('ግቦችን ከዕቅዱ መልስ', 'Sync Goals to Plans')}</span>
                  </button>
                )}

                {canEdit && confirmResetGoalsOpen && (
                  <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-xl text-[11px]">
                    <span className="font-bold text-amber-950">
                      {t('ሁሉም ግቦች ከዓመታዊ ዕቅዱ ጋር ይስተካከሉ?', 'Reset all goals to annual plans?')}
                    </span>
                    <button
                      type="button"
                      onClick={handleResetGoalOverrides}
                      className="px-2 py-0.5 rounded bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      {t('አዎ', 'Yes')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetGoalsOpen(false)}
                      className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-bold cursor-pointer"
                    >
                      {t('ተው', 'Cancel')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Auto-Generated Agreement Table */}
          {computedRows.length === 0 ? (
            <section className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <Target className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {t(
                  `ለ${activeUnitLabel} (${currentYear} ዓ.ም) የተመዘገበ ዕቅድ ገና የለም`,
                  `No plans recorded yet for ${activeUnitLabel} (${currentYear})`
                )}
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {t(
                  'ይህ የግብ ስምምነት ከዘርፉ ዕቅድና ክንውን በራስ-ሰር ስለሚመነጭ፣ መጀመሪያ በዘርፉ ዕቅድና ክንውን ገጽ ላይ ዕቅዶችን ያስገቡ።',
                  'This Performance Agreement automatically builds from the sector’s Plans & Execution. Add plan items there first.'
                )}
              </p>
              {onGoToUnitPlans && (
                <button
                  type="button"
                  onClick={() => onGoToUnitPlans(activeUnitId)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer print:hidden"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{t('ወደ ዕቅድና ክንውን ገጽ ሂድ →', 'Go to Plans & Execution →')}</span>
                </button>
              )}
            </section>
          ) : (
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-end print:hidden">
                <TableDirectionalPad containerRef={tableScrollRef} />
              </div>
              <div
                ref={tableScrollRef}
                className="overflow-auto max-h-[68vh] print:max-h-none print:overflow-visible"
              >
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 shadow-[0_1px_0_0_rgba(51,65,85,1)]">
                    <tr className="bg-slate-900 text-white font-bold">
                      <th className="py-2.5 px-2.5 text-left w-14 border-r border-slate-700">
                        {t('ተ.ቁ', 'No.')}
                      </th>
                      <th className="py-2.5 px-3 text-left min-w-[230px] border-r border-slate-700">
                        {t('የሚከናወኑ ተግባራት', 'Planned Activity')}
                      </th>
                      <th className="py-2.5 px-2 text-center w-20 border-r border-slate-700">
                        {t('መለኪያ', 'Unit')}
                      </th>
                      <th className="py-2.5 px-2 text-center w-24 border-r border-slate-700">
                        {t('የዓመቱ ግብ', 'Annual Goal')}
                      </th>
                      <th className="py-2.5 px-2 text-center w-24 border-r border-slate-700">
                        {t('የዘርፉ ዓመታዊ ዕቅድ', 'Annual Plan')}
                      </th>

                      {period === 'year' && (
                        <>
                          <th className="py-2.5 px-2 text-center min-w-[96px] border-r border-slate-700 bg-emerald-950">
                            <div>{t('የዓመቱ አፈጻጸም', 'Annual Exec')}</div>
                            <div className="text-[9px] font-normal text-emerald-200">
                              {t('ክንውን / %', 'Exec / %')}
                            </div>
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[100px] border-r border-slate-700 bg-blue-950">
                            <div>{t('1ኛ ግማሽ', 'H1 Total')}</div>
                            <div className="text-[9px] font-normal text-blue-200">
                              {t('ዕቅድ / ክንውን / %', 'Plan / Exec / %')}
                            </div>
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[100px] border-r border-slate-700 bg-indigo-950">
                            <div>{t('2ኛ ግማሽ', 'H2 Total')}</div>
                            <div className="text-[9px] font-normal text-indigo-200">
                              {t('ዕቅድ / ክንውን / %', 'Plan / Exec / %')}
                            </div>
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[96px] border-r border-slate-700 bg-slate-800">
                            <div>{t('1ኛ ሩብ', 'Q1')}</div>
                            <div className="text-[9px] font-normal text-slate-300">
                              {t('ዕቅድ | ክንውን | %', 'P | E | %')}
                            </div>
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[96px] border-r border-slate-700 bg-slate-800">
                            <div>{t('2ኛ ሩብ', 'Q2')}</div>
                            <div className="text-[9px] font-normal text-slate-300">
                              {t('ዕቅድ | ክንውን | %', 'P | E | %')}
                            </div>
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[96px] border-r border-slate-700 bg-slate-800">
                            <div>{t('3ኛ ሩብ', 'Q3')}</div>
                            <div className="text-[9px] font-normal text-slate-300">
                              {t('ዕቅድ | ክንውን | %', 'P | E | %')}
                            </div>
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[96px] border-r border-slate-700 bg-slate-800">
                            <div>{t('4ኛ ሩብ', 'Q4')}</div>
                            <div className="text-[9px] font-normal text-slate-300">
                              {t('ዕቅድ | ክንውን | %', 'P | E | %')}
                            </div>
                          </th>
                        </>
                      )}

                      {(period === 'h1' || period === 'h2') && (
                        <>
                          <th className="py-2.5 px-2 text-center w-24 border-r border-slate-700 bg-blue-950">
                            {period === 'h1' ? t('1ኛ ግማሽ ዕቅድ', 'H1 Plan') : t('2ኛ ግማሽ ዕቅድ', 'H2 Plan')}
                          </th>
                          <th className="py-2.5 px-2 text-center w-24 border-r border-slate-700 bg-blue-950">
                            {period === 'h1' ? t('1ኛ ግማሽ ክንውን', 'H1 Exec') : t('2ኛ ግማሽ ክንውን', 'H2 Exec')}
                          </th>
                          <th className="py-2.5 px-2 text-center w-24 border-r border-slate-700 bg-emerald-950">
                            {t('በመቶኛ (%)', '% Done')}
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[110px] border-r border-slate-700 bg-slate-800">
                            <div>{period === 'h1' ? t('1ኛ ሩብ', 'Q1') : t('3ኛ ሩብ', 'Q3')}</div>
                            <div className="text-[9px] font-normal text-slate-300">
                              {t('ዕቅድ | ክንውን | %', 'P | E | %')}
                            </div>
                          </th>
                          <th className="py-2.5 px-2 text-center min-w-[110px] border-r border-slate-700 bg-slate-800">
                            <div>{period === 'h1' ? t('2ኛ ሩብ', 'Q2') : t('4ኛ ሩብ', 'Q4')}</div>
                            <div className="text-[9px] font-normal text-slate-300">
                              {t('ዕቅድ | ክንውን | %', 'P | E | %')}
                            </div>
                          </th>
                        </>
                      )}

                      {(period === 'q1' || period === 'q2' || period === 'q3' || period === 'q4') && (
                        <>
                          <th className="py-2.5 px-2 text-center w-24 border-r border-slate-700 bg-emerald-950">
                            {t('የዓመቱ ድምር %', 'Annual %')}
                          </th>
                          <th className="py-2.5 px-2 text-center w-28 border-r border-slate-700 bg-slate-800">
                            {t('የሩብ ዓመቱ ዕቅድ', 'Quarter Plan')}
                          </th>
                          <th className="py-2.5 px-2 text-center w-28 border-r border-slate-700 bg-blue-950">
                            {t('የሩብ ዓመቱ ክንውን', 'Quarter Exec')}
                          </th>
                          <th className="py-2.5 px-2 text-center w-24 border-r border-slate-700 bg-slate-800">
                            {t('የሩብ ዓመቱ %', 'Quarter %')}
                          </th>
                        </>
                      )}

                      <th className="py-2.5 px-2 text-left min-w-[130px] bg-slate-900">
                        {t('ማብራሪያ', 'Remarks')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRows.map((r, rowIdx) => {
                      const renderQuarterSummaryCell = (
                        qPlan: number,
                        qExec: number,
                        qPct: number | null
                      ) => (
                        <div className="text-center tabular-nums">
                          <div className="text-[11px] font-bold text-slate-800">
                            {qPlan} <span className="text-slate-400">|</span>{' '}
                            <span className="text-emerald-800 font-extrabold">{qExec}</span>
                          </div>
                          <span
                            className={`inline-block mt-0.5 px-1.5 py-0 rounded border text-[10px] font-extrabold ${pctBadgeClass(
                              qPct
                            )}`}
                          >
                            {qPct !== null ? `${qPct}%` : '—'}
                          </span>
                        </div>
                      );

                      return (
                        <tr key={`${activeUnitId}-${r.planId}`} className="hover:bg-slate-50/70">
                          <td className="py-2 px-2.5 font-bold text-slate-600 tabular-nums border-r border-slate-100">
                            {r.code}.
                          </td>
                          <td className="py-2 px-3 text-slate-900 font-medium border-r border-slate-100">
                            <div>{r.task}</div>
                            {r.role && (
                              <div className="text-[10px] text-slate-500 mt-0.5">{r.role}</div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-center text-slate-600 font-semibold border-r border-slate-100 whitespace-nowrap">
                            {r.unit}
                          </td>
                          <td className="py-1.5 px-1.5 border-r border-slate-100">
                            <SpreadsheetCellInput
                              numeric={false}
                              value={r.annualGoalStr}
                              disabled={!canEdit}
                              gridRow={rowIdx}
                              gridCol={0}
                              onGridNavigate={handleGridNavigate}
                              onCommit={(val) => handleGoalOverrideChange(r.planIdStr, val)}
                              ariaLabel={`${r.code} annualGoal`}
                              className={`w-full px-1.5 py-1 text-center text-base sm:text-[11px] font-bold border rounded focus:outline-none focus:ring-2 focus:ring-blue-600 tabular-nums disabled:cursor-default ${
                                r.isCustomGoal
                                  ? 'border-amber-300 bg-amber-50/70 text-amber-950'
                                  : 'border-slate-200 bg-slate-50 text-slate-900 disabled:bg-slate-50/80 disabled:text-slate-900'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-2 text-center font-extrabold text-blue-950 bg-blue-50/35 border-r border-slate-100 tabular-nums">
                            {r.annualPlanNum}
                          </td>

                          {period === 'year' && (
                            <>
                              <td className="py-1.5 px-2 text-center border-r border-slate-100 bg-emerald-50/40 tabular-nums">
                                <div className="text-[11px] font-extrabold text-emerald-950">
                                  {r.annualExecNum}
                                </div>
                                <span
                                  className={`inline-block mt-0.5 px-1.5 py-0 rounded border text-[10px] font-extrabold ${pctBadgeClass(
                                    r.annualPct
                                  )}`}
                                >
                                  {r.annualPct !== null ? `${r.annualPct}%` : '—'}
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-center border-r border-slate-100 bg-blue-50/40 tabular-nums">
                                <div className="text-[11px] font-bold text-blue-950">
                                  {r.h1PlanNum} /{' '}
                                  <span className="text-emerald-800">{r.h1ExecNum}</span>
                                </div>
                                <span
                                  className={`inline-block mt-0.5 px-1.5 py-0 rounded border text-[10px] font-extrabold ${pctBadgeClass(
                                    r.h1Pct
                                  )}`}
                                >
                                  {r.h1Pct !== null ? `${r.h1Pct}%` : '—'}
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-center border-r border-slate-100 bg-indigo-50/40 tabular-nums">
                                <div className="text-[11px] font-bold text-indigo-950">
                                  {r.h2PlanNum} /{' '}
                                  <span className="text-emerald-800">{r.h2ExecNum}</span>
                                </div>
                                <span
                                  className={`inline-block mt-0.5 px-1.5 py-0 rounded border text-[10px] font-extrabold ${pctBadgeClass(
                                    r.h2Pct
                                  )}`}
                                >
                                  {r.h2Pct !== null ? `${r.h2Pct}%` : '—'}
                                </span>
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q1PlanNum, r.q1ExecNum, r.q1Pct)}
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q2PlanNum, r.q2ExecNum, r.q2Pct)}
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q3PlanNum, r.q3ExecNum, r.q3Pct)}
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q4PlanNum, r.q4ExecNum, r.q4Pct)}
                              </td>
                            </>
                          )}

                          {period === 'h1' && (
                            <>
                              <td className="py-1.5 px-2 text-center font-bold text-blue-950 bg-blue-50/40 border-r border-slate-100 tabular-nums">
                                {r.h1PlanNum}
                              </td>
                              <td className="py-1.5 px-2 text-center font-extrabold text-emerald-900 bg-emerald-50/40 border-r border-slate-100 tabular-nums">
                                {r.h1ExecNum}
                              </td>
                              <td className="py-1.5 px-2 text-center border-r border-slate-100 tabular-nums">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded border text-[11px] font-extrabold ${pctBadgeClass(
                                    r.h1Pct
                                  )}`}
                                >
                                  {r.h1Pct !== null ? `${r.h1Pct}%` : '—'}
                                </span>
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q1PlanNum, r.q1ExecNum, r.q1Pct)}
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q2PlanNum, r.q2ExecNum, r.q2Pct)}
                              </td>
                            </>
                          )}

                          {period === 'h2' && (
                            <>
                              <td className="py-1.5 px-2 text-center font-bold text-indigo-950 bg-indigo-50/40 border-r border-slate-100 tabular-nums">
                                {r.h2PlanNum}
                              </td>
                              <td className="py-1.5 px-2 text-center font-extrabold text-emerald-900 bg-emerald-50/40 border-r border-slate-100 tabular-nums">
                                {r.h2ExecNum}
                              </td>
                              <td className="py-1.5 px-2 text-center border-r border-slate-100 tabular-nums">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded border text-[11px] font-extrabold ${pctBadgeClass(
                                    r.h2Pct
                                  )}`}
                                >
                                  {r.h2Pct !== null ? `${r.h2Pct}%` : '—'}
                                </span>
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q3PlanNum, r.q3ExecNum, r.q3Pct)}
                              </td>
                              <td className="py-1.5 px-1.5 border-r border-slate-100">
                                {renderQuarterSummaryCell(r.q4PlanNum, r.q4ExecNum, r.q4Pct)}
                              </td>
                            </>
                          )}

                          {(period === 'q1' || period === 'q2' || period === 'q3' || period === 'q4') &&
                            (() => {
                              const qPlan =
                                period === 'q1'
                                  ? r.q1PlanNum
                                  : period === 'q2'
                                  ? r.q2PlanNum
                                  : period === 'q3'
                                  ? r.q3PlanNum
                                  : r.q4PlanNum;
                              const qExec =
                                period === 'q1'
                                  ? r.q1ExecNum
                                  : period === 'q2'
                                  ? r.q2ExecNum
                                  : period === 'q3'
                                  ? r.q3ExecNum
                                  : r.q4ExecNum;
                              const qPct =
                                period === 'q1'
                                  ? r.q1Pct
                                  : period === 'q2'
                                  ? r.q2Pct
                                  : period === 'q3'
                                  ? r.q3Pct
                                  : r.q4Pct;
                              return (
                                <>
                                  <td className="py-1.5 px-2 text-center border-r border-slate-100 bg-emerald-50/25 tabular-nums">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded border text-[11px] font-extrabold ${pctBadgeClass(
                                        r.annualPct
                                      )}`}
                                    >
                                      {r.annualPct !== null ? `${r.annualPct}%` : '—'}
                                    </span>
                                  </td>
                                  <td className="py-1.5 px-2 text-center font-bold text-slate-800 border-r border-slate-100 tabular-nums">
                                    {qPlan}
                                  </td>
                                  <td className="py-1.5 px-2 text-center font-extrabold text-emerald-900 bg-emerald-50/35 border-r border-slate-100 tabular-nums">
                                    {qExec}
                                  </td>
                                  <td className="py-1.5 px-2 text-center border-r border-slate-100 tabular-nums">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded border text-[11px] font-extrabold ${pctBadgeClass(
                                        qPct
                                      )}`}
                                    >
                                      {qPct !== null ? `${qPct}%` : '—'}
                                    </span>
                                  </td>
                                </>
                              );
                            })()}

                          <td className="py-1.5 px-1.5">
                            <SpreadsheetCellInput
                              numeric={false}
                              value={r.remarks}
                              disabled={!canEdit}
                              gridRow={rowIdx}
                              gridCol={1}
                              onGridNavigate={handleGridNavigate}
                              onCommit={(val) => handleRemarkChange(r.planIdStr, val)}
                              placeholder="—"
                              ariaLabel={`${r.code} remarks`}
                              className="w-full px-2 py-1 text-base sm:text-[11px] font-medium border border-slate-200 rounded bg-white disabled:bg-slate-50/70 disabled:text-slate-700 disabled:cursor-default text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Three-Party Sign-Off Footer */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-blue-800" />
                <span>
                  {t(
                    'የዘርፍ የሥራ አፈጻጸም ግብ ስምምነት ፊርማዎች (3 ወገን)',
                    'Sector Performance Agreement Sign-Offs (3 Parties)'
                  )}
                </span>
              </h4>
              <span className="text-[11px] font-semibold text-slate-500">
                {canEdit
                  ? t('ሁሉም ለውጦች በራስ-ሰር ይቀመጣሉ', 'All changes save automatically')
                  : t('ማየት ብቻ (ኤዲት የተከለከለ)', 'View Only (Editing restricted)')}
              </span>
            </div>

            <div key={activeUnitId} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {/* 1. Sector Coordinator / Leader */}
              <div className="border border-amber-200 bg-amber-50/40 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-amber-950">
                    {t('1. የዘርፉ አስተባባሪ / ኃላፊ', '1. Sector Leader / Coordinator')}
                  </span>
                  {activeSummary.hasLeaderSigned && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    {t('ስም', 'Name')}
                  </label>
                  <SpreadsheetCellInput
                    numeric={false}
                    value={activeAgreementData.signOff.leaderName || ''}
                    disabled={!canEdit}
                    onCommit={(val) => handleSignOffChange({ leaderName: val })}
                    placeholder="______________________"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      {t('ፊርማ', 'Signature')}
                    </label>
                    <SpreadsheetCellInput
                      numeric={false}
                      value={activeAgreementData.signOff.leaderSignature || ''}
                      disabled={!canEdit}
                      onCommit={(val) => handleSignOffChange({ leaderSignature: val })}
                      placeholder="________"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      {t('ቀን', 'Date')}
                    </label>
                    <SpreadsheetCellInput
                      numeric={false}
                      value={activeAgreementData.signOff.leaderDate || ''}
                      disabled={!canEdit}
                      onCommit={(val) => handleSignOffChange({ leaderDate: val })}
                      placeholder={`____/____/${currentYear}`}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Spiritual Sector */}
              <div
                className={`border rounded-xl p-4 space-y-2.5 ${
                  mode === 'spiritual_council'
                    ? 'border-sky-400 bg-sky-50/60 ring-1 ring-sky-200'
                    : 'border-sky-200 bg-sky-50/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-sky-950">
                    {t('2. መንፈሳዊ ዘርፍ', '2. Spiritual Sector')}
                  </span>
                  {activeSummary.hasSpiritualSigned && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    {t('የተወካይ ስም', 'Representative Name')}
                  </label>
                  <SpreadsheetCellInput
                    numeric={false}
                    value={activeAgreementData.signOff.spiritualName || ''}
                    disabled={!canEdit}
                    onCommit={(val) => handleSignOffChange({ spiritualName: val })}
                    placeholder="______________________"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      {t('ፊርማ', 'Signature')}
                    </label>
                    <SpreadsheetCellInput
                      numeric={false}
                      value={activeAgreementData.signOff.spiritualSignature || ''}
                      disabled={!canEdit}
                      onCommit={(val) =>
                        handleSignOffChange({ spiritualSignature: val })
                      }
                      placeholder="________"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      {t('ቀን', 'Date')}
                    </label>
                    <SpreadsheetCellInput
                      numeric={false}
                      value={activeAgreementData.signOff.spiritualDate || ''}
                      disabled={!canEdit}
                      onCommit={(val) => handleSignOffChange({ spiritualDate: val })}
                      placeholder={`____/____/${currentYear}`}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Admin & Finance Sector */}
              <div
                className={`border rounded-xl p-4 space-y-2.5 ${
                  mode === 'admin_finance'
                    ? 'border-teal-400 bg-teal-50/60 ring-1 ring-teal-200'
                    : 'border-teal-200 bg-teal-50/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-teal-950">
                    {t('3. አስተዳደርና ፋይናንስ ዘርፍ', '3. Admin & Finance Sector')}
                  </span>
                  {activeSummary.hasAdminSigned && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    {t('የተወካይ ስም', 'Representative Name')}
                  </label>
                  <SpreadsheetCellInput
                    numeric={false}
                    value={activeAgreementData.signOff.adminName || ''}
                    disabled={!canEdit}
                    onCommit={(val) => handleSignOffChange({ adminName: val })}
                    placeholder="______________________"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      {t('ፊርማ', 'Signature')}
                    </label>
                    <SpreadsheetCellInput
                      numeric={false}
                      value={activeAgreementData.signOff.adminSignature || ''}
                      disabled={!canEdit}
                      onCommit={(val) => handleSignOffChange({ adminSignature: val })}
                      placeholder="________"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      {t('ቀን', 'Date')}
                    </label>
                    <SpreadsheetCellInput
                      numeric={false}
                      value={activeAgreementData.signOff.adminDate || ''}
                      disabled={!canEdit}
                      onCommit={(val) => handleSignOffChange({ adminDate: val })}
                      placeholder={`____/____/${currentYear}`}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white disabled:bg-slate-50/80 disabled:cursor-default text-base sm:text-xs font-semibold text-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
