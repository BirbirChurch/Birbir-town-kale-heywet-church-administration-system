import * as XLSX from 'xlsx';
import {
  ChapelEvangelismPartnerRecord,
  ChurchMember,
  DepartmentMemberRecord,
  EvangelismPaymentPledgeRecord
} from '../types';
import {
  mapToOfficialChapel,
  normalizeAmharicSearchText
} from './amharicSearchAndChapel';
import { generateUniqueId } from './idGenerator';

export const REMARK_PAYING = 'እየከፈለ ነው';
export const REMARK_PLEDGED_ONLY = 'ቃል ብቻ';

const LEGACY_DEFAULT_REMARKS = new Set([
  'ከወንጌል አገልግሎት (እየከፈለ ያለ)',
  'ከወንጌል አገልግሎት (ቃል የገባ)'
]);

export function buildPartnerFormTitle(year: string, chapel?: string | null): string {
  const base = `የ${year} ዓ/ም ብርብር ከተማ ቃለ ሕይወት ቤተክርስቲያን ለወንጌል ማሕበርተኛ አባልነት መመዝገቢያ ቅጽ`;
  return chapel ? `${base} — ${chapel}` : base;
}

export function memberTypeLabel(type?: ChapelEvangelismPartnerRecord['memberType']): string {
  if (type === 'new') return 'አዲስ';
  if (type === 'existing') return 'ነባር';
  return '';
}

function hasAnyMonthlyPayment(rec: EvangelismPaymentPledgeRecord): boolean {
  const m = rec.monthlyPayments;
  if (!m) return false;
  return Object.values(m).some((v) => Number(v) > 0);
}

function isPayingStatusText(status?: string): boolean {
  const s = String(status || '').trim().toLowerCase();
  return s.includes('እየከፈለ') || s.includes('paying');
}

function extractOfficialChapelFromText(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  return mapToOfficialChapel(clean.replace(/^ከ/, '').replace(/ዋና\s*ቋት$/g, '').trim());
}

export interface SyncPayingToPartnerResult {
  nextRecords: ChapelEvangelismPartnerRecord[];
  changed: boolean;
  addedCount: number;
  updatedCount: number;
}

/**
 * Automatically populates paying or pledged Gospel Ministry members into the
 * Chapel Gospel Partner Membership Registration form without creating duplicates
 * or overwriting user edits.
 */
export function syncPayingEvangelismToPartnerRecords(params: {
  year: string;
  records: ChapelEvangelismPartnerRecord[];
  evangPaymentRecords: EvangelismPaymentPledgeRecord[];
  churchMembers: ChurchMember[];
  evangMembers: DepartmentMemberRecord[];
  skipNormKeys?: Set<string>;
}): SyncPayingToPartnerResult {
  const {
    year,
    records,
    evangPaymentRecords,
    churchMembers,
    evangMembers,
    skipNormKeys
  } = params;

  const yearStr = String(year);
  const memberById = new Map<number, ChurchMember>();
  const memberByNorm = new Map<string, ChurchMember>();
  churchMembers.forEach((m) => {
    memberById.set(m.id, m);
    const norm = normalizeAmharicSearchText(m.name);
    if (norm && !memberByNorm.has(norm)) memberByNorm.set(norm, m);
  });

  const nextRecords = records.map((r) => r);
  const idxByMemberId = new Map<number, number>();
  const idxByNormName = new Map<string, number>();

  nextRecords.forEach((r, idx) => {
    if (String(r.year || yearStr) !== yearStr) return;
    if (r.linkedMemberId !== undefined) idxByMemberId.set(r.linkedMemberId, idx);
    const norm = normalizeAmharicSearchText(r.memberName);
    if (norm) idxByNormName.set(norm, idx);
  });

  let changed = false;
  let addedCount = 0;
  let updatedCount = 0;
  const nowIso = new Date().toISOString();

  const upsertCandidate = (cand: {
    linkedMemberId?: number;
    memberCode?: string;
    memberName: string;
    pledgedAmount?: number;
    chapel?: string;
    phone?: string;
    defaultRemarks: string;
  }) => {
    const cleanName = String(cand.memberName || '').trim();
    if (!cleanName) return;
    const norm = normalizeAmharicSearchText(cleanName);
    if (!norm || skipNormKeys?.has(norm)) return;

    const existingIdx =
      (cand.linkedMemberId !== undefined ? idxByMemberId.get(cand.linkedMemberId) : undefined) ??
      idxByNormName.get(norm);

    const officialChapel = cand.chapel ? mapToOfficialChapel(cand.chapel) : '';

    if (existingIdx !== undefined) {
      const existing = nextRecords[existingIdx];
      let patchNeeded = false;
      const patch: Partial<ChapelEvangelismPartnerRecord> = {};

      if (existing.linkedMemberId === undefined && cand.linkedMemberId !== undefined) {
        patch.linkedMemberId = cand.linkedMemberId;
        patchNeeded = true;
      }
      if (!existing.memberCode && cand.memberCode) {
        patch.memberCode = cand.memberCode;
        patchNeeded = true;
      }
      const existingPledgeNum = Number(existing.pledgedAmount) || 0;
      if (existingPledgeNum <= 0 && cand.pledgedAmount && cand.pledgedAmount > 0) {
        patch.pledgedAmount = cand.pledgedAmount;
        patchNeeded = true;
      }
      if (!existing.chapel && officialChapel) {
        patch.chapel = officialChapel;
        patchNeeded = true;
      }
      if (!existing.phone && cand.phone) {
        patch.phone = cand.phone;
        patchNeeded = true;
      }
      if (!existing.memberType) {
        patch.memberType = 'existing';
        patchNeeded = true;
      }
      const currentRemarks = String(existing.remarks || '').trim();
      if (
        !currentRemarks ||
        LEGACY_DEFAULT_REMARKS.has(currentRemarks) ||
        (currentRemarks === REMARK_PLEDGED_ONLY && cand.defaultRemarks === REMARK_PAYING)
      ) {
        if (currentRemarks !== cand.defaultRemarks) {
          patch.remarks = cand.defaultRemarks;
          patchNeeded = true;
        }
      }

      if (patchNeeded) {
        nextRecords[existingIdx] = { ...existing, ...patch, updatedAt: nowIso };
        if (patch.linkedMemberId !== undefined) idxByMemberId.set(patch.linkedMemberId, existingIdx);
        changed = true;
        updatedCount++;
      }
      return;
    }

    const newRec: ChapelEvangelismPartnerRecord = {
      id: generateUniqueId(),
      year: yearStr,
      linkedMemberId: cand.linkedMemberId,
      memberCode: cand.memberCode,
      memberName: cleanName,
      pledgedAmount: cand.pledgedAmount && cand.pledgedAmount > 0 ? cand.pledgedAmount : '',
      chapel: officialChapel,
      phone: cand.phone || '',
      memberType: 'existing',
      remarks: cand.defaultRemarks,
      updatedAt: nowIso
    };
    const newIdx = nextRecords.push(newRec) - 1;
    if (newRec.linkedMemberId !== undefined) idxByMemberId.set(newRec.linkedMemberId, newIdx);
    idxByNormName.set(norm, newIdx);
    changed = true;
    addedCount++;
  };

  // 1. Gospel Ministry payment & pledge ledger records (highest fidelity: includes exact pledge)
  evangPaymentRecords.forEach((pr) => {
    if (String(pr.year || yearStr) !== yearStr) return;
    const pledged = Math.max(0, Number(pr.pledgedAmount) || 0);
    const hasPaid = hasAnyMonthlyPayment(pr);
    const master =
      (pr.linkedMemberId !== undefined ? memberById.get(pr.linkedMemberId) : undefined) ||
      memberByNorm.get(normalizeAmharicSearchText(pr.memberName));
    const isPaying = hasPaid || master?.evangelismStatus === 'paying';

    if (pledged <= 0 && !isPaying) return;

    upsertCandidate({
      linkedMemberId: master?.id ?? pr.linkedMemberId,
      memberCode: pr.memberCode || master?.memberCode,
      memberName: pr.memberName,
      pledgedAmount: pledged > 0 ? pledged : undefined,
      chapel: pr.chapel || master?.chapel,
      phone: pr.phone || master?.phone,
      defaultRemarks: isPaying ? REMARK_PAYING : REMARK_PLEDGED_ONLY
    });
  });

  // 2. Church Master Registry members marked as paying in Gospel Ministry
  churchMembers.forEach((cm) => {
    if (cm.evangelismStatus !== 'paying') return;
    upsertCandidate({
      linkedMemberId: cm.id,
      memberCode: cm.memberCode,
      memberName: cm.name,
      chapel: cm.chapel,
      phone: cm.phone,
      defaultRemarks: REMARK_PAYING
    });
  });

  // 3. Gospel Ministry members list rows marked as paying
  evangMembers.forEach((em) => {
    if (!isPayingStatusText(em.status)) return;
    const master = memberByNorm.get(normalizeAmharicSearchText(em.name));
    upsertCandidate({
      linkedMemberId: master?.id,
      memberCode: master?.memberCode,
      memberName: em.name,
      chapel: master?.chapel || extractOfficialChapelFromText(em.notes),
      phone: em.phone || master?.phone,
      defaultRemarks: REMARK_PAYING
    });
  });

  return { nextRecords, changed, addedCount, updatedCount };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportPartnerRegistryToExcel(params: {
  year: string;
  chapel?: string | null;
  records: ChapelEvangelismPartnerRecord[];
  blankRows?: number;
  blankMode?: boolean;
}): void {
  const { year, chapel, records, blankRows = 25, blankMode = false } = params;
  const title = buildPartnerFormTitle(year, chapel);

  const dataRows: Array<Array<string | number>> = blankMode
    ? Array.from({ length: blankRows }, (_, i) => [i + 1, '', '', chapel || '', '', '', ''])
    : records.map((r, i) => [
        i + 1,
        r.memberName,
        r.pledgedAmount !== '' && r.pledgedAmount !== undefined && Number(r.pledgedAmount) > 0
          ? Number(r.pledgedAmount)
          : String(r.pledgedAmount || ''),
        r.chapel || chapel || '',
        r.phone || '',
        memberTypeLabel(r.memberType),
        r.remarks || ''
      ]);

  const rows: Array<Array<string | number>> = [
    [title],
    [],
    ['ተ.ቁ', 'ስም', 'ቃል የተገባ', 'ቻፕል', 'ስልክ ቁጥር', 'አዲስ / ነባር', 'ምርመራ'],
    ...dataRows
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }];
  ws['!cols'] = [
    { wch: 7 },
    { wch: 30 },
    { wch: 15 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 }
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'የወንጌል_ማሕበርተኛ_ቅጽ');
  const safeChapel = chapel ? `_${chapel.replace(/\s+/g, '_')}` : '';
  const suffix = blankMode ? '_ባዶ_ቅጽ' : '';
  XLSX.writeFile(wb, `የወንጌል_ማሕበርተኛ_መመዝገቢያ${safeChapel}_${year}${suffix}.xlsx`);
}

export function exportPartnerRegistryToWord(params: {
  year: string;
  chapel?: string | null;
  records: ChapelEvangelismPartnerRecord[];
  blankRows?: number;
  blankMode?: boolean;
}): void {
  const { year, chapel, records, blankRows = 25, blankMode = false } = params;
  const title = buildPartnerFormTitle(year, chapel);

  const bodyRows = blankMode
    ? Array.from(
        { length: blankRows },
        (_, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>${escapeHtml(chapel || '')}</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
        <td>&nbsp;</td>
      </tr>`
      ).join('')
    : records
        .map(
          (r, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td>${escapeHtml(r.memberName)}</td>
        <td style="text-align:right;">${escapeHtml(String(r.pledgedAmount ?? ''))}</td>
        <td>${escapeHtml(r.chapel || chapel || '')}</td>
        <td>${escapeHtml(r.phone || '')}</td>
        <td style="text-align:center;">${escapeHtml(memberTypeLabel(r.memberType))}</td>
        <td>${escapeHtml(r.remarks || '')}</td>
      </tr>`
        )
        .join('');

  const html = `
<!DOCTYPE html>
<html lang="am">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: 'Nyala', 'Ebrima', 'Noto Sans Ethiopic', Arial, sans-serif; color: #0f172a; margin: 0; }
    h2 { text-align: center; color: #1e3a8a; font-size: 15px; margin: 0 0 10px 0; border-bottom: 2.5px solid #1e3a8a; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th { background: #1e3a8a; color: #ffffff; border: 1px solid #1e3a8a; padding: 7px 6px; font-weight: bold; }
    td { border: 1px solid #64748b; padding: 6px; height: 22px; }
    .footer { margin-top: 12px; font-size: 10px; color: #475569; border-top: 1px solid #cbd5e1; padding-top: 5px; }
  </style>
</head>
<body>
  <h2>${escapeHtml(title)}</h2>
  <table>
    <thead>
      <tr>
        <th style="width:7%;">ተ.ቁ</th>
        <th style="width:27%;">ስም</th>
        <th style="width:13%;">ቃል የተገባ</th>
        <th style="width:13%;">ቻፕል</th>
        <th style="width:14%;">ስልክ ቁጥር</th>
        <th style="width:11%;">አዲስ / ነባር</th>
        <th style="width:15%;">ምርመራ</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
    </tbody>
  </table>
  <div class="footer">${escapeHtml(buildPartnerFormTitle(year, null))}</div>
</body>
</html>`.trim();

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeChapel = chapel ? `_${chapel.replace(/\s+/g, '_')}` : '';
  const suffix = blankMode ? '_ባዶ_ቅጽ' : '';
  a.href = url;
  a.download = `የወንጌል_ማሕበርተኛ_መመዝገቢያ${safeChapel}_${year}${suffix}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
