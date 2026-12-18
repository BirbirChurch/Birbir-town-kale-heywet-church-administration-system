import { CHURCH_ORG_UNITS, getOrgUnitById } from '../constants/churchStructure';
import { DEFAULT_CHAPEL_PINS, DEFAULT_CHAPELS } from '../constants/initialData';
import { AppData, OrgUnitId } from '../types';
import { mapToOfficialChapel, normalizeAmharicSearchText } from './amharicSearchAndChapel';
import { ExecutiveConsolidatedReport } from './executiveReportAggregator';

export type TelegramBotTargetKind = 'unit' | 'chapel' | 'admin';

export interface TelegramBotTarget {
  kind: TelegramBotTargetKind;
  id: string;
  label: string;
  code?: string;
}

export type TelegramSectorSection =
  | 'overview'
  | 'plans'
  | 'activities'
  | 'finance'
  | 'members'
  | 'submissions';

const UNIT_EN_ALIASES: Record<OrgUnitId, string[]> = {
  general_assembly: ['general assembly', 'assembly', 'ጠቅላላ ጉባኤ', 'ጠቅላላ'],
  auditor: ['auditor', 'audit', 'ኦዲተር', 'ኦዲት'],
  elders_council: ['elders', 'executive', 'ሽማግሌ', 'ስራ አስፈጻሚ', 'ሽማግሌዎች'],
  office: ['office', 'secretary', 'ጽህፈት', 'ጽ/ቤት', 'ቢሮ'],
  holistic_community: ['holistic', 'community', 'ሁለንተናዊ', 'ማህበረሰብ'],
  development: ['development', 'ልማት'],
  admin_finance: ['admin', 'finance', 'hr', 'payroll', 'አስተዳደር', 'ፋይናንስ', 'ንብረት', 'ደመወዝ'],
  spiritual_council: ['spiritual', 'መንፈሳዊ', 'መንፈሳዊ ዘርፍ'],
  evangelism: ['evangelism', 'mission', 'missionary', 'ወንጌል', 'ሚስዮን', 'ሚሽነሪ'],
  deacons: ['deacons', 'ዲያቆን', 'ዲያቆናት'],
  women_ministry: ['women ministry', 'የሴቶች አገልግሎት'],
  youth_ministry: ['youth', 'choir', 'ወጣት', 'ወጣቶች', 'መዘምራን'],
  children_ministry: ['children', 'sunday school', 'ልጆች', 'ሰንበት', 'ህጻናት'],
  chapels_dept: ['chapels', 'chapel dept', 'ቻፕሎች', 'ቻፕል መምሪያ'],
  love_compassion: ['compassion', 'love', 'ፍቅር', 'ርህራሄ', 'ተረጂ'],
  bible_school: ['bible school', 'መጽሐፍ ቅዱስ', 'ትምህርት ቤት'],
  rehoboth_school: ['rehoboth', 'ርሆቦት', 'ርኆቦት'],
  men_fellowship: ['men fellowship', 'ወንዶች', 'የወንዶች መተሳሰብ'],
  women_fellowship: ['women fellowship', 'የሴቶች መተሳሰብ'],
  youth_children_dev_et1004: ['et 1004', 'et1004', '1004', 'ኢት 1004', 'ልማት ኢት']
};

export function getAllBotTargets(chapels: string[] = DEFAULT_CHAPELS): TelegramBotTarget[] {
  const list: TelegramBotTarget[] = CHURCH_ORG_UNITS.map((u) => ({
    kind: 'unit',
    id: u.id,
    label: u.name,
    code: u.code
  }));
  (chapels.length > 0 ? chapels : DEFAULT_CHAPELS).forEach((cName, idx) => {
    list.push({
      kind: 'chapel',
      id: cName,
      label: cName,
      code: `C${idx + 1}`
    });
  });
  list.push({
    kind: 'admin',
    id: 'super_admin',
    label: 'ዋና አዲሚን (Super Admin)',
    code: 'ADM'
  });
  return list;
}

export function findBotTargetCandidates(
  rawQuery: string,
  chapels: string[] = DEFAULT_CHAPELS
): TelegramBotTarget[] {
  const qNorm = normalizeAmharicSearchText(rawQuery);
  if (!qNorm) return [];

  const qRaw = rawQuery.trim().toLowerCase();
  const targets = getAllBotTargets(chapels);

  // Numbered pick support if user wrote exact number 1..N
  if (/^\d{1,2}$/.test(qRaw)) {
    const idx = parseInt(qRaw, 10) - 1;
    if (idx >= 0 && idx < targets.length) {
      return [targets[idx]];
    }
  }

  // Exact unit ID or code match
  const exactUnit = CHURCH_ORG_UNITS.find(
    (u) => u.id.toLowerCase() === qRaw || u.code.toLowerCase() === qRaw
  );
  if (exactUnit) {
    return [{ kind: 'unit', id: exactUnit.id, label: exactUnit.name, code: exactUnit.code }];
  }

  // Exact normalized label match
  const exactLabel = targets.filter((t) => normalizeAmharicSearchText(t.label) === qNorm);
  if (exactLabel.length > 0) return exactLabel;

  // Admin keywords
  if (
    qNorm === 'ዋና አዲሚን' ||
    qNorm === 'አዲሚን' ||
    qRaw === 'super admin' ||
    qRaw === 'superadmin' ||
    qRaw === 'admin'
  ) {
    return [{ kind: 'admin', id: 'super_admin', label: 'ዋና አዲሚን (Super Admin)', code: 'ADM' }];
  }

  // Substring & alias matching across units and chapels
  const matches: TelegramBotTarget[] = [];
  CHURCH_ORG_UNITS.forEach((u) => {
    const normName = normalizeAmharicSearchText(u.name);
    const aliases = (UNIT_EN_ALIASES[u.id] || []).map((a) => normalizeAmharicSearchText(a));
    if (
      normName.includes(qNorm) ||
      (normName.length >= 4 && qNorm.includes(normName)) ||
      aliases.some((a) => a.includes(qNorm) || (a.length >= 3 && qNorm.includes(a)))
    ) {
      matches.push({ kind: 'unit', id: u.id, label: u.name, code: u.code });
    }
  });

  (chapels.length > 0 ? chapels : DEFAULT_CHAPELS).forEach((cName, idx) => {
    const normC = normalizeAmharicSearchText(cName);
    if (normC.includes(qNorm) || (qNorm.length >= 3 && normC.replace(/\s*ቻፕል$/, '').includes(qNorm))) {
      matches.push({ kind: 'chapel', id: cName, label: cName, code: `C${idx + 1}` });
    }
  });

  return matches;
}

export function verifyTargetPinForClient(
  target: TelegramBotTarget,
  enteredPin: string,
  appData: AppData
): { ok: boolean; isAdminOverride: boolean; isTeacherPin?: boolean; teacherName?: string } {
  const clean = enteredPin.trim();
  if (!clean) return { ok: false, isAdminOverride: false };

  const adminPin = String(appData.pins?.admin || '1234').trim();
  if (adminPin && clean === adminPin) {
    return { ok: true, isAdminOverride: true };
  }

  if (target.kind === 'admin') {
    return { ok: false, isAdminOverride: false };
  }

  if (target.kind === 'chapel') {
    const expectedChapel = String(
      appData.pins?.chapels?.[target.id] || DEFAULT_CHAPEL_PINS[target.id] || ''
    ).trim();
    const deptPin = String(appData.pins?.units?.chapels_dept || getOrgUnitById('chapels_dept')?.defaultPin || '').trim();
    const ok = (expectedChapel !== '' && clean === expectedChapel) || (deptPin !== '' && clean === deptPin);
    return { ok, isAdminOverride: false };
  }

  const unitId = target.id as OrgUnitId;
  const unitDef = getOrgUnitById(unitId);
  if (!unitDef) return { ok: false, isAdminOverride: false };

  const unitPin = String(appData.pins?.units?.[unitId] || unitDef.defaultPin).trim();
  if (unitPin && clean === unitPin) {
    return { ok: true, isAdminOverride: false };
  }

  if (unitId === 'children_ministry') {
    const coordPin = String(appData.pins?.childrenCoordinator || '5679').trim();
    const leaderPin = String(appData.pins?.leader || '5678').trim();
    if (clean === coordPin || clean === leaderPin) {
      return { ok: true, isAdminOverride: false };
    }
    const teacher = (appData.teachers || []).find(
      (tItem) => String(tItem.pin || '').trim() !== '' && String(tItem.pin || '').trim() === clean
    );
    if (teacher) {
      return { ok: true, isAdminOverride: false, isTeacherPin: true, teacherName: teacher.name };
    }
  }

  if (unitId === 'youth_ministry') {
    const yCoordPin = String(appData.pins?.youthCoordinator || '3214').trim();
    if (clean === yCoordPin) {
      return { ok: true, isAdminOverride: false };
    }
  }

  return { ok: false, isAdminOverride: false };
}

export function formatBotSectorsDirectory(chapels: string[] = DEFAULT_CHAPELS): string {
  const unitLines = CHURCH_ORG_UNITS.map(
    (u, idx) => `${idx + 1}. [${u.code}] ${u.name}`
  );
  const chapelList = chapels.length > 0 ? chapels : DEFAULT_CHAPELS;
  const chapelLines = chapelList.map(
    (c, idx) => `${CHURCH_ORG_UNITS.length + idx + 1}. ⛪ ${c}`
  );
  return [
    '🏛 የቤተ ክርስቲያን ዘርፎች እና ቻፕሎች ዝርዝር',
    'የሚፈልጉትን ዘርፍ ስም ወይም ቁጥሩን ይጻፉ፤ ከዚያ የገጹን ምስጢር ቁጥር (PIN) ሲያስገቡ ሙሉ መረጃውን ያገኛሉ፦',
    '',
    ...unitLines,
    '',
    '⛪ 10ሩ ቻፕሎች፦',
    ...chapelLines,
    `${CHURCH_ORG_UNITS.length + chapelList.length + 1}. 🛡 ዋና አዲሚን (Super Admin)`
  ].join('\n');
}

export function formatUnlockedTargetSection(
  target: TelegramBotTarget,
  section: TelegramSectorSection,
  report: ExecutiveConsolidatedReport,
  appData: AppData,
  currentYear: string
): string {
  const hrRecords = appData.departmentData?.admin_finance?.hrRecords || [];
  const officialLetters = appData.officialLetters || [];
  const sundayTeachers = appData.teachers || [];
  const churchChildren = appData.churchChildren || [];
  const churchMembers = appData.churchMembers || [];
  const sundayClassMap = appData.students?.[currentYear] || {};

  if (target.kind === 'admin') {
    const { totals } = report;
    if (section === 'plans') {
      const out: string[] = [
        `🎯 ሁሉም ዘርፎች ሙሉ የስራ ክንውን (${totals.overallExecutionPct}% · ${totals.totalPlanDone.toLocaleString()}/${totals.totalPlanTarget.toLocaleString()})`
      ];
      report.sectorDetails.forEach((b) => {
        if (b.plans.length === 0) return;
        out.push('', `[${b.row.code}] ${b.row.nameAm} — ${b.row.planDone.toLocaleString()}/${b.row.planTarget.toLocaleString()} (${b.row.executionPct}%)`);
        b.plans.forEach((p, idx) => {
          out.push(`${idx + 1}. ${p.chapelName ? `[${p.chapelName}] ` : ''}${p.task} — ${p.done.toLocaleString()}/${p.target.toLocaleString()} (${p.pct}%)`);
        });
      });
      return out.join('\n');
    }
    if (section === 'activities') {
      const acts = report.activityEntries.map(
        (a, idx) =>
          `${idx + 1}. [${a.unitNameAm}] ${a.title} (${a.date}) — ${a.status}${a.participantsCount > 0 ? ` · ${a.participantsCount} ተሳታፊ` : ''}${a.summary ? ` · ${a.summary}` : ''}`
      );
      return [
        `📋 ሁሉም የተከናወኑ ተግባራት (${totals.completedActivities}/${totals.totalActivities})`,
        ...(acts.length ? acts : ['• የተመዘገበ ተግባር የለም።'])
      ].join('\n');
    }
    if (section === 'finance') {
      const topFin = report.sectorRows
        .filter((s) => s.income > 0 || s.expense > 0)
        .map(
          (s) =>
            `• ${s.nameAm}: ገቢ ${s.income.toLocaleString()} | ወጪ ${s.expense.toLocaleString()} | ቀሪ ${s.balance.toLocaleString()}`
        );
      const ledgerLines = report.financeEntries.map(
        (f, idx) =>
          `${idx + 1}. [${f.unitNameAm} · ${f.type}] ${f.category} — ${f.amount.toLocaleString()} ብር (${f.date})${f.description ? ` · ${f.description}` : ''}`
      );
      return [
        '💰 ሙሉ የቤተ ክርስቲያን ፋይናንስ ማጠቃለያ',
        `• ጠቅላላ ገቢ፦ ${totals.totalCombinedIncome.toLocaleString()} ብር`,
        `• ጠቅላላ ወጪ፦ ${totals.totalCombinedExpense.toLocaleString()} ብር`,
        `• የተጣራ ቀሪ ሂሳብ፦ ${totals.netCombinedBalance.toLocaleString()} ብር`,
        '',
        ...(topFin.length ? ['በየዘርፉ፦', ...topFin, ''] : []),
        ...(ledgerLines.length ? [`ሁሉም የፋይናንስ ዝውውሮች (${ledgerLines.length})፦`, ...ledgerLines] : ['• ምንም የፋይናንስ ዝውውር የለም።'])
      ].join('\n');
    }
    if (section === 'members') {
      const out: string[] = [
        '👥 ሙሉ የቤተ ክርስቲያን አባላት፣ ልጆች፣ ተማሪዎች እና አገልጋዮች',
        `• የቤ/ክ አባላት (Master Registry)፦ ${totals.totalChurchMembers.toLocaleString()}`,
        `• የቤ/ክ ልጆች (0–14)፦ ${totals.totalChurchChildren.toLocaleString()}`,
        `• የሰንበት ት/ቤት ተማሪዎች፦ ${totals.totalSundayStudents.toLocaleString()} | መምህራን፦ ${sundayTeachers.length}`,
        `• ወርሃዊ ደመወዝ ተከፋይ አገልጋዮች (HR)፦ ${hrRecords.length} (${totals.monthlyPayrollGross.toLocaleString()} ብር/ወር)`,
        '',
        '⛪ በየቻፕሉ ስርጭት፦',
        ...report.chapelRows.map(
          (c, i) =>
            `${i + 1}. ${c.chapelName} — አባላት ${c.churchMembersCount.toLocaleString()} · ልጆች ${c.churchChildrenCount.toLocaleString()} · ሰንበት ${c.sundayStudentsCount.toLocaleString()} · መሪዎች ${c.leadersCount}`
        )
      ];
      if (hrRecords.length > 0) {
        out.push('', `💼 የሰው ኃይል (HR) ዝርዝር (${hrRecords.length})፦`);
        hrRecords.forEach((h, i) => {
          out.push(`${i + 1}. ${h.name} — ${h.roleTitle || h.category} · ${(Number(h.monthlySalary) || 0).toLocaleString()} ብር`);
        });
      }
      return out.join('\n');
    }
    if (section === 'submissions') {
      const subs = report.submissions.map(
        (s, i) => `${i + 1}. [${s.senderUnitName}] ${s.title} (${s.period || s.year}) — ${s.status}`
      );
      const ltrs = officialLetters.map(
        (l, i) => `${i + 1}. [${l.letterNumber || '-'}] ${l.subjectName} — ${l.letterSubjectLine || l.letterType} (${l.issueDate})`
      );
      return [
        `📄 የቀረቡ ሪፖርቶች (${totals.totalSubmissions})`,
        ...(subs.length ? subs : ['• ምንም ሪፖርት የለም።']),
        '',
        `✉️ ይፋዊ ደብዳቤዎች (${officialLetters.length})`,
        ...(ltrs.length ? ltrs : ['• ምንም ደብዳቤ የለም።'])
      ].join('\n');
    }
    return [
      `🛡 ዋና አዲሚን — ሙሉ የቤተ ክርስቲያን መረጃ (${currentYear} ዓ/ም)`,
      `• አባላት፦ ${totals.totalChurchMembers.toLocaleString()} | ልጆች፦ ${totals.totalChurchChildren.toLocaleString()} | ሰንበት፦ ${totals.totalSundayStudents.toLocaleString()}`,
      `• አጠቃላይ ስራ ክንውን፦ ${totals.overallExecutionPct}% (${totals.totalPlanDone.toLocaleString()}/${totals.totalPlanTarget.toLocaleString()})`,
      `• ተግባራት፦ ${totals.completedActivities}/${totals.totalActivities}`,
      `• ጠቅላላ ገቢ፦ ${totals.totalCombinedIncome.toLocaleString()} ብር | ወጪ፦ ${totals.totalCombinedExpense.toLocaleString()} ብር`,
      `• የተጣራ ቀሪ ሂሳብ፦ ${totals.netCombinedBalance.toLocaleString()} ብር`,
      `• የቀረቡ ሪፖርቶች፦ ${totals.totalSubmissions} | ደብዳቤዎች፦ ${totals.totalOfficialLetters}`,
      '',
      '🏛 የሁሉም ዘርፎች ሁኔታ፦',
      ...report.sectorRows.map(
        (s, idx) =>
          `${idx + 1}. [${s.code}] ${s.nameAm} — ዕቅድ ${s.executionPct}% (${s.planDone}/${s.planTarget}) · ተግባር ${s.activitiesCount} · ገቢ ${s.income.toLocaleString()} · ወጪ ${s.expense.toLocaleString()} ብር`
      ),
      '',
      'ዝርዝር ለማየት ቁጥር ወይም ትዕዛዝ ይምረጡ፦ 1.ዕቅዶች  2.ተግባራት  3.ገቢ/ወጪ  4.አባላት  5.ሪፖርቶች'
    ].join('\n');
  }

  if (target.kind === 'chapel') {
    const targetNorm = mapToOfficialChapel(target.id);
    const chapelRow = report.chapelRows.find((c) => mapToOfficialChapel(c.chapelName) === targetNorm);
    const chapelPlans = appData.departmentData?.chapels_dept?.chapelPlans?.[target.id] || [];
    const chapelLeaders = (appData.departmentData?.chapels_dept?.chapelLeaders || []).filter(
      (l) => mapToOfficialChapel(l.chapel || '') === targetNorm
    );
    const chapelMembersList = churchMembers.filter(
      (m) => mapToOfficialChapel(m.chapel || '') === targetNorm
    );
    const chapelChildrenList = churchChildren.filter(
      (ch) => mapToOfficialChapel(ch.chapel || '') === targetNorm
    );

    if (section === 'plans') {
      const lines = chapelPlans.map(
        (p, idx) =>
          `${idx + 1}. ${p.task} — ${(Number(p.q1Done) || 0) + (Number(p.q2Done) || 0) + (Number(p.q3Done) || 0) + (Number(p.q4Done) || 0)} / ${p.yearPlan}`
      );
      return [
        `🎯 የ${target.label} ሙሉ የስራ ክንውን ዕቅዶች (${chapelPlans.length})`,
        ...(lines.length ? lines : ['• የተመዘገበ የቻፕል ዕቅድ የለም።'])
      ].join('\n');
    }
    if (section === 'finance') {
      return [
        `💰 የ${target.label} የተሳትፎ ገቢ`,
        `• የወንጌል አባላት ተሳትፎ ክፍያ፦ ${(chapelRow?.evangelismCollection || 0).toLocaleString()} ብር`,
        `• የልጆች ወንጌል ገቢ፦ ${(chapelRow?.childrenCollection || 0).toLocaleString()} ብር`
      ].join('\n');
    }
    if (section === 'members') {
      const leaderLines = chapelLeaders.map((l, i) => `${i + 1}. ${l.name} (${l.category})${l.phone ? ` · ${l.phone}` : ''}`);
      const memLines = chapelMembersList.map(
        (m, i) => `${i + 1}. ${m.memberCode ? `[${m.memberCode}] ` : ''}${m.name}${m.phone ? ` · ${m.phone}` : ''}`
      );
      const childLines = chapelChildrenList.map(
        (ch, i) => `${i + 1}. ${ch.name} (${ch.gender}${ch.age ? ` · ${ch.age} ዓመት` : ''})`
      );
      return [
        `👥 የ${target.label} ሙሉ አባላት፣ ልጆች እና መሪዎች`,
        `• የቤ/ክ አባላት፦ ${(chapelRow?.churchMembersCount || 0).toLocaleString()}`,
        `• ልጆች (0–14)፦ ${(chapelRow?.churchChildrenCount || 0).toLocaleString()}`,
        `• የሰንበት ት/ቤት ተማሪዎች፦ ${(chapelRow?.sundayStudentsCount || 0).toLocaleString()}`,
        '',
        `የቻፕሉ መሪዎች (${chapelLeaders.length})፦`,
        ...(leaderLines.length ? leaderLines : ['  ምንም መሪ አልተመዘገበም']),
        ...(memLines.length ? ['', `የቤ/ክ አባላት (${memLines.length})፦`, ...memLines] : []),
        ...(childLines.length ? ['', `የቻፕሉ ልጆች (${childLines.length})፦`, ...childLines] : [])
      ].join('\n');
    }

    return [
      `⛪ ${target.label} — የተረጋገጠ ሙሉ መረጃ (${currentYear} ዓ/ም)`,
      `• የቤ/ክ አባላት፦ ${(chapelRow?.churchMembersCount || 0).toLocaleString()} | ልጆች፦ ${(chapelRow?.churchChildrenCount || 0).toLocaleString()} | ሰንበት ተማሪ፦ ${(chapelRow?.sundayStudentsCount || 0).toLocaleString()}`,
      `• የስራ ክንውን፦ ${(chapelRow?.executionPct || 0)}% (${(chapelRow?.planDone || 0).toLocaleString()}/${(chapelRow?.planTarget || 0).toLocaleString()})`,
      `• የወንጌል ተሳትፎ ገቢ፦ ${(chapelRow?.evangelismCollection || 0).toLocaleString()} ብር | የልጆች ገቢ፦ ${(chapelRow?.childrenCollection || 0).toLocaleString()} ብር`,
      `• የቻፕል መሪዎች፦ ${chapelLeaders.length}`,
      '',
      'ዝርዝር ለማየት ይምረጡ፦ 1.ዕቅዶች  3.ገቢ  4.አባላት/መሪዎች  (/logout ለመዝጋት)'
    ].join('\n');
  }

  // Organizational sector unit
  const block = report.sectorDetails.find((b) => b.row.unitId === target.id);
  const ws = appData.departmentData?.[target.id as OrgUnitId];
  if (!block) {
    return `የ"${target.label}" ዘርፍ መረጃ አልተገኘም።`;
  }
  const { row, plans, activities, finances, submissions } = block;

  if (section === 'plans') {
    const lines = plans.map(
      (p, idx) => `${idx + 1}. ${p.chapelName ? `[${p.chapelName}] ` : ''}${p.task} — ${p.done.toLocaleString()}/${p.target.toLocaleString()} (${p.pct}%)`
    );
    return [
      `🎯 [${row.code}] ${row.nameAm} — ሙሉ የስራ ክንውን ዕቅዶች (${plans.length})`,
      `ጠቅላላ አፈጻጸም፦ ${row.planDone.toLocaleString()}/${row.planTarget.toLocaleString()} (${row.executionPct}%)`,
      '',
      ...(lines.length ? lines : ['• የተመዘገበ የዕቅድ ዝርዝር የለም።'])
    ].join('\n');
  }

  if (section === 'activities') {
    const lines = activities.map(
      (a, idx) =>
        `${idx + 1}. ${a.title} (${a.date}) — ${a.status}${a.participantsCount > 0 ? ` · ${a.participantsCount} ተሳታፊ` : ''}${a.summary ? ` · ${a.summary}` : ''}`
    );
    const out = [
      `📋 [${row.code}] ${row.nameAm} — ሙሉ የተከናወኑ ተግባራት (${activities.length})`,
      ...(lines.length ? lines : ['• የተመዘገበ ተግባር የለም።'])
    ];
    if (row.unitId === 'evangelism') {
      const mReps = ws?.missionaryReports || [];
      out.push('', `🌍 የሚሽነሪ ሩብ ዓመት ሪፖርቶች (${mReps.length})፦`);
      if (mReps.length === 0) out.push('• የለም');
      else {
        mReps.forEach((mr, i) => {
          out.push(`${i + 1}. ${mr.missionaryName} (${mr.missionField}) · ${mr.year}`);
        });
      }
    }
    return out.join('\n');
  }

  if (section === 'finance') {
    const lines = finances.map(
      (f, idx) =>
        `${idx + 1}. [${f.type}] ${f.category} — ${f.amount.toLocaleString()} ብር (${f.date})${f.description ? ` · ${f.description}` : ''}`
    );
    const out = [
      `💰 [${row.code}] ${row.nameAm} — ሙሉ የገቢ እና ወጪ ዝርዝር`,
      `• ጠቅላላ ገቢ፦ ${row.income.toLocaleString()} ብር`,
      `• ጠቅላላ ወጪ፦ ${row.expense.toLocaleString()} ብር`,
      `• ቀሪ ሂሳብ፦ ${row.balance.toLocaleString()} ብር`,
      '',
      ...(lines.length ? lines : ['• የተመዘገበ የገቢ ወይም የወጪ ዝውውር የለም።'])
    ];
    if (row.unitId === 'bible_school') {
      const fees = ws?.bibleSchoolFeeDecisions || [];
      out.push('', `📜 የሰሚስተር ክፍያ ውሳኔዎች (${fees.length})፦`);
      if (fees.length === 0) out.push('• የለም');
      else {
        fees.forEach((fd, idx) => {
          const tot =
            (Number(fd.tuitionAmount) || 0) +
            (Number(fd.registrationFee) || 0) +
            (Number(fd.bookAndExamFee) || 0);
          out.push(
            `${idx + 1}. ${fd.year} ${fd.semesterLabel || fd.semester} (${fd.program === 'diploma' ? 'ድፕሎማ' : 'ድግሪ'}) — ጠቅላላ ${tot.toLocaleString()} ብር${fd.dueDate ? ` · ቀን ${fd.dueDate}` : ''}${fd.decisionNotes ? ` · ${fd.decisionNotes}` : ''}`
          );
        });
      }
    } else if (row.unitId === 'admin_finance') {
      if (hrRecords.length > 0) {
        out.push('', `💼 የHR ደመወዝ ዝርዝር (${hrRecords.length})፦`);
        hrRecords.forEach((h, i) => {
          out.push(`${i + 1}. ${h.name} — ${(Number(h.monthlySalary) || 0).toLocaleString()} ብር (${h.roleTitle || h.category})`);
        });
      }
    }
    return out.join('\n');
  }

  if (section === 'members') {
    const members = ws?.members || [];
    const leaders = ws?.leaders || [];
    const out: string[] = [
      `👥 [${row.code}] ${row.nameAm} — ሙሉ አባላት እና አመራሮች`,
      `• የተመዘገቡ አባላት/ተማሪዎች፦ ${row.membersCount.toLocaleString()}`,
      `• የዘርፉ መሪዎች (${leaders.length})፦ ${leaders.map((l) => `${l.name} (${l.roleTitle})`).join('፣ ') || 'የለም'}`
    ];

    if (members.length > 0) {
      out.push('', `የዘርፉ አባላት ዝርዝር (${members.length})፦`);
      members.forEach((m, i) => {
        out.push(`${i + 1}. ${m.name} — ${m.roleOrClass}${m.phone ? ` · ${m.phone}` : ''}`);
      });
    }

    if (row.unitId === 'bible_school') {
      const bStuds = ws?.bibleSchoolStudents || [];
      const bTeach = ws?.bibleSchoolTeachers || [];
      const degList = bStuds.filter((s) => s.program === 'degree');
      const dipList = bStuds.filter((s) => s.program !== 'degree');
      out.push('', `🎓 የድግሪ ተማሪዎች (${degList.length})፦`);
      if (degList.length === 0) out.push('• የለም');
      else degList.forEach((st, i) => out.push(`${i + 1}. ${st.name} (${st.yearLevel}) · የተከፈለ ${(Number(st.paidAmount) || 0).toLocaleString()} ብር`));
      out.push('', `📘 የድፕሎማ ተማሪዎች (${dipList.length})፦`);
      if (dipList.length === 0) out.push('• የለም');
      else dipList.forEach((st, i) => out.push(`${i + 1}. ${st.name} (${st.yearLevel}) · የተከፈለ ${(Number(st.paidAmount) || 0).toLocaleString()} ብር`));
      out.push('', `👩‍🏫 የትምህርት ቤት መምህራን (${bTeach.length})፦`);
      if (bTeach.length === 0) out.push('• የለም');
      else bTeach.forEach((t, i) => out.push(`${i + 1}. ${t.name} (${t.qualification}) · ${t.coursesTaught}`));
    } else if (row.unitId === 'children_ministry') {
      out.push('', `• የቤ/ክ ልጆች (0–14)፦ ${churchChildren.length.toLocaleString()}`);
      out.push(`• የሰንበት ት/ቤት ተማሪዎች፦ ${report.totals.totalSundayStudents.toLocaleString()} | መምህራን፦ ${sundayTeachers.length}`);
      if (sundayTeachers.length > 0) {
        out.push('', `የሰንበት ት/ቤት መምህራን (${sundayTeachers.length})፦`);
        sundayTeachers.forEach((st, i) => out.push(`${i + 1}. ${st.name}${st.assignedClass ? ` — ${st.assignedClass}` : ''}`));
      }
      if (Object.keys(sundayClassMap).length > 0) {
        out.push('', 'የሰንበት ት/ቤት ክፍሎች፦');
        Object.entries(sundayClassMap).forEach(([cls, arr]) => {
          out.push(`• ${cls}፦ ${Array.isArray(arr) ? arr.length : 0} ተማሪዎች`);
        });
      }
      if (churchChildren.length > 0) {
        out.push('', `የቤ/ክ ልጆች ዝርዝር (${churchChildren.length})፦`);
        churchChildren.forEach((ch, i) => out.push(`${i + 1}. ${ch.name} (${ch.gender}${ch.age ? ` · ${ch.age} ዓመት` : ''})${ch.chapel ? ` — ${ch.chapel}` : ''}`));
      }
    } else if (row.unitId === 'admin_finance') {
      out.push('', `💼 የHR አገልጋዮች (${hrRecords.length})፦`);
      hrRecords.forEach((h, i) => out.push(`${i + 1}. ${h.name} — ${h.roleTitle || h.category} · ${(Number(h.monthlySalary) || 0).toLocaleString()} ብር`));
    } else if (row.unitId === 'evangelism') {
      const mis = ws?.missionaryRecords || [];
      out.push('', `🌍 ሚሽነሪዎች (${mis.length})፦`);
      mis.forEach((mr, i) => out.push(`${i + 1}. ${mr.name} — ${mr.missionField} (${mr.scope})`));
    } else if (row.unitId === 'love_compassion') {
      const bens = ws?.beneficiaryRecords || [];
      out.push('', `🤝 ተረጂዎች (${bens.length})፦`);
      bens.forEach((b, i) => out.push(`${i + 1}. ${b.name} (${b.supportType === 'permanent' ? 'ቋሚ' : 'ጊዜያዊ'}) — ${b.aidCategory}`));
    }
    return out.join('\n');
  }

  if (section === 'submissions') {
    const lines = submissions.map(
      (s, idx) => `${idx + 1}. ${s.title} (${s.period || s.year}) — ${s.status}`
    );
    const out = [
      `📄 [${row.code}] ${row.nameAm} — ሙሉ የቀረቡ ሪፖርቶች (${submissions.length})`,
      ...(lines.length ? lines : ['• የቀረበ ሪፖርት የለም።'])
    ];
    if (row.unitId === 'elders_council' || row.unitId === 'spiritual_council' || row.unitId === 'admin_finance') {
      out.push('', `✉️ ይፋዊ ደብዳቤዎች (${officialLetters.length})፦`);
      if (officialLetters.length === 0) out.push('• የለም');
      else officialLetters.forEach((l, i) => out.push(`${i + 1}. [${l.letterNumber || '-'}] ${l.subjectName} — ${l.letterSubjectLine || l.letterType}`));
    }
    return out.join('\n');
  }

  // Default: complete sector overview
  const specialNotes: string[] = [];
  if (row.unitId === 'bible_school') {
    const bStuds = ws?.bibleSchoolStudents || [];
    const fees = ws?.bibleSchoolFeeDecisions || [];
    const bTeach = ws?.bibleSchoolTeachers || [];
    specialNotes.push(
      `• ተማሪዎች፦ ${bStuds.length} (ድግሪ ${bStuds.filter((s) => s.program === 'degree').length} / ድፕሎማ ${bStuds.filter((s) => s.program === 'diploma').length}) | መምህራን፦ ${bTeach.length} | የክፍያ ውሳኔዎች፦ ${fees.length}`
    );
  }
  if (row.unitId === 'evangelism') {
    specialNotes.push(`• የሚሽነሪ ሩብ ዓመት ሪፖርቶች፦ ${block.missionaryReportsCount}`);
  }
  if (row.unitId === 'children_ministry') {
    specialNotes.push(
      `• የሰንበት ት/ቤት ተማሪዎች፦ ${report.totals.totalSundayStudents.toLocaleString()} | መምህራን፦ ${sundayTeachers.length}`
    );
  }
  if (row.unitId === 'admin_finance') {
    specialNotes.push(
      `• አገልጋዮች (HR)፦ ${hrRecords.length} | ወርሃዊ ደመወዝ፦ ${report.totals.monthlyPayrollGross.toLocaleString()} ብር`
    );
  }

  return [
    `🔓 [${row.code}] ${row.nameAm} — የተረጋገጠ ሙሉ መረጃ (${currentYear} ዓ/ም)`,
    `• አባላት/ተማሪዎች፦ ${row.membersCount.toLocaleString()} | መሪዎች፦ ${row.leadersCount}`,
    `• የስራ ክንውን፦ ${row.executionPct}% (${row.planDone.toLocaleString()}/${row.planTarget.toLocaleString()} · ${row.plansCount} ዕቅዶች)`,
    `• የተከናወኑ ተግባራት፦ ${row.activitiesCompleted} የተጠናቀቁ / ${row.activitiesCount} ጠቅላላ`,
    `• ገቢ፦ ${row.income.toLocaleString()} ብር | ወጪ፦ ${row.expense.toLocaleString()} ብር | ቀሪ፦ ${row.balance.toLocaleString()} ብር`,
    `• የቀረቡ ሪፖርቶች፦ ${row.submissionsCount}`,
    ...specialNotes,
    '',
    'ዝርዝሩን ለማየት ከታች ያሉትን ቁጥሮች ወይም አዝራሮች ይጫኑ፦',
    '1. የስራ ክንውን ዕቅዶች  |  2. የተከናወኑ ተግባራት  |  3. ገቢ እና ወጪ',
    '4. አባላት እና መሪዎች  |  5. የቀረቡ ሪፖርቶች  |  /logout (መዝጋት)'
  ].join('\n');
}
