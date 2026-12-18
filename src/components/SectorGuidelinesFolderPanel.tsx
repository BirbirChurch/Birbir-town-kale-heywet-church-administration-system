import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  GitBranch,
  Layers,
  Printer,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import {
  CHILDREN_MINISTRY_CHARTER,
  CHURCH_ORG_UNITS,
  DEFAULT_CHILDREN_INTERNAL_BYLAWS_TEXT,
  DEFAULT_ELDERS_INTERNAL_NOTES_TEXT,
  DEFAULT_WOMEN_INTERNAL_BYLAWS_TEXT,
  DEFAULT_YOUTH_INTERNAL_BYLAWS_TEXT,
  ELDERS_COUNCIL_CHARTER,
  ELDERS_GOVERNANCE_ARTICLES,
  GovernanceArticleSection,
  PAGE_27_CHURCH_STRUCTURE_TREE,
  Page27StructureBranch,
  UNIT_BYLAWS_CHARTERS,
  WOMEN_MINISTRY_CHARTER,
  YOUTH_MINISTRY_CHARTER,
  getOrgUnitTheme
} from '../constants/churchStructure';
import { PAGE_USER_GUIDES } from '../constants/webUserGuides';
import { useLanguage } from '../context/LanguageContext';
import { DepartmentWorkspaceData, OrgUnitId } from '../types';
import { ExportPhotoButton } from './ExportPhotoButton';

export type FolderEntryId = 'page_27_structure' | OrgUnitId;

interface NormalizedMandateClause {
  code: string;
  text: string;
  note?: string;
  isEdited?: boolean;
}

interface NormalizedFolderDocument {
  id: FolderEntryId;
  unitId?: OrgUnitId;
  folderGroup: 'governance_admin' | 'spiritual_core' | 'special_chapels';
  titleAm: string;
  titleEn: string;
  articleLabel: string;
  pagesLabel: string;
  accountability: string;
  committeeInfo?: string;
  termLimit?: string;
  structurePoints?: string[];
  internalBylawsTitle?: string;
  internalBylawsText?: string;
  relatedArticlesNote?: string;
  mandates: NormalizedMandateClause[];
  isConstitutionalRoot?: boolean;
}

interface FolderGroupMeta {
  id: 'governance_admin' | 'spiritual_core' | 'special_chapels';
  titleAm: string;
  titleEn: string;
  subtitleAm: string;
  subtitleEn: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  iconColor: string;
}

const FOLDER_GROUPS: FolderGroupMeta[] = [
  {
    id: 'governance_admin',
    titleAm: 'ፎልደር 1፡ አጠቃላይ መዋቅር፣ ሽማግሌዎች እና አስተዳደር',
    titleEn: 'Folder 1: Structure, Elders Council & Administration',
    subtitleAm: 'ገጽ 27 · አንቀጽ 20–26፣ 34፣ 36–37',
    subtitleEn: 'Page 27 · Articles 20–26, 34, 36–37',
    accentBg: 'bg-amber-50/80',
    accentBorder: 'border-amber-200',
    accentText: 'text-amber-950',
    iconColor: 'text-amber-600'
  },
  {
    id: 'spiritual_core',
    titleAm: 'ፎልደር 2፡ የመንፈሳዊ ዘርፍ እና ዋና አገልግሎቶች',
    titleEn: 'Folder 2: Spiritual Sector & Core Ministries',
    subtitleAm: 'አንቀጽ 27–35',
    subtitleEn: 'Articles 27–35',
    accentBg: 'bg-blue-50/80',
    accentBorder: 'border-blue-200',
    accentText: 'text-blue-950',
    iconColor: 'text-blue-700'
  },
  {
    id: 'special_chapels',
    titleAm: 'ፎልደር 3፡ ልዩ ልዩ አገልግሎቶች እና 10ሩ ቻፕሎች',
    titleEn: 'Folder 3: Special Ministries, Schools & 10 Chapels',
    subtitleAm: 'ገጽ 27 · አንቀጽ 20.7፣ 23.1፣ 27.1',
    subtitleEn: 'Page 27 · Articles 20.7, 23.1, 27.1',
    accentBg: 'bg-emerald-50/80',
    accentBorder: 'border-emerald-200',
    accentText: 'text-emerald-950',
    iconColor: 'text-emerald-700'
  }
];

interface SectorGuidelinesFolderPanelProps {
  currentYear: string;
  departmentDataMap?: Partial<Record<OrgUnitId, DepartmentWorkspaceData>>;
  initialSelectedId?: FolderEntryId;
  onOpenUnit?: (unitId: OrgUnitId) => void;
  canOpenUnit?: (unitId: OrgUnitId) => boolean;
  onBackToOverview?: () => void;
}

export const SectorGuidelinesFolderPanel: React.FC<SectorGuidelinesFolderPanelProps> = ({
  currentYear,
  departmentDataMap = {},
  initialSelectedId = 'page_27_structure',
  onOpenUnit,
  canOpenUnit,
  onBackToOverview
}) => {
  const { t, unitName } = useLanguage();
  const folderExportRef = useRef<HTMLDivElement>(null);

  const [selectedId, setSelectedId] = useState<FolderEntryId>(initialSelectedId);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewAllMode, setViewAllMode] = useState(false);
  const [openFolders, setOpenFolders] = useState<Record<FolderGroupMeta['id'], boolean>>({
    governance_admin: true,
    spiritual_core: true,
    special_chapels: true
  });

  const documents = useMemo<NormalizedFolderDocument[]>(() => {
    const getUnitTitle = (id: OrgUnitId, fallback: string) => {
      const def = CHURCH_ORG_UNITS.find((u) => u.id === id);
      return def ? unitName(def.id, def.name) : fallback;
    };

    const eldersWs = departmentDataMap.elders_council;
    const eldersCustom = eldersWs?.eldersCharterCustomMandates || {};
    const womenWs = departmentDataMap.women_ministry;
    const youthWs = departmentDataMap.youth_ministry;
    const childrenWs = departmentDataMap.children_ministry;

    const buildCharterDoc = (
      unitId: OrgUnitId,
      folderGroup: FolderGroupMeta['id']
    ): NormalizedFolderDocument | null => {
      const charter = UNIT_BYLAWS_CHARTERS[unitId];
      if (!charter) return null;
      const ws = departmentDataMap[unitId];
      const customMap = ws?.unitCharterCustomMandates || {};
      return {
        id: unitId,
        unitId,
        folderGroup,
        titleAm: getUnitTitle(unitId, charter.title),
        titleEn: getUnitTitle(unitId, charter.title),
        articleLabel: charter.articleNumber,
        pagesLabel: charter.pages,
        accountability: charter.accountabilitySummary,
        committeeInfo: charter.committeeSizeSummary,
        termLimit: charter.termLimitSummary,
        internalBylawsTitle: t('የክፍሉ የአሠራር መመሪያ እና ማስታወሻ', 'Unit Operational Directive & Notes'),
        internalBylawsText:
          ws?.unitCharterNotes && ws.unitCharterNotes.trim() !== ''
            ? ws.unitCharterNotes
            : charter.defaultNotes,
        relatedArticlesNote: charter.relatedArticlesNote,
        mandates: charter.mandates.map((m) => ({
          code: m.code,
          text: customMap[m.code] || m.text,
          note: m.note,
          isEdited: Boolean(customMap[m.code])
        }))
      };
    };

    const list: NormalizedFolderDocument[] = [
      // Folder 1: Governance & Administration
      {
        id: 'page_27_structure',
        folderGroup: 'governance_admin',
        titleAm: 'የአጥቢያ ቤተ ክርስቲያን መዋቅር እና ጠቅላላ ድንጋጌዎች (አንቀጽ 20–25፣ 37)',
        titleEn: 'Local Church Structure & Constitutional Articles (Art. 20–25, 37)',
        articleLabel: 'ገጽ 27 · አንቀጽ 20–25 እና 37',
        pagesLabel: 'ገጽ 27–37, 53–54',
        accountability:
          'የአባላት ጠቅላላ ጉባኤ ከፍተኛው ሥልጣን አካል ሆኖ ኦዲተር እና የሽማግሌዎች ጉባኤ ተጠሪነታቸው ለጠቅላላ ጉባኤ ነው።',
        committeeInfo:
          'ጠቅላላ ጉባኤ (ሁሉም አባላት) · ኦዲተር (2–3 ገለልተኛ አባላት) · ሽማግሌዎች ጉባኤ (3–9 + 4 ተወካዮች)',
        termLimit: 'የጠቅላላ ጉባኤ መደበኛ ስብሰባ በየ6 ወሩ · የሽማግሌዎች ጉባኤ በየሳምንቱ · የምርጫ ዙር 3 ዓመት',
        isConstitutionalRoot: true,
        mandates: []
      },
      {
        id: 'elders_council',
        unitId: 'elders_council',
        folderGroup: 'governance_admin',
        titleAm: getUnitTitle('elders_council', 'የሽማግሌዎች ጉባኤ / ስራ አስፈጻሚዎች'),
        titleEn: getUnitTitle('elders_council', 'Elders Council / Executive Committee'),
        articleLabel: 'አንቀጽ ሃያ ሦስት (23.1)',
        pagesLabel: 'ገጽ 31–35',
        accountability: ELDERS_COUNCIL_CHARTER.accountability,
        committeeInfo:
          '12 አባላት (9 የቤተክርስቲያን አባት መሪዎች + የመንፈሳዊ ዘርፍ ኃላፊ + የሴቶች ሰብሳቢ + የወጣቶች ሰብሳቢ)',
        termLimit: 'ሳምንታዊ ስብሰባ (ሐሙስ ምሽት) · አንድ የምርጫ ዙር 3 ዓመት (2 ተከታታይ ዙር + 1 ዙር እረፍት)',
        internalBylawsTitle: t('የሽማግሌዎች ጉባኤ ውስጣዊ ማስታወሻ', 'Elders Council Internal Directive'),
        internalBylawsText:
          eldersWs?.eldersCharterNotes && eldersWs.eldersCharterNotes.trim() !== ''
            ? eldersWs.eldersCharterNotes
            : DEFAULT_ELDERS_INTERNAL_NOTES_TEXT,
        mandates: ELDERS_COUNCIL_CHARTER.mandates.map((m) => ({
          code: m.code,
          text: eldersCustom[m.code] || m.text,
          isEdited: Boolean(eldersCustom[m.code])
        }))
      }
    ];

    const folder1Ids: OrgUnitId[] = [
      'general_assembly',
      'auditor',
      'office',
      'holistic_community',
      'development',
      'admin_finance'
    ];
    folder1Ids.forEach((uid) => {
      const doc = buildCharterDoc(uid, 'governance_admin');
      if (doc) list.push(doc);
    });

    // Folder 2: Spiritual Sector & Core Ministries
    (['spiritual_council', 'evangelism', 'deacons'] as OrgUnitId[]).forEach((uid) => {
      const doc = buildCharterDoc(uid, 'spiritual_core');
      if (doc) list.push(doc);
    });

    list.push({
      id: 'women_ministry',
      unitId: 'women_ministry',
      folderGroup: 'spiritual_core',
      titleAm: getUnitTitle('women_ministry', 'የሴቶች አገልግሎት'),
      titleEn: getUnitTitle('women_ministry', 'Women Ministry'),
      articleLabel: 'አንቀጽ 28–29',
      pagesLabel: 'ገጽ 42–44',
      accountability:
        'ተጠሪነቱ ለአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ (29.1) · አስተባባሪዋ ለመንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው (29.3)',
      committeeInfo: 'ከ29 ዓመት በላይ + ባለትዳር ሴቶች · ሥራ አስፈጻሚ ኮሚቴ 3–7 አባላት + የሙሉ ጊዜ አስተባባሪ',
      termLimit: 'የሰብሳቢዋ የምርጫ ዙር 3 ዓመት (29.4) · በመሪዎች ጉባኤ በውሳኔ ሰጪነት ተሳትፎ',
      structurePoints: WOMEN_MINISTRY_CHARTER.structure,
      internalBylawsTitle: t('የሴቶች አገልግሎት ውስጣዊ ደንብ (29.2)', 'Women Ministry Internal Bylaws (29.2)'),
      internalBylawsText:
        womenWs?.womenInternalBylaws && womenWs.womenInternalBylaws.trim() !== ''
          ? womenWs.womenInternalBylaws
          : DEFAULT_WOMEN_INTERNAL_BYLAWS_TEXT,
      mandates: WOMEN_MINISTRY_CHARTER.mandates.map((text, idx) => ({
        code: `29.1.${idx + 1}`,
        text
      }))
    });

    list.push({
      id: 'youth_ministry',
      unitId: 'youth_ministry',
      folderGroup: 'spiritual_core',
      titleAm: getUnitTitle('youth_ministry', 'የወጣቶች አገልግሎት'),
      titleEn: getUnitTitle('youth_ministry', 'Youth Ministry'),
      articleLabel: YOUTH_MINISTRY_CHARTER.articleLabel,
      pagesLabel: 'ገጽ 44–46',
      accountability:
        'ተጠሪነቱ ለአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ (31.1) · አስተባባሪው ለመንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው (31.3)',
      committeeInfo: 'ዕድሜ 15–29 ዓመት · ሥራ አስፈጻሚ ኮሚቴ 3–7 አባላት + የሙሉ ጊዜ አስተባባሪ',
      termLimit: 'የሰብሳቢው የምርጫ ዙር 3 ዓመት (31.4) · በመሪዎች ጉባኤ በውሳኔ ሰጪነት ተሳትፎ',
      structurePoints: YOUTH_MINISTRY_CHARTER.structure,
      internalBylawsTitle: t('የወጣቶች አገልግሎት ውስጣዊ ደንብ (31.2)', 'Youth Ministry Internal Bylaws (31.2)'),
      internalBylawsText:
        youthWs?.youthInternalBylaws && youthWs.youthInternalBylaws.trim() !== ''
          ? youthWs.youthInternalBylaws
          : DEFAULT_YOUTH_INTERNAL_BYLAWS_TEXT,
      mandates: YOUTH_MINISTRY_CHARTER.mandates.map((m) => ({
        code: m.code,
        text: m.text
      }))
    });

    list.push({
      id: 'children_ministry',
      unitId: 'children_ministry',
      folderGroup: 'spiritual_core',
      titleAm: getUnitTitle('children_ministry', 'የልጆች አገልግሎት'),
      titleEn: getUnitTitle('children_ministry', 'Children Ministry'),
      articleLabel: 'አንቀጽ 32–33',
      pagesLabel: 'ገጽ 46–49',
      accountability:
        'ተጠሪነቱ ለአጥቢያዪቱ መንፈሳዊ ዘርፍ ኃላፊ (33.1) · አስተባባሪው ለመንፈሳዊ ዘርፍ ኃላፊ እና ለሰብሳቢው (33.3)',
      committeeInfo: 'ዕድሜ ከተወለዱ–14 ዓመት · የልጆች አገልግሎት ኮሚቴ 3–7 አባላት + የሙሉ ጊዜ አስተባባሪ',
      termLimit: 'የሰብሳቢው የምርጫ ዙር 3 ዓመት (33.4) · 2 ተከታታይ ዙር + 1 ዙር እረፍት',
      structurePoints: CHILDREN_MINISTRY_CHARTER.structure,
      internalBylawsTitle: t('የልጆች አገልግሎት ውስጣዊ ደንብ (33.2)', 'Children Ministry Internal Bylaws (33.2)'),
      internalBylawsText:
        childrenWs?.childrenInternalBylaws && childrenWs.childrenInternalBylaws.trim() !== ''
          ? childrenWs.childrenInternalBylaws
          : DEFAULT_CHILDREN_INTERNAL_BYLAWS_TEXT,
      mandates: CHILDREN_MINISTRY_CHARTER.mandates.map((text, idx) => ({
        code: `33.1.${idx + 1}`,
        text
      }))
    });

    // Folder 3: Special Ministries & 10 Chapels
    const folder3Ids: OrgUnitId[] = [
      'chapels_dept',
      'love_compassion',
      'bible_school',
      'rehoboth_school',
      'men_fellowship',
      'women_fellowship',
      'youth_children_dev_et1004'
    ];
    folder3Ids.forEach((uid) => {
      const doc = buildCharterDoc(uid, 'special_chapels');
      if (doc) list.push(doc);
    });

    return list;
  }, [departmentDataMap, t, unitName]);

  const constitutionalArticlesList: GovernanceArticleSection[] = useMemo(
    () => [
      ELDERS_GOVERNANCE_ARTICLES.article20,
      ELDERS_GOVERNANCE_ARTICLES.article21,
      ELDERS_GOVERNANCE_ARTICLES.article22,
      ELDERS_GOVERNANCE_ARTICLES.article24,
      ELDERS_GOVERNANCE_ARTICLES.article25,
      ELDERS_GOVERNANCE_ARTICLES.article37
    ],
    []
  );

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((doc) => {
      if (
        doc.titleAm.toLowerCase().includes(q) ||
        doc.titleEn.toLowerCase().includes(q) ||
        doc.articleLabel.toLowerCase().includes(q) ||
        doc.accountability.toLowerCase().includes(q) ||
        (doc.internalBylawsText || '').toLowerCase().includes(q) ||
        (doc.structurePoints || []).some((s) => s.toLowerCase().includes(q)) ||
        doc.mandates.some(
          (m) => m.code.toLowerCase().includes(q) || m.text.toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      if (doc.isConstitutionalRoot) {
        return constitutionalArticlesList.some(
          (sec) =>
            sec.articleNumber.toLowerCase().includes(q) ||
            sec.title.toLowerCase().includes(q) ||
            sec.clauses.some(
              (c) => c.code.toLowerCase().includes(q) || c.text.toLowerCase().includes(q)
            )
        );
      }
      if (doc.unitId && PAGE_USER_GUIDES[doc.unitId]) {
        const g = PAGE_USER_GUIDES[doc.unitId];
        if (
          g.summaryAm.toLowerCase().includes(q) ||
          g.stepsAm.some((s) => s.toLowerCase().includes(q))
        ) {
          return true;
        }
      }
      return false;
    });
  }, [documents, searchQuery, constitutionalArticlesList]);

  const activeDocument = useMemo(() => {
    const found = filteredDocuments.find((d) => d.id === selectedId);
    if (found) return found;
    return filteredDocuments[0] || documents[0];
  }, [filteredDocuments, documents, selectedId]);

  const toggleFolder = (groupId: FolderGroupMeta['id']) => {
    setOpenFolders((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const renderPage27TreeBranch = (branch: Page27StructureBranch, depth = 0) => {
    const canJump = Boolean(branch.unitId && onOpenUnit && (!canOpenUnit || canOpenUnit(branch.unitId)));
    const theme = branch.unitId ? getOrgUnitTheme(branch.unitId) : null;

    return (
      <div
        key={branch.id}
        className={depth > 0 ? 'ml-3 sm:ml-5 pl-3 border-l-2 border-amber-200/80 space-y-2' : 'space-y-2'}
      >
        <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              {theme && <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.iconBg}`} />}
              <span className="text-xs sm:text-sm font-extrabold text-slate-900">{branch.title}</span>
              {branch.articleBadge && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                  {branch.articleBadge}
                </span>
              )}
            </div>
            {branch.subtitle && (
              <p className="text-xs text-slate-600 leading-relaxed">{branch.subtitle}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {branch.unitId && documents.some((d) => d.id === branch.unitId) && (
              <button
                type="button"
                onClick={() => {
                  setViewAllMode(false);
                  setSelectedId(branch.unitId as FolderEntryId);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 transition cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>{t('መመሪያውን ክፈት', 'Read Guideline')}</span>
              </button>
            )}
            {canJump && branch.unitId && (
              <button
                type="button"
                onClick={() => onOpenUnit!(branch.unitId!)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 hover:bg-slate-800 text-white transition cursor-pointer"
              >
                <span>{t('ወደ ገጹ', 'Open Unit')}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
        {branch.children && branch.children.length > 0 && (
          <div className="space-y-2">{branch.children.map((child) => renderPage27TreeBranch(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  const renderDocumentCard = (doc: NormalizedFolderDocument) => {
    const uTheme = doc.unitId ? getOrgUnitTheme(doc.unitId) : null;
    const canJump = Boolean(doc.unitId && onOpenUnit && (!canOpenUnit || canOpenUnit(doc.unitId)));
    const pageGuide = doc.unitId ? PAGE_USER_GUIDES[doc.unitId] : PAGE_USER_GUIDES.adminOverview;
    const folderMeta = FOLDER_GROUPS.find((fg) => fg.id === doc.folderGroup)!;

    const q = searchQuery.trim().toLowerCase();
    const visibleMandates = !q
      ? doc.mandates
      : doc.mandates.filter(
          (m) =>
            m.code.toLowerCase().includes(q) ||
            m.text.toLowerCase().includes(q) ||
            doc.titleAm.toLowerCase().includes(q)
        );
    const mandatesToDisplay = visibleMandates.length > 0 ? visibleMandates : doc.mandates;

    return (
      <article
        key={doc.id}
        className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs space-y-0"
      >
        {/* Document Header */}
        <div className={`px-5 py-3.5 border-b border-slate-200 ${folderMeta.accentBg}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 shrink-0 text-slate-700" />
              <span>{t(doc.titleAm, doc.titleEn)}</span>
            </h3>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
              <span className={`text-xs font-extrabold whitespace-nowrap ${folderMeta.accentText}`}>
                {doc.articleLabel} · {doc.pagesLabel}
              </span>
              {canJump && doc.unitId && (
                <button
                  type="button"
                  onClick={() => onOpenUnit!(doc.unitId!)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-blue-900 hover:bg-blue-800 text-white transition cursor-pointer shrink-0 whitespace-nowrap shadow-2xs print:hidden"
                >
                  <span>{t('ወደ ዘርፉ ገጽ ግባ', 'Open Sector Workspace')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-amber-300" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Accountability / Committee / Term Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-blue-900">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{t('ተጠሪነት (Accountability)', 'Accountability')}</span>
              </div>
              <p className="text-xs font-semibold text-slate-800 leading-relaxed">{doc.accountability}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-900">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>{t('የኮሚቴና የአባላት መዋቅር', 'Committee & Structure')}</span>
              </div>
              <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                {doc.committeeInfo || t('በቤተ ክርስቲያኒቱ መተዳደሪያ ደንብ መሠረት የሚዋቀር', 'Organized per church bylaws')}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>{t('የአገልግሎት ዘመንና ስብሰባ', 'Term Limit & Meetings')}</span>
              </div>
              <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                {doc.termLimit || t('በአጥቢያ ቤተ ክርስቲያን ደንብ መሠረት 3 ዓመት', 'Per church bylaws (3-year term)')}
              </p>
            </div>
          </div>

          {/* Structure Points (for Women, Youth, Children) */}
          {doc.structurePoints && doc.structurePoints.length > 0 && (
            <div className="bg-sky-50/60 border border-sky-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-extrabold text-sky-950 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-sky-700" />
                <span>{t('አወቃቀር እና አባልነት', 'Structure & Membership')}</span>
              </div>
              <ul className="space-y-1.5">
                {doc.structurePoints.map((pt, idx) => (
                  <li key={idx} className="text-xs text-slate-800 leading-relaxed flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Internal Bylaws / Notes */}
          {doc.internalBylawsText && (
            <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 space-y-1.5">
              <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700" />
                <span>{doc.internalBylawsTitle}</span>
              </div>
              <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                {doc.internalBylawsText}
              </p>
              {doc.relatedArticlesNote && (
                <p className="text-[11px] font-semibold text-amber-900 pt-1">
                  {doc.relatedArticlesNote}
                </p>
              )}
            </div>
          )}

          {/* Constitutional Root: Page 27 Tree + Articles 20-25, 37 */}
          {doc.isConstitutionalRoot && (
            <div className="space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900">
                  <GitBranch className="w-4 h-4 text-amber-700" />
                  <span>
                    {t(
                      'የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን የአጥቢያ ቤተ ክርስቲያን መዋቅር (ገጽ 27)',
                      'Local Church Governance Hierarchy Tree (Page 27)'
                    )}
                  </span>
                </div>
                {renderPage27TreeBranch(PAGE_27_CHURCH_STRUCTURE_TREE)}
              </div>

              <div className="space-y-3">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-800" />
                  <span>
                    {t(
                      'መሠረታዊ የአጥቢያ መተዳደሪያ ደንብ አንቀጾች (አንቀጽ 20–25 እና 37)',
                      'Core Constitutional Articles (Art. 20–25 & 37)'
                    )}
                  </span>
                </div>
                {constitutionalArticlesList.map((sec) => (
                  <div key={sec.id} className="border border-slate-200 rounded-xl p-4 space-y-2.5 bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">{sec.title}</h4>
                      <span className="text-xs font-extrabold text-blue-800 whitespace-nowrap shrink-0">
                        {sec.articleNumber} · {sec.pages}
                      </span>
                    </div>
                    {sec.intro && (
                      <p className="text-xs font-semibold text-slate-700 leading-relaxed">{sec.intro}</p>
                    )}
                    <div className="space-y-2">
                      {sec.clauses.map((clause) => (
                        <div
                          key={clause.code}
                          className="flex items-start gap-2.5 text-xs text-slate-800 leading-relaxed bg-slate-50/70 rounded-lg px-3 py-2"
                        >
                          <span className="font-mono text-[11px] font-extrabold text-blue-900 bg-blue-100 px-1.5 py-0.5 rounded shrink-0">
                            {clause.code}
                          </span>
                          <div className="space-y-0.5">
                            <span>{clause.text}</span>
                            {clause.note && (
                              <div className="text-[11px] text-amber-800 font-semibold">{clause.note}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mandates / Directives List */}
          {mandatesToDisplay.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>
                    {t(
                      `ዋና ኃላፊነቶች፣ መመሪያዎች እና ተግባራት (${mandatesToDisplay.length})`,
                      `Official Mandates & Duties (${mandatesToDisplay.length})`
                    )}
                  </span>
                </h4>
              </div>
              <div className="space-y-2">
                {mandatesToDisplay.map((m) => (
                  <div
                    key={m.code}
                    className={`flex items-start gap-3 p-3 rounded-xl border text-xs leading-relaxed ${
                      m.isEdited
                        ? 'bg-emerald-50/60 border-emerald-200 text-slate-900'
                        : 'bg-slate-50/70 border-slate-200 text-slate-800'
                    }`}
                  >
                    <span className="font-mono text-[11px] font-extrabold bg-blue-900 text-amber-300 px-2 py-0.5 rounded-lg shrink-0 mt-0.5">
                      {m.code}
                    </span>
                    <div className="space-y-1 flex-1">
                      <p className="font-medium text-slate-900">{m.text}</p>
                      {m.note && <p className="text-[11px] text-slate-600">{m.note}</p>}
                      {m.isEdited && (
                        <span className="inline-block text-[10px] font-extrabold text-emerald-800">
                          {t('✓ በአጥቢያው የተሻሻለ መመሪያ', '✓ Customized for local church')}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Embedded Web System Usage Guide for this Sector */}
          {pageGuide && doc.unitId && (
            <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-indigo-700" />
                  <span>
                    {t(
                      `የዚህ ዘርፍ የዌብ አጠቃቀም መመሪያ — ${pageGuide.titleAm}`,
                      `Web Operational Usage Guide — ${pageGuide.titleEn}`
                    )}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-indigo-800">
                  {t('ተጠቃሚ፦', 'Users:')} {t(pageGuide.whoUsesAm, pageGuide.whoUsesEn)}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {t(pageGuide.summaryAm, pageGuide.summaryEn)}
              </p>
              <ol className="space-y-1.5">
                {pageGuide.stepsAm.map((stepAm, sIdx) => (
                  <li key={sIdx} className="text-xs text-slate-800 leading-relaxed flex items-start gap-2">
                    <span className="w-5 h-5 rounded-md bg-indigo-900 text-white font-mono text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {sIdx + 1}
                    </span>
                    <span>{t(stepAm, pageGuide.stepsEn[sIdx] || stepAm)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div ref={folderExportRef} className="space-y-5">
      {/* Unified Folder Top Header */}
      <section className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-2xl p-5 sm:p-6 border border-indigo-800 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/15">
          <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
            {t(
              'የአጥቢያ ቤተ ክርስቲያን ሙሉ መተዳደሪያ ደንብ — የሁሉም 18 ዘርፎች እና አንቀጽ 20–37',
              'Complete Local Church Constitution & Bylaws — All 18 Sectors & Articles 20–37'
            )}
          </h2>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300 whitespace-nowrap shrink-0">
            <FolderOpen className="w-4 h-4 shrink-0" />
            <span>
              {t(
                `የአዲሚንና የሥራ አስፈጻሚ ማህደር (${currentYear} ዓ/ም)`,
                `Executive Constitution Archive (${currentYear})`
              )}
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {t(
            'የአጥቢያ ቤተ ክርስቲያኒቱ ሙሉ መተዳደሪያ ደንብ (ገጽ 27 መዋቅር፣ አንቀጽ 20–37) እና የ18ቱም ዘርፎች ተጠሪነት፣ ተግባራት፣ ውስጣዊ ደንቦች እና የአጠቃቀም መመሪያዎች በአንድ ቦታ ቀርበዋል።',
            'The entire church constitution (Page 27 hierarchy, Articles 20–37) and every sector accountability, mandates, internal bylaws, and guide unified in one place.'
          )}
        </p>

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 print:hidden">
          {onBackToOverview && (
            <button
              type="button"
              onClick={onBackToOverview}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{t('ወደ ዋና ገጽ ተመለስ', 'Back to Overview')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewAllMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 ${
              viewAllMode
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>
              {viewAllMode
                ? t('በአንድ ፋይል እይታ (Folder Tree)', 'Switch to Single File View')
                : t(`ሁሉንም (${filteredDocuments.length}) በአንድ ገጽ አሳይ`, `Show All (${filteredDocuments.length}) Together`)}
            </span>
          </button>
          <ExportPhotoButton
            targetRef={folderExportRef}
            fileName={`የየዘርፉ_መመሪያዎች_ፎልደር_${currentYear}`}
            variant="dark"
            compact
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>{t('አትም (Print)', 'Print')}</span>
          </button>
        </div>

        {/* Search across the entire folder */}
        <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 print:hidden">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                'በፎልደሩ ውስጥ ዘርፍ፣ አንቀጽ (23.1፣ 28፣ 35...) ወይም መመሪያ ይፈልጉ...',
                'Search inside folder by sector, article (23.1, 28, 35...) or directive text...'
              )}
              className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-extrabold text-amber-200 tabular-nums shrink-0 text-center">
            {t(
              `በፎልደሩ ውስጥ፦ ${filteredDocuments.length} / ${documents.length} መመሪያዎች`,
              `In Folder: ${filteredDocuments.length} / ${documents.length} Files`
            )}
          </div>
        </div>
      </section>

      {/* Main Folder Explorer Layout: Left Collapsible Sub-Folders + Right Reader Pane */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Folder Tree */}
        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3 xl:sticky xl:top-20 print:hidden shadow-xs">
          <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
              <FolderOpen className="w-4 h-4 text-amber-600" />
              <span>{t('ዋና ፎልደር፡ የየዘርፉ መመሪያዎች', 'Root Folder: Sector Directives')}</span>
            </div>
            <span className="text-[11px] font-bold text-slate-500 tabular-nums">
              {filteredDocuments.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {FOLDER_GROUPS.map((group) => {
              const items = filteredDocuments.filter((d) => d.folderGroup === group.id);
              if (items.length === 0) return null;
              const isExpanded = searchQuery.trim() !== '' ? true : openFolders[group.id];

              return (
                <div key={group.id} className={`border rounded-xl overflow-hidden ${group.accentBorder}`}>
                  <button
                    type="button"
                    onClick={() => toggleFolder(group.id)}
                    className={`w-full text-left px-3 py-2.5 flex items-start justify-between gap-2 transition cursor-pointer ${group.accentBg}`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {isExpanded ? (
                        <FolderOpen className={`w-4 h-4 shrink-0 mt-0.5 ${group.iconColor}`} />
                      ) : (
                        <Folder className={`w-4 h-4 shrink-0 mt-0.5 ${group.iconColor}`} />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className={`text-xs font-extrabold leading-snug break-words ${group.accentText}`}>
                          {t(group.titleAm, group.titleEn)}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600">
                          {t(group.subtitleAm, group.subtitleEn)} · ({items.length})
                        </div>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="bg-white divide-y divide-slate-100">
                      {items.map((item) => {
                        const isSelected = !viewAllMode && activeDocument?.id === item.id;
                        const theme = item.unitId ? getOrgUnitTheme(item.unitId) : null;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setViewAllMode(false);
                              setSelectedId(item.id);
                            }}
                            className={`w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition cursor-pointer ${
                              isSelected
                                ? 'bg-blue-900 text-white'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <FileText
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                isSelected ? 'text-amber-300' : 'text-slate-400'
                              }`}
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                {theme && (
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      isSelected ? 'bg-amber-300' : theme.iconBg
                                    }`}
                                  />
                                )}
                                <span className="text-xs font-extrabold leading-snug break-words">
                                  {t(item.titleAm, item.titleEn)}
                                </span>
                              </div>
                              <div
                                className={`text-[11px] font-semibold ${
                                  isSelected ? 'text-blue-200' : 'text-slate-500'
                                }`}
                              >
                                {item.articleLabel}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right File Reader / Combined View */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {filteredDocuments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
              <Search className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-extrabold text-slate-800">
                {t('የሚመሳሰል መመሪያ አልተገኘም', 'No matching directive found in folder')}
              </div>
              <p className="text-xs text-slate-500">
                {t('እባክዎ የፍለጋ ቃሉን ይቀይሩ ወይም ፍለጋውን ያጽዱ።', 'Try another keyword or clear your search.')}
              </p>
            </div>
          ) : viewAllMode ? (
            <div className="space-y-6">{filteredDocuments.map((doc) => renderDocumentCard(doc))}</div>
          ) : (
            renderDocumentCard(activeDocument)
          )}
        </div>
      </div>
    </div>
  );
};
