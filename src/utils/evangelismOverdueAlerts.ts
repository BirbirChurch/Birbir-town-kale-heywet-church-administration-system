import * as XLSX from 'xlsx';
import {
  ChurchMember,
  EvangelismFiscalMonthKey,
  EvangelismOverdueAlert,
  EvangelismPaidConfirmation,
  EvangelismPaymentPledgeRecord,
  EvangelismUnpaidMemberEntry
} from '../types';
import { getAdjustedNow, gregorianToEthiopian } from './ethiopianDate';
import { mapToOfficialChapel, normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { EVANGELISM_FISCAL_MONTH_LIST } from './evangelismPaymentExport';
import { generateUniqueId } from './idGenerator';

export interface PassedFiscalMonthsInfo {
  currentEthYear: number;
  currentEthMonth: number;
  currentFiscalYear: number;
  currentFiscalMonthLabel: string;
  passedMonthKeys: EvangelismFiscalMonthKey[];
  isPastYear: boolean;
  isFutureYear: boolean;
}

const ETH_MONTH_TO_FISCAL_INDEX: Record<number, number> = {
  11: 0, // ሐምሌ
  12: 1, // ነሐሴ
  1: 2,  // መስከረም
  2: 3,  // ጥቅምት
  3: 4,  // ኅዳር
  4: 5,  // ታኅሣሥ
  5: 6,  // ጥር
  6: 7,  // የካቲት
  7: 8,  // መጋቢት
  8: 9,  // ሚያዝያ
  9: 10, // ግንቦት
  10: 11 // ሰኔ
};

/**
 * Computes which Ethiopian fiscal months (Hamle .. Sene) have already passed as of today
 * for the given church fiscal year (e.g., "2019").
 */
export function getPassedFiscalMonths(selectedYearStr: string): PassedFiscalMonthsInfo {
  const now = getAdjustedNow();
  const eth = gregorianToEthiopian(now.getFullYear(), now.getMonth() + 1, now.getDate());
  // In Ethiopian church fiscal year, Hamle (11) starts the next fiscal year.
  const currentFiscalYear = eth.month >= 11 ? eth.year + 1 : eth.year;
  const selectedYear = parseInt(String(selectedYearStr || '').trim(), 10) || currentFiscalYear;

  const isPastYear = selectedYear < currentFiscalYear;
  const isFutureYear = selectedYear > currentFiscalYear;

  let passedCount = 0;
  let currentFiscalMonthLabel = 'ጳጉሜን';

  if (isPastYear) {
    passedCount = 12;
    currentFiscalMonthLabel = 'ሰኔ (ተጠናቋል)';
  } else if (isFutureYear) {
    passedCount = 0;
    currentFiscalMonthLabel = 'ገና አልጀመረም';
  } else if (eth.month === 13) {
    // ጳጉሜን falls right after ነሐሴ (index 1 completed, 2 months passed)
    passedCount = 2;
    currentFiscalMonthLabel = 'ጳጉሜን';
  } else {
    const idx = ETH_MONTH_TO_FISCAL_INDEX[eth.month] ?? 0;
    passedCount = idx;
    currentFiscalMonthLabel = EVANGELISM_FISCAL_MONTH_LIST[idx]?.am || '';
  }

  return {
    currentEthYear: eth.year,
    currentEthMonth: eth.month,
    currentFiscalYear,
    currentFiscalMonthLabel,
    passedMonthKeys: EVANGELISM_FISCAL_MONTH_LIST.slice(0, passedCount).map((m) => m.key),
    isPastYear,
    isFutureYear
  };
}

export function getMonthLabelAm(key: EvangelismFiscalMonthKey): string {
  return EVANGELISM_FISCAL_MONTH_LIST.find((m) => m.key === key)?.am || key;
}

export interface ChapelOverdueGroup {
  chapel: string;
  isUnassigned: boolean;
  members: EvangelismUnpaidMemberEntry[];
  totalExpectedEstimate: number;
}

export interface OverdueDetectionResult {
  byChapel: ChapelOverdueGroup[];
  unassigned: EvangelismUnpaidMemberEntry[];
  totalUnpaidCount: number;
  payingMembersChecked: number;
}

const MONTH_INDEX_MAP = new Map<EvangelismFiscalMonthKey, number>(
  EVANGELISM_FISCAL_MONTH_LIST.map((m, idx) => [m.key, idx])
);

/**
 * Finds all active paying Gospel Ministry members who missed payment in any of `targetMonthKeys`
 * and groups them cleanly by official chapel.
 */
export function detectOverdueEvangelismByChapel(params: {
  year: string;
  records: EvangelismPaymentPledgeRecord[];
  churchMembers: ChurchMember[];
  targetMonthKeys: EvangelismFiscalMonthKey[];
  smartStartFromFirstPayment?: boolean;
}): OverdueDetectionResult {
  const {
    year,
    records,
    churchMembers,
    targetMonthKeys,
    smartStartFromFirstPayment = true
  } = params;

  const sortedTargetKeys = [...targetMonthKeys].sort(
    (a, b) => (MONTH_INDEX_MAP.get(a) ?? 0) - (MONTH_INDEX_MAP.get(b) ?? 0)
  );

  if (sortedTargetKeys.length === 0) {
    return { byChapel: [], unassigned: [], totalUnpaidCount: 0, payingMembersChecked: 0 };
  }

  const memberById = new Map<number, ChurchMember>();
  const memberByNormName = new Map<string, ChurchMember>();
  churchMembers.forEach((m) => {
    memberById.set(m.id, m);
    const k = normalizeAmharicSearchText(m.name);
    if (k && !memberByNormName.has(k)) memberByNormName.set(k, m);
  });

  const yearRecords = records.filter((r) => String(r.year || year) === String(year));
  const chapelBuckets = new Map<string, EvangelismUnpaidMemberEntry[]>();
  const unassigned: EvangelismUnpaidMemberEntry[] = [];

  let payingMembersChecked = 0;
  let totalUnpaidCount = 0;

  const visitedMasterIds = new Set<number>();

  yearRecords.forEach((rec) => {
    const cleanName = String(rec.memberName || '').trim();
    if (!cleanName) return;

    const monthly = rec.monthlyPayments || {};
    const pledged = Math.max(0, Number(rec.pledgedAmount) || 0);

    // Find indices of months with actual payments > 0
    const paidIndices: number[] = [];
    EVANGELISM_FISCAL_MONTH_LIST.forEach((m, idx) => {
      if ((Number(monthly[m.key]) || 0) > 0) paidIndices.push(idx);
    });

    const master =
      (rec.linkedMemberId !== undefined ? memberById.get(rec.linkedMemberId) : undefined) ||
      memberByNormName.get(normalizeAmharicSearchText(cleanName));
    if (master) visitedMasterIds.add(master.id);

    const isPayingMember =
      pledged > 0 || paidIndices.length > 0 || master?.evangelismStatus === 'paying';
    if (!isPayingMember) return;

    payingMembersChecked++;

    const firstPaidIdx = paidIndices.length > 0 ? Math.min(...paidIndices) : -1;

    const unpaidKeys = sortedTargetKeys.filter((mKey) => {
      const idx = MONTH_INDEX_MAP.get(mKey) ?? 0;
      const paidVal = Number(monthly[mKey]) || 0;
      if (paidVal > 0) return false;
      // When smart mode is enabled and member has prior payments but no annual pledge forcing Hamle start,
      // only flag missed months from their earliest paid month forward.
      if (smartStartFromFirstPayment && firstPaidIdx !== -1 && idx < firstPaidIdx) {
        return false;
      }
      return true;
    });

    if (unpaidKeys.length === 0) return;

    totalUnpaidCount++;
    const entry: EvangelismUnpaidMemberEntry = {
      memberId: master?.id ?? rec.linkedMemberId,
      memberCode: rec.memberCode || master?.memberCode,
      memberName: cleanName,
      phone: rec.phone || master?.phone,
      pledgedAmount: pledged > 0 ? pledged : undefined,
      unpaidMonthKeys: unpaidKeys,
      unpaidMonthLabels: unpaidKeys.map(getMonthLabelAm)
    };

    const rawChapel = rec.chapel || master?.chapel || '';
    const officialChapel = rawChapel.trim() ? mapToOfficialChapel(rawChapel) : '';

    if (!officialChapel) {
      unassigned.push(entry);
    } else {
      const arr = chapelBuckets.get(officialChapel) || [];
      arr.push(entry);
      chapelBuckets.set(officialChapel, arr);
    }
  });

  // Also include Church Master members explicitly marked evangelismStatus === 'paying'
  // who have no payment record row yet for this year
  churchMembers.forEach((cm) => {
    if (visitedMasterIds.has(cm.id)) return;
    if (cm.evangelismStatus !== 'paying') return;
    const cleanName = String(cm.name || '').trim();
    if (!cleanName) return;

    payingMembersChecked++;
    totalUnpaidCount++;

    const entry: EvangelismUnpaidMemberEntry = {
      memberId: cm.id,
      memberCode: cm.memberCode,
      memberName: cleanName,
      phone: cm.phone,
      unpaidMonthKeys: sortedTargetKeys,
      unpaidMonthLabels: sortedTargetKeys.map(getMonthLabelAm)
    };

    const rawChapel = cm.chapel || '';
    const officialChapel = rawChapel.trim() ? mapToOfficialChapel(rawChapel) : '';

    if (!officialChapel) {
      unassigned.push(entry);
    } else {
      const arr = chapelBuckets.get(officialChapel) || [];
      arr.push(entry);
      chapelBuckets.set(officialChapel, arr);
    }
  });

  const byChapel: ChapelOverdueGroup[] = Array.from(chapelBuckets.entries())
    .map(([chapel, members]) => {
      const sortedMembers = [...members].sort((a, b) =>
        a.memberName.localeCompare(b.memberName, 'am')
      );
      const totalExpectedEstimate = sortedMembers.reduce(
        (sum, m) => sum + (Number(m.pledgedAmount) || 0) * m.unpaidMonthKeys.length,
        0
      );
      return {
        chapel,
        isUnassigned: false,
        members: sortedMembers,
        totalExpectedEstimate
      };
    })
    .sort((a, b) => b.members.length - a.members.length || a.chapel.localeCompare(b.chapel, 'am'));

  return {
    byChapel,
    unassigned,
    totalUnpaidCount,
    payingMembersChecked
  };
}

function memberIdentityKey(entry: { memberId?: number; memberName: string }): string {
  const normName = normalizeAmharicSearchText(entry.memberName);
  return entry.memberId !== undefined ? `id:${entry.memberId}` : `name:${normName}`;
}

export function buildPaidConfirmationMessage(
  memberName: string,
  monthLabel: string,
  amountPaid: number
): string {
  return `${memberName} የ${monthLabel} ወር ክፍያ (${amountPaid.toLocaleString()} ብር) ከፍለዋል።`;
}

export interface ReconcileOverdueAlertsResult {
  nextAlerts: EvangelismOverdueAlert[];
  changed: boolean;
  newAutoCount: number;
  newlyConfirmedCount: number;
}

/**
 * Automatically reconciles Gospel Ministry overdue alerts:
 * 1. Checks every existing alert (auto or manual): when a previously-unpaid member pays
 *    any flagged month, removes that month from unpaidMembers, records a confirmation
 *    message inside `paymentConfirmations`, and auto-resolves the alert once all are paid.
 * 2. Automatically creates/updates per-chapel overdue alerts for newly missed passed
 *    months in `autoCreateYear` (without duplicating any (member, month) already tracked
 *    on an active alert for that chapel).
 */
export function reconcileEvangelismOverdueAlerts(params: {
  alerts: EvangelismOverdueAlert[];
  records: EvangelismPaymentPledgeRecord[];
  churchMembers: ChurchMember[];
  autoCreateYear?: string;
}): ReconcileOverdueAlertsResult {
  const { alerts, records, churchMembers, autoCreateYear } = params;
  const nowIso = new Date().toISOString();

  // Build quick lookup of payment records by year -> memberId / normalized name
  const recordsByYearId = new Map<string, Map<number, EvangelismPaymentPledgeRecord>>();
  const recordsByYearName = new Map<string, Map<string, EvangelismPaymentPledgeRecord>>();

  records.forEach((rec) => {
    const yr = String(rec.year || autoCreateYear || '').trim();
    if (!yr) return;
    if (rec.linkedMemberId !== undefined) {
      let idMap = recordsByYearId.get(yr);
      if (!idMap) {
        idMap = new Map();
        recordsByYearId.set(yr, idMap);
      }
      idMap.set(rec.linkedMemberId, rec);
    }
    const norm = normalizeAmharicSearchText(rec.memberName);
    if (norm) {
      let nameMap = recordsByYearName.get(yr);
      if (!nameMap) {
        nameMap = new Map();
        recordsByYearName.set(yr, nameMap);
      }
      nameMap.set(norm, rec);
    }
  });

  const findPaymentForEntry = (
    year: string,
    entry: EvangelismUnpaidMemberEntry
  ): EvangelismPaymentPledgeRecord | undefined => {
    if (entry.memberId !== undefined) {
      const byId = recordsByYearId.get(year)?.get(entry.memberId);
      if (byId) return byId;
    }
    const norm = normalizeAmharicSearchText(entry.memberName);
    return norm ? recordsByYearName.get(year)?.get(norm) : undefined;
  };

  let changed = false;
  let newlyConfirmedCount = 0;
  let newAutoCount = 0;

  // Step 1: Reconcile existing alerts to record payment confirmations & auto-resolve paid alerts
  const nextAlerts: EvangelismOverdueAlert[] = alerts.map((alert) => {
    const yr = String(alert.year || '').trim();
    const existingConfirmations = alert.paymentConfirmations || [];
    const seenConfirmKeys = new Set<string>(
      existingConfirmations.map(
        (c) => `${normalizeAmharicSearchText(c.memberName)}::${c.monthKey}`
      )
    );

    const addedConfirmations: EvangelismPaidConfirmation[] = [];
    let alertMutated = false;

    const updatedUnpaidMembers: EvangelismUnpaidMemberEntry[] = [];

    (alert.unpaidMembers || []).forEach((entry) => {
      const rec = findPaymentForEntry(yr, entry);
      if (!rec) {
        updatedUnpaidMembers.push(entry);
        return;
      }

      const remainingKeys: EvangelismFiscalMonthKey[] = [];
      entry.unpaidMonthKeys.forEach((mKey) => {
        const paidVal = Number(rec.monthlyPayments?.[mKey]) || 0;
        if (paidVal > 0) {
          alertMutated = true;
          const mLabel = getMonthLabelAm(mKey);
          const dedupKey = `${normalizeAmharicSearchText(entry.memberName)}::${mKey}`;
          if (!seenConfirmKeys.has(dedupKey)) {
            seenConfirmKeys.add(dedupKey);
            newlyConfirmedCount++;
            addedConfirmations.push({
              memberId: entry.memberId ?? rec.linkedMemberId,
              memberCode: entry.memberCode || rec.memberCode,
              memberName: entry.memberName,
              monthKey: mKey,
              monthLabel: mLabel,
              amountPaid: paidVal,
              confirmedAt: nowIso,
              message: buildPaidConfirmationMessage(entry.memberName, mLabel, paidVal)
            });
          }
        } else {
          remainingKeys.push(mKey);
        }
      });

      if (remainingKeys.length > 0) {
        if (remainingKeys.length !== entry.unpaidMonthKeys.length) {
          updatedUnpaidMembers.push({
            ...entry,
            unpaidMonthKeys: remainingKeys,
            unpaidMonthLabels: remainingKeys.map(getMonthLabelAm)
          });
        } else {
          updatedUnpaidMembers.push(entry);
        }
      } else {
        alertMutated = true;
      }
    });

    if (!alertMutated && addedConfirmations.length === 0) {
      return alert;
    }

    changed = true;
    const mergedConfirmations = [...addedConfirmations, ...existingConfirmations];
    const allCleared = updatedUnpaidMembers.length === 0;

    return {
      ...alert,
      unpaidMembers: updatedUnpaidMembers,
      paymentConfirmations: mergedConfirmations,
      status: allCleared ? 'resolved' : alert.status,
      resolvedAt: allCleared ? alert.resolvedAt || nowIso : alert.resolvedAt,
      lastUpdatedAt: nowIso
    };
  });

  // Step 2: Automatically create/update alerts for passed months in the active fiscal year
  if (autoCreateYear) {
    const passedInfo = getPassedFiscalMonths(autoCreateYear);
    const hasYearContext =
      !passedInfo.isFutureYear &&
      !passedInfo.isPastYear &&
      passedInfo.passedMonthKeys.length > 0 &&
      (records.some((r) => String(r.year || autoCreateYear) === String(autoCreateYear)) ||
        churchMembers.some((m) => m.evangelismStatus === 'paying'));

    if (hasYearContext) {
      const detection = detectOverdueEvangelismByChapel({
        year: autoCreateYear,
        records,
        churchMembers,
        targetMonthKeys: passedInfo.passedMonthKeys,
        smartStartFromFirstPayment: true
      });

      const cycleKey = `${autoCreateYear}::${passedInfo.passedMonthKeys.join(',')}`;

      detection.byChapel.forEach((group) => {
        const officialChapel = mapToOfficialChapel(group.chapel);
        // Gather (memberKey::monthKey) already tracked on any active alert for this year & chapel
        // (or already handled in a resolved auto alert for the exact same month cycleKey)
        const coveredPairs = new Set<string>();
        nextAlerts.forEach((a) => {
          if (
            String(a.year) !== String(autoCreateYear) ||
            mapToOfficialChapel(a.chapel) !== officialChapel
          ) {
            return;
          }
          const isRelevantActive = a.status === 'active';
          const isSameCycleResolvedAuto =
            a.status === 'resolved' && a.isAutoGenerated && a.autoCycleKey === cycleKey;
          if (!isRelevantActive && !isSameCycleResolvedAuto) return;

          (a.unpaidMembers || []).forEach((m) => {
            const mk = memberIdentityKey(m);
            const normKey = `name:${normalizeAmharicSearchText(m.memberName)}`;
            m.unpaidMonthKeys.forEach((monthKey) => {
              coveredPairs.add(`${mk}::${monthKey}`);
              coveredPairs.add(`${normKey}::${monthKey}`);
            });
          });
        });

        const uncoveredMembers: EvangelismUnpaidMemberEntry[] = [];
        group.members.forEach((m) => {
          const mk = memberIdentityKey(m);
          const normKey = `name:${normalizeAmharicSearchText(m.memberName)}`;
          const newMonthKeys = m.unpaidMonthKeys.filter(
            (monthKey) =>
              !coveredPairs.has(`${mk}::${monthKey}`) &&
              !coveredPairs.has(`${normKey}::${monthKey}`)
          );
          if (newMonthKeys.length > 0) {
            uncoveredMembers.push({
              ...m,
              unpaidMonthKeys: newMonthKeys,
              unpaidMonthLabels: newMonthKeys.map(getMonthLabelAm)
            });
          }
        });

        if (uncoveredMembers.length === 0) return;

        // If an active auto alert already exists for this chapel & year, merge cleanly into it
        const existingAutoIdx = nextAlerts.findIndex(
          (a) =>
            a.status === 'active' &&
            a.isAutoGenerated &&
            String(a.year) === String(autoCreateYear) &&
            mapToOfficialChapel(a.chapel) === officialChapel
        );

        if (existingAutoIdx !== -1) {
          const existing = nextAlerts[existingAutoIdx];
          const mergedMembersMap = new Map<string, EvangelismUnpaidMemberEntry>();
          (existing.unpaidMembers || []).forEach((m) => {
            mergedMembersMap.set(memberIdentityKey(m), { ...m });
          });

          uncoveredMembers.forEach((m) => {
            const mk = memberIdentityKey(m);
            const prev = mergedMembersMap.get(mk);
            if (!prev) {
              mergedMembersMap.set(mk, { ...m });
            } else {
              const combinedKeys = Array.from(
                new Set([...prev.unpaidMonthKeys, ...m.unpaidMonthKeys])
              ).sort((a, b) => (MONTH_INDEX_MAP.get(a) ?? 0) - (MONTH_INDEX_MAP.get(b) ?? 0));
              mergedMembersMap.set(mk, {
                ...prev,
                memberCode: prev.memberCode || m.memberCode,
                phone: prev.phone || m.phone,
                pledgedAmount: prev.pledgedAmount ?? m.pledgedAmount,
                unpaidMonthKeys: combinedKeys,
                unpaidMonthLabels: combinedKeys.map(getMonthLabelAm)
              });
            }
          });

          const mergedCheckedKeys = Array.from(
            new Set([...existing.checkedMonthKeys, ...passedInfo.passedMonthKeys])
          ).sort((a, b) => (MONTH_INDEX_MAP.get(a) ?? 0) - (MONTH_INDEX_MAP.get(b) ?? 0));

          nextAlerts[existingAutoIdx] = {
            ...existing,
            checkedMonthKeys: mergedCheckedKeys,
            checkedMonthLabels: mergedCheckedKeys.map(getMonthLabelAm),
            unpaidMembers: Array.from(mergedMembersMap.values()).sort((a, b) =>
              a.memberName.localeCompare(b.memberName, 'am')
            ),
            autoCycleKey: cycleKey,
            lastUpdatedAt: nowIso
          };
          changed = true;
        } else {
          const newAlert: EvangelismOverdueAlert = {
            id: generateUniqueId(),
            year: String(autoCreateYear),
            chapel: officialChapel,
            sentAt: nowIso,
            sentByName: 'ሲስተም (በራሱ የመነጨ)',
            checkedMonthKeys: passedInfo.passedMonthKeys,
            checkedMonthLabels: passedInfo.passedMonthKeys.map(getMonthLabelAm),
            unpaidMembers: uncoveredMembers.sort((a, b) =>
              a.memberName.localeCompare(b.memberName, 'am')
            ),
            status: 'active',
            isAutoGenerated: true,
            autoCycleKey: cycleKey,
            note: 'ወርሃዊ ክፍያቸው ያልተመዘገበ አባላት በራሱ ተለይተው ተልከዋል፤ ክፍያ ሲፈጸም ማረጋገጫ እዚህ ይመዘገባል።',
            paymentConfirmations: [],
            lastUpdatedAt: nowIso
          };
          nextAlerts.unshift(newAlert);
          changed = true;
          newAutoCount++;
        }
      });
    }
  }

  return { nextAlerts, changed, newAutoCount, newlyConfirmedCount };
}

export function formatOverdueAlertSummaryText(alert: EvangelismOverdueAlert): string {
  const header = [
    `የወንጌል አገልግሎት — ያልተከፈለ ወርሃዊ ክፍያ ማሳወቂያ${alert.isAutoGenerated ? ' (በራሱ የተላከ)' : ''}`,
    `ቻፕል፦ ${alert.chapel}`,
    `ዓመተ ምሕረት፦ ${alert.year} ዓ/ም`,
    `የተፈተሹ ወራት፦ ${alert.checkedMonthLabels.join('፣ ')}`,
    `ቀሪ ያልከፈሉ አባላት፦ ${alert.unpaidMembers.length}`,
    alert.note ? `ማሳሰቢያ፦ ${alert.note}` : '',
    '-----------------------------------'
  ]
    .filter(Boolean)
    .join('\n');

  const lines = alert.unpaidMembers.map(
    (m, i) =>
      `${i + 1}. ${m.memberName}${m.memberCode ? ` (${m.memberCode})` : ''} — ያልከፈሉበት ወር፦ ${m.unpaidMonthLabels.join('፣ ')}${m.phone ? ` | ስልክ፦ ${m.phone}` : ''}`
  );

  const confirmations = alert.paymentConfirmations || [];
  const confirmSection =
    confirmations.length > 0
      ? `\n\n✓ የተከፈሉ / የተረጋገጡ ክፍያዎች (${confirmations.length}):\n${confirmations
          .map((c, i) => `${i + 1}. ${c.message}`)
          .join('\n')}`
      : '';

  return `${header}\n${lines.length > 0 ? lines.join('\n') : 'ሁሉም አባላት ክፍያቸውን ፈጽመዋል።'}${confirmSection}`;
}

export function exportOverdueAlertToExcel(alert: EvangelismOverdueAlert): void {
  const wb = XLSX.utils.book_new();
  const rows: Array<Array<string | number>> = [
    ['የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ'],
    [`የወንጌል አገልግሎት ያልከፈሉ አባላት ዝርዝር ማሳወቂያ — ${alert.chapel} (${alert.year} ዓ/ም)`],
    [
      `የተፈተሹ ወራት፦ ${alert.checkedMonthLabels.join('፣ ')} | ቀሪ ያልከፈሉ፦ ${alert.unpaidMembers.length}${
        alert.isAutoGenerated ? ' | ራሱ በራሱ የተላከ' : ''
      }`
    ],
    alert.note ? [`ማሳሰቢያ፦ ${alert.note}`] : [],
    [],
    ['ተ.ቁ', 'የአባል ስም', 'የአባል ኮድ', 'ስልክ', 'ቃል የገቡት (ብር)', 'ያልከፈሉበት ወር / ወራት', 'ያልተከፈሉ ወራት ብዛት'],
    ...alert.unpaidMembers.map((m, i) => [
      i + 1,
      m.memberName,
      m.memberCode || '—',
      m.phone || '—',
      m.pledgedAmount || '',
      m.unpaidMonthLabels.join('፣ '),
      m.unpaidMonthKeys.length
    ])
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 6 } }
  ];
  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 20 },
    { wch: 16 },
    { wch: 16 },
    { wch: 34 },
    { wch: 18 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'ያልከፈሉ_አባላት');

  if (alert.paymentConfirmations && alert.paymentConfirmations.length > 0) {
    const confirmRows: Array<Array<string | number>> = [
      ['የተከፈሉ / የተረጋገጡ ክፍያዎች መዝገብ'],
      [`ቻፕል፦ ${alert.chapel} (${alert.year} ዓ/ም)`],
      [],
      ['ተ.ቁ', 'የአባል ስም', 'የተከፈለው ወር', 'መጠን (ብር)', 'የማረጋገጫ መልዕክት', 'የተረጋገጠበት ቀን'],
      ...alert.paymentConfirmations.map((c, i) => [
        i + 1,
        c.memberName,
        c.monthLabel,
        c.amountPaid,
        c.message,
        new Date(c.confirmedAt).toLocaleDateString()
      ])
    ];
    const wsConfirm = XLSX.utils.aoa_to_sheet(confirmRows);
    wsConfirm['!cols'] = [
      { wch: 6 },
      { wch: 26 },
      { wch: 14 },
      { wch: 14 },
      { wch: 46 },
      { wch: 16 }
    ];
    XLSX.utils.book_append_sheet(wb, wsConfirm, 'የተከፈሉ_ማረጋገጫዎች');
  }

  const safeChapel = alert.chapel.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `የወንጌል_ያልከፈሉ_${safeChapel}_${alert.year}.xlsx`);
}
