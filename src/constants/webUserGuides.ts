import { OrgUnitId } from '../types';

export type GuideCategory =
  | 'overview'
  | 'admin_tools'
  | 'governance_office'
  | 'spiritual_ministries'
  | 'schools_welfare';

export type GuideNavigationTarget =
  | { kind: 'unit'; unitId: OrgUnitId }
  | {
      kind: 'adminView';
      view:
        | 'adminOverview'
        | 'churchOverviewStatsTab'
        | 'planDispatchTab'
        | 'pinManageTab'
        | 'communityHubTab'
        | 'securityMonitorTab'
        | 'sectorGuidelinesFolderTab'
        | 'familyDirectoryTab';
    }
  | { kind: 'syncModal' };

export interface GuideButtonKey {
  labelAm: string;
  labelEn: string;
  descAm: string;
  descEn: string;
}

export interface PageUserGuide {
  id: string;
  category: GuideCategory;
  titleAm: string;
  titleEn: string;
  whoUsesAm: string;
  whoUsesEn: string;
  summaryAm: string;
  summaryEn: string;
  stepsAm: string[];
  stepsEn: string[];
  keyButtons: GuideButtonKey[];
  tipAm?: string;
  tipEn?: string;
  navTarget?: GuideNavigationTarget;
}

export interface SystemWorkflowPillar {
  stepNumber: string;
  titleAm: string;
  titleEn: string;
  descAm: string;
  descEn: string;
}

export const SYSTEM_WORKFLOW_PILLARS: SystemWorkflowPillar[] = [
  {
    stepNumber: '01',
    titleAm: 'በPIN መግባት እና የሥራ ክፍል',
    titleEn: 'PIN Login & Scoped Access',
    descAm:
      'እያንዳንዱ መምሪያ፣ ቻፕል፣ አስተባባሪ እና መምህር በራሱ የPIN ቁልፍ ሲገባ የራሱን ገጽ ብቻ ያያል። ዋና አዲሚን ግን ሁሉንም ገጾች ከጎን ማውጫው ወይም ከዳሽቦርዱ መክፈት ይችላል።',
    descEn:
      'Every department, chapel, coordinator, and teacher sees only their workspace when signing in with their PIN. Super Admin can access and manage every page.'
  },
  {
    stepNumber: '02',
    titleAm: 'መረጃ ማስገባት፣ Excel እና ራስ-ሰር ማስቀመጥ',
    titleEn: 'Data Entry, Excel & Auto-Save',
    descAm:
      'አዲስ አባል፣ ተማሪ፣ እንቅስቃሴ ወይም ሂሳብ ሲመዘገብ ወዲያውኑ በኮምፒውተር/ስልክ እና በኦንላይን ዳታቤዝ (Firebase Firestore) ይቀመጣል። አብዛኞቹ ገጾች በExcel/CSV መጫንና ማውረድ ያስችላሉ።',
    descEn:
      'Every added or edited record saves automatically both locally and to Firebase Firestore cloud. Most pages support direct Excel/CSV upload and export.'
  },
  {
    stepNumber: '03',
    titleAm: 'የዕቅድ፣ ክንውን እና ሪፖርት ሰንሰለት',
    titleEn: 'Plan, Execution & Reporting Chain',
    descAm:
      'ዘርፎች ዓመታዊ ዕቅዳቸውን ያስገባሉ ወይም የተላከላቸውን ይቀበላሉ፤ ከዚያም የሩብ ዓመት ክንውን እየመዘገቡ ወደ መንፈሳዊ ዘርፍ፣ ሽማግሌዎች ጉባኤ ወይም ጽ/ቤት በቀጥታ ይልካሉ።',
    descEn:
      'Departments enter or accept plans, record quarterly progress, and forward reports up the hierarchy to Spiritual Council, Elders Council, or Office.'
  },
  {
    stepNumber: '04',
    titleAm: 'ሕገ ደንብ፣ ወጪ ማጽደቅ እና ኦዲት',
    titleEn: 'Bylaws, Joint Sign-Off & Audit',
    descAm:
      'የጉባኤ ስብሰባ ምልዓተ ጉባኤና ድምፅ፣ የወጪ ጣምራ ፊርማ፣ የጽ/ቤት ደብዳቤና ማኅተም፣ እንዲሁም የገለልተኛ ኦዲተር ማረጋገጫና የሰኔ 30 መዝጊያ በተግባር ይከናወናሉ።',
    descEn:
      'Quorum & voting, joint expenditure authorization, Secretary seal logs, and Independent Auditor verification with Sene 30 fiscal closing operate directly in-app.'
  },
  {
    stepNumber: '05',
    titleAm: 'ማስታወቂያ፣ ኢሜይል፣ ቴሌግራም እና ደህንነት',
    titleEn: 'Announcements, Email, Bot & Security',
    descAm:
      'ማስታወቂያዎች ለተመዘገቡ የኢሜይል ተቀባዮች እና ለቴሌግራም ቦት ይሰራጫሉ። የተሳሳቱ የPIN ሙከራዎች ደግሞ በደህንነት ገጹ ታይተው አጠራጣሪ ብራውዘር እንዲታገድ ማድረግ ይቻላል።',
    descEn:
      'Announcements broadcast via email subscribers and Telegram bot. Failed login attempts appear in Browser Security so unauthorized browsers can be blocked.'
  }
];

export const PAGE_USER_GUIDES: Record<string, PageUserGuide> = {
  // ==================== ADMIN SYSTEM PAGES ====================
  adminOverview: {
    id: 'adminOverview',
    category: 'admin_tools',
    titleAm: 'የዋና አዲሚን መቆጣጠሪያ ማዕከል (ዋና ገጽ)',
    titleEn: 'Super Admin Control Center (Main Page)',
    whoUsesAm: 'ዋና አዲሚን (Super Admin)',
    whoUsesEn: 'Super Admin',
    summaryAm:
      'የጠቅላላ ቤተክርስቲያኒቱን የአባላት፣ የልጆች፣ የሰንበት ተማሪዎች እና የፋይናንስ አሃዞች በአንድ ቦታ የሚያዩበትና ወደ ማንኛውም ገጽ በፍጥነት የሚገቡበት ዋና መነሻ ገጽ ነው።',
    summaryEn:
      'Your unified home base to monitor church-wide totals (members, children, Sunday school, net balance) and jump into any ministry or admin tool.',
    stepsAm: [
      'ከላይ በሚታዩት ቁልፎች ወደ PIN ማስተካከያ፣ አጠቃላይ ስታቲስቲክስ፣ ዕቅድ መላኪያ፣ ኢሜይል/ቴሌግራም እና የደህንነት ቁጥጥር ገጾች በቀጥታ ይግቡ።',
      'ከታች ባለው የ18ቱ መምሪያዎች ሠንጠረዥ ላይ "ገጽ ክፈት" የሚለውን በመጫን የየትኛውም ክፍል ውስጥ ገብተው መረጃ መጨመር፣ ማረም ወይም ማተም ይችላሉ።',
      'በላይኛው ጥቁር አሞሌ ላይ "JSON ጫን" እና "ባክአፕ አውርድ (JSON)" በመጠቀም የሙሉ ሲስተሙን መረጃ መጠባበቂያ (Backup) በየጊዜው ያስቀምጡ።',
      'የገጹን ካርዶች ወይም ብጁ ማስታወሻ ለማስተካከል በቀኝ አናት ላይ ያለውን "የገጽ ማስተካከያ" (Settings) ቁልፍ ይጠቀሙ።'
    ],
    stepsEn: [
      'Use the top action buttons to open PIN Manager, Full Church Statistics, Plan Sender, Email & Telegram Bot, or Browser Security.',
      'In the complete structure table below, click "Open Page" on any unit to view, edit, print, or manage its records.',
      'Use "JSON Upload" and "Download Backup (JSON)" in the top dark bar to back up or restore all church records anytime.',
      'Use "Page Settings" in the top right to customize visible cards or add a top banner note.'
    ],
    keyButtons: [
      {
        labelAm: 'የሁሉም መግቢያ ቁልፎች (PINs)',
        labelEn: 'All Access PINs',
        descAm: 'የአዲሚን፣ የ18ቱ ክፍሎች፣ የ10ሩ ቻፕሎች እና የመምህራን PIN ይቀይራል',
        descEn: 'Change PINs for Admin, all units, chapels, and teachers'
      },
      {
        labelAm: 'ዳታቤዝ & JSON',
        labelEn: 'Database & JSON',
        descAm: 'ከFirebase ጋር ግንኙነትን ያሳያል፤ ሙሉ JSON ባክአፕ ያወርዳል/ይጭናል',
        descEn: 'View Firebase Firestore sync status and import/export full JSON backups'
      },
      {
        labelAm: 'ስም ወደ EN ቀይር',
        labelEn: 'Name to EN',
        descAm: 'በገጹ ላይ ያሉ የአማርኛ ስሞችን በአማርኛ፣ በሁለቱም ወይም በእንግሊዝኛ ፊደል ያሳያል',
        descEn: 'Switch display script of Amharic names (Amharic, Both, or English)'
      },
      {
        labelAm: 'ዕድሜ +ዓመት አዘምን',
        labelEn: 'Annual Age Increment',
        descAm: 'አዲስ ዓመት ሲገባ የሁሉንም አባላትና ልጆች ዕድሜ በ+1 ዓመት በአንድ ጊዜ ያዘምናል',
        descEn: 'Bulk-increment recorded ages by +1 year when entering a new year'
      }
    ],
    tipAm: 'በግራ በኩል ያለው ማውጫ (Sidebar) በማንኛውም ጊዜ ወደ ሁሉም ገጾች በፍጥነት እንዲዘዋወሩ ይረዳዎታል።',
    tipEn: 'The left sidebar lets you jump between all admin tools and church units at any time.',
    navTarget: { kind: 'adminView', view: 'adminOverview' }
  },

  sectorGuidelinesFolderTab: {
    id: 'sectorGuidelinesFolderTab',
    category: 'admin_tools',
    titleAm: 'የአጥቢያ ቤተ ክርስቲያን ሙሉ መተዳደሪያ ደንብ (የሁሉም ዘርፎች)',
    titleEn: 'Complete Local Church Constitution (All 18 Sectors)',
    whoUsesAm: 'ዋና አዲሚን እና የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚዎች',
    whoUsesEn: 'Super Admin & Elders Council / Executive Committee',
    summaryAm:
      'የአጥቢያ ቤተ ክርስቲያኒቱ ሙሉ መተዳደሪያ ደንብ (አንቀጽ 20–37)፣ ገጽ 27 መዋቅር እና የ18ቱም ዘርፎች ተጠሪነት፣ ውስጣዊ ደንብ እና የአጠቃቀም መመሪያ በዋና አዲሚን እና በስራ አስፈጻሚዎች ላይ በአንድ ቦታ የሚገኝበት ሙሉ ማህደር ነው።',
    summaryEn:
      'Complete archive on Super Admin & Executive Committee combining Articles 20–37, Page 27 hierarchy, and all 18 sectors bylaws and usage guides.',
    stepsAm: [
      'በግራ በኩል ባለው የፎልደር ማውጫ (አስተዳደር፣ መንፈሳዊ ዘርፍ፣ ልዩ ልዩ አገልግሎቶችና ቻፕሎች) የፈለጉትን ዘርፍ ይምረጡ።',
      'በላይኛው የፍለጋ ሳጥን አንቀጽ (23.1፣ 28፣ 35...) ወይም የዘርፍ ስም በመጻፍ መመሪያዎችን በፍጥነት ያግኙ።',
      'ሁሉንም መመሪያዎች በአንድ ጊዜ ለማንበብ ወይም ለማተም "ሁሉንም በአንድ ገጽ አሳይ" የሚለውን ቁልፍ ይጫኑ።',
      'በፎቶ (PNG) ለማውረድ ወይም ወደ ተመረጠው ዘርፍ ገጽ በቀጥታ ለመግባት "ወደ ዘርፉ ገጽ ግባ" የሚለውን ይጠቀሙ።'
    ],
    stepsEn: [
      'Select any sub-folder or unit from the left folder tree (Governance & Admin, Spiritual Ministries, Special & 10 Chapels).',
      'Use the top search bar to filter across all articles, clauses, and bylaws.',
      'Click "Show All Together" to read, export as PNG, or print the entire compiled folder on one page.',
      'Click "Open Sector Workspace" on any file to jump directly into that ministry.'
    ],
    keyButtons: [
      {
        labelAm: 'ሁሉንም በአንድ ገጽ አሳይ',
        labelEn: 'Show All Together',
        descAm: 'የሁሉንም ዘርፎች መመሪያዎች በአንድ ተከታታይ ገጽ ያቀርባል',
        descEn: 'Displays every sector directive together in one continuous folder view'
      },
      {
        labelAm: 'ወደ ዘርፉ ገጽ ግባ',
        labelEn: 'Open Sector Workspace',
        descAm: 'ከመመሪያው ፋይል በቀጥታ ወደ ዘርፉ የሥራ ገጽ ያስገባል',
        descEn: 'Jumps directly from the guideline file into that department workspace'
      }
    ],
    navTarget: { kind: 'adminView', view: 'sectorGuidelinesFolderTab' }
  },

  familyDirectoryTab: {
    id: 'familyDirectoryTab',
    category: 'admin_tools',
    titleAm: 'የቤተሰቦች መለያ ኮድ፣ አባወራ እና የማስተካከያ ማዕከል',
    titleEn: 'Family IDs, Heads of Household & Record Portal',
    whoUsesAm: 'ዋና አዲሚን እና መንፈሳዊ ዘርፍ ብቻ',
    whoUsesEn: 'Super Admin & Spiritual Sector Only',
    summaryAm:
      'የሁሉም ቤተሰቦች አባወራ እና የቤተሰብ መለያ ኮድ በአንድ ዝርዝር ቀርቦ፣ በመለያ ኮድ ወደ እያንዳንዱ ቤተሰብ እየገቡ የቤተሰቡን መረጃ ለማየት፣ ለማስተካከል፣ ለማረም እና ለማጥፋት የሚያገለግል ገጽ ነው።',
    summaryEn:
      'Complete directory of every family head and Family ID allowing Super Admin and Spiritual Sector to enter any family by ID to view, adjust, edit, or delete household records.',
    stepsAm: [
      'በላይኛው የመግቢያ ሳጥን የቤተሰቡን መለያ ኮድ (ለምሳሌ 0513) በመጻፍ "በመለያ ወደ ቤተሰብ ግባ" ይጫኑ።',
      'ወይም ከታች ከተዘረዘረው የሁሉም ቤተሰቦች አባወራ እና መለያ ኮድ ሠንጠረዥ ላይ "በመለያ ግባ" የሚለውን ይምረጡ።',
      'ውስጥ ሲገቡ የአባላትንና የ0–14 ልጆችን መረጃ ማስተካከል፣ አዲስ አባል መጨመር፣ አባወራ መቀየር ወይም መሰረዝ ይችላሉ።'
    ],
    stepsEn: [
      'Type a Family ID (e.g. 0513) in the entry bar and click "Enter Family by ID".',
      'Or pick any family from the complete Head of Household & Family ID table below.',
      'Inside the family view, add members or children, adjust Family ID or Head, edit fields, or delete records.'
    ],
    keyButtons: [
      {
        labelAm: 'በመለያ ወደ ቤተሰብ ግባ',
        labelEn: 'Enter Family by ID',
        descAm: 'በተጻፈው የቤተሰብ መለያ ኮድ ወደዚያ ቤተሰብ ገጽ በቀጥታ ያስገባል',
        descEn: 'Opens the matching family record workspace directly by ID'
      },
      {
        labelAm: 'የቤተሰብ መለያ / አባወራ አስተካክል',
        labelEn: 'Edit Family ID / Head',
        descAm: 'የቤተሰቡን አባወራ፣ ቻፕል ወይም መለያ ኮድ በአንዴ ያስተካክላል',
        descEn: 'Updates the household head, chapel, or base code across all family members'
      }
    ],
    navTarget: { kind: 'adminView', view: 'familyDirectoryTab' }
  },

  churchOverviewStatsTab: {
    id: 'churchOverviewStatsTab',
    category: 'admin_tools',
    titleAm: 'የቤተክርስቲያን አጠቃላይ ስታቲስቲክስ እና ማጠቃለያ ሠንጠረዥ',
    titleEn: 'Full Church Overview Statistics (M/F/Total)',
    whoUsesAm: 'ዋና አዲሚን እና የሽማግሌዎች ጉባኤ',
    whoUsesEn: 'Super Admin & Elders Council',
    summaryAm:
      'የሁሉንም ቻፕሎች፣ መምሪያዎች፣ የሰንበት ትምህርት ቤት ክፍሎች፣ ሚሽነሪዎች፣ የሰው ኃብት እና የንብረት ቁጥሮች በወንድ፣ በሴት እና በድምር በሠንጠረዥና በቻርት የሚያሳይ ገጽ ነው።',
    summaryEn:
      'Consolidated executive statistics across every chapel, department, Sunday school class, missionary scope, HR roster, and church assets.',
    stepsAm: [
      'ከላይ ባሉት የማጣሪያ ቁልፎች (ሁሉም / መምሪያዎች / ቻፕሎች / ሰንበት ት/ቤት / ዝርዝር) የሚፈልጉትን ክፍል ይምረጡ።',
      'በፍለጋ ሳጥኑ የአንድን አባል ወይም ክፍል ስም በመጻፍ በፍጥነት ያጣሩ።',
      'ማንኛውንም ሠንጠረዥ በExcel ለማውረድ ወይም በፎቶ (PNG) ለማስቀመጥ ከየሠንጠረዡ አናት ያሉትን ቁልፎች ይጫኑ።',
      'ዝርዝር ሥራ ለመሥራት ከሠንጠረዡ ረድፍ ላይ "ክፈት" የሚለውን በመጫን በቀጥታ ወደ ክፍሉ ይግቡ።'
    ],
    stepsEn: [
      'Use the top view filter buttons (All / Departments / Chapels / Sunday School / Member Details) to focus your view.',
      'Type in the search box to filter members, chapels, or units instantly.',
      'Use the Excel or Photo (PNG) buttons above tables to download visual snapshots or spreadsheets.',
      'Click any unit link in the breakdown to jump straight into that department workspace.'
    ],
    keyButtons: [
      {
        labelAm: 'የእይታ ማጣሪያ (View Filters)',
        labelEn: 'View Filter Tabs',
        descAm: 'መምሪያዎችን፣ ቻፕሎችን ወይም ሰንበት ት/ቤትን ለብቻው ያሳያል',
        descEn: 'Switch between departments, chapels, Sunday school, or full overview'
      },
      {
        labelAm: 'በፎቶ (PNG) / Excel',
        labelEn: 'Photo (PNG) / Excel',
        descAm: 'ለሪፖርትና ለፕረዘንቴሽን የሚሆን ንጹህ ፎቶ ወይም Excel ያወርዳል',
        descEn: 'Export any section cleanly as a PNG snapshot or Excel sheet'
      }
    ],
    navTarget: { kind: 'adminView', view: 'churchOverviewStatsTab' }
  },

  planDispatchTab: {
    id: 'planDispatchTab',
    category: 'admin_tools',
    titleAm: 'የዓመት ዕቅድ መላኪያ (Plan Dispatcher)',
    titleEn: 'Annual Plan Bulk Sender & Tracker',
    whoUsesAm: 'ዋና አዲሚን እና የመንፈሳዊ ዘርፍ ጉባኤ',
    whoUsesEn: 'Super Admin & Spiritual Council',
    summaryAm:
      'ከአንድ ዋና የExcel/Word/PDF ዕቅድ ወይም በእጅ በመጻፍ ለየዘርፎች እና ለ10ሩ ቻፕሎች ዓመታዊ ዕቅድን በአንድ ጊዜ የሚልኩበትና መቀበላቸውን የሚከታተሉበት ገጽ ነው።',
    summaryEn:
      'Parse a master Excel/Word/PDF plan—or compose tasks manually—and dispatch annual plans to all departments and 10 chapels with delivery tracking.',
    stepsAm: [
      'የዕቅዱን ዓመት (ለምሳሌ 2019 ዓ/ም) ከላይ ይምረጡ ወይም "የናሙና Excel አውርድ" በመጫን ትክክለኛውን ቅርጽ ይመልከቱ።',
      'የተዘጋጀውን ፋይል በ"ፋይል ጫን" ያስገቡ ወይም "+ በእጅ ዕቅድ ጻፍ" በመጫን ለፈለጉት ክፍል ዕቅድ ይፍጠሩ።',
      'የሚላኩላቸውን ዘርፎች/ቻፕሎች ምልክት ያድርጉና "ወደ መቀበያ (Inbox) ላክ" ወይም በቀጥታ "ላክና ጨምር" የሚለውን ይምረጡ።',
      'ከታች ባለው "የተላኩ ዕቅዶች መከታተያ" ሠንጠረዥ እያንዳንዱ ክፍል ዕቅዱን መቀበሉን ወይም መመለሱን ይከታተሉ።'
    ],
    stepsEn: [
      'Select the target plan year and optionally download the sample Excel template to match columns.',
      'Upload your master plan file (Excel/PDF/Word) or click "Compose Plan Manually" to create tasks directly.',
      'Check the target departments/chapels and choose "Send to Inbox" or direct push ("Send & Append").',
      'Track acceptance or return notes per recipient in the Dispatch Tracker table below.'
    ],
    keyButtons: [
      {
        labelAm: 'ናሙና Excel አውርድ',
        labelEn: 'Download Sample Excel',
        descAm: 'ሲስተሙ በቀላሉ የሚያነበውን ትክክለኛ የExcel ቅርጽ ያወርዳል',
        descEn: 'Downloads a ready-to-fill Excel master plan format'
      },
      {
        labelAm: 'ወደ Inbox ላክ / ላክና ጨምር',
        labelEn: 'Send to Inbox / Push Append',
        descAm: 'ለዘርፉ እንዲያጸድቁ መላክ ወይም በቀጥታ ወደ ቋታቸው ማስገባት',
        descEn: 'Send for unit review or push directly into target plan tables'
      }
    ],
    navTarget: { kind: 'adminView', view: 'planDispatchTab' }
  },

  pinManageTab: {
    id: 'pinManageTab',
    category: 'admin_tools',
    titleAm: 'የሁሉም መግቢያ ቁልፎች (Access PIN Manager)',
    titleEn: 'Access PIN Manager (All Roles, Units, Chapels & Teachers)',
    whoUsesAm: 'ዋና አዲሚን (Super Admin)',
    whoUsesEn: 'Super Admin',
    summaryAm:
      'የዋና አዲሚን፣ የልጆችና ወጣቶች አስተባባሪዎች፣ የ18ቱ መምሪያዎች፣ የ10ሩ ቻፕሎች እና የእያንዳንዱ ሰንበት መምህር የመግቢያ PIN ቁልፎች የሚታዩበትና የሚቀየሩበት ገጽ ነው።',
    summaryEn:
      'Central security panel to inspect, unmask, update, and reset login PINs for Super Admin, coordinators, all 18 org units, 10 chapels, and teachers.',
    stepsAm: [
      'ለማየት የዓይን ምልክቱን (Show PIN) በመጫን የተደበቁ PIN ቁጥሮችን በግልጽ ይመልከቱ።',
      'ለመቀየር የሚፈልጉትን የዋና አዲሚን፣ የክፍል፣ የቻፕል ወይም የአስተባባሪ PIN ሳጥን ላይ አዲሱን ቁጥር ይጻፉ።',
      'ለውጡ እንዲጸና ከታች ወይም ከላይ ያለውን "PINs አስቀምጥ" የሚለውን አረንጓዴ ቁልፍ መጫን አይርሱ።',
      'ከታች ባለው የመምህራን ክፍል የእያንዳንዱን መምህር PIN ለብቻው ወይም ለሁሉም በአንድ ጊዜ መቀየር ይችላሉ።'
    ],
    stepsEn: [
      'Click the eye icon to reveal or mask any PIN code safely.',
      'Edit the PIN value for Super Admin, Coordinators, Org Units, or any of the 10 Chapels.',
      'Click "Save All PINs" to apply your changes immediately across login and Firebase.',
      'Scroll to the Teachers section to update individual teacher PINs or reset them in bulk.'
    ],
    keyButtons: [
      {
        labelAm: 'PIN አሳይ / ደብቅ (Eye)',
        labelEn: 'Show / Mask PIN',
        descAm: 'የተጻፉ PIN ቁጥሮችን በግልጽ ለማየት ወይም ለመሸፈን',
        descEn: 'Toggle clear visibility of sensitive PIN codes'
      },
      {
        labelAm: 'ሁሉንም PINs አስቀምጥ',
        labelEn: 'Save All PINs',
        descAm: 'የተቀየሩትን ቁልፎች ወዲያውኑ ወደ ዳታቤዝ ያስቀምጣል',
        descEn: 'Commits all updated PINs immediately'
      }
    ],
    tipAm: 'በሚስጥር እንዲቆይ ከ4 አሃዝ ያላነሰ ጠንካራ PIN መጠቀም ይመከራል።',
    tipEn: 'Keep PINs at least 4 characters long and share each unit PIN only with authorized leaders.',
    navTarget: { kind: 'adminView', view: 'pinManageTab' }
  },

  communityHubTab: {
    id: 'communityHubTab',
    category: 'admin_tools',
    titleAm: 'ማስታወቂያዎች፣ ኢሜይል እና የቴሌግራም ቦት ማዕከል',
    titleEn: 'Announcements, Email Subscribers & Telegram Bot Hub',
    whoUsesAm: 'ዋና አዲሚን እና ሁሉም ክፍሎች',
    whoUsesEn: 'Super Admin & All Departments',
    summaryAm:
      'ለምዕመናንና አገልጋዮች ማስታወቂያዎችን የሚለጥፉበት፣ የኢሜይል ተቀባዮችን የሚመዘግቡበት እና የቴሌግራም ቦት መልሶችንና ቀጥታ መልዕክቶችን የሚያስተዳድሩበት ገጽ ነው።',
    summaryEn:
      'Publish church announcements, manage email notification subscribers, test Telegram bot Q&A responses, and broadcast updates.',
    stepsAm: [
      'ከላይ ባሉት 3 ትሮች መካከል ይምረጡ፦ "ማስታወቂያዎች"፣ "ኢሜይል ማስገቢያ" ወይም "የቴሌግራም ቦት"።',
      'በማስታወቂያ ክፍል አዲስ መልዕክት ሲለጥፉ የድረ-ገጹ እንቅስቃሴ በቀጥታ ይታያል፤ ለዋና መረጃም Pin ማድረግ ይችላሉ።',
      'በኢሜይል ክፍል የተመዘገቡ ኢሜይሎችን መጨመር፣ ማጣራት እና ለሁሉም መልዕክት መላክ ይቻላል።',
      'በቴሌግራም ቦት ክፍል የቦቱን ስምና ማስተካከያ መፈተሽ እና የትኛውም የሲስተሙ መረጃ ሳይቆራረጥ ሙሉ በሙሉ መመለሱን ማረጋገጥ ይቻላል።'
    ],
    stepsEn: [
      'Switch among the 3 tabs: Announcements Feed, Email Subscription, and Telegram Bot.',
      'Post and pin key announcements so all logged-in departments stay updated.',
      'Register email subscribers and broadcast newsletters or updates cleanly.',
      'Configure and test Telegram Bot queries—all in-app data returns completely without truncation.'
    ],
    keyButtons: [
      {
        labelAm: 'ማስታወቂያዎች',
        labelEn: 'Announcements Feed',
        descAm: 'ለቤተክርስቲያን ክፍሎች የሚታዩ ማስታወቂያዎችን መለጠፍና መሰካት (Pin)',
        descEn: 'Post and pin official church announcements'
      },
      {
        labelAm: 'ኢሜይል ማስገቢያ',
        labelEn: 'Email Subscribers',
        descAm: 'የኢሜይል አድራሻዎችን መመዝገብና የጅምላ መልዕክት መላክ',
        descEn: 'Add/remove email subscribers and send notifications'
      },
      {
        labelAm: 'የቴሌግራም ቦት',
        labelEn: 'Telegram Bot',
        descAm: 'የቦት ቅንብሮችን፣ በቀጥታ መልዕክት መላክንና የቦት ሙከራን ያስተዳድራል',
        descEn: 'Manage Telegram bot configuration, live queries, and broadcasts'
      }
    ],
    navTarget: { kind: 'adminView', view: 'communityHubTab' }
  },

  securityMonitorTab: {
    id: 'securityMonitorTab',
    category: 'admin_tools',
    titleAm: 'የደህንነት ቁጥጥር እና የብራውዘር እገዳ',
    titleEn: 'Security Monitor & Browser Block/Allow Control',
    whoUsesAm: 'ዋና አዲሚን ብቻ (Super Admin Only)',
    whoUsesEn: 'Super Admin Only',
    summaryAm:
      'የተሳሳተ PIN ለመግባት የሞከሩ መሳሪያዎችንና ብራውዘሮችን በዝርዝር የሚያሳይና አጠራጣሪ የሆነውን ብራውዘር ከሲስተሙ የሚያግድ ወይም መልሶ የሚፈቅድ ገጽ ነው።',
    summaryEn:
      'Audits every failed PIN login attempt with device/browser fingerprint details and lets Super Admin block or re-allow suspicious browsers.',
    stepsAm: [
      'ከላይ የሚታዩትን የተሳሳተ PIN ሙከራዎች (ቀን፣ የተሞከረ ክፍል፣ ስልክ/ኮምፒውተር እና ብራውዘር) ይመልከቱ።',
      'ያልተፈቀደ ሙከራ ካዩ ከረድፉ ላይ "ብራውዘሩን አግድ (Block)" የሚለውን ቀይ ቁልፍ ይጫኑ።',
      'የታገደ ብራውዘርን መልሰው ለመፍቀድ ከታች ባለው "የታገዱ ብራውዘሮች" ዝርዝር ላይ "ፍቀድ (Allow)" ይጫኑ።',
      'የራስዎ አዲሚን ብራውዘር እንዳይታገድ ሲስተሙ በራስ-ሰር ይጠብቅልዎታል።'
    ],
    stepsEn: [
      'Inspect the Failed Login Attempts table for timestamp, targeted role/unit, device type, and browser ID.',
      'Click "Block Browser" next to any unauthorized device to lock it out immediately.',
      'Use "Allow" in the Blocked Browsers list below if a legitimate device should regain access.',
      'Your currently active Admin browser is automatically protected from accidental self-blocking.'
    ],
    keyButtons: [
      {
        labelAm: 'ብራውዘሩን አግድ (Block)',
        labelEn: 'Block Browser',
        descAm: 'ያልተፈቀደ ስልክ ወይም ኮምፒውተር ዳግመኛ እንዳይገባ ይዘጋል',
        descEn: 'Locks out that browser & device fingerprint from non-admin logins'
      },
      {
        labelAm: 'ፍቀድ / ሰርዝ',
        labelEn: 'Allow / Remove Rule',
        descAm: 'የታገደውን ብራውዘር መልሶ እንዲገባ ይፈቅዳል',
        descEn: 'Restores access for a previously blocked browser'
      }
    ],
    navTarget: { kind: 'adminView', view: 'securityMonitorTab' }
  },

  // ==================== GOVERNANCE, OFFICE & FINANCE ====================
  general_assembly: {
    id: 'general_assembly',
    category: 'governance_office',
    titleAm: 'ጠቅላላ ጉባኤ (የአባላት ጠቅላላ ጉባኤ — አንቀጽ 20–21)',
    titleEn: 'General Assembly (Supreme Authority — Art. 20–21)',
    whoUsesAm: 'የጠቅላላ ጉባኤ መሪዎች/ሰብሳቢ፣ አባላት እና ዋና አዲሚን',
    whoUsesEn: 'General Assembly Presiding Officers, Members & Super Admin',
    summaryAm:
      'የአጥቢያ ቤተ ክርስቲያን የበላይ ከፍተኛ ሥልጣን አካል፤ በየ6 ወሩ በ15 ቀን ቅድመ ጥሪና ከ50%+1 ምልዓተ ጉባኤ በመሰብሰብ ዓመታዊ ዕቅድና በጀት፣ የሽማግሌዎችና የኦዲተር ሪፖርት፣ ምርጫ እና የመጨረሻ ውሳኔዎችን የሚያጸድቅ ገጽ ነው።',
    summaryEn:
      'Supreme governing body of the local church (Art. 20–21). Meets every 6 months with 15-day notice and >50% quorum to approve annual plans & budgets, review Elders and Auditor reports, ratify elections, and render final decisions.',
    stepsAm: [
      'በ"ጠቅላላ ጉባኤ ስብሰባ (20–21)" ትር ውስጥ የ15 ቀን ቅድመ ጥሪን፣ ከ50%+1 ምልዓተ ጉባኤን፣ አጀንዳዎችን እና የድምፅ ውሳኔዎችን ያከናውኑ።',
      'በ"የቀረቡ ሰነዶች እና ውሳኔ" ትር ከሽማግሌዎች ጉባኤ ለጠቅላላ ጉባኤ ውሳኔ የተላኩ ዕቅዶችንና ሪፖርቶችን መርምረው ያጸድቁ።',
      'በ"የሁሉም ገጽ የተጠቃለለ ሪፖርት" ትር የመላ ቤተክርስቲያኒቱን አፈጻጸምና በጀት በExcel፣ PDF፣ Word ወይም PPT ይመልከቱ።',
      'በ"ደንብና ሥልጣን (አንቀጽ 20–21)" እና "የስሩ ክፍሎች (19)" ትሮች ስር የሚገኙትን ኦዲተር እና የሽማግሌዎች ጉባኤን መዋቅር ይከታተሉ።'
    ],
    stepsEn: [
      'Run the 15-day notice, >50% quorum, agenda verification, and Assembly vote under Governance Execution (Art. 20–21).',
      'Review plans, budgets, and reports endorsed by Elders Council for General Assembly ratification.',
      'Open Executive Consolidated Report to inspect and export church-wide annual performance and finances.',
      'Oversee the directly accountable Independent Auditor and Elders Council branches from the overview.'
    ],
    keyButtons: [
      {
        labelAm: 'ጠቅላላ ጉባኤ ስብሰባ (20–21)',
        labelEn: 'Assembly Runner (Art. 20–21)',
        descAm: 'የ15 ቀን ጥሪ፣ >50% ምልዓተ ጉባኤ፣ አጀንዳ እና ውሳኔ ማስመዝገቢያ',
        descEn: 'Enforce 15-day notice, >50% quorum, and record official Assembly resolutions'
      },
      {
        labelAm: 'የቀረቡ ሰነዶች (ለጠቅላላ ጉባኤ)',
        labelEn: 'Endorsed Submissions',
        descAm: 'ከሽማግሌዎች ጉባኤ ለጠቅላላ ጉባኤ የተላኩ ዕቅዶችንና ሪፖርቶችን ማጽደቅ',
        descEn: 'Approve budgets, plans, and audit reports presented to the Assembly'
      },
      {
        labelAm: 'የስሩ አካላት (ኦዲተርና ሽማግሌዎች)',
        labelEn: 'Subordinate Oversight',
        descAm: 'በቀጥታ ተጠሪ የሆኑትን ኦዲተር እና የሽማግሌዎች ጉባኤ መክፈት',
        descEn: 'Navigate directly into Independent Auditor or Elders Council workspaces'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'general_assembly' }
  },
  auditor: {
    id: 'auditor',
    category: 'governance_office',
    titleAm: 'ኦዲተር (ገለልተኛ የኦዲት ኮሚቴ — አንቀጽ 37)',
    titleEn: 'Auditor (Independent Audit Committee — Art. 37)',
    whoUsesAm: 'በጠቅላላ ጉባኤ የተመረጡ 2–3 ገለልተኛ ኦዲተሮች እና ዋና አዲሚን',
    whoUsesEn: 'Elected Independent Auditors (2–3 Members) & Super Admin',
    summaryAm:
      'ከሽማግሌዎችና ከፋይናንስ ገለልተኛ ሆኖ በቀጥታ ለጠቅላላ ጉባኤ ተጠሪ የሆነ የኦዲት ገጽ፤ የገቢና ወጪ ሂሣብ ምርመራ፣ የንብረት ቆጠራ ማረጋገጫ፣ የሰኔ 30 መዝጊያ፣ የመሪዎች ርክክብ እና ለበላይ መዋቅሮች መዋጮን ይቆጣጠራል።',
    summaryEn:
      'Independent audit workspace directly accountable to General Assembly (Art. 37). Verifies all income/expenses, physical asset counts, June 30 fiscal closing, election handovers, and union remittances.',
    stepsAm: [
      'በ"የኦዲት መቆጣጠሪያና ሰኔ 30 መዝጊያ" ትር በሁሉም የፋይናንስ ክፍሎች የተመዘገቡ ገቢ/ወጪዎችን፣ ንብረቶችን እና የኅብረቱን % መዋጮ መርምረው ያረጋግጡ።',
      'በ"የሁሉም ገጽ የተጠቃለለ ሪፖርት" ትር ለጠቅላላ ጉባኤ (37.1.4) እና ለቀጣይ መዋቅር (37.5) የሚቀርበውን የኦዲት ሪፖርት ያዘጋጁ።',
      'በ"የኦዲተር ኮሚቴ (2–3)" ትር የኮሚቴ አባላትን ገለልተኛነት እና የ3 ዓመት የአገልግሎት ዘመን (37.3–37.4) ይመዝግቡ።',
      'በ"ዕቅድ እና አፈጻጸም" ትር ዓመታዊ የሩብ ዓመት ኦዲትና ሰኔ 30 መዝጊያ ዕቅዶችን ይከታተሉ።'
    ],
    stepsEn: [
      'Inspect all church finance ledgers, assets, union share remittances, and June 30 closing in Audit Control (Art. 37).',
      'Export the church-wide consolidated financial & asset report for presentation to General Assembly and the higher union.',
      'Maintain the 2–3 member independent auditor committee and 3-year term tracking under Leaders.',
      'Track quarterly audit reviews, asset verification, and handover execution under Plans & Activities.'
    ],
    keyButtons: [
      {
        labelAm: 'የኦዲት መቆጣጠሪያና ሰኔ 30',
        labelEn: 'Audit & Sene 30 Desk',
        descAm: 'ገቢ/ወጪ ምርመራ (37.1.1)፣ ንብረት ቆጠራ (37.1.2)፣ ሰኔ 30 መዝጊያ (37.1.3) እና ኅብረት % (37.1.6)',
        descEn: 'Verify receipts, asset inventory, June 30 fiscal close, and union percentage remittances'
      },
      {
        labelAm: 'ደንብና ሥልጣን (አንቀጽ 37)',
        labelEn: 'Auditor Charter (Art. 37)',
        descAm: 'የኦዲተር ገለልተኛነት፣ የ3 ዓመት ዘመን እና ሙሉ የአንቀጽ 37 መመሪያ',
        descEn: 'View Article 37 clauses, independence rules, and 3-year term mandates'
      },
      {
        labelAm: 'የተጠቃለለ የፋይናንስ ሪፖርት',
        labelEn: 'Consolidated Audit Export',
        descAm: 'ለጠቅላላ ጉባኤ እና ለቀጣይ መዋቅር (37.5) የሚቀርብ ሪፖርት',
        descEn: 'Generate unified financial & inventory audit pack for General Assembly'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'auditor' }
  },
  elders_council: {
    id: 'elders_council',
    category: 'governance_office',
    titleAm: 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)',
    titleEn: 'Elders Council (Executive Board)',
    whoUsesAm: 'የሽማግሌዎች ጉባኤ ሰብሳቢ፣ አባላት እና ዋና አዲሚን',
    whoUsesEn: 'Elders Council Chair, Executive Members & Super Admin',
    summaryAm:
      'የአጥቢያ ቤተ ክርስቲያን ከፍተኛ አስፈጻሚ አካል (12 አባላት — ሐሙስ ምሽት ቋሚ ስብሰባ)፤ የጠቅላላ ጉባኤና የሽማግሌዎች ጉባኤ ውሳኔዎችን፣ ከዘርፎች የቀረቡ ሰነዶችን እና የተጠቃለሉ ሪፖርቶችን የሚያስፈጽም ገጽ ነው።',
    summaryEn:
      'Executive governance workspace for the 12-member Elders Council: Thursday meetings, General Assembly quorum/voting, submission approvals, and all-pages executive reports.',
    stepsAm: [
      'በ"ውሳኔና ድምፅ (20–37)" ትር ውስጥ የጠቅላላ ጉባኤን (የ15 ቀን ጥሪ እና >50% ምልዓተ ጉባኤ) እና የሐሙስ ጉባኤን ድምፅና ውሳኔ ይመዝግቡ።',
      'በ"የቀረቡ ሰነዶች እና ውሳኔ" ትር ከመንፈሳዊ ዘርፍ፣ ከጽ/ቤት፣ ከፋይናንስና ከልማት የቀረቡ ዕቅዶችና ሪፖርቶችን ያጽድቁ ወይም በአስተያየት ይመልሱ።',
      'በ"የሁሉም ገጽ የተጠቃለለ ሪፖርት" ትር የመላ ቤተክርስቲያኒቱን ሪፖርት በExcel፣ PDF፣ Word ወይም PowerPoint ያውርዱ።',
      'በ"የሽማግሌዎች መዋቅር (23.1)" እና "መሪዎች / ኮሚቴ" ትር የ12ቱን አባላት ምርጫ ዘመን (4 ዓመት) እና የ24ቱን ተግባራት አፈጻጸም ይከታተሉ።'
    ],
    stepsEn: [
      'Open "Governance Execution (20–37)" to run General Assembly 15-day notice/quorum checks and Thursday Elders Council consensus or votes.',
      'Open "Council Submissions" to approve, endorse for General Assembly, or return reports sent by Spiritual Council or Vice-Chair units.',
      'Open "Executive Consolidated Report" to export unified church-wide Excel, PDF, Word, or PPT reports.',
      'Track the 12 Elders Council members, 4-year election terms, and Article 23.1 mandates in "Council Members" & "Charter (23.1)".'
    ],
    keyButtons: [
      {
        labelAm: 'ውሳኔና ድምፅ (20–37)',
        labelEn: 'Governance Execution',
        descAm: 'የጉባኤ ስብሰባ ምልዓተ ጉባኤ፣ ድምፅ፣ ምክር/ሥርዓት እና የኅብረት መመሪያ',
        descEn: 'Run Assembly/Council sessions, quorum voting, pastoral care & union directives'
      },
      {
        labelAm: 'የቀረቡ ሰነዶች እና ውሳኔ',
        labelEn: 'Submissions & Approvals',
        descAm: 'ከመንፈሳዊ ዘርፍና ከጽ/ቤት የመጡ ዕቅድ/ሪፖርቶችን ማጽደቅ ወይም መመለስ',
        descEn: 'Approve, endorse for Assembly, or return unit submissions'
      },
      {
        labelAm: 'የሁሉም ገጽ የተጠቃለለ ሪፖርት',
        labelEn: 'Executive Reports',
        descAm: 'ሁሉንም የቤተክርስቲያን ገጾች በአንድ ላይ በExcel/PDF/Word/PPT ያወጣል',
        descEn: 'Download consolidated multi-format reports across all pages'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'elders_council' }
  },

  office: {
    id: 'office',
    category: 'governance_office',
    titleAm: 'ጽሕፈት ቤት (ጸሐፊ እና መዝገብ ቤት)',
    titleEn: 'Church Office (Secretary & Central Records)',
    whoUsesAm: 'የአጥቢያ ጸሐፊ፣ የጽሕፈት ቤት ኃላፊ እና ዋና አዲሚን',
    whoUsesEn: 'Church Secretary, Office Head & Super Admin',
    summaryAm:
      'የቤተክርስቲያኒቱን ዋና የአባላት ቋት፣ ኦፊሴላዊ ደብዳቤዎችን (መሸኛ/ምስክር ወዘተ)፣ የማኅተም አጠቃቀም መዝገብ፣ የምርጫ ርክክብ እና የሰብሳቢ ጣምራ ወጪ ማጽደቂያ የሚመራ ገጽ ነው።',
    summaryEn:
      'Manages the Church Master Member Registry, official letters (with linked family records), correspondence & seal log, leadership handovers, and Chair disbursement sign-offs.',
    stepsAm: [
      'በ"የቤተክርስቲያን ዋና ቋት" ትር የአባላትን ዝርዝር (ከቤተሰብ ኮድ፣ ቻፕል፣ ጥምቀት፣ የጌታ እራት እና አስራት ጋር) ይመዝግቡ ወይም በExcel ይጫኑ።',
      'በ"ኦፊሴላዊ ደብዳቤዎች" ትር ለአባላት መሸኛ ወይም ደብዳቤ ሲጽፉ የቤተሰቡ ሙሉ ሁኔታ ከቋቱ በዝርዝር አረፍተ ነገር ተያይዞ ይጻፋል።',
      'በ"ውሳኔና ድምፅ / ጸሐፊ ዴስክ" ትር ገቢ/ወጪ ደብዳቤዎችን፣ የማኅተም አጠቃቀምን (26.1.9)፣ የምርጫ ርክክብን እና የወጪ ፊርማዎችን ያስተዳድሩ።',
      'በ"ደንብና ሥልጣን (26)" ትር የጸሐፊውን ሕገ-ደንብ ተግባራት ይመልከቱ እና ከጽ/ቤቱ ወደ ሽማግሌዎች ጉባኤ ሰነድ ይላኩ።'
    ],
    stepsEn: [
      'Maintain all members and family codes in "Church Master Registry" with Excel import/export.',
      'Compose official church letters and transfer documents in "Official Letters" (automatically pulls full family records as clean narrative prose).',
      'Log incoming/outgoing correspondence, church seal custody (Art. 26.1.9), handovers, and expenditure approvals in "Governance Execution".',
      'Submit office plans and reports directly to the Elders Council Chair via "Submit to Authority".'
    ],
    keyButtons: [
      {
        labelAm: 'የቤተክርስቲያን ዋና ቋት',
        labelEn: 'Church Master Registry',
        descAm: 'የሁሉም 10 ቻፕሎች አባላትና ቤተሰቦች ዋና የመረጃ ቋት',
        descEn: 'Central member and family database across all 10 chapels'
      },
      {
        labelAm: 'ኦፊሴላዊ ደብዳቤዎች',
        labelEn: 'Official Letters',
        descAm: 'መሸኛ እና ማስረጃ ደብዳቤዎችን ከቤተሰብ መረጃ ጋር በራስ-ሰር ያዘጋጃል',
        descEn: 'Generate transfer & confirmation letters with linked family details'
      },
      {
        labelAm: 'ውሳኔና ድምፅ / ጸሐፊ (26)',
        labelEn: 'Secretary & Governance Desk',
        descAm: 'የማኅተም መዝገብ፣ የደብዳቤ ቁጥር፣ የርክክብ ሰነድ እና የወጪ ማጽደቂያ',
        descEn: 'Seal register, correspondence log, handovers, and joint sign-off'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'office' }
  },

  holistic_community: {
    id: 'holistic_community',
    category: 'governance_office',
    titleAm: 'ሁለንተናዊ ማሕበረሰብ አገልግሎት (አንቀጽ 34)',
    titleEn: 'Holistic Community Service (Art. 34)',
    whoUsesAm: 'የሁለንተናዊ ማሕበረሰብ ሰብሳቢ/አስተባባሪ (በምክትል ሰብሳቢ ተጠሪነት)',
    whoUsesEn: 'Holistic Service Chair & Coordinator (Reports via Vice Chair)',
    summaryAm:
      'ከልማት ዘርፍ ጋር በመተባበር የማሕበረሰብ ልማት፣ አቅም ግንባታ እና የNGO/መንግሥት አጋርነት ሥራዎችን የሚያደራጅና ዕቅዱን በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ የሚያቀርብ ገጽ ነው።',
    summaryEn:
      'Coordinates community outreach, capacity building, and NGO/government partnerships alongside the Development sector, routing proposals via the Vice Chair.',
    stepsAm: [
      'ከላይ ባለው የሥር ክፍል ማጠቃለያ የልማት ዘርፍን (1.1.1.1) አፈጻጸም በቀጥታ ይመልከቱ።',
      'አባላትን፣ ኮሚቴን (3–7 አባላት፣ 4 ዓመት ዘመን)፣ ተግባራትን እና ፋይናንስን በየትራቸው ይመዝግቡ።',
      'ዓመታዊ ዕቅድን ሞልተው በ"ለበላይ አካል መላኪያ" ትር በምክትል ሰብሳቢ በኩል ወደ ሽማግሌዎች ጉባኤ ይላኩ።'
    ],
    stepsEn: [
      'View Development sub-unit progress directly from the overview table.',
      'Manage department members, 4-year committee leaders (3–7), activities, and finances.',
      'Submit plans and budgets via the Vice Chair directly to the Elders Council.'
    ],
    keyButtons: [
      {
        labelAm: 'ለበላይ አካል መላኪያ',
        labelEn: 'Submit to Authority',
        descAm: 'ዕቅድና በጀት በምክትል ሰብሳቢ በኩል ለሽማግሌዎች ጉባኤ ይልካል',
        descEn: 'Send plans and budget requests through the Vice Chair'
      },
      {
        labelAm: 'ደንብና ሥልጣን (34)',
        labelEn: 'Mandates & Rules (Art. 34)',
        descAm: 'የአንቀጽ 34 ኃላፊነትን እና የኮሚቴውን ሕጋዊ ደንብ ያሳያል',
        descEn: 'Displays Article 34 mandates and operational rules'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'holistic_community' }
  },

  development: {
    id: 'development',
    category: 'governance_office',
    titleAm: 'የልማት ዘርፍ (በሁለንተናዊ አገልግሎት ሥር)',
    titleEn: 'Development Sector',
    whoUsesAm: 'የልማት ዘርፍ መሪ፣ ኮሚቴ እና ባለሙያዎች',
    whoUsesEn: 'Development Head, Committee & Project Staff',
    summaryAm:
      'የቤተክርስቲያኒቱን የግንባታ፣ የማሻሻያ እና የገቢ ማስገኛ ፕሮጀክቶች፣ የኮሚቴ አባላት፣ ወጪና ገቢ እንዲሁም ዓመታዊ ዕቅድ የሚከታተል ገጽ ነው።',
    summaryEn:
      'Manages construction, facility upgrades, income-generating projects, project budgets, and committee work under Holistic Community Service.',
    stepsAm: [
      'የልማት ኮሚቴ አባላትንና ባለሙያዎችን በ"መሪዎች" እና "አባላት" ትር ይመዝግቡ።',
      'የግንባታና የፕሮጀክት እንቅስቃሴዎችን በ"ተግባራት"፣ ገቢና ወጪውን ደግሞ በ"ፋይናንስ" ይመዝግቡ።',
      'የልማት ዕቅድና የበጀት ጥያቄን በ"ለበላይ አካል መላኪያ" ወደ ሁለንተናዊ አገልግሎት/ሽማግሌዎች ጉባኤ ይላኩ።'
    ],
    stepsEn: [
      'Register project committee members and specialists under "Members" and "Leaders".',
      'Track field inspections, builds, and finances under "Activities" and "Finances".',
      'Submit project proposals and budgets up to Holistic Service / Elders Council.'
    ],
    keyButtons: [
      {
        labelAm: 'ፋይናንስ እና ደረሰኝ',
        labelEn: 'Project Finances',
        descAm: 'የልማት ፈንድ ገቢ፣ የዕቃ ግዢ እና የባለሙያ ክፍያ መዝገብ',
        descEn: 'Track development fund income, materials, and contractor expenses'
      },
      {
        labelAm: 'ዕቅድና ክንውን',
        labelEn: 'Plans & Progress',
        descAm: 'የልማት ፕሮጀክቶችን ዓመታዊ ዕቅድና የሩብ ዓመት ክንውን መከታተያ',
        descEn: 'Manage annual development milestones and quarterly actuals'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'development' }
  },

  admin_finance: {
    id: 'admin_finance',
    category: 'governance_office',
    titleAm: 'አስተዳደር፣ ፋይናንስ፣ የሰው ኃብት እና ገለልተኛ ኦዲተር (አንቀጽ 36–37)',
    titleEn: 'Administration, Finance, HR & Independent Auditor (Art. 36–37)',
    whoUsesAm: 'የፋይናንስ ኃላፊ፣ ገንዘብ ያዥ/ሂሳብ ሹም፣ የሰው ኃብት፣ ንብረት ክፍል እና ገለልተኛ ኦዲተር',
    whoUsesEn: 'Finance Head, Treasurer, Accountant, HR/Assets Officer & Independent Auditor',
    summaryAm:
      'የሙሉ ጊዜ አገልጋዮችና ሠራተኞች ምደባና መቀየሪያ፣ ወርሃዊ ደመወዝ (Payroll)፣ ቋሚና አላቂ ንብረት ቆጠራ፣ የወጪ ሂሳብ መዝገብ እና የገለልተኛ ኦዲተር የሰኔ 30 መዝጊያ የሚሠራበት ዋና ክፍል ነው።',
    summaryEn:
      'Complete operations for HR & Minister Assignment Switcher, Monthly Payroll, Church Assets Inventory, Income/Expense Ledger, Independent Auditor Verification, and Sene 30 Fiscal Closing.',
    stepsAm: [
      'በ"የሰው ኃብት (HR)" ትር ሙሉ ጊዜ አገልጋዮችን፣ ሠራተኞችን እና ሚሽነሪዎችን ይመዝግቡ፤ የአገልግሎት ቦታቸውንም በ"ምደባ መቀየሪያ" ወዲያውኑ ወደየዘርፉ ይቀይሩ።',
      'በ"ወርሃዊ ደመወዝ" ትር የየወሩን የደመወዝ ወረቀት (Payroll) ያዘጋጁና ክፍያውን በአንድ ጊዜ ወደ ፋይናንስ መዝገብ ያስገቡ።',
      'በ"ንብረት መዝገብ" ትር የቤተክርስቲያን ቋሚና አላቂ ንብረቶችን ይመዝግቡና የቆጠራ ቀናቸውን ይከታተሉ።',
      'በ"ኦዲተር እና ሰኔ 30 መዝጊያ (37)" ትር ገለልተኛ ኦዲተሩ እያንዳንዱን የሂሳብ መዝገብና ንብረት አረጋግጦ የሰኔ 30 ዓመታዊ መዝጊያና የኅብረት መቶኛ (%) ያጸድቃል።'
    ],
    stepsEn: [
      'Manage full-time ministers, staff, and missionaries in "HR", and reassign them across sectors with the live Assignment Switcher.',
      'Run monthly payroll in "Payroll" and post salary expenses cleanly to the finance ledger.',
      'Register fixed and consumable church assets in "Asset Register" with inventory tracking.',
      'Use "Auditor & Sene 30 Closing (37)" so the Independent Auditor verifies ledger rows/assets and finalizes Sene 30 closing & Union remittance %.'
    ],
    keyButtons: [
      {
        labelAm: 'የሰው ኃብትና ምደባ መቀየሪያ',
        labelEn: 'HR & Assignment Switcher',
        descAm: 'አገልጋዮችን በየዘርፉ ይመድባል፤ ምደባ ሲቀየር በየዘርፉ ራስ-ሰር ይዘምናል',
        descEn: 'Assign or reassign ministers across sectors and sync automatically'
      },
      {
        labelAm: 'ወርሃዊ ደመወዝ & ንብረት',
        labelEn: 'Payroll & Assets',
        descAm: 'የደመወዝ ፔሮል ያወጣል፤ ቋሚና አላቂ ንብረቶችን ይቆጥራል',
        descEn: 'Calculate monthly payroll and inventory church assets'
      },
      {
        labelAm: 'ኦዲተር እና ሰኔ 30 (አንቀጽ 37)',
        labelEn: 'Auditor & Fiscal Closing',
        descAm: 'የኦዲተር "ተረጋግጧል / ምልክት" እና የሰኔ 30 የሂሳብ መዝጊያ',
        descEn: 'Per-record Auditor verify/flag actions and Sene 30 closing'
      }
    ],
    tipAm: 'በአንቀጽ 22.2 መሠረት ደመወዝ የሚከፈላቸው ሠራተኞች በሽማግሌዎች ጉባኤ/ኮሚቴ ምርጫ ውስጥ እንዳይገቡ ሲስተሙ ማስጠንቀቂያ ያሳያል።',
    tipEn: 'Paid employees are automatically flagged under Art. 22.2 if added to elected governance committees.',
    navTarget: { kind: 'unit', unitId: 'admin_finance' }
  },

  // ==================== SPIRITUAL COUNCIL & MINISTRIES ====================
  spiritual_council: {
    id: 'spiritual_council',
    category: 'spiritual_ministries',
    titleAm: 'የመንፈሳዊ ዘርፍ ጉባኤ (አንቀጽ 27)',
    titleEn: 'Spiritual Council (Art. 27)',
    whoUsesAm: 'የመንፈሳዊ ዘርፍ ኃላፊ (መጋቢ)፣ አስተባባሪዎች እና የዘርፎች ተወካዮች',
    whoUsesEn: 'Spiritual Sector Head (Pastor), Coordinators & Ministry Heads',
    summaryAm:
      'ከወንጌል፣ ዲያቆናት፣ ሴቶች፣ ወጣቶች፣ ልጆች፣ 10 ቻፕሎች፣ ፍቅርና ርኅራሄ እና ትምህርት ቤቶች የሚመጡ ዕቅዶችንና ሪፖርቶችን የሚመረምር፣ ቋሚ የሥራ ዕቅድን (Master Plan) የሚመራ እና መንፈሳዊ ሥርዓቶችን የሚከታተል ማዕከላዊ ገጽ ነው።',
    summaryEn:
      'Oversees all 12 spiritual ministries and 10 chapels: Master Plan Sheet, Quarterly Comparison Chart, Pending Submission Reviews, and Article 27 spiritual ordinances.',
    stepsAm: [
      'በ"አጠቃላይ እይታ" ትር የ12ቱን መንፈሳዊ ዘርፎችና የ10ሩን ቻፕሎች አፈጻጸም በቻርትና በሠንጠረዥ ይመልከቱ።',
      'በ"የ2019 ቋሚ ዕቅድ (Master Plan)" ትር የቤተክርስቲያንን ሙሉ ዕቅድ (በዋና ጽ/ቤት እና በየ10ሩ ቻፕሎች) ይሙሉ ወይም በExcel ያውርዱ።',
      'በ"የቀረቡ ሰነዶች ግምገማ" ትር ከዘርፎችና ከቻፕሎች የመጡ ዕቅድና ሪፖርቶችን ያጽድቁ ወይም ወደ "ሽማግሌዎች ጉባኤ አቅርብ" ብለው ያስተላልፉ።',
      'በ"የሁሉም ዘርፎች አመራሮች" ትር የሁሉንም አገልግሎት ክፍሎች መሪዎችና ታሪካዊ የአመራር ማህደር በአንድ ቦታ ይመልከቱ።'
    ],
    stepsEn: [
      'Check the Overview tab for the Chapel Quarterly Comparison Chart and Consolidated Plans Matrix.',
      'Manage the full church & per-chapel Master Plan Sheet and export formatted Excel sheets.',
      'Open "Pending Review" to approve, return, or forward unit submissions to the Elders Council.',
      'View all sector leaders and historical leaders archive from "All Sector Leaders".'
    ],
    keyButtons: [
      {
        labelAm: 'ቋሚ ዕቅድ (Master Plan)',
        labelEn: 'Spiritual Master Plan',
        descAm: 'የመንፈሳዊ ዘርፉንና የ10ሩን ቻፕሎች ቋሚ ዕቅድና ክንውን በExcel ደረጃ ያስተዳድራል',
        descEn: 'Manage unified and per-chapel spiritual master plan schedules'
      },
      {
        labelAm: 'የቀረቡ ሰነዶች ግምገማ',
        labelEn: 'Review Submissions',
        descAm: 'ከዘርፎች የመጡ ዕቅድ/ሪፖርቶችን ማጽደቅ፣ መመለስ ወይም ለሽማግሌዎች መላክ',
        descEn: 'Approve, return, or escalate ministry reports to Elders Council'
      },
      {
        labelAm: 'ዕቅድ መላኪያ',
        labelEn: 'Plan Dispatcher',
        descAm: 'የጸደቀውን ዕቅድ ለየዘርፎቹ እና ለቻፕሎች ያሰራጫል',
        descEn: 'Distribute approved annual plans directly to ministries and chapels'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'spiritual_council' }
  },

  evangelism: {
    id: 'evangelism',
    category: 'spiritual_ministries',
    titleAm: 'የወንጌል አገልግሎት (ሚሽነሪዎች እና ወርሃዊ መዋጮ)',
    titleEn: 'Evangelism Ministry (Members, Payments & Missionaries)',
    whoUsesAm: 'የወንጌል አገልግሎት መሪ (ወንጌላዊ)፣ አስተባባሪ እና ኮሚቴ',
    whoUsesEn: 'Evangelism Leader (Evangelist), Coordinator & Committee',
    summaryAm:
      'የሁሉም ምዕመናን የወንጌል አገልግሎት አባልነት ሁኔታ፣ የ12 ወራት (ሐምሌ–ሰኔ) የመዋጮ ክፍያ፣ የሚሽነሪዎች ስምሪት እና የሚሽነሪዎች ወርሃዊ ሪፖርት የሚመዘገብበት ገጽ ነው።',
    summaryEn:
      'Tracks church-wide evangelism participation & 12-month (Hamle–Sene) contributions, missionary deployments (local to international), and field reports.',
    stepsAm: [
      'በ"የወንጌል ተሳትፎ ስታቲስቲክስ" ትር ከዋናው ቋት ስንት ምዕመናን በወንጌል አባልነት (የሚከፍሉ/ያልከፈሉ/ያቋረጡ) እንዳሉ በ10 ቻፕል ተከፋፍሎ ይመልከቱ።',
      'በ"የወንጌል ወርሃዊ ክፍያ (ሐምሌ–ሰኔ)" ትር የእያንዳንዱን አባል ወርሃዊ መዋጮ በቀላሉ ምልክት ያድርጉ፤ ጠቅላላው ድምር በራስ-ሰር ይሰላል።',
      'በ"ሚሽነሪዎች" ትር ዓለም አቀፋዊ፣ አገር አቀፋዊ፣ ክልላዊ እና አከባቢያዊ ሚሽነሪዎችን ይመዝግቡ (ከHR ጋር በቀጥታ ይገናኛሉ)።',
      'በ"የሚሽነሪዎች ሪፖርት" ትር ከመስክ የሚላኩ ሪፖርቶችንና የወንጌል ውጤቶችን ይመዝግቡ፤ ዕቅድዎንም ወደ መንፈሳዊ ዘርፍ ይላኩ።'
    ],
    stepsEn: [
      'Review participation stats (Paying, Unpaid, Discontinued, Non-Member) by chapel in "Evangelism Stats".',
      'Record monthly Hamle–Sene contributions per member in "Monthly Payments".',
      'Manage missionaries across International, National, Regional, and Local scopes (auto-synced with HR).',
      'Log field reports in "Missionary Reports" and submit plans to Spiritual Council.'
    ],
    keyButtons: [
      {
        labelAm: 'ወርሃዊ ክፍያ (ሐምሌ–ሰኔ)',
        labelEn: 'Monthly Payment Grid',
        descAm: 'የ12 ወራት የወንጌል አገልግሎት መዋጮ መመዝገቢያና ማጠቃለያ',
        descEn: 'Track 12-month Hamle–Sene evangelism contributions'
      },
      {
        labelAm: 'ሚሽነሪዎች እና ሪፖርት',
        labelEn: 'Missionaries & Reports',
        descAm: 'የሚሽነሪዎችን ስምሪት፣ ድጋፍ እና የወንጌል መስክ ሪፖርቶችን ያስተዳድራል',
        descEn: 'Manage missionary deployments and outreach field reports'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'evangelism' }
  },

  deacons: {
    id: 'deacons',
    category: 'spiritual_ministries',
    titleAm: 'የዲያቆናት አገልግሎት (አንቀጽ 35)',
    titleEn: 'Deacons Ministry (Art. 35)',
    whoUsesAm: 'ዋና ዲያቆን እና የ5–7 አባላት የዲያቆናት ኮሚቴ',
    whoUsesEn: 'Head Deacon & 5–7 Member Deacons Committee',
    summaryAm:
      'የእሁድ አምልኮና ፕሮግራም ሥርዓት፣ የመባ/አሥራት/በኩራት ዕለታዊ ስብሰባ፣ የጌታ እራትና ጥምቀት ዝግጅት፣ የመስተንግዶና የግቢ ውበት እንዲሁም የህሙማን ጉብኝት የሚመዘገብበት ገጽ ነው።',
    summaryEn:
      'Coordinates Sunday worship order, daily offering/tithe/firstfruits collection handoff (Art. 35.1.2), Lord’s Supper & baptism prep, hospitality, and visitation.',
    stepsAm: [
      'በ"መሪዎች" ትር ከ5 እስከ 7 የዲያቆናት ኮሚቴ አባላትን (የ3 ዓመት ዘመን) በአንቀጽ 35 መሠረት ያደራጁ።',
      'በ"አገልግሎት ተግባራት" የጌታ እራት ዝግጅት፣ የህሙማን ጉብኝት፣ የሀዘን ማጽናናትና የመስተንግዶ ሥራዎችን ይመዝግቡ።',
      'በ"ፋይናንስ" የመባ፣ የጌታ እራት ወጪ እና የድጋፍ ገንዘብን መዝግበው በዕለቱ ለገንዘብ ያዥ መተላለፉን ያረጋግጡ።'
    ],
    stepsEn: [
      'Organize the 5–7 member Deacons Committee (3-year term) under "Leaders".',
      'Record Sunday service order, Lord’s Supper prep, hospital visits, and hospitality under "Activities".',
      'Log offerings, Lord’s Supper supplies, and support transactions under "Finances".'
    ],
    keyButtons: [
      {
        labelAm: 'መሪዎች (5–7 ኮሚቴ)',
        labelEn: 'Leaders (5–7 Committee)',
        descAm: 'የአንቀጽ 35 የዲያቆናት ኮሚቴ ብዛትና 3 ዓመት ዘመን ማረጋገጫ',
        descEn: 'Enforces 5–7 committee size and 3-year term tracking'
      },
      {
        labelAm: 'ደንብና ሥልጣን (35)',
        labelEn: 'Art. 35 Charter',
        descAm: '5ቱን የዲያቆናት ሕገ-ደንብ ተግባራት ያሳያል',
        descEn: 'Displays all 5 constitutional deacon duties'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'deacons' }
  },

  women_ministry: {
    id: 'women_ministry',
    category: 'spiritual_ministries',
    titleAm: 'የሴቶች አገልግሎት (አንቀጽ 28–29)',
    titleEn: 'Women’s Ministry (Art. 28–29)',
    whoUsesAm: 'የሴቶች አገልግሎት ሰብሳቢ፣ ሙሉ ጊዜ አስተባባሪ እና ሥራ አስፈጻሚ (3–9)',
    whoUsesEn: 'Women’s Ministry Chair, Full-Time Coordinator & Executive Committee (3–9)',
    summaryAm:
      'ከ29 ዓመት በላይ የሆኑና ባለትዳር ሴት አባላትን ከዋናው ቋት በ1-ክሊክ የሚያስገባ፣ የደቀ መዝሙርነትና ክህሎት ፕሮግራሞችን፣ ፋይናንስን እና የአንቀጽ 28–29 ደንብን የሚያስተዳድር ገጽ ነው።',
    summaryEn:
      'Syncs eligible women (age >29 or married under 29) in 1 click from Master Registry, tracks discipleship/skills programs, finances, and Art. 28–29 bylaws.',
    stepsAm: [
      'በ"የሴቶች ደንብ (28–29)" ትር ላይ ያለውን "ብቁ የሆኑ ሴቶችን አስገባ (28.1–28.2)" ቁልፍ በመጫን ከዋናው ቋት በ1-ክሊክ ያዘምኑ።',
      'በ"መሪዎች" ትር የ3–9 አባላት ሥራ አስፈጻሚ ኮሚቴን (የ3 ዓመት ዘመን) ያደራጁ።',
      'የጸሎት ቀን፣ የክህሎት ስልጠናና የቤተሰብ ጉብኝት ተግባራትን እና ወጪ/ገቢውን በየክፍላቸው ይመዝግቡ።',
      'ዓመታዊ ዕቅድና ሪፖርትን ወደ መንፈሳዊ ዘርፍ ይላኩ።'
    ],
    stepsEn: [
      'In "Women Charter (28–29)", click "Sync Qualifying Women (28.1–28.2)" to pull eligible members automatically.',
      'Manage the 3–9 member Executive Committee (3-year term) in "Leaders".',
      'Log prayer days, skills trainings, visits, and finances in their tabs.',
      'Submit plans and reports upward to Spiritual Council.'
    ],
    keyButtons: [
      {
        labelAm: 'ብቁ ሴቶችን በ1-ክሊክ አስገባ (28.1–28.2)',
        labelEn: '1-Click Qualifying Sync',
        descAm: 'ከዋናው ቋት ከ29 ዓመት በላይና ባለትዳር ሴቶችን በራስ-ሰር ይለያል',
        descEn: 'Auto-filters Master Registry women >29 or married under 29'
      },
      {
        labelAm: 'የሴቶች ደንብ (28–29)',
        labelEn: 'Women Charter (28–29)',
        descAm: 'የሴቶች አገልግሎት ጠቅላላ ጉባኤ፣ አባልነትና ዓላማ ዝርዝር',
        descEn: 'Shows Art. 28–29 membership criteria and governance rules'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'women_ministry' }
  },

  youth_ministry: {
    id: 'youth_ministry',
    category: 'spiritual_ministries',
    titleAm: 'የወጣቶች አገልግሎት (አንቀጽ 30–31)',
    titleEn: 'Youth Ministry Portal (Art. 30–31)',
    whoUsesAm: 'የወጣቶች አገልግሎት አስተባባሪ (PIN 3214)፣ የወጣቶች መሪዎች (PIN 3204) እና ዋና አዲሚን',
    whoUsesEn: 'Youth Coordinator, Youth Leaders & Super Admin',
    summaryAm:
      '7ቱን የመዘምራን ህብረቶች፣ የመዝሙር መሪዎችን፣ የመቅህማና ቢቲሲፒ ደቀ መዝሙርነትን፣ ከዋናው ቋት ዕድሜ 15–29 ወጣቶችን፣ ዕቅድን እና የግብ ስምምነትን በአንድ የሚያስተዳድር ገጽ ነው።',
    summaryEn:
      'Complete Youth portal: 7 Choirs, Worship Leaders, Mekhma & BTCP Discipleship, 15–29 Youth Sync, Committee Leaders (3–7), Finances, Plans & Performance Agreement.',
    stepsAm: [
      'አስተባባሪው ከላይ በሚታየው "የአስተባባሪ ገጽ" መመሪያ መስጠትና የመሪዎችን PIN ማስተካከል ይችላል።',
      'በ"የመዘምራን ህብረት" ትር 7ቱን የመዘምራን ቡድኖች (ሀ–መ፣ ሴቶች፣ ፋሬስ፣ ባማ) በየክፍላቸው ይመዝግቡ ወይም በExcel ይጫኑ።',
      'በ"የመዝሙር መሪዎች" እና "ደቀ መዝሙርነት (መቅህማ/BTCP)" ትሮች አገልጋዮችንና ተማሪዎችን ይከታተሉ።',
      'በ"የወጣቶች አባላት" ትር ከዋናው ቋት ዕድሜያቸው 15–29 የሆኑ ወጣቶችን በ1-ክሊክ ማስገባት፣ ዕቅድ መሙላትና ወደ መንፈሳዊ ዘርፍ መላክ ይቻላል።'
    ],
    stepsEn: [
      'Youth Coordinator can issue directives and update Youth PINs inside "Coordinator Page".',
      'Manage all 7 Choir groups individually with Excel/CSV import and export in "Choirs".',
      'Track Worship Leaders and Mekhma/BTCP students in their dedicated tabs.',
      'Sync ages 15–29 from Master Registry in "Youth Members", track Plans, and submit to Spiritual Council.'
    ],
    keyButtons: [
      {
        labelAm: 'የመዘምራን ህብረት (7 ቡድኖች)',
        labelEn: 'Choir Fellowships',
        descAm: 'እያንዳንዱ የመዘምራን ቡድን በራሱ ሠንጠረዥ እና Excel ማስገቢያ',
        descEn: 'Manage all 7 choir groups with CSV/Excel support'
      },
      {
        labelAm: 'ደቀ መዝሙርነት (መቅህማ/BTCP)',
        labelEn: 'Discipleship',
        descAm: 'የመቅህማና የBTCP ትምህርት ተከታታዮችን ሁኔታ መከታተያ',
        descEn: 'Track Mekhma & BTCP students and study completion'
      },
      {
        labelAm: 'የግብ ስምምነት (Agreement)',
        labelEn: 'Performance Agreement',
        descAm: 'ከዕቅድ በቀጥታ የሚሠራ የወጣቶች የግብ ስምምነት ሰነድ',
        descEn: 'Print/manage the Youth sector goal agreement'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'youth_ministry' }
  },

  children_ministry: {
    id: 'children_ministry',
    category: 'spiritual_ministries',
    titleAm: 'የልጆች አገልግሎት እና ሰንበት ትምህርት ቤት (አንቀጽ 32–33)',
    titleEn: 'Children Ministry & Sunday School Portal (Art. 32–33)',
    whoUsesAm: 'የልጆች አስተባባሪ (5679)፣ የልጆች መሪዎች (5678)፣ መምህራን እና ዋና አዲሚን',
    whoUsesEn: 'Children Coordinator, Leaders, Sunday School Teachers & Super Admin',
    summaryAm:
      'ከ0–14 ዓመት ልጆችን ቋት፣ የሰንበት ትምህርት ቤት ክፍሎችንና ውጤት (100%)፣ ሳምንታዊ አተንዳንስ፣ የጸሎት/መዝሙር/ድራማ ቡድኖችን፣ የወንጌልና ርኅራሄ ተሳትፎን እና የመምህራን PIN የሚያስተዳድር ሙሉ ፖርታል ነው።',
    summaryEn:
      'Full portal for Ages 0–14 Church Children Registry, Sunday School classes/grades, weekly attendance, 4 children groups, Evangelism & Compassion tracking, and Teacher PINs.',
    stepsAm: [
      'በ"የልጆች ቋት (0–14)" ትር ሁሉንም የቤተክርስቲያን ልጆች መዝግበው ከ7–14 ዓመት ያሉትን በቀጥታ ወደ ሰንበት ት/ቤት ክፍል ያስገቡ።',
      'በ"ክፍሎች & ውጤት" ትር (መምህሩም ሲገባ የራሱን ክፍል) የ100% ምዘና ነጥቦችን ይሙሉ ወይም በExcel ይጫኑ/ያውርዱ።',
      'በ"አተንዳንስ" ትር የየሳምንቱን መገኘት (P / A / E) በአንድ ጊዜ ምልክት ያድርጉ።',
      'በ"የወንጌል አገልግሎት"፣ "ፍቅርና ርኅራሄ"፣ "ሽልማት" እና "ዕቅድ/ሪፖርት" ትሮች ሌሎች የልጆች አገልግሎቶችን መዝግበው ለመንፈሳዊ ዘርፍ ይላኩ።'
    ],
    stepsEn: [
      'Register ages 0–14 in "Church Children Registry" and enroll ages 7–14 directly into Sunday School classes.',
      'Record 100-point scores in "Classes & Scores" (teachers see their assigned class directly).',
      'Mark weekly attendance (Present / Absent / Excused) in "Attendance & Tracking".',
      'Track Children Evangelism, Compassion, Top Achievers, Plans, and submit reports to Spiritual Council.'
    ],
    keyButtons: [
      {
        labelAm: 'የልጆች ቋት (0–14)',
        labelEn: 'Children Registry (0–14)',
        descAm: 'ልጆችን መመዝገብ፣ ማረም እና ወደ ሰንበት ት/ቤት ክፍል ማስገባት',
        descEn: 'Register children and enroll eligible ages into Sunday School'
      },
      {
        labelAm: 'ክፍሎች & ውጤት / አተንዳንስ',
        labelEn: 'Classes & Attendance',
        descAm: 'የየክፍሉ ውጤት፣ ደረጃ (Rank) እና ሳምንታዊ መገኘት መቆጣጠሪያ',
        descEn: 'Manage scores, automatic ranking, and weekly attendance'
      },
      {
        labelAm: 'መምህራን & PIN',
        labelEn: 'Teachers & PINs',
        descAm: 'መምህራንን ከክፍላቸውና ከግል PIN ቁልፋቸው ጋር ማስተዳደር',
        descEn: 'Assign teachers to classes and manage teacher PINs'
      }
    ],
    tipAm: 'መምህር በራሱ PIN ሲገባ የሚታየው የራሱ ክፍል፣ የተማሪዎች ውጤትና አተንዳንስ ብቻ ነው።',
    tipEn: 'When a Sunday School teacher logs in, they see a focused view of their own assigned class scores and attendance.',
    navTarget: { kind: 'unit', unitId: 'children_ministry' }
  },

  chapels_dept: {
    id: 'chapels_dept',
    category: 'spiritual_ministries',
    titleAm: 'ቻፕሎች (10ሩ አጥቢያ ማዕከላት)',
    titleEn: 'Chapels Hub (All 10 Chapels)',
    whoUsesAm: 'የየቻፕሉ መሪዎች (በየቻፕሉ PIN)፣ የመንፈሳዊ ዘርፍ እና ዋና አዲሚን',
    whoUsesEn: 'Chapel Leaders (per-chapel PIN), Spiritual Council & Super Admin',
    summaryAm:
      'የ10ሩን ቻፕሎች (ኤልሮኢ፣ ኤዴን፣ ኤማሁስ፣ ሻሎም፣ አቤንኤዘር፣ ርኆቦት፣ ኤልሻዳይ፣ ያህዌ፣ መሐል አጥቢያ፣ ቤቴል) ቤተሰቦች፣ አባላት፣ ልጆች፣ ወጣቶች፣ ሴቶች፣ 7 የመሪዎች ቡድኖች፣ ዕቅድና ግብ ስምምነት የሚያስተዳድር ገጽ ነው።',
    summaryEn:
      'Unified hub for all 10 chapels—or locked single-chapel view on chapel login—covering Households, Members, Children, Youth, Women, 7 Leader Groups, Plans & Performance Agreements.',
    stepsAm: [
      'ከላይ ወይም ከማውጫው አንድ ቻፕል ሲከፈት (ወይም በቻፕል PIN ሲገቡ) መረጃው የዚያን ቻፕል ብቻ ሆኖ ይታያል።',
      'በ"አባላት ቋት" እና "ልጆች ቋት" ቤተሰቦችንና ልጆችን በቻፕሉ ኮድ መዝግቡ፤ ወጣቶች (15–29) እና ሴቶች በራስ-ሰር በትራቸው ተለይተው ይታያሉ።',
      'በ"የቻፕል መሪዎች (7 ክፍሎች)" የአባት መሪዎች፣ የሴቶች፣ ወጣቶች፣ ልጆች፣ ወንጌል፣ ርኅራሄ እና ዲያቆናትን ይመዝግቡ።',
      'በ"ዕቅድና ክንውን" እና "የግብ ስምምነት" የቻፕሉን ዕቅድ ሞልተው በ"ለመንፈሳዊ ዘርፍ መላኪያ" ወደ ላይ ይላኩ።'
    ],
    stepsEn: [
      'Select any chapel from the 10-chapel directory (or log in with a chapel PIN to scope directly to that chapel).',
      'Manage chapel Members and Children; Youth (15–29) and Women views filter automatically.',
      'Record the 7 Chapel Leadership Groups under "Chapel Leaders".',
      'Complete Chapel Plans & Performance Agreements and submit reports to Spiritual Council.'
    ],
    keyButtons: [
      {
        labelAm: 'የ10ሩ ቻፕሎች ማውጫ',
        labelEn: '10 Chapels Directory',
        descAm: 'የእያንዳንዱን ቻፕል ቤተሰብ፣ አባል፣ ልጅና ወጣት ድምር ያሳያል',
        descEn: 'Compare households, members, children, and youth across all 10 chapels'
      },
      {
        labelAm: 'የቻፕል መሪዎች (7 ክፍሎች)',
        labelEn: 'Chapel Leaders (7 Groups)',
        descAm: 'በ7 የአገልግሎት ክፍሎች የቻፕሉን መሪዎች ለመመዝገብ',
        descEn: 'Manage leaders across the 7 ministry roles within each chapel'
      },
      {
        labelAm: 'ዕቅድና ግብ ስምምነት',
        labelEn: 'Plans & Agreement',
        descAm: 'የቻፕሉን ዓመታዊ ዕቅድ ከመንፈሳዊ ዘርፍ ጋር በአንድ ቅርጽ ያቀናጃል',
        descEn: 'Manage chapel plans and quarterly servant goal agreements'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'chapels_dept' }
  },

  love_compassion: {
    id: 'love_compassion',
    category: 'spiritual_ministries',
    titleAm: 'ፍቅርና ርኅራሄ አገልግሎት',
    titleEn: 'Love & Compassion Ministry',
    whoUsesAm: 'የፍቅርና ርኅራሄ መሪ፣ አስተባባሪ እና ኮሚቴ',
    whoUsesEn: 'Love & Compassion Chair, Coordinator & Committee',
    summaryAm:
      'ቋሚ እና ጊዜያዊ ተረጂ ወገኖችን (ወላጅ አልባ ሕፃናት፣ አረጋውያን፣ የህክምናና የምግብ ድጋፍ ተቀባዮች) የሚመዘግብና የወርሃዊ ድጋፍና የበጀት አጠቃቀምን የሚከታተል ገጽ ነው።',
    summaryEn:
      'Registers Permanent and Temporary beneficiaries (orphans, elderly, medical/food aid) and tracks recurring support distributions and budgets.',
    stepsAm: [
      'በ"ቋሚ እና ጊዜያዊ ተረጂዎች" ትር እያንዳንዱን ተረጂ ቋሚ ወይም ጊዜያዊ ብሎ መዝግቡ፤ የድጋፉን ዓይነትና መጠን ያስገቡ።',
      'በ"አገልግሎት ተግባራት" የምግብ/አልባሳት ድጋፍና የቤት ጉብኝት ሥራዎችን ይመዝግቡ።',
      'በ"ፋይናንስ" የተሰበሰበውን መዋጮና ለተረጂዎች የወጣውን ወጪ መዝግበው ወደ መንፈሳዊ ዘርፍ ሪፖርት ይላኩ።'
    ],
    stepsEn: [
      'Register beneficiaries as Permanent or Temporary in "Beneficiaries" with aid details.',
      'Log distributions, hospital/home visits, and holiday sharing under "Activities".',
      'Track donations and disbursements under "Finances" and submit reports upward.'
    ],
    keyButtons: [
      {
        labelAm: 'ቋሚ እና ጊዜያዊ ተረጂዎች',
        labelEn: 'Beneficiary Registry',
        descAm: 'ቋሚና ጊዜያዊ እርዳታ ተቀባዮችን ለየብቻ መዝግቦ ይቆጣጠራል',
        descEn: 'Separate and track permanent vs. temporary aid recipients'
      },
      {
        labelAm: 'ፋይናንስና መዋጮ',
        labelEn: 'Compassion Finances',
        descAm: 'የእርዳታ ገቢና ለተረጂዎች የተከፈለ ወጪ መዝገብ',
        descEn: 'Monitor compassion contributions and relief payouts'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'love_compassion' }
  },

  men_fellowship: {
    id: 'men_fellowship',
    category: 'spiritual_ministries',
    titleAm: 'የወንዶች መተሳሰብ',
    titleEn: 'Men’s Fellowship',
    whoUsesAm: 'የወንዶች መተሳሰብ ሰብሳቢ፣ ጸሐፊ፣ ገንዘብ ያዥ እና ኮሚቴ',
    whoUsesEn: 'Men’s Fellowship Chair, Secretary, Treasurer & Committee',
    summaryAm:
      'የወንዶች መተሳሰብ አባላትን ከዋናው የቤተክርስቲያን ቋት በ1-ክሊክ ማስገባት፣ የወርሃዊ መዋጮና የሀዘን/ህመም ድጋፍ ሂሳብን እና የጉብኝት ተግባራትን የሚያስተዳድር ገጽ ነው።',
    summaryEn:
      'Manages Men’s Fellowship members (with 1-click Master Registry sync), visitation activities, monthly contributions, and mutual-aid payouts.',
    stepsAm: [
      'በ"አባላት" ትር ከዋናው ቋት ወንዶችን በ1-ክሊክ ማስገባት ወይም አዲስ አባል መጨመር ይቻላል።',
      'በ"ተግባራት" ወርሃዊ ስብሰባዎችንና የታመሙ/የወለዱ/የሀዘን ጉብኝቶችን ይመዝግቡ።',
      'በ"ፋይናንስ" ወርሃዊ መዋጮ ገቢን እና ለድጋፍ የወጣውን ክፍያ መዝግበው ወደ መንፈሳዊ ዘርፍ ሪፖርት ይላኩ።'
    ],
    stepsEn: [
      'Sync male members in 1 click from the Church Master Registry or add members manually.',
      'Record monthly fellowship meetings and hospital/bereavement visits in "Activities".',
      'Track monthly dues and mutual-support payouts in "Finances".'
    ],
    keyButtons: [
      {
        labelAm: 'ከዋናው ቋት አስገባ',
        labelEn: 'Sync from Registry',
        descAm: 'ከቤተክርስቲያን ዋና ቋት አባላትን በቀጥታ ያስገባል',
        descEn: 'Imports eligible members directly from the Master Registry'
      },
      {
        labelAm: 'ፋይናንስና ዕቅድ',
        labelEn: 'Finances & Plans',
        descAm: 'ወርሃዊ መዋጮ እና የድጋፍ ወጪዎችን መከታተያ',
        descEn: 'Manage monthly contributions, aid payments, and plans'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'men_fellowship' }
  },

  women_fellowship: {
    id: 'women_fellowship',
    category: 'spiritual_ministries',
    titleAm: 'የሴቶች መተሳሰብ ዘርፍ (የባል ሚስት)',
    titleEn: 'Women’s Mutual Fellowship',
    whoUsesAm: 'የሴቶች መተሳሰብ ሰብሳቢ፣ ጸሐፊ፣ ገንዘብ ያዥ እና ኮሚቴ',
    whoUsesEn: 'Women’s Fellowship Chair, Secretary, Treasurer & Committee',
    summaryAm:
      'የሴቶች መተሳሰብ አባላትን፣ የወሊድ/ህመም/ሀዘን የመተሳሰብ ጉብኝቶችን፣ ወርሃዊ መዋጮን እና የድጋፍ ክፍያዎችን የሚያስተዳድር ገጽ ነው።',
    summaryEn:
      'Manages Women’s Fellowship members, maternity/hospital/bereavement visits, monthly dues, and mutual-support disbursements.',
    stepsAm: [
      'በ"አባላት" ትር ከዋናው ቋት ብቁ እህቶችን በ1-ክሊክ ማስገባት ወይም በእጅ መጨመር ይቻላል።',
      'በ"ተግባራት" የወሊድ፣ የህመምና የሀዘን ጉብኝቶችንና ወርሃዊ ስብሰባዎችን ይመዝግቡ።',
      'በ"ፋይናንስ" ወርሃዊ መዋጮውንና የተከፈለውን የድጋፍ ገንዘብ ይመዝግቡ።'
    ],
    stepsEn: [
      'Sync eligible women from Master Registry or add fellowship members manually.',
      'Log maternity, illness, and bereavement support visits under "Activities".',
      'Track monthly contributions and member support payouts under "Finances".'
    ],
    keyButtons: [
      {
        labelAm: 'ከዋናው ቋት አስገባ',
        labelEn: 'Sync from Registry',
        descAm: 'ሴት አባላትን ከቤተክርስቲያን ቋት በቀጥታ ያገናኛል',
        descEn: 'Imports eligible women directly from the Master Registry'
      },
      {
        labelAm: 'ፋይናንስና ዕቅድ',
        labelEn: 'Finances & Plans',
        descAm: 'የመተሳሰብ መዋጮ እና የወሊድ/ህመም ድጋፍ ክፍያ መዝገብ',
        descEn: 'Manage dues, aid payouts, and yearly plans'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'women_fellowship' }
  },

  // ==================== SCHOOLS & DEVELOPMENT PROGRAMS ====================
  bible_school: {
    id: 'bible_school',
    category: 'schools_welfare',
    titleAm: 'የመጽሐፍ ቅዱስ ትምህርት ቤት',
    titleEn: 'Bible School Portal',
    whoUsesAm: 'ርዕሰ መምህር / ዲን፣ መምህራን እና አስተዳደር',
    whoUsesEn: 'Bible School Principal / Dean, Instructors & Admin',
    summaryAm:
      'የድግሪና የድፕሎማ ተማሪዎችን (ከCSV/Excel መጫኛ ጋር)፣ የሴሚስተር የትምህርት ክፍያ ውሳኔዎችን (በተለይ በስክሪን ልክ የተመቻቸ አረም)፣ መምህራንን እና ፋይናንስን የሚያስተዳድር ገጽ ነው።',
    summaryEn:
      'Manages Degree & Diploma students (with CSV/Excel import & export), semester tuition/fee decisions, instructors, activities, and school finances.',
    stepsAm: [
      'በ"የመጽሐፍ ቅዱስ ተማሪዎች (ድግሪ/ድፕሎማ)" ትር ተማሪዎችን በአንድ በአንድ መጨመር ወይም በCSV/Excel ፋይል በጅምላ መጫንና ማውረድ ይቻላል።',
      'በ"የሴሚስተር ክፍያ ውሳኔ" ትር የየሴሚስተሩን የትምህርት ክፍያ ውሳኔዎችና የተማሪዎችን ክፍያ ሁኔታ ያስተካክሉ (ለስክሪን በሚመች ቅርጽ ተዘጋጅቷል)።',
      'በ"መምህራን" ትር የት/ቤቱን አስተማሪዎችና የሚያስተምሩትን ኮርስ ይመዝግቡ።',
      'በ"ፋይናንስ" እና "ዕቅድ/ግብ ስምምነት" የትምህርት ቤቱን ክፍያዎች ከፋይናንስ ጋር አገናኝተው ወደ መንፈሳዊ ዘርፍ ሪፖርት ይላኩ።'
    ],
    stepsEn: [
      'Add Degree and Diploma students or batch import/export via CSV/Excel in "Bible School Students".',
      'Review and edit student semester tuition decisions cleanly inside "Semester Fee Decisions".',
      'Track Bible School instructors and assigned subjects in "Instructors".',
      'Link tuition collections to "Finances" and submit plans & reports to Spiritual Council.'
    ],
    keyButtons: [
      {
        labelAm: 'ተማሪዎች (CSV / Excel)',
        labelEn: 'Students & CSV/Excel',
        descAm: 'የድግሪና ድፕሎማ ተማሪዎችን በExcel/CSV መጫኛ እና ማውረጃ',
        descEn: 'Import or export Degree and Diploma rosters via CSV/Excel'
      },
      {
        labelAm: 'የሴሚስተር ክፍያ ውሳኔ',
        labelEn: 'Semester Fee Decisions',
        descAm: 'የተማሪዎችን የሴሚስተር ክፍያ ውሳኔና ክፍያ በቀላሉ ማስተካከያ',
        descEn: 'Mobile & desktop responsive editor for student fee decisions'
      },
      {
        labelAm: 'መምህራን እና ፋይናንስ',
        labelEn: 'Instructors & Finances',
        descAm: 'የመምህራን ዝርዝርና የትምህርት ቤቱ የገቢ/ወጪ መዝገብ',
        descEn: 'Manage school faculty and income/expense ledger'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'bible_school' }
  },

  rehoboth_school: {
    id: 'rehoboth_school',
    category: 'schools_welfare',
    titleAm: 'የርኆቦት መጀመሪያና መካከለኛ ትምህርት ቤት',
    titleEn: 'Rehoboth Primary & Middle School',
    whoUsesAm: 'የት/ቤቱ ርዕሰ መምህር፣ አስተዳደር እና መምህራን',
    whoUsesEn: 'School Principal, Administration & Teachers',
    summaryAm:
      'ከመዋዕለ ሕፃናት (KG 1–3) እስከ 8ኛ ክፍል ያሉ ተማሪዎችን፣ መምህራንንና ሠራተኞችን፣ ወርሃዊ ክፍያና የመምህራን ደመወዝን እንዲሁም ዓመታዊ ዕቅድን የሚያስተዳድር ገጽ ነው።',
    summaryEn:
      'Tracks KG 1–3 through Grade 8 students, teachers, staff, monthly tuition & salaries, parent meetings, and annual school plans.',
    stepsAm: [
      'በ"አባላት" ትር ተማሪዎችን (ከKG እስከ 8ኛ ክፍል)፣ መምህራንንና ሠራተኞችን ይመዝግቡ ወይም በExcel ይጫኑ።',
      'በ"ተግባራት" የወላጆች ስብሰባ፣ የተማሪዎች ሽልማት እና የሴሚስተር ግምገማዎችን ይመዝግቡ።',
      'በ"ፋይናንስ" የምዝገባና ወርሃዊ ክፍያ ገቢን፣ የደመወዝ እና የትምህርት ቁሳቁስ ወጪን ይመዝግቡ።'
    ],
    stepsEn: [
      'Register students (KG–Grade 8), teachers, and school staff in "Members".',
      'Record parent meetings, semester exams, and awards under "Activities".',
      'Track registration/tuition income and salaries/supply costs under "Finances".'
    ],
    keyButtons: [
      {
        labelAm: 'ተማሪዎችና መምህራን',
        labelEn: 'Students & Staff',
        descAm: 'በየክፍሉ ደረጃ የተማሪዎችና የመምህራን ዝርዝር መዝገብ',
        descEn: 'Manage students by grade level along with teachers and staff'
      },
      {
        labelAm: 'ፋይናንስና ዕቅድ',
        labelEn: 'Finances & Plans',
        descAm: 'ወርሃዊ ክፍያ፣ የመምህራን ደመወዝ እና ዓመታዊ ዕቅድ ክትትል',
        descEn: 'Monitor school fees, salaries, and yearly objectives'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'rehoboth_school' }
  },

  youth_children_dev_et1004: {
    id: 'youth_children_dev_et1004',
    category: 'schools_welfare',
    titleAm: 'የወጣቶች እና የልጆች ልማት ኢት 1004 (ET-1004)',
    titleEn: 'Youth & Children Development ET-1004',
    whoUsesAm: 'የኢት 1004 ፕሮጀክት አስተባባሪ፣ የልማት ሠራተኞች እና አማካሪዎች',
    whoUsesEn: 'ET-1004 Project Coordinator, Development Workers & Mentors',
    summaryAm:
      'የኢት 1004 ልማት ፕሮጀክት ተጠቃሚ ልጆችና ወጣቶችን፣ የትምህርት/ጤና/ስነ-ምግብ ድጋፎችን፣ የፕሮጀክት በጀትና ወጪን እና ዓመታዊ ዕቅድን የሚከታተል ገጽ ነው።',
    summaryEn:
      'Manages sponsored children and youth in the ET-1004 project, educational/health/nutrition programs, project budgets, and progress reports.',
    stepsAm: [
      'በ"አባላት" ትር የፕሮጀክቱን ተጠቃሚ ልጆችና ወጣቶች እንዲሁም የልማት ሠራተኞችን ይመዝግቡ።',
      'በ"ተግባራት" የትምህርት ድጋፍ፣ የጤና/ስነ-ምግብ፣ የክህሎት ስልጠና እና የቤተሰብ ድጋፍ ፕሮግራሞችን ይመዝግቡ።',
      'በ"ፋይናንስ" የኢት 1004 ፕሮጀክት በጀትንና ወጪዎችን መዝግበው በ"ለመንፈሳዊ ዘርፍ መላኪያ" ሪፖርት ያቅርቡ።'
    ],
    stepsEn: [
      'Register project beneficiaries and development staff in "Members".',
      'Track education, nutrition/health, skill training, and family support under "Activities".',
      'Record ET-1004 budget disbursements under "Finances" and submit plans/reports upward.'
    ],
    keyButtons: [
      {
        labelAm: 'ተጠቃሚ ልጆች/ወጣቶች',
        labelEn: 'Beneficiaries & Staff',
        descAm: 'የፕሮጀክቱ ተጠቃሚዎችንና ባለሙያዎችን ዝርዝር መዝገብ',
        descEn: 'Roster of enrolled children, youth, and project staff'
      },
      {
        labelAm: 'የፕሮጀክት ፋይናንስ እና ዕቅድ',
        labelEn: 'Project Budget & Plans',
        descAm: 'የትምህርት ቁሳቁስ፣ ምግብና ጤና በጀት መቆጣጠሪያ',
        descEn: 'Track project funds and annual targets'
      }
    ],
    navTarget: { kind: 'unit', unitId: 'youth_children_dev_et1004' }
  }
};

export const ORDERED_PAGE_GUIDE_IDS: string[] = [
  'adminOverview',
  'sectorGuidelinesFolderTab',
  'churchOverviewStatsTab',
  'planDispatchTab',
  'pinManageTab',
  'communityHubTab',
  'securityMonitorTab',
  'general_assembly',
  'auditor',
  'elders_council',
  'office',
  'admin_finance',
  'holistic_community',
  'development',
  'spiritual_council',
  'evangelism',
  'deacons',
  'women_ministry',
  'youth_ministry',
  'children_ministry',
  'chapels_dept',
  'love_compassion',
  'men_fellowship',
  'women_fellowship',
  'bible_school',
  'rehoboth_school',
  'youth_children_dev_et1004'
];

export const GUIDE_CATEGORY_LABELS: Record<
  GuideCategory | 'all',
  { am: string; en: string }
> = {
  all: { am: 'ሁሉም ገጾች (27)', en: 'All Pages (27)' },
  overview: { am: 'ጠቅላላ መመሪያ', en: 'Overview' },
  admin_tools: { am: 'የአዲሚን መሳሪያዎች', en: 'Admin Tools' },
  governance_office: { am: 'አመራር፣ ጽ/ቤት እና ፋይናንስ', en: 'Governance, Office & Finance' },
  spiritual_ministries: { am: 'መንፈሳዊ ዘርፎች እና ቻፕሎች', en: 'Spiritual Ministries & Chapels' },
  schools_welfare: { am: 'ትምህርት ቤቶች እና ልማት', en: 'Schools & ET-1004' }
};
