import { AnnualPlanItem, AppData, OrgUnitId } from '../types';
import { getOrgUnitById } from '../constants/churchStructure';

export interface SectorLetterContextSummary {
  sectorNameAm: string;
  summaryParagraphAm: string;
  suggestedPurposes: string[];
  sectorPlans: AnnualPlanItem[];
  hasData: boolean;
}

const summarizePlanTasks = (plans: AnnualPlanItem[] | undefined, max = 5): string[] => {
  if (!Array.isArray(plans) || plans.length === 0) return [];
  const clean: string[] = [];
  for (const p of plans) {
    const task = String(p?.task || '').replace(/\s+/g, ' ').trim();
    if (task && !clean.includes(task)) {
      clean.push(task.length > 90 ? `${task.slice(0, 87)}...` : task);
    }
    if (clean.length >= max) break;
  }
  return clean;
};

export function extractSectorLetterContext(
  appData: AppData | null | undefined,
  pageScopeKey: string,
  currentYear: string,
  sectorLabelAm: string
): SectorLetterContextSummary {
  const sectorName = sectorLabelAm || 'የቤተክርስቲያን አገልግሎት ክፍል';
  if (!appData) {
    return {
      sectorNameAm: sectorName,
      summaryParagraphAm: '',
      suggestedPurposes: [],
      sectorPlans: [],
      hasData: false
    };
  }

  const parts: string[] = [];
  const purposes: string[] = [];
  let resolvedPlans: AnnualPlanItem[] = [];
  const pushPurpose = (label: string) => {
    const clean = label.trim();
    if (clean && !purposes.includes(clean)) purposes.push(clean);
  };

  if (pageScopeKey === 'unit:children_ministry') {
    const yearStudentsMap = appData.students?.[currentYear] || {};
    const classNames = Object.keys(yearStudentsMap);
    const sundayStudentsCount = classNames.reduce(
      (sum, cls) => sum + (Array.isArray(yearStudentsMap[cls]) ? yearStudentsMap[cls].length : 0),
      0
    );
    const churchChildrenCount = (appData.churchChildren || []).length;
    const teachersCount = (appData.teachers || []).length;
    const choirCount = (appData.choirMembers || []).length;
    const spiritualCount = (appData.spiritualMembers || []).length;
    const dept = appData.departmentData?.children_ministry;
    const compassionCount = (dept?.childrenCompassionRecords || []).length;
    const evangCount = (dept?.childrenEvangelismRecords || []).length;
    const plans = (appData.plans && appData.plans.length > 0 ? appData.plans : dept?.plans) || [];
    resolvedPlans = plans;

    const statsFragments: string[] = [];
    if (sundayStudentsCount > 0) {
      statsFragments.push(`${sundayStudentsCount} የሰንበት ት/ቤት ተማሪዎች (${classNames.length} ክፍሎች)`);
    }
    if (churchChildrenCount > 0) {
      statsFragments.push(`${churchChildrenCount} የቤተክርስቲያን ልጆች (0–14 ዓመት)`);
    }
    if (teachersCount > 0) statsFragments.push(`${teachersCount} መምህራን`);
    if (choirCount > 0) statsFragments.push(`${choirCount} የልጆች መዘምራን`);
    if (spiritualCount > 0) statsFragments.push(`${spiritualCount} የመንፈሳዊ ቡድን አባላት`);
    if (compassionCount > 0) statsFragments.push(`${compassionCount} የልጆች ርኅራሄ ተጠቃሚዎች`);
    if (evangCount > 0) statsFragments.push(`${evangCount} የልጆች ወንጌል ተሳታፊዎች`);
    if (plans.length > 0) statsFragments.push(`${plans.length} ዓመታዊ የዕቅድ ተግባራት`);

    if (statsFragments.length > 0) {
      parts.push(
        `በ${sectorName} ሥር በ${currentYear} ዓ/ም ${statsFragments.join('፣ ')} ተመዝግበው በመንፈሳዊ እንክብካቤ ላይ ይገኛሉ።`
      );
    }

    pushPurpose('ለሰንበት ትምህርት ቤት የመማሪያ መጻሕፍት እና የማስተማሪያ ቁሳቁስ ግዢ');
    pushPurpose('ለልጆች ዓመታዊ የምስጋና፣ የሽልማት እና የመነቃቂያ ፕሮግራም');
    pushPurpose('ለአቅመ ደካማ ልጆች (የልጆች ርኅራሄ አገልግሎት) ወርሃዊና ትምህርታዊ ድጋፍ');
    pushPurpose('ለልጆች አገልግሎት መምህራን እና አስተባባሪዎች ሥልጠናና ማበረታቻ');
    summarizePlanTasks(plans, 4).forEach(pushPurpose);
  } else if (pageScopeKey.startsWith('chapel:')) {
    const chapelName = pageScopeKey.slice('chapel:'.length).trim();
    const chapelMembers = (appData.churchMembers || []).filter(
      (m) => String(m.chapel || '').trim() === chapelName
    );
    const chapelChildren = (appData.churchChildren || []).filter(
      (c) => String(c.chapel || '').trim() === chapelName
    );
    const dept = appData.departmentData?.chapels_dept;
    const chapelLeaders = (dept?.chapelLeaders || []).filter(
      (l) => String(l.chapel || '').trim() === chapelName
    );
    const chapelPlans = dept?.chapelPlans?.[chapelName] || [];
    resolvedPlans = chapelPlans;

    const stats: string[] = [];
    if (chapelMembers.length > 0) stats.push(`${chapelMembers.length} የቻፕሉ አባላት`);
    if (chapelChildren.length > 0) stats.push(`${chapelChildren.length} ልጆች`);
    if (chapelLeaders.length > 0) stats.push(`${chapelLeaders.length} የቻፕሉ አመራሮች`);
    if (chapelPlans.length > 0) stats.push(`${chapelPlans.length} የቻፕል ዕቅድ ተግባራት`);

    if (stats.length > 0) {
      parts.push(`በ${chapelName} ሥር በ${currentYear} ዓ/ም ${stats.join('፣ ')} ይገኛሉ።`);
    }
    pushPurpose(`ለ${chapelName} የመንፈሳዊ ፕሮግራምና ጉባኤ ማስፈጸሚያ`);
    pushPurpose(`ለ${chapelName} የአገልግሎት ቁሳቁስ እና የጸሎት ቤት እንክብካቤ`);
    summarizePlanTasks(chapelPlans, 4).forEach(pushPurpose);
  } else if (pageScopeKey.startsWith('unit:')) {
    const unitId = pageScopeKey.slice('unit:'.length) as OrgUnitId;
    const dept = appData.departmentData?.[unitId];
    const unitDef = getOrgUnitById(unitId);
    const resolvedUnitName = unitDef?.name || sectorName;

    if (dept) {
      const stats: string[] = [];
      if ((dept.leaders || []).length > 0) stats.push(`${dept.leaders!.length} አመራሮች`);
      if ((dept.members || []).length > 0) stats.push(`${dept.members.length} የተመዘገቡ አባላት/አገልጋዮች`);
      if ((dept.bibleSchoolStudents || []).length > 0) {
        stats.push(`${dept.bibleSchoolStudents!.length} የመጽሐፍ ቅዱስ ት/ቤት ተማሪዎች`);
      }
      if ((dept.bibleSchoolTeachers || []).length > 0) {
        stats.push(`${dept.bibleSchoolTeachers!.length} መምህራን`);
      }
      if ((dept.bibleSchoolCourses || []).length > 0) {
        stats.push(`${dept.bibleSchoolCourses!.length} ኮርሶች`);
      }
      if ((dept.missionaryRecords || []).length > 0) {
        stats.push(`${dept.missionaryRecords!.length} ሚሲዮናውያንና ወንጌላውያን`);
      }
      if ((dept.beneficiaryRecords || []).length > 0) {
        stats.push(`${dept.beneficiaryRecords!.length} ተረጂ ቤተሰቦች`);
      }
      if ((dept.youthChoirMembers || []).length > 0) {
        stats.push(`${dept.youthChoirMembers!.length} መዘምራን`);
      }
      if ((dept.youthDiscipleshipMembers || []).length > 0) {
        stats.push(`${dept.youthDiscipleshipMembers!.length} የደቀመዝሙርነት አባላት`);
      }
      if ((dept.activities || []).length > 0) {
        stats.push(`${dept.activities.length} የተመዘገቡ ተግባራት`);
      }
      if ((dept.assetRecords || []).length > 0) {
        stats.push(`${dept.assetRecords!.length} የንብረት መዝገቦች`);
      }
      if ((dept.plans || []).length > 0) {
        stats.push(`${dept.plans.length} ዓመታዊ ዕቅዶች`);
        resolvedPlans = dept.plans;
      }

      if (stats.length > 0) {
        parts.push(
          `በ${resolvedUnitName} ሥር በ${currentYear} ዓ/ም ${stats.join('፣ ')} ተመዝግበው ይገኛሉ።`
        );
      }

      if (unitId === 'bible_school') {
        pushPurpose('ለመጽሐፍ ቅዱስ ትምህርት ቤት መምህራን የኮርስ ክፍያና የማስተማሪያ ቁሳቁስ');
        pushPurpose('ለተማሪዎች የመማሪያ መጻሕፍት፣ ፈተና እና የምረቃ ፕሮግራም ወጪ');
      } else if (unitId === 'evangelism') {
        pushPurpose('ለሚሲዮናውያንና ወንጌላውያን ወርሃዊ ድጋፍ እና የወንጌል ስርጭት ጉዞ');
        pushPurpose('ለአዳዲስ አማኞች የደቀመዝሙርነት ትምህርትና ጽሑፎች ዝግጅት');
      } else if (unitId === 'love_compassion') {
        pushPurpose('ለቋሚና ጊዜያዊ ተረጂ ቤተሰቦች የምግብ፣ የጤና እና የአስቸኳይ ድጋፍ');
      } else if (unitId === 'youth_ministry') {
        pushPurpose('ለወጣቶች ኮንፈረንስ፣ ለመዘምራን እና ለደቀመዝሙርነት ሥልጠና ፕሮግራም');
      } else if (unitId === 'women_ministry') {
        pushPurpose('ለሴቶች መንፈሳዊ ጉባኤ፣ ሥልጠና እና የአቅመ ደካሞች ድጋፍ');
      }

      summarizePlanTasks(dept.plans, 4).forEach(pushPurpose);
      (dept.activities || []).slice(0, 3).forEach((act) => {
        if (act?.title?.trim()) pushPurpose(act.title.trim());
      });
    }
  }

  return {
    sectorNameAm: sectorName,
    summaryParagraphAm: parts.join(' ').trim(),
    suggestedPurposes: purposes.slice(0, 6),
    sectorPlans: resolvedPlans,
    hasData: parts.length > 0 || purposes.length > 0 || resolvedPlans.length > 0
  };
}

export function extractQuickSectorContextFromProps(
  sectorNameAm: string,
  availablePlans: AnnualPlanItem[] = [],
  activitiesSummaryText = ''
): SectorLetterContextSummary {
  const cleanSummary = String(activitiesSummaryText || '')
    .replace(/\r/g, '')
    .replace(/[•▪◦]/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('፤ ');

  const purposes = summarizePlanTasks(availablePlans, 5);
  return {
    sectorNameAm,
    summaryParagraphAm: cleanSummary,
    suggestedPurposes: purposes,
    sectorPlans: availablePlans,
    hasData: Boolean(cleanSummary || purposes.length > 0 || availablePlans.length > 0)
  };
}
