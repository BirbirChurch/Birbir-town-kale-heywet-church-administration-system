import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { ChildBirthRecord, ChurchChild, ChurchMember, DepartmentWorkspaceData } from '../types';
import { formatDualDate, formatDualDateText } from './ethiopianDate';
import { normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { buildFamilyDirectory, FamilyGroupRecord } from './familyDirectory';
import churchLogoImg from '../assets/church-logo.jpg';

const FONT_STACK = '"Noto Sans Ethiopic", "Nyala", "Abyssinica SIL", system-ui, sans-serif';

export interface ChairpersonCandidate {
  name: string;
  title: string;
}

export interface ParentFamilyMatch {
  family: FamilyGroupRecord;
  matchType: 'both' | 'father_only' | 'mother_only';
  score: number;
  matchedFatherMember?: ChurchMember;
  matchedMotherMember?: ChurchMember;
  existingChildMember?: ChurchMember;
}

const scoreNameMatch = (queryRaw: string, targetRaw: string): number => {
  const qNorm = normalizeAmharicSearchText(queryRaw);
  const tNorm = normalizeAmharicSearchText(targetRaw);
  if (!qNorm || !tNorm) return 0;
  if (qNorm === tNorm) return 100;

  const qTokens = qNorm.split(/\s+/).filter(Boolean);
  const tTokens = tNorm.split(/\s+/).filter(Boolean);
  if (qTokens.length === 0 || tTokens.length === 0) return 0;

  // Strong prefix match on 2+ tokens (e.g. "አበበ ከበደ" vs "አበበ ከበደ ታደሰ")
  if (qTokens.length >= 2 && tTokens.length >= 2) {
    if (qTokens[0] === tTokens[0] && qTokens[1] === tTokens[1]) {
      const allPresent = qTokens.every((qt) =>
        tTokens.some((tt) => tt === qt || tt.startsWith(qt) || qt.startsWith(tt))
      );
      return allPresent ? 92 : 82;
    }
    const overlap = qTokens.filter((qt) =>
      tTokens.some((tt) => tt === qt || (qt.length >= 3 && tt.startsWith(qt)))
    ).length;
    if (overlap >= 2 && overlap === qTokens.length) return 85;
    if (overlap >= 2) return 68;
  }

  // Containment match for longer single-spaced strings
  if (Math.min(qNorm.length, tNorm.length) >= 5 && (tNorm.includes(qNorm) || qNorm.includes(tNorm))) {
    return 76;
  }

  // Single word exact first-name match (only meaningful when paired with other parent)
  if (qTokens.length === 1 && qTokens[0].length >= 4 && qTokens[0] === tTokens[0]) {
    return 35;
  }
  return 0;
};

export function findMatchingFamiliesByParents(
  fatherName: string,
  motherName: string,
  childName: string,
  churchMembers: ChurchMember[] = [],
  churchChildren: ChurchChild[] = [],
  currentYearNum: number = 2019
): ParentFamilyMatch[] {
  const fClean = fatherName.trim();
  const mClean = motherName.trim();
  if ((!fClean || fClean.length < 2) && (!mClean || mClean.length < 2)) {
    return [];
  }
  if (churchMembers.length === 0) return [];

  const families = buildFamilyDirectory(churchMembers, churchChildren, currentYearNum);
  const childNorm = normalizeAmharicSearchText(childName);
  const matches: ParentFamilyMatch[] = [];

  families.forEach((family) => {
    let bestFatherScore = 0;
    let bestFatherMember: ChurchMember | undefined;
    let bestMotherScore = 0;
    let bestMotherMember: ChurchMember | undefined;

    family.members.forEach((mem) => {
      if (fClean) {
        let s = scoreNameMatch(fClean, mem.name);
        if (s > 0 && (mem.gender === 'ወ' || mem.gender === 'ወንድ')) s += 2;
        if (s > bestFatherScore) {
          bestFatherScore = s;
          bestFatherMember = mem;
        }
      }
      if (mClean) {
        let s = scoreNameMatch(mClean, mem.name);
        if (s > 0 && (mem.gender === 'ሴ' || mem.gender === 'ሴት')) s += 2;
        if (s > bestMotherScore) {
          bestMotherScore = s;
          bestMotherMember = mem;
        }
      }
    });

    const isDifferentMembers =
      !bestFatherMember || !bestMotherMember || bestFatherMember.id !== bestMotherMember.id;

    let matchType: ParentFamilyMatch['matchType'] | null = null;
    let score = 0;

    if (bestFatherScore >= 65 && bestMotherScore >= 65 && isDifferentMembers) {
      matchType = 'both';
      score = bestFatherScore + bestMotherScore + 50;
    } else if (bestFatherScore >= 75) {
      matchType = 'father_only';
      score = bestFatherScore;
    } else if (bestMotherScore >= 75) {
      matchType = 'mother_only';
      score = bestMotherScore;
    } else if (
      bestFatherScore >= 35 &&
      bestMotherScore >= 35 &&
      isDifferentMembers &&
      bestFatherScore + bestMotherScore >= 110
    ) {
      matchType = 'both';
      score = bestFatherScore + bestMotherScore + 20;
    }

    if (!matchType) return;

    const existingChildMember = childNorm
      ? family.members.find((mem) => {
          const mNorm = normalizeAmharicSearchText(mem.name);
          return mNorm && (mNorm === childNorm || scoreNameMatch(childName, mem.name) >= 92);
        })
      : undefined;

    matches.push({
      family,
      matchType,
      score,
      matchedFatherMember: bestFatherScore >= 35 ? bestFatherMember : undefined,
      matchedMotherMember: bestMotherScore >= 35 ? bestMotherMember : undefined,
      existingChildMember
    });
  });

  matches.sort((a, b) => {
    const rank = (t: ParentFamilyMatch['matchType']) => (t === 'both' ? 0 : 1);
    const rDiff = rank(a.matchType) - rank(b.matchType);
    if (rDiff !== 0) return rDiff;
    return b.score - a.score;
  });

  return matches.slice(0, 6);
}

export function computeAgeFromBirthDate(birthDateStr?: string): number {
  if (!birthDateStr || !birthDateStr.trim()) return 0;
  const parsed = new Date(birthDateStr);
  if (isNaN(parsed.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const mDiff = now.getMonth() - parsed.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return Math.max(0, Math.min(18, age));
}

export async function processChildPhotoFile(
  file: File
): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  const isImage =
    (file.type && file.type.startsWith('image/')) ||
    /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || '');
  if (!isImage) {
    return { ok: false, error: 'እባክዎ ትክክለኛ የምስል ፋይል (JPG/PNG/WEBP) ይምረጡ።' };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, error: 'የፎቶ መጠን ከ10MB መብለጥ የለበትም።' };
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve({ ok: false, error: 'ፎቶውን ማንበብ አልተቻለም።' });
    reader.onload = () => {
      const raw = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve({ ok: false, error: 'ፎቶውን መጫን አልተቻለም።' });
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h) {
            resolve({ ok: true, dataUrl: raw });
            return;
          }
          // Compact crisp passport-ratio resize (~15-30KB JPEG for fast Firestore sync)
          const maxDim = 400;
          const scale = Math.min(1, maxDim / Math.max(w, h));
          const tw = Math.max(1, Math.round(w * scale));
          const th = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = tw;
          canvas.height = th;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ ok: true, dataUrl: raw });
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, tw, th);
          ctx.drawImage(img, 0, 0, tw, th);
          resolve({ ok: true, dataUrl: canvas.toDataURL('image/jpeg', 0.84) });
        } catch {
          resolve({ ok: true, dataUrl: raw });
        }
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

export function resolveChurchChairpersonCandidates(
  departmentDataMap?: { [unitId: string]: DepartmentWorkspaceData }
): ChairpersonCandidate[] {
  if (!departmentDataMap) return [];
  const results: ChairpersonCandidate[] = [];
  const seen = new Set<string>();

  const pushUnique = (name?: string, title?: string) => {
    const cleanName = String(name || '').trim();
    if (!cleanName) return;
    const key = normalizeAmharicSearchText(cleanName);
    if (!key || seen.has(key)) return;
    seen.add(key);
    results.push({
      name: cleanName,
      title: (title || '').trim() || 'የስራ አስፈጻሚ / የቤተክርስቲያኒቱ ሰብሳቢ'
    });
  };

  const eldersLeaders = departmentDataMap.elders_council?.leaders || [];
  // Prioritize main chairperson first
  const sortedLeaders = [...eldersLeaders].sort((a, b) => {
    const score = (role?: string) => {
      const r = role || '';
      if (r.includes('ዋና ሰብሳቢ')) return 0;
      if (r.includes('ሰብሳቢ') && !r.includes('ምክትል')) return 1;
      if (r.includes('ሰብሳቢ') || r.includes('Chair')) return 2;
      return 3;
    };
    return score(a.roleTitle) - score(b.roleTitle);
  });

  sortedLeaders.forEach((l) => {
    if (l.roleTitle?.includes('ሰብሳቢ') || l.roleTitle?.includes('Chair')) {
      pushUnique(l.name, l.roleTitle);
    }
  });

  const eldersMembers = departmentDataMap.elders_council?.members || [];
  eldersMembers.forEach((m) => {
    if (m.roleOrClass?.includes('ሰብሳቢ') || m.roleOrClass?.includes('Chair')) {
      pushUnique(m.name, m.roleOrClass);
    }
  });

  const assemblyLeaders = departmentDataMap.general_assembly?.leaders || [];
  assemblyLeaders.forEach((l) => {
    if (l.roleTitle?.includes('ሰብሳቢ') || l.roleTitle?.includes('Chair')) {
      pushUnique(l.name, l.roleTitle);
    }
  });

  return results;
}

export function generateBirthCardNumber(
  year: string,
  existingRecords: ChildBirthRecord[]
): string {
  const cleanYear = String(year || '2019').trim() || '2019';
  const prefix = `ብከቃሕቤ-ልደት-${cleanYear}-`;
  let maxSeq = 0;
  existingRecords.forEach((r) => {
    const numStr = String(r.cardNumber || '');
    if (numStr.startsWith(prefix)) {
      const tail = parseInt(numStr.slice(prefix.length), 10);
      if (!isNaN(tail) && tail > maxSeq) maxSeq = tail;
    }
  });
  const next = Math.max(maxSeq + 1, existingRecords.length + 1);
  return `${prefix}${String(next).padStart(3, '0')}`;
}

export function formatBirthDateDual(dateStr?: string): { primary: string; secondary: string } {
  if (!dateStr || !dateStr.trim()) return { primary: '—', secondary: '' };
  const dual = formatDualDate(dateStr);
  if (!dual) {
    return { primary: dateStr.trim(), secondary: '' };
  }
  return {
    primary: dual.ethWithEra,
    secondary: dual.gregNumeric
  };
}

export function formatBirthTimeDisplay(timeStr?: string): string {
  const raw = String(timeStr || '').trim();
  if (!raw) return '—';
  const match = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return raw;
  const h = parseInt(match[1], 10);
  const m = match[2];
  if (isNaN(h) || h < 0 || h > 23) return raw;
  const stdPeriod = h >= 12 ? 'PM' : 'AM';
  const stdHour = h % 12 === 0 ? 12 : h % 12;
  // Approximate Ethiopian local clock (standard - 6 hours mod 12)
  const ethHourRaw = (h + 6) % 12;
  const ethHour = ethHourRaw === 0 ? 12 : ethHourRaw;
  let ethPeriod = 'ጠዋት';
  if (h >= 12 && h < 18) ethPeriod = 'ከሰዓት';
  else if (h >= 18 && h < 21) ethPeriod = 'ምሽት';
  else if (h >= 21 || h < 5) ethPeriod = 'ሌሊት';
  return `${ethHour}:${m} ${ethPeriod} (${stdHour}:${m} ${stdPeriod})`;
}

const ETHIOPIC_WORD_OVERRIDES: Record<string, string> = {
  ብርብር: 'Birbir',
  ከተማ: 'Ketema',
  አጥቢያ: 'Local Church',
  ኢትዮጵያ: 'Ethiopia',
  ኢትዮጵያዊ: 'Ethiopian',
  ኢትዮጵያዊት: 'Ethiopian',
  ሆስፒታል: 'Hospital',
  ጤና: 'Health',
  ጣቢያ: 'Center',
  ክሊኒክ: 'Clinic',
  አጠቃላይ: 'General',
  ሪፈራል: 'Referral',
  አዲስ: 'Addis',
  አበባ: 'Ababa',
  ወረዳ: 'Woreda',
  ዞን: 'Zone',
  መካከለኛ: 'Medium',
  ልዩ: 'Special',
  ቤት: 'House',
  ወንድ: 'Male',
  ሴት: 'Female'
};

// Standard Ethiopic Unicode consonant series (order 0..6: ግዕዝ, ካዕብ, ሣልስ, ራብዕ, ኃምስ, ሳድስ, ሳብዕ)
const ETHIOPIC_BASE_MAP: Record<number, { c: string; orders?: string[] }> = {
  0x1200: { c: 'h', orders: ['ha', 'hu', 'hi', 'ha', 'he', 'h', 'ho'] }, // ሀ
  0x1208: { c: 'l' }, // ለ
  0x1210: { c: 'h', orders: ['ha', 'hu', 'hi', 'ha', 'he', 'h', 'ho'] }, // ሐ
  0x1218: { c: 'm' }, // መ
  0x1220: { c: 's' }, // ሠ
  0x1228: { c: 'r' }, // ረ
  0x1230: { c: 's' }, // ሰ
  0x1238: { c: 'sh' }, // ሸ
  0x1240: { c: 'q' }, // ቀ
  0x1250: { c: 'q' }, // ቐ
  0x1260: { c: 'b' }, // በ
  0x1268: { c: 'v' }, // ቨ
  0x1270: { c: 't' }, // ተ
  0x1278: { c: 'ch' }, // ቸ
  0x1280: { c: 'h', orders: ['ha', 'hu', 'hi', 'ha', 'he', 'h', 'ho'] }, // ኀ
  0x1290: { c: 'n' }, // ነ
  0x1298: { c: 'ny' }, // ኘ
  0x12a0: { c: '', orders: ['a', 'u', 'i', 'a', 'e', '', 'o'] }, // አ
  0x12a8: { c: 'k' }, // ከ
  0x12b8: { c: 'k' }, // ኸ
  0x12c8: { c: 'w' }, // ወ
  0x12d0: { c: '', orders: ['a', 'u', 'i', 'a', 'e', '', 'o'] }, // ዐ
  0x12d8: { c: 'z' }, // ዘ
  0x12e0: { c: 'zh' }, // ዠ
  0x12e8: { c: 'y' }, // የ
  0x12f0: { c: 'd' }, // ደ
  0x12f8: { c: 'd' }, // ዸ
  0x1300: { c: 'j' }, // ጀ
  0x1308: { c: 'g' }, // ገ
  0x1318: { c: 'ng' }, // ጘ
  0x1320: { c: 't' }, // ጠ
  0x1328: { c: 'ch' }, // ጨ
  0x1330: { c: 'p' }, // ጰ
  0x1338: { c: 'ts' }, // ጸ
  0x1340: { c: 'ts' }, // ፀ
  0x1348: { c: 'f' }, // ፈ
  0x1350: { c: 'p' } // ፐ
};

const ETHIOPIC_LABIOVELAR_MAP: Record<number, string> = {
  0x1248: 'qwe', 0x124a: 'qwi', 0x124b: 'qwa', 0x124c: 'qwe', 0x124d: 'qw', // ቈ..ቍ
  0x1288: 'hwe', 0x128a: 'hwi', 0x128b: 'hwa', 0x128c: 'hwe', 0x128d: 'hw', // ኈ..ኍ
  0x12b0: 'kwe', 0x12b2: 'kwi', 0x12b3: 'kwa', 0x12b4: 'kwe', 0x12b5: 'kw', // ኰ..ኵ
  0x1310: 'gwe', 0x1312: 'gwi', 0x1313: 'gwa', 0x1314: 'gwe', 0x1315: 'gw', // ጐ..ጕ
  0x120f: 'lwa', 0x1217: 'hwa', 0x121f: 'mwa', 0x1227: 'swa', 0x122f: 'rwa',
  0x1237: 'swa', 0x123f: 'shwa', 0x1267: 'bwa', 0x126f: 'vwa', 0x1277: 'twa',
  0x127f: 'chwa', 0x1297: 'nwa', 0x129f: 'nywa', 0x12df: 'zwa', 0x12e7: 'zhwa',
  0x12f7: 'dwa', 0x1307: 'jwa', 0x1327: 'twa', 0x132f: 'chwa', 0x1337: 'pwa',
  0x133f: 'tswa', 0x1347: 'tswa', 0x134f: 'fwa', 0x1357: 'pwa'
};

const STANDARD_VOWELS = ['e', 'u', 'i', 'a', 'e', '', 'o'];
const ETHIOPIC_REGEX = /[\u1200-\u137F]/;

export function hasEthiopic(text?: string): boolean {
  return ETHIOPIC_REGEX.test(String(text || ''));
}

export function transliterateAmharicToEnglish(raw?: string): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  if (!hasEthiopic(input)) return input;

  return input
    .split(/(\s+|[/-]+)/)
    .map((token) => {
      if (!token || /^\s+$/.test(token) || /^[/-]+$/.test(token)) return token;
      const override = ETHIOPIC_WORD_OVERRIDES[token];
      if (override) return override;
      if (!hasEthiopic(token)) return token;

      let out = '';
      for (let i = 0; i < token.length; i++) {
        const ch = token[i];
        const code = ch.charCodeAt(0);
        if (ETHIOPIC_LABIOVELAR_MAP[code]) {
          out += ETHIOPIC_LABIOVELAR_MAP[code];
          continue;
        }
        if (code >= 0x1200 && code <= 0x1357) {
          const offset = code - 0x1200;
          const order = offset % 8;
          const base = code - order;
          const entry = ETHIOPIC_BASE_MAP[base];
          if (entry && order <= 6) {
            out += entry.orders ? entry.orders[order] : `${entry.c}${STANDARD_VOWELS[order]}`;
            continue;
          }
        }
        if (code === 0x1361) {
          out += ' ';
        } else if (code === 0x1362) {
          out += '.';
        } else if (code === 0x1363) {
          out += ',';
        } else if (code < 0x1200 || code > 0x137f) {
          out += ch;
        }
      }
      if (!out) return '';
      return out.charAt(0).toUpperCase() + out.slice(1);
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveBilingualText(
  amharic?: string,
  customEnglish?: string
): { am: string; en: string } {
  const am = String(amharic || '').trim();
  const custom = String(customEnglish || '').trim();
  if (!am && !custom) return { am: '—', en: '' };
  if (custom) return { am: am || custom, en: custom };
  if (hasEthiopic(am)) {
    return { am, en: transliterateAmharicToEnglish(am) };
  }
  return { am, en: '' };
}

export type BirthCardColorMode = 'color' | 'bw';

export function formatNationalityBilingual(raw?: string): string {
  const val = String(raw || '').trim();
  if (!val || val === 'ኢትዮጵያዊ' || val === 'ኢትዮጵያዊት') {
    return 'ኢትዮጵያዊ / Ethiopian';
  }
  if (/[a-zA-Z]/.test(val) && hasEthiopic(val)) {
    return val;
  }
  if (hasEthiopic(val)) {
    const en = transliterateAmharicToEnglish(val);
    return en ? `${val} / ${en}` : val;
  }
  return val;
}

export function formatGenderBilingual(raw?: string): string {
  const val = String(raw || '').trim();
  if (val === 'ወ') return ' (ወንድ / Male)';
  if (val === 'ሴ') return ' (ሴት / Female)';
  if (val) return ` (${val})`;
  return '';
}

export function formatGenderValueBilingual(raw?: string): string {
  const val = String(raw || '').trim();
  if (val === 'ወ' || val === 'ወንድ' || /^male$/i.test(val)) return 'ወንድ / Male';
  if (val === 'ሴ' || val === 'ሴት' || /^female$/i.test(val)) return 'ሴት / Female';
  return val || '—';
}

export function resolveShortChairTitle(raw?: string): string {
  const val = String(raw || '').trim();
  if (
    !val ||
    val.includes('የስራ አስፈጻሚ') ||
    val.includes('የቤተክርስቲያኒቱ ሰብሳቢ')
  ) {
    return 'የቤተክርስቲያኒቱ ሰብሳቢ / Church Chairperson';
  }
  return val;
}

const sanitizeFilePart = (raw: string): string => {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return cleaned || 'ልደት';
};

export function exportBirthRegistryToExcel(
  records: ChildBirthRecord[],
  currentYear: string
): void {
  const wb = XLSX.utils.book_new();
  const todayLabel = formatDualDateText(new Date(), new Date().toISOString().split('T')[0]);

  const headers = [
    'ተ.ቁ',
    'የካርድ ቁጥር',
    'የአባል ኮድ',
    'የቤተሰብ ኮድ',
    'የተወለደው ልጅ ስም',
    'ጾታ',
    'የልጁ ዜግነት',
    'የአባት ስም',
    'የአባት ዜግነት',
    'የእናት ስም',
    'የእናት ዜግነት',
    'የተወለደበት ጤና ተቋም',
    'የተወለደበት ቦታ',
    'የተወለደበት ሰዓት',
    'የተወለደበት ቀን',
    'የልደት ካርድ የተሰጠበት ቀን',
    'የሰብሳቢ ስም',
    'ማዕረግ',
    'ስልክ',
    'ቻፕል',
    'ምንጭ',
    'ማስታወሻ'
  ];

  const rows: Array<Array<string | number>> = [
    ['የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን — የብርብር ከተማ አጥቢያ'],
    [`የሴቶችና የልጆች አገልግሎት የጋራ የልጆች ልደት መመዘገቢያ (${currentYear} ዓ/ም)`],
    [`የወጣበት ቀን፦ ${todayLabel} | ጠቅላላ የተመዘገቡ ልጆች፦ ${records.length}`],
    [],
    headers,
    ...records.map((r, idx) => [
      idx + 1,
      r.cardNumber || '—',
      r.linkedMemberCode || '—',
      r.linkedFamilyCode || '—',
      r.childName,
      r.childGender || '—',
      r.childNationality || 'ኢትዮጵያዊ',
      r.fatherName,
      r.fatherNationality || 'ኢትዮጵያዊ',
      r.motherName,
      r.motherNationality || 'ኢትዮጵያዊ',
      r.healthFacility,
      r.birthPlace || '—',
      formatBirthTimeDisplay(r.birthTime),
      formatDualDateText(r.birthDate, r.birthDate || '—'),
      formatDualDateText(r.cardIssueDate, r.cardIssueDate || '—'),
      r.chairpersonName || '—',
      r.chairpersonTitle || 'የስራ አስፈጻሚ / የቤተክርስቲያኒቱ ሰብሳቢ',
      r.parentPhone || '—',
      r.chapel || '—',
      r.registeredFrom === 'women_ministry' ? 'የሴቶች አገልግሎት' : 'የልጆች አገልግሎት',
      r.notes || ''
    ])
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: headers.length - 1 } }
  ];
  ws['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 22 },
    { wch: 20 },
    { wch: 24 },
    { wch: 7 },
    { wch: 14 },
    { wch: 24 },
    { wch: 14 },
    { wch: 24 },
    { wch: 14 },
    { wch: 26 },
    { wch: 18 },
    { wch: 22 },
    { wch: 28 },
    { wch: 28 },
    { wch: 24 },
    { wch: 28 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 26 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'የልደት_መዝገብ');
  XLSX.writeFile(wb, `የልጆች_ልደት_መመዘገቢያ_${sanitizeFilePart(currentYear)}.xlsx`);
}

function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  isBw: boolean
) {
  ctx.save();
  ctx.strokeStyle = isBw ? '#000000' : '#b45309';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + dx * 48, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + dy * 48);
  ctx.stroke();

  ctx.fillStyle = isBw ? '#000000' : '#d97706';
  ctx.beginPath();
  ctx.arc(x + dx * 16, y + dy * 16, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderBirthCardToCanvas(
  canvas: HTMLCanvasElement,
  record: ChildBirthRecord,
  logoImg: HTMLImageElement | null,
  sigImg: HTMLImageElement | null,
  childPhotoImg: HTMLImageElement | null,
  colorMode: BirthCardColorMode = 'color'
): void {
  const isBw = colorMode === 'bw';
  // High-resolution A4 landscape certificate (297 x 210 mm)
  const W = 2160;
  const H = 1527;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Background
  if (isBw) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
  } else {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#fffdf7');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(1, '#fffaf0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }

  // Header band
  if (isBw) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(72, 72, W - 144, 248);
    ctx.fillStyle = '#000000';
    ctx.fillRect(72, 320, W - 144, 6);
    ctx.fillRect(72, 330, W - 144, 2);
  } else {
    const headerGrad = ctx.createLinearGradient(0, 68, W, 68);
    headerGrad.addColorStop(0, '#0f2942');
    headerGrad.addColorStop(0.5, '#1e3a8a');
    headerGrad.addColorStop(1, '#0f2942');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(72, 72, W - 144, 248);

    const goldGrad = ctx.createLinearGradient(72, 320, W - 72, 320);
    goldGrad.addColorStop(0, '#b45309');
    goldGrad.addColorStop(0.5, '#f59e0b');
    goldGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(72, 320, W - 144, 12);
  }

  // Outer frame border
  ctx.strokeStyle = isBw ? '#000000' : '#0f2942';
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Inner ornate border
  ctx.strokeStyle = isBw ? '#334155' : '#b45309';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  // Corner ornaments
  drawCornerOrnament(ctx, 74, 74, 1, 1, isBw);
  drawCornerOrnament(ctx, W - 74, 74, -1, 1, isBw);
  drawCornerOrnament(ctx, 74, H - 74, 1, -1, isBw);
  drawCornerOrnament(ctx, W - 74, H - 74, -1, -1, isBw);

  // Subtle watermark emblem in background center
  ctx.save();
  ctx.globalAlpha = isBw ? 0.035 : 0.04;
  ctx.fillStyle = isBw ? '#000000' : '#1e3a8a';
  ctx.font = `900 420px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✝', W / 2, H / 2 + 80);
  ctx.restore();

  // Church Logo (circle clipped, left side of header)
  const logoCx = 204;
  const logoCy = 196;
  const logoR = 84;
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, logoR + 7, 0, Math.PI * 2);
  ctx.fillStyle = isBw ? '#000000' : '#f59e0b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    if (isBw) ctx.filter = 'grayscale(100%) contrast(1.08)';
    ctx.drawImage(logoImg, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
    if (isBw) ctx.filter = 'none';
  } else {
    ctx.fillStyle = isBw ? '#000000' : '#1e3a8a';
    ctx.font = `900 84px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✝', logoCx, logoCy + 4);
  }
  ctx.restore();

  // Dedicated Child Photo Frame (passport style on right side of header)
  const photoW = 166;
  const photoH = 202;
  const photoX = W - 118 - photoW;
  const photoY = 95;
  ctx.save();
  drawRoundedRect(ctx, photoX - 4, photoY - 4, photoW + 8, photoH + 8, 16);
  ctx.fillStyle = isBw ? '#000000' : '#fbbf24';
  ctx.fill();
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 12);
  ctx.fillStyle = isBw ? '#ffffff' : '#fffdf7';
  ctx.fill();
  ctx.clip();
  if (childPhotoImg) {
    if (isBw) ctx.filter = 'grayscale(100%) contrast(1.08)';
    const iw = childPhotoImg.naturalWidth || childPhotoImg.width;
    const ih = childPhotoImg.naturalHeight || childPhotoImg.height;
    const scale = Math.max(photoW / iw, photoH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(childPhotoImg, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
    if (isBw) ctx.filter = 'none';
  } else {
    ctx.strokeStyle = isBw ? '#475569' : '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    drawRoundedRect(ctx, photoX + 10, photoY + 10, photoW - 20, photoH - 20, 8);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = isBw ? '#0f172a' : '#64748b';
    ctx.font = `700 18px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('የልጁ ፎቶ', photoX + photoW / 2, photoY + photoH / 2 - 12);
    ctx.font = `600 14px ${FONT_STACK}`;
    ctx.fillStyle = isBw ? '#334155' : '#94a3b8';
    ctx.fillText('Child Photo', photoX + photoW / 2, photoY + photoH / 2 + 16);
  }
  ctx.restore();

  // Stacked Bilingual Church Title Header
  const headerCenterX = (logoCx + logoR + photoX) / 2;
  const maxHeaderW = Math.max(600, photoX - (logoCx + logoR) - 60);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  ctx.fillStyle = isBw ? '#000000' : '#fde68a';
  ctx.font = `800 30px ${FONT_STACK}`;
  ctx.fillText('የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን', headerCenterX, 90, maxHeaderW);

  ctx.fillStyle = isBw ? '#334155' : '#e0f2fe';
  ctx.font = `600 18px ${FONT_STACK}`;
  ctx.fillText('Ethiopian Kale Heywet Church', headerCenterX, 128, maxHeaderW);

  ctx.fillStyle = isBw ? '#000000' : '#fef3c7';
  ctx.font = `800 26px ${FONT_STACK}`;
  ctx.fillText('የብርብር ከተማ አጥቢያ', headerCenterX, 158, maxHeaderW);

  ctx.fillStyle = isBw ? '#334155' : '#bae6fd';
  ctx.font = `600 17px ${FONT_STACK}`;
  ctx.fillText('Birbir Town Local Church', headerCenterX, 192, maxHeaderW);

  // Subtle separator line above certificate title
  ctx.strokeStyle = isBw ? '#000000' : 'rgba(251,191,36,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(headerCenterX - 310, 224);
  ctx.lineTo(headerCenterX + 310, 224);
  ctx.stroke();

  ctx.fillStyle = isBw ? '#000000' : '#ffffff';
  ctx.font = `900 36px ${FONT_STACK}`;
  ctx.fillText('የልጅ ልደት ካርድ · Child Birth Certificate', headerCenterX, 238, maxHeaderW);

  ctx.fillStyle = isBw ? '#334155' : '#e0f2fe';
  ctx.font = `600 16px ${FONT_STACK}`;
  ctx.fillText(
    "የሴቶችና የልጆች አገልግሎት የጋራ የልደት መዝገብ  |  Women's & Children's Ministry Birth Registry",
    headerCenterX,
    286,
    maxHeaderW
  );

  // Bilingual blessing verse strip
  ctx.fillStyle = isBw ? '#0f172a' : '#78350f';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillText(
    '«እነሆ፥ ልጆች የእግዚአብሔር ስጦታ ናቸው።» — መዝ. 127:3   |   "Children are a heritage from the LORD." — Ps. 127:3',
    W / 2,
    350,
    W - 220
  );

  // Paired Field Grid with UNIFORM vertical split across ALL 5 rows
  const gx = 128;
  const gw = W - gx * 2; // 1904px
  const gapX = 28;
  const leftW = Math.round(gw * 0.64);
  const rightW = gw - leftW - gapX;

  const drawFieldBox = (
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    value: string,
    subValue?: string,
    highlight = false
  ) => {
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 12);
    if (isBw) {
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = highlight ? '#000000' : '#334155';
      ctx.lineWidth = highlight ? 2.6 : 1.8;
      ctx.stroke();

      drawRoundedRect(ctx, x, y, 8, h, 4);
      ctx.fillStyle = highlight ? '#000000' : '#475569';
      ctx.fill();
    } else {
      ctx.fillStyle = highlight ? '#fffbeb' : '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = highlight ? '#d97706' : '#cbd5e1';
      ctx.lineWidth = highlight ? 2.6 : 1.8;
      ctx.stroke();

      drawRoundedRect(ctx, x, y, 8, h, 4);
      ctx.fillStyle = highlight ? '#d97706' : '#1e3a8a';
      ctx.fill();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = isBw ? '#1e293b' : highlight ? '#92400e' : '#475569';
    ctx.font = `700 17px ${FONT_STACK}`;
    ctx.fillText(label, x + 24, y + 12, w - 40);

    ctx.fillStyle = '#000000';
    ctx.font = `800 29px ${FONT_STACK}`;
    ctx.fillText(value || '—', x + 24, y + (subValue ? 40 : 50), w - 40);

    if (subValue) {
      ctx.fillStyle = isBw ? '#334155' : '#475569';
      ctx.font = `600 19px ${FONT_STACK}`;
      ctx.fillText(subValue, x + 24, y + 81, w - 40);
    }
    ctx.restore();
  };

  let curY = 392;
  const rowH = 122;
  const rowGap = 20;

  // Row 1: Child Name (Amharic + English) | Sex (inside left cell to keep outer split line uniform!) | Child Nationality
  const childBi = resolveBilingualText(record.childName, record.childNameEn);
  const sexDisplay = formatGenderValueBilingual(record.childGender);
  const sexColW = 290;
  const childNameW = leftW - sexColW;

  ctx.save();
  drawRoundedRect(ctx, gx, curY, leftW, rowH, 12);
  ctx.fillStyle = isBw ? '#ffffff' : '#fffbeb';
  ctx.fill();
  ctx.strokeStyle = isBw ? '#000000' : '#d97706';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  drawRoundedRect(ctx, gx, curY, 8, rowH, 4);
  ctx.fillStyle = isBw ? '#000000' : '#d97706';
  ctx.fill();

  // Child Name side
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = isBw ? '#1e293b' : '#92400e';
  ctx.font = `700 17px ${FONT_STACK}`;
  ctx.fillText("የተወለደው ልጅ ሙሉ ስም / Child's Full Name", gx + 24, curY + 12, childNameW - 40);

  ctx.fillStyle = '#000000';
  ctx.font = `800 30px ${FONT_STACK}`;
  ctx.fillText(childBi.am, gx + 24, curY + (childBi.en ? 40 : 50), childNameW - 40);
  if (childBi.en) {
    ctx.fillStyle = isBw ? '#1e293b' : '#475569';
    ctx.font = `700 20px ${FONT_STACK}`;
    ctx.fillText(childBi.en, gx + 24, curY + 82, childNameW - 40);
  }

  // Subtle vertical divider between Child Name and Sex
  const sexDivX = gx + childNameW;
  ctx.strokeStyle = isBw ? '#475569' : '#f59e0b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sexDivX, curY + 16);
  ctx.lineTo(sexDivX, curY + rowH - 16);
  ctx.stroke();

  // Sex side
  ctx.fillStyle = isBw ? '#1e293b' : '#92400e';
  ctx.font = `700 17px ${FONT_STACK}`;
  ctx.fillText('ጾታ / Sex', sexDivX + 22, curY + 12, sexColW - 36);

  ctx.fillStyle = '#000000';
  ctx.font = `800 26px ${FONT_STACK}`;
  ctx.fillText(sexDisplay, sexDivX + 22, curY + 50, sexColW - 36);
  ctx.restore();

  drawFieldBox(
    gx + leftW + gapX,
    curY,
    rightW,
    rowH,
    'የልጁ ዜግነት / Nationality',
    formatNationalityBilingual(record.childNationality),
    undefined,
    true
  );
  curY += rowH + rowGap;

  // Row 2: Father Name (Amharic + English) | Father Nationality
  const fatherBi = resolveBilingualText(record.fatherName, record.fatherNameEn);
  drawFieldBox(
    gx,
    curY,
    leftW,
    rowH,
    "የአባት ሙሉ ስም / Father's Full Name",
    fatherBi.am,
    fatherBi.en || undefined
  );
  drawFieldBox(
    gx + leftW + gapX,
    curY,
    rightW,
    rowH,
    'የአባት ዜግነት / Nationality',
    formatNationalityBilingual(record.fatherNationality)
  );
  curY += rowH + rowGap;

  // Row 3: Mother Name (Amharic + English) | Mother Nationality
  const motherBi = resolveBilingualText(record.motherName, record.motherNameEn);
  drawFieldBox(
    gx,
    curY,
    leftW,
    rowH,
    "የእናት ሙሉ ስም / Mother's Full Name",
    motherBi.am,
    motherBi.en || undefined
  );
  drawFieldBox(
    gx + leftW + gapX,
    curY,
    rightW,
    rowH,
    'የእናት ዜግነት / Nationality',
    formatNationalityBilingual(record.motherNationality)
  );
  curY += rowH + rowGap;

  // Row 4: Health Facility | Place of Birth (SAME leftW/rightW split!)
  const facBi = resolveBilingualText(record.healthFacility);
  const placeRaw = record.birthPlace || record.chapel || 'ብርብር ከተማ';
  const placeBi = resolveBilingualText(placeRaw);
  const placeSubParts = [
    placeBi.en,
    record.parentPhone ? `Tel: ${record.parentPhone}` : ''
  ].filter(Boolean);
  drawFieldBox(
    gx,
    curY,
    leftW,
    rowH,
    'የተወለደበት ጤና ተቋም / Health Facility',
    facBi.am,
    facBi.en || undefined
  );
  drawFieldBox(
    gx + leftW + gapX,
    curY,
    rightW,
    rowH,
    'የተወለደበት ቦታ / Place of Birth',
    placeBi.am,
    placeSubParts.length > 0 ? placeSubParts.join(' · ') : undefined
  );
  curY += rowH + rowGap;

  // Row 5: Date of Birth | Time of Birth (SAME leftW/rightW split!)
  const birthDual = formatBirthDateDual(record.birthDate);
  drawFieldBox(
    gx,
    curY,
    leftW,
    124,
    'የተወለደበት ቀን / Date of Birth (E.C. & G.C.)',
    birthDual.primary,
    birthDual.secondary ? `እ.ኤ.አ / G.C.: ${birthDual.secondary}` : undefined
  );
  drawFieldBox(
    gx + leftW + gapX,
    curY,
    rightW,
    124,
    'የተወለደበት ሰዓት / Time of Birth',
    formatBirthTimeDisplay(record.birthTime)
  );
  curY += 124 + 30;

  // Horizontal divider before issuance & signature footer
  ctx.strokeStyle = isBw ? '#000000' : '#d97706';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(gx, curY);
  ctx.lineTo(W - gx, curY);
  ctx.stroke();

  curY += 26;
  const issueDual = formatBirthDateDual(record.cardIssueDate);

  // Left: Card Issue Date
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = isBw ? '#1e293b' : '#475569';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillText('የልደት ካርድ የተሰጠበት ቀን / Date Issued', gx + 10, curY);

  ctx.fillStyle = '#000000';
  ctx.font = `800 28px ${FONT_STACK}`;
  ctx.fillText(issueDual.primary, gx + 10, curY + 34, 620);
  if (issueDual.secondary) {
    ctx.fillStyle = isBw ? '#334155' : '#64748b';
    ctx.font = `600 20px ${FONT_STACK}`;
    ctx.fillText(`እ.ኤ.አ / G.C.: ${issueDual.secondary}`, gx + 10, curY + 74, 620);
  }
  ctx.fillStyle = isBw ? '#334155' : '#64748b';
  ctx.font = `600 15px ${FONT_STACK}`;
  ctx.fillText("የሴቶችና የልጆች አገልግሎት / Women's & Children's Ministry", gx + 10, curY + 118, 620);

  // Center: Round Official Church Seal Frame
  const sealCx = W / 2;
  const sealCy = curY + 86;
  ctx.save();
  ctx.strokeStyle = isBw ? '#000000' : '#1e3a8a';
  ctx.globalAlpha = isBw ? 0.55 : 0.45;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isBw ? '#000000' : '#1e3a8a';
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText('የቤተ ክርስቲያን ማህተም', sealCx, sealCy - 12, 118);
  ctx.font = `600 13px ${FONT_STACK}`;
  ctx.fillText('Church Seal', sealCx, sealCy + 14, 118);
  ctx.restore();

  // Right: Simplified Church Chairperson Name & Signature
  const sigBlockX = W - gx - 640;
  const sigBlockW = 628;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = isBw ? '#0f172a' : '#475569';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.fillText(
    resolveShortChairTitle(record.chairpersonTitle),
    sigBlockX + sigBlockW / 2,
    curY,
    sigBlockW
  );

  // Optional uploaded signature image
  if (sigImg) {
    ctx.save();
    if (isBw) ctx.filter = 'grayscale(100%) contrast(1.2)';
    const maxSigW = 280;
    const maxSigH = 68;
    const ratio = Math.min(maxSigW / sigImg.width, maxSigH / sigImg.height, 1);
    const dw = sigImg.width * ratio;
    const dh = sigImg.height * ratio;
    ctx.drawImage(
      sigImg,
      sigBlockX + (sigBlockW - dw) / 2,
      curY + 28 + (maxSigH - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
  }

  // Signature line
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(sigBlockX + 60, curY + 102);
  ctx.lineTo(sigBlockX + sigBlockW - 60, curY + 102);
  ctx.stroke();

  const chairBi = record.chairpersonName
    ? resolveBilingualText(record.chairpersonName, record.chairpersonNameEn)
    : { am: '_______________________', en: '' };
  ctx.fillStyle = '#000000';
  ctx.font = `800 23px ${FONT_STACK}`;
  ctx.fillText(
    `ስም / Name: ${chairBi.am}`,
    sigBlockX + sigBlockW / 2,
    curY + 112,
    sigBlockW
  );
  if (chairBi.en) {
    ctx.fillStyle = isBw ? '#1e293b' : '#475569';
    ctx.font = `600 17px ${FONT_STACK}`;
    ctx.fillText(chairBi.en, sigBlockX + sigBlockW / 2, curY + 144, sigBlockW);
    ctx.fillStyle = isBw ? '#334155' : '#64748b';
    ctx.font = `600 15px ${FONT_STACK}`;
    ctx.fillText('ፊርማ / Signature', sigBlockX + sigBlockW / 2, curY + 170);
  } else {
    ctx.fillStyle = isBw ? '#334155' : '#64748b';
    ctx.font = `600 16px ${FONT_STACK}`;
    ctx.fillText('ፊርማ / Signature', sigBlockX + sigBlockW / 2, curY + 148);
  }

  // Subtle small bottom footer strip for Card No & Registry Code
  const codeValue = record.linkedMemberCode || record.linkedFamilyCode || '';
  const bottomStripText = codeValue
    ? `ካርድ ቁ / Card No: ${record.cardNumber || '—'}   |   ኮድ / Code: ${codeValue}`
    : `ካርድ ቁ / Card No: ${record.cardNumber || '—'}`;
  const stripY = H - 104;
  ctx.strokeStyle = isBw ? '#94a3b8' : '#e2e8f0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(gx, stripY);
  ctx.lineTo(W - gx, stripY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isBw ? '#334155' : '#475569';
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText(bottomStripText, W / 2, H - 82, W - 260);
}

export async function exportBirthCardsToPdf(
  records: ChildBirthRecord[],
  currentYear: string,
  fileNameOverride?: string,
  colorMode: BirthCardColorMode = 'color'
): Promise<void> {
  if (records.length === 0) return;

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness check failure
    }
  }

  const logoImg = await loadImageSafe(churchLogoImg);
  const canvas = document.createElement('canvas');
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true
  });
  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    if (i % 3 === 0) {
      await new Promise((r) => window.setTimeout(r, 0));
    }
    const [sigImg, childPhotoImg] = await Promise.all([
      loadImageSafe(rec.chairpersonSignatureDataUrl),
      loadImageSafe(rec.childPhotoDataUrl)
    ]);
    renderBirthCardToCanvas(canvas, rec, logoImg, sigImg, childPhotoImg, colorMode);
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    if (i > 0) pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  const modeSuffix = colorMode === 'bw' ? '_BW' : '';
  const fallbackName =
    records.length === 1
      ? `የልደት_ካርድ_${sanitizeFilePart(records[0].childName)}_${sanitizeFilePart(currentYear)}${modeSuffix}.pdf`
      : `የልጆች_የልደት_ካርዶች_${records.length}_${sanitizeFilePart(currentYear)}${modeSuffix}.pdf`;

  pdf.save(fileNameOverride || fallbackName);
}

export async function exportSingleBirthCardToPng(
  record: ChildBirthRecord,
  currentYear: string,
  colorMode: BirthCardColorMode = 'color'
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore
    }
  }
  const [logoImg, sigImg, childPhotoImg] = await Promise.all([
    loadImageSafe(churchLogoImg),
    loadImageSafe(record.chairpersonSignatureDataUrl),
    loadImageSafe(record.childPhotoDataUrl)
  ]);
  const canvas = document.createElement('canvas');
  renderBirthCardToCanvas(canvas, record, logoImg, sigImg, childPhotoImg, colorMode);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const modeSuffix = colorMode === 'bw' ? '_BW' : '';
  link.href = url;
  link.download = `የልደት_ካርድ_${sanitizeFilePart(record.childName)}_${sanitizeFilePart(currentYear)}${modeSuffix}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
