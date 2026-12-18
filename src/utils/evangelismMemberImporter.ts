import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChurchMember,
  DepartmentMemberRecord,
  EvangelismMemberStatus
} from '../types';
import { DEFAULT_CHAPELS } from '../constants/initialData';
import { generateUniqueId } from './idGenerator';
import {
  mapToOfficialChapel,
  normalizeAmharicSearchText
} from './amharicSearchAndChapel';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type EvangelismImportStatusKey =
  | 'paying'
  | 'active_unpaid'
  | 'discontinued'
  | 'not_participating';

export const IMPORT_STATUS_STORED_MAP: Record<EvangelismImportStatusKey, string> = {
  paying: 'እየከፈለ ያለ',
  active_unpaid: 'ንቁ',
  discontinued: 'ሙሉ በሙሉ ያቋረጠ',
  not_participating: 'ሙሉ በሙሉ ያልተሳተፈ'
};

export const IMPORT_STATUS_MASTER_MAP: Record<
  EvangelismImportStatusKey,
  EvangelismMemberStatus
> = {
  paying: 'paying',
  active_unpaid: 'unpaid',
  discontinued: 'discontinued',
  not_participating: 'not_member'
};

export interface ParsedEvangelismMemberCandidate {
  tempId: string;
  name: string;
  gender: 'ወ' | 'ሴ';
  age?: number | string;
  phone?: string;
  chapel?: string;
  roleOrClass: string;
  educationOrLevel?: string;
  statusKey: EvangelismImportStatusKey;
  notes?: string;
  matchedChurchMemberId?: number;
  sourceLabel?: string;
}

export interface EvangelismFileParseResult {
  fileName: string;
  fileKind: 'excel' | 'word' | 'pdf' | 'text';
  records: ParsedEvangelismMemberCandidate[];
  skippedRows: number;
  warnings: string[];
}

const normalizeGenderValue = (raw?: string): 'ወ' | 'ሴ' | null => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;
  if (
    s === 'ሴ' ||
    s === 'ሴት' ||
    s === 'f' ||
    s === 'female' ||
    s === 'woman' ||
    s.startsWith('ሴ')
  ) {
    return 'ሴ';
  }
  if (
    s === 'ወ' ||
    s === 'ወንድ' ||
    s === 'm' ||
    s === 'male' ||
    s === 'man' ||
    s.startsWith('ወ')
  ) {
    return 'ወ';
  }
  return null;
};

export const detectEvangelismStatusFromText = (
  raw?: string
): EvangelismImportStatusKey | null => {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;

  if (
    s.includes('ያቋረጠ') ||
    s.includes('አቋርጧል') ||
    s.includes('አቋረጡ') ||
    s.includes('ያቋረጡ') ||
    s.includes('discontinu') ||
    s.includes('stopped') ||
    s.includes('quit') ||
    s.includes('dropped')
  ) {
    return 'discontinued';
  }

  if (
    s.includes('ያልተሳተፈ') ||
    s.includes('ያልተሳተፉ') ||
    s.includes('አልተሳተፈ') ||
    s.includes('አባል ያልሆነ') ||
    s.includes('not participating') ||
    s.includes('non-participating') ||
    s.includes('non participating') ||
    s.includes('not_member') ||
    s.includes('not member')
  ) {
    return 'not_participating';
  }

  if (
    s.includes('እየከፈለ') ||
    s.includes('እየከፈሉ') ||
    s.includes('የሚከፍል') ||
    s.includes('የሚከፍሉ') ||
    s.includes('ከፋይ') ||
    s.includes('paying') ||
    s.includes('paid') ||
    s.includes('contribut')
  ) {
    return 'paying';
  }

  if (
    s.includes('ክፍያ ያልጀመረ') ||
    s.includes('የማይከፍል') ||
    s.includes('unpaid') ||
    s.includes('active_unpaid') ||
    s === 'ንቁ' ||
    s === 'active' ||
    s === 'አባል' ||
    s.includes('ንቁ አባል')
  ) {
    return 'active_unpaid';
  }

  return null;
};

const extractPhoneFromCell = (raw?: string): string | null => {
  const cleaned = String(raw || '')
    .replace(/[\s\-()]/g, '')
    .trim();
  if (!cleaned) return null;
  if (/^(?:\+?251|0)?[79]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\d{9,13}$/.test(cleaned) && !/^\d{1,3}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
};

const detectChapelInText = (raw?: string): string | null => {
  const s = String(raw || '').trim();
  if (!s) return null;
  const lower = s.toLowerCase();
  const matchedDefault = DEFAULT_CHAPELS.find((ch) => {
    const base = ch.replace(' ቻፕል', '').trim().toLowerCase();
    return lower === ch.toLowerCase() || (base && lower.includes(base));
  });
  if (matchedDefault) return matchedDefault;
  if (lower.includes('ቻፕል') || lower.includes('chapel')) {
    return mapToOfficialChapel(s);
  }
  return null;
};

const isSummaryOrHeaderNoise = (cells: string[]): boolean => {
  const joined = cells.join(' ').trim().toLowerCase();
  if (!joined || joined.length < 2) return true;
  if (
    (joined.includes('ተ.ቁ') || joined.includes('no.') || joined.includes('s/n')) &&
    (joined.includes('ስም') || joined.includes('name'))
  ) {
    return true;
  }
  if (
    joined.startsWith('ድምር') ||
    joined.startsWith('ጠቅላላ') ||
    joined === 'total' ||
    joined.startsWith('subtotal') ||
    joined.startsWith('የታተመበት') ||
    joined.startsWith('printed') ||
    joined.includes('ከቤተክርስቲያኒቱ አባላት አንጻር') ||
    joined.includes('ዝርዝር የአባላት ተሳትፎ መዝገብ')
  ) {
    return true;
  }
  return false;
};

const isSectionHeadingRow = (cells: string[]): EvangelismImportStatusKey | null => {
  const nonEmpty = cells.map((c) => c.trim()).filter(Boolean);
  if (nonEmpty.length === 0 || nonEmpty.length > 2) return null;
  const text = nonEmpty.join(' ');
  // Pure status heading like "3. እየከፈሉ ያሉ አባላት" or "4. ያቋረጡ"
  if (text.length <= 75) {
    const status = detectEvangelismStatusFromText(text);
    if (
      status &&
      (text.includes('ዝርዝር') ||
        text.includes('አባላት') ||
        text.includes('ያሉ') ||
        text.includes('ያቋረጡ') ||
        text.includes('ያልተሳተፉ') ||
        text.includes('members') ||
        text.includes('list') ||
        /^\d+\./.test(text))
    ) {
      return status;
    }
  }
  return null;
};

export const rowsToEvangelismCandidates = (params: {
  rows: string[][];
  defaultStatus: EvangelismImportStatusKey;
  churchMembers: ChurchMember[];
  sourceLabel?: string;
}): { records: ParsedEvangelismMemberCandidate[]; skipped: number } => {
  const { rows, defaultStatus, churchMembers, sourceLabel } = params;
  const records: ParsedEvangelismMemberCandidate[] = [];
  let skipped = 0;

  if (!rows || rows.length === 0) return { records, skipped };

  // Build quick ChurchMember lookup by normalized name and phone
  const churchByNormName = new Map<string, ChurchMember>();
  const churchByPhone = new Map<string, ChurchMember>();
  churchMembers.forEach((cm) => {
    const k = normalizeAmharicSearchText(cm.name || '');
    if (k && !churchByNormName.has(k)) churchByNormName.set(k, cm);
    const p = extractPhoneFromCell(cm.phone);
    if (p && !churchByPhone.has(p)) churchByPhone.set(p, cm);
  });

  // Detect header columns if present within first 8 rows
  let headerIdx = -1;
  let colName = -1;
  let colGender = -1;
  let colAge = -1;
  let colPhone = -1;
  let colChapel = -1;
  let colRole = -1;
  let colEducation = -1;
  let colStatus = -1;
  let colNotes = -1;

  for (let r = 0; r < Math.min(8, rows.length); r++) {
    const lowerCells = rows[r].map((c) => String(c || '').trim().toLowerCase());
    const nameIdx = lowerCells.findIndex(
      (h) =>
        h.includes('ሙሉ ስም') ||
        h === 'ስም' ||
        h.includes('የአባል ስም') ||
        h === 'name' ||
        h.includes('full name') ||
        h.includes('member name')
    );
    if (nameIdx !== -1) {
      headerIdx = r;
      colName = nameIdx;
      colGender = lowerCells.findIndex(
        (h) =>
          h.includes('ጾታ') ||
          h.includes('ፆታ') ||
          h === 'gender' ||
          h === 'sex' ||
          h.includes('ወ/ሴ') ||
          h.includes('m/f')
      );
      colAge = lowerCells.findIndex(
        (h) => h.includes('ዕድሜ') || h.includes('እድሜ') || h === 'age'
      );
      colPhone = lowerCells.findIndex(
        (h) =>
          h.includes('ስልክ') ||
          h.includes('phone') ||
          h.includes('mobile') ||
          h.includes('tel')
      );
      colChapel = lowerCells.findIndex(
        (h) =>
          h.includes('ቻፕል') || h.includes('አጥቢያ') || h.includes('chapel')
      );
      colRole = lowerCells.findIndex(
        (h) =>
          h.includes('ምድብ') ||
          h.includes('ድርሻ') ||
          h.includes('ክፍል') ||
          h.includes('role') ||
          h.includes('category') ||
          h.includes('division')
      );
      colEducation = lowerCells.findIndex(
        (h) => h.includes('ትምህርት') || h.includes('education') || h.includes('level')
      );
      colStatus = lowerCells.findIndex(
        (h) =>
          h.includes('ሁኔታ') ||
          h.includes('ክፍያ') ||
          h.includes('ተሳትፎ') ||
          h.includes('status') ||
          h.includes('payment') ||
          h.includes('participation') ||
          h.includes('state')
      );
      colNotes = lowerCells.findIndex(
        (h) => h.includes('ማስታወሻ') || h.includes('note') || h.includes('remark')
      );
      break;
    }
  }

  let contextualStatus: EvangelismImportStatusKey = defaultStatus;
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
  const seenNames = new Set<string>();

  for (let i = startRow; i < rows.length; i++) {
    const rawCols = (rows[i] || []).map((c) => String(c ?? '').trim());
    if (rawCols.every((c) => !c)) continue;

    // Check if this row is a sub-heading announcing status section (e.g., "ያቋረጡ አባላት")
    const headingStatus = isSectionHeadingRow(rawCols);
    if (headingStatus) {
      contextualStatus = headingStatus;
      continue;
    }

    if (isSummaryOrHeaderNoise(rawCols)) continue;

    let name = '';
    let gender: 'ወ' | 'ሴ' | null = null;
    let age: number | string | undefined;
    let phone: string | undefined;
    let chapel: string | undefined;
    let roleOrClass = '';
    let educationOrLevel: string | undefined;
    let parsedStatus: EvangelismImportStatusKey | null = null;
    let notes: string | undefined;

    if (headerIdx >= 0 && colName >= 0) {
      name = rawCols[colName] || '';
      if (colGender >= 0) gender = normalizeGenderValue(rawCols[colGender]);
      if (colAge >= 0 && rawCols[colAge]) {
        const ageNum = parseInt(rawCols[colAge].replace(/[^\d]/g, ''), 10);
        if (!isNaN(ageNum) && ageNum > 0 && ageNum < 120) age = ageNum;
      }
      if (colPhone >= 0 && rawCols[colPhone]) {
        phone = extractPhoneFromCell(rawCols[colPhone]) || rawCols[colPhone];
      }
      if (colChapel >= 0 && rawCols[colChapel]) {
        chapel = detectChapelInText(rawCols[colChapel]) || rawCols[colChapel];
      }
      if (colRole >= 0 && rawCols[colRole]) {
        roleOrClass = rawCols[colRole];
      }
      if (colEducation >= 0 && rawCols[colEducation]) {
        educationOrLevel = rawCols[colEducation];
      }
      if (colStatus >= 0 && rawCols[colStatus]) {
        parsedStatus = detectEvangelismStatusFromText(rawCols[colStatus]);
      }
      if (colNotes >= 0 && rawCols[colNotes]) {
        notes = rawCols[colNotes];
      }
    } else {
      // Heuristic parsing when columns have no standard header
      const nonEmpty = rawCols.filter(Boolean);
      if (nonEmpty.length === 0) continue;

      let idx = 0;
      if (/^\d{1,4}[.)]?$/.test(nonEmpty[0]) && nonEmpty.length >= 2) {
        idx = 1;
      }

      const remaining = nonEmpty.slice(idx);
      const unknownTextTokens: string[] = [];

      remaining.forEach((cell) => {
        const g = normalizeGenderValue(cell);
        if (g && !gender) {
          gender = g;
          return;
        }
        const ph = extractPhoneFromCell(cell);
        if (ph && !phone) {
          phone = ph;
          return;
        }
        const st = detectEvangelismStatusFromText(cell);
        if (st && !parsedStatus) {
          parsedStatus = st;
          return;
        }
        const ch = detectChapelInText(cell);
        if (ch && !chapel) {
          chapel = ch;
          return;
        }
        if (/^\d{1,2}$/.test(cell) && !age) {
          const ageNum = Number(cell);
          if (ageNum >= 5 && ageNum <= 110) {
            age = ageNum;
            return;
          }
        }
        unknownTextTokens.push(cell);
      });

      if (unknownTextTokens.length > 0) {
        name = unknownTextTokens[0];
        if (unknownTextTokens.length > 1) {
          roleOrClass = unknownTextTokens[1];
        }
        if (unknownTextTokens.length > 2) {
          notes = unknownTextTokens.slice(2).join(' · ');
        }
      }
    }

    name = name.replace(/^[\d.)\-•*\u2022\s]+/, '').trim();
    // Reject obvious pure-number or too-short strings
    if (!name || name.length < 2 || /^\d+$/.test(name)) {
      skipped += 1;
      continue;
    }

    // Also inspect roleOrClass/notes in case status slipped there
    if (!parsedStatus && roleOrClass) {
      const fromRole = detectEvangelismStatusFromText(roleOrClass);
      if (fromRole) parsedStatus = fromRole;
    }
    if (!parsedStatus && notes) {
      const fromNotes = detectEvangelismStatusFromText(notes);
      if (fromNotes) parsedStatus = fromNotes;
    }

    const normKey = normalizeAmharicSearchText(name);
    if (!normKey || seenNames.has(normKey)) {
      skipped += 1;
      continue;
    }
    seenNames.add(normKey);

    const matchedCm =
      churchByNormName.get(normKey) ||
      (phone ? churchByPhone.get(extractPhoneFromCell(phone) || '') : undefined);

    const resolvedGender: 'ወ' | 'ሴ' =
      gender ||
      (matchedCm?.gender === 'ሴ' || matchedCm?.gender === 'ሴት' ? 'ሴ' : 'ወ');

    records.push({
      tempId: `${normKey}_${i}_${records.length}`,
      name,
      gender: resolvedGender,
      age: age ?? matchedCm?.age,
      phone: phone || matchedCm?.phone,
      chapel: chapel || matchedCm?.chapel,
      roleOrClass: roleOrClass || 'የወንጌል አገልግሎት ተሳታፊ',
      educationOrLevel: educationOrLevel || matchedCm?.educationLevel,
      statusKey: parsedStatus || contextualStatus,
      notes: notes || (matchedCm?.chapel ? `ከ${matchedCm.chapel}` : undefined),
      matchedChurchMemberId: matchedCm?.id,
      sourceLabel
    });
  }

  return { records, skipped };
};

export const plainTextLinesToEvangelismRows = (text: string): string[][] => {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  const rows: string[][] = [];
  for (const line of lines) {
    if (line.includes('\t')) {
      rows.push(line.split('\t').map((c) => c.trim()));
      continue;
    }
    if (line.includes('|')) {
      rows.push(
        line
          .split('|')
          .map((c) => c.trim())
          .filter(Boolean)
      );
      continue;
    }
    if (/\s{2,}/.test(line)) {
      rows.push(line.split(/\s{2,}/).map((c) => c.trim()));
      continue;
    }
    if (line.includes(',') && line.split(',').length >= 2) {
      rows.push(line.split(',').map((c) => c.trim()));
      continue;
    }

    // Dash-separated entry like "1. አበበ ከበደ - ወ - 0911223344 - እየከፈለ ያለ"
    if (line.includes(' - ') || line.includes(' – ') || line.includes(' — ')) {
      const cleaned = line.replace(/^[\d.)\-•*\u2022]+\s*/, '').trim();
      rows.push(cleaned.split(/\s+[-–—]\s+/).map((c) => c.trim()));
      continue;
    }

    // Single line: try pulling trailing status/phone/gender tokens
    const stripped = line.replace(/^[\d.)\-•*\u2022]+\s*/, '').trim();
    if (!stripped) continue;
    rows.push([stripped]);
  }
  return rows;
};

export const parseEvangelismMembersFile = async (params: {
  file: File;
  defaultStatus: EvangelismImportStatusKey;
  churchMembers: ChurchMember[];
}): Promise<EvangelismFileParseResult> => {
  const { file, defaultStatus, churchMembers } = params;
  const lower = (file.name || '').toLowerCase();
  const warnings: string[] = [];

  // 1. Excel / Spreadsheet / CSV
  if (
    lower.endsWith('.xlsx') ||
    lower.endsWith('.xls') ||
    lower.endsWith('.xlsm') ||
    lower.endsWith('.xlsb') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.ods')
  ) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const combined: ParsedEvangelismMemberCandidate[] = [];
    const seenAcrossSheets = new Set<string>();
    let totalSkipped = 0;

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const aoa = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, defval: '' });
      const sheetDefaultStatus =
        detectEvangelismStatusFromText(sheetName) || defaultStatus;
      const { records, skipped } = rowsToEvangelismCandidates({
        rows: aoa,
        defaultStatus: sheetDefaultStatus,
        churchMembers,
        sourceLabel: sheetName
      });
      totalSkipped += skipped;
      records.forEach((rec) => {
        const k = normalizeAmharicSearchText(rec.name);
        if (!k || seenAcrossSheets.has(k)) return;
        seenAcrossSheets.add(k);
        combined.push(rec);
      });
    }

    return {
      fileName: file.name,
      fileKind: 'excel',
      records: combined,
      skippedRows: totalSkipped,
      warnings
    };
  }

  // 2. Word (.docx)
  if (lower.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const html = htmlRes.value || '';

    if (typeof DOMParser !== 'undefined' && html.includes('<table')) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const tables = Array.from(doc.querySelectorAll('table'));
      const tableRows: string[][] = [];
      tables.forEach((tbl) => {
        Array.from(tbl.querySelectorAll('tr')).forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th, td')).map(
            (cell) => (cell.textContent || '').replace(/\s+/g, ' ').trim()
          );
          if (cells.some(Boolean)) tableRows.push(cells);
        });
      });

      const fromTables = rowsToEvangelismCandidates({
        rows: tableRows,
        defaultStatus,
        churchMembers,
        sourceLabel: 'Word Table'
      });
      if (fromTables.records.length > 0) {
        return {
          fileName: file.name,
          fileKind: 'word',
          records: fromTables.records,
          skippedRows: fromTables.skipped,
          warnings
        };
      }
    }

    // Fallback to raw paragraphs in Word
    const rawRes = await mammoth.extractRawText({ arrayBuffer: buffer });
    const textRows = plainTextLinesToEvangelismRows(rawRes.value || '');
    const fromText = rowsToEvangelismCandidates({
      rows: textRows,
      defaultStatus,
      churchMembers,
      sourceLabel: 'Word Text'
    });
    return {
      fileName: file.name,
      fileKind: 'word',
      records: fromText.records,
      skippedRows: fromText.skipped,
      warnings
    };
  }

  // 3. PDF (.pdf)
  if (lower.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    const pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
    const allRows: string[][] = [];

    for (let pageNo = 1; pageNo <= pdfDoc.numPages; pageNo++) {
      const page = await pdfDoc.getPage(pageNo);
      const content = await page.getTextContent();
      const lineMap = new Map<number, { x: number; text: string }[]>();

      content.items.forEach((rawItem: any) => {
        const text = String(rawItem?.str || '').trim();
        if (!text) return;
        const transform = rawItem?.transform || [1, 0, 0, 1, 0, 0];
        const x = Math.round(Number(transform[4]) || 0);
        const yBucket = Math.round((Number(transform[5]) || 0) / 4) * 4;
        const arr = lineMap.get(yBucket) || [];
        arr.push({ x, text });
        lineMap.set(yBucket, arr);
      });

      const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a);
      sortedYs.forEach((y) => {
        const sortedItems = (lineMap.get(y) || []).sort((a, b) => a.x - b.x);
        if (sortedItems.length === 1) {
          plainTextLinesToEvangelismRows(sortedItems[0].text).forEach((r) =>
            allRows.push(r)
          );
          return;
        }
        // Merge closely spaced X fragments belonging to the same table cell, split on wider column gaps
        const cells: string[] = [];
        let curCell = sortedItems[0].text;
        let lastX = sortedItems[0].x;
        for (let k = 1; k < sortedItems.length; k++) {
          const item = sortedItems[k];
          const gap = item.x - (lastX + curCell.length * 4);
          if (gap > 14) {
            cells.push(curCell.trim());
            curCell = item.text;
          } else {
            curCell = `${curCell} ${item.text}`;
          }
          lastX = item.x;
        }
        if (curCell.trim()) cells.push(curCell.trim());
        if (cells.length > 0) allRows.push(cells);
      });
    }

    const fromPdf = rowsToEvangelismCandidates({
      rows: allRows,
      defaultStatus,
      churchMembers,
      sourceLabel: `PDF (${pdfDoc.numPages} pages)`
    });
    if (fromPdf.records.length === 0) {
      warnings.push(
        'PDF ውስጥ የጽሁፍ መረጃ አልተገኘም (ስካን የተደረገ ምስል ከሆነ ወደ Excel ወይም Word ቀይረው ይሞክሩ)።'
      );
    }
    return {
      fileName: file.name,
      fileKind: 'pdf',
      records: fromPdf.records,
      skippedRows: fromPdf.skipped,
      warnings
    };
  }

  // 4. Plain text fallback
  const text = await file.text();
  const fromTxt = rowsToEvangelismCandidates({
    rows: plainTextLinesToEvangelismRows(text),
    defaultStatus,
    churchMembers,
    sourceLabel: 'Text'
  });
  return {
    fileName: file.name,
    fileKind: 'text',
    records: fromTxt.records,
    skippedRows: fromTxt.skipped,
    warnings
  };
};

export const candidatesToDepartmentMembers = (
  candidates: ParsedEvangelismMemberCandidate[]
): DepartmentMemberRecord[] => {
  return candidates.map((c) => ({
    id: generateUniqueId(),
    name: c.name,
    gender: c.gender,
    age: c.age,
    phone: c.phone,
    roleOrClass: c.roleOrClass || 'የወንጌል አገልግሎት ተሳታፊ',
    educationOrLevel: c.educationOrLevel,
    status: IMPORT_STATUS_STORED_MAP[c.statusKey],
    notes: c.notes || (c.chapel ? `ከ${c.chapel}` : undefined)
  }));
};

export const downloadEvangelismImportTemplate = () => {
  const aoa: (string | number)[][] = [
    [
      'ተ.ቁ',
      'ሙሉ ስም',
      'ጾታ',
      'ዕድሜ',
      'ስልክ',
      'ቻፕል',
      'ምድብ / ድርሻ',
      'ሁኔታ',
      'ማስታወሻ'
    ],
    [
      1,
      'አበበ ከበደ',
      'ወ',
      34,
      '0911223344',
      'ኤልሮኢ ቻፕል',
      'የወንጌል አገልግሎት ተሳታፊ',
      'እየከፈለ ያለ',
      ''
    ],
    [
      2,
      'ሳራ ተስፋዬ',
      'ሴ',
      28,
      '0922334455',
      'ሻሎም ቻፕል',
      'የወንጌል አገልግሎት ተሳታፊ',
      'ንቁ',
      ''
    ],
    [
      3,
      'ዳዊት ሞላ',
      'ወ',
      41,
      '0933445566',
      'ያህዌ ቻፕል',
      'የወንጌል አገልግሎት ተሳታፊ',
      'ሙሉ በሙሉ ያቋረጠ',
      ''
    ],
    [
      4,
      'ትዕግስት በቀለ',
      'ሴ',
      25,
      '0944556677',
      'አቤንኤዘር ቻፕል',
      'የወንጌል አገልግሎት ተሳታፊ',
      'ሙሉ በሙሉ ያልተሳተፈ',
      ''
    ]
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'የወንጌል_አባላት_ናሙና');
  XLSX.writeFile(wb, 'የወንጌል_አገልግሎት_አባላት_ማስገቢያ_ናሙና.xlsx');
};
