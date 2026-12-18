import {
  AnnualPlanItem,
  ChapelLeaderCategoryId,
  ChurchHRRecord,
  DepartmentWorkspaceData,
  EvangelismMissionaryRecord,
  OrgUnitId,
  UnitLeaderRecord
} from '../types';
import {
  DEFAULT_BIBLE_SCHOOL_COURSES,
  DEFAULT_BIBLE_SCHOOL_TEACHERS
} from './bibleSchoolDefaultCourses';

export type OrgUnitKind =
  | 'governance'
  | 'council_registry'
  | 'ministry'
  | 'finance'
  | 'school'
  | 'children_sunday_school'
  | 'chapels'
  | 'special_hub';

export interface OrgUnitDefinition {
  id: OrgUnitId;
  code: string;
  name: string;
  shortDesc: string;
  parentId: OrgUnitId | null;
  level: 1 | 2 | 3 | 4 | 5;
  defaultPin: string;
  kind: OrgUnitKind;
  hasChurchRegistry: boolean;
  supportsFinance: boolean;
  memberNoun: string;
  roleColumnLabel: string;
  roleOptions: string[];
  activityCategories: string[];
  financeCategories: string[];
  churchMemberSyncFilter?: 'women' | 'women_ministry' | 'youth' | 'men';
}

export const DEFAULT_LEADERSHIP_ROLE_OPTIONS: string[] = [
  'ሰብሳቢ',
  'ምክትል ሰብሳቢ',
  'ፀሐፊ',
  'ሂሳብ ሹም',
  'ገንዘብ ያዥ',
  'ንብረት ክፍል',
  'የሰው ኃይል',
  'አባል/ምክትል ፀሐፊ',
  'አባል/ምክትል ልማት'
];

export const CHURCH_ORG_UNITS: OrgUnitDefinition[] = [
  {
    id: 'general_assembly',
    code: '0',
    name: 'ጠቅላላ ጉባኤ (የአባላት ጠቅላላ ጉባኤ)',
    shortDesc: 'የአጥቢያ ቤተ ክርስቲያን የበላይ ከፍተኛ ሥልጣን አካል (አንቀጽ 20–21)',
    parentId: null,
    level: 1,
    defaultPin: '3000',
    kind: 'governance',
    hasChurchRegistry: true,
    supportsFinance: false,
    memberNoun: 'የጠቅላላ ጉባኤ አባል (መደበኛ የአጥቢያ አባል)',
    roleColumnLabel: 'የጉባኤ አባልነት / ድርሻ',
    roleOptions: [
      'መደበኛ የአጥቢያ ቤተ ክርስቲያን አባል (21.1)',
      'የጉባኤው መሪ / ሰብሳቢ (25.1.2)',
      'የጉባኤው ጸሐፊ (26.1.3)',
      'የላይኛው እርከን ተወካይ / ታዛቢ (21.5)',
      'የአስመራጭ ኮሚቴ አባል (20.8 / 37.2)',
      'የጉባኤ አባል'
    ],
    activityCategories: [
      'መደበኛ የ6 ወር ጠቅላላ ጉባኤ (21.2)',
      'አስቸኳይ ጠቅላላ ጉባኤ (21.2)',
      'ዓመታዊ ዕቅድና በጀት ማጽደቅ (20.3)',
      'የ6 ወር ሪፖርትና አፈጻጸም ግምገማ (20.4)',
      'የሽማግሌዎች፣ ኮሚቴዎችና ኦዲተር ምርጫ/ማጽደቅ (20.8 / 37.2)',
      'ዓመታዊ የኦዲት ሪፖርት መቀበልና መወሰን (37.1.4)',
      'የአባልነት ሥነ-ሥርዓትና የመጨረሻ ውሳኔ (20.10)',
      'የኅብረቱ ጠቅላላ ጉባኤ ውሳኔ አፈጻጸም (20.12–20.13)'
    ],
    financeCategories: []
  },
  {
    id: 'auditor',
    code: '0.1',
    name: 'ኦዲተር (ገለልተኛ የኦዲት ኮሚቴ)',
    shortDesc: 'ተጠሪነቱ በቀጥታ ለጠቅላላ ጉባኤ (2–3 አባላት · አንቀጽ 37)',
    parentId: 'general_assembly',
    level: 2,
    defaultPin: '3002',
    kind: 'governance',
    hasChurchRegistry: false,
    supportsFinance: false,
    memberNoun: 'የኦዲተር ኮሚቴ አባል (ገለልተኛ)',
    roleColumnLabel: 'የኦዲት ኮሚቴ ድርሻ',
    roleOptions: [
      'ዋና ኦዲተር (የኮሚቴ ሰብሳቢ — 37.4)',
      'ምክትል ኦዲተር / ጸሐፊ (37.4)',
      'የኦዲተር ኮሚቴ አባል (2–3 አባላት — 37.4)',
      'ገለልተኛ የንብረት ቆጠራ ተቆጣጣሪ (37.1.2)'
    ],
    activityCategories: [
      'የአጥቢያዪቱ ገቢና ወጪ ሂሣብ ምርመራ (37.1.1)',
      'የንብረት ምዝገባና ዓመታዊ ቆጠራ ማረጋገጫ (37.1.2)',
      'የሰኔ 30 ዓመታዊ ሂሣብ መዝጊያ ቁጥጥር (37.1.3)',
      'ለጠቅላላ ጉባኤ ዓመታዊ የኦዲት ሪፖርት ማቅረብ (37.1.4)',
      'በመሪዎች ምርጫ ወቅት የገንዘብና ንብረት ርክክብ (37.1.5)',
      'ለበላይ መዋቅሮች የመቶኛ መዋጮ ማረጋገጫ (37.1.6)',
      'የጸደቀውን የኦዲት ሪፖርት ለቀጣይ መዋቅር መላክ (37.5)'
    ],
    financeCategories: []
  },
  {
    id: 'elders_council',
    code: '1',
    name: 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)',
    shortDesc: '',
    parentId: 'general_assembly',
    level: 2,
    defaultPin: '3001',
    kind: 'governance',
    hasChurchRegistry: true,
    supportsFinance: false,
    memberNoun: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ አባል',
    roleColumnLabel: 'የአመራር ምድብ / ውክልና',
    roleOptions: [
      'የቤተክርስቲያን አባት መሪ',
      'ከሴቶች አገልግሎት ተወካይ',
      'ከወጣቶች አገልግሎት ተወካይ',
      'ከመንፈሳዊ ዘርፍ ተወካይ (መጋቢ)',
      'ዋና ሰብሳቢ',
      'ምክትል ሰብሳቢ',
      'ጸሐፊ',
      'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ አባል'
    ],
    activityCategories: [
      'ሐሙስ ምሽት ቋሚ ስብሰባ',
      'ውሳኔና መመሪያ',
      'የመምሪያ ግምገማ',
      'መንፈሳዊ ጉብኝት',
      'ዕቅድ፣ በጀት እና ሪፖርት (23.1.2–23.1.3)',
      'ወንጌልና ሚሲዮናውያን ክትትል (23.1.4–23.1.5)',
      'የትምህርት ቤቶችና ሥልጠና ክትትል (23.1.6–23.1.7)',
      'የሰው ኃብትና የአገልጋዮች ምደባ (23.1.8–23.1.10)',
      'የገቢ ማሰባሰቢያና ዋና ጽ/ቤት ድርሻ (23.1.11, 23.1.23)',
      'ጽሑፎች፣ ዝማሬ እና ስብከት ቁጥጥር (23.1.12–23.1.13)',
      'ውጫዊ ግንኙነት — መንግሥታዊ/NGO (23.1.14)',
      'የጌታ እራት እና ጥምቀት ሥርዓት (23.1.17–23.1.18)',
      'የምክር፣ ጸሎትና ማስታረቅ (23.1.19–23.1.20)'
    ],
    financeCategories: []
  },
  {
    id: 'office',
    code: '1.1',
    name: 'ጽሕፈት ቤት',
    shortDesc: '',
    parentId: 'elders_council',
    level: 3,
    defaultPin: '3100',
    kind: 'council_registry',
    hasChurchRegistry: true,
    supportsFinance: true,
    memberNoun: 'የጽሕፈት ቤት ሠራተኛ / አባል',
    roleColumnLabel: 'የስራ ድርሻ',
    roleOptions: [
      'የአጥቢያ ጸሐፊ',
      'ዋና ጸሐፊ',
      'የጽሕፈት ቤት ኃላፊ',
      'የመረጃ ቋት ባለሙያ',
      'መዝገብ ቤት',
      'ረዳት ጸሐፊ',
      'የስብሰባ አጀንዳና ቃለ ጉባኤ ክፍል'
    ],
    activityCategories: [
      'ደብዳቤና ሰነድ',
      'የመረጃ ማደራጀት',
      'የጽሕፈት ቤት ስብሰባ',
      'ሪፖርት ማዘጋጀት',
      'የአጥቢያ ዓመታዊ ዕቅድና በጀት ቅንጅት (26.1.2)',
      'የስብሰባ አጀንዳና ቃለ ጉባኤ (26.1.3, 26.1.9)',
      'የገንዘብና ንብረት ሰነድ ክትትል (26.1.4–26.1.5)',
      'የሠራተኞች ቅጥርና አስተዳደር (26.1.6)',
      'ለኦዲተር ሁኔታ ማመቻቸት (26.1.7)',
      'ለኅብረቱ የሚላክ ገቢ ክትትል (26.1.8)'
    ],
    financeCategories: ['የጽሕፈት ቤት ወጪ', 'የሰነድና ህትመት', 'መገልገያ ዕቃ', 'ልዩ ገቢ']
  },
  {
    id: 'holistic_community',
    code: '1.1.1',
    name: 'ሁለንተናዊ ማሕበረሰብ አገልግሎት',
    shortDesc: '',
    parentId: 'office',
    level: 4,
    defaultPin: '3101',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ተጠቃሚ / በጎ ፈቃደኛ',
    roleColumnLabel: 'የአገልግሎት ሁኔታ',
    roleOptions: [
      'የማኅበረሰብ ሁለንተናዊ አገልግሎት ሰብሳቢ (ከሽማግሌዎች)',
      'አስተባባሪ (ተጠሪነቱ ለምክትል ሰብሳቢ)',
      'የፕሮጀክት ባለሙያ',
      'በጎ ፈቃደኛ',
      'ድጋፍ ተቀባይ ቤተሰብ',
      'አማካሪ'
    ],
    activityCategories: [
      'የማሕበረሰብ ድጋፍ',
      'ስልጠናና ግንዛቤ',
      'የጤና/ንጽህና ዘመቻ',
      'ክትትልና ጉብኝት',
      'በምክትል ሰብሳቢ በኩል ዕቅድና በጀት (34.1)',
      'የማኅበረሰብ አገልግሎት ጥናትና ሃሳብ (34.3)',
      'የአገልጋዮች አቅም ግንባታ ሥልጠና (34.4)',
      'ከመንግሥትና NGO ጋር ግንኙነት (34.5)',
      'የገቢ ማስገኛ መንገዶች (34.6)'
    ],
    financeCategories: ['የድጋፍ በጀት', 'የበጎ አድራጎት መዋጮ', 'ቁሳቁስ ግዢ', 'የስልጠና ወጪ']
  },
  {
    id: 'development',
    code: '1.1.1.1',
    name: 'የልማት ዘርፍ',
    shortDesc: '',
    parentId: 'holistic_community',
    level: 5,
    defaultPin: '3272',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'የልማት ኮሚቴ / ባለሙያ',
    roleColumnLabel: 'የስራ ክፍል',
    roleOptions: [
      'ሰብሳቢ',
      'ምክትል ሰብሳቢ',
      'ፀሐፊ',
      'ሂሳብ ሹም',
      'ገንዘብ ያዥ',
      'ንብረት ክፍል',
      'የሰው ኃይል',
      'አባል/ምክትል ፀሐፊ',
      'አባል/ምክትል ልማት',
      'የፕሮጀክት መሪ',
      'ቴክኒክ/ምህንድስና'
    ],
    activityCategories: ['ግንባታና ማሻሻያ', 'የገቢ ማስገኛ ፕሮጀክት', 'የመስክ ምልከታ', 'የልማት ኮሚቴ ስብሰባ'],
    financeCategories: ['የልማት ፈንድ ገቢ', 'የግንባታ ዕቃ ወጪ', 'የጉልበት/ባለሙያ ክፍያ', 'የፕሮጀክት ገቢ']
  },
  {
    id: 'admin_finance',
    code: '1.1.2',
    name: 'አስተዳደርና ፋይናንስ',
    shortDesc: '',
    parentId: 'office',
    level: 4,
    defaultPin: '3102',
    kind: 'finance',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'የፋይናንስ/ንብረት/ኦዲት አባል',
    roleColumnLabel: 'የኃላፊነት ክፍል',
    roleOptions: [
      'የፋይናንስ ኃላፊ',
      'ገንዘብ ያዥ (36)',
      'ሂሳብ ሹም / ሠራተኛ (36)',
      'የሰው ኃብትና ንብረት አስተዳደር (36)',
      'ንብረት ክፍል',
      'የአጥቢያ ኦዲተር ኮሚቴ (2–3 አባላት · አንቀጽ 37)',
      'የውስጥ ኦዲተር',
      'ጥበቃና ጥገና'
    ],
    activityCategories: [
      'ወርሃዊ የሂሳብ ዝግ',
      'የንብረት ቆጠራ',
      'የኦዲት ሪፖርት',
      'የበጀት ዝግጅት',
      'የሰኔ 30 ዓመታዊ የሂሣብ መዝጋት (37.1.3)',
      'ለጠቅላላ ጉባኤ ዓመታዊ የኦዲት ሪፖርት (37.1.4)',
      'የመሪዎች ምርጫ ገንዘብና ንብረት ርክክብ (37.1.5)',
      'ለበላይ መዋቅሮች መዋጮ ማረጋገጫ (37.1.6)',
      'ለቀጣይ መዋቅር የኦዲት ሪፖርት መላክ (37.5)'
    ],
    financeCategories: ['አስራት (Tithe)', 'የሰንበት መባ', 'ልዩ ስጦታ/መዋጮ', 'የአገልጋዮች ደመወዝ', 'መብራትና ውሃ', 'ህንጻ ጥገና', 'ለአገልግሎት ዘርፎች ድጋፍ']
  },
  {
    id: 'spiritual_council',
    code: '1.2',
    name: 'የመንፈሳዊ ዘርፍ ጉባኤ',
    shortDesc: '',
    parentId: 'elders_council',
    level: 3,
    defaultPin: '3200',
    kind: 'council_registry',
    hasChurchRegistry: true,
    supportsFinance: false,
    memberNoun: 'የመንፈሳዊ ዘርፍ መሪ',
    roleColumnLabel: 'የአገልግሎት ዘርፍ',
    roleOptions: ['ዋና አስተባባሪ', 'የመንፈሳዊ ዘርፍ ኃላፊ (የ4 ዓመት ምርጫ ዙር)', 'መጋቢ / ፓስተር', 'ወንጌላዊ', 'የዘርፍ ተወካይ', 'ጸሐፊ'],
    activityCategories: [
      'የዘርፍ ጉባኤ',
      'ጸሎትና ጾም',
      'የአገልጋዮች ስልጠና',
      'የሩብ ዓመት ግምገማ',
      'የአምልኮ፣ ጋብቻ፣ ሕፃናት፣ የጌታ እራትና ለቅሶ ሥርዓት (27.1.3)',
      'የጥምቀትና አዳዲስ አማኞች ትምህርት (27.1.4)',
      'የሰንበት/ጸሎት/መጽሐፍ ቅዱስ ጥናት ቡድኖች (27.1.5)',
      'የመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን ምልመላና ምደባ (27.1.7)',
      'የጋብቻ ትምህርትና ምክር አገልግሎት (27.1.10)',
      'መሰረታዊ የደቀ መዝሙርነትና ከስህተት ትምህርት መጠበቅ (27.1.11)'
    ],
    financeCategories: []
  },
  {
    id: 'evangelism',
    code: '1.2.1',
    name: 'የወንጌል አገልግሎት',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3201',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ወንጌላዊ / ሚሽነሪ / አዲስ አማኝ',
    roleColumnLabel: 'ምድብ / ሁኔታ',
    roleOptions: [
      'አለም አቀፋዊ ሚሽነሪ',
      'አገር አቀፋዊ ሚሽነሪ',
      'ክልላዊ ሚሽነሪ',
      'አከባቢያዊ ሚሽነሪ',
      'የወንጌል ቡድን መሪ',
      'ወንጌል ሰባኪ',
      'አዲስ አማኝ (ክትትል)',
      'የጥምቀት ተዘጋጂ',
      'ጸሎት ቡድን'
    ],
    activityCategories: ['የአደባባይ/ቤት ለቤት ወንጌል', 'የሚሽነሪዎች ስምሪትና ጉብኝት', 'አዲስ አማኝ ክትትል', 'የጥምቀት ትምህርት', 'የወንጌል ዘመቻ'],
    financeCategories: ['የሚሽነሪዎች ድጋፍ', 'የወንጌል ትራክትና መጽሐፍ', 'የዘመቻ ትራንስፖርት', 'የቡድን መዋጮ']
  },
  {
    id: 'deacons',
    code: '1.2.2',
    name: 'የዲያቆናት አገልግሎት',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3202',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ዲያቆን / ተገልጋይ',
    roleColumnLabel: 'የአገልግሎት ድርሻ',
    roleOptions: [
      'ዋና ዲያቆን',
      'የዲያቆናት ኮሚቴ አባል (5–7 አባላት)',
      'ዲያቆን',
      'ዲያቆናዊት',
      'የመባ/አሥራት/በኩራት ሰብሳቢ (35.1.2)',
      'የጌታ እራት ክፍል',
      'የመስተንግዶ ክፍል (35.1.4)',
      'የግቢና አዳራሽ ውበት ክፍል (35.1.5)',
      'የጉብኝት ክፍል'
    ],
    activityCategories: [
      'የጌታ እራት አገልግሎት',
      'የህሙማን ጉብኝት',
      'የሀዘን/ማጽናናት',
      'የዲያቆናት ስብሰባ',
      'የእሁድ አምልኮና ፕሮግራም ሥርዓት (35.1.1)',
      'መባ፣ አሥራትና በኩራት በዕለቱ ለገንዘብ ያዥ ገቢ (35.1.2)',
      'የጌታ እራትና ጥምቀት ዝግጅት (35.1.3)',
      'የመስተንግዶ አገልግሎት (35.1.4)',
      'የግቢና አምልኮ አዳራሽ ውበት (35.1.5)'
    ],
    financeCategories: ['የጌታ እራት ወጪ', 'ለህሙማን ድጋፍ', 'መዋጮ']
  },
  {
    id: 'women_ministry',
    code: '1.2.3',
    name: 'የሴቶች አገልግሎት',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3203',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'የሴቶች አገልግሎት አባል',
    roleColumnLabel: 'ቡድን / ኃላፊነት',
    roleOptions: [
      'ሰብሳቢ (የ3 ዓመት ምርጫ ዙር)',
      'የሙሉ ጊዜ የሴቶች አገልግሎት አስተባባሪ',
      'ምክትል ሰብሳቢ',
      'ጸሐፊ',
      'ገንዘብ ያዥ',
      'የሥራ አስፈጻሚ ኮሚቴ አባል',
      'የደቀ መዝሙርነትና መጽሐፍ ቅዱስ ጥናት መሪ',
      'የክህሎት ልማት አስተባባሪ',
      'የጸሎት ቡድን',
      'የመዝሙር ቡድን',
      'መደበኛ አባል (ከ29 ዓመት በላይ)',
      'ባለትዳር አባል (ከ29 ዓመት በታች - በፈቃድ)'
    ],
    activityCategories: [
      'የሴቶች አገልግሎት ጠቅላላ ጉባኤ',
      'የሥራ አስፈጻሚ ኮሚቴ ስብሰባ',
      'የሴቶች የደቀ መዝሙርነትና መጽሐፍ ቅዱስ ትምህርት',
      'የልዩ ልዩ ክህሎት ስልጠና እና ማበረታቻ',
      'የመሪዎች ምርጫና የአገልግሎት ማደራጀት',
      'የጸሎት ቀን እና ሳምንታዊ ህብረት',
      'ለመንፈሳዊ ዘርፍ እና ለቀጣይ እርከን ሪፖርት',
      'የቤተሰብ ጉብኝት እና ማበረታቻ',
      'ከመንፈሳዊ ዘርፍና ከሰብሳቢው የተሰጠ ተግባር'
    ],
    financeCategories: [
      'የአጥቢያ በጀት ድጎማ',
      'የሴቶች አገልግሎት መዋጮ',
      'የደቀ መዝሙርነት ትምህርት ቁሳቁስ ወጪ',
      'የክህሎት ስልጠና ፕሮግራም ወጪ',
      'የኮንፈረንስ እና የጠቅላላ ጉባኤ ወጪ',
      'የድጋፍ ስጦታ'
    ],
    churchMemberSyncFilter: 'women_ministry'
  },
  {
    id: 'youth_ministry',
    code: '1.2.4',
    name: 'የወጣቶች አገልግሎት',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3204',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ወጣት አባል',
    roleColumnLabel: 'የአገልግሎት ድርሻ',
    roleOptions: [
      'ሰብሳቢ (የ3 ዓመት ምርጫ ዙር)',
      'የሙሉ ጊዜ የወጣቶች አገልግሎት አስተባባሪ',
      'ምክትል ሰብሳቢ',
      'ጸሐፊ',
      'ገንዘብ ያዥ',
      'የሥራ አስፈጻሚ ኮሚቴ አባል (3–7 አባላት)',
      'የወጣቶች መሪ',
      'የመዘምራን ህብረት',
      'የመዝሙር መሪዎች ህብረት',
      'የደቀ መዝሙርነት ትምህርት',
      'አባል'
    ],
    activityCategories: [
      'የወጣቶች አምልኮ',
      'የመዘምራን ልምምድ',
      'የመዝሙር መሪዎች ስብሰባ',
      'የደቀ መዝሙርነት ትምህርት',
      'የወጣቶች ካምፕ/ኮንፈረንስ',
      'የወጣቶች ክህሎት ማዳበሪያ (31.1.5)',
      'ወጣቶችና አጥቢያ መሪዎች ትብብር (31.1.6)',
      'የአገልግሎት ማደራጀትና ምርጫ (31.1.2)',
      'የመሪዎች ጉባኤ ተሳትፎ (31.1.7)'
    ],
    financeCategories: ['የወጣቶች መዋጮ', 'የሙዚቃ መሳሪያ/ጥገና', 'የትምህርት/ስልጠና ወጪ', 'የኮንፈረንስ ወጪ'],
    churchMemberSyncFilter: 'youth'
  },
  {
    id: 'children_ministry',
    code: '1.2.5',
    name: 'የልጆች አገልግሎት',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '5678',
    kind: 'children_sunday_school',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ልጅ / ተማሪ',
    roleColumnLabel: 'የኃላፊነት / የክፍል ድርሻ',
    roleOptions: [
      'ሰብሳቢ (የ3 ዓመት ምርጫ ዙር)',
      'የሙሉ ጊዜ የልጆች አገልግሎት አስተባባሪ',
      'ምክትል ሰብሳቢ',
      'ጸሐፊ',
      'ገንዘብ ያዥ',
      'የልጆች አገልግሎት ኮሚቴ አባል',
      'የጸሎት ቡድን መሪ',
      'የመዝሙር ቡድን መሪ',
      'የምስክርነትና ወንጌል ቡድን መሪ',
      'የድራማ ቡድን መሪ'
    ],
    activityCategories: [
      'በዕድሜ እኩዮቻቸው የወንጌል ምስክርነት',
      'የመነቃቂያ፣ የማስተማሪያ እና የመዝናኛ ፕሮግራም',
      'የመለገስ እና የርኁራኄ አገልግሎት',
      'ዓመታዊ የምስጋና እና የአንድነት ቀን',
      'የመሪዎች፣ የመምህራን እና የአስተባባሪዎች ስልጠና',
      'ለወላጆች፣ ለመሪዎች እና ለምዕመናን ስለ ልጅነት ግንዛቤ',
      'በመንፈሳዊና በቀለም ትምህርት የላቁ ልጆች ሽልማት',
      'በመንፈሳዊ ትምህርት ቤቶች/ኮሌጆች ስርዓተ ትምህርት ማበረታቻ',
      'የገቢ ማሰባሰቢያ ፕሮግራም',
      'የአገልጋዮች የመንፈስ አንድነት መርኃ ግብር',
      'የደቀ መዝሙርነት ትምህርት እና ክትትል',
      'የልዩ ልዩ ክህሎት ማዳበሪያ ፕሮግራም',
      'ከመንፈሳዊ ዘርፍና ከሰብሳቢው የተሰጠ ተግባር'
    ],
    financeCategories: [
      'የገቢ ማሰባሰቢያ ፕሮግራም ገቢ',
      'የአጥቢያ በጀት ድጎማ',
      'የልጆችና የወላጆች መዋጮ / ስጦታ',
      'የመነቃቂያና የመዝናኛ ፕሮግራም ወጪ',
      'የመሪዎች፣ መምህራንና አስተባባሪዎች ስልጠና ወጪ',
      'የርኁራኄ እና የመለገስ አገልግሎት ወጪ',
      'የመንፈሳዊና የቀለም ትምህርት ሽልማት ወጪ',
      'ዓመታዊ የምስጋና እና የአንድነት ቀን ወጪ',
      'የደቀ መዝሙርነትና ዕድሜ-ተኮር ትምህርት ቁሳቁስ'
    ]
  },
  {
    id: 'chapels_dept',
    code: '1.2.6',
    name: 'ቻፕሎች',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3206',
    kind: 'chapels',
    hasChurchRegistry: false,
    supportsFinance: false,
    memberNoun: 'የቻፕል አባል',
    roleColumnLabel: 'ቻፕል',
    roleOptions: [],
    activityCategories: ['የቻፕል መሪዎች ስብሰባ', 'የቻፕሎች ጉብኝት'],
    financeCategories: []
  },
  {
    id: 'love_compassion',
    code: '1.2.7',
    name: 'ፍቅርና ርኅራሄ',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3271',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ተረጂ / የበጎ አድራጎት አባል',
    roleColumnLabel: 'ምድብ',
    roleOptions: [
      'ቋሚ ተረጂ',
      'ጊዜያዊ ተረጂ',
      'አስተባባሪ',
      'አገልጋይ አባል',
      'ወላጅ አልባ ድጋፍ',
      'አረጋውያን ድጋፍ',
      'የህክምና ድጋፍ',
      'የምግብ/አልባሳት ድጋፍ'
    ],
    activityCategories: ['የቋሚ ተረጂዎች ወርሃዊ ድጋፍ', 'የጊዜያዊ ተረጂዎች እርዳታ', 'የምግብና አልባሳት እርዳታ', 'የህክምና ድጋፍ', 'የቤት ጥገና/ጉብኝት', 'በዓል ማጋራት'],
    financeCategories: ['የፍቅርና ርኅራሄ መዋጮ', 'ለቋሚ ተረጂዎች ድጋፍ', 'ለጊዜያዊ ተረጂዎች ድጋፍ', 'የህክምና እርዳታ', 'የትምህርት ቁሳቁስ ድጋፍ']
  },
  {
    id: 'bible_school',
    code: '1.2.8',
    name: 'የመጽሐፍ ቅዱስ ትምህርት ቤት',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3273',
    kind: 'school',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ተማሪ / መምህር',
    roleColumnLabel: 'ደረጃ / ኃላፊነት',
    roleOptions: ['1ኛ ዓመት ተማሪ', '2ኛ ዓመት ተማሪ', '3ኛ ዓመት ተማሪ', 'ተከታታይ / ሰርተፊኬት', 'መምህር', 'ዲን / ርዕሰ መምህር'],
    activityCategories: ['መደበኛ ሴሚስተር ትምህርት', 'ፈተናና ምዘና', 'የምረቃ ስነ-ስርዓት', 'የመምህራን ስብሰባ'],
    financeCategories: ['የምዝገባና ወርሃዊ ክፍያ', 'የመጻሕፍት ገቢ/ወጪ', 'የመምህራን አበል', 'የምረቃ ወጪ']
  },
  {
    id: 'rehoboth_school',
    code: '1.2.9',
    name: 'የርኆቦት መጀመሪያና መካከለኛ ትምህርት ቤት',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3274',
    kind: 'school',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'ተማሪ / መምህር / ሠራተኛ',
    roleColumnLabel: 'ክፍል / የስራ መደብ',
    roleOptions: ['መዋዕለ ሕፃናት (KG 1-3)', '1ኛ - 4ኛ ክፍል ተማሪ', '5ኛ - 8ኛ ክፍል ተማሪ', 'መምህር', 'ርዕሰ መምህር', 'አስተዳደር ሠራተኛ'],
    activityCategories: ['የመጀመሪያ/ሁለተኛ መንፈቀ ዓመት', 'የወላጆች ስብሰባ', 'የተማሪዎች ሽልማት', 'የመምህራን ግምገማ'],
    financeCategories: ['የተማሪዎች ወርሃዊ ክፍያ', 'የምዝገባ ክፍያ', 'የመምህራን ደመወዝ', 'የትምህርት ቁሳቁስ ወጪ']
  },
  {
    id: 'men_fellowship',
    code: '1.2.10',
    name: 'የወንዶች መተሳሰብ',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3275',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'የወንዶች መተሳሰብ አባል',
    roleColumnLabel: 'ኃላፊነት / ሁኔታ',
    roleOptions: ['ሰብሳቢ', 'ጸሐፊ', 'ገንዘብ ያዥ', 'የጉብኝት ኮሚቴ', 'መደበኛ አባል'],
    activityCategories: ['ወርሃዊ የመተሳሰብ ስብሰባ', 'የታመመ/የወለደ ጉብኝት', 'የሀዘን ማጽናናት', 'የጋራ ድጋፍ'],
    financeCategories: ['ወርሃዊ መዋጮ', 'የድጋፍ ክፍያ (ለሀዘን/ለህመም)', 'ልዩ መዋጮ'],
    churchMemberSyncFilter: 'men'
  },
  {
    id: 'women_fellowship',
    code: '1.2.11',
    name: 'የሴቶች መተሳሰብ ዘርፍ',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3276',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'የሴቶች መተሳሰብ አባል (የባል ሚስት)',
    roleColumnLabel: 'ኃላፊነት / ሁኔታ',
    roleOptions: ['ሰብሳቢ', 'ጸሐፊ', 'ገንዘብ ያዥ', 'የጉብኝት ኮሚቴ', 'መደበኛ አባል'],
    activityCategories: ['ወርሃዊ የመተሳሰብ ስብሰባ', 'የወሊድ/ህመም ጉብኝት', 'የሀዘን ማጽናናት', 'የጋራ ድጋፍ'],
    financeCategories: ['ወርሃዊ መዋጮ', 'የድጋፍ ክፍያ (ለወሊድ/ለሀዘን/ለህመም)', 'ልዩ መዋጮ'],
    churchMemberSyncFilter: 'women'
  },
  {
    id: 'youth_children_dev_et1004',
    code: '1.2.12',
    name: 'የወጣቶች እና የልጆች ልማት ኢት 1004',
    shortDesc: '',
    parentId: 'spiritual_council',
    level: 4,
    defaultPin: '3277',
    kind: 'ministry',
    hasChurchRegistry: false,
    supportsFinance: true,
    memberNoun: 'የኢት 1004 አባል / ተጠቃሚ',
    roleColumnLabel: 'ድርሻ / ምድብ',
    roleOptions: [
      'የፕሮጀክት አስተባባሪ',
      'የወጣቶች ልማት ሰራተኛ',
      'የልጆች ልማት ሰራተኛ',
      'አማካሪ / መምህር',
      'ተጠቃሚ ልጅ / ወጣት',
      'በጎ ፈቃደኛ'
    ],
    activityCategories: [
      'የልጆችና ወጣቶች ትምህርት ድጋፍ',
      'የጤናና ስነ-ምግብ ፕሮግራም',
      'የክህሎት ስልጠና',
      'መንፈሳዊ ክትትል',
      'የቤተሰብ ድጋፍ'
    ],
    financeCategories: [
      'የፕሮጀክት በጀት (ኢት 1004)',
      'የትምህርት ቁሳቁስ ድጋፍ',
      'የምግብና ጤና ድጋፍ',
      'የአስተዳደር ወጪ',
      'ልዩ ስጦታ / ድጋፍ'
    ]
  }
];

export const DEFAULT_ORG_UNIT_PINS: { [unitId: string]: string } = CHURCH_ORG_UNITS.reduce(
  (acc, unit) => {
    acc[unit.id] = unit.defaultPin;
    return acc;
  },
  {} as { [unitId: string]: string }
);

export const DEFAULT_YOUTH_CHOIR_GROUPS: string[] = [
  'ሀ መዘመራን',
  'ለ መዘመራን',
  'ሐ መዘመራን',
  'መ መዘመራን',
  'ሴቶች መዘመራን',
  'ፋሬስ መዘመራን',
  'ባማ መዘመራን'
];

export const DEFAULT_YOUTH_DISCIPLESHIP_GROUPS: string[] = [
  'መቅህማ',
  'ቢቲሲፒ (BTCP)'
];

export interface ChapelLeaderCategoryMeta {
  id: ChapelLeaderCategoryId;
  am: string;
  en: string;
  defaultGender?: 'ወ' | 'ሴ';
}

export const CHAPEL_LEADER_CATEGORIES: ChapelLeaderCategoryMeta[] = [
  { id: 'fathers_leaders', am: 'የአባት መሪዎች', en: 'Fathers Leaders', defaultGender: 'ወ' },
  { id: 'women_leaders', am: 'የሴት መሪዎች', en: 'Women Leaders', defaultGender: 'ሴ' },
  { id: 'youth_leaders', am: 'የወጣት መሪዎች', en: 'Youth Leaders' },
  { id: 'children_leaders', am: 'የልጆች መሪዎች', en: 'Children Leaders' },
  { id: 'evangelism_leaders', am: 'የወንጌል አገልግሎት መሪዎች', en: 'Evangelism Leaders' },
  { id: 'compassion_leaders', am: 'ፍቅርና ርኅራሄ መሪዎች', en: 'Love & Compassion Leaders' },
  { id: 'deacons', am: 'ዲያቆናት', en: 'Deacons' }
];

export const DEFAULT_ELDERS_COUNCIL_MEMBERS: DepartmentWorkspaceData['members'] = [
  {
    id: 910001,
    name: 'አቶ ላማሮ ሙጋላ',
    gender: 'ወ',
    roleOrClass: 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች) መሪ / ዋና ሰብሳቢ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ መሪ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910002,
    name: 'መብራቱ መጃ',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910003,
    name: 'ዳዊት ደጉ',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910004,
    name: 'መለሰ ዳኘ',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910005,
    name: 'ሰይፉ አጫ',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910006,
    name: 'ጳውሎስ ስምዖን',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910007,
    name: 'አማኑኤል ጌታሁን',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910008,
    name: 'በረከት ፎላ',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910009,
    name: 'ሐጌ ሐታ',
    gender: 'ወ',
    roleOrClass: 'የቤተክርስቲያን አባት መሪ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (ከ9ኙ የቤተክርስቲያን አባት መሪዎች)'
  },
  {
    id: 910010,
    name: 'መሰለች መንገሻ',
    gender: 'ሴ',
    roleOrClass: 'ከሴቶች አገልግሎት ተወካይ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (1 ከሴቶች አገልግሎት)'
  },
  {
    id: 910011,
    name: 'ማቱሳላ ጴጥሮስ',
    gender: 'ወ',
    roleOrClass: 'ከወጣቶች አገልግሎት ተወካይ',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (1 ከወጣቶች አገልግሎት)'
  },
  {
    id: 910012,
    name: 'መጋቢ ሳሙኤል ኦልቶ / መጋቢ ጉጃ ኡባ / መጋቢ ገላዬ አንጃ',
    gender: 'ወ',
    roleOrClass: 'ከመንፈሳዊ ዘርፍ ተወካይ (መጋቢ)',
    status: 'ንቁ',
    notes: 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚ (1 ከመንፈሳዊ ዘርፍ)'
  }
];

export const DEFAULT_SECTOR_LEADERS: Partial<Record<OrgUnitId, UnitLeaderRecord[]>> = {
  elders_council: [
    {
      id: 940001,
      name: 'አቶ ላማሮ ሙጋላ',
      gender: 'ወ',
      roleTitle: 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች) መሪ / ዋና ሰብሳቢ',
      status: 'ንቁ',
      notes: 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች) መሪ'
    }
  ],
  office: [
    {
      id: 940002,
      name: 'አቶ ዳዊት ደጉ',
      gender: 'ወ',
      roleTitle: 'የጽሕፈት ቤት መሪ / ኃላፊ',
      status: 'ንቁ'
    }
  ],
  holistic_community: [
    {
      id: 940003,
      name: 'አቶ መብራቱ መጃ',
      gender: 'ወ',
      roleTitle: 'የሁለንተናዊ ማሕበረሰብ አገልግሎት መሪ / ኃላፊ',
      status: 'ንቁ'
    }
  ],
  development: [
    {
      id: 940004,
      name: 'አቶ በረከት ፎላ',
      gender: 'ወ',
      roleTitle: 'የልማት ዘርፍ መሪ / ኃላፊ',
      status: 'ንቁ'
    }
  ],
  admin_finance: [
    {
      id: 940005,
      name: 'አቶ መለሰ ዳኘ',
      gender: 'ወ',
      roleTitle: 'የአስተዳደርና ፋይናንስ ዘርፍ መሪ / ኃላፊ',
      status: 'ንቁ'
    }
  ],
  evangelism: [
    {
      id: 940006,
      name: 'ወንጌላዊ ማቴዎስ ማሳነ',
      gender: 'ወ',
      roleTitle: 'የወንጌል አገልግሎት መሪ / አስተባባሪ',
      phone: '0910286744',
      status: 'ንቁ'
    }
  ],
  deacons: [
    {
      id: 940007,
      name: 'አቶ ካለብ ወልዴ',
      gender: 'ወ',
      roleTitle: 'የዲያቆናት አገልግሎት መሪ / ሰብሳቢ',
      status: 'ንቁ'
    }
  ],
  love_compassion: [
    {
      id: 940008,
      name: 'አቶ ማስረሻ ማሞ',
      gender: 'ወ',
      roleTitle: 'የፍቅርና ርኅራሄ መሪ / ሰብሳቢ',
      status: 'ንቁ'
    }
  ],
  rehoboth_school: [
    {
      id: 940009,
      name: 'መ/ር ዮንኬ በሪ',
      gender: 'ወ',
      roleTitle: 'የርኆቦት መጀመሪያና መካከለኛ ትምህርት ቤት መሪ / ርዕሰ መምህር',
      status: 'ንቁ'
    }
  ],
  men_fellowship: [
    {
      id: 940010,
      name: 'አቶ አርባ ጉጆ',
      gender: 'ወ',
      roleTitle: 'የወንዶች መተሳሰብ መሪ / ሰብሳቢ',
      status: 'ንቁ'
    }
  ],
  women_fellowship: [
    {
      id: 940011,
      name: 'ወ/ሮ ነህሚያ',
      gender: 'ሴ',
      roleTitle: 'የሴቶች መተሳሰብ ዘርፍ መሪ / ሰብሳቢ',
      status: 'ንቁ'
    }
  ],
  youth_children_dev_et1004: [
    {
      id: 940012,
      name: 'አቶ ታምራት በቀለ',
      gender: 'ወ',
      roleTitle: 'የወጣቶች እና የልጆች ልማት ኢት 1004 መሪ / አስተባባሪ',
      status: 'ንቁ'
    }
  ]
};

export const createDefaultSectorWorkspaceData = (unitId: OrgUnitId): DepartmentWorkspaceData => ({
  ...createEmptyDepartmentWorkspaceData(),
  leaders: (DEFAULT_SECTOR_LEADERS[unitId] || []).map((l) => ({ ...l })),
  sectorLeadersDefaultSeeded: true
});

export interface EldersCouncilMandateItem {
  code: string;
  category:
    | 'spiritual_governance'
    | 'planning_finance'
    | 'evangelism_education_hr'
    | 'ordinances_pastoral_external';
  text: string;
}

export interface EldersCouncilCharterSection {
  articleNumber: string;
  title: string;
  accountability: string;
  mandates: EldersCouncilMandateItem[];
}

export const DEFAULT_ELDERS_INTERNAL_NOTES_TEXT =
  'የአጥቢያ ቤተ ክርስቲያን ሽማግሌዎች ጉባኤ (12 አባላት፦ 9 የቤተክርስቲያን አባት መሪዎች፣ 1 ከሴቶች አገልግሎት፣ 1 ከወጣቶች አገልግሎት፣ 1 ከመንፈሳዊ ዘርፍ — 11 ወንድ እና 1 ሴት) ዘወትር ሐሙስ ምሽት ቋሚ ስብሰባ ያካሂዳል። ተጠሪነቱ በአንቀጽ 23.1 መሠረት ለአጥቢያይቱ ጠቅላላ ጉባኤ እና ለሚቀጥለው የበላይ እርከን ሥራ አስፈጻሚ ሆኖ በ23.1.1–23.1.24 የተዘረዘሩትን መንፈሳዊ፣ አስተዳደራዊ እና የፋይናንስ ተግባራት ያስፈጽማል።';

export const ELDERS_COUNCIL_CHARTER: EldersCouncilCharterSection = {
  articleNumber: '23.1',
  title: 'የአጥቢያ ቤተ ክርስቲያን ሽማግሌዎች ጉባኤ ተጠሪነት፤ ኃላፊነት እና ተግባር',
  accountability:
    'የአጥቢያይቱ ሽማግሌዎች ጉባኤ ተጠሪነቱ ለአጥቢያይቱ ጠቅላላ ጉባኤ እና ለሚቀጥለው የበላይ እርከን ሥራ አስፈጻሚ ሆኖ የሚከተሉት ኃላፊነቶች እና ተግባራት ይኖሩታል፦',
  mandates: [
    {
      code: '23.1.1',
      category: 'spiritual_governance',
      text: 'የአጥቢያይቱን አገልግሎት በእግዚአብሔር ቃል፣ በቤተ ክርስቲያኒቱ ራእይ እና ተልዕኮ፣ የእምነት አቋም እና መተዳደሪያ ደንብ መሰረት ማካሄድ፤ መካሄዱንም ማረጋገጥ፤'
    },
    {
      code: '23.1.2',
      category: 'planning_finance',
      text: 'የአጥቢያይቱን መንፈሳዊ፣ የማኅበረሰብ ሁለንተናዊ አገልግሎት፣ አስተዳደራዊ እቅድ እና የሥራ መርኃ ግብር እንዲሁም በጀት አዘጋጅቶ ለጠቅላላ ጉባኤ ማቅረብ፤ ሲጸድቅም ተግባራዊ ማድረግ፤ ለኅብረቱ ጽ/ቤት ማሳወቅ፤'
    },
    {
      code: '23.1.3',
      category: 'planning_finance',
      text: 'የዕቅድ አፈጻጸም እንዲሁም የሂሣብ ሪፖርት በየስድስት ወሩ ለአጥቢያይቱ ጠቅላላ ጉባኤ እና ለኅብረቱ ጽ/ቤት ማቅረብ፤'
    },
    {
      code: '23.1.4',
      category: 'evangelism_education_hr',
      text: 'ምዕመናንን በማስተባበር ወንጌልን ማስፋፋት፣ ቤተ ክርስቲያናትን መትከል፤'
    },
    {
      code: '23.1.5',
      category: 'evangelism_education_hr',
      text: 'አጥቢያይቱ በራሷና ከኅብረቱ ጋር በመተባበር ሚሲዮናውያንን ማሰማራት፤ መረጃ ለኅብረቱ ማቅረብ፤'
    },
    {
      code: '23.1.6',
      category: 'evangelism_education_hr',
      text: 'የመጽሐፍ ቅዱስ ትምህርት ቤቶችን በቤተ ክርስቲያኒቱ ሥነ-መለኮት ትምህርት መመሪያ መሰረት፣ የቀለም እና የሙያ ትምህርት ቤቶችን በመንግሥት ፖሊሲ መሠረት ማቋቋም፤'
    },
    {
      code: '23.1.7',
      category: 'evangelism_education_hr',
      text: 'የምዕመናንን አቅም ለማጎልበትና ስለ ቤተ ክርስቲያኒቱ ልዩ ልዩ መመሪያዎች እንዲሁም በሌሎች መስኮች ሥልጠናዎች አስፈላጊ ሆኖ ሲገኝ ከኅብረቱ ጋር በመመካከር መፈጸም፤ ማስፈጸም፤'
    },
    {
      code: '23.1.8',
      category: 'evangelism_education_hr',
      text: 'በቤተ ክርስቲያኒቱ የሰው ኃብት አስተዳደር መመሪያ መሰረት ወንጌላውያን እና መጋቢያንን በጠቅላላ ጉባኤ በማስጸደቅ በመመደብ ማስተዳደር፤'
    },
    {
      code: '23.1.9',
      category: 'spiritual_governance',
      text: 'የአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ ከፍተኛ ጥፋት ፈጽመው ሲገኙ ጉዳዩ በሽማግሌዎች ጉባኤ ተገምግሞ ሲረጋገጥ ለአጥቢያ ጠቅላላ ጉባኤ በማቅረብ አስፈላጊው የዲስፕሊን እርምጃ በሥነ ሥርዓት መመሪያ መሠረት መውሰድ፤'
    },
    {
      code: '23.1.10',
      category: 'evangelism_education_hr',
      text: 'በአጥቢያዪቱ የሰው ኃይል እቅድ እና በጀት መሰረት የድጋፍ ሰጪ እና ሌሎች ሠራተኞችን መቅጠር፤ አፈጻጸሙን ለጠቅላላ ጉባኤ ሪፖርት ማድረግ፤'
    },
    {
      code: '23.1.11',
      category: 'planning_finance',
      text: 'የአጥቢያዪቱን አገልግሎት ሊያግዙ የሚችሉ የገቢ ማሰባሰቢያ ፕሮግራሞችን ማቀድ፤ ማስተባበር፤'
    },
    {
      code: '23.1.12',
      category: 'spiritual_governance',
      text: 'ለአጥቢያዪቱ አገልግሎት የሚታተሙ እና ተቀርጸው የሚሰራጩ ጽሑፎች፣ ዝማሬዎችም ሆኑ ስብከቶች ከመጽሐፍ ቅዱስ መሠረታዊ ይዘቶች ጋር የማይጣረሱ መሆናቸውን እያረጋገጠ እንዲታተሙ እና እንዲሠራጩ መፍቀድ፤ ላለበት ኅብረትም ሪፖርት ማድረግ፤'
    },
    {
      code: '23.1.13',
      category: 'spiritual_governance',
      text: 'በሌሎች ወንጌላውያን አብያተ ክርስቲያናት የታተሙና ተቀርጸው የሚሰራጩ ጽሑፎች፣ ዝማሬዎችም ሆኑ ስብከቶች ከመሰራጨታቸው በፊት መጽሐፍ ቅዱሳዊ ይዘት ያላቸው መሆኑን ማረጋገጥ፤'
    },
    {
      code: '23.1.14',
      category: 'ordinances_pastoral_external',
      text: 'አጥቢያዪቱ በምትገኝበት አካባቢ ካሉ መንግሥታዊ አካላት፣ መንግሥታዊ ካልሆኑ ድርጅቶችና ሕዝባዊ ድርጅቶች እንዲሁም ከሌሎች አካላት ጋር በቤተ ክርስቲያኒቱ መተዳደሪያ ደንብና መመሪያ መሰረት ግንኙነት ማድረግ፤'
    },
    {
      code: '23.1.15',
      category: 'planning_finance',
      text: 'የአጥቢያዪቱን የሂሣብ መዛግብት፣ ንብረት እና ገንዘብ፣ ቃለ ጉባኤዎች እና ሌሎች ሰነዶች በአግባቡ መያዙን ማረጋገጥ፤'
    },
    {
      code: '23.1.16',
      category: 'spiritual_governance',
      text: 'የአጥቢያዪቱን ሁለንተናዊ ገጽታ መረጃ እንዲያዝ ማድረግ፤ እንዲሁም ተፈላጊ መረጃዎችን ለበላይ መዋቅር ማስተላለፍ፤'
    },
    {
      code: '23.1.17',
      category: 'ordinances_pastoral_external',
      text: 'በወሩ የመጀመሪያ ዕሁድ እንደ እግዚአብሔር ቃል የጌታ እራት ሥርዓት እንዲፈጸም ማድረግ፤'
    },
    {
      code: '23.1.18',
      category: 'ordinances_pastoral_external',
      text: 'የጥምቀት ሥርዓትን መከታተልና ማስፈጸም፤'
    },
    {
      code: '23.1.19',
      category: 'ordinances_pastoral_external',
      text: 'የጉብኝት፣ የምክር፣ የጸሎት እና የማስታረቅ አገልግሎቶችን መፈጸም፤ ማስፈጸም፤'
    },
    {
      code: '23.1.20',
      category: 'ordinances_pastoral_external',
      text: 'በአጥቢያዪቱ ችግሮች ሲነሱ መፍታት፤ ከአቅም በላይ የሆነውን ጉዳይ ከአስተያየት ጋር ለጠቅላላ ጉባኤው አቅርቦ ማስወሰን፤ ችግሩ ካልተፈታ ወዲያው ለኅብረቱ ሪፖርት ማድረግ፤'
    },
    {
      code: '23.1.21',
      category: 'spiritual_governance',
      text: 'አንድ የሽማግሌዎች ጉባኤ አባል በተመረጠበት ዘመን በቸልተኝነት፣ በግል ምክንያት ወይም በመንፈሳዊ ሕይወት ችግር ኃላፊነቱን መወጣት ባይችል በአገልጋይ መሪዎች ምርጫ አፈጻጸም መመሪያ መሠረት ጉዳዩ በሽማግሌዎች ጉባኤ ተገምግሞ፣ በጠቅላላ ጉባኤ ከጸደቀ በኋላ በምትኩ ሌላ ሰው እንዲመረጥ ማድረግ፤'
    },
    {
      code: '23.1.22',
      category: 'spiritual_governance',
      text: 'አባላቱ እንደየ ስጦታቸው እና ብቃታቸው በተለያዩ የአጥቢያዪቱ የአገልግሎት ዘርፎች በተጠሪነት ተመድበው እንዲያገለግሉ ማድረግ፤'
    },
    {
      code: '23.1.23',
      category: 'planning_finance',
      text: 'በገንዘብ አሰባሰብ፣ አያያዝ እና አጠቃቀም መመሪያ በተደነገገው መሠረት እያንዳንዱ የአጥቢያዪቱ አባል ለኅብረቱ፣ ለቀጠናው ወይም ለልዩ አጥቢያ ቤተ ክርስቲያናት ሕብረት እንዲሁም ለአገር አቀፉ ዋና ጽ/ቤት የሥራ አገልግሎት የሚመደበውን የገንዘብ መጠን ከምዕመኑ በታማኝነት መሰብሰብ እና ማስተላለፍ፤'
    },
    {
      code: '23.1.24',
      category: 'spiritual_governance',
      text: 'ከአጥቢያዪቱ ጠቅላላ ጉባኤ እና ከኅብረቱ የሚሰጡትን ሌሎች ተግባሮችን ማከናወን፡፡'
    }
  ]
};

export interface GovernanceArticleClause {
  code: string;
  text: string;
  note?: string;
}

export interface GovernanceArticleSection {
  id: string;
  articleNumber: string;
  pages: string;
  title: string;
  intro?: string;
  clauses: GovernanceArticleClause[];
  footerNote?: string;
}

export interface Page27StructureBranch {
  id: string;
  title: string;
  subtitle?: string;
  unitId?: OrgUnitId;
  articleBadge?: string;
  children?: Page27StructureBranch[];
}

export const PAGE_27_CHURCH_STRUCTURE_TREE: Page27StructureBranch = {
  id: 'general_assembly',
  title: 'የአባላት ጠቅላላ ጉባኤ',
  subtitle: 'የአጥቢያ ቤተ ክርስቲያን ከፍተኛ ሥልጣን አካል (በየ6 ወሩ መደበኛ ጉባኤ)',
  unitId: 'general_assembly',
  articleBadge: 'አንቀጽ 20–21',
  children: [
    {
      id: 'auditor_branch',
      title: 'ኦዲተር (2–3 አባላት)',
      subtitle: 'ገለልተኛ፣ ተጠሪነቱ በቀጥታ ለጠቅላላ ጉባኤ (የ3 ዓመት ዘመን)',
      unitId: 'auditor',
      articleBadge: 'አንቀጽ 37'
    },
    {
      id: 'elders_branch',
      title: 'የሽማግሌዎች ጉባኤ',
      subtitle: '3–9 የተመረጡ ሽማግሌዎች + 4 የዘርፍ ተወካዮች · ሳምንታዊ ስብሰባ',
      unitId: 'elders_council',
      articleBadge: 'አንቀጽ 22–25',
      children: [
        {
          id: 'office_branch',
          title: 'ጸ/ቤት',
          subtitle: 'ተጠሪነቱ ለሽማግሌዎች ጉባኤ ሰብሳቢ',
          unitId: 'office',
          articleBadge: 'አንቀጽ 26',
          children: [
            {
              id: 'holistic_branch',
              title: 'ሁለንተናዊ የማሕበረሰብ አገልግሎት',
              subtitle: 'ተጠሪነቱ ለምክትል ሰብሳቢ (የልማት ዘርፍን ጨምሮ)',
              unitId: 'holistic_community',
              articleBadge: 'አንቀጽ 34'
            },
            {
              id: 'admin_finance_branch',
              title: 'አስተዳደርና ፋይናንስ',
              subtitle: 'የሰው ኃብት፣ ንብረት፣ ሂሣብ ሹምና ገንዘብ ያዥ (ተጠሪነቱ ለጸሐፊ)',
              unitId: 'admin_finance',
              articleBadge: 'አንቀጽ 36'
            }
          ]
        },
        {
          id: 'spiritual_branch',
          title: 'የመንፈሳዊ ዘርፍ ኃላፊ',
          subtitle: 'ተጠሪነቱ ለሽማግሌዎች ጉባኤ ሰብሳቢ (የ4 ዓመት ምርጫ ዙር)',
          unitId: 'spiritual_council',
          articleBadge: 'አንቀጽ 27',
          children: [
            {
              id: 'evangelism_branch',
              title: 'የወንጌል አገልግሎት',
              unitId: 'evangelism',
              articleBadge: '23.1.4–23.1.5 · 27.1.8'
            },
            {
              id: 'deacons_branch',
              title: 'የዲያቆናት አገልግሎት',
              subtitle: '5–7 የኮሚቴ አባላት',
              unitId: 'deacons',
              articleBadge: 'አንቀጽ 35'
            },
            {
              id: 'women_branch',
              title: 'የሴቶች አገልግሎት',
              subtitle: 'ከ29 ዓመት በላይ + ባለትዳር ሴቶች · 3–7 ኮሚቴ',
              unitId: 'women_ministry',
              articleBadge: 'አንቀጽ 28–29'
            },
            {
              id: 'youth_branch',
              title: 'የወጣቶች አገልግሎት',
              subtitle: '15–29 ዓመት · 3–7 ኮሚቴ',
              unitId: 'youth_ministry',
              articleBadge: 'አንቀጽ 30–31'
            },
            {
              id: 'children_branch',
              title: 'የልጆች አገልግሎት',
              subtitle: '0–14 ዓመት · 3–7 ኮሚቴ',
              unitId: 'children_ministry',
              articleBadge: 'አንቀጽ 32–33'
            },
            {
              id: 'other_ministries_branch',
              title: 'ልዩ ልዩ አገልግሎቶች',
              subtitle: 'ቻፕሎች፣ ፍቅርና ርኅራሄ፣ የመጽሐፍ ቅዱስና ርኆቦት ት/ቤቶች፣ መተሳሰብና ኢት 1004',
              unitId: 'chapels_dept',
              articleBadge: 'ገጽ 27 · 20.7'
            }
          ]
        }
      ]
    }
  ]
};

export const ELDERS_GOVERNANCE_ARTICLES: {
  article20: GovernanceArticleSection;
  article21: GovernanceArticleSection;
  article22: GovernanceArticleSection;
  article24: GovernanceArticleSection;
  article25: GovernanceArticleSection;
  article37: GovernanceArticleSection;
} = {
  article20: {
    id: 'article_20',
    articleNumber: 'አንቀጽ ሃያ (20)',
    pages: 'ገጽ 28–29',
    title: 'የአጥቢያ ቤተ ክርስቲያን ጠቅላላ ጉባኤ / ሽማግሌዎች ጉባኤ ተጠሪነት፣ ኃላፊነትና ተግባር',
    intro: 'ማሳሰቢያ፡ በመጽሐፉ ገጽ 28–29 ከ20.1 እስከ 20.14 የተቀመጡትን ኃላፊነቶችና ተግባራት ይይዛል።',
    clauses: [
      { code: '20.1', text: 'የአጥቢያ ቤተ ክርስቲያን ሽማግሌዎች ጉባኤ ተጠሪነቱ ለአጥቢያ ቤተ ክርስቲያኒቱ ጠቅላላ ጉባኤ ሆኖ የሚከተሉትን ኃላፊነትና ተግባራት ያከናውናል፦' },
      { code: '20.2', text: 'የአጥቢያ ቤተ ክርስቲያኒቱን አገልግሎት በእግዚአብሔር ቃል፣ በቤተ ክርስቲያኒቱ ራእይ፣ ተልእኮ፣ የእምነት አቋምና መተዳደሪያ ደንብ መሠረት መመራቱን መከታተል፤' },
      { code: '20.3', text: 'የአጥቢያ ቤተ ክርስቲያኒቱን ዓመታዊ ዕቅድና በጀት በማዘጋጀት ለጠቅላላ ጉባኤ አቅርቦ ማጸደቅ፤' },
      { code: '20.4', text: 'በጠቅላላ ጉባኤ የጸደቀውን ዕቅድና በጀት አፈጻጸም መከታተልና መገምገም፤ በየስድስት ወሩም ለጠቅላላ ጉባኤ ሪፖርት ማቅረብ፤' },
      { code: '20.5', text: 'የአጥቢያ ቤተ ክርስቲያኒቱን ንብረትና ገንዘብ በአግባቡ መያዙንና ጥቅም ላይ መዋሉን መቆጣጠር፤' },
      { code: '20.6', text: 'አዳዲስ አማኞችን በመቀበል፣ በማስተማር፣ በማጥመቅና በአባልነት በመመዝገብ የቤተ ክርስቲያኒቱን አባላት ቁጥር ማሳደግ፤' },
      { code: '20.7', text: 'በቤተ ክርስቲያኒቱ ውስጥ የሚከናወኑ ልዩ ልዩ አገልግሎቶችን በበላይነት መምራትና ማስተባበር፤' },
      { code: '20.8', text: 'የሴቶች፣ የወጣቶች እና የልጆች አገልግሎት ኮሚቴ አባላትን በምርጫ አስፈጻሚ ኮሚቴ፤ የዲያቆናትና አባላትን በሽማግሌዎች ጉባኤ ሲቀርብ ማጽደቅ፤' },
      { code: '20.9', text: 'ከአጥቢያዪቱ ጠቅላላ ጉባኤ የሚተላለፉ ጉዳዮችን በሽማግሌዎች በኩል መፈጸማቸውን መቆጣጠር፤' },
      { code: '20.10', text: 'በመጽሐፍ ቅዱስ አስተምህሮ፣ በቤተ ክርስቲያኒቱ የእምነት አቋም፣ የሥርዓት መጽሐፍ እና መተዳደሪያ ደንብ መሠረት ጥፋተኛ ሆኖ የተገኘ አባል ጥፋቱ በአጥቢያዪቱ ሽማግሌዎች በኩል ተጣርቶ ሲቀርብ ምክር እና ተግሣጽ ከሰጠ በኋላ የማይታረም ከሆነ በመመሪያው መሠረት ከአባልነት እስከ ማሰናበት እርምጃ መውሰድ፤' },
      { code: '20.11', text: 'በአጥቢያዪቱ ውስጥ የሚፈጠሩ ግጭቶችን መፍታት፤ ከአቅም በላይ የሆነውን ከአስተያየት ጋር ለኅብረቱ ጽሕፈት ቤት እንዲተላለፍ ማድረግ፤' },
      { code: '20.12', text: 'ከኅብረቱ እና ከበላይ የቃለ ሕይወት መዋቅሮች የሚወርዱ መመሪያዎች እና ውሣኔዎች ተግባራዊነት መከታተል፤' },
      { code: '20.13', text: 'ከኅብረቱ ጠቅላላ ጉባኤ የሚተላለፉ ውሣኔዎችን መከታተል፤' },
      { code: '20.14', text: 'ከሽማግሌዎች ጉባኤ በሚቀርቡለት ሌሎች ጉዳዮች ላይ ውሳኔ መስጠት፤' }
    ]
  },
  article21: {
    id: 'article_21',
    articleNumber: 'አንቀጽ ሃያ አንድ (21)',
    pages: 'ገጽ 30',
    title: 'የአጥቢያ ቤተ ክርስቲያን የጠቅላላ ጉባኤ አባላት የስብሰባ ሥነ ሥርዓት',
    intro: 'የአጥቢያዪቱ ጠቅላላ ጉባኤ የስብሰባ ሥነ ሥርዓት እንደሚከተለው ይሆናል፦',
    clauses: [
      { code: '21.1', text: 'ሁሉም አባላት የቤተ ክርስቲያኒቱ ጠቅላላ ጉባኤ አባላት ናቸው፤' },
      { code: '21.2', text: 'ጠቅላላ ጉባኤው በየስድስት ወሩ በመደበኛ ሁኔታ፣ አስቸኳይ ሁኔታዎች ሲያጋጥሙ በሽማግሌዎች አሳሳቢነት ወይም ከአባላቱ መካከል ከ50% በላይ ሲጠይቁ ከዚያም ባነሰ ጊዜ ሊሰበሰብ ይችላል፤ የስብሰባውንም ሪፖርት ለላይኛውም አካል ያቀርባል፤' },
      { code: '21.3', text: 'ከአባላቱ ከግማሽ በላይ ከተገኙ ምልዓተ ጉባኤው የተሟላ ይሆናል፤' },
      { code: '21.4', text: 'የስብሰባው ስፍራ በአጥቢያዪቱ ይሆናል፤' },
      { code: '21.5', text: 'አስፈላጊ ሆኖ ሲገኝ በጉባኤ ላይ የላይኛው እርከን ተወካይ ይገኛል፤' },
      { code: '21.6', text: 'የስብሰባውን ቀንና ሰዓት ከአሥራ አምስት ቀናት በፊት አጥቢያዪቱ ታሳውቃለች፡፡' }
    ]
  },
  article22: {
    id: 'article_22',
    articleNumber: 'አንቀጽ ሃያ ሁለት (22)',
    pages: 'ገጽ 30–31',
    title: 'የአጥቢያ ቤተክርስቲያን ሽማግሌዎች ጉባኤ አባላት',
    clauses: [
      { code: '22.1', text: 'የአጥቢያዪቱ ሽማግሌዎች ጉባኤ አባላት የሚከተሉት ይሆናሉ፦' },
      { code: '22.1.1', text: 'ከጠቅላላ ጉባኤ የሚመረጡ እንደ አስፈላጊነቱ ከ 3 እስከ 9 አባላት፤' },
      { code: '22.1.2', text: 'የመንፈሳዊ ዘርፍ ኃላፊ፤' },
      { code: '22.1.3', text: 'የሴቶች አገልግሎት ሰብሳቢ፤' },
      { code: '22.1.4', text: 'የወጣቶች አገልግሎት ሰብሳቢ፤' },
      { code: '22.1.5', text: 'የማኅበረሰብ ሁለንተናዊ አገልግሎት ሰብሳቢ (ከሽማግሌዎች አንዱ)፡፡' },
      { code: '22.2', text: 'ከመንፈሳዊ ዘርፍ ኃላፊ ውጭ በአጥቢያዪቱ ተቀጣሪ የሆነ ሽማግሌ ሆኖ ሊያገለግል አይችልም፡፡' }
    ]
  },
  article24: {
    id: 'article_24',
    articleNumber: 'አንቀጽ ሃያ አራት (24)',
    pages: 'ገጽ 35–36',
    title: 'የአጥቢያ ቤተ ክርስቲያን የሽማግሌዎች ጉባኤ የስብሰባ ሥነ ሥርዓትና የአገልግሎት ዘመን',
    clauses: [
      { code: '24.1', text: 'የአጥቢያዪቱ ሽማግሌዎች ጉባኤ የስብሰባ ስነ ስርዓት የሚከተለው ይሆናል፦' },
      { code: '24.1.1', text: 'የሽማግሌዎች ጉባኤ በሳምንት አንድ ጊዜ በመደበኛ ሁኔታ ወይም በሰብሳቢው ጥሪ ከዚያም ባነሰ ጊዜ ይሰበሰባል፤' },
      { code: '24.1.2', text: 'ከአባላቱ ከግማሽ በላይ ከተገኙ ምልዓተ ጉባኤው የተሟላ ይሆናል፤' },
      { code: '24.1.3', text: 'ማንኛውም ውሳኔ የሚተላለፈው በስምምነት ይሆናል፤ ስምምነት ላይ ካልተደረሰ ውሣኔውን በማሳደር በጸሎት መቆየትና በድጋሚ መወያየት፤ አሁንም መግባባት ካልተቻለና መወሰን ካለበት በድምጽ ብልጫ ይወሰናል፤ ድምጹ እኩል ከሆነ ሰብሳቢው ያለበት ወገን ድምጽ ይኖረዋል፤' },
      { code: '24.1.4', text: 'የሽማግሌዎች ጉባኤ መሰብሰቢያ ቦታ በቤተ ክርስቲያኒቱ ወይም ጉባኤው በወሰነው ስፍራ መሆን ይችላል፤' },
      { code: '24.1.5', text: 'አንድ የምርጫ ዙር ሦስት ዓመት የአገልግሎት ዘመን ሲሆን፣ ለሁለተኛ ዙር ከተመረጠ በኋላ አንድ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ሊመረጥ ይችላል፡፡' },
      { code: '24.2', text: 'ከማሕበረሰብ ሁለንተናዊ አገልግሎት በስተቀር ሁሉም የጉባኤ አባላት እኩል ድምጽ ይኖራቸዋል፡፡' }
    ]
  },
  article25: {
    id: 'article_25',
    articleNumber: 'አንቀጽ ሃያ አምስት (25)',
    pages: 'ገጽ 36–37',
    title: 'የአጥቢያ ቤተ ክርስቲያን ሽማግሌዎች ሰብሳቢ እና ም/ሰብሳቢ ተጠሪነት፣ ኃላፊነት እና ተግባር',
    clauses: [
      { code: '25.1', text: 'የአጥቢያዪቱ የሽማግሌዎች ሰብሳቢ ተጠሪነቱ ለጠቅላላ ጉባኤ እና ለሚቀጥለው እርከን ሆኖ የሚከተሉት ኃላፊነቶች እና ተግባራት ይኖሩታል፦' },
      { code: '25.1.1', text: 'የአጥቢያዪቱ አገልግሎት በእግዚአብሔር ቃል፣ በቤተ ክርስቲያኒቱ ራእይ እና ተልዕኮ፣ የእምነት አቋም እና መተዳደሪያ ደንብ መሰረት ማካሄድ፤ መካሄዱንም ማረጋገጥ፤' },
      { code: '25.1.2', text: 'የአጥቢያዪቱን ጠቅላላ ጉባኤ እና የሽማግሌዎችን ጉባኤ መሰብሰብ፤ መምራት፤' },
      { code: '25.1.3', text: 'የጠቅላላ ጉባኤው እና የሽማግሌዎችን ውሳኔ ተግባራዊነት መከታተል፤' },
      { code: '25.1.4', text: 'በሽማግሌዎች ጉባኤ ውሣኔ መሰረት አጥቢያዪቱን በመወከል ደብዳቤዎችን፣ ሰነዶችን እና ስምምነቶችን መፈረም፤ የገንዘብ ወጪን ማዘዝ፣ ማጽደቅ፤ የባንክ ሂሳቦችን በጣምራ ማንቀሳቀስ፤' },
      { code: '25.1.5', text: 'አጥቢያዪቱን መወከል፤ በየዓመቱ የአጥቢያዪቱን ንብረት ቆጠራ ለማስደረግ ኮሚቴ እንዲሰየም ማድረግ፤ ንብረት እንዲቆጠር ማድረግ፤ የቆጠራ ኮሚቴ ሪፖርት መቀበል፤' },
      { code: '25.1.6', text: 'የልዩ ልዩ ኮሚቴዎችን የሥራ ክንውን በወጣው እቅድ መሰረት መፈጸሙን መከታተል፤ ማስፈጸም፤' },
      { code: '25.1.7', text: 'ከበላይ መዋቅሮች የሚወርዱና በአጥቢያዪቱ ተፈጻሚ የሚሆኑ ውሣኔዎችንና መመሪያዎችን ተግባራዊ መሆናቸውን ክትትል ማድረግና ተፈጻሚነታቸውንም ማረጋገጥ፡፡' },
      { code: '25.2', text: 'የሽማግሌዎች ምክትል ሰብሳቢ፣ ተጠሪነቱ ለሽማግሌዎች ጉባኤ ሰብሳቢ ሆኖ የሚከተሉት ኃላፊነቶች እና ተግባራት ይኖሩታል፦' },
      { code: '25.2.1', text: 'ሰብሳቢውን መርዳት፤', note: 'በመጽሐፉ ላይ 25.1.1 ተብሎ የታተመ' },
      { code: '25.2.2', text: 'ሰብሳቢው በማይገኝበት ጊዜ ተክቶ መሥራት፤' },
      { code: '25.2.3', text: 'ሌሎችም በሽማግሌዎች ጉባኤ የሚሰጡ ተግባራትን ማከናወን፡፡' }
    ]
  },
  article37: {
    id: 'article_37',
    articleNumber: 'አንቀጽ ሰላሳ ሰባት (37)',
    pages: 'ገጽ 53–54',
    title: 'የአጥቢያ ቤተ ክርስቲያን ኦዲተር ተጠሪነት፣ ተግባርና የአገልግሎት ዘመን',
    clauses: [
      { code: '37.1', text: 'የአጥቢያዪቱ ኦዲተር ተጠሪነቱ ለጠቅላላ ጉባኤ ሲሆን፣ የሚከተሉትን ተግባራት ያከናውናል፦' },
      { code: '37.1.1', text: 'የአጥቢያዪቱ ሂሣብ ገቢ እና ወጪ መመርመር፤' },
      { code: '37.1.2', text: 'የአጥቢያዪቱን ንብረት ምዝገባ እና ቆጠራ መደረጉን ማረጋገጥ፤' },
      { code: '37.1.3', text: 'በየዓመቱ ሰኔ 30 ሂሣብ መዘጋቱን መከታተልና መቆጣጠር፤' },
      { code: '37.1.4', text: 'በዓመት አንድ ጊዜ የሂሳብ ምርመራ ውጤትና የንብረት ቆጠራ ሪፖርት ለአጥቢያዪቱ ጠቅላላ ጉባኤ ማቅረብ፤' },
      { code: '37.1.5', text: 'በአጥቢያዪቱ የመሪዎች ምርጫ ወቅት የገንዘብ እና የንብረት ርክክብ ማስፈጸም፤' },
      { code: '37.1.6', text: 'አጥቢያዪቱ በመቶኛ ለበላይ መዋቅሮች የተመደበባትን መዋጮ በትክክል ማስተላለፏን ማረጋገጥ፤' },
      { code: '37.2', text: 'የአጥቢያ ኦዲተር ገለልተኛ መሆኑ የተረጋገጠ በሽማግሌዎች አስመራጭነት በአጥቢያዪቱ ጠቅላላ ጉባኤ የሚመረጥ ይሆናል፤' },
      { code: '37.3', text: 'የአጥቢያ ኦዲተር የአገልግሎት ዘመን ለሦስት ዓመት ይሆናል፡፡ አስፈላጊ ሆኖ ሲገኝ ለሁለተኛ ጊዜ ሊመረጥ ይችላል፤' },
      { code: '37.4', text: 'የኦዲተር ኮሚቴ ብዛት ከ 2 እስከ 3 ይሆናል፤' },
      { code: '37.5', text: 'ለጠቅላላ ጉባኤ የቀረበውን የኦዲት ሪፖርት ለቀጣይ መዋቅር ይልካል፡፡' }
    ]
  }
};

export const DEFAULT_ELDERS_COUNCIL_PLANS: AnnualPlanItem[] = [
  {
    id: 950001,
    task: 'የየሳምንቱን ሐሙስ ምሽት ቋሚ የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች) ስብሰባ ማካሄድ እና ውሳኔዎችን መተግበር (24.1.1)',
    unit: 'በቁጥር',
    yearPlan: 52,
    q1Plan: 13,
    q2Plan: 13,
    q3Plan: 13,
    q4Plan: 13,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ዋና ሰብሳቢና ጽሕፈት ቤት'
  },
  {
    id: 950002,
    task: 'የአጥቢያይቱን መንፈሳዊ፣ ማኅበረሰብ እና አስተዳደራዊ ዕቅድና በጀት አዘጋጅቶ ለጠቅላላ ጉባኤ ማቅረብና ማስጸደቅ፤ ለኅብረቱ ጽ/ቤት ማሳወቅ (23.1.2)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና ጸሐፊ'
  },
  {
    id: 950003,
    task: 'የዕቅድ አፈጻጸም እንዲሁም የሂሣብ ሪፖርት በየስድስት ወሩ ለአጥቢያይቱ ጠቅላላ ጉባኤ እና ለኅብረቱ ጽ/ቤት ማቅረብ (23.1.3)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሰብሳቢ፣ ጸ/ቤትና ፋይናንስ'
  },
  {
    id: 950004,
    task: 'ምዕመናንን በማስተባበር ወንጌልን ማስፋፋት እና ቤተ ክርስቲያናትን መትከል (23.1.4)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና የወንጌል ዘርፍ'
  },
  {
    id: 950005,
    task: 'በራሷና ከኅብረቱ ጋር በመተባበር ሚሲዮናውያንን ማሰማራት፤ መረጃ ለኅብረቱ ማቅረብ (23.1.5)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና ወንጌል'
  },
  {
    id: 950006,
    task: 'የመጽሐፍ ቅዱስ ትምህርት ቤቶችን እና የርኆቦት የቀለም ትምህርት ቤትን አፈጻጸም መከታተል (23.1.6)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤ'
  },
  {
    id: 950007,
    task: 'የምዕመናንን አቅም ለማጎልበትና ስለ ቤተ ክርስቲያኒቱ መመሪያዎች ከኅብረቱ ጋር በመመካከር ሥልጠናዎችን መፈጸም (23.1.7)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 1,
    q4Plan: 0,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና መንፈሳዊ ዘርፍ'
  },
  {
    id: 950008,
    task: 'ወንጌላውያንን፣ መጋቢያንን እና የድጋፍ ሰጪ ሠራተኞችን በሰው ኃብት መመሪያ መሠረት መመደብና ለጠቅላላ ጉባኤ ሪፖርት ማድረግ (23.1.8–23.1.10)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና አስተዳደር'
  },
  {
    id: 950009,
    task: 'የአጥቢያዪቱን አገልግሎት ሊያግዙ የሚችሉ የገቢ ማሰባሰቢያ ፕሮግራሞችን ማቀድና ማስተባበር (23.1.11)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና ፋይናንስ'
  },
  {
    id: 950010,
    task: 'የሚታተሙና የሚሰራጩ ጽሑፎች፣ ዝማሬዎችና ስብከቶች መጽሐፍ ቅዱሳዊ ይዘት ያላቸው መሆኑን ማረጋገጥና ለኅብረቱ ሪፖርት ማድረግ (23.1.12–23.1.13)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና መንፈሳዊ ዘርፍ'
  },
  {
    id: 950011,
    task: 'ከመንግሥታዊ/NGO አካላት ጋር ግንኙነት ማድረግ፤ የሂሣብ መዛግብትና ቃለ ጉባኤዎችን መጠበቅ፤ ሁለንተናዊ መረጃ ለበላይ መዋቅር ማስተላለፍ (23.1.14–23.1.16)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሰብሳቢ፣ ም/ሰብሳቢና ጸሐፊ'
  },
  {
    id: 950012,
    task: 'በወሩ የመጀመሪያ ዕሁድ እንደ እግዚአብሔር ቃል የጌታ እራት ሥርዓት እንዲፈጸም ማድረግ (23.1.17)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤ፣ መጋቢያንና ዲያቆናት'
  },
  {
    id: 950013,
    task: 'የጥምቀት ሥርዓትን መከታተልና ማስፈጸም (23.1.18)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤና መንፈሳዊ ዘርፍ'
  },
  {
    id: 950014,
    task: 'የጉብኝት፣ የምክር፣ የጸሎት እና የማስታረቅ አገልግሎቶችን መፈጸምና ችግሮችን መፍታት (23.1.19–23.1.20)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የሽማግሌዎች ጉባኤ አባላት'
  },
  {
    id: 950015,
    task: 'አባላቱን እንደየ ስጦታቸው እና ብቃታቸው በተለያዩ የአገልግሎት ዘርፎች በተጠሪነት መመደብና የአመራር ምትክ/ግምገማ ማካሄድ (23.1.21–23.1.22)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሽማግሌዎች ጉባኤ'
  },
  {
    id: 950016,
    task: 'ለኅብረቱ፣ ለቀጠናው/ልዩ አጥቢያ ሕብረት እና ለአገር አቀፉ ዋና ጽ/ቤት የሚመደበውን ድርሻ በታማኝነት መሰብሰብና ማስተላለፍ (23.1.23)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሰብሳቢ፣ ጸ/ቤትና አስተዳደርና ፋይናንስ'
  }
];

export const createDefaultEldersCouncilWorkspaceData = (): DepartmentWorkspaceData => ({
  ...createEmptyDepartmentWorkspaceData(),
  members: DEFAULT_ELDERS_COUNCIL_MEMBERS.map((m) => ({ ...m })),
  leaders: DEFAULT_ELDERS_COUNCIL_MEMBERS.map((m, idx) => ({
    id: 910101 + idx,
    name: m.name,
    gender: m.gender,
    roleTitle: m.roleOrClass,
    status: 'ንቁ',
    notes: m.notes
  })),
  plans: DEFAULT_ELDERS_COUNCIL_PLANS.map((p) => ({ ...p })),
  eldersCharterNotes: DEFAULT_ELDERS_INTERNAL_NOTES_TEXT,
  eldersCharterSeeded: true,
  eldersDefaultPlansSeeded: true,
  eldersPlansV2Seeded: true,
  eldersDefaultSeeded: true,
  sectorLeadersDefaultSeeded: true
});

export const DEFAULT_EVANGELISM_MISSIONARIES: EvangelismMissionaryRecord[] = [
  {
    id: 920001,
    scope: 'regional',
    name: 'ወንጌላዊ ደስታ ጉጋላ',
    gender: 'ወ',
    missionField: 'ቤንሻንጉል',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920002,
    scope: 'regional',
    name: 'ወንጌላዊ ውቤቱ መለሴ',
    gender: 'ወ',
    missionField: 'አማራ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920003,
    scope: 'regional',
    name: 'ወንጌላዊ አትንኩት አወቀ',
    gender: 'ወ',
    missionField: 'አማራ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920004,
    scope: 'regional',
    name: 'ወንጌላዊ ብርሃኑ ጳውሎስ',
    gender: 'ወ',
    missionField: 'አማራ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920005,
    scope: 'regional',
    name: 'ወንጌላዊ ልኬ ጌዙ',
    gender: 'ወ',
    missionField: 'ጂንካ ዩኒቨርሲቲ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920006,
    scope: 'regional',
    name: 'ወንጌላዊ ደምሴ ሎሪሶ',
    gender: 'ወ',
    missionField: 'አርባምንጭ ዩኒቨርሲቲ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920007,
    scope: 'regional',
    name: 'ወንጌላዊ አሸናፊ ማዶሌ',
    gender: 'ወ',
    missionField: 'ኦሮሚያ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920008,
    scope: 'local',
    name: 'ወንጌላዊ ሉቃስ ሳይኞ',
    gender: 'ወ',
    missionField: 'ደጋ ዶነ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920009,
    scope: 'regional',
    name: 'ወንጌላዊ ዘመኑ ባዘዘው',
    gender: 'ወ',
    missionField: 'አማራ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  },
  {
    id: 920010,
    scope: 'regional',
    name: 'ወንጌላዊ አምሳሉ',
    gender: 'ወ',
    missionField: 'አማራ',
    sendingOrganization: 'ብርብር ቃለ ሕይወት ቤተ ክርስቲያን (የወንጌል አገልግሎት)',
    status: 'በአገልግሎት ላይ'
  }
];

export const createDefaultEvangelismWorkspaceData = (): DepartmentWorkspaceData => ({
  ...createEmptyDepartmentWorkspaceData(),
  leaders: (DEFAULT_SECTOR_LEADERS.evangelism || []).map((l) => ({ ...l })),
  missionaryRecords: DEFAULT_EVANGELISM_MISSIONARIES.map((m) => ({ ...m })),
  evangelismMissionariesDefaultSeeded: true,
  sectorLeadersDefaultSeeded: true
});

export const HR_CHAPEL_ROLE_OPTIONS: string[] = [
  'ኤልሮኢ ቻፕል',
  'ሻሎም ቻፕል',
  'ቤቴል ቻፕል',
  'ያህዌ ቻፕል',
  'ኤዴን ቻፕል',
  'አቤንኤዘር ቻፕል',
  'ርኆቦት ቻፕል',
  'ኤልሻዳይ ቻፕል',
  'ሩሐማ ቻፕል',
  'አዶናይ ቻፕል'
];

export const HR_MINISTER_SECTOR_OPTIONS: string[] = [
  'የመንፈሳዊ ዘርፍ ጉባኤ',
  'የመንፈሳዊ ትምህርቶች',
  'የጸሎትና ምልጃ አገልግሎት',
  'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)',
  'የወንጌል አገልግሎት',
  'የመጽሐፍ ቅዱስ ትምህርት ቤት',
  'የኤማሁስ መጽሐፍ ቅዱስ ትምህርት',
  'ቢ.ቲ.ሰ.ፒ (BTCP)',
  'የወጣቶች አገልግሎት',
  'መ.ቅ.ህ.ማ',
  'የሴቶች አገልግሎት',
  'የልጆች አገልግሎት',
  'ቻፕሎች',
  ...HR_CHAPEL_ROLE_OPTIONS,
  'ዕጩ መሐል አጥቢያ',
  'የዲያቆናት አገልግሎት',
  'ፍቅርና ርኅራሄ',
  'የልማት ዘርፍ',
  'ጽሕፈት ቤት',
  'አስተዳደርና ፋይናንስ',
  'ሁለንተናዊ ማሕበረሰብ አገልግሎት',
  'የወንዶች ህብረት',
  'የሴቶች ህብረት',
  'የወጣቶች እና የልጆች ልማት ኢት 1004',
  'የርኆቦት ትምህርት ቤት',
  'የጋብቻና ቤተሰብ አገልግሎት',
  'በትምህርት ላይ'
];

export const HR_MINISTER_ROLE_OPTIONS: string[] = [
  'መጋቢ',
  'መምህር',
  'ወንጌላዊ',
  'ወንጌላዊት',
  'የመንፈሳዊ ዘርፍ ኃላፊ',
  'የመንፈሳዊ ትምህርቶች እና የመንፈሳዊ ዘርፍ አመቻች/አስተባባሪ',
  'የጸሎት እና የሴቶች ዘርፍ አስተባባሪ',
  'የወጣቶች አገልግሎት አስተባባሪ',
  'መ.ቅ.ህ.ማ አስተባባሪ',
  'የልጆች አገልግሎት አስተባባሪ',
  'የመጽሐፍ ቅዱስ ትምህርት ቤት ርዕሰ መምህር',
  'የኤማሁስ መጽሐፍ ቅዱስ ትምህርት አስተባባሪ',
  'ቢ.ቲ.ሰ.ፒ (BTCP) አስተባባሪ',
  'የወንጌል አገልግሎት አስተባባሪ',
  'ዕጩ መሐል አጥቢያ ጊዜያዊ አስተባባሪ',
  'የቻፕል አስተባባሪ',
  'የዘርፍ አስተባባሪ',
  'የመጽሐፍ ቅዱስ አስተማሪ',
  'በትምህርት ላይ',
  'ትምህርት ላይ'
];

export const HR_ADMIN_ROLE_OPTIONS: string[] = [
  'የሂሳብ ሰራተኛ',
  'ጥበቃ',
  'መዝቃ መሳሪያ ተጫዋች',
  'መንስ ቤት ሰራተኛ',
  'ንብ አሪብ'
];

export const HR_UNASSIGNED_ROLE_PLACEHOLDER = 'ኃላፍነት ይምረጡ';

export const DEFAULT_FULL_TIME_MINISTERS: ChurchHRRecord[] = [
  {
    id: 930001,
    category: 'full_time_minister',
    name: 'መጋቢ ሳሙኤል ኦልቶ',
    gender: 'ወ',
    roleTitle: 'የመንፈሳዊ ዘርፍ ኃላፊ',
    roleTitles: ['መጋቢ', 'የመንፈሳዊ ዘርፍ ኃላፊ'],
    department: 'የመንፈሳዊ ዘርፍ ጉባኤ / የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)',
    departments: ['የመንፈሳዊ ዘርፍ ጉባኤ', 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)'],
    phone: '0913828896',
    status: 'በስራ ላይ'
  },
  {
    id: 930002,
    category: 'full_time_minister',
    name: 'መጋቢ ጉጃ ኡባ',
    gender: 'ወ',
    roleTitle: 'የመንፈሳዊ ትምህርቶች እና የመንፈሳዊ ዘርፍ አመቻች/አስተባባሪ',
    roleTitles: ['መጋቢ', 'የመንፈሳዊ ትምህርቶች እና የመንፈሳዊ ዘርፍ አመቻች/አስተባባሪ'],
    department: 'የመንፈሳዊ ዘርፍ ጉባኤ / የመንፈሳዊ ትምህርቶች / የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)',
    departments: ['የመንፈሳዊ ዘርፍ ጉባኤ', 'የመንፈሳዊ ትምህርቶች', 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)'],
    phone: '0964505070',
    status: 'በስራ ላይ'
  },
  {
    id: 930003,
    category: 'full_time_minister',
    name: 'መጋቢ ገላዬ አንጃ',
    gender: 'ወ',
    roleTitle: 'የጸሎት እና የሴቶች ዘርፍ አስተባባሪ',
    roleTitles: ['መጋቢ', 'የጸሎት እና የሴቶች ዘርፍ አስተባባሪ'],
    department: 'የጸሎትና ምልጃ አገልግሎት / የሴቶች አገልግሎት / የመንፈሳዊ ዘርፍ ጉባኤ',
    departments: ['የጸሎትና ምልጃ አገልግሎት', 'የሴቶች አገልግሎት', 'የመንፈሳዊ ዘርፍ ጉባኤ'],
    phone: '0954969457',
    status: 'በስራ ላይ'
  },
  {
    id: 930005,
    category: 'full_time_minister',
    name: 'ወ/ዊት ታጋይ ጴጥሮስ',
    gender: 'ሴ',
    roleTitle: 'በትምህርት ላይ',
    roleTitles: ['ወንጌላዊት', 'በትምህርት ላይ'],
    department: 'በትምህርት ላይ',
    departments: ['በትምህርት ላይ'],
    phone: '0920672151',
    status: 'በትምህርት ላይ'
  },
  {
    id: 930009,
    category: 'full_time_minister',
    name: 'ወ/ዊ መስፍን ሻንካ',
    gender: 'ወ',
    roleTitle: 'የወጣቶች አገልግሎት፤ መ.ቅ.ህ.ማ እና የኤልሻደይ ቻፕል አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'የወጣቶች አገልግሎት አስተባባሪ', 'መ.ቅ.ህ.ማ አስተባባሪ', 'ኤልሻዳይ ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'የወጣቶች አገልግሎት / መ.ቅ.ህ.ማ / ኤልሻዳይ ቻፕል',
    departments: ['የወጣቶች አገልግሎት', 'መ.ቅ.ህ.ማ', 'ኤልሻዳይ ቻፕል'],
    phone: '0940592214',
    status: 'በስራ ላይ'
  },
  {
    id: 930015,
    category: 'full_time_minister',
    name: 'ወ/ዊ ገላትያ ደስታ',
    gender: 'ወ',
    roleTitle: 'የልጆች አገልግሎት እና የኤዴን ቻፕል አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'የልጆች አገልግሎት አስተባባሪ', 'ኤዴን ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'የልጆች አገልግሎት / ኤዴን ቻፕል',
    departments: ['የልጆች አገልግሎት', 'ኤዴን ቻፕል'],
    status: 'በስራ ላይ'
  },
  {
    id: 930004,
    category: 'full_time_minister',
    name: 'መ/ር ታዴዎስ ሚልክያስ',
    gender: 'ወ',
    roleTitle: 'የመጽሐፍ ቅዱስ ትምህርት ቤት ርዕሰ መምህር',
    roleTitles: ['መምህር', 'የመጽሐፍ ቅዱስ ትምህርት ቤት ርዕሰ መምህር'],
    department: 'የመጽሐፍ ቅዱስ ትምህርት ቤት',
    departments: ['የመጽሐፍ ቅዱስ ትምህርት ቤት'],
    phone: '0925701628 / 0921439402',
    status: 'በስራ ላይ'
  },
  {
    id: 930006,
    category: 'full_time_minister',
    name: 'ወ/ዊ ዴማ መና',
    gender: 'ወ',
    roleTitle: 'የኤማሁስ መጽሐፍ ቅዱስ ትምህርት አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'የኤማሁስ መጽሐፍ ቅዱስ ትምህርት አስተባባሪ'],
    department: 'የኤማሁስ መጽሐፍ ቅዱስ ትምህርት / የመጽሐፍ ቅዱስ ትምህርት ቤት',
    departments: ['የኤማሁስ መጽሐፍ ቅዱስ ትምህርት', 'የመጽሐፍ ቅዱስ ትምህርት ቤት'],
    phone: '0916682733',
    status: 'በስራ ላይ'
  },
  {
    id: 930007,
    category: 'full_time_minister',
    name: 'ወ/ዊ መላኩ ግርማ',
    gender: 'ወ',
    roleTitle: 'የአቤንኤዘር ቻፕል አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'አቤንኤዘር ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'አቤንኤዘር ቻፕል',
    departments: ['አቤንኤዘር ቻፕል'],
    phone: '0910599329',
    status: 'በስራ ላይ'
  },
  {
    id: 930014,
    category: 'full_time_minister',
    name: 'ወ/ዊት አማረች ደጉ',
    gender: 'ሴ',
    roleTitle: 'የርኆቦት ቻፕል አስተባባሪ',
    roleTitles: ['ወንጌላዊት', 'ርኆቦት ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'ርኆቦት ቻፕል',
    departments: ['ርኆቦት ቻፕል'],
    phone: '0925246972',
    status: 'በስራ ላይ'
  },
  {
    id: 930016,
    category: 'full_time_minister',
    name: 'ወ/ዊ አሥራት አማኑኤል',
    gender: 'ወ',
    roleTitle: 'የኤልሮኢ ቻፕል እና ቢ.ቲ.ሰ.ፒ አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'ቢ.ቲ.ሰ.ፒ (BTCP) አስተባባሪ', 'ኤልሮኢ ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'ኤልሮኢ ቻፕል / ቢ.ቲ.ሰ.ፒ (BTCP) / የመጽሐፍ ቅዱስ ትምህርት ቤት',
    departments: ['ኤልሮኢ ቻፕል', 'ቢ.ቲ.ሰ.ፒ (BTCP)', 'የመጽሐፍ ቅዱስ ትምህርት ቤት'],
    phone: '0912624739',
    status: 'በስራ ላይ'
  },
  {
    id: 930012,
    category: 'full_time_minister',
    name: 'ወ/ዊት ካሰች ብርሃኑ',
    gender: 'ሴ',
    roleTitle: 'ትምህርት ላይ',
    roleTitles: ['ወንጌላዊት', 'ትምህርት ላይ'],
    department: 'በትምህርት ላይ',
    departments: ['በትምህርት ላይ'],
    phone: '0968440910',
    status: 'በትምህርት ላይ'
  },
  {
    id: 930017,
    category: 'full_time_minister',
    name: 'ወ/ዊት ልበወርቅ ጨንቻ',
    gender: 'ሴ',
    roleTitle: 'የያህዌ ቻፕል አስተባባሪ',
    roleTitles: ['ወንጌላዊት', 'ያህዌ ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'ያህዌ ቻፕል',
    departments: ['ያህዌ ቻፕል'],
    phone: '0926060557',
    status: 'በስራ ላይ'
  },
  {
    id: 930010,
    category: 'full_time_minister',
    name: 'ወ/ዊ አሰፋ ሙሉ',
    gender: 'ወ',
    roleTitle: 'የሻሎም ቻፕል አስ/ሪ እና ዕጩ መሐል አጥቢያ ጊዜያዊ አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'ሻሎም ቻፕል', 'የቻፕል አስተባባሪ', 'ዕጩ መሐል አጥቢያ ጊዜያዊ አስተባባሪ'],
    department: 'ሻሎም ቻፕል / ዕጩ መሐል አጥቢያ',
    departments: ['ሻሎም ቻፕል', 'ዕጩ መሐል አጥቢያ'],
    phone: '0926170085',
    status: 'በስራ ላይ'
  },
  {
    id: 930011,
    category: 'full_time_minister',
    name: 'ወ/ዊ ማቴዎስ ማሳኔ',
    gender: 'ወ',
    roleTitle: 'የሩሃማ ቻፕል እና የወንጌል አገልግሎት አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'ሩሐማ ቻፕል', 'የቻፕል አስተባባሪ', 'የወንጌል አገልግሎት አስተባባሪ'],
    department: 'ሩሐማ ቻፕል / የወንጌል አገልግሎት',
    departments: ['ሩሐማ ቻፕል', 'የወንጌል አገልግሎት'],
    phone: '0910286744',
    status: 'በስራ ላይ'
  },
  {
    id: 930013,
    category: 'full_time_minister',
    name: 'ወ/ዊ አካሉ አንጃ',
    gender: 'ወ',
    roleTitle: 'የአዶናይ ቻፕል አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'አዶናይ ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'አዶናይ ቻፕል',
    departments: ['አዶናይ ቻፕል'],
    phone: '0932547148',
    status: 'በስራ ላይ'
  },
  {
    id: 930008,
    category: 'full_time_minister',
    name: 'ወ/ዊ ጋይጣ ጮንድሬ',
    gender: 'ወ',
    roleTitle: 'የቤቴል ቻፕል አስተባባሪ',
    roleTitles: ['ወንጌላዊ', 'ቤቴል ቻፕል', 'የቻፕል አስተባባሪ'],
    department: 'ቤቴል ቻፕል',
    departments: ['ቤቴል ቻፕል'],
    phone: '0925246972',
    status: 'በስራ ላይ'
  }
];

export const DEFAULT_ADMIN_STAFF: ChurchHRRecord[] = [
  {
    id: 930101,
    category: 'admin_staff',
    name: 'አቶ መኮንን ሞላ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930102,
    category: 'admin_staff',
    name: 'ዳዊት ደሳለኝ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930103,
    category: 'admin_staff',
    name: 'ኡሹላ ባሳ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930104,
    category: 'admin_staff',
    name: 'ዳዊት ደሳለኝ ጥያንሶ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930105,
    category: 'admin_staff',
    name: 'ሞደስ ሞጃ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930106,
    category: 'admin_staff',
    name: 'ተገኝ ኦዳ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930107,
    category: 'admin_staff',
    name: 'ሕዝቀኤል',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930108,
    category: 'admin_staff',
    name: 'ማርቆስ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930109,
    category: 'admin_staff',
    name: 'ኢያሱ',
    gender: 'ወ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930110,
    category: 'admin_staff',
    name: 'ሳራ ደአ',
    gender: 'ሴ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  },
  {
    id: 930111,
    category: 'admin_staff',
    name: 'መሰለች',
    gender: 'ሴ',
    roleTitle: HR_UNASSIGNED_ROLE_PLACEHOLDER,
    roleTitles: [],
    department: 'አስተዳደርና ፋይናንስ',
    departments: ['አስተዳደርና ፋይናንስ'],
    status: 'በስራ ላይ'
  }
];

export const DEFAULT_CHURCH_HR_RECORDS: ChurchHRRecord[] = [
  ...DEFAULT_FULL_TIME_MINISTERS,
  ...DEFAULT_ADMIN_STAFF
];

export const createDefaultAdminFinanceWorkspaceData = (): DepartmentWorkspaceData => ({
  ...createEmptyDepartmentWorkspaceData(),
  leaders: (DEFAULT_SECTOR_LEADERS.admin_finance || []).map((l) => ({ ...l })),
  hrRecords: DEFAULT_CHURCH_HR_RECORDS.map((r) => ({
    ...r,
    roleTitles: r.roleTitles ? [...r.roleTitles] : undefined,
    departments: r.departments ? [...r.departments] : undefined
  })),
  adminHrDefaultSeeded: true,
  adminHrMinistersV2Seeded: true,
  adminHrMinistersV3Seeded: true,
  adminHrMinistersV4Seeded: true,
  adminHrMinistersV5Seeded: true,
  sectorLeadersDefaultSeeded: true
});

export const DEFAULT_CHILDREN_INTERNAL_BYLAWS_TEXT =
  'የአጥቢያዪቱ የልጆች አገልግሎት ከቤተ ክርስቲያኒቱ መተዳደሪያ ደንብ ጋር የማይጋጭ ውስጣዊ አሠራር ደንብ፦ የልጆች ጠቅላላ ጉባኤ ከተወለዱ እስከ 14 ዓመት ዕድሜ ያላቸውን ልጆች ያቅፋል፤ የልጆች አገልግሎት ኮሚቴ እንደ አስፈላጊነቱ ከ3 እስከ 7 አባላት ይኖሩታል፤ የሙሉ ጊዜ የልጆች አገልግሎት አስተባባሪ ተጠሪነቱ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው ይሆናል። የሰብሳቢው አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን ለሁለተኛ ዙር ከተመረጠ እና አንድ የምርጫ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ሊመረጥ ይችላል።';

export interface ChildrenMinistryCharterSection {
  structure: string[];
  accountabilityAndTerms: string[];
  mandates: string[];
}

export const CHILDREN_MINISTRY_CHARTER: ChildrenMinistryCharterSection = {
  structure: [
    'የልጆች ጠቅላላ ጉባኤ ዕድሜያቸው ከተወለዱ እስከ 14 ዓመት የሆኑ የቤተ ክርስቲያኒቱ አባላት ይኖሩታል',
    'የልጆች አገልግሎት ኮሚቴ እንደ አስፈላጊነቱ ከ3 እስከ 7 አባላት ይኖረዋል',
    'አገልግሎቱ የሙሉ ጊዜ የልጆች አገልግሎት አስተባባሪ ይኖረዋል',
    'አገልግሎቱ ከቤተ ክርስቲያኒቱ መተዳደሪያ ደንብ ጋር የማይጋጭ ውስጣዊ ደንብ ያወጣል'
  ],
  accountabilityAndTerms: [
    'የአጥቢያዪቱ የልጆች አገልግሎት ተጠሪነቱ ለአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ ነው',
    'የልጆች አገልግሎት አስተባባሪ ተጠሪነቱ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢ ሆኖ ኃላፊነቶች እና ተግባራት በልጆች አገልግሎት ውስጣዊ ደንብ ተዘርዝሮ ይገኛል',
    'የሰብሳቢው አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን፤ ለሁለተኛ ዙር ከተመረጠ እና አንድ የምርጫ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ሊመረጥ ይችላል'
  ],
  mandates: [
    'የአገልግሎቱን የሥራ እቅድ፤ በጀት እና መርኃ ግብር ማዘጋጀት፤ በአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ በኩል ለሽማግሌዎች ጉባኤ ቀርቦ ሲጸድቅ ተግባራዊ መሆኑን መከታተል',
    'አገልግሎቱን በማደራጀት፤ በማዋቀር እና በማስተባበር፤ መሪዎችን ማስመረጥ',
    'በአጥቢያ የሚገኙ ልጆች በወንጌል አገልግሎት በተለይም ለዕድሜ እኩዮቻቸው እንዲመሰክሩ ማነሳሳት',
    'ለልጆች የመነቃቂያ፤ የማስተማሪያ እና የመዝናኛ ፕሮግራሞችን ማዘጋጀት',
    'የጸሎት፤ የመዝሙር፤ የምስክርነት እና የድራማ ቡድኖችን ማቋቋም፤ ማስተባበር',
    'የልጆችን ዕድሜ ያገናዘበ መንፈሳዊ ትምህርቶችን ከመንፈሳዊ ዘርፍ ጋር በመተባበር እንዲዘጋጅ ማድረግ፤ በሥራ ላይ እንዲውል ማድረግ',
    'ለአጥቢያዪቱ መሪዎች፤ ለሰንበት ትምህርት አስተማሪዎች እና ለልጆች አገልግሎት አስተባባሪዎች ስልጠና እንዲሰጥ ማመቻቸት',
    'በአጥቢያዪቱ የሚገኙ ልጆች የመለገስ እና የርኁራኄ አገልግሎቶችን እንዲለማመዱ የሚያግዙ ፕሮግራሞችን ማዘጋጀት',
    'በአጥቢያዪቱ ለሚገኙ ልጆች ዓመታዊ የምስጋና እና የአንድነት ቀን ፕሮግራሞችን ማቀድ፤ ተግባራዊ እንዲሆን ማድረግ',
    'የቤተ ክርስቲያን ልጆች የሚባረኩበትን ዕቅድ ማውጣት፤ አፈጻጸሙንም መከታተል',
    'የልጅነት ዓመታትና ስለ ልጅነት ለወላጆች፤ ለቤተ ክርስቲያን መሪዎች እና ለምዕመናን ተገቢውን ግንዛቤ እንዲያገኙ ማድረግ',
    'በየዓመቱ ዕቅድ በመያዝ በመንፈሳዊ ትምህርትና በቀለም ትምህርት ልቀው የተገኙ ልጆችን በመሸለም ማበረታታት',
    'በመንፈሳዊ ትምህርት ቤቶችና ከልጆች ስለ ልጅነት የሚገልጽ በሥርዓተ ትምህርት ውስጥ እንዲካተት መሟገት፤ ማበረታታት',
    'አገልግሎቱን ሊያግዙ የሚችሉ የገቢ ማሰባሰቢያ ፕሮግራሞችን ማቀድ፤ ማስተባበር፤ ተግባራዊ እንዲሆን ማድረግ',
    'በአጥቢያዪቱ የሚገኙ የልጆች አገልጋዮች በመንፈስ አንድነት ለአንድ ዓላማ እንዲሰሩ ማስተባበር',
    'ከመንፈሳዊ ዘርፍ ኃላፊ ጋር በመመካከር ልጆችን የደቀ መዝሙርነት ሕይወት አቋም ለማጠናከር መጽሐፍ ቅዱሳዊ ትምህርቶችን ማዘጋጀት፤ መስጠት፤ ሂደቱንም መከታተል',
    'ልጆች ልዩ ልዩ ክህሎት የሚያገኙበትን መንገድ ማፈላለግ',
    'ከመንፈሳዊ ዘርፍና ከሰብሳቢው የሚሰጡትን ተጨማሪ ተግባራት ማከናወን'
  ]
};

export const createDefaultChildrenMinistryWorkspaceData = (): DepartmentWorkspaceData => ({
  ...createEmptyDepartmentWorkspaceData(),
  childrenInternalBylaws: DEFAULT_CHILDREN_INTERNAL_BYLAWS_TEXT,
  childrenAcademicAwards: [],
  childrenCharterSeeded: true
});

export const DEFAULT_WOMEN_INTERNAL_BYLAWS_TEXT =
  'የአጥቢያዪቱ የሴቶች አገልግሎት ከቤተ ክርስቲያኒቱ መተዳደሪያ ደንብ ጋር የማይጋጭ ውስጣዊ አሠራር ደንብ፦ የሴቶች አገልግሎት ጠቅላላ ጉባኤ ዕድሜያቸው ከ29 ዓመት በላይ የሆኑ የቤተ ክርስቲያኒቱ አባላትን ያቅፋል፤ ሆኖም ዕድሜያቸው ከ29 ዓመት በታች የሆኑ ባለ ትዳር ሴቶች በአገልግሎቱ መታቀፍ ከፈለጉ አይከለከሉም። የሥራ አስፈጻሚ ኮሚቴ እንደ አስፈላጊነቱ ከ3 እስከ 7 አባላት ይኖሩታል። የሙሉ ጊዜ የሴቶች አገልግሎት አስተባባሪ ተጠሪነቷ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው ሆኖ ኃላፊነቶችና ተግባራት በዚህ ውስጥ ደንብ መሠረት ይከናወናሉ። የሰብሳቢዋ አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን፤ ለሁለተኛ ዙር ከተመረጠች እና አንድ የምርጫ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ልትመረጥ ትችላለች።';

export interface WomenMinistryCharterSection {
  structure: string[];
  accountabilityAndTerms: string[];
  mandates: string[];
}

export const WOMEN_MINISTRY_CHARTER: WomenMinistryCharterSection = {
  structure: [
    'የሴቶች አገልግሎት ጠቅላላ ጉባኤ ዕድሜያቸው ከ29 ዓመት በላይ የሆኑ የቤተ ክርስቲያኒቱ አባላት ይኖሩታል (28.1)',
    'ሆኖም ዕድሜያቸው ከ29 ዓመት በታች የሆኑ ባለ ትዳር ሴቶች በአገልግሎቱ መታቀፍ ከፈለጉ አይከለከሉም (28.2)',
    'የሥራ አስፈጻሚ ኮሚቴ እንደ አስፈላጊነቱ ከ3 እስከ 7 አባላት ይኖረዋል (28.3)',
    'አገልግሎቱ የሙሉ ጊዜ የሴቶች አገልግሎት አስተባባሪ ይኖረዋል (28.4)',
    'አገልግሎቱ ከዚህ መተዳደሪያ ደንብ ጋር የማይጣረስ ውስጥ ደንብ ያወጣል (29.2)'
  ],
  accountabilityAndTerms: [
    'የአጥቢያዪቱ የሴቶች አገልግሎት ተጠሪነቱ ለአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ ነው (29.1)',
    'የሴቶች አገልግሎት አስተባባሪ ተጠሪነቷ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው ሆኖ ኃላፊነቶች እና ተግባራት በሴቶች አገልግሎት ውስጥ ደንብ ተዘርዝሮ ይገኛል (29.3)',
    'የሰብሳቢዋ አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን፣ ለሁለተኛ ዙር ከተመረጠች እና አንድ የምርጫ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ልትመረጥ ትችላለች (29.4)',
    'በአጥቢያዪቱ የመሪዎች ጉባኤ ላይ በሰብሳቢው አማካይነት በውሳኔ ሰጪነት ይሳተፋል (29.1.6)'
  ],
  mandates: [
    'የአገልግሎቱን የሥራ እቅድ፣ በጀት እና መርኃ ግብር ማዘጋጀት፣ በአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ በኩል ለሽማግሌዎች ጉባኤ ቀርቦ ሲጸድቅ ተግባራዊ መሆኑን መከታተል',
    'አገልግሎቱን በማደራጀት፣ በማዋቀር እና በማስተባበር መሪዎችን ማስመረጥ',
    'ከአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ ጋር በመመካከር የሴቶችን የደቀ መዝሙርነት ሕይወት አቋም ለማጠናከር መጽሐፍ ቅዱሳዊ ትምህርቶችን ማዘጋጀት፣ መስጠት፣ ሂደቱንም መከታተል',
    'በአጥቢያዪቱ የተከናወኑ ሥራዎችን በመሰብሰብ እና በማጠናቀር ለመንፈሳዊ ዘርፍ ኃላፊ እና በቀጣይ ለሚገኝ የሴቶች አገልግሎት እርከን ሪፖርት ማድረግ',
    'ሴቶች ልዩ ልዩ ክህሎት የሚያገኙበትን መንገድ ማፈላለግ',
    'በአጥቢያዪቱ የመሪዎች ጉባኤ ላይ በሰብሳቢው አማካይነት በውሳኔ ሰጪነት መሳተፍ',
    'ከመንፈሳዊ ዘርፍና ከሰብሳቢው የሚሰጡትን ተጨማሪ ተግባራት ማከናወን'
  ]
};

export const DEFAULT_WOMEN_MINISTRY_PLANS: AnnualPlanItem[] = [
  {
    id: 940001,
    task: 'የሴቶች አገልግሎት የሥራ እቅድ፣ በጀት እና መርኃ ግብር ማዘጋጀትና ሲጸድቅ ተግባራዊነቱን መከታተል',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የሥራ አስፈጻሚ ኮሚቴና አስተባባሪ'
  },
  {
    id: 940002,
    task: 'የሴቶች አገልግሎትን በማደራጀት፣ በማዋቀርና በማስተባበር መሪዎችን ማስመረጥ',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 1,
    q4Plan: 0,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሰብሳቢና ሥራ አስፈጻሚ ኮሚቴ'
  },
  {
    id: 940003,
    task: 'ከአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ ጋር በመመካከር የሴቶችን የደቀ መዝሙርነት ሕይወት ለማጠናከር መጽሐፍ ቅዱሳዊ ትምህርቶችን ማዘጋጀትና መስጠት',
    unit: 'በቁጥር',
    yearPlan: 24,
    q1Plan: 6,
    q2Plan: 6,
    q3Plan: 6,
    q4Plan: 6,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'አስተባባሪና መንፈሳዊ ዘርፍ'
  },
  {
    id: 940004,
    task: 'የተከናወኑ ሥራዎችን በመሰብሰብና በማጠናቀር ለመንፈሳዊ ዘርፍ ኃላፊ እና ለቀጣይ የሴቶች አገልግሎት እርከን ሪፖርት ማድረግ',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሰብሳቢ፣ ጸሐፊና አስተባባሪ'
  },
  {
    id: 940005,
    task: 'ሴቶች ልዩ ልዩ ክህሎት የሚያገኙበትን ስልጠናና የዕድገት መንገድ ማፈላለግና ማመቻቸት',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የሥራ አስፈጻሚ ኮሚቴ'
  },
  {
    id: 940006,
    task: 'በአጥቢያዪቱ የመሪዎች ጉባኤ ላይ በሰብሳቢው አማካይነት በውሳኔ ሰጪነት መሳተፍ',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የሴቶች አገልግሎት ሰብሳቢ'
  }
];

export const createDefaultWomenMinistryWorkspaceData = (): DepartmentWorkspaceData => ({
  ...createEmptyDepartmentWorkspaceData(),
  plans: DEFAULT_WOMEN_MINISTRY_PLANS.map((p) => ({ ...p })),
  womenInternalBylaws: DEFAULT_WOMEN_INTERNAL_BYLAWS_TEXT,
  womenCharterSeeded: true
});

// ======================== Youth Ministry (Articles 30–31) & All Other Unit Bylaws (Articles 26–37) ========================

export const DEFAULT_YOUTH_INTERNAL_BYLAWS_TEXT =
  'የአጥቢያዪቱ የወጣቶች አገልግሎት ከቤተ ክርስቲያኒቱ መተዳደሪያ ደንብ ጋር የማይጋጭ ውስጥ ደንብ፦ የወጣቶች ጠቅላላ ጉባኤ ዕድሜያቸው ከ15 እስከ 29 ዓመት የሆኑ የቤተ ክርስቲያኒቱ አባላትን ያቅፋል፤ የሥራ አስፈጻሚ ኮሚቴ እንደ አስፈላጊነቱ ከ3 እስከ 7 አባላት ይኖሩታል። የሙሉ ጊዜ የወጣቶች አገልግሎት አስተባባሪ ተጠሪነቱ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው ሆኖ ኃላፊነቶችና ተግባራት በዚህ ውስጥ ደንብ ተዘርዝሮ ይገኛል። የሰብሳቢው አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን፣ ለሁለተኛ ዙር ከተመረጠ እና አንድ የምርጫ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ሊመረጥ ይችላል።';

export const YOUTH_MINISTRY_CHARTER = {
  articleLabel: 'አንቀጽ 30–31 (ገጽ 44–46)',
  structure: [
    'የወጣቶች ጠቅላላ ጉባኤ ዕድሜያቸው ከ15 እስከ 29 ዓመት የሆኑ የቤተ ክርስቲያኒቱ አባላት ይኖሩታል (30.1)',
    'የሥራ አስፈጻሚ ኮሚቴ እንደ አስፈላጊነቱ ከ 3 እስከ 7 አባላት ይኖረዋል (30.2)',
    'አገልግሎቱ የሙሉ ጊዜ የወጣቶች አገልግሎት አስተባባሪ ይኖረዋል (30.3)',
    'አገልግሎቱ ከዚህ መተዳደሪያ ደንብ ጋር የማይጣረስ ውስጥ ደንብ ያወጣል (31.2)'
  ],
  accountabilityAndTerms: [
    'የአጥቢያዪቱ የወጣቶች አገልግሎት ተጠሪነቱ ለአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ ነው (31.1)',
    'የወጣቶች አገልግሎት አስተባባሪ ተጠሪነቱ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው ሆኖ ኃላፊነቶች እና ተግባራት በወጣቶች አገልግሎት ውስጥ ደንብ ተዘርዝሮ ይገኛል (31.3)',
    'የሰብሳቢው አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን፣ ለሁለተኛ ዙር ከተመረጠ እና አንድ የምርጫ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ሊመረጥ ይችላል (31.4)',
    'በአጥቢያዪቱ የመሪዎች ጉባኤ ላይ በሰብሳቢው አማካይነት በውሳኔ ሰጪነት ይሳተፋል (31.1.7)'
  ],
  mandates: [
    {
      code: '31.1.1',
      text: 'የአገልግሎቱን የሥራ እቅድ፣ በጀት እና መርኃ ግብር ማዘጋጀት፣ በአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ በኩል ለሽማግሌዎች ጉባኤ ቀርቦ ሲጸድቅ ተግባራዊ መሆኑን መከታተል፤'
    },
    {
      code: '31.1.2',
      text: 'አገልግሎቱን በማደራጀት፣ በማዋቀር እና በማስተባበር መሪዎችን ማስመረጥ፤'
    },
    {
      code: '31.1.3',
      text: 'ከመንፈሳዊ ዘርፍ ኃላፊ ጋር በመመካከር የአጥቢያ ወጣቶችን የደቀ መዝሙርነት ሕይወት አቋም ለማጠናከር መጽሐፍ ቅዱሳዊ ትምህርቶችን ማዘጋጀት፣ መስጠት፣ ሂደቱንም መከታተል፤'
    },
    {
      code: '31.1.4',
      text: 'በአጥቢያዪቱ የተከናወኑ ሥራዎችን በመሰብሰብ እና በማጠናቀር ለመንፈሳዊ ዘርፍ ኃላፊ እና በቀጣይ ለሚገኝ የወጣቶች አገልግሎት እርከን ሪፖርት ማድረግ፤'
    },
    {
      code: '31.1.5',
      text: 'ወጣቶች ልዩ ልዩ ክህሎት የሚያገኙበትን መንገድ ማፈላለግ፤'
    },
    {
      code: '31.1.6',
      text: 'ወጣቶች ከአጥቢያ መሪዎች ጋር ያላቸውን ጤናማ ግንኙነት የበለጠ እንዲያዳብሩ እና በመደጋገፍ እንዲያገለግሉ ማዘጋጀት፤'
    },
    {
      code: '31.1.7',
      text: 'በአጥቢያዪቱ የመሪዎች ጉባኤ ላይ በሰብሳቢው አማካይነት በውሳኔ ሰጪነት መሳተፍ፤'
    },
    {
      code: '31.1.8',
      text: 'ከመንፈሳዊ ዘርፍና ከሰብሳቢው የሚሰጡትን ተጨማሪ ተግባራት ማከናወን፡፡'
    }
  ]
};

export interface UnitBylawsCharterMandate {
  code: string;
  text: string;
  note?: string;
}

export interface UnitBylawsCharterDefinition {
  unitId: OrgUnitId;
  articleNumber: string;
  pages: string;
  title: string;
  accountabilitySummary: string;
  committeeSizeSummary?: string;
  termLimitSummary?: string;
  defaultNotes: string;
  mandates: UnitBylawsCharterMandate[];
  relatedArticlesNote?: string;
}

export const UNIT_BYLAWS_CHARTERS: Partial<Record<OrgUnitId, UnitBylawsCharterDefinition>> = {
  general_assembly: {
    unitId: 'general_assembly',
    articleNumber: 'አንቀጽ 20 እና አንቀጽ 21',
    pages: 'ገጽ 27–30',
    title: 'የአጥቢያ ቤተ ክርስቲያን ጠቅላላ ጉባኤ ሥልጣን፣ ተግባር እና የስብሰባ ሥነ ሥርዓት',
    accountabilitySummary: 'የአጥቢያ ቤተ ክርስቲያን የበላይ ከፍተኛ ሥልጣን አካል (ገጽ 27 · 20.1–20.14)',
    committeeSizeSummary: 'ሁሉም የአጥቢያ ቤተ ክርስቲያን አባላት የጠቅላላ ጉባኤ አባላት ናቸው (21.1)',
    termLimitSummary: 'በየ6 ወሩ መደበኛ ጉባኤ · ከ50%+1 ምልዓተ ጉባኤ · የ15 ቀን ቅድመ ጥሪ (21.2–21.6)',
    defaultNotes:
      'ጠቅላላ ጉባኤ የአጥቢያ ቤተ ክርስቲያኒቱ ከፍተኛ ሥልጣን አካል ሲሆን፣ የሽማግሌዎች ጉባኤ እና ገለልተኛው ኦዲተር (2–3 አባላት) በቀጥታ ተጠሪነታቸው ለጠቅላላ ጉባኤ ነው። በየ6 ወሩ በመደበኛነት ወይም በአስቸኳይ በ15 ቀን ቅድመ ማስታወቂያ ተሰብስቦ ዓመታዊ ዕቅድና በጀትን ያጸድቃል፣ የ6 ወር እና የኦዲት ሪፖርት ይገመግማል፣ መሪዎችንና ኦዲተሮችን ይመርጣል እንዲሁም ከባድ የዲሲፕሊን ውሳኔዎችን ያጸድቃል።',
    mandates: [
      ...ELDERS_GOVERNANCE_ARTICLES.article20.clauses.map((c) => ({ code: c.code, text: c.text })),
      ...ELDERS_GOVERNANCE_ARTICLES.article21.clauses.map((c) => ({ code: c.code, text: c.text }))
    ],
    relatedArticlesNote:
      'ከጠቅላላ ጉባኤ በታች የሽማግሌዎች ጉባኤ (አንቀጽ 22–25) እና ገለልተኛ የኦዲተር ኮሚቴ (አንቀጽ 37) በቀጥታ ተጠሪ ሆነው ይሠራሉ።'
  },
  auditor: {
    unitId: 'auditor',
    articleNumber: 'አንቀጽ ሰላሳ ሰባት (37)',
    pages: 'ገጽ 27 · 53–54',
    title: 'የአጥቢያ ቤተ ክርስቲያን ኦዲተር ተጠሪነት፣ ተግባር፣ ገለልተኛነት እና የአገልግሎት ዘመን',
    accountabilitySummary: 'ተጠሪነቱ በቀጥታ ለአጥቢያዪቱ ጠቅላላ ጉባኤ (37.1)',
    committeeSizeSummary: 'የኦዲተር ኮሚቴ ብዛት ከ 2 እስከ 3 ገለልተኛ አባላት (37.2, 37.4)',
    termLimitSummary: 'የአገልግሎት ዘመን 3 ዓመት · አስፈላጊ ሆኖ ሲገኝ ለ2ኛ ጊዜ ሊመረጥ ይችላል (37.3)',
    defaultNotes:
      'የአጥቢያዪቱ ኦዲተር (2–3 አባላት) በሽማግሌዎች አስመራጭነት በጠቅላላ ጉባኤ የሚመረጥ ገለልተኛ አካል ሲሆን፣ ተጠሪነቱ በቀጥታ ለጠቅላላ ጉባኤ ነው (ከሽማግሌዎች ጉባኤ ወይም ከአስተዳደርና ፋይናንስ ውጭ ገለልተኛ)። የአጥቢያዪቱን ገቢና ወጪ፣ የንብረት ምዝገባና ቆጠራ፣ የሰኔ 30 የሂሣብ መዝጋት፣ የመሪዎች ምርጫ ርክክብ እና ለበላይ መዋቅሮች በመቶኛ የሚላከውን መዋጮ በመመርመር ዓመታዊ ሪፖርቱን ለጠቅላላ ጉባኤ እና ለቀጣይ መዋቅር ያቀርባል።',
    mandates: ELDERS_GOVERNANCE_ARTICLES.article37.clauses.map((c) => ({
      code: c.code,
      text: c.text
    })),
    relatedArticlesNote:
      'በአንቀጽ 26.1.7 መሠረት ጸሐፊው እና ሰብሳቢው ለኦዲተር ሥራውን በአግባቡ እንዲያከናውን ሁኔታዎችን የማመቻቸት ግዴታ አለባቸው፤ በአንቀጽ 36 መሠረት የአስተዳደርና ፋይናንስ ክፍል የሂሣብ መዝገቦችንና ሰነዶችን ለምርመራ ያቀርባል።'
  },
  office: {
    unitId: 'office',
    articleNumber: 'አንቀጽ ሃያ ስድስት (26)',
    pages: 'ገጽ 38–39',
    title: 'የአጥቢያ ቤተ ክርስቲያን ጸሐፊ ተጠሪነት፣ ኃላፊነት፣ ተግባር እና የአገልግሎት ዘመን',
    accountabilitySummary: 'ተጠሪነቱ ለሽማግሌዎች ጉባኤ ሰብሳቢ (26.1)',
    committeeSizeSummary: 'ጸ/ቤት — ሁለንተናዊ አገልግሎት እና አስተዳደርና ፋይናንስን ያስተባብራል (ገጽ 27)',
    termLimitSummary: 'የአጥቢያ ሽማግሌዎች የምርጫ ዙር 3 ዓመት (24.1.5)',
    defaultNotes:
      'የአጥቢያዪቱ ጸሐፊ ተጠሪነቱ ለሽማግሌዎች ጉባኤ ሰብሳቢ ሆኖ ዓመታዊ ዕቅድና በጀትን ከዘርፎች በመሰብሰብ ከሰብሳቢው ጋር ያዘጋጃል፣ የጠቅላላ ጉባኤና የሽማግሌዎች ጉባኤ አጀንዳና ቃለ ጉባኤ ይይዛል፣ የሰው ኃብት ቅጥር፣ የንብረትና የገንዘብ ሰነድ፣ የኦዲተር ሥራ ማመቻቸት እና ለኅብረቱ የሚላኩ ገቢዎችን ይቆጣጠራል።',
    mandates: [
      {
        code: '26.1.1',
        text: 'በመንፈሳዊ ዘርፍ አገልግሎቶች ውስጥ የሚሰሩ ሥራዎችን በወጣው ዕቅድ መሠረት መፈጸማቸውን መከታተል፤'
      },
      {
        code: '26.1.2',
        text: 'በአጥቢያዪቱ መርኃ ግብር መሰረት ከየአገልግሎት ክፍሎች እና ዘርፎች የሚቀርበውን ዓመታዊ ዕቅድ፣ ሥራ እና በጀት ከሰብሳቢው ጋር በመመካከር ማዘጋጀት፣ ወደ ሽማግሌዎች ጉባኤ እና ጠቅላላ ጉባኤ ቀርቦ እንዲጸድቅ ማድረግ፤ አፈጻጸሙንም መከታተል፤'
      },
      {
        code: '26.1.3',
        text: 'ከሰብሳቢው ጋር በመመካከር የጠቅላላ ጉባኤውን እና የሽማግሌዎችን የስብሰባ አጀንዳ እና ሪፖርት ማዘጋጀት፤ ውሳኔዎችን ለሚመለከተው ማስተላለፍ፤ መፈጸማቸውን መከታተል፤'
      },
      {
        code: '26.1.4',
        text: 'የአጥቢያዪቱን የገንዘብ እና የንብረት ዝርዝር መረጃ እና ሰነዶች በአግባቡ መያዛቸውን ማረጋገጥ፣ መከታተል፤'
      },
      {
        code: '26.1.5',
        text: 'የአጥቢያዪቱን የገንዘብ እና የንብረት ወጪዎች በሽማግሌዎች ጉባኤ ውሳኔ መሰረት መፈጸማቸውን መከታተል፤'
      },
      {
        code: '26.1.6',
        text: 'በቤተ ክርስቲያኒቱ የሰው ሀብት አስተዳደር መመሪያ መሰረት የአጥቢያውን ሠራተኞች ቅጥር ማስፈጸም፤ ማስተዳደር እና ማሰናበት፤'
      },
      {
        code: '26.1.7',
        text: 'ከሰብሳቢው ጋር በመመካከር የአጥቢያዪቱ ጠቅላላ ጉባኤ የመረጠውን ኦዲተር ሥራውን በአግባቡ እንዲያከናውን ሁኔታዎችን ማመቻቸት፤'
      },
      {
        code: '26.1.8',
        text: 'ለኅብረቱ የሚላኩ ማንኛውንም ገቢዎች በገንዘብ አሰባሰብ፣ አያያዝ እና አጠቃቀም መመሪያ መሠረት በወቅቱ መላካቸውን መቆጣጠር፤'
      },
      {
        code: '26.1.9',
        text: 'የጠቅላላ ጉባኤውን እና የሽማግሌዎችን ስብሰባዎች ቃለ ጉባኤ መያዝ፤'
      },
      {
        code: '26.1.10',
        text: 'ከጠቅላላ ጉባኤ እና ከሽማግሌዎች ጉባኤ የሚሰጡትን ሌሎች ተግባራትን ማከናወን፡፡'
      }
    ]
  },
  spiritual_council: {
    unitId: 'spiritual_council',
    articleNumber: 'አንቀጽ ሃያ ሰባት (27)',
    pages: 'ገጽ 39–41',
    title: 'የአጥቢያ ቤተ ክርስቲያን የመንፈሳዊ ዘርፍ ኃላፊ ተጠሪነት፣ ኃላፊነት እና ተግባር',
    accountabilitySummary: 'ተጠሪነቱ ለሽማግሌዎች ጉባኤ ሰብሳቢ (27.1) · በሽማግሌዎች ጉባኤ አባል (22.1.2)',
    committeeSizeSummary: 'የወንጌል፣ የዲያቆናት፣ የሴቶች፣ የወጣቶች፣ የልጆች እና ልዩ ልዩ አገልግሎቶችን ያስተባብራል (ገጽ 27)',
    termLimitSummary: '1 የምርጫ ዙር 4 ዓመት · ለ2ኛ ዙር ከተመረጠ በኋላ 1 ዙር በማረፍ በድጋሚ ሊመረጥ ይችላል (27.2)',
    defaultNotes:
      'የአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ ተጠሪነቱ ለሽማግሌዎች ጉባኤ ሰብሳቢ ሆኖ (27.1) በስሩ ያሉትን የወንጌል፣ የዲያቆናት፣ የሴቶች፣ የወጣቶች፣ የልጆች እና ልዩ ልዩ መንፈሳዊ አገልግሎቶችን በኃላፊነት ይመራል። የምርጫ ዘመኑ 4 ዓመት ነው (27.2)።',
    mandates: [
      { code: '27.1.1', text: 'በአጥቢያዪቱ ደረጃ መንፈሳዊ አገልግሎቶችን በኃላፊነት መምራት፤' },
      {
        code: '27.1.2',
        text: 'የአጥቢያዪቱን የመንፈሳዊ አገልግሎቶች እንቅስቃሴ ዕቅድ እና መርኃ ግብር ማዘጋጀት፤ በአጥቢያዪቱ ሽማግሌዎች ጉባኤ ሲጸድቅ ተግባራዊነቱን መከታተል፤'
      },
      {
        code: '27.1.3',
        text: 'የአምልኮ ፕሮግራም፣ የጋብቻ ሥርዓት፣ ሕፃናትን ለጌታ የማስረከብ ሥርዓት፣ የጌታ እራት እና የለቅሶ ሥርዓቶችን ከሽማግሌዎች ጋር በመመካከር መፈጸም፤ ማስፈጸም፤'
      },
      {
        code: '27.1.4',
        text: 'የጥምቀት ሥርዓትን መከታተል፣ አዳዲስ አማኞችን ማስተማር፣ የቤተ ክርስቲያኒቱን መተዳደሪያ ደንብ፣ የእምነት አቋም፣ የሥርዓት መጽሐፍ እና ሌሎች ልዩ ልዩ መመሪያዎችን ግንዛቤ ማስጨበጥ፤'
      },
      {
        code: '27.1.5',
        text: 'የሰንበት ትምህርት፣ የሰፈር እና የአካባቢ ጸሎት ቡድኖችን፣ የመጽሐፍ ቅዱስ ጥናት ቡድኖችን ፕሮግራም እና ትምህርቶችን ማዘጋጀት፣ ወጥ በሆነ መንገድ እንዲካሄድ ማስተባበር፤'
      },
      {
        code: '27.1.6',
        text: 'የአጥቢያዪቱ የሰንበት ትምህርትን፣ እንዲሁም የመጽሐፍ ቅዱስ ትምህርት ቤቶች አገልግሎት ማስተባበር፤'
      },
      {
        code: '27.1.7',
        text: 'የመጽሐፍ ቅዱስ ትምህርት ቤት የመምህራን ምልመላ፣ ቅጥር እና ምደባ በሽማግሌዎች ጉባኤ ሲወሰን ተግባራዊ ማድረግ፤'
      },
      {
        code: '27.1.8',
        text: 'ምዕመናንን በማስተባበር በአካባቢ፣ ብሎም በአገር እና በዓለም አቀፍ ደረጃ የወንጌል ተልዕኮ እንዲፈጸም ማስተባበር፤'
      },
      {
        code: '27.1.9',
        text: 'የወንጌላውያን እና ሌሎች የመንፈሳዊ አገልግሎት ክፍሎችን ማስተባበር፣ ለሽማግሌዎች ጉባኤ ስለ አገልግሎቱ ሪፖርት ማቅረብ፤'
      },
      {
        code: '27.1.10',
        text: 'ለቤተ ክርስቲያኒቱ አባላት የጋብቻ ትምህርት፣ የምክር አገልግሎት እና ስልጠናዎችን በማዘጋጀት መስጠት፤'
      },
      {
        code: '27.1.11',
        text: 'የአጥቢያዪቱ ምዕመናንን ሕይወት ለማሳደግ መሰረታዊ የደቀ መዝሙርነት አገልግሎት ትምህርት በትክክል ስለ መሰጠቱ መከታተል፣ አጥቢያዪቱንም ከስህተት ትምህርቶች እንድትጠበቅ ማድረግ፤'
      },
      {
        code: '27.1.12',
        text: 'በቤተ ክርስቲያኒቱ የመጋብያን፣ የወንጌላተ ልዕኮ፣ የደቀ መዝሙርነት ትምህርት መመሪያ መሰረት ሌሎች ተመሳሳይ ተግባራትን ማከናወን፤'
      },
      {
        code: '27.1.13',
        text: 'ከሽማግሌዎች ጉባኤ ሰብሳቢ የሚሰጡትን ሌሎች ተመሳሳይ ሥራዎችን ማከናወን፤'
      },
      {
        code: '27.2',
        text: 'አንድ የምርጫ ዙር አራት ዓመት ሲሆን፣ ለሁለተኛ ዙር ከተመረጠ በኋላ አንድ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ሊመረጥ ይችላል፡፡'
      }
    ]
  },
  holistic_community: {
    unitId: 'holistic_community',
    articleNumber: 'አንቀጽ ሰላሳ አራት (34)',
    pages: 'ገጽ 49–50',
    title: 'የአጥቢያ ቤተ ክርስቲያን የማኅበረሰብ ሁለንተናዊ አገልግሎት ተጠሪነት፣ ኃላፊነት እና ተግባር',
    accountabilitySummary: 'ተጠሪነቱ ለምክትል ሰብሳቢ (አንቀጽ 34) · ሰብሳቢው ከሽማግሌዎች አንዱ (22.1.5)',
    committeeSizeSummary: 'የማኅበረሰብ ሁለንተናዊ አገልግሎት አስተባባሪ + የልማት ዘርፍ',
    termLimitSummary: 'በአንቀጽ 24.2 መሠረት የድምፅ አሰጣጥ ልዩ መስፈርት ከሽማግሌዎች ደንብ ጋር የተያያዘ ነው',
    defaultNotes:
      'የአጥቢያዪቱ የማኅበረሰብ ሁለንተናዊ አገልግሎት አስተባባሪ ያለው ሲሆን፣ ተጠሪነቱ ለምክትል ሰብሳቢ ሆኖ ዕቅድና በጀትን በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ ያቀርባል፣ የማኅበረሰብ ፕሮግራሞችን፣ የአቅም ግንባታ ሥልጠናን፣ ከመንግሥትና NGO ጋር ግንኙነትን እና የገቢ ማስገኛ መንገዶችን ያከናውናል።',
    mandates: [
      {
        code: '34.1',
        text: 'የአገልግሎቱን የሥራ እቅድ፣ በጀት እና መርኃ ግብር ማዘጋጀት፣ በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ ቀርቦ ሲጸድቅ ተግባራዊ መሆኑን መከታተል፤'
      },
      {
        code: '34.2',
        text: 'በአጥቢያዪቱ ደረጃ የሚካሄዱ ልዩ ልዩ የማኅበረሰብ አገልግሎት ሥራዎችን ማዘጋጀት፣ ለምክትል ሰብሳቢ በማቅረብ ተግባራዊ ማድረግና ሪፖርት ማቅረብ፤'
      },
      {
        code: '34.3',
        text: 'አጥቢያዪቱ ልትሳተፍባቸው ስለሚገባ የማኅበረሰብ አገልግሎቶች ጥናት ማድረግ፣ ሃሳብ ማቅረብ፣ ጉዳዩ በሽማግሌዎች ጉባኤ ሲፈቀድም ተግባራዊ ማድረግ፤'
      },
      {
        code: '34.4',
        text: 'አግባብ ካለው ክፍል ጋር በመተባበር በማሕበረሰብ ሁለንተናዊ አገልግሎት ተግባር ላይ ለተሰማሩ አገልጋዮች የአቅም ግንባታ ሥልጠና እንዲሰጥ ማድረግ፤'
      },
      {
        code: '34.5',
        text: 'ከምክትል ሰብሳቢ ጋር በመመካከር በዘርፉ ከመንግሥት እና መንግሥታዊ ካልሆኑ አካላት ጋር ግንኙነት ማድረግ፣ እንዲደረግም ማመቻቸት፤'
      },
      {
        code: '34.6',
        text: 'ለአገልግሎቱ የተለያዩ ገቢ ማስገኛ መንገዶችን መቀየስ፣ በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ ማቅረብ፣ እንዲተገበሩም ማመቻቸት፤'
      },
      {
        code: '34.7',
        text: 'ከምክትል ሰብሳቢ የሚሰጡ ሌሎች ተግባራትን ማከናወን፡፡'
      }
    ]
  },
  development: {
    unitId: 'development',
    articleNumber: 'አንቀጽ 34 (ንዑስ የማኅበረሰብ ልማት)',
    pages: 'ገጽ 27 · 49–50',
    title: 'የልማት ዘርፍ — በሁለንተናዊ የማሕበረሰብ አገልግሎት ስር የሚመራ የልማት ክፍል',
    accountabilitySummary: 'በሁለንተናዊ የማሕበረሰብ አገልግሎት ስር (ለምክትል ሰብሳቢ እና ለሽማግሌዎች ጉባኤ ተጠሪ)',
    defaultNotes:
      'የልማት ዘርፍ በገጽ 27 መዋቅር እና በአንቀጽ 34 መሠረት በሁለንተናዊ የማሕበረሰብ አገልግሎት ስር የገቢ ማስገኛ ፕሮጀክቶችን (34.6)፣ የአካባቢ ልማትንና የቤተ ክርስቲያን ግንባታን በበላይነት ይመራል።',
    mandates: [
      {
        code: '34.1',
        text: 'የልማት ዘርፉን የሥራ እቅድ፣ በጀት እና የፕሮጀክት መርኃ ግብር በማዘጋጀት በሁለንተናዊ ማሕበረሰብ አገልግሎትና በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ አቅርቦ ማስጸደቅ፤'
      },
      {
        code: '34.3',
        text: 'አጥቢያዪቱ ልትሳተፍባቸው ስለሚገባ የልማትና የማኅበረሰብ አገልግሎት ፕሮጀክቶች ጥናት ማድረግ እና ሃሳብ ማቅረብ፤'
      },
      {
        code: '34.5',
        text: 'ከመንግሥት እና መንግሥታዊ ካልሆኑ አካላት (NGOs) ጋር በልማት ዘርፉ የሚደረጉ ትብብሮችን በምክትል ሰብሳቢ በኩል ማመቻቸት፤'
      },
      {
        code: '34.6',
        text: 'ለአጥቢያይቱ አገልግሎት ዘላቂ ገቢ ማስገኛ የልማት ፕሮጀክቶችን መቀየስ፣ ማቅረብና መተግበር፡፡'
      }
    ]
  },
  deacons: {
    unitId: 'deacons',
    articleNumber: 'አንቀጽ ሰላሳ አምስት (35)',
    pages: 'ገጽ 51–52',
    title: 'የዲያቆናት አገልግሎት ተጠሪነት፣ ተግባር፣ የምርጫ ሥነ ሥርዓት እና የአገልግሎት ዘመን',
    accountabilitySummary: 'ተጠሪነቱ ለአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ (35)',
    committeeSizeSummary: 'የዲያቆናት አገልግሎት አስተባባሪ ኮሚቴ ከ 5 – 7 አባላት (35.2.1)',
    termLimitSummary: '1 የምርጫ ዙር 3 ዓመት · ለ2ኛ ዙር ከተመረጠ + 1 ዙር እረፍት በኋላ በድጋሚ ሊመረጥ ይችላል (35.2.4)',
    defaultNotes:
      'የአጥቢያዪቱ ዲያቆናት አገልግሎት ተጠሪነቱ ለመንፈሳዊ ዘርፍ ኃላፊ ሲሆን፣ ኮሚቴው ከ5–7 አባላት አሉት። ዕጩዎቹ በመንፈሳዊ ዘርፍ ኃላፊ ለሽማግሌዎች ጉባኤ ቀርበው ሲጸድቁ በጠቅላላ ጉባኤ ይመረጣሉ። የተሰበሰበውን መባና አሥራት በዕለቱ መዝግበው ለገንዘብ ያዥ በደረሰኝ ገቢ ያደርጋሉ።',
    mandates: [
      {
        code: '35.1.1',
        text: 'የእሁድ አምልኮ ፕሮግራም እንዲሁም መንፈሳዊ ፕሮግራሞች በጸጥታ እና በሥርዓት እንዲካሄዱ ሁኔታዎችን በማመቻቸት ማስተናገድ፤'
      },
      {
        code: '35.1.2',
        text: 'የመባ፣ የአሥራት፣ የበኩራት እንዲሁም ልዩ ልዩ የዓይነት እና የገንዘብ ስጦታዎች ገቢ መሰብሰብ፣ የተሰበሰበውንም ገቢ በዕለቱ በመመዝገብ ለአጥቢያዪቱ ገንዘብ ያዥ በደረሰኝ ገቢ ማድረግ፤'
      },
      {
        code: '35.1.3',
        text: 'ከአጥቢያዪቱ ሽማግሌዎች ጋር በመተባበር የጌታ እራት እና የጥምቀት ሥርዓት ዝግጅቶች እንዲፈጸሙ ሁኔታዎችን ማመቻቸት፤'
      },
      { code: '35.1.4', text: 'የመስተንግዶ አገልግሎት መስጠት፤' },
      { code: '35.1.5', text: 'የአጥቢያዪቱን ግቢ እና የአምልኮ አዳራሽ ውበት መጠበቅ፣ ማስጠበቅ፤' },
      {
        code: '35.1.6',
        text: 'በቤተ ክርስቲያኒቱ ሥርዓት መጽሐፍ ላይ የተዘረዘሩትን ሌሎችንም የዲያቆናት አገልግሎት ተግባራትን መፈጸም፤'
      },
      { code: '35.1.7', text: 'ሌሎች ከመንፈሳዊ ዘርፍ ኃላፊ የሚሰጠውን ተግባር ማከናወን፡፡' },
      {
        code: '35.2.1',
        text: 'የዲያቆናት አገልግሎት አስተባባሪ ኮሚቴ ከ 5 – 7 አባላት ይሆናል፤'
      },
      {
        code: '35.2.2',
        text: 'የኮሚቴው ዕጩ አባላት በመንፈሳዊ ዘርፍ ኃላፊ ለሽማግሌዎች ጉባኤ አቅርቦ በማጽደቅ በአጥቢያዪቱ ጠቅላላ ጉባኤ ቀርበው የሚመረጡ ይሆናል፤'
      },
      {
        code: '35.2.3',
        text: 'የኮሚቴው አባላት ከመንፈሳዊ ዘርፍ ኃላፊ ጋር በመሆን በተለያዩ የዲቁና አገልግሎት ክፍሎች የሚያገለግሉትን ሰዎች በመመልመል ለአገልግሎት ያሰማራሉ፤'
      },
      {
        code: '35.2.4',
        text: 'አንድ የምርጫ ዙር ሦስት ዓመት ሲሆን፣ ለሁለተኛ ዙር ከተመረጠ እና አንድ የምርጫ ዙር ከማንኛውም መዋቅር መሪነት በማረፍ በድጋሚ ሊመረጥ ይችላል፡፡'
      }
    ]
  },
  admin_finance: {
    unitId: 'admin_finance',
    articleNumber: 'አንቀጽ 36 (እና ከአንቀጽ 37 ኦዲተር ጋር ትብብር)',
    pages: 'ገጽ 52–54',
    title: 'የአጥቢያ ቤተ ክርስቲያን የሰው ኃብትና ንብረት አስተዳደርና ፋይናንስ (36)',
    accountabilitySummary: 'ተጠሪነቱ ለፀሐፊ (አንቀጽ 36) · ሂሣብና ንብረት በገለልተኛ ኦዲተር (አንቀጽ 37) ይመረመራል',
    committeeSizeSummary: 'የአስተዳደር፣ ሂሣብ ሹም፣ ገንዘብ ያዥ፣ ንብረት ክፍልና የሰው ኃብት (36)',
    termLimitSummary: 'ዓመታዊ የሂሣብ መዝጊያ ሰኔ 30 (37.1.3) · ከገለልተኛ ኦዲተር (2–3 አባላት) ጋር ይቀናጃል',
    defaultNotes:
      'በአንቀጽ 36 መሠረት የሰው ኃብትና ንብረት አስተዳደር እና የሂሣብ ሹም/ሠራተኛ ተጠሪነታቸው ለፀሐፊ ሆኖ ገንዘብ ያዥንና ሠራተኞችን ከዋናው ጽ/ቤት በሚሰጠው ሞዴል መሠረት ያስተዳድራሉ። ሁሉም የገንዘብ ገቢና ወጪ እና የንብረት ቆጠራ ሰኔ 30 ላይ ተዘግቶ ከጠቅላላ ጉባኤ በታች በሚገኘው ገለልተኛ ኦዲተር (አንቀጽ 37) ይመረመራል።',
    mandates: [
      {
        code: '36',
        text: 'የሰው ኃብትና ንብረት አስተዳደር፣ የሂሣብ ሹም/ሠራተኛ ተጠሪነቱ ለፀሐፊ ሆኖ፣ ገንዘብ ያዥ እንዲሁም ሌሎች የሥራ ዘርፍ ሠራተኞችን በተመለከተ ከዋናው ጽሕፈት ቤት በሚሰጠው ሞዴል መሠረት የሚዘጋጅ መመሪያ ያወጣል፣ ያስፈጽማል፡፡'
      },
      {
        code: '37.1',
        text: 'የአጥቢያዪቱ ኦዲተር ተጠሪነቱ ለጠቅላላ ጉባኤ ሲሆን፣ የሚከተሉትን ተግባራት ያከናውናል፦'
      },
      { code: '37.1.1', text: 'የአጥቢያዪቱ ሂሣብ ገቢ እና ወጪ መመርመር፤' },
      { code: '37.1.2', text: 'የአጥቢያዪቱን ንብረት ምዝገባ እና ቆጠራ መደረጉን ማረጋገጥ፤' },
      { code: '37.1.3', text: 'በየዓመቱ ሰኔ 30 ሂሣብ መዘጋቱን መከታተልና መቆጣጠር፤' },
      {
        code: '37.1.4',
        text: 'በዓመት አንድ ጊዜ የሂሳብ ምርመራ ውጤትና የንብረት ቆጠራ ሪፖርት ለአጥቢያዪቱ ጠቅላላ ጉባኤ ማቅረብ፤'
      },
      {
        code: '37.1.5',
        text: 'በአጥቢያዪቱ የመሪዎች ምርጫ ወቅት የገንዘብ እና የንብረት ርክክብ ማስፈጸም፤'
      },
      {
        code: '37.1.6',
        text: 'አጥቢያዪቱ በመቶኛ ለበላይ መዋቅሮች የተመደበባትን መዋጮ በትክክል ማስተላለፏን ማረጋገጥ፤'
      },
      {
        code: '37.2',
        text: 'የአጥቢያ ኦዲተር ገለልተኛ መሆኑ የተረጋገጠ በሽማግሌዎች አስመራጭነት በአጥቢያዪቱ ጠቅላላ ጉባኤ የሚመረጥ ይሆናል፤'
      },
      {
        code: '37.3',
        text: 'የአጥቢያ ኦዲተር የአገልግሎት ዘመን ለሦስት ዓመት ይሆናል፡፡ አስፈላጊ ሆኖ ሲገኝ ለሁለተኛ ጊዜ ሊመረጥ ይችላል፤'
      },
      { code: '37.4', text: 'የኦዲተር ኮሚቴ ብዛት ከ 2 እስከ 3 ይሆናል፤' },
      {
        code: '37.5',
        text: 'ለጠቅላላ ጉባኤ የቀረበውን የኦዲት ሪፖርት ለቀጣይ መዋቅር ይልካል፡፡'
      }
    ]
  },
  evangelism: {
    unitId: 'evangelism',
    articleNumber: 'ገጽ 27 · አንቀጽ 20.6, 23.1.4–23.1.5, 27.1.8–27.1.9',
    pages: 'ገጽ 27, 29, 32, 40',
    title: 'የወንጌል አገልግሎት — በመንፈሳዊ ዘርፍ ስር የሚመራ የወንጌልና የሚሲዮናውያን ዘርፍ',
    accountabilitySummary: 'ተጠሪነቱ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ (ገጽ 27 · 27.1.8–27.1.9)',
    defaultNotes:
      'የወንጌል አገልግሎት በገጽ 27 መዋቅር በቀጥታ በመንፈሳዊ ዘርፍ ኃላፊ ስር የሚገኝ ዋና ዘርፍ ሲሆን አዳዲስ አማኞችን የመቀበልና የማጥመቅ (20.6)፣ ወንጌልን የማስፋፋትና ቤተ ክርስቲያናትን የመትከል (23.1.4) እንዲሁም ሚሲዮናውያንን የማሰማራትና ለኅብረቱ መረጃ የማቅረብ (23.1.5, 27.1.8) ተግባራትን ያከናውናል።',
    mandates: [
      {
        code: '20.6',
        text: 'አዳዲስ አማኞችን በመቀበል፣ በማስተማር፣ በማጥመቅና በአባልነት በመመዝገብ የቤተ ክርስቲያኒቱን አባላት ቁጥር ማሳደግ፤'
      },
      { code: '23.1.4', text: 'ምዕመናንን በማስተባበር ወንጌልን ማስፋፋት፣ ቤተ ክርስቲያናትን መትከል፤' },
      {
        code: '23.1.5',
        text: 'አጥቢያይቱ በራሷና ከኅብረቱ ጋር በመተባበር ሚሲዮናውያንን ማሰማራት፤ መረጃ ለኅብረቱ ማቅረብ፤'
      },
      {
        code: '27.1.4',
        text: 'የጥምቀት ሥርዓትን መከታተል፣ አዳዲስ አማኞችን ማስተማር እና የእምነት አቋምን ግንዛቤ ማስጨበጥ፤'
      },
      {
        code: '27.1.8',
        text: 'ምዕመናንን በማስተባበር በአካባቢ፣ ብሎም በአገር እና በዓለም አቀፍ ደረጃ የወንጌል ተልዕኮ እንዲፈጸም ማስተባበር፤'
      },
      {
        code: '27.1.9',
        text: 'የወንጌላውያን እና ሌሎች የመንፈሳዊ አገልግሎት ክፍሎችን ማስተባበር፣ ለሽማግሌዎች ጉባኤ ስለ አገልግሎቱ ሪፖርት ማቅረብ፤'
      }
    ]
  },
  bible_school: {
    unitId: 'bible_school',
    articleNumber: 'ገጽ 27 · አንቀጽ 23.1.6, 27.1.6–27.1.7, 27.1.11',
    pages: 'ገጽ 27, 32, 40',
    title: 'የመጽሐፍ ቅዱስ ትምህርት ቤት — ልዩ ልዩ አገልግሎቶች (ሥነ-መለኮት ትምህርት)',
    accountabilitySummary: 'ተጠሪነቱ ለአጥቢያ መንፈሳዊ ዘርፍ ኃላፊ (27.1.6–27.1.7) · በሽማግሌዎች ጉባኤ የሚቋቋም (23.1.6)',
    defaultNotes:
      'የመጽሐፍ ቅዱስ ትምህርት ቤት በቤተ ክርስቲያኒቱ ሥነ-መለኮት ትምህርት መመሪያ መሠረት የሚቋቋም (23.1.6) እና በመንፈሳዊ ዘርፍ ኃላፊ የሚስተባበር (27.1.6–27.1.7) አገልግሎት ነው።',
    mandates: [
      {
        code: '23.1.6',
        text: 'የመጽሐፍ ቅዱስ ትምህርት ቤቶችን በቤተ ክርስቲያኒቱ ሥነ-መለኮት ትምህርት መመሪያ መሰረት ማቋቋም፤'
      },
      {
        code: '27.1.6',
        text: 'የአጥቢያዪቱ የሰንበት ትምህርትን፣ እንዲሁም የመጽሐፍ ቅዱስ ትምህርት ቤቶች አገልግሎት ማስተባበር፤'
      },
      {
        code: '27.1.7',
        text: 'የመጽሐፍ ቅዱስ ትምህርት ቤት የመምህራን ምልመላ፣ ቅጥር እና ምደባ በሽማግሌዎች ጉባኤ ሲወሰን ተግባራዊ ማድረግ፤'
      },
      {
        code: '27.1.11',
        text: 'መሰረታዊ የደቀ መዝሙርነት አገልግሎት ትምህርት በትክክል ስለ መሰጠቱ መከታተል እና አጥቢያይቱን ከስህተት ትምህርቶች መጠበቅ፤'
      }
    ]
  },
  rehoboth_school: {
    unitId: 'rehoboth_school',
    articleNumber: 'ገጽ 27 · አንቀጽ 23.1.6, 20.7',
    pages: 'ገጽ 27, 29, 32',
    title: 'የርኆቦት መጀመሪያና መካከለኛ ትምህርት ቤት (የቀለም ትምህርት ቤት)',
    accountabilitySummary: 'በአጥቢያ ሽማግሌዎች ጉባኤ የበላይ አመራር (23.1.6, 20.7) እና በመንግሥት ፖሊሲ መሠረት የሚመራ',
    defaultNotes:
      'የርኆቦት ትምህርት ቤት በአንቀጽ 23.1.6 መሠረት በቤተ ክርስቲያኒቱ መተዳደሪያ ደንብና በመንግሥት የትምህርት ፖሊሲ መሠረት ተቋቁሞ የሚመራ አገልግሎት ነው።',
    mandates: [
      {
        code: '23.1.6',
        text: 'የቀለም እና የሙያ ትምህርት ቤቶችን በመንግሥት ፖሊሲ መሠረት ማቋቋምና ማስተዳደር፤'
      },
      {
        code: '20.7',
        text: 'በቤተ ክርስቲያኒቱ ውስጥ የሚከናወኑ ልዩ ልዩ አገልግሎቶችን በበላይነት መምራትና ማስተባበር፤'
      },
      {
        code: '23.1.2',
        text: 'ዓመታዊ ዕቅድና በጀት አዘጋጅቶ ለሽማግሌዎችና ለጠቅላላ ጉባኤ ማቅረብ እና አፈጻጸሙን ሪፖርት ማድረግ፤'
      }
    ]
  },
  chapels_dept: {
    unitId: 'chapels_dept',
    articleNumber: 'ገጽ 27 · አንቀጽ 23.1.4, 23.1.22, 27.1.1, 27.1.9',
    pages: 'ገጽ 27, 32, 34, 40',
    title: 'ቻፕሎች — በመንፈሳዊ ዘርፍ ስር ያሉ የአጥቢያ ህብረት/ቻፕል አገልግሎቶች',
    accountabilitySummary: 'ተጠሪነቱ ለመንፈሳዊ ዘርፍ ኃላፊ (27.1.1, 27.1.9)',
    defaultNotes:
      '10ሩ ቻፕሎች በመንፈሳዊ ዘርፍ ኃላፊ (አንቀጽ 27) ስር በወንጌል ማስፋፋት፣ በጸሎትና መጽሐፍ ቅዱስ ጥናት ቡድኖች (27.1.5) እንዲሁም በሽማግሌዎች ጉባኤ ምደባ (23.1.8, 23.1.22) ይመራሉ።',
    mandates: [
      {
        code: '27.1.5',
        text: 'የሰንበት ትምህርት፣ የሰፈር እና የአካባቢ ጸሎት ቡድኖችን፣ የመጽሐፍ ቅዱስ ጥናት ቡድኖችን ፕሮግራም እና ትምህርቶችን ወጥ በሆነ መንገድ ማስተባበር፤'
      },
      {
        code: '27.1.9',
        text: 'የወንጌላውያን እና ሌሎች የመንፈሳዊ አገልግሎት ክፍሎችን ማስተባበር፣ ለሽማግሌዎች ጉባኤ ስለ አገልግሎቱ ሪፖርት ማቅረብ፤'
      },
      {
        code: '23.1.22',
        text: 'አባላቱ እንደየ ስጦታቸው እና ብቃታቸው በተለያዩ የአጥቢያዪቱ የአገልግሎት ዘርፎች በተጠሪነት ተመድበው እንዲያገለግሉ ማድረግ፤'
      }
    ]
  },
  love_compassion: {
    unitId: 'love_compassion',
    articleNumber: 'ገጽ 27 · አንቀጽ 20.7, 23.1.19, 27.1.1',
    pages: 'ገጽ 27, 29, 34, 39',
    title: 'ፍቅርና ርኅራሄ አገልግሎት (ልዩ ልዩ አገልግሎቶች)',
    accountabilitySummary: 'ተጠሪነቱ ለመንፈሳዊ ዘርፍ ኃላፊ (ገጽ 27 · 27.1.1)',
    defaultNotes:
      'የፍቅርና ርኅራሄ አገልግሎት በገጽ 27 ልዩ ልዩ አገልግሎቶች ስር ለተቸገሩ፣ ቋሚና ጊዜያዊ ተረጂዎች ድጋፍና የጉብኝት/ማጽናናት አገልግሎት ይሰጣል።',
    mandates: [
      { code: '20.7', text: 'በቤተ ክርስቲያኒቱ ውስጥ የሚከናወኑ ልዩ ልዩ አገልግሎቶችን በበላይነት መምራትና ማስተባበር፤' },
      { code: '23.1.19', text: 'የጉብኝት፣ የምክር፣ የጸሎት እና የማስታረቅ አገልግሎቶችን መፈጸም፤ ማስፈጸም፤' },
      { code: '27.1.1', text: 'በአጥቢያዪቱ ደረጃ መንፈሳዊ አገልግሎቶችን በኃላፊነት መምራትና ማስተባበር፤' }
    ]
  },
  men_fellowship: {
    unitId: 'men_fellowship',
    articleNumber: 'ገጽ 27 · አንቀጽ 20.7, 23.1.22, 27.1.1',
    pages: 'ገጽ 27, 29, 34, 39',
    title: 'የወንዶች መተሳሰብ ዘርፍ (ልዩ ልዩ አገልግሎቶች)',
    accountabilitySummary: 'ተጠሪነቱ ለመንፈሳዊ ዘርፍ ኃላፊ (ገጽ 27 · 27.1.1)',
    defaultNotes: 'በገጽ 27 መዋቅር በልዩ ልዩ አገልግሎቶች ስር የሚመራ የወንዶች መተሳሰብና የጉብኝት ህብረት።',
    mandates: [
      { code: '20.7', text: 'በቤተ ክርስቲያኒቱ ውስጥ የሚከናወኑ ልዩ ልዩ አገልግሎቶችን በበላይነት መምራትና ማስተባበር፤' },
      { code: '23.1.19', text: 'የጉብኝት፣ የምክር፣ የጸሎት እና የማስታረቅ አገልግሎቶችን መፈጸም፤' },
      { code: '23.1.22', text: 'አባላቱ እንደየ ስጦታቸው እና ብቃታቸው በአገልግሎት ዘርፎች እንዲያገለግሉ ማድረግ፤' }
    ]
  },
  women_fellowship: {
    unitId: 'women_fellowship',
    articleNumber: 'ገጽ 27 · አንቀጽ 20.7, 23.1.22, 27.1.1',
    pages: 'ገጽ 27, 29, 34, 39',
    title: 'የሴቶች መተሳሰብ ዘርፍ (ልዩ ልዩ አገልግሎቶች)',
    accountabilitySummary: 'ተጠሪነቱ ለመንፈሳዊ ዘርፍ ኃላፊ (ገጽ 27 · 27.1.1)',
    defaultNotes: 'በገጽ 27 መዋቅር በልዩ ልዩ አገልግሎቶች ስር የሚመራ የባለትዳር ሴቶች መተሳሰብና የጉብኝት ህብረት።',
    mandates: [
      { code: '20.7', text: 'በቤተ ክርስቲያኒቱ ውስጥ የሚከናወኑ ልዩ ልዩ አገልግሎቶችን በበላይነት መምራትና ማስተባበር፤' },
      { code: '23.1.19', text: 'የጉብኝት፣ የምክር፣ የጸሎት እና የማስታረቅ አገልግሎቶችን መፈጸም፤' },
      { code: '23.1.22', text: 'አባላቱ እንደየ ስጦታቸው እና ብቃታቸው በአገልግሎት ዘርፎች እንዲያገለግሉ ማድረግ፤' }
    ]
  },
  youth_children_dev_et1004: {
    unitId: 'youth_children_dev_et1004',
    articleNumber: 'ገጽ 27 · አንቀጽ 20.7, 23.1.14, 34.4–34.5',
    pages: 'ገጽ 27, 33, 50',
    title: 'የወጣቶች እና የልጆች ልማት ኢት 1004 (ልዩ ልዩ አገልግሎቶች)',
    accountabilitySummary: 'በአጥቢያ ቤተ ክርስቲያን ሽማግሌዎችና መንፈሳዊ ዘርፍ ኃላፊ ክትትል የሚመራ ልዩ ልዩ አገልግሎት',
    defaultNotes:
      'የወጣቶች እና የልጆች ልማት (ኢት 1004) በገጽ 27 መዋቅር እና በአንቀጽ 23.1.14 / 34.5 መሠረት ከመንግሥታዊና መንግሥታዊ ካልሆኑ አጋሮች ጋር በመተባበር የሕፃናትና የወጣቶችን ሁለንተናዊ ዕድገት ያገለግላል።',
    mandates: [
      { code: '20.7', text: 'በቤተ ክርስቲያኒቱ ውስጥ የሚከናወኑ ልዩ ልዩ አገልግሎቶችን በበላይነት መምራትና ማስተባበር፤' },
      { code: '23.1.14', text: 'መንግሥታዊ ካልሆኑ ድርጅቶች እና አጋር አካላት ጋር በቤተ ክርስቲያኒቱ መተዳደሪያ ደንብና መመሪያ መሰረት ግንኙነት ማድረግ፤' },
      { code: '23.1.3', text: 'የዕቅድ አፈጻጸምና የሂሣብ ሪፖርት በወቅቱ ለአጥቢያይቱ መሪዎችና ለሽማግሌዎች ጉባኤ ማቅረብ፤' }
    ]
  }
};

export const DEFAULT_OFFICE_PLANS: AnnualPlanItem[] = [
  {
    id: 961001,
    task: 'ከየአገልግሎት ክፍሎችና ዘርፎች የሚቀርበውን ዓመታዊ ዕቅድ፣ ሥራ እና በጀት ከሰብሳቢው ጋር ማዘጋጀትና ማስጸደቅ (26.1.2)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጸሐፊና ሰብሳቢ'
  },
  {
    id: 961002,
    task: 'የጠቅላላ ጉባኤውን እና የሽማግሌዎችን የስብሰባ አጀንዳ፣ ቃለ ጉባኤ እና ሪፖርት ማዘጋጀትና ማስተላለፍ (26.1.3, 26.1.9)',
    unit: 'በቁጥር',
    yearPlan: 54,
    q1Plan: 13,
    q2Plan: 14,
    q3Plan: 13,
    q4Plan: 14,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የአጥቢያ ጸሐፊ'
  },
  {
    id: 961003,
    task: 'የአጥቢያዪቱን የገንዘብ እና የንብረት ዝርዝር መረጃ፣ ሰነዶች እና ወጪዎች በውሳኔ መሠረት መከታተል (26.1.4–26.1.5)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጸሐፊና አስተዳደርና ፋይናንስ'
  },
  {
    id: 961004,
    task: 'በሰው ሀብት አስተዳደር መመሪያ መሰረት የአጥቢያውን ሠራተኞች ቅጥር፣ አስተዳደርና ስንብት ማስፈጸም (26.1.6)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጸሐፊና የሰው ኃብት'
  },
  {
    id: 961005,
    task: 'በጠቅላላ ጉባኤ የተመረጠው ኦዲተር ሥራውን በአግባቡ እንዲያከናውን ሁኔታዎችን ማመቻቸት (26.1.7)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጸሐፊና ሰብሳቢ'
  },
  {
    id: 961006,
    task: 'ለኅብረቱ የሚላኩ ገቢዎች በወቅቱ መላካቸውን መቆጣጠር (26.1.8)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጸሐፊና ፋይናንስ'
  }
];

export const DEFAULT_YOUTH_MINISTRY_PLANS: AnnualPlanItem[] = [
  {
    id: 962001,
    task: 'የወጣቶች አገልግሎት የሥራ እቅድ፣ በጀት እና መርኃ ግብር ማዘጋጀትና ሲጸድቅ ተግባራዊነቱን መከታተል (31.1.1)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የሥራ አስፈጻሚ ኮሚቴና አስተባባሪ'
  },
  {
    id: 962002,
    task: 'የወጣቶች አገልግሎትን በማደራጀት፣ በማዋቀርና በማስተባበር መሪዎችን ማስመረጥ (31.1.2)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 1,
    q4Plan: 0,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሰብሳቢና ሥራ አስፈጻሚ ኮሚቴ'
  },
  {
    id: 962003,
    task: 'ከመንፈሳዊ ዘርፍ ኃላፊ ጋር በመመካከር የወጣቶችን የደቀ መዝሙርነት ሕይወት አቋም ለማጠናከር መጽሐፍ ቅዱሳዊ ትምህርቶችን መስጠት (31.1.3)',
    unit: 'በቁጥር',
    yearPlan: 24,
    q1Plan: 6,
    q2Plan: 6,
    q3Plan: 6,
    q4Plan: 6,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'አስተባባሪና መንፈሳዊ ዘርፍ'
  },
  {
    id: 962004,
    task: 'የተከናወኑ ሥራዎችን በመሰብሰብና በማጠናቀር ለመንፈሳዊ ዘርፍ ኃላፊና ለቀጣይ የወጣቶች እርከን ሪፖርት ማድረግ (31.1.4)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሰብሳቢ፣ ጸሐፊና አስተባባሪ'
  },
  {
    id: 962005,
    task: 'ወጣቶች ልዩ ልዩ ክህሎት የሚያገኙበትን መንገድ ማፈላለግና ማመቻቸት (31.1.5)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የሥራ አስፈጻሚ ኮሚቴ'
  },
  {
    id: 962006,
    task: 'ወጣቶች ከአጥቢያ መሪዎች ጋር ያላቸውን ጤናማ ግንኙነት እንዲያዳብሩና በመደጋገፍ እንዲያገለግሉ ማዘጋጀት (31.1.6)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የወጣቶች ኮሚቴና አስተባባሪ'
  },
  {
    id: 962007,
    task: 'በአጥቢያዪቱ የመሪዎች ጉባኤ ላይ በሰብሳቢው አማካይነት በውሳኔ ሰጪነት መሳተፍ (31.1.7)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የወጣቶች አገልግሎት ሰብሳቢ'
  }
];

export const DEFAULT_HOLISTIC_COMMUNITY_PLANS: AnnualPlanItem[] = [
  {
    id: 963001,
    task: 'የማኅበረሰብ ሁለንተናዊ አገልግሎት የሥራ እቅድ፣ በጀትና መርኃ ግብር በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ ማቅረብ (34.1)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'አስተባባሪና ምክትል ሰብሳቢ'
  },
  {
    id: 963002,
    task: 'የማኅበረሰብ አገልግሎት ሥራዎችን ማዘጋጀት፣ ተግባራዊ ማድረግ እና ለምክትል ሰብሳቢ ሪፖርት ማቅረብ (34.2)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የማኅበረሰብ አገልግሎት አስተባባሪ'
  },
  {
    id: 963003,
    task: 'አጥቢያዪቱ ልትሳተፍባቸው የሚገባ የማኅበረሰብ አገልግሎቶች ጥናት ማድረግና ሃሳብ ማቅረብ (34.3)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 1,
    q4Plan: 0,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የማኅበረሰብ አገልግሎት ቡድን'
  },
  {
    id: 963004,
    task: 'በማሕበረሰብ ሁለንተናዊ አገልግሎት ለተሰማሩ አገልጋዮች የአቅም ግንባታ ሥልጠና እንዲሰጥ ማድረግ (34.4)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'አስተባባሪና ሥልጠና ክፍል'
  },
  {
    id: 963005,
    task: 'ከምክትል ሰብሳቢ ጋር በመመካከር ከመንግሥት እና መንግሥታዊ ካልሆኑ አካላት ጋር ግንኙነት ማድረግ (34.5)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ምክትል ሰብሳቢና አስተባባሪ'
  },
  {
    id: 963006,
    task: 'ለአገልግሎቱ የተለያዩ ገቢ ማስገኛ መንገዶችን መቀየስና በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ ማቅረብ (34.6)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 1,
    q4Plan: 0,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'አስተባባሪና ልማት ዘርፍ'
  }
];

export const DEFAULT_DEACONS_PLANS: AnnualPlanItem[] = [
  {
    id: 964001,
    task: 'የእሁድ አምልኮ እና መንፈሳዊ ፕሮግራሞች በጸጥታና በሥርዓት እንዲካሄዱ ማስተናገድ (35.1.1)',
    unit: 'በቁጥር',
    yearPlan: 52,
    q1Plan: 13,
    q2Plan: 13,
    q3Plan: 13,
    q4Plan: 13,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የዲያቆናት ኮሚቴ'
  },
  {
    id: 964002,
    task: 'የመባ፣ አሥራት፣ በኩራትና ስጦታ ገቢ መሰብሰብ እና በዕለቱ መዝግቦ ለገንዘብ ያዥ በደረሰኝ ገቢ ማድረግ (35.1.2)',
    unit: 'በቁጥር',
    yearPlan: 52,
    q1Plan: 13,
    q2Plan: 13,
    q3Plan: 13,
    q4Plan: 13,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የዲያቆናት ገቢ ሰብሳቢ'
  },
  {
    id: 964003,
    task: 'ከሽማግሌዎች ጋር በመተባበር የጌታ እራት እና የጥምቀት ሥርዓት ዝግጅቶችን ማመቻቸት (35.1.3)',
    unit: 'በቁጥር',
    yearPlan: 14,
    q1Plan: 3,
    q2Plan: 4,
    q3Plan: 3,
    q4Plan: 4,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የዲያቆናት ኮሚቴ'
  },
  {
    id: 964004,
    task: 'የመስተንግዶ አገልግሎት መስጠት እና የአጥቢያዪቱን ግቢና አምልኮ አዳራሽ ውበት መጠበቅ (35.1.4–35.1.5)',
    unit: 'በቁጥር',
    yearPlan: 52,
    q1Plan: 13,
    q2Plan: 13,
    q3Plan: 13,
    q4Plan: 13,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የመስተንግዶና ግቢ ውበት ክፍል'
  },
  {
    id: 964005,
    task: 'በዲቁና አገልግሎት ክፍሎች የሚያገለግሉ አባላትን ከመንፈሳዊ ዘርፍ ኃላፊ ጋር መመልመልና ማሰማራት (35.2.3)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 1,
    q4Plan: 0,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የዲያቆናት ኮሚቴ (5–7 አባላት)'
  }
];

export const DEFAULT_ADMIN_FINANCE_PLANS: AnnualPlanItem[] = [
  {
    id: 965001,
    task: 'የአጥቢያዪቱን ሂሣብ ገቢ እና ወጪ በወርሃዊ ሪፖርት መዝግቦ ማዘጋጀትና ለኦዲተር ማቅረብ (36, 37.1.1)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ሂሳብ ሹምና ገንዘብ ያዥ'
  },
  {
    id: 965002,
    task: 'የአጥቢያዪቱን ቋሚና አላቂ ንብረት ምዝገባና ዓመታዊ ቆጠራ ማካሄድ (25.1.5, 36, 37.1.2)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የንብረት ክፍልና ቆጠራ ኮሚቴ'
  },
  {
    id: 965003,
    task: 'በየዓመቱ ሰኔ 30 የዓመቱን የሂሣብ መዝጋት ማከናወንና በኦዲተር (2–3 አባላት) ማስመርመር (37.1.3–37.1.4)',
    unit: 'በዙር',
    yearPlan: 1,
    q1Plan: 0,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ፋይናንስ እና የአጥቢያ ኦዲተር'
  },
  {
    id: 965004,
    task: 'ለበላይ መዋቅሮች (ኅብረት፣ ቀጠናና ዋና ጽ/ቤት) የተመደበውን መዋጮ በመቶኛ በወቅቱ ማስተላለፍና ማረጋገጥ (23.1.23, 37.1.6)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ገንዘብ ያዥ፣ ጸሐፊና ኦዲተር'
  },
  {
    id: 965005,
    task: 'የሰው ኃብት መመሪያና የአገልጋዮች ደመወዝ/ጡሬታ አስተዳደርን ከዋናው ጽ/ቤት ሞዴል መሠረት ማስፈጸም (36)',
    unit: 'በቁጥር',
    yearPlan: 12,
    q1Plan: 3,
    q2Plan: 3,
    q3Plan: 3,
    q4Plan: 3,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'የሰው ኃብትና ሂሳብ ክፍል'
  }
];

export const DEFAULT_GENERAL_ASSEMBLY_PLANS: AnnualPlanItem[] = [
  {
    id: 966001,
    task: 'በየ6 ወሩ መደበኛ የአባላት ጠቅላላ ጉባኤ መጥራት (ከ15 ቀን በፊት በማሳወቅ እና ከ50%+1 ምልዓተ ጉባኤ በማሟላት — 21.2, 21.3, 21.6)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጠቅላላ ጉባኤ፣ ሰብሳቢና ጸሐፊ'
  },
  {
    id: 966002,
    task: 'በሽማግሌዎች ጉባኤ ተዘጋጅቶ የቀረበውን የአጥቢያዪቱን ዓመታዊ ዕቅድና በጀት መገምገምና ማጸደቅ (20.3)',
    unit: 'በዙር',
    yearPlan: 1,
    q1Plan: 1,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 0,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጠቅላላ ጉባኤ'
  },
  {
    id: 966003,
    task: 'በየስድስት ወሩ የዕቅድና በጀት አፈጻጸም ሪፖርት መገምገም እና ውሳኔ መስጠት (20.4)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጠቅላላ ጉባኤ'
  },
  {
    id: 966004,
    task: 'ከገለልተኛ ኦዲተር የሚቀርበውን ዓመታዊ የሂሣብ ምርመራና የንብረት ቆጠራ ሪፖርት መቀበልና ማጽደቅ (20.5, 37.1.4)',
    unit: 'በዙር',
    yearPlan: 1,
    q1Plan: 0,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጠቅላላ ጉባኤና ኦዲተር'
  },
  {
    id: 966005,
    task: 'የሽማግሌዎች፣ የአገልግሎት ኮሚቴዎችን እና የገለልተኛ ኦዲተር ኮሚቴ (2–3 አባላት) ምርጫ ማካሄድና ማጽደቅ (20.8, 37.2)',
    unit: 'በዙር',
    yearPlan: 1,
    q1Plan: 0,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ጠቅላላ ጉባኤና አስመራጭ ኮሚቴ'
  }
];

export const DEFAULT_AUDITOR_PLANS: AnnualPlanItem[] = [
  {
    id: 967001,
    task: 'የአጥቢያዪቱን ገቢ እና ወጪ ሂሣብ ደረሰኞችና መዝገቦች በሩብ ዓመት መመርመርና ማረጋገጥ (37.1.1)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ገለልተኛ የኦዲተር ኮሚቴ (2–3 አባላት)'
  },
  {
    id: 967002,
    task: 'የአጥቢያዪቱን ቋሚና አላቂ ንብረት ምዝገባና ቆጠራ በአግባቡ መከናወኑን ማረጋገጥ (37.1.2)',
    unit: 'በዙር',
    yearPlan: 2,
    q1Plan: 0,
    q2Plan: 1,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ኦዲተር ኮሚቴና የንብረት ቆጠራ ክፍል'
  },
  {
    id: 967003,
    task: 'በየዓመቱ ሰኔ 30 የአጥቢያዪቱ ሂሣብ መዘጋቱን መከታተልና መቆጣጠር (37.1.3)',
    unit: 'በዙር',
    yearPlan: 1,
    q1Plan: 0,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ኦዲተር ኮሚቴ'
  },
  {
    id: 967004,
    task: 'ለበላይ መዋቅሮች (ኅብረት፣ ቀጠናና ዋና ጽ/ቤት) በመቶኛ የተመደበው መዋጮ በትክክል መተላለፉን ማረጋገጥ (37.1.6)',
    unit: 'በዙር',
    yearPlan: 4,
    q1Plan: 1,
    q2Plan: 1,
    q3Plan: 1,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ኦዲተር ኮሚቴ'
  },
  {
    id: 967005,
    task: 'ዓመታዊ የሂሣብ ምርመራ ውጤትና የንብረት ቆጠራ ሪፖርት ለጠቅላላ ጉባኤ ማቅረብ እና ለቀጣይ መዋቅር መላክ (37.1.4, 37.5)',
    unit: 'በዙር',
    yearPlan: 1,
    q1Plan: 0,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ዋና ኦዲተር'
  },
  {
    id: 967006,
    task: 'በአጥቢያዪቱ የመሪዎች ምርጫ ወቅት የገንዘብ እና የንብረት ርክክብ በትክክል ማስፈጸም (37.1.5)',
    unit: 'በዙር',
    yearPlan: 1,
    q1Plan: 0,
    q2Plan: 0,
    q3Plan: 0,
    q4Plan: 1,
    q1Done: 0,
    q2Done: 0,
    q3Done: 0,
    q4Done: 0,
    role: 'ኦዲተር ኮሚቴ'
  }
];

export const UNIT_DEFAULT_PLANS_BY_ID: Partial<Record<OrgUnitId, AnnualPlanItem[]>> = {
  general_assembly: DEFAULT_GENERAL_ASSEMBLY_PLANS,
  auditor: DEFAULT_AUDITOR_PLANS,
  office: DEFAULT_OFFICE_PLANS,
  youth_ministry: DEFAULT_YOUTH_MINISTRY_PLANS,
  holistic_community: DEFAULT_HOLISTIC_COMMUNITY_PLANS,
  deacons: DEFAULT_DEACONS_PLANS,
  admin_finance: DEFAULT_ADMIN_FINANCE_PLANS
};

export const createEmptyDepartmentWorkspaceData = (): DepartmentWorkspaceData => ({
  members: [],
  activities: [],
  finances: [],
  plans: [],
  leaders: [],
  chapelLeaders: [],
  historicalLeaders: [],
  spiritualMovements: [],
  hrRecords: [],
  assetRecords: [],
  chapelPlans: {},
  youthChoirGroups: [...DEFAULT_YOUTH_CHOIR_GROUPS],
  youthChoirMembers: [],
  youthWorshipLeaders: [],
  youthDiscipleshipGroups: [...DEFAULT_YOUTH_DISCIPLESHIP_GROUPS],
  youthDiscipleshipMembers: [],
  youthCoordinatorNotes: '',
  beneficiaryRecords: [],
  missionaryRecords: [],
  missionaryReports: [],
  evangelismPaymentRecords: [],
  childrenEvangelismRecords: [],
  childrenCompassionRecords: []
});

export const createDefaultBibleSchoolWorkspaceData = (): DepartmentWorkspaceData => ({
  ...createEmptyDepartmentWorkspaceData(),
  bibleSchoolCourses: DEFAULT_BIBLE_SCHOOL_COURSES.map((c) => ({ ...c })),
  bibleSchoolTeachers: DEFAULT_BIBLE_SCHOOL_TEACHERS.map((bt) => ({ ...bt })),
  unitCharterNotes: UNIT_BYLAWS_CHARTERS.bible_school?.defaultNotes,
  bibleSchoolCourses2019Seeded: true,
  bibleSchoolTeachers2019Seeded: true
});

export const getOrgUnitById = (id: OrgUnitId | string | null | undefined): OrgUnitDefinition | undefined => {
  if (!id) return undefined;
  return CHURCH_ORG_UNITS.find((u) => u.id === id);
};

export const getOrgUnitChildren = (parentId: OrgUnitId): OrgUnitDefinition[] =>
  CHURCH_ORG_UNITS.filter((u) => u.parentId === parentId);

export const getOrgUnitBreadcrumb = (unitId: OrgUnitId): OrgUnitDefinition[] => {
  const path: OrgUnitDefinition[] = [];
  let cursor = getOrgUnitById(unitId);
  while (cursor) {
    path.unshift(cursor);
    cursor = cursor.parentId ? getOrgUnitById(cursor.parentId) : undefined;
  }
  return path;
};

export const isUnderSpiritualCouncil = (unitId: OrgUnitId): boolean => {
  const u = getOrgUnitById(unitId);
  if (!u) return false;
  return u.parentId === 'spiritual_council';
};

export interface OrgUnitColorTheme {
  surfaceBg: string;
  surfaceBorder: string;
  surfaceHover: string;
  iconBg: string;
  iconText: string;
  buttonBg: string;
  buttonHover: string;
  loginHeaderBg: string;
  ringClass: string;
  subtleText: string;
}

export const ORG_UNIT_THEMES: Record<OrgUnitId, OrgUnitColorTheme> = {
  general_assembly: {
    surfaceBg: 'bg-gradient-to-r from-indigo-50 via-amber-50/70 to-white',
    surfaceBorder: 'border-indigo-300',
    surfaceHover: 'hover:border-amber-400',
    iconBg: 'bg-indigo-900',
    iconText: 'text-amber-300',
    buttonBg: 'bg-indigo-900',
    buttonHover: 'hover:bg-indigo-800',
    loginHeaderBg: 'bg-gradient-to-br from-slate-950 via-indigo-950 to-amber-950',
    ringClass: 'focus:ring-indigo-600',
    subtleText: 'text-indigo-900'
  },
  auditor: {
    surfaceBg: 'bg-gradient-to-r from-emerald-50 via-teal-50/75 to-white',
    surfaceBorder: 'border-emerald-300',
    surfaceHover: 'hover:border-emerald-500',
    iconBg: 'bg-emerald-700',
    iconText: 'text-white',
    buttonBg: 'bg-emerald-800',
    buttonHover: 'hover:bg-emerald-700',
    loginHeaderBg: 'bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-900',
    ringClass: 'focus:ring-emerald-600',
    subtleText: 'text-emerald-800'
  },
  elders_council: {
    surfaceBg: 'bg-gradient-to-r from-amber-50 via-yellow-50/70 to-white',
    surfaceBorder: 'border-amber-300',
    surfaceHover: 'hover:border-amber-400',
    iconBg: 'bg-amber-600',
    iconText: 'text-white',
    buttonBg: 'bg-slate-900',
    buttonHover: 'hover:bg-slate-800',
    loginHeaderBg: 'bg-gradient-to-br from-slate-900 via-amber-950 to-slate-900',
    ringClass: 'focus:ring-amber-600',
    subtleText: 'text-amber-800'
  },
  office: {
    surfaceBg: 'bg-indigo-50/75',
    surfaceBorder: 'border-indigo-200',
    surfaceHover: 'hover:border-indigo-400',
    iconBg: 'bg-indigo-700',
    iconText: 'text-white',
    buttonBg: 'bg-indigo-800',
    buttonHover: 'hover:bg-indigo-700',
    loginHeaderBg: 'bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900',
    ringClass: 'focus:ring-indigo-600',
    subtleText: 'text-indigo-800'
  },
  holistic_community: {
    surfaceBg: 'bg-emerald-50/75',
    surfaceBorder: 'border-emerald-200',
    surfaceHover: 'hover:border-emerald-400 hover:bg-emerald-50',
    iconBg: 'bg-emerald-600',
    iconText: 'text-white',
    buttonBg: 'bg-emerald-700',
    buttonHover: 'hover:bg-emerald-600',
    loginHeaderBg: 'bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900',
    ringClass: 'focus:ring-emerald-600',
    subtleText: 'text-emerald-800'
  },
  admin_finance: {
    surfaceBg: 'bg-teal-50/80',
    surfaceBorder: 'border-teal-200',
    surfaceHover: 'hover:border-teal-400 hover:bg-teal-50',
    iconBg: 'bg-teal-700',
    iconText: 'text-white',
    buttonBg: 'bg-teal-800',
    buttonHover: 'hover:bg-teal-700',
    loginHeaderBg: 'bg-gradient-to-br from-teal-900 via-emerald-950 to-slate-900',
    ringClass: 'focus:ring-teal-600',
    subtleText: 'text-teal-800'
  },
  spiritual_council: {
    surfaceBg: 'bg-sky-50/85',
    surfaceBorder: 'border-sky-300',
    surfaceHover: 'hover:border-sky-400',
    iconBg: 'bg-sky-700',
    iconText: 'text-white',
    buttonBg: 'bg-sky-800',
    buttonHover: 'hover:bg-sky-700',
    loginHeaderBg: 'bg-gradient-to-br from-sky-900 via-blue-900 to-indigo-950',
    ringClass: 'focus:ring-sky-600',
    subtleText: 'text-sky-800'
  },
  evangelism: {
    surfaceBg: 'bg-rose-50/75',
    surfaceBorder: 'border-rose-200',
    surfaceHover: 'hover:border-rose-400 hover:bg-rose-50',
    iconBg: 'bg-rose-600',
    iconText: 'text-white',
    buttonBg: 'bg-rose-700',
    buttonHover: 'hover:bg-rose-600',
    loginHeaderBg: 'bg-gradient-to-br from-rose-900 via-red-950 to-slate-900',
    ringClass: 'focus:ring-rose-600',
    subtleText: 'text-rose-800'
  },
  deacons: {
    surfaceBg: 'bg-violet-50/75',
    surfaceBorder: 'border-violet-200',
    surfaceHover: 'hover:border-violet-400 hover:bg-violet-50',
    iconBg: 'bg-violet-600',
    iconText: 'text-white',
    buttonBg: 'bg-violet-700',
    buttonHover: 'hover:bg-violet-600',
    loginHeaderBg: 'bg-gradient-to-br from-violet-900 via-purple-950 to-slate-900',
    ringClass: 'focus:ring-violet-600',
    subtleText: 'text-violet-800'
  },
  women_ministry: {
    surfaceBg: 'bg-pink-50/75',
    surfaceBorder: 'border-pink-200',
    surfaceHover: 'hover:border-pink-400 hover:bg-pink-50',
    iconBg: 'bg-pink-600',
    iconText: 'text-white',
    buttonBg: 'bg-pink-700',
    buttonHover: 'hover:bg-pink-600',
    loginHeaderBg: 'bg-gradient-to-br from-pink-900 via-rose-950 to-slate-900',
    ringClass: 'focus:ring-pink-600',
    subtleText: 'text-pink-800'
  },
  youth_ministry: {
    surfaceBg: 'bg-orange-50/75',
    surfaceBorder: 'border-orange-200',
    surfaceHover: 'hover:border-orange-400 hover:bg-orange-50',
    iconBg: 'bg-orange-600',
    iconText: 'text-white',
    buttonBg: 'bg-orange-700',
    buttonHover: 'hover:bg-orange-600',
    loginHeaderBg: 'bg-gradient-to-br from-orange-900 via-amber-950 to-slate-900',
    ringClass: 'focus:ring-orange-600',
    subtleText: 'text-orange-800'
  },
  children_ministry: {
    surfaceBg: 'bg-cyan-50/80',
    surfaceBorder: 'border-cyan-200',
    surfaceHover: 'hover:border-cyan-400 hover:bg-cyan-50',
    iconBg: 'bg-cyan-700',
    iconText: 'text-white',
    buttonBg: 'bg-cyan-800',
    buttonHover: 'hover:bg-cyan-700',
    loginHeaderBg: 'bg-gradient-to-br from-cyan-900 via-sky-900 to-blue-950',
    ringClass: 'focus:ring-cyan-600',
    subtleText: 'text-cyan-800'
  },
  chapels_dept: {
    surfaceBg: 'bg-amber-50/80',
    surfaceBorder: 'border-amber-200',
    surfaceHover: 'hover:border-amber-400 hover:bg-amber-50',
    iconBg: 'bg-amber-600',
    iconText: 'text-white',
    buttonBg: 'bg-amber-700',
    buttonHover: 'hover:bg-amber-600',
    loginHeaderBg: 'bg-gradient-to-br from-amber-800 via-orange-950 to-slate-900',
    ringClass: 'focus:ring-amber-600',
    subtleText: 'text-amber-800'
  },
  love_compassion: {
    surfaceBg: 'bg-rose-50/65',
    surfaceBorder: 'border-rose-200',
    surfaceHover: 'hover:border-rose-400 hover:bg-rose-50',
    iconBg: 'bg-rose-500',
    iconText: 'text-white',
    buttonBg: 'bg-rose-700',
    buttonHover: 'hover:bg-rose-600',
    loginHeaderBg: 'bg-gradient-to-br from-rose-800 via-pink-900 to-slate-900',
    ringClass: 'focus:ring-rose-500',
    subtleText: 'text-rose-800'
  },
  development: {
    surfaceBg: 'bg-emerald-50/65',
    surfaceBorder: 'border-emerald-200',
    surfaceHover: 'hover:border-emerald-400 hover:bg-emerald-50',
    iconBg: 'bg-emerald-600',
    iconText: 'text-white',
    buttonBg: 'bg-emerald-700',
    buttonHover: 'hover:bg-emerald-600',
    loginHeaderBg: 'bg-gradient-to-br from-emerald-800 via-green-950 to-slate-900',
    ringClass: 'focus:ring-emerald-600',
    subtleText: 'text-emerald-800'
  },
  bible_school: {
    surfaceBg: 'bg-indigo-50/65',
    surfaceBorder: 'border-indigo-200',
    surfaceHover: 'hover:border-indigo-400 hover:bg-indigo-50',
    iconBg: 'bg-indigo-600',
    iconText: 'text-white',
    buttonBg: 'bg-indigo-700',
    buttonHover: 'hover:bg-indigo-600',
    loginHeaderBg: 'bg-gradient-to-br from-indigo-800 via-blue-950 to-slate-900',
    ringClass: 'focus:ring-indigo-600',
    subtleText: 'text-indigo-800'
  },
  rehoboth_school: {
    surfaceBg: 'bg-blue-50/65',
    surfaceBorder: 'border-blue-200',
    surfaceHover: 'hover:border-blue-400 hover:bg-blue-50',
    iconBg: 'bg-blue-600',
    iconText: 'text-white',
    buttonBg: 'bg-blue-700',
    buttonHover: 'hover:bg-blue-600',
    loginHeaderBg: 'bg-gradient-to-br from-blue-800 via-sky-900 to-slate-900',
    ringClass: 'focus:ring-blue-600',
    subtleText: 'text-blue-800'
  },
  men_fellowship: {
    surfaceBg: 'bg-slate-100/80',
    surfaceBorder: 'border-slate-300',
    surfaceHover: 'hover:border-blue-500 hover:bg-blue-50/50',
    iconBg: 'bg-slate-700',
    iconText: 'text-white',
    buttonBg: 'bg-slate-800',
    buttonHover: 'hover:bg-slate-700',
    loginHeaderBg: 'bg-gradient-to-br from-slate-800 via-blue-950 to-slate-900',
    ringClass: 'focus:ring-slate-600',
    subtleText: 'text-slate-800'
  },
  women_fellowship: {
    surfaceBg: 'bg-fuchsia-50/65',
    surfaceBorder: 'border-fuchsia-200',
    surfaceHover: 'hover:border-fuchsia-400 hover:bg-fuchsia-50',
    iconBg: 'bg-fuchsia-600',
    iconText: 'text-white',
    buttonBg: 'bg-fuchsia-700',
    buttonHover: 'hover:bg-fuchsia-600',
    loginHeaderBg: 'bg-gradient-to-br from-fuchsia-900 via-purple-950 to-slate-900',
    ringClass: 'focus:ring-fuchsia-600',
    subtleText: 'text-fuchsia-800'
  },
  youth_children_dev_et1004: {
    surfaceBg: 'bg-teal-50/70',
    surfaceBorder: 'border-teal-200',
    surfaceHover: 'hover:border-teal-400 hover:bg-teal-50',
    iconBg: 'bg-teal-700',
    iconText: 'text-white',
    buttonBg: 'bg-teal-700',
    buttonHover: 'hover:bg-teal-600',
    loginHeaderBg: 'bg-gradient-to-br from-teal-900 via-emerald-950 to-slate-900',
    ringClass: 'focus:ring-teal-600',
    subtleText: 'text-teal-800'
  }
};

export const getOrgUnitTheme = (unitId: OrgUnitId): OrgUnitColorTheme =>
  ORG_UNIT_THEMES[unitId] || ORG_UNIT_THEMES.office;
