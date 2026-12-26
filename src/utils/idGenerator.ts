/**
 * Guaranteed unique and monotonic ID generator for records (students, attendance, members, plans, etc.)
 * Prevents timestamp collision even when called many times in the same millisecond or inside tight CSV import loops.
 */

import { AppData, Student, AbsenteeRecord, ChoirMember, SpiritualMember, Teacher, AnnualPlanItem, ChurchChild, ChurchGovernanceState, DepartmentWorkspaceData, MinistrySubmission, OfficialChurchLetterRecord, PageCorrespondenceLetterRecord, PlanDispatchItem, FailedLoginAttemptRecord, BlockedBrowserRule, ChurchAnnouncement, NotificationSubscriber, OrgUnitId, UnitLeaderRecord } from '../types';
import {
  CLASS_LIST,
  DEFAULT_ANNUAL_PLAN,
  DEFAULT_CHAPELS,
  DEFAULT_CHAPEL_PINS,
  DEFAULT_CHOIR_GROUPS,
  DEFAULT_SPIRITUAL_GROUPS,
  DEFAULT_TELEGRAM_BOT_USERNAME
} from '../constants/initialData';
import {
  CHURCH_ORG_UNITS,
  createDefaultAdminFinanceWorkspaceData,
  createDefaultChildrenMinistryWorkspaceData,
  createDefaultEldersCouncilWorkspaceData,
  createDefaultEvangelismWorkspaceData,
  createDefaultWomenMinistryWorkspaceData,
  createEmptyDepartmentWorkspaceData,
  DEFAULT_ELDERS_COUNCIL_PLANS,
  DEFAULT_FULL_TIME_MINISTERS,
  DEFAULT_ORG_UNIT_PINS,
  DEFAULT_SECTOR_LEADERS,
  DEFAULT_WOMEN_MINISTRY_PLANS,
  DEFAULT_YOUTH_INTERNAL_BYLAWS_TEXT,
  UNIT_BYLAWS_CHARTERS,
  UNIT_DEFAULT_PLANS_BY_ID
} from '../constants/churchStructure';
import { assignSequentialCodesAndSortMembers, membersNeedCodeOrOrderSync } from './memberCodeGenerator';
import { canonicalizeEducationLevel, canonicalizeOccupation } from './amharicCategoryCanonicalizer';
import {
  findMatchingChurchMemberForHR,
  stripEthiopianHonorificTitles,
  syncHRPhonesFromChurchMembers
} from './hrMemberMatcher';
import { syncMissionariesToHR } from './missionaryHrSync';
import {
  DEFAULT_BIBLE_SCHOOL_COURSES,
  DEFAULT_BIBLE_SCHOOL_TEACHERS
} from '../constants/bibleSchoolDefaultCourses';
import { normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { syncAllSectorsToChurchDatabase } from './unifiedMemberSync';

let _lastUniqueId = Math.max(Date.now(), 1792849000000);

export const generateUniqueId = (): number => {
  const now = Date.now();
  _lastUniqueId = now > _lastUniqueId ? now : _lastUniqueId + 1;
  return _lastUniqueId;
};

/**
 * Sanitizes and repairs existing data to guarantee that every student, attendance record,
 * choir member, spiritual member, teacher, and annual plan item has a strictly unique, valid ID.
 * If any duplicates or invalid IDs are found (such as identical Date.now() collisions from past imports),
 * a fresh unique ID is deterministically assigned to the duplicate.
 */
const _sanitizedAppDataCache = new WeakSet<AppData>();

export const sanitizeAndDeduplicateAppData = (data: AppData): AppData => {
  if (!data || typeof data !== 'object') return data;
  if (_sanitizedAppDataCache.has(data)) return data;

  const seenIds = new Set<number>();
  let modified = false;

  const ensureUniqueId = (existingId: any): number => {
    const numId = Number(existingId);
    if (!numId || isNaN(numId) || numId <= 0 || seenIds.has(numId)) {
      modified = true;
      const newId = generateUniqueId();
      seenIds.add(newId);
      return newId;
    }
    seenIds.add(numId);
    return numId;
  };

  const validClassSet = new Set(CLASS_LIST);

  // 1. Sanitize students across all years and keep ONLY Makoya through Grade 12 classes
  const sanitizedStudents: AppData['students'] = {};
  if (data.students && typeof data.students === 'object') {
    Object.entries(data.students).forEach(([year, classesMap]) => {
      sanitizedStudents[year] = {};
      if (classesMap && typeof classesMap === 'object') {
        Object.entries(classesMap).forEach(([className, list]) => {
          if (!validClassSet.has(className)) {
            modified = true;
            return;
          }
          if (Array.isArray(list)) {
            sanitizedStudents[year][className] = list.map((student: Student) => {
              const checkedId = ensureUniqueId(student?.id);
              if (checkedId !== student?.id) {
                return { ...student, id: checkedId };
              }
              return student;
            });
          } else {
            sanitizedStudents[year][className] = [];
          }
        });
      }
    });
  }

  // 2. Sanitize attendance
  const sanitizedAttendance: AbsenteeRecord[] = Array.isArray(data.attendance)
    ? data.attendance
        .filter((rec) => {
          if (rec?.className && !validClassSet.has(rec.className)) {
            modified = true;
            return false;
          }
          return true;
        })
        .map((rec) => {
          const checkedId = ensureUniqueId(rec?.id);
          if (checkedId !== rec?.id) {
            return { ...rec, id: checkedId };
          }
          return rec;
        })
    : [];

  // 3. Sanitize choir members
  const sanitizedChoir: ChoirMember[] = Array.isArray(data.choirMembers)
    ? data.choirMembers.map((m) => {
        const checkedId = ensureUniqueId(m?.id);
        if (checkedId !== m?.id) {
          return { ...m, id: checkedId };
        }
        return m;
      })
    : [];

  // 4. Sanitize spiritual members
  const sanitizedSpiritual: SpiritualMember[] = Array.isArray(data.spiritualMembers)
    ? data.spiritualMembers.map((m) => {
        const checkedId = ensureUniqueId(m?.id);
        if (checkedId !== m?.id) {
          return { ...m, id: checkedId };
        }
        return m;
      })
    : [];

  // 5. Sanitize teachers (reassign deprecated classes to Makoya)
  const sanitizedTeachers: Teacher[] = Array.isArray(data.teachers)
    ? data.teachers.map((t) => {
        const checkedId = ensureUniqueId(t?.id);
        const validAssigned = t?.assignedClass && validClassSet.has(t.assignedClass)
          ? t.assignedClass
          : CLASS_LIST[0];
        if (checkedId !== t?.id || validAssigned !== t?.assignedClass) {
          modified = true;
          return { ...t, id: checkedId, assignedClass: validAssigned };
        }
        return t;
      })
    : [];

  // 6. Sanitize plans
  const sanitizedPlans: AnnualPlanItem[] = Array.isArray(data.plans)
    ? data.plans.map((p) => {
        const checkedId = ensureUniqueId(p?.id);
        if (checkedId !== p?.id) {
          return { ...p, id: checkedId };
        }
        return p;
      })
    : [];

  // 7. Sanitize & upgrade chapels list to DEFAULT_CHAPELS if old legacy list detected
  let sanitizedChapels = Array.isArray(data.chapels) ? data.chapels : [];
  if (
    sanitizedChapels.length === 0 ||
    sanitizedChapels.includes("ዋናው ማዕከል ቻፕል") ||
    sanitizedChapels.includes("ሰላም ቻፕል") ||
    !sanitizedChapels.includes("ኤልሮኢ ቻፕል")
  ) {
    sanitizedChapels = DEFAULT_CHAPELS;
    modified = true;
  }

  // Legacy chapel mapping for existing children in local state
  const legacyMap: Record<string, string> = {
    "ዋናው ማዕከል ቻፕል": "ኤልሮኢ ቻፕል",
    "ሰላም ቻፕል": "ሻሎም ቻፕል",
    "አማኑኤል ቻፕል": "ያህዌ ቻፕል",
    "ጽዮን ቻፕል": "አቤንኤዘር ቻፕል",
    "ገነት ቻፕል": "አዶናይ ቻፕል"
  };

  // 8. Sanitize churchChildren
  const sanitizedChurchChildren: ChurchChild[] = Array.isArray(data.churchChildren)
    ? data.churchChildren.map((c) => {
        const checkedId = ensureUniqueId(c?.id);
        const mappedChapel = (c?.chapel && legacyMap[c.chapel]) ? legacyMap[c.chapel] : c?.chapel;
        const normEdu = canonicalizeEducationLevel(c?.educationLevel);
        const normOcc = canonicalizeOccupation(c?.occupation);
        if (
          checkedId !== c?.id ||
          mappedChapel !== c?.chapel ||
          normEdu !== c?.educationLevel ||
          normOcc !== c?.occupation
        ) {
          modified = true;
          return {
            ...c,
            id: checkedId,
            chapel: mappedChapel || DEFAULT_CHAPELS[0],
            educationLevel: normEdu,
            occupation: normOcc
          };
        }
        return c;
      })
    : [];

  // 9. Sanitize churchMembers (unique IDs + canonical categories + sequential chapel codes & chapel ordering)
  let sanitizedChurchMembers = Array.isArray(data.churchMembers)
    ? data.churchMembers.map((m) => {
        const checkedId = ensureUniqueId(m?.id);
        const normEdu = canonicalizeEducationLevel(m?.educationLevel);
        const normOcc = canonicalizeOccupation(m?.occupation);
        if (
          checkedId !== m?.id ||
          normEdu !== m?.educationLevel ||
          normOcc !== m?.occupation
        ) {
          modified = true;
          return {
            ...m,
            id: checkedId,
            educationLevel: normEdu,
            occupation: normOcc
          };
        }
        return m;
      })
    : [];

  if (membersNeedCodeOrOrderSync(sanitizedChurchMembers)) {
    sanitizedChurchMembers = assignSequentialCodesAndSortMembers(sanitizedChurchMembers);
    modified = true;
  }

  // 10. Ensure pins, chapel PINs & org unit PINs exist
  const existingChapelPins = data.pins?.chapels || {};
  const mergedChapelPins: { [chapelName: string]: string } = { ...DEFAULT_CHAPEL_PINS, ...existingChapelPins };
  const existingUnitPins = data.pins?.units || {};
  const mergedUnitPins: { [unitId: string]: string } = {
    ...DEFAULT_ORG_UNIT_PINS,
    ...existingUnitPins
  };
  if (!existingUnitPins.children_ministry && data.pins?.leader) {
    mergedUnitPins.children_ministry = data.pins.leader;
  }
  const pinsNeedUpdate =
    !data.pins ||
    !data.pins.childrenCoordinator ||
    !data.pins.youthCoordinator ||
    !data.pins.chapels ||
    !data.pins.units ||
    DEFAULT_CHAPELS.some((ch) => !existingChapelPins[ch]) ||
    CHURCH_ORG_UNITS.some((u) => !mergedUnitPins[u.id]);
  if (pinsNeedUpdate) {
    modified = true;
  }

  // 10b. Sanitize departmentData record IDs without losing fields
  const rawDeptData = data.departmentData && typeof data.departmentData === 'object' ? data.departmentData : {};
  const sanitizedDepartmentData: { [unitId: string]: DepartmentWorkspaceData } = {};
  Object.entries(rawDeptData).forEach(([unitId, ws]) => {
    if (!ws || typeof ws !== 'object') return;
    sanitizedDepartmentData[unitId] = {
      members: Array.isArray(ws.members)
        ? ws.members.map((m) => {
            const checkedId = ensureUniqueId(m?.id);
            const normEdu = canonicalizeEducationLevel(m?.educationOrLevel);
            if (checkedId !== m?.id || normEdu !== m?.educationOrLevel) {
              modified = true;
              return { ...m, id: checkedId, educationOrLevel: normEdu };
            }
            return m;
          })
        : [],
      activities: Array.isArray(ws.activities)
        ? ws.activities.map((a) => {
            const checkedId = ensureUniqueId(a?.id);
            return checkedId !== a?.id ? { ...a, id: checkedId } : a;
          })
        : [],
      finances: Array.isArray(ws.finances)
        ? ws.finances.map((f) => {
            const checkedId = ensureUniqueId(f?.id);
            return checkedId !== f?.id ? { ...f, id: checkedId } : f;
          })
        : [],
      plans: Array.isArray(ws.plans)
        ? ws.plans.map((p) => {
            const checkedId = ensureUniqueId(p?.id);
            return checkedId !== p?.id ? { ...p, id: checkedId } : p;
          })
        : [],
      leaders: Array.isArray(ws.leaders)
        ? ws.leaders.map((ldr) => {
            const checkedId = ensureUniqueId(ldr?.id);
            return checkedId !== ldr?.id ? { ...ldr, id: checkedId } : ldr;
          })
        : [],
      chapelLeaders: Array.isArray(ws.chapelLeaders)
        ? ws.chapelLeaders.map((cl) => {
            const checkedId = ensureUniqueId(cl?.id);
            return checkedId !== cl?.id ? { ...cl, id: checkedId } : cl;
          })
        : [],
      historicalLeaders: Array.isArray(ws.historicalLeaders)
        ? ws.historicalLeaders.map((hl) => {
            const checkedId = ensureUniqueId(hl?.id);
            return checkedId !== hl?.id ? { ...hl, id: checkedId } : hl;
          })
        : [],
      spiritualMovements: Array.isArray(ws.spiritualMovements)
        ? ws.spiritualMovements.map((sm) => {
            const checkedId = ensureUniqueId(sm?.id);
            return checkedId !== sm?.id ? { ...sm, id: checkedId } : sm;
          })
        : [],
      hrRecords: Array.isArray(ws.hrRecords)
        ? ws.hrRecords.map((hr) => {
            const checkedId = ensureUniqueId(hr?.id);
            const normEdu = canonicalizeEducationLevel(hr?.educationLevel);
            if (checkedId !== hr?.id || normEdu !== hr?.educationLevel) {
              modified = true;
              return { ...hr, id: checkedId, educationLevel: normEdu };
            }
            return hr;
          })
        : [],
      assetRecords: Array.isArray(ws.assetRecords)
        ? ws.assetRecords.map((ar) => {
            const checkedId = ensureUniqueId(ar?.id);
            return checkedId !== ar?.id ? { ...ar, id: checkedId } : ar;
          })
        : [],
      chapelPlans:
        ws.chapelPlans && typeof ws.chapelPlans === 'object'
          ? Object.fromEntries(
              Object.entries(ws.chapelPlans).map(([cName, list]) => [
                cName,
                Array.isArray(list)
                  ? list.map((p) => {
                      const checkedId = ensureUniqueId(p?.id);
                      return checkedId !== p?.id ? { ...p, id: checkedId } : p;
                    })
                  : []
              ])
            )
          : {},
      spiritualMasterPlansByYear:
        ws.spiritualMasterPlansByYear && typeof ws.spiritualMasterPlansByYear === 'object'
          ? ws.spiritualMasterPlansByYear
          : undefined,
      chapelMasterPlans:
        ws.chapelMasterPlans && typeof ws.chapelMasterPlans === 'object'
          ? ws.chapelMasterPlans
          : undefined,
      chapelPerformanceAgreements:
        ws.chapelPerformanceAgreements && typeof ws.chapelPerformanceAgreements === 'object'
          ? ws.chapelPerformanceAgreements
          : undefined,
      sectorPerformanceAgreements:
        ws.sectorPerformanceAgreements && typeof ws.sectorPerformanceAgreements === 'object'
          ? ws.sectorPerformanceAgreements
          : undefined,
      youthChoirGroups: Array.isArray(ws.youthChoirGroups) ? ws.youthChoirGroups : undefined,
      youthChoirMembers: Array.isArray(ws.youthChoirMembers)
        ? ws.youthChoirMembers.map((m) => {
            const checkedId = ensureUniqueId(m?.id);
            return checkedId !== m?.id ? { ...m, id: checkedId } : m;
          })
        : undefined,
      youthWorshipLeaders: Array.isArray(ws.youthWorshipLeaders)
        ? ws.youthWorshipLeaders.map((m) => {
            const checkedId = ensureUniqueId(m?.id);
            return checkedId !== m?.id ? { ...m, id: checkedId } : m;
          })
        : undefined,
      youthDiscipleshipGroups: Array.isArray(ws.youthDiscipleshipGroups)
        ? ws.youthDiscipleshipGroups
        : undefined,
      youthDiscipleshipMembers: Array.isArray(ws.youthDiscipleshipMembers)
        ? ws.youthDiscipleshipMembers.map((m) => {
            const checkedId = ensureUniqueId(m?.id);
            return checkedId !== m?.id ? { ...m, id: checkedId } : m;
          })
        : undefined,
      youthCoordinatorNotes:
        typeof ws.youthCoordinatorNotes === 'string' ? ws.youthCoordinatorNotes : undefined,
      beneficiaryRecords: Array.isArray(ws.beneficiaryRecords)
        ? ws.beneficiaryRecords.map((b) => {
            const checkedId = ensureUniqueId(b?.id);
            return checkedId !== b?.id ? { ...b, id: checkedId } : b;
          })
        : undefined,
      missionaryRecords: Array.isArray(ws.missionaryRecords)
        ? ws.missionaryRecords.map((mr) => {
            const checkedId = ensureUniqueId(mr?.id);
            const normEdu = canonicalizeEducationLevel(mr?.educationLevel);
            if (checkedId !== mr?.id || normEdu !== mr?.educationLevel) {
              modified = true;
              return { ...mr, id: checkedId, educationLevel: normEdu };
            }
            return mr;
          })
        : undefined,
      missionaryReports: Array.isArray(ws.missionaryReports)
        ? ws.missionaryReports.map((rep) => {
            const checkedId = ensureUniqueId(rep?.id);
            return checkedId !== rep?.id ? { ...rep, id: checkedId } : rep;
          })
        : undefined,
      evangelismPaymentRecords: Array.isArray(ws.evangelismPaymentRecords)
        ? ws.evangelismPaymentRecords.map((pr) => {
            const checkedId = ensureUniqueId(pr?.id);
            return checkedId !== pr?.id ? { ...pr, id: checkedId } : pr;
          })
        : undefined,
      evangelismOverdueAlerts: Array.isArray(ws.evangelismOverdueAlerts)
        ? ws.evangelismOverdueAlerts.map((al) => {
            const checkedId = ensureUniqueId(al?.id);
            return checkedId !== al?.id ? { ...al, id: checkedId } : al;
          })
        : undefined,
      chapelEvangelismPartnerRecords: Array.isArray(ws.chapelEvangelismPartnerRecords)
        ? ws.chapelEvangelismPartnerRecords.map((cp) => {
            const checkedId = ensureUniqueId(cp?.id);
            return checkedId !== cp?.id ? { ...cp, id: checkedId } : cp;
          })
        : undefined,
      childrenEvangelismRecords: Array.isArray(ws.childrenEvangelismRecords)
        ? ws.childrenEvangelismRecords.map((cr) => {
            const checkedId = ensureUniqueId(cr?.id);
            return checkedId !== cr?.id ? { ...cr, id: checkedId } : cr;
          })
        : undefined,
      childrenCompassionRecords: Array.isArray(ws.childrenCompassionRecords)
        ? ws.childrenCompassionRecords.map((ccr) => {
            const checkedId = ensureUniqueId(ccr?.id);
            return checkedId !== ccr?.id ? { ...ccr, id: checkedId } : ccr;
          })
        : undefined,
      childBirthRecords: Array.isArray(ws.childBirthRecords)
        ? ws.childBirthRecords.map((br) => {
            const checkedId = ensureUniqueId(br?.id);
            return checkedId !== br?.id ? { ...br, id: checkedId } : br;
          })
        : undefined,
      bibleSchoolStudents: Array.isArray(ws.bibleSchoolStudents)
        ? ws.bibleSchoolStudents.map((st) => {
            const checkedId = ensureUniqueId(st?.id);
            return checkedId !== st?.id ? { ...st, id: checkedId } : st;
          })
        : undefined,
      bibleSchoolFeeDecisions: Array.isArray(ws.bibleSchoolFeeDecisions)
        ? ws.bibleSchoolFeeDecisions.map((fd) => {
            const checkedId = ensureUniqueId(fd?.id);
            return checkedId !== fd?.id ? { ...fd, id: checkedId } : fd;
          })
        : undefined,
      bibleSchoolTeachers: Array.isArray(ws.bibleSchoolTeachers)
        ? ws.bibleSchoolTeachers.map((bt) => {
            const checkedId = ensureUniqueId(bt?.id);
            return checkedId !== bt?.id ? { ...bt, id: checkedId } : bt;
          })
        : undefined,
      bibleSchoolCourses: Array.isArray(ws.bibleSchoolCourses)
        ? ws.bibleSchoolCourses.map((bc) => {
            const checkedId = ensureUniqueId(bc?.id);
            return checkedId !== bc?.id ? { ...bc, id: checkedId } : bc;
          })
        : undefined,
      bibleSchoolGrades: Array.isArray(ws.bibleSchoolGrades)
        ? ws.bibleSchoolGrades.map((bg) => {
            const checkedId = ensureUniqueId(bg?.id);
            return checkedId !== bg?.id ? { ...bg, id: checkedId } : bg;
          })
        : undefined,
      bibleSchoolTeacherRates:
        ws.bibleSchoolTeacherRates && typeof ws.bibleSchoolTeacherRates === 'object'
          ? ws.bibleSchoolTeacherRates
          : undefined,
      bibleSchoolTeacherPayments: Array.isArray(ws.bibleSchoolTeacherPayments)
        ? ws.bibleSchoolTeacherPayments.map((tp) => {
            const checkedId = ensureUniqueId(tp?.id);
            return checkedId !== tp?.id ? { ...tp, id: checkedId } : tp;
          })
        : undefined,
      bibleSchoolPaymentForms: Array.isArray(ws.bibleSchoolPaymentForms)
        ? ws.bibleSchoolPaymentForms.map((pf) => {
            const checkedId = ensureUniqueId(pf?.id);
            return checkedId !== pf?.id ? { ...pf, id: checkedId } : pf;
          })
        : undefined,
      bibleSchoolUpperDistribution:
        ws.bibleSchoolUpperDistribution && typeof ws.bibleSchoolUpperDistribution === 'object'
          ? ws.bibleSchoolUpperDistribution
          : undefined,
      childrenInternalBylaws:
        typeof ws.childrenInternalBylaws === 'string' ? ws.childrenInternalBylaws : undefined,
      childrenAcademicAwards: Array.isArray(ws.childrenAcademicAwards)
        ? ws.childrenAcademicAwards.map((aw) => {
            const checkedId = ensureUniqueId(aw?.id);
            return checkedId !== aw?.id ? { ...aw, id: checkedId } : aw;
          })
        : undefined,
      childrenCharterSeeded: ws.childrenCharterSeeded === true ? true : undefined,
      womenInternalBylaws:
        typeof ws.womenInternalBylaws === 'string' ? ws.womenInternalBylaws : undefined,
      womenCharterSeeded: ws.womenCharterSeeded === true ? true : undefined,
      eldersCharterNotes:
        typeof ws.eldersCharterNotes === 'string' ? ws.eldersCharterNotes : undefined,
      eldersCharterCustomMandates:
        ws.eldersCharterCustomMandates && typeof ws.eldersCharterCustomMandates === 'object'
          ? ws.eldersCharterCustomMandates
          : undefined,
      eldersCharterSeeded: ws.eldersCharterSeeded === true ? true : undefined,
      eldersDefaultPlansSeeded: ws.eldersDefaultPlansSeeded === true ? true : undefined,
      eldersPlansV2Seeded: ws.eldersPlansV2Seeded === true ? true : undefined,
      eldersDefaultSeeded: ws.eldersDefaultSeeded === true ? true : undefined,
      youthInternalBylaws:
        typeof ws.youthInternalBylaws === 'string' ? ws.youthInternalBylaws : undefined,
      youthCharterSeeded: ws.youthCharterSeeded === true ? true : undefined,
      unitCharterNotes:
        typeof ws.unitCharterNotes === 'string' ? ws.unitCharterNotes : undefined,
      unitCharterCustomMandates:
        ws.unitCharterCustomMandates && typeof ws.unitCharterCustomMandates === 'object'
          ? ws.unitCharterCustomMandates
          : undefined,
      unitCharterPlansSeeded: ws.unitCharterPlansSeeded === true ? true : undefined,
      evangelismMissionariesDefaultSeeded:
        ws.evangelismMissionariesDefaultSeeded === true ? true : undefined,
      adminHrDefaultSeeded: ws.adminHrDefaultSeeded === true ? true : undefined,
      adminHrMinistersV2Seeded: ws.adminHrMinistersV2Seeded === true ? true : undefined,
      adminHrMinistersV3Seeded: ws.adminHrMinistersV3Seeded === true ? true : undefined,
      adminHrMinistersV4Seeded: ws.adminHrMinistersV4Seeded === true ? true : undefined,
      adminHrMinistersV5Seeded: ws.adminHrMinistersV5Seeded === true ? true : undefined,
      sectorLeadersDefaultSeeded: ws.sectorLeadersDefaultSeeded === true ? true : undefined,
      bibleSchoolCourses2019Seeded: ws.bibleSchoolCourses2019Seeded === true ? true : undefined,
      bibleSchoolTeachers2019Seeded: ws.bibleSchoolTeachers2019Seeded === true ? true : undefined
    };
  });

  const curElders = sanitizedDepartmentData.elders_council;
  if (
    !curElders ||
    (!curElders.eldersDefaultSeeded &&
      curElders.members.length === 0 &&
      (curElders.leaders?.length || 0) === 0)
  ) {
    const seeded = createDefaultEldersCouncilWorkspaceData();
    sanitizedDepartmentData.elders_council = {
      ...(curElders || seeded),
      members: seeded.members.map((m) => ({ ...m, id: ensureUniqueId(m.id) })),
      leaders: (seeded.leaders || []).map((ldr) => ({ ...ldr, id: ensureUniqueId(ldr.id) })),
      plans: seeded.plans.map((p) => ({ ...p, id: ensureUniqueId(p.id) })),
      eldersCharterNotes: seeded.eldersCharterNotes,
      eldersCharterSeeded: true,
      eldersDefaultPlansSeeded: true,
      eldersPlansV2Seeded: true,
      eldersDefaultSeeded: true,
      sectorLeadersDefaultSeeded: true
    };
    modified = true;
  }

  const curEldersCharter = sanitizedDepartmentData.elders_council;
  if (
    !curEldersCharter ||
    !curEldersCharter.eldersCharterSeeded ||
    !curEldersCharter.eldersDefaultPlansSeeded ||
    !curEldersCharter.eldersPlansV2Seeded
  ) {
    const seededElders = createDefaultEldersCouncilWorkspaceData();
    const existingPlans = Array.isArray(curEldersCharter?.plans)
      ? curEldersCharter!.plans
      : [];

    const defaultById = new Map<number, (typeof DEFAULT_ELDERS_COUNCIL_PLANS)[number]>(
      DEFAULT_ELDERS_COUNCIL_PLANS.map((dp) => [dp.id, dp])
    );

    const upgradedExisting = existingPlans.map((p) => {
      const doneSum =
        (Number(p.q1Done) || 0) +
        (Number(p.q2Done) || 0) +
        (Number(p.q3Done) || 0) +
        (Number(p.q4Done) || 0);
      const normTask = normalizeAmharicSearchText(p.task);
      if (doneSum === 0) {
        if (
          p.id === 950003 ||
          (normTask.includes('23.1.3') && normTask.includes(normalizeAmharicSearchText('በየሶስት ወሩ')))
        ) {
          const def3 = defaultById.get(950003);
          if (def3) return { ...def3, id: p.id };
        }
        if (
          p.id === 950002 ||
          (normTask.includes('23.1.2') && normTask.includes(normalizeAmharicSearchText('ለንብረቱ')))
        ) {
          const def2 = defaultById.get(950002);
          if (def2) return { ...def2, id: p.id };
        }
      }
      return p;
    });

    const existingTaskKeys = new Set(
      upgradedExisting.map((p) => normalizeAmharicSearchText(p.task))
    );
    const existingIds = new Set(upgradedExisting.map((p) => p.id));

    const missingEldersPlans = DEFAULT_ELDERS_COUNCIL_PLANS.filter((dp) => {
      if (existingIds.has(dp.id)) return false;
      const dpKey = normalizeAmharicSearchText(dp.task);
      if (existingTaskKeys.has(dpKey)) return false;
      const clauseMatch = dp.task.match(/\((23\.1\.\d+|24\.1\.1)\)/);
      if (clauseMatch && upgradedExisting.some((ep) => String(ep.task || '').includes(clauseMatch[1]))) {
        return false;
      }
      return true;
    }).map((dp) => ({
      ...dp,
      id: ensureUniqueId(dp.id)
    }));

    sanitizedDepartmentData.elders_council = {
      ...(curEldersCharter || seededElders),
      plans: [...upgradedExisting, ...missingEldersPlans],
      eldersCharterNotes:
        curEldersCharter?.eldersCharterNotes &&
        curEldersCharter.eldersCharterNotes.trim() !== ''
          ? curEldersCharter.eldersCharterNotes
          : seededElders.eldersCharterNotes,
      eldersCharterSeeded: true,
      eldersDefaultPlansSeeded: true,
      eldersPlansV2Seeded: true
    };
    modified = true;
  }

  const curEvang = sanitizedDepartmentData.evangelism;
  if (
    !curEvang ||
    (!curEvang.evangelismMissionariesDefaultSeeded &&
      (curEvang.missionaryRecords?.length || 0) === 0)
  ) {
    const seededEvang = createDefaultEvangelismWorkspaceData();
    sanitizedDepartmentData.evangelism = {
      ...(curEvang || seededEvang),
      missionaryRecords: (seededEvang.missionaryRecords || []).map((mr) => ({
        ...mr,
        id: ensureUniqueId(mr.id)
      })),
      evangelismMissionariesDefaultSeeded: true
    };
    modified = true;
  }

  const curAdmin = sanitizedDepartmentData.admin_finance;
  if (
    !curAdmin ||
    (!curAdmin.adminHrDefaultSeeded && (curAdmin.hrRecords?.length || 0) === 0)
  ) {
    const seededAdmin = createDefaultAdminFinanceWorkspaceData();
    sanitizedDepartmentData.admin_finance = {
      ...(curAdmin || seededAdmin),
      hrRecords: (seededAdmin.hrRecords || []).map((hr) => ({
        ...hr,
        id: ensureUniqueId(hr.id)
      })),
      adminHrDefaultSeeded: true,
      adminHrMinistersV2Seeded: true,
      adminHrMinistersV3Seeded: true,
      adminHrMinistersV4Seeded: true
    };
    modified = true;
  } else if (!curAdmin.adminHrMinistersV3Seeded) {
    const existingHr = Array.isArray(curAdmin.hrRecords) ? curAdmin.hrRecords : [];
    const legacyNameToDefaultId: { [normStrippedName: string]: number } = {
      [normalizeAmharicSearchText('ታዲዎስ ሚልክያስ')]: 930004,
      [normalizeAmharicSearchText('ታጋይ ጵጥሮስ')]: 930005,
      [normalizeAmharicSearchText('ደማ መና')]: 930006,
      [normalizeAmharicSearchText('ጋይጣ ጩንዱሬ')]: 930008,
      [normalizeAmharicSearchText('አሰፋ አሳለ')]: 930010,
      [normalizeAmharicSearchText('ማቴዎስ ማሳነ')]: 930011,
      [normalizeAmharicSearchText('ልቤወርቅ ጨንቻ')]: 930017
    };

    const defaultById = new Map<number, typeof DEFAULT_FULL_TIME_MINISTERS[number]>();
    const defaultByStrippedKey = new Map<string, typeof DEFAULT_FULL_TIME_MINISTERS[number]>();
    DEFAULT_FULL_TIME_MINISTERS.forEach((def) => {
      defaultById.set(def.id, def);
      const k = stripEthiopianHonorificTitles(def.name) || normalizeAmharicSearchText(def.name);
      if (k) defaultByStrippedKey.set(k, def);
    });

    const matchedDefaultIds = new Set<number>();
    const upgradedExisting = existingHr.map((rec) => {
      if (rec.category !== 'full_time_minister') return rec;
      const strippedKey =
        stripEthiopianHonorificTitles(rec.name) || normalizeAmharicSearchText(rec.name);
      const legacyId = legacyNameToDefaultId[strippedKey];
      const def =
        defaultById.get(rec.id) ||
        (legacyId ? defaultById.get(legacyId) : undefined) ||
        defaultByStrippedKey.get(strippedKey);
      if (!def) return rec;
      matchedDefaultIds.add(def.id);
      return {
        ...rec,
        name: def.name,
        gender: def.gender,
        roleTitle: def.roleTitle,
        roleTitles: def.roleTitles ? [...def.roleTitles] : [],
        department: def.department,
        departments: def.departments ? [...def.departments] : [],
        phone: def.phone || rec.phone,
        status: def.status
      };
    });

    const missingMinisters = DEFAULT_FULL_TIME_MINISTERS.filter(
      (def) => !matchedDefaultIds.has(def.id)
    ).map((def) => ({
      ...def,
      id: ensureUniqueId(def.id),
      roleTitles: def.roleTitles ? [...def.roleTitles] : undefined,
      departments: def.departments ? [...def.departments] : undefined
    }));

    sanitizedDepartmentData.admin_finance = {
      ...curAdmin,
      hrRecords: [...upgradedExisting, ...missingMinisters],
      adminHrDefaultSeeded: true,
      adminHrMinistersV2Seeded: true,
      adminHrMinistersV3Seeded: true,
      adminHrMinistersV4Seeded: true
    };
    modified = true;
  } else if (!curAdmin.adminHrMinistersV4Seeded) {
    const existingHr = Array.isArray(curAdmin.hrRecords) ? curAdmin.hrRecords : [];
    const targetIds = new Set([930004, 930015]);
    const v4ById = new Map<number, typeof DEFAULT_FULL_TIME_MINISTERS[number]>();
    DEFAULT_FULL_TIME_MINISTERS.filter((d) => targetIds.has(d.id)).forEach((d) => v4ById.set(d.id, d));

    const gelatyaKey = normalizeAmharicSearchText('ገላትያ ደስታ');
    const tadewosKey = normalizeAmharicSearchText('ታዴዎስ ሚልክያስ');
    const tadewosLegacyKey = normalizeAmharicSearchText('ታዲዎስ ሚልክያስ');

    const upgradedExisting = existingHr.map((rec) => {
      if (rec.category !== 'full_time_minister') return rec;
      const strippedKey =
        stripEthiopianHonorificTitles(rec.name) || normalizeAmharicSearchText(rec.name);
      let def = v4ById.get(rec.id);
      if (!def) {
        if (strippedKey === gelatyaKey) def = v4ById.get(930015);
        else if (strippedKey === tadewosKey || strippedKey === tadewosLegacyKey) {
          def = v4ById.get(930004);
        }
      }
      if (!def) return rec;
      return {
        ...rec,
        name: def.name,
        gender: def.gender,
        roleTitle: def.roleTitle,
        roleTitles: def.roleTitles ? [...def.roleTitles] : [],
        department: def.department,
        departments: def.departments ? [...def.departments] : [],
        phone: def.phone || rec.phone,
        status: def.status
      };
    });

    sanitizedDepartmentData.admin_finance = {
      ...curAdmin,
      hrRecords: upgradedExisting,
      adminHrMinistersV4Seeded: true
    };
    modified = true;
  }

  const curAdminV5 = sanitizedDepartmentData.admin_finance;
  if (curAdminV5 && !curAdminV5.adminHrMinistersV5Seeded) {
    const existingHr = Array.isArray(curAdminV5.hrRecords) ? curAdminV5.hrRecords : [];
    const matewosKey = normalizeAmharicSearchText('ማቴዎስ ማሳኔ');
    const matewosLegacyKey = normalizeAmharicSearchText('ማቴዎስ ማሳነ');
    const v5MatewosDef = DEFAULT_FULL_TIME_MINISTERS.find((d) => d.id === 930011);

    const replaceLegacyEvangFellowship = (txt?: string): string | undefined => {
      if (!txt) return txt;
      return txt
        .replace(/የወንጌል\s*ማህበረተኛ\s*አስተባባሪ/g, 'የወንጌል አገልግሎት አስተባባሪ')
        .replace(/የወንጌል\s*ማህበረተኛ/g, 'የወንጌል አገልግሎት');
    };

    const upgradedHrV5 = existingHr.map((rec) => {
      const strippedKey =
        stripEthiopianHonorificTitles(rec.name) || normalizeAmharicSearchText(rec.name);
      const isMatewos =
        rec.id === 930011 || strippedKey === matewosKey || strippedKey === matewosLegacyKey;
      const hasLegacyRoleText =
        String(rec.roleTitle || '').includes('ማህበረተኛ') ||
        String(rec.department || '').includes('ማህበረተኛ') ||
        (rec.roleTitles || []).some((rt) => rt.includes('ማህበረተኛ')) ||
        (rec.departments || []).some((dp) => dp.includes('ማህበረተኛ'));

      if (!isMatewos && !hasLegacyRoleText) return rec;

      if (isMatewos && v5MatewosDef && (!rec.roleTitle || hasLegacyRoleText || rec.roleTitle.includes('ማህበረተኛ'))) {
        const nextRoleTitles = Array.from(
          new Set(
            (rec.roleTitles && rec.roleTitles.length > 0
              ? rec.roleTitles.map((r) => replaceLegacyEvangFellowship(r) || r)
              : v5MatewosDef.roleTitles || []
            ).filter(Boolean)
          )
        );
        const nextDepartments = Array.from(
          new Set(
            (rec.departments && rec.departments.length > 0
              ? rec.departments.map((d) => replaceLegacyEvangFellowship(d) || d)
              : v5MatewosDef.departments || []
            ).filter(Boolean)
          )
        );
        return {
          ...rec,
          name: v5MatewosDef.name,
          roleTitle: replaceLegacyEvangFellowship(rec.roleTitle) || v5MatewosDef.roleTitle,
          roleTitles: nextRoleTitles,
          department: nextDepartments.join(' / ') || v5MatewosDef.department,
          departments: nextDepartments
        };
      }

      const cleanedRoleTitles = Array.from(
        new Set((rec.roleTitles || []).map((r) => replaceLegacyEvangFellowship(r) || r).filter(Boolean))
      );
      const cleanedDepartments = Array.from(
        new Set((rec.departments || []).map((d) => replaceLegacyEvangFellowship(d) || d).filter(Boolean))
      );
      return {
        ...rec,
        roleTitle: replaceLegacyEvangFellowship(rec.roleTitle) || rec.roleTitle,
        roleTitles: rec.roleTitles ? cleanedRoleTitles : undefined,
        department: cleanedDepartments.join(' / ') || replaceLegacyEvangFellowship(rec.department),
        departments: rec.departments ? cleanedDepartments : undefined
      };
    });

    sanitizedDepartmentData.admin_finance = {
      ...curAdminV5,
      hrRecords: upgradedHrV5,
      adminHrMinistersV5Seeded: true
    };
    modified = true;
  }

  const evangMissionaries = Array.isArray(sanitizedDepartmentData.evangelism?.missionaryRecords)
    ? sanitizedDepartmentData.evangelism!.missionaryRecords!
    : [];
  const adminWsBeforeMissionarySync = sanitizedDepartmentData.admin_finance;
  if (adminWsBeforeMissionarySync && evangMissionaries.length > 0) {
    const missSync = syncMissionariesToHR(
      Array.isArray(adminWsBeforeMissionarySync.hrRecords)
        ? adminWsBeforeMissionarySync.hrRecords
        : [],
      evangMissionaries,
      sanitizedChurchMembers
    );
    if (missSync.changed) {
      sanitizedDepartmentData.admin_finance = {
        ...adminWsBeforeMissionarySync,
        hrRecords: missSync.updated
      };
      modified = true;
    }
  }

  const adminWsForPhoneSync = sanitizedDepartmentData.admin_finance;
  if (
    adminWsForPhoneSync &&
    Array.isArray(adminWsForPhoneSync.hrRecords) &&
    adminWsForPhoneSync.hrRecords.length > 0 &&
    sanitizedChurchMembers.length > 0
  ) {
    const phoneSyncResult = syncHRPhonesFromChurchMembers(
      adminWsForPhoneSync.hrRecords,
      sanitizedChurchMembers
    );
    if (phoneSyncResult.changed) {
      sanitizedDepartmentData.admin_finance = {
        ...adminWsForPhoneSync,
        hrRecords: phoneSyncResult.updated
      };
      modified = true;
    }
  }

  // Non-destructive seeding of official 12 sector leaders across workspaces
  (Object.entries(DEFAULT_SECTOR_LEADERS) as [OrgUnitId, UnitLeaderRecord[]][]).forEach(
    ([uId, defLeaders]) => {
      if (!defLeaders || defLeaders.length === 0) return;
      const curWs = sanitizedDepartmentData[uId] || createEmptyDepartmentWorkspaceData();
      if (curWs.sectorLeadersDefaultSeeded) return;

      const existingLeaders = Array.isArray(curWs.leaders) ? curWs.leaders : [];
      const defByKey = new Map<string, UnitLeaderRecord>();
      defLeaders.forEach((dl) => {
        const k = stripEthiopianHonorificTitles(dl.name) || normalizeAmharicSearchText(dl.name);
        if (k) defByKey.set(k, dl);
      });

      const matchedKeys = new Set<string>();
      const upgradedLeaders = existingLeaders.map((ldr) => {
        const k = stripEthiopianHonorificTitles(ldr.name) || normalizeAmharicSearchText(ldr.name);
        const def = defByKey.get(k);
        if (def) {
          matchedKeys.add(k);
          return {
            ...ldr,
            name: def.name,
            gender: def.gender,
            roleTitle: def.roleTitle,
            status: 'ንቁ',
            phone: ldr.phone || def.phone,
            notes: ldr.notes || def.notes
          };
        }
        if (uId === 'elders_council' && ldr.status === 'በአገልግሎት ላይ') {
          return { ...ldr, status: 'ንቁ' };
        }
        return ldr;
      });

      const missingLeaders = defLeaders
        .filter((dl) => {
          const k = stripEthiopianHonorificTitles(dl.name) || normalizeAmharicSearchText(dl.name);
          return !matchedKeys.has(k);
        })
        .map((dl) => ({ ...dl, id: ensureUniqueId(dl.id) }));

      let nextMembers = curWs.members;
      if (uId === 'elders_council' && Array.isArray(curWs.members)) {
        const lamarKey = normalizeAmharicSearchText('ላማሮ ሙጋላ');
        nextMembers = curWs.members.map((m) => {
          const mk = stripEthiopianHonorificTitles(m.name) || normalizeAmharicSearchText(m.name);
          if (mk === lamarKey) {
            return {
              ...m,
              name: 'አቶ ላማሮ ሙጋላ',
              roleOrClass: 'የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች) መሪ / ዋና ሰብሳቢ'
            };
          }
          return m;
        });
      }

      sanitizedDepartmentData[uId] = {
        ...curWs,
        members: nextMembers,
        leaders: [...missingLeaders, ...upgradedLeaders],
        sectorLeadersDefaultSeeded: true
      };
      modified = true;
    }
  );

  // Enrich sector leaders' missing phone/photo from HR records & church master registry
  const hrRecordsForLeaderSync = Array.isArray(sanitizedDepartmentData.admin_finance?.hrRecords)
    ? sanitizedDepartmentData.admin_finance!.hrRecords!
    : [];
  const hrByStrippedName = new Map<string, (typeof hrRecordsForLeaderSync)[number]>();
  hrRecordsForLeaderSync.forEach((hr) => {
    const k = stripEthiopianHonorificTitles(hr.name) || normalizeAmharicSearchText(hr.name);
    if (k && !hrByStrippedName.has(k)) {
      hrByStrippedName.set(k, hr);
    }
  });

  if (hrByStrippedName.size > 0 || sanitizedChurchMembers.length > 0) {
    Object.keys(sanitizedDepartmentData).forEach((uKey) => {
      const ws = sanitizedDepartmentData[uKey];
      if (!ws || !Array.isArray(ws.leaders) || ws.leaders.length === 0) return;
      let leadersChanged = false;
      const enrichedLeaders = ws.leaders.map((ldr) => {
        const hasPhone = Boolean(String(ldr.phone || '').trim());
        const hasPhoto = Boolean(ldr.photoDataUrl || ldr.photoStorageKey);
        if (hasPhone && hasPhoto) return ldr;

        const k = stripEthiopianHonorificTitles(ldr.name) || normalizeAmharicSearchText(ldr.name);
        const hrMatch = k ? hrByStrippedName.get(k) : undefined;
        const memberMatch =
          sanitizedChurchMembers.length > 0
            ? findMatchingChurchMemberForHR(ldr.name, sanitizedChurchMembers)
            : {};

        const foundPhone =
          (!hasPhone && (hrMatch?.phone?.trim() || memberMatch.phone?.trim())) || '';
        const foundPhotoUrl =
          (!hasPhoto && (hrMatch?.photoDataUrl || memberMatch.member?.photoDataUrl)) || undefined;
        const foundPhotoKey =
          (!hasPhoto && (hrMatch?.photoStorageKey || memberMatch.member?.photoStorageKey)) ||
          undefined;

        if (!foundPhone && !foundPhotoUrl && !foundPhotoKey) return ldr;

        leadersChanged = true;
        return {
          ...ldr,
          phone: hasPhone ? ldr.phone : foundPhone || undefined,
          photoDataUrl: ldr.photoDataUrl || foundPhotoUrl,
          photoStorageKey: ldr.photoStorageKey || foundPhotoKey
        };
      });

      if (leadersChanged) {
        sanitizedDepartmentData[uKey] = {
          ...ws,
          leaders: enrichedLeaders
        };
        modified = true;
      }
    });
  }

  // Ensure missing Children Ministry service groups, spiritual groups, internal bylaws, and missing charter plans
  const existingChoirGroups = Array.isArray(data.choirGroups) ? data.choirGroups : [];
  const mergedChoirGroups = Array.from(new Set([...existingChoirGroups, ...DEFAULT_CHOIR_GROUPS]));
  if (mergedChoirGroups.length !== existingChoirGroups.length) {
    modified = true;
  }

  const existingSpiritualGroups = Array.isArray(data.spiritualGroups) ? data.spiritualGroups : [];
  const mergedSpiritualGroups = Array.from(
    new Set([...existingSpiritualGroups, ...DEFAULT_SPIRITUAL_GROUPS])
  );
  if (mergedSpiritualGroups.length !== existingSpiritualGroups.length) {
    modified = true;
  }

  let finalSanitizedPlans = sanitizedPlans;
  const curChildren = sanitizedDepartmentData.children_ministry;
  if (!curChildren || !curChildren.childrenCharterSeeded) {
    const seededChildren = createDefaultChildrenMinistryWorkspaceData();
    sanitizedDepartmentData.children_ministry = {
      ...(curChildren || seededChildren),
      childrenInternalBylaws:
        curChildren?.childrenInternalBylaws && curChildren.childrenInternalBylaws.trim() !== ''
          ? curChildren.childrenInternalBylaws
          : seededChildren.childrenInternalBylaws,
      childrenAcademicAwards: curChildren?.childrenAcademicAwards || [],
      childrenCharterSeeded: true
    };
    const existingTaskKeys = new Set(
      finalSanitizedPlans.map((p) => normalizeAmharicSearchText(p.task))
    );
    const missingDefaultPlans = DEFAULT_ANNUAL_PLAN.filter(
      (dp) => !existingTaskKeys.has(normalizeAmharicSearchText(dp.task))
    ).map((dp) => ({
      ...dp,
      id: ensureUniqueId(dp.id)
    }));
    if (missingDefaultPlans.length > 0) {
      finalSanitizedPlans = [...finalSanitizedPlans, ...missingDefaultPlans];
    }
    modified = true;
  }

  const curWomen = sanitizedDepartmentData.women_ministry;
  if (!curWomen || !curWomen.womenCharterSeeded) {
    const seededWomen = createDefaultWomenMinistryWorkspaceData();
    const existingWomenPlans = Array.isArray(curWomen?.plans) ? curWomen!.plans : [];
    const existingWomenTaskKeys = new Set(
      existingWomenPlans.map((p) => normalizeAmharicSearchText(p.task))
    );
    const missingWomenPlans = DEFAULT_WOMEN_MINISTRY_PLANS.filter(
      (dp) => !existingWomenTaskKeys.has(normalizeAmharicSearchText(dp.task))
    ).map((dp) => ({
      ...dp,
      id: ensureUniqueId(dp.id)
    }));
    sanitizedDepartmentData.women_ministry = {
      ...(curWomen || seededWomen),
      plans: [...existingWomenPlans, ...missingWomenPlans],
      womenInternalBylaws:
        curWomen?.womenInternalBylaws && curWomen.womenInternalBylaws.trim() !== ''
          ? curWomen.womenInternalBylaws
          : seededWomen.womenInternalBylaws,
      womenCharterSeeded: true
    };
    modified = true;
  }

  const curYouth = sanitizedDepartmentData.youth_ministry;
  if (!curYouth || !curYouth.youthCharterSeeded) {
    const baseYouth = curYouth || createEmptyDepartmentWorkspaceData();
    sanitizedDepartmentData.youth_ministry = {
      ...baseYouth,
      youthInternalBylaws:
        curYouth?.youthInternalBylaws && curYouth.youthInternalBylaws.trim() !== ''
          ? curYouth.youthInternalBylaws
          : DEFAULT_YOUTH_INTERNAL_BYLAWS_TEXT,
      youthCharterSeeded: true
    };
    modified = true;
  }

  // Non-destructive seeding of Article 26-37 baseline plans & unit charter notes
  (Object.keys(UNIT_DEFAULT_PLANS_BY_ID) as OrgUnitId[]).forEach((uId) => {
    const defaultUnitPlans = UNIT_DEFAULT_PLANS_BY_ID[uId];
    if (!defaultUnitPlans || defaultUnitPlans.length === 0) return;
    const curUnit = sanitizedDepartmentData[uId];
    if (curUnit && curUnit.unitCharterPlansSeeded) return;
    const baseUnit = curUnit || createEmptyDepartmentWorkspaceData();
    const existingUnitPlans = Array.isArray(baseUnit.plans) ? baseUnit.plans : [];
    const existingTaskKeys = new Set(
      existingUnitPlans.map((p) => normalizeAmharicSearchText(p.task))
    );
    const existingIds = new Set(existingUnitPlans.map((p) => p.id));
    const missingUnitPlans = defaultUnitPlans
      .filter(
        (dp) =>
          !existingIds.has(dp.id) &&
          !existingTaskKeys.has(normalizeAmharicSearchText(dp.task))
      )
      .map((dp) => ({
        ...dp,
        id: ensureUniqueId(dp.id)
      }));
    const charterNotesFallback = UNIT_BYLAWS_CHARTERS[uId]?.defaultNotes;
    sanitizedDepartmentData[uId] = {
      ...baseUnit,
      plans: [...existingUnitPlans, ...missingUnitPlans],
      unitCharterNotes:
        baseUnit.unitCharterNotes && baseUnit.unitCharterNotes.trim() !== ''
          ? baseUnit.unitCharterNotes
          : charterNotesFallback,
      unitCharterPlansSeeded: true
    };
    modified = true;
  });

  // Non-destructive seeding of Birbir Bible School 2018-2019 official courses (30) and instructors (11)
  const curBibleSchool = sanitizedDepartmentData.bible_school;
  if (
    !curBibleSchool ||
    !curBibleSchool.bibleSchoolCourses2019Seeded ||
    !curBibleSchool.bibleSchoolTeachers2019Seeded
  ) {
    const baseBibleSchool = curBibleSchool || createEmptyDepartmentWorkspaceData();
    const existingCourses = Array.isArray(baseBibleSchool.bibleSchoolCourses)
      ? baseBibleSchool.bibleSchoolCourses
      : [];
    const existingTeachers = Array.isArray(baseBibleSchool.bibleSchoolTeachers)
      ? baseBibleSchool.bibleSchoolTeachers
      : [];

    let nextCourses = existingCourses;
    if (!curBibleSchool?.bibleSchoolCourses2019Seeded) {
      const existingSourceIds = new Set(
        existingCourses.map((c) => String(c.sourceId || '').trim()).filter(Boolean)
      );
      const existingCompositeKeys = new Set(
        existingCourses.map(
          (c) =>
            `${normalizeAmharicSearchText(c.title)}|${c.program}|${String(c.academicYear || '').trim()}|${c.semester || ''}`
        )
      );
      const missingCourses = DEFAULT_BIBLE_SCHOOL_COURSES.filter((dc) => {
        if (dc.sourceId && existingSourceIds.has(dc.sourceId)) return false;
        const key = `${normalizeAmharicSearchText(dc.title)}|${dc.program}|${String(dc.academicYear || '').trim()}|${dc.semester || ''}`;
        return !existingCompositeKeys.has(key);
      }).map((dc) => ({
        ...dc,
        id: ensureUniqueId(dc.id)
      }));
      nextCourses = [...existingCourses, ...missingCourses];
    }

    let nextTeachers = existingTeachers;
    if (!curBibleSchool?.bibleSchoolTeachers2019Seeded) {
      const existingTeacherKeys = new Set(
        existingTeachers
          .map((t) => stripEthiopianHonorificTitles(t.name) || normalizeAmharicSearchText(t.name))
          .filter(Boolean)
      );
      const missingTeachers = DEFAULT_BIBLE_SCHOOL_TEACHERS.filter((dt) => {
        const key = stripEthiopianHonorificTitles(dt.name) || normalizeAmharicSearchText(dt.name);
        return key ? !existingTeacherKeys.has(key) : true;
      }).map((dt) => ({
        ...dt,
        id: ensureUniqueId(dt.id)
      }));
      nextTeachers = [...existingTeachers, ...missingTeachers];
    }

    sanitizedDepartmentData.bible_school = {
      ...baseBibleSchool,
      bibleSchoolCourses: nextCourses,
      bibleSchoolTeachers: nextTeachers,
      bibleSchoolCourses2019Seeded: true,
      bibleSchoolTeachers2019Seeded: true
    };
    modified = true;
  }

  // 10c. Sanitize submissions array
  const sanitizedSubmissions: MinistrySubmission[] = Array.isArray(data.submissions)
    ? data.submissions.map((sub) => {
        const checkedId = ensureUniqueId(sub?.id);
        return checkedId !== sub?.id ? { ...sub, id: checkedId } : sub;
      })
    : [];

  // 10d. Sanitize planDispatches array
  const sanitizedPlanDispatches: PlanDispatchItem[] = Array.isArray(data.planDispatches)
    ? data.planDispatches.map((disp) => {
        const checkedId = ensureUniqueId(disp?.id);
        const dispPlans = Array.isArray(disp?.plans)
          ? disp.plans.map((p) => {
              const pId = ensureUniqueId(p?.id);
              return pId !== p?.id ? { ...p, id: pId } : p;
            })
          : [];
        return checkedId !== disp?.id || dispPlans !== disp?.plans
          ? { ...disp, id: checkedId, plans: dispPlans }
          : disp;
      })
    : [];

  // 10e. Sanitize failedLoginAttempts and blockedBrowsers arrays
  const sanitizedFailedLoginAttempts: FailedLoginAttemptRecord[] = Array.isArray(data.failedLoginAttempts)
    ? data.failedLoginAttempts.map((att) => {
        const checkedId = ensureUniqueId(att?.id);
        return checkedId !== att?.id ? { ...att, id: checkedId } : att;
      })
    : [];

  const sanitizedBlockedBrowsers: BlockedBrowserRule[] = Array.isArray(data.blockedBrowsers)
    ? data.blockedBrowsers.map((rule) => {
        const checkedId = ensureUniqueId(rule?.id);
        return checkedId !== rule?.id ? { ...rule, id: checkedId } : rule;
      })
    : [];

  const sanitizedOfficialLetters: OfficialChurchLetterRecord[] = Array.isArray(data.officialLetters)
    ? data.officialLetters.map((ltr) => {
        const checkedId = ensureUniqueId(ltr?.id);
        return checkedId !== ltr?.id ? { ...ltr, id: checkedId } : ltr;
      })
    : [];

  const sanitizedAnnouncements: ChurchAnnouncement[] = Array.isArray(data.announcements)
    ? data.announcements.map((ann) => {
        const checkedId = ensureUniqueId(ann?.id);
        return checkedId !== ann?.id ? { ...ann, id: checkedId } : ann;
      })
    : [];

  const sanitizedNotificationSubscribers: NotificationSubscriber[] = Array.isArray(
    data.notificationSubscribers
  )
    ? data.notificationSubscribers.map((sub) => {
        const checkedId = ensureUniqueId(sub?.id);
        return checkedId !== sub?.id ? { ...sub, id: checkedId } : sub;
      })
    : [];

  const rawGov = data.governance;
  const sanitizeGovArr = <T extends { id?: number }>(arr: T[] | undefined): T[] =>
    Array.isArray(arr)
      ? arr.map((item) => {
          const checkedId = ensureUniqueId(item?.id);
          return checkedId !== item?.id ? { ...item, id: checkedId } : item;
        })
      : [];

  const sanitizedGovernance: ChurchGovernanceState = {
    assemblyMeetings: sanitizeGovArr(rawGov?.assemblyMeetings),
    councilSessions: sanitizeGovArr(rawGov?.councilSessions),
    disbursementAuthorizations: sanitizeGovArr(rawGov?.disbursementAuthorizations),
    pastoralCases: sanitizeGovArr(rawGov?.pastoralCases),
    ordinanceLogs: sanitizeGovArr(rawGov?.ordinanceLogs),
    higherUnionDirectives: sanitizeGovArr(rawGov?.higherUnionDirectives),
    correspondenceLogs: sanitizeGovArr(rawGov?.correspondenceLogs),
    handoverRecords: sanitizeGovArr(rawGov?.handoverRecords),
    fiscalClosings: sanitizeGovArr(rawGov?.fiscalClosings)
  };
  if (!rawGov) {
    modified = true;
  }

  const sanitizedPageCorrespondenceLogs: NonNullable<AppData['pageCorrespondenceLogs']> = {};
  if (data.pageCorrespondenceLogs && typeof data.pageCorrespondenceLogs === 'object') {
    Object.entries(data.pageCorrespondenceLogs).forEach(([pageKey, arr]) => {
      if (!Array.isArray(arr)) {
        modified = true;
        return;
      }
      sanitizedPageCorrespondenceLogs[pageKey] = arr.map((item: PageCorrespondenceLetterRecord) => {
        const checkedId = ensureUniqueId(item?.id);
        const sanitizedSigs = Array.isArray(item?.letterSignatures)
          ? item.letterSignatures.map((sig) => {
              const sigId = ensureUniqueId(sig?.id);
              return sigId !== sig?.id ? { ...sig, id: sigId } : sig;
            })
          : item?.letterSignatures;
        if (checkedId !== item?.id || sanitizedSigs !== item?.letterSignatures) {
          return { ...item, id: checkedId, letterSignatures: sanitizedSigs };
        }
        return item;
      });
    });
  }

  const sanitizedPageSignatures: NonNullable<AppData['pageSignatures']> =
    data.pageSignatures && typeof data.pageSignatures === 'object' ? data.pageSignatures : {};
  const sanitizedSignatureActorControls: NonNullable<AppData['signatureActorControls']> =
    data.signatureActorControls && typeof data.signatureActorControls === 'object'
      ? data.signatureActorControls
      : {};

  // Sanitize weeklyAttendance & classSubjects to drop any non-Makoya..12th class keys
  const sanitizedWeeklyAttendance: AppData['weeklyAttendance'] = {};
  if (data.weeklyAttendance && typeof data.weeklyAttendance === 'object') {
    Object.entries(data.weeklyAttendance).forEach(([yr, cMap]) => {
      sanitizedWeeklyAttendance[yr] = {};
      if (cMap && typeof cMap === 'object') {
        Object.entries(cMap).forEach(([cName, val]) => {
          if (validClassSet.has(cName)) {
            sanitizedWeeklyAttendance[yr][cName] = val;
          } else {
            modified = true;
          }
        });
      }
    });
  }

  const sanitizedClassSubjects: AppData['classSubjects'] = {};
  if (data.classSubjects && typeof data.classSubjects === 'object') {
    Object.entries(data.classSubjects).forEach(([cName, val]) => {
      if (validClassSet.has(cName)) {
        sanitizedClassSubjects[cName] = val;
      } else {
        modified = true;
      }
    });
  }

  // 11. Ensure every teacher has a non-empty PIN (since teachers log in solely by PIN)
  const usedTeacherPins = new Set<string>(
    sanitizedTeachers.map((t) => String(t?.pin || '').trim()).filter(Boolean)
  );
  const ensuredTeachers = sanitizedTeachers.map((t) => {
    const curPin = String(t?.pin || '').trim();
    if (curPin) return t;
    let candidate = String(Math.floor(1000 + Math.random() * 9000));
    while (usedTeacherPins.has(candidate)) {
      candidate = String(Math.floor(1000 + Math.random() * 9000));
    }
    usedTeacherPins.add(candidate);
    modified = true;
    return { ...t, pin: candidate };
  });

  // 12. Ensure baseline ageReferenceYear (default 2017 E.C.) and years include 2017-2019
  const existingYears = Array.isArray(data.years) ? data.years : [];
  const mergedYears = Array.from(new Set(['2017', '2018', '2019', ...existingYears])).sort();
  if (mergedYears.length !== existingYears.length || !data.ageReferenceYear) {
    modified = true;
  }

  const baseResult: AppData = modified
    ? {
        ...data,
        years: mergedYears,
        ageReferenceYear: typeof data.ageReferenceYear === 'number' && data.ageReferenceYear > 1990 ? data.ageReferenceYear : 2017,
        pins: {
          admin: data.pins?.admin || '1234',
          leader: mergedUnitPins.children_ministry || data.pins?.leader || '5678',
          childrenCoordinator: data.pins?.childrenCoordinator || '5679',
          youthCoordinator: data.pins?.youthCoordinator || '3214',
          chapels: mergedChapelPins,
          units: mergedUnitPins
        },
        weeklyAttendance: sanitizedWeeklyAttendance,
        weekDates: data.weekDates || {},
        classSubjects: sanitizedClassSubjects,
        students: sanitizedStudents,
        attendance: sanitizedAttendance,
        choirGroups: mergedChoirGroups,
        choirMembers: sanitizedChoir,
        spiritualGroups: mergedSpiritualGroups,
        spiritualMembers: sanitizedSpiritual,
        teachers: ensuredTeachers,
        plans: finalSanitizedPlans,
        chapels: DEFAULT_CHAPELS,
        churchChildren: sanitizedChurchChildren,
        churchMembers: sanitizedChurchMembers,
        departmentData: sanitizedDepartmentData,
        submissions: sanitizedSubmissions,
        planDispatches: sanitizedPlanDispatches,
        officialLetters: sanitizedOfficialLetters,
        governance: sanitizedGovernance,
        pageCorrespondenceLogs: sanitizedPageCorrespondenceLogs,
        pageSignatures: sanitizedPageSignatures,
        signatureActorControls: sanitizedSignatureActorControls,
        failedLoginAttempts: sanitizedFailedLoginAttempts,
        blockedBrowsers: sanitizedBlockedBrowsers,
        pageSettings:
          data.pageSettings && typeof data.pageSettings === 'object' ? data.pageSettings : {},
        announcements: sanitizedAnnouncements,
        notificationSubscribers: sanitizedNotificationSubscribers,
        telegramSettings:
          data.telegramSettings && typeof data.telegramSettings === 'object'
            ? {
                ...data.telegramSettings,
                botUsername:
                  (data.telegramSettings.botUsername || '').trim().replace(/^@/, '') ||
                  DEFAULT_TELEGRAM_BOT_USERNAME
              }
            : {
                botUsername: DEFAULT_TELEGRAM_BOT_USERNAME,
                channelOrGroupChatId: '',
                autoBroadcastAnnouncements: true,
                allowPublicFinancialSummary: true
              }
      }
    : data;

  const unified = syncAllSectorsToChurchDatabase(baseResult, generateUniqueId);

  if (!modified && !unified.changed) {
    _sanitizedAppDataCache.add(data);
    return data;
  }

  _sanitizedAppDataCache.add(unified.data);
  return unified.data;
};
