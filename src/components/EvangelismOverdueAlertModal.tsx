import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  History,
  RotateCcw,
  Send,
  Trash2,
  Users,
  X
} from 'lucide-react';
import {
  ChurchMember,
  EvangelismFiscalMonthKey,
  EvangelismOverdueAlert,
  EvangelismPaymentPledgeRecord
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { generateUniqueId } from '../utils/idGenerator';
import { EVANGELISM_FISCAL_MONTH_LIST } from '../utils/evangelismPaymentExport';
import {
  ChapelOverdueGroup,
  detectOverdueEvangelismByChapel,
  exportOverdueAlertToExcel,
  formatOverdueAlertSummaryText,
  getMonthLabelAm,
  getPassedFiscalMonths
} from '../utils/evangelismOverdueAlerts';

interface EvangelismOverdueAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentYear: string;
  records: EvangelismPaymentPledgeRecord[];
  churchMembers: ChurchMember[];
  alerts: EvangelismOverdueAlert[];
  onSaveAlerts: (next: EvangelismOverdueAlert[]) => void;
  senderName?: string;
}

export const EvangelismOverdueAlertModal: React.FC<EvangelismOverdueAlertModalProps> = ({
  isOpen,
  onClose,
  currentYear,
  records,
  churchMembers,
  alerts,
  onSaveAlerts,
  senderName = 'የወንጌል አገልግሎት'
}) => {
  const { t, chapelLabel } = useLanguage();

  const passedInfo = useMemo(() => getPassedFiscalMonths(currentYear), [currentYear]);

  const [activeView, setActiveView] = useState<'detect' | 'history'>('detect');
  const [selectedMonths, setSelectedMonths] = useState<EvangelismFiscalMonthKey[]>(
    passedInfo.passedMonthKeys
  );
  const [smartStartFromFirstPayment, setSmartStartFromFirstPayment] = useState<boolean>(true);
  const [note, setNote] = useState<string>('');
  const [expandedChapels, setExpandedChapels] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedMonths(passedInfo.passedMonthKeys);
      setConfirmDeleteId(null);
      setFeedback(null);
    }
  }, [isOpen, currentYear, passedInfo.passedMonthKeys]);

  const detection = useMemo(
    () =>
      detectOverdueEvangelismByChapel({
        year: currentYear,
        records,
        churchMembers,
        targetMonthKeys: selectedMonths,
        smartStartFromFirstPayment
      }),
    [currentYear, records, churchMembers, selectedMonths, smartStartFromFirstPayment]
  );

  const yearAlerts = useMemo(
    () =>
      [...alerts]
        .filter((a) => String(a.year || currentYear) === String(currentYear))
        .sort((a, b) => (Date.parse(b.sentAt) || 0) - (Date.parse(a.sentAt) || 0)),
    [alerts, currentYear]
  );

  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'active').length,
    [alerts]
  );

  const activeAlertByChapel = useMemo(() => {
    const map = new Map<string, EvangelismOverdueAlert>();
    yearAlerts.forEach((a) => {
      if (a.status === 'active' && !map.has(a.chapel)) {
        map.set(a.chapel, a);
      }
    });
    return map;
  }, [yearAlerts]);

  if (!isOpen) return null;

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 5000);
  };

  const toggleMonth = (key: EvangelismFiscalMonthKey) => {
    setSelectedMonths((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleChapelExpanded = (chapel: string) => {
    setExpandedChapels((prev) => ({ ...prev, [chapel]: !prev[chapel] }));
  };

  const sortedSelectedKeys = EVANGELISM_FISCAL_MONTH_LIST.map((m) => m.key).filter((k) =>
    selectedMonths.includes(k)
  );

  const buildAlertForGroup = (group: ChapelOverdueGroup): EvangelismOverdueAlert => ({
    id: generateUniqueId(),
    year: String(currentYear),
    chapel: group.chapel,
    sentAt: new Date().toISOString(),
    sentByName: senderName,
    checkedMonthKeys: sortedSelectedKeys,
    checkedMonthLabels: sortedSelectedKeys.map(getMonthLabelAm),
    unpaidMembers: group.members,
    status: 'active',
    note: note.trim() || undefined
  });

  const handleSendOneChapel = (group: ChapelOverdueGroup) => {
    const newAlert = buildAlertForGroup(group);
    // Replace any existing active alert for the same chapel & year so chapels don't get duplicates
    const remaining = alerts.filter(
      (a) => !(a.status === 'active' && a.year === String(currentYear) && a.chapel === group.chapel)
    );
    onSaveAlerts([newAlert, ...remaining]);
    showNotice(
      t(
        `✓ የ${chapelLabel(group.chapel)} (${group.members.length} ያልከፈሉ አባላት) ማሳወቂያ ወደ ቻፕሉ ገጽ ተልኳል።`,
        `Sent overdue alert for ${group.chapel} (${group.members.length} unpaid members).`
      )
    );
  };

  const handleSendAllChapels = () => {
    if (detection.byChapel.length === 0) return;
    const sentChapelSet = new Set(detection.byChapel.map((g) => g.chapel));
    const newAlerts = detection.byChapel.map(buildAlertForGroup);
    const remaining = alerts.filter(
      (a) => !(a.status === 'active' && a.year === String(currentYear) && sentChapelSet.has(a.chapel))
    );
    onSaveAlerts([...newAlerts, ...remaining]);
    showNotice(
      t(
        `✓ ለ${detection.byChapel.length} ቻፕሎች (${detection.totalUnpaidCount - detection.unassigned.length} ያልከፈሉ አባላት) ማሳወቂያ ተልኳል።`,
        `Sent overdue alerts to ${detection.byChapel.length} chapel(s).`
      )
    );
  };

  const handleToggleResolveAlert = (alert: EvangelismOverdueAlert) => {
    const nextStatus: 'active' | 'resolved' = alert.status === 'active' ? 'resolved' : 'active';
    const next = alerts.map((a) =>
      a.id === alert.id
        ? {
            ...a,
            status: nextStatus,
            resolvedAt: nextStatus === 'resolved' ? new Date().toISOString() : undefined
          }
        : a
    );
    onSaveAlerts(next);
  };

  const handleDeleteAlert = (id: number) => {
    onSaveAlerts(alerts.filter((a) => a.id !== id));
    setConfirmDeleteId(null);
  };

  const handleCopyAlert = (alert: EvangelismOverdueAlert) => {
    const text = formatOverdueAlertSummaryText(alert);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(alert.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === alert.id ? null : prev)), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-amber-50 via-white to-rose-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {t(
                  `ያልከፈሉ የወንጌል አባላት ማሳወቂያ መላኪያ (${currentYear} ዓ/ም)`,
                  `Evangelism Overdue Payment Alerts (${currentYear})`
                )}
              </h3>
              <p className="text-xs text-slate-600 truncate">
                {t(
                  `የአሁኑ ወር፦ ${passedInfo.currentFiscalMonthLabel} · ራሱ በራሱ ወርሃዊ ቁጥጥር እና የክፍያ ማረጋገጫ ንቁ ነው ✓`,
                  `Current month: ${passedInfo.currentFiscalMonthLabel} · Automatic monthly tracking & payment confirmations active ✓`
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center bg-white p-1 rounded-xl border border-slate-200 gap-1">
            <button
              type="button"
              onClick={() => setActiveView('detect')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                activeView === 'detect'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('ፈትሽና ማሳወቂያ ላክ', 'Detect & Send Alerts')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('history')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                activeView === 'history'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>
                {t(`የተላኩ ማሳወቂያዎች (${yearAlerts.length})`, `Sent History (${yearAlerts.length})`)}
              </span>
            </button>
          </div>

          {/* KPI Strip */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 tabular-nums">
              {t('ያልከፈሉ፦', 'Unpaid:')} {detection.totalUnpaidCount}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 tabular-nums">
              {t('ቻፕሎች፦', 'Chapels:')} {detection.byChapel.length}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 tabular-nums">
              {t('ንቁ ማሳወቂያዎች፦', 'Active Alerts:')} {activeAlertsCount}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {feedback && (
            <div className="rounded-xl px-4 py-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold flex items-center justify-between gap-2">
              <span>{feedback}</span>
              <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeView === 'detect' ? (
            <>
              {/* Month Selection & Smart Rule */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-slate-800">
                      {t('የሚፈተሹ ያለፉ የበጀት ወራትን ይምረጡ (ሐምሌ–ሰኔ)', 'Select Passed Fiscal Months to Check')}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {passedInfo.passedMonthKeys.length > 0
                        ? t(
                            `እስከ ዛሬ ያለፉት ${passedInfo.passedMonthKeys.length} ወራት በራሱ ተመርጠዋል፤ እንደፈለጉ መቀየር ይችላሉ።`,
                            `${passedInfo.passedMonthKeys.length} passed month(s) auto-selected; adjust freely.`
                          )
                        : t(
                            'ለዚህ ዓመት ገና ያለፈ ወር የለም — ለመፈተሽ ወራትን በእጅ ይምረጡ።',
                            'No passed months yet for this year — pick months manually to check.'
                          )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSelectedMonths(passedInfo.passedMonthKeys)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      {t('ያለፉትን ብቻ ምረጥ', 'Passed Only')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedMonths([])}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                    >
                      {t('አጽዳ', 'Clear')}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {EVANGELISM_FISCAL_MONTH_LIST.map((m) => {
                    const isSelected = selectedMonths.includes(m.key);
                    const isPassed = passedInfo.passedMonthKeys.includes(m.key);
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => toggleMonth(m.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-rose-700 border-rose-700 text-white shadow-xs'
                            : isPassed
                              ? 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {m.am}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={smartStartFromFirstPayment}
                      onChange={(e) => setSmartStartFromFirstPayment(e.target.checked)}
                      className="w-4 h-4 rounded accent-amber-600"
                    />
                    <span>
                      {t(
                        'አባሉ ከመጀመሪያ ክፍያ ጀምሮ ብቻ ያልከፈላቸውን ወራት ቁጠር',
                        'Count missed months only starting from each member’s first payment month'
                      )}
                    </span>
                  </label>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {t('የተፈተሹ ከፋይ አባላት፦', 'Paying members checked:')}{' '}
                    <strong className="text-slate-800">{detection.payingMembersChecked}</strong>
                  </span>
                </div>
              </div>

              {/* Coordinator Note + Send All */}
              {detection.byChapel.length > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-amber-50/80 border border-amber-200 rounded-2xl p-3.5">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t(
                      'አማራጭ መልዕክት/ማሳሰቢያ ለቻፕሎች (ምሳሌ፦ እባክዎ በዚህ ሳምንት አባላቱን ያስታውሱ...)',
                      'Optional coordinator note to chapels...'
                    )}
                    className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleSendAllChapels}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-extrabold cursor-pointer shadow-xs whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {t(
                        `ሁሉንም ለየቻፕሎቻቸው ላክ (${detection.byChapel.length})`,
                        `Send to All Chapels (${detection.byChapel.length})`
                      )}
                    </span>
                  </button>
                </div>
              )}

              {/* Results */}
              {selectedMonths.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-xs font-bold text-slate-500">
                  {t(
                    'እባክዎ መጀመሪያ ከላይ የሚፈተሹ ወራትን ይምረጡ።',
                    'Please select at least one fiscal month above to detect unpaid members.'
                  )}
                </div>
              ) : detection.byChapel.length === 0 && detection.unassigned.length === 0 ? (
                <div className="text-center py-10 bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-900 space-y-1">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <div className="text-sm font-extrabold">
                    {t(
                      'ሁሉም ከፋይ የወንጌል አባላት የተመረጡትን ወራት ክፍያ ፈጽመዋል!',
                      'All paying Gospel Ministry members are up to date for the selected months!'
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {detection.byChapel.map((group) => {
                    const isExpanded = expandedChapels[group.chapel] ?? true;
                    const existingActive = activeAlertByChapel.get(group.chapel);
                    return (
                      <div
                        key={group.chapel}
                        className="border border-slate-200 rounded-2xl overflow-hidden bg-white"
                      >
                        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleChapelExpanded(group.chapel)}
                            className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                            )}
                            <span className="text-sm font-extrabold text-slate-900">
                              {chapelLabel(group.chapel)}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold tabular-nums">
                              {group.members.length} {t('ያልከፈሉ', 'unpaid')}
                            </span>
                            {group.totalExpectedEstimate > 0 && (
                              <span className="text-[11px] font-bold text-slate-500 tabular-nums hidden sm:inline">
                                · ~{group.totalExpectedEstimate.toLocaleString()} {t('ብር', 'ETB')}
                              </span>
                            )}
                            {existingActive && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                {t('ቀድሞ ተልኳል', 'Active Alert Sent')}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSendOneChapel(group)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {existingActive
                                ? t('በድጋሚ ላክ', 'Resend Alert')
                                : t('ወደዚህ ቻፕል ላክ', 'Send to Chapel')}
                            </span>
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="bg-white border-b border-slate-100 text-slate-500 font-bold">
                                  <th className="py-2 px-3 text-left w-10">#</th>
                                  <th className="py-2 px-3 text-left">{t('የአባል ስም', 'Member Name')}</th>
                                  <th className="py-2 px-3 text-left">{t('ኮድ', 'Code')}</th>
                                  <th className="py-2 px-3 text-left">{t('ስልክ', 'Phone')}</th>
                                  <th className="py-2 px-3 text-right">{t('ቃል (ብር/ወር)', 'Pledge')}</th>
                                  <th className="py-2 px-3 text-left">
                                    {t('ያልከፈሉበት ወር / ወራት', 'Unpaid Month(s)')}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {group.members.map((m, idx) => (
                                  <tr key={`${group.chapel}_${m.memberName}_${idx}`} className="hover:bg-slate-50/70">
                                    <td className="py-2 px-3 text-slate-400 tabular-nums">{idx + 1}</td>
                                    <td className="py-2 px-3 font-extrabold text-slate-900">
                                      {m.memberName}
                                    </td>
                                    <td className="py-2 px-3 text-slate-600 tabular-nums">
                                      {m.memberCode || '—'}
                                    </td>
                                    <td className="py-2 px-3 text-slate-600 tabular-nums">
                                      {m.phone || '—'}
                                    </td>
                                    <td className="py-2 px-3 text-right font-bold text-blue-900 tabular-nums">
                                      {m.pledgedAmount ? m.pledgedAmount.toLocaleString() : '—'}
                                    </td>
                                    <td className="py-2 px-3">
                                      <div className="flex flex-wrap gap-1">
                                        {m.unpaidMonthLabels.map((lbl, li) => (
                                          <span
                                            key={`${m.unpaidMonthKeys[li]}_${li}`}
                                            className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-extrabold"
                                          >
                                            {lbl}
                                          </span>
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Unassigned Chapel Warning */}
                  {detection.unassigned.length > 0 && (
                    <div className="border border-amber-300 bg-amber-50/70 rounded-2xl p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>
                          {t(
                            `ቻፕል ያልተመዘገበላቸው ያልከፈሉ አባላት (${detection.unassigned.length}) — ወደ ቻፕል ለመላክ መጀመሪያ ቻፕላቸውን ይመዝግቡ`,
                            `Unpaid members without a chapel (${detection.unassigned.length}) — assign their chapel to send alerts`
                          )}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {detection.unassigned.map((m, idx) => (
                          <span
                            key={`unassigned_${m.memberName}_${idx}`}
                            className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-slate-800"
                          >
                            {m.memberName}{' '}
                            <span className="text-rose-700">({m.unpaidMonthLabels.join('፣ ')})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Sent History Tab */
            <div className="space-y-3">
              {yearAlerts.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-xs font-bold text-slate-500">
                  <Users className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  {t(
                    `ለ${currentYear} ዓ/ም የተላከ ማሳወቂያ የለም።`,
                    `No overdue alerts sent for ${currentYear} yet.`
                  )}
                </div>
              ) : (
                yearAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`border rounded-2xl p-4 space-y-2 ${
                      alert.status === 'active'
                        ? 'bg-white border-rose-200'
                        : 'bg-slate-50 border-slate-200 opacity-85'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            {chapelLabel(alert.chapel)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              alert.status === 'active'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {alert.status === 'active' ? t('ንቁ', 'Active') : t('ተፈትቷል ✓', 'Resolved ✓')}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              alert.isAutoGenerated
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                          >
                            {alert.isAutoGenerated
                              ? t('ራሱ በራሱ የተላከ', 'Auto Monthly')
                              : t('ከወንጌል አገልግሎት', 'Manual')}
                          </span>
                          <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                            {t('ቀሪ ያልከፈሉ፦', 'Remaining:')} {alert.unpaidMembers.length}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {t('የተፈተሹ ወራት፦', 'Months:')} {alert.checkedMonthLabels.join('፣ ')} ·{' '}
                          {t('የተላከበት፦', 'Sent:')}{' '}
                          {new Date(alert.sentAt).toLocaleDateString()}
                        </div>
                        {alert.note && (
                          <div className="text-[11px] font-semibold text-amber-900">
                            {t('ማሳሰቢያ፦', 'Note:')} {alert.note}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleResolveAlert(alert)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                            alert.status === 'active'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {alert.status === 'active' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('ተፈትቷል በል', 'Mark Resolved')}</span>
                            </>
                          ) : (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{t('እንደገና ክፈት', 'Reopen')}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyAlert(alert)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copiedId === alert.id ? t('ተቀድቷል', 'Copied') : t('ቅዳ', 'Copy')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportOverdueAlertToExcel(alert)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Excel</span>
                        </button>

                        {confirmDeleteId === alert.id ? (
                          <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteAlert(alert.id)}
                              className="text-[11px] font-extrabold text-rose-700 hover:underline cursor-pointer"
                            >
                              {t('አረጋግጥና አጥፋ', 'Confirm')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[11px] font-bold text-slate-500 cursor-pointer"
                            >
                              {t('ተው', 'Cancel')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(alert.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-700 cursor-pointer"
                            title={t('ማሳወቂያውን ሰርዝ', 'Delete Alert')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {alert.paymentConfirmations && alert.paymentConfirmations.length > 0 && (
                      <div className="pt-2 border-t border-emerald-200 space-y-1">
                        <div className="text-[11px] font-extrabold text-emerald-900">
                          ✓ {t(`የተከፈሉ / የተረጋገጡ ክፍያዎች (${alert.paymentConfirmations.length})`, `Paid Confirmations (${alert.paymentConfirmations.length})`)}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {alert.paymentConfirmations.map((c, ci) => (
                            <span
                              key={`hist_conf_${alert.id}_${c.memberName}_${c.monthKey}_${ci}`}
                              className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900"
                            >
                              {c.message}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
