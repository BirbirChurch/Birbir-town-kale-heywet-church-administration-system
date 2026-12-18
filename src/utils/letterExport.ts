import {
  OfficialChurchLetterRecord,
  OfficialLetterFamilyEntry,
  OfficialLetterIssuerOffice,
  OfficialLetterSignatoryRole,
  OfficialLetterType
} from '../types';
import { formatDualDateText } from './ethiopianDate';
import { getSafeFontCaptureOptions } from './exportToImage';
import { getHRCategoryLabel } from './missionaryHrSync';
import churchLogoImg from '../assets/church-logo.jpg';

export const OFFICIAL_LETTER_TYPE_LABELS: Record<
  OfficialLetterType,
  { am: string; en: string; subjectAm: string }
> = {
  support: {
    am: 'የድጋፍ ደብዳቤ',
    en: 'Support Letter',
    subjectAm: 'የድጋፍ እና የትብብር ደብዳቤ ስለመስጠት'
  },
  transfer: {
    am: 'የመሸኛ / የዝውውር ደብዳቤ',
    en: 'Farewell / Transfer Letter',
    subjectAm: 'የቤተ ክርስቲያን አባልነት / የአገልጋይ መሸኛ ደብዳቤ'
  },
  experience: {
    am: 'የአገልግሎትና የስራ ልምድ ምስክርነት',
    en: 'Ministry & Work Experience Letter',
    subjectAm: 'የአገልግሎት እና የስራ ልምድ ማረጋገጫ ደብዳቤ'
  },
  recommendation: {
    am: 'የምስክርነት / የማስረጃ ደብዳቤ',
    en: 'Character & Testimony Recommendation',
    subjectAm: 'የክርስቲያናዊ ሕይወት እና አገልግሎት ምስክርነት ደብዳቤ'
  },
  other: {
    am: 'ሌላ ይፋዊ ደብዳቤ',
    en: 'Other Official Letter',
    subjectAm: 'ይፋዊ የቤተ ክርስቲያን ደብዳቤ'
  }
};

export const ISSUER_OFFICE_LABELS: Record<
  OfficialLetterIssuerOffice,
  { am: string; en: string; code: string }
> = {
  spiritual_council: {
    am: 'መንፈሳዊ ዘርፍ',
    en: 'Spiritual Sector',
    code: 'መን/ዘርፍ'
  },
  admin_finance: {
    am: 'አስተዳደርና ፋይናንስ ዘርፍ',
    en: 'Administration & Finance Sector',
    code: 'አስ/ፋይ'
  },
  elders_council: {
    am: 'የሽማግሌዎች / የስራ አስፈጻሚ ጉባኤ',
    en: 'Executive / Elders Council',
    code: 'ሽ/ጉባኤ'
  },
  joint_spiritual_admin: {
    am: 'መንፈሳዊ ዘርፍ እና አስተዳደርና ፋይናንስ',
    en: 'Joint Spiritual Sector & Admin/Finance',
    code: 'መን/አስ'
  }
};

export const PAGE_SCOPE_LETTER_ABBREVIATIONS: Record<string, string> = {
  'unit:general_assembly': 'ጠ/ጉባኤ',
  'unit:auditor': 'ኦዲተር',
  'unit:elders_council': 'ሽ/ጉባኤ',
  'unit:office': 'ጽ/ቤት',
  'unit:holistic_community': 'ሁ/ማ/አገ',
  'unit:development': 'ል/ዘርፍ',
  'unit:admin_finance': 'አስ/ፋይ',
  'unit:spiritual_council': 'መን/ዘርፍ',
  'unit:evangelism': 'ወን/አገ',
  'unit:deacons': 'ዲ/አገ',
  'unit:women_ministry': 'ሴ/አገ',
  'unit:youth_ministry': 'ወጣ/አገ',
  'unit:children_ministry': 'ልጆ/አገ',
  'unit:chapels_dept': 'ቻፕሎች',
  'unit:love_compassion': 'ፍ/ርኅራሄ',
  'unit:bible_school': 'መ/ቅ/ት/ቤት',
  'unit:rehoboth_school': 'ርኆ/ት/ቤት',
  'unit:men_fellowship': 'ወን/መተ',
  'unit:women_fellowship': 'ሴ/መተ',
  'unit:youth_children_dev_et1004': 'ኢት1004',
  'admin:overview': 'ዋ/አዲሚን',
  'admin:familyDirectory': 'ቤተ/መዝ',
  'admin:sectorGuidelines': 'መመሪያ',
  'admin:communityHub': 'መልእ/ማዕ',
  'admin:securityMonitor': 'ደህንነት',
  'admin:planDispatch': 'ዕቅድ',
  'admin:pinManage': 'ፒን',
  'admin:churchStats': 'ስታቲስቲክስ'
};

export function getSectorAbbreviationForLetterNo(
  pageScopeKey?: string,
  pageLabelAm?: string
): string {
  const key = String(pageScopeKey || '').trim();
  if (key && PAGE_SCOPE_LETTER_ABBREVIATIONS[key]) {
    return PAGE_SCOPE_LETTER_ABBREVIATIONS[key];
  }

  if (key.startsWith('chapel:')) {
    const chapelRaw = key.slice('chapel:'.length).trim();
    const cleanedChapel = chapelRaw
      .replace(/ቻፕል/g, '')
      .replace(/chapel/gi, '')
      .replace(/\s+/g, '')
      .trim();
    if (cleanedChapel) return `${cleanedChapel}/ቻ`;
  }

  const label = String(pageLabelAm || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/—.*$/g, '')
    .replace(/\bገጽ\b/g, '')
    .replace(/^የ/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!label) return 'ቤተ/ክ';

  const words = label
    .split(/\s+/)
    .map((w) => w.replace(/^የ/, '').trim())
    .filter(Boolean);

  if (words.length >= 2) {
    return words.map((w) => Array.from(w)[0] || '').filter(Boolean).join('/');
  }
  return Array.from(words[0] || label).slice(0, 8).join('');
}

export const SIGNATORY_ROLE_LABELS: Record<
  OfficialLetterSignatoryRole,
  { am: string; titleAm: string; en: string }
> = {
  chairperson: {
    am: 'በወቅቱ ያለው የቤተክርስቲያኒቱ ሰብሳቢ',
    titleAm: 'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ሰብሳቢ',
    en: 'Current Church Chairperson'
  },
  deputy_chairperson: {
    am: 'ም/ሰብሳቢ',
    titleAm: 'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ም/ሰብሳቢ',
    en: 'Deputy Chairperson'
  },
  sector_chairperson: {
    am: 'የዘርፉ ሰብሳቢ',
    titleAm: 'የዘርፉ ሰብሳቢ',
    en: 'Sector Chairperson'
  },
  sector_coordinator: {
    am: 'የዘርፉ አስተባባሪ',
    titleAm: 'የዘርፉ አስተባባሪ',
    en: 'Sector Coordinator'
  },
  spiritual_pastor: {
    am: 'ሰብሳቢ በሌለበት — በመንፈሳዊ ዘርፍ ያለው መጋቢ',
    titleAm: 'የመንፈሳዊ ዘርፍ መጋቢ (ሰብሳቢ በሌለበት)',
    en: 'Spiritual Sector Pastor'
  },
  hr_officer: {
    am: 'የሰው ኃብት (HR)',
    titleAm: 'የሰው ኃብትና አስተዳደር ዘርፍ',
    en: 'Human Resources'
  }
};

export const CHURCH_TEACHINGS_PRESETS: readonly string[] = [
  'የአዳዲስ አማኞች ትምህርት',
  'የጥምቀት መሠረታዊ ትምህርት',
  'የደቀ መዝሙርነት ትምህርት',
  'መቅህማ (መሠረታዊ ቃለ ሕይወት ማሰልጠኛ)',
  'BTCP (የመጽሐፍ ቅዱስ ማሰልጠኛ ፕሮግራም)',
  'የመጽሐፍ ቅዱስ ትምህርት ቤት',
  'የጋብቻና ቤተሰብ ሕይወት ትምህርት'
];

export function getOfficialLetterTitleAm(letter: Partial<OfficialChurchLetterRecord>): string {
  if (letter.letterType === 'other' && letter.customLetterTypeTitle?.trim()) {
    return letter.customLetterTypeTitle.trim();
  }
  const typeKey = (letter.letterType || 'support') as OfficialLetterType;
  return OFFICIAL_LETTER_TYPE_LABELS[typeKey]?.am || 'ይፋዊ የቤተ ክርስቲያን ደብዳቤ';
}

export function getDefaultSubjectLineAm(letter: Partial<OfficialChurchLetterRecord>): string {
  if (letter.letterType === 'other' && letter.customLetterTypeTitle?.trim()) {
    return `${letter.customLetterTypeTitle.trim()} ስለመስጠት`;
  }
  const typeKey = (letter.letterType || 'support') as OfficialLetterType;
  return OFFICIAL_LETTER_TYPE_LABELS[typeKey]?.subjectAm || 'ይፋዊ የቤተ ክርስቲያን ደብዳቤ';
}

export function suggestNextLetterNumber(
  issuerOffice: OfficialLetterIssuerOffice,
  existingLetters: OfficialChurchLetterRecord[],
  year: string,
  customSectorAbbr?: string
): string {
  const sectorAbbr =
    (customSectorAbbr && customSectorAbbr.trim()) ||
    ISSUER_OFFICE_LABELS[issuerOffice]?.code ||
    'ቤተ/ክ';
  const cleanYear = String(year || '2019').trim();
  let maxSeq = 0;

  existingLetters.forEach((ltr) => {
    const numStr = String(ltr.letterNumber || '').trim();
    if (!numStr.includes(cleanYear)) return;

    const dashYearSeq = numStr.match(/-(\d{4})-(\d{1,5})\s*$/);
    const slashSeqYear = numStr.match(/\/(\d{1,5})\/\d{4}\s*$/);
    const legacySlash = numStr.match(/\/(\d{1,5})\//);

    const parsedStr = dashYearSeq?.[2] || slashSeqYear?.[1] || legacySlash?.[1];
    if (parsedStr) {
      const parsed = parseInt(parsedStr, 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  });

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `ብቃሕቤክ-${sectorAbbr}-${cleanYear}-${nextSeq}`;
}

export function formatFamilyMemberNarrativeSentence(
  entry: OfficialLetterFamilyEntry,
  ordinal: number
): string {
  const genderFull = entry.gender === 'ሴ' ? 'ሴት' : entry.gender === 'ወ' ? 'ወንድ' : entry.gender || '';
  const relationText = entry.relation?.trim() || 'የቤተሰብ አባል';
  const ageText = entry.ageOrNote?.trim() ? `፣ ዕድሜ ${entry.ageOrNote.trim()}` : '';
  const codeText = entry.memberCode?.trim() ? `፣ የአባል ኮድ ${entry.memberCode.trim()}` : '';
  const chapelText = entry.chapel?.trim() ? `፣ የ${entry.chapel.trim()} አባል` : '';
  const maritalText = entry.maritalStatus?.trim() ? `፣ የጋብቻ ሁኔታ ${entry.maritalStatus.trim()}` : '';

  let spiritualClause = entry.churchStatusSummary?.trim() || '';
  if (!spiritualClause) {
    const isChild = relationText.includes('ልጅ');
    const hasFlags =
      entry.isBaptized !== undefined ||
      entry.takesLordsSupper !== undefined ||
      entry.paysTithe !== undefined;

    if (isChild && !entry.isBaptized && !entry.takesLordsSupper) {
      spiritualClause =
        'በቤተ ክርስቲያናችን የልጆች አገልግሎትና የቤተሰብ እንክብካቤ መዝገብ ውስጥ የሚገኙ ልጅ ናቸው';
    } else if (hasFlags) {
      const parts: string[] = [];
      parts.push(entry.isBaptized ? 'የውኃ ጥምቀት የወሰዱ' : 'በመንፈሳዊ እንክብካቤ ላይ ያሉ');
      if (entry.takesLordsSupper !== undefined) {
        parts.push(entry.takesLordsSupper ? 'የጌታ እራት የሚካፈሉ' : 'በጌታ እራት ሥርዓት ያልተመዘገቡ');
      }
      if (entry.paysTithe !== undefined) {
        parts.push(entry.paysTithe ? 'አስራት በታማኝነት የሚከፍሉ' : 'አስራት በመደበኛነት ያልተመዘገቡ');
      }
      spiritualClause = `በቤተ ክርስቲያናችን መረጃ ቋት መሠረት ${parts.join('፣ ')} የቤተሰብ አባል ናቸው`;
    } else {
      spiritualClause = 'በቤተ ክርስቲያናችን መረጃ ቋት ውስጥ በቤተሰብነት ተመዝግበው የሚገኙ ናቸው';
    }
  }

  return `${ordinal}ኛ) ${entry.name.trim()} (${[
    genderFull ? `ጾታ፦ ${genderFull}` : '',
    `ዝምድና፦ ${relationText}`,
    ageText.replace(/^፣\s*/, ''),
    codeText.replace(/^፣\s*/, ''),
    chapelText.replace(/^፣\s*/, ''),
    maritalText.replace(/^፣\s*/, '')
  ]
    .filter(Boolean)
    .join('፣ ')}) ሲሆኑ ${spiritualClause}።`;
}

export function buildChurchFamilyNarrativeParagraph(
  letter: Partial<OfficialChurchLetterRecord>
): string | null {
  if (letter.includesFamily === false) {
    return null;
  }

  const allEntries = (letter.familyMembers || []).filter((f) => f.name.trim());
  const companionEntries = allEntries.filter((f) => !f.id.startsWith('self_'));
  const selfEntry = allEntries.find((f) => f.id.startsWith('self_'));

  if (companionEntries.length === 0) {
    if (letter.includesFamily && (letter.subjectMaritalStatus || letter.familyCode)) {
      const name = letter.subjectName?.trim() || 'ባለጉዳዩ';
      return `የቤተሰብ ሁኔታን በተመለከተ ${name}${
        letter.subjectMaritalStatus ? ` የጋብቻ ሁኔታቸው ${letter.subjectMaritalStatus}` : ''
      }${
        letter.familyCode ? `፣ የቤተሰብ መለያ ኮድ ${letter.familyCode}` : ''
      } መሆኑን ከቤተ ክርስቲያናችን የአባላት መረጃ ቋት እናረጋግጣለን።`;
    }
    return null;
  }

  const subjectName = letter.subjectName?.trim() || 'ባለጉዳዩ';
  const pronoun = letter.subjectGender === 'ሴ' ? 'እህታችን' : 'ወንድማችን';
  const familyCodeNote = letter.familyCode?.trim()
    ? ` (የቤተሰብ መለያ ኮድ፦ ${letter.familyCode.trim()})`
    : '';
  const totalCount = selfEntry ? allEntries.length : companionEntries.length + 1;

  const intro = `ቤተሰብን ይዘው ስለሚሄዱና ስለቤተሰባቸው ሙሉ ሁኔታ በተመለከተ፣ ${pronoun} ${subjectName}${familyCodeNote} በጠቅላላው ${totalCount} የቤተሰብ አባላት ካላቸው ቤተሰብ ውስጥ የሚከተሉትን ${companionEntries.length} የቤተሰብ አባላት ከቤተ ክርስቲያናችን የአባላት መረጃ ቋት በተረጋገጠ ሁኔታ ይዘው የሚጓዙ መሆናቸውን እንገልጻለን።`;

  const memberSentences = companionEntries.map((entry, idx) =>
    formatFamilyMemberNarrativeSentence(entry, idx + 1)
  );

  const destExtra =
    letter.letterType === 'transfer' && letter.destinationChurchName?.trim()
      ? ` በመሆኑም ወደ ${letter.destinationChurchName.trim()} ሲዛወሩ መላው ቤተሰብ በጋራ በአባልነትና በመንፈሳዊ እንክብካቤ እንዲታቀፉ ከቤተ ክርስቲያናችን መረጃ ቋት የተረጋገጠው የቤተሰብ ሁኔታ በዚህ መልኩ ተገልጿል።`
      : '';

  return `${intro} ${memberSentences.join(' ')}${destExtra}`;
}

export function generateDefaultLetterParagraphs(
  letter: Partial<OfficialChurchLetterRecord>
): string[] {
  const name = letter.subjectName?.trim() || '_______________';
  const genderPronoun = letter.subjectGender === 'ሴ' ? 'እህታችን' : 'ወንድማችን';
  const subjectType = letter.subjectType || 'servant';
  const letterType = letter.letterType || 'support';
  const officeLabel =
    ISSUER_OFFICE_LABELS[(letter.issuerOffice || 'spiritual_council') as OfficialLetterIssuerOffice]
      ?.am || 'መንፈሳዊ ዘርፍ';
  const signatoryLabel =
    (letter.signatoryRole && SIGNATORY_ROLE_LABELS[letter.signatoryRole]?.titleAm) ||
    'የቤተክርስቲያኒቱ ሰብሳቢ';

  const familyParagraph = buildChurchFamilyNarrativeParagraph(letter);

  if (subjectType === 'servant') {
    const catLabel = getHRCategoryLabel(letter.servantCategory || 'full_time_minister', 'am');
    const sectorsText =
      (letter.servedSectors || []).filter(Boolean).join('፣ ') ||
      'በተለያዩ የቤተክርስቲያን የአገልግሎት ዘርፎች';
    const rolesText = (letter.servedRoles || []).filter(Boolean).join('፣ ');
    const yearsText = letter.serviceYears?.trim()
      ? `${letter.serviceYears.trim()} ዓመት`
      : 'በተመደቡበት ዘመን ሁሉ';
    const fieldText = letter.missionField?.trim()
      ? ` በተለይም በ${letter.missionField.trim()} የአገልግሎት ቦታ ላይ`
      : '';
    const codeText = letter.memberCode?.trim() ? ` (የአባል መለያ ኮድ፦ ${letter.memberCode.trim()})` : '';
    const chapelText = letter.subjectChapel?.trim() ? `፣ በ${letter.subjectChapel.trim()} አጥቢያ መዝገብ የሚገኙት` : '';

    const p1 = `በጌታችንና በመድኃኒታችን በኢየሱስ ክርስቶስ ስም ሰላምታ እያቀረብን፣ ${genderPronoun} ${name}${codeText}${chapelText} በብርብር ከተማ አጥቢያ ቃለ ሕይወት ቤተ ክርስቲያን ውስጥ በ${catLabel} ደረጃ ለ${yearsText} ያህል የስራና የአገልግሎት ልምድ በማካበት በ${sectorsText} ዘርፎች ላይ${rolesText ? ` በ${rolesText} ኃላፊነት` : ''}${fieldText} በታማኝነትና በትጋት ሲያገለግሉ መቆየታቸውን በ${officeLabel} በኩል በጋራ እናረጋግጣለን።`;

    const testimonyText =
      letter.lifeTestimony?.trim() ||
      'በመንፈሳዊ ሕይወታቸው ምሳሌያዊ፣ በሥነ-ምግባራቸው የታመኑና ለተሰጣቸው የወንጌል አገልግሎት ትጉህ ሆነው ሲያገለግሉ ቆይተዋል።';

    const p2 = `ስለ ሕይወትና አገልግሎት ምስክርነታቸውን በተመለከተ ${testimonyText.replace(/።+$/, '')}። ከቤተ ክርስቲያኒቱ አመራር፣ ከሥራ ባልደረቦች እና ከምእመናን ጋር ባላቸው መንፈሳዊ ሕብረትም በመልካም ሥነ-ምግባር የተመሰገኑ አገልጋይ መሆናቸው ተረጋግጧል።`;

    let pClosing = '';
    const destName = letter.destinationChurchName?.trim();
    const destAddr = letter.destinationChurchAddress?.trim();
    const destFull = destName ? `${destName}${destAddr ? ` (${destAddr})` : ''}` : '';

    if (letterType === 'support') {
      pClosing = `ስለሆነም ለቀጣይ መንፈሳዊ አገልግሎታቸውና ተልዕኳቸው ስኬት ይረዳቸው ዘንድ${
        destFull ? ` ወደ ${destFull} ለሚያደርጉት ጉዞም` : ''
      } ይህን የድጋፍ ደብዳቤ የጻፍንላቸው መሆኑን እየገለጽን፣ የሚመለከታቸው አካላት ሁሉ አስፈላጊውን መንፈሳዊና አስተዳደራዊ ትብብር እንዲያደርጉላቸው በጌታ ፍቅር እንጠይቃለን።`;
    } else if (letterType === 'transfer') {
      pClosing = `በአሁኑ ወቅት${
        destFull ? ` ወደ ${destFull}` : ''
      } በሚያደርጉት ዝውውር እና ቀጣይ የወንጌል አገልግሎት${
        familyParagraph ? ' ከነመላ ቤተሰባቸው ጋር' : ''
      } በመልካም ፈቃድ እና በጸሎት የምንሸኛቸው መሆኑን እያሳወቅን፣ በሄዱበት አጥቢያ ቤተ ክርስቲያን ሁሉ ሙሉ ተቀባይነትና የአገልግሎት ድጋፍ እንዲደረግላቸው ይህን የመሸኛ ደብዳቤ በ${signatoryLabel} ፊርማ ሰጥተናቸዋል።`;
    } else if (letterType === 'experience') {
      pClosing = `ይህ የአገልግሎት እና የስራ ልምድ ማረጋገጫ ደብዳቤ ${genderPronoun} ${name} በቤተ ክርስቲያናችን ውስጥ ለ${yearsText} በ${sectorsText} ያከናወኑትን መልካም አገልግሎት ለሚመለከታቸው አካላት ሁሉ በይፋ ለማረጋገጥ የተሰጠ ሰነድ ነው።`;
    } else {
      pClosing = `ይህ ይፋዊ ደብዳቤ ከላይ በተገለጸው የአገልግሎት ታሪክና የሕይወት ምስክርነት መሠረት በ${officeLabel} ተዘጋጅቶ በ${signatoryLabel} ፊርማ የተሰጠ መሆኑን በአክብሮት እንገልጻለን።`;
    }

    const paragraphs = [p1, p2];
    if (familyParagraph) {
      paragraphs.push(familyParagraph);
    } else if (letter.includesFamily === false && letterType === 'transfer') {
      paragraphs.push(
        `${genderPronoun} ${name} በዚህ ወቅት ለብቻቸው የሚጓዙ መሆናቸውን እየገለጽን በቀጣይ አገልግሎታቸውና ሕይወታቸው ሁሉ የጌታ ጸጋ እንዲያግዛቸው እንጸልያለን።`
      );
    }
    paragraphs.push(pClosing);

    const extra = letter.additionalNote?.trim();
    if (extra) paragraphs.push(extra);
    return paragraphs;
  }

  // Subject Type === 'member'
  const durationText = letter.membershipDuration?.trim() || 'ለበርካታ ዓመታት';
  const chapelClause = letter.subjectChapel?.trim()
    ? ` በ${letter.subjectChapel.trim()} አጥቢያ ህብረት ውስጥ`
    : '';
  const maritalClause = letter.subjectMaritalStatus?.trim()
    ? `፣ የጋብቻ ሁኔታቸው ${letter.subjectMaritalStatus.trim()} የሆኑት`
    : '';

  const baptismSentence = letter.isBaptized
    ? 'የውኃ ጥምቀት የወሰዱና የቤተ ክርስቲያን ሙሉ አባል የሆኑ'
    : 'የቤተ ክርስቲያን ቋሚ አባል የሆኑ';
  const supperSentence = letter.takesLordsSupper
    ? 'የጌታ እራት ሥርዓት በቋሚነት የሚካፈሉ'
    : 'በጌታ እራት ሥርዓት ተሳትፎ ያልተመዘገቡ';
  const titheSentence = letter.paysTithe
    ? 'አስራት በታማኝነት የሚከፍሉ'
    : 'አስራት በመደበኛነት በመክፈል ረገድ ያልተመዘገቡ';
  const faithfulnessClause =
    letter.faithfulnessStatus === 'not_faithful'
      ? 'በቤተ ክርስቲያን ውስጥ ባላቸው ተሳትፎና አስራት አከፋፈል ረገድ ክፍተት ያለባቸው መሆኑን በግልጽ እናሳውቃለን'
      : 'በቤተ ክርስቲያን አጠቃላይ መንፈሳዊ ተሳትፎ፣ በጌታ እራት እና አስራት በመክፈል ረገድ ታማኝ አባል መሆናቸውን በሙሉ ልብ እናረጋግጣለን';

  const m1 = `በጌታችንና በመድኃኒታችን በኢየሱስ ክርስቶስ ስም ሰላም እያልን፣ ${genderPronoun} ${name}${
    letter.memberCode ? ` (የአባል መለያ ኮድ፦ ${letter.memberCode})` : ''
  }${maritalClause} በብርብር ከተማ አጥቢያ ቃለ ሕይወት ቤተ ክርስቲያን${chapelClause} ውስጥ ለ${durationText} ያህል አባል ሆነው የቆዩ ናቸው። በአጥቢያችን ቆይታቸውም ${baptismSentence}፣ ${supperSentence} እና ${titheSentence} ሲሆኑ፣ ${faithfulnessClause}።`;

  const teachingsList = [
    ...(letter.studiedTeachings || []).filter(Boolean),
    ...(letter.customTeachingsText?.trim() ? [letter.customTeachingsText.trim()] : [])
  ];
  const m2 =
    teachingsList.length > 0
      ? `በቤተ ክርስቲያናችን ውስጥ በሚሰጡ መንፈሳዊ ትምህርቶችና የእምነት ሥልጠናዎች ላይም በመሳተፍ ${teachingsList.join('፣ ')} የተባሉትን ትምህርቶች የተማሩና በቃሉ እውነት የታነፁ አባል መሆናቸውን እንገልጻለን።`
      : `በቤተ ክርስቲያናችን ውስጥ በሚሰጡ መሠረታዊ ክርስቲያናዊ ትምህርቶችና የምእመናን ሕብረት ፕሮግራሞች ላይ በመሳተፍ በመንፈሳዊ ሕይወታቸው ሲታነፁ የቆዩ አባል ናቸው።`;

  const destName = letter.destinationChurchName?.trim() || '_____________________';
  const destAddr = letter.destinationChurchAddress?.trim();
  const destFull = destAddr ? `${destName} (አድራሻ፦ ${destAddr})` : destName;

  let mClosing = '';
  if (letterType === 'transfer') {
    mClosing = `በአሁኑ ወቅት ወደ ${destFull} አጥቢያ ቤተ ክርስቲያን ስለሚዛወሩ በ${officeLabel} በኩል ይህ የመሸኛ እና የአባልነት ማስተላለፊያ ደብዳቤ ተዘጋጅቶ በ${signatoryLabel} ፊርማ ተሰጥቷቸዋል። ስለሆነም የተከበረችው አጥቢያ ቤተ ክርስቲያን ${genderPronoun} ${name}${
      familyParagraph ? ' እና ከላይ የተዘረዘሩትን መላ ቤተሰባቸውን በሙሉ' : ''
    } በክርስቲያናዊ ፍቅር ተቀብላ በመንፈሳዊ ሕብረትና በቋሚ አባልነት እንድታቅፋቸው በጌታ ስም እናሳስባለን።`;
  } else if (letterType === 'support') {
    mClosing = `ይህ የድጋፍ ደብዳቤ${
      letter.destinationChurchName?.trim() ? ` ወደ ${destFull} ለሚያደርጉት ጉዞ እና` : ''
    } ለተጠቀሰው መልካም ዓላማ ይረዳቸው ዘንድ በ${officeLabel} ተሞልቶ በ${signatoryLabel} ፊርማ የተሰጠ ሲሆን፣ የሚመለከታቸው ሁሉ አስፈላጊውን ትብብርና ድጋፍ እንዲያደርጉላቸው በትህትና እንጠይቃለን።`;
  } else {
    mClosing = `ይህ የምስክርነት ደብዳቤ በ${officeLabel} በኩል ከቤተ ክርስቲያናችን መረጃ ቋት በተረጋገጠው ትክክለኛ መረጃ መሠረት ተዘጋጅቶ በ${signatoryLabel} ፊርማ የተሰጠ መሆኑን እንገልጻለን።${
      letter.destinationChurchName?.trim() ? ` የሚሄዱበት አጥቢያ ቤተ ክርስቲያን፦ ${destFull}።` : ''
    }`;
  }

  const paragraphs = [m1, m2];
  if (familyParagraph) {
    paragraphs.push(familyParagraph);
  } else if (letter.includesFamily === false && letterType === 'transfer') {
    paragraphs.push(
      `በተጨማሪም ${genderPronoun} ${name} በዚህ ወቅት ቤተሰብ ሳይዙ ለብቻቸው ወደ ተጠቀሰው ስፍራ የሚሄዱ መሆናቸውን ከመረጃ ቋታችን አረጋግጠን እንገልጻለን።`
    );
  }
  paragraphs.push(mClosing);

  const extra = letter.additionalNote?.trim();
  if (extra) paragraphs.push(extra);
  return paragraphs;
}

export function getResolvedLetterParagraphs(letter: Partial<OfficialChurchLetterRecord>): string[] {
  if (letter.customBodyText && letter.customBodyText.trim()) {
    return letter.customBodyText
      .split(/\n{2,}|\r\n\r\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }
  return generateDefaultLetterParagraphs(letter);
}

export async function exportOfficialLetterToPdf(
  element: HTMLElement,
  fileName: string
): Promise<void> {
  const [{ toPng }, { jsPDF }] = await Promise.all([
    import('html-to-image'),
    import('jspdf')
  ]);
  const safeFontOpts = getSafeFontCaptureOptions();
  const captureOpts = {
    quality: 1,
    pixelRatio: 2.5,
    backgroundColor: '#ffffff',
    cacheBust: true,
    ...safeFontOpts
  };
  let dataUrl: string;
  try {
    dataUrl = await toPng(element, captureOpts);
  } catch {
    dataUrl = await toPng(element, { ...captureOpts, skipFonts: true });
  }

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgWidth = pageWidth;
  const imgHeight = (img.height * imgWidth) / Math.max(1, img.width);

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
  heightLeft -= pageHeight;

  while (heightLeft > 4) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
    heightLeft -= pageHeight;
  }

  const cleanFileName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  pdf.save(cleanFileName);
}

const escapeHtml = (value: string | undefined | null): string =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

async function getChurchLogoDataUrl(): Promise<string> {
  try {
    if (typeof churchLogoImg === 'string' && churchLogoImg.startsWith('data:')) {
      return churchLogoImg;
    }
    const resp = await fetch(churchLogoImg);
    const blob = await resp.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

export async function exportOfficialLetterToWord(
  letter: OfficialChurchLetterRecord,
  paragraphs?: string[]
): Promise<void> {
  const logoDataUrl = await getChurchLogoDataUrl();
  const bodyParagraphs =
    paragraphs && paragraphs.length > 0 ? paragraphs : getResolvedLetterParagraphs(letter);
  const dualDate = formatDualDateText(letter.issueDate);
  const titleAm = getOfficialLetterTitleAm(letter);
  const subjectLine = letter.letterSubjectLine?.trim() || getDefaultSubjectLineAm(letter);
  const officeAm = ISSUER_OFFICE_LABELS[letter.issuerOffice]?.am || 'መንፈሳዊ ዘርፍ';
  const signatoryTitleAm =
    letter.signatoryTitle?.trim() ||
    SIGNATORY_ROLE_LABELS[letter.signatoryRole]?.titleAm ||
    'የቤተክርስቲያኒቱ ሰብሳቢ';
  const extraSignatoryLabels: Record<string, string> = {
    sector_chairperson: 'የዘርፉ ሰብሳቢ',
    deputy_chairperson: 'ም/ሰብሳቢ',
    sector_coordinator: 'የዘርፉ አስተባባሪ',
    church_chairperson: 'የቤተ ክርስቲያኒቱ ሰብሳቢ',
    hr_officer: 'የሰው ኃብት',
    spiritual_council: 'መንፈሳዊ ዘርፍ'
  };
  const coSignatoriesHtml = (letter.designatedSignatoryRoles || [])
    .map(
      (roleKey) =>
        `<div style="margin-top:14pt;text-align:right;">
          <p style="text-align:right;margin:0;">______________________________</p>
          <p style="text-align:right;margin:2pt 0 0 0;font-size:9.5pt;font-weight:bold;color:#334155;">${escapeHtml(
            extraSignatoryLabels[roleKey] || roleKey
          )}</p>
        </div>`
    )
    .join('');
  const showStampBox = letter.letterOrigin !== 'internal';

  // Pure narrative prose Word document — ZERO tables anywhere inside any letter.
  const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(titleAm)} - ${escapeHtml(letter.subjectName)}</title>
  <style>
    @page WordSection1 {
      size: A4 portrait;
      margin: 20mm 22mm 20mm 22mm;
    }
    div.WordSection1 { page: WordSection1; }
    body {
      font-family: 'Nyala', 'Noto Sans Ethiopic', 'Abyssinica SIL', 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      line-height: 1.7;
      font-size: 11.5pt;
    }
  </style>
</head>
<body>
  <div class="WordSection1">
    <div style="border-bottom:2.5pt solid #1e3a8a;padding-bottom:8pt;margin-bottom:14pt;overflow:hidden;">
      ${
        logoDataUrl
          ? `<img src="${logoDataUrl}" width="64" height="64" style="float:left;width:64px;height:64px;border-radius:10px;border:1.5pt solid #fcd34d;margin-right:10pt;" alt="Church Logo" />`
          : ''
      }
      <div style="text-align:center;">
        <div style="font-size:15pt;font-weight:bold;color:#1e3a8a;">የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን</div>
        <div style="font-size:13pt;font-weight:bold;color:#0f172a;">የብርብር ከተማ አጥቢያ ቃለ ሕይወት ቤተ ክርስቲያን</div>
        <div style="font-size:9.5pt;color:#475569;">Birbir Town Kale Heywet Church · ${escapeHtml(officeAm)}</div>
      </div>
    </div>

    <p style="text-align:right;margin:0 0 2pt 0;font-size:10.5pt;">
      <b>የደብዳቤ ቁጥር፦</b> ${escapeHtml(letter.letterNumber || '___________')}
    </p>
    <p style="text-align:right;margin:0 0 10pt 0;font-size:10.5pt;">
      <b>ቀን፦</b> ${escapeHtml(dualDate)}
    </p>

    <p style="margin:0 0 3pt 0;font-size:10.5pt;">
      <b>አዘጋጅ ክፍል፦</b> ${escapeHtml(officeAm)}
    </p>
    ${
      letter.refIssuedByOffice || letter.refIssuedByName
        ? `<p style="margin:0 0 8pt 0;font-size:9.5pt;color:#475569;">የደብዳቤ ቁጥር ሰጪ አካል፦ ${escapeHtml(
            letter.refIssuedByOffice || ''
          )} ${letter.refIssuedByName ? `(${escapeHtml(letter.refIssuedByName)})` : ''}</p>`
        : ''
    }

    <p style="margin:8pt 0 12pt 0;font-size:11.5pt;">
      <b>ለ፦</b> ${escapeHtml(letter.recipientOrToWhom?.trim() || 'ለሚመለከተው ሁሉ')}
    </p>

    <p style="text-align:center;margin:10pt 0 14pt 0;font-size:12pt;font-weight:bold;text-decoration:underline;">
      ጉዳዩ፦ ${escapeHtml(subjectLine)}
    </p>

    ${bodyParagraphs
      .map(
        (p) =>
          `<p style="text-align:justify;margin:0 0 10pt 0;font-size:11.5pt;line-height:1.7;">${escapeHtml(p)}</p>`
      )
      .join('')}

    <div style="margin-top:28pt;font-size:10.5pt;">
      <p style="text-align:right;margin:0 0 22pt 0;">ከሰላምታ ጋር</p>
      <p style="text-align:right;margin:0;">______________________________</p>
      <p style="text-align:right;margin:2pt 0 0 0;font-weight:bold;color:#0f172a;">${escapeHtml(letter.signatoryName || '____________________')}</p>
      <p style="text-align:right;margin:0 0 10pt 0;font-size:9.5pt;color:#334155;">${escapeHtml(signatoryTitleAm)}</p>
      ${coSignatoriesHtml}
      ${
        letter.preparedByName
          ? `<p style="margin:10pt 0 6pt 0;font-size:9.5pt;color:#475569;"><b>ደብዳቤውን ያዘጋጀው፦</b> ${escapeHtml(letter.preparedByName)}</p>`
          : ''
      }
      ${
        showStampBox
          ? `<div style="border:1pt dashed #94a3b8;width:130pt;height:44pt;text-align:center;line-height:44pt;font-size:9pt;color:#64748b;">
        የቤተክርስቲያን ማህተም
      </div>`
          : ''
      }
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob(['\uFEFF', htmlDoc], {
    type: 'application/msword;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (letter.subjectName || 'letter').replace(/[\\/:*?"<>|]+/g, '_');
  const safeRef = (letter.letterNumber || letter.year || '').replace(/[\\/:*?"<>|]+/g, '-');
  link.href = url;
  link.download = `${titleAm}_${safeName}_${safeRef || 'doc'}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
