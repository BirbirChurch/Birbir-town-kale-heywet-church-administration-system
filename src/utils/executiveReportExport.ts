import type PptxGenJS from 'pptxgenjs';
import { ExecutiveConsolidatedReport, ExecutiveSectorDetailBlock } from './executiveReportAggregator';
import { formatDualDateText } from './ethiopianDate';

const escapeHtml = (value: string | number | undefined | null): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const triggerFileDownload = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const safeFileSlug = (report: ExecutiveConsolidatedReport): string =>
  `የስራ_አስፈጻሚዎች_የተጠቃለለ_ሪፖርት_${report.year}_${report.periodScope}`;

const computeChapelTotals = (report: ExecutiveConsolidatedReport) =>
  report.chapelRows.reduce(
    (acc, c) => {
      acc.members += c.churchMembersCount;
      acc.children += c.churchChildrenCount;
      acc.sunday += c.sundayStudentsCount;
      acc.target += c.planTarget;
      acc.done += c.planDone;
      acc.evang += c.evangelismCollection;
      acc.chEvg += c.childrenCollection;
      acc.leaders += c.leadersCount;
      return acc;
    },
    { members: 0, children: 0, sunday: 0, target: 0, done: 0, evang: 0, chEvg: 0, leaders: 0 }
  );

// =========================================================================
// 1. EXCEL EXPORT (.xlsx) — Sector-by-Sector First -> Overall Church Totals
// =========================================================================
export async function exportExecutiveReportToExcel(
  report: ExecutiveConsolidatedReport,
  lang: 'am' | 'en' = 'am'
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const { totals } = report;
  const chapelTotals = computeChapelTotals(report);
  const periodTitle = lang === 'en' ? report.periodLabelEn : report.periodLabelAm;

  // Sheet 1: Complete Breakdown By Each Sector Name
  const bySectorSheetRows: (string | number)[][] = [
    ['የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን — ክፍል 1፦ በእያንዳንዱ ዘርፍ ስም የተዘረዘሩ ስራዎች፣ ተግባራት፣ ገቢ እና ወጪ'],
    [`የሪፖርት ጊዜ፦ ${periodTitle}  |  የተዘጋጀበት ቀን፦ ${report.generatedAtDisplay}`],
    []
  ];

  report.sectorDetails.forEach((block, idx) => {
    const { row, plans, activities, finances, submissions, hasAnyRecords } = block;
    bySectorSheetRows.push([
      `ዘርፍ ${idx + 1}: [${row.code}] ${row.nameAm}`,
      `አባላት: ${row.membersCount}`,
      `ክንውን: ${row.planDone}/${row.planTarget} (${row.executionPct}%)`,
      `ተግባራት: ${row.activitiesCompleted}/${row.activitiesCount}`,
      `ገቢ: ${row.income} ብር`,
      `ወጪ: ${row.expense} ብር`,
      `ቀሪ: ${row.balance} ብር`
    ]);

    if (!hasAnyRecords) {
      bySectorSheetRows.push(['', 'በተመረጠው ጊዜ በዚህ ዘርፍ የተመዘገበ የስራ ክንውን፣ ተግባር ወይም ፋይናንስ የለም።']);
      bySectorSheetRows.push([]);
      return;
    }

    if (plans.length > 0) {
      bySectorSheetRows.push(['  ሀ) የስራ ክንውን (ዕቅድ)', 'መለኪያ', 'ዒላማ', 'ክንውን', 'አፈጻጸም %', 'ኃላፊ / ቻፕል', '']);
      plans.forEach((p) => {
        bySectorSheetRows.push([
          `  • ${p.task}`,
          p.unit,
          p.target,
          p.done,
          `${p.pct}%`,
          p.chapelName ? `${p.chapelName}${p.role ? ` (${p.role})` : ''}` : p.role || '—',
          ''
        ]);
      });
    }

    if (activities.length > 0) {
      bySectorSheetRows.push(['  ለ) የተከናወኑ ተግባራት', 'ቀን', 'ምድብ', 'ቦታ / ቡድን', 'ተሳታፊዎች', 'ሁኔታ', 'ማብራሪያ']);
      activities.forEach((a) => {
        bySectorSheetRows.push([
          `  • ${a.title}`,
          a.date,
          a.category,
          a.locationOrGroup || '—',
          a.participantsCount,
          a.status,
          a.summary || ''
        ]);
      });
    }

    if (finances.length > 0) {
      bySectorSheetRows.push(['  ሐ) የገቢ እና የወጪ ዝርዝር', 'ቀን', 'ዓይነት', 'የሂሳብ ምድብ', 'መግለጫ', 'ደረሰኝ', 'መጠን (ብር)']);
      finances.forEach((f) => {
        bySectorSheetRows.push([
          `  • ${f.category}`,
          f.date,
          f.type,
          f.category,
          f.description,
          f.receiptOrRef || '—',
          f.type === 'ወጪ' ? -f.amount : f.amount
        ]);
      });
      bySectorSheetRows.push(['  የዘርፉ ድምር', '', '', `ገቢ: ${row.income}`, `ወጪ: ${row.expense}`, 'ቀሪ ሂሳብ:', row.balance]);
    }

    if (submissions.length > 0) {
      bySectorSheetRows.push(['  መ) የቀረቡ ሪፖርቶች', 'ቀን', 'ላኪ', 'ርዕስ', 'ጊዜ', 'ሁኔታ', '']);
      submissions.forEach((s) => {
        bySectorSheetRows.push([
          `  • ${s.title}`,
          formatDualDateText(s.submittedAt, 'am'),
          s.senderChapel || s.senderUnitName,
          s.title,
          s.period || s.year,
          s.status,
          ''
        ]);
      });
    }

    bySectorSheetRows.push([]);
  });

  const wsBySector = XLSX.utils.aoa_to_sheet(bySectorSheetRows);
  wsBySector['!cols'] = [
    { wch: 42 },
    { wch: 16 },
    { wch: 18 },
    { wch: 24 },
    { wch: 30 },
    { wch: 20 },
    { wch: 26 }
  ];
  XLSX.utils.book_append_sheet(wb, wsBySector, 'በዘርፍ ስም ዝርዝር');

  // Sheet 2: Full Church Overall Executive Summary (Part 2)
  const summaryRows: (string | number)[][] = [
    ['ክፍል 2፦ ሙሉ የቤተ ክርስቲያን አጠቃላይ ሪፖርት እና ጠቅላላ ድምር'],
    [`የሪፖርት ጊዜ፦ ${periodTitle}`],
    [`የተዘጋጀበት ቀን፦ ${report.generatedAtDisplay}`],
    [],
    ['አጠቃላይ የቤተ ክርስቲያን አመልካች (Church-Wide Indicator)', 'ጠቅላላ ውጤት / መጠን'],
    ['ጠቅላላ የቤተ ክርስቲያን አባላት (Master Registry)', totals.totalChurchMembers],
    ['ጠቅላላ የቤተ ክርስቲያን ልጆች (0–14)', totals.totalChurchChildren],
    ['የሰንበት ትምህርት ቤት ተማሪዎች', totals.totalSundayStudents],
    ['ጠቅላላ የታቀዱ ዕቅዶች ብዛት (ሁሉም ዘርፎች)', totals.totalPlansCount],
    ['የዕቅድ ዒላማ ድምር (Target Sum)', totals.totalPlanTarget],
    ['የዕቅድ ክንውን ድምር (Executed Sum)', totals.totalPlanDone],
    ['አጠቃላይ የቤተ ክርስቲያን የስራ ክንውን (%)', `${totals.overallExecutionPct}%`],
    ['የተመዘገቡ የአገልግሎት ተግባራት ብዛት', totals.totalActivities],
    ['የተጠናቀቁ ተግባራት', totals.completedActivities],
    ['ጠቅላላ ተሳታፊዎች በተግባራት', totals.totalParticipants],
    ['ጠቅላላ የቤተ ክርስቲያን ገቢ (ብር)', totals.totalCombinedIncome],
    ['  - ከዘርፎች ፋይናንስ መዝገብ ገቢ (ብር)', totals.ledgerIncome],
    ['  - ከወንጌል አባላት ተሳትፎ ክፍያ (ብር)', totals.evangelismCollections],
    ['  - ከልጆች ወንጌልና ርኅራሄ ደጋፊዎች ገቢ (ብር)', totals.childrenEvangCollections + totals.compassionSupporterCollections],
    ['ጠቅላላ የቤተ ክርስቲያን ወጪ (ብር)', totals.totalCombinedExpense],
    ['የተጣራ ቀሪ ሂሳብ (ገቢ − ወጪ) (ብር)', totals.netCombinedBalance],
    ['ወርሃዊ የአገልጋዮች ደመወዝ (HR Payroll Gross) (ብር)', totals.monthlyPayrollGross],
    ['የቀረቡ ሪፖርቶች / ዕቅዶች / ደብዳቤዎች', totals.totalSubmissions],
    ['የሚሽነሪዎች ሪፖርቶች', totals.totalMissionaryReports],
    ['የተዘጋጁ ኦፊሴላዊ ደብዳቤዎች', totals.totalOfficialLetters]
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 52 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'ሙሉ ቤተክርስቲያን አጠቃላይ');

  // Sheet 3: All 19 Sectors Comparative Totals
  const sectorHeader = [
    'መለያ',
    'የዘርፍ / መምሪያ ስም',
    'አባላት/ልጆች',
    'መሪዎች',
    'ዕቅዶች ብዛት',
    'የዕቅድ ዒላማ',
    'የዕቅድ ክንውን',
    'ክንውን %',
    'ተግባራት (ጠቅላላ)',
    'የተጠናቀቁ ተግባራት',
    'ተሳታፊዎች',
    'ገቢ (ብር)',
    'ወጪ (ብር)',
    'ቀሪ ሂሳብ (ብር)',
    'የቀረቡ ሪፖርቶች'
  ];
  const sectorRows = report.sectorRows.map((s) => [
    s.code,
    s.nameAm,
    s.membersCount,
    s.leadersCount,
    s.plansCount,
    s.planTarget,
    s.planDone,
    `${s.executionPct}%`,
    s.activitiesCount,
    s.activitiesCompleted,
    s.participantsCount,
    s.income,
    s.expense,
    s.balance,
    s.submissionsCount
  ]);
  const sectorTotalRow = [
    'ድምር',
    'ሙሉ የቤተ ክርስቲያን ጠቅላላ ድምር',
    totals.totalMembersInUnits,
    report.sectorRows.reduce((a, b) => a + b.leadersCount, 0),
    totals.totalPlansCount,
    totals.totalPlanTarget,
    totals.totalPlanDone,
    `${totals.overallExecutionPct}%`,
    totals.totalActivities,
    totals.completedActivities,
    totals.totalParticipants,
    totals.totalCombinedIncome,
    totals.totalCombinedExpense,
    totals.netCombinedBalance,
    totals.totalSubmissions
  ];
  const wsSectors = XLSX.utils.aoa_to_sheet([sectorHeader, ...sectorRows, sectorTotalRow]);
  wsSectors['!cols'] = [
    { wch: 10 },
    { wch: 36 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 14 }
  ];
  XLSX.utils.book_append_sheet(wb, wsSectors, 'ሁሉም ዘርፎች ድምር');

  // Sheet 4: All 10 Chapels
  const chapelHeader = [
    'ተ.ቁ',
    'ቻፕል',
    'የቤ/ክ አባላት',
    'ልጆች (0–14)',
    'ሰንበት ተማሪዎች',
    'ዕቅዶች',
    'ዒላማ',
    'ክንውን',
    'ክንውን %',
    'የወንጌል ተሳትፎ ክፍያ (ብር)',
    'የልጆች ወንጌል ገቢ (ብር)',
    'የቻፕል መሪዎች'
  ];
  const chapelData = report.chapelRows.map((c, idx) => [
    idx + 1,
    c.chapelName,
    c.churchMembersCount,
    c.churchChildrenCount,
    c.sundayStudentsCount,
    c.plansCount,
    c.planTarget,
    c.planDone,
    `${c.executionPct}%`,
    c.evangelismCollection,
    c.childrenCollection,
    c.leadersCount
  ]);
  const chapelTotalRow = [
    'ድምር',
    'የ10ሩ ቻፕሎች ጠቅላላ ድምር',
    chapelTotals.members,
    chapelTotals.children,
    chapelTotals.sunday,
    report.chapelRows.reduce((a, c) => a + c.plansCount, 0),
    chapelTotals.target,
    chapelTotals.done,
    `${chapelTotals.target > 0 ? Math.round((chapelTotals.done / chapelTotals.target) * 100) : 0}%`,
    chapelTotals.evang,
    chapelTotals.chEvg,
    chapelTotals.leaders
  ];
  const wsChapels = XLSX.utils.aoa_to_sheet([chapelHeader, ...chapelData, chapelTotalRow]);
  wsChapels['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 14 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 22 },
    { wch: 20 },
    { wch: 14 }
  ];
  XLSX.utils.book_append_sheet(wb, wsChapels, '10ሩ ቻፕሎች ድምር');

  // Sheet 5: Consolidated Finance Ledger
  const finHeader = ['ቀን', 'ዘርፍ / ክፍል', 'ዓይነት', 'የሂሳብ ምድብ', 'መግለጫ', 'ደረሰኝ / ማጣቀሻ', 'መጠን (ብር)'];
  const finRows = report.financeEntries.map((f) => [
    f.date,
    f.unitNameAm,
    f.type,
    f.category,
    f.description,
    f.receiptOrRef || '—',
    f.type === 'ወጪ' ? -f.amount : f.amount
  ]);
  const wsFin = XLSX.utils.aoa_to_sheet([finHeader, ...finRows]);
  wsFin['!cols'] = [
    { wch: 14 },
    { wch: 30 },
    { wch: 8 },
    { wch: 28 },
    { wch: 40 },
    { wch: 16 },
    { wch: 15 }
  ];
  XLSX.utils.book_append_sheet(wb, wsFin, 'ገቢ እና ወጪ');

  // Sheet 6: Plans Execution
  const planHeader = ['ዘርፍ / ቻፕል', 'የታቀደ ተግባር', 'መለኪያ', 'ዒላማ', 'ክንውን', 'አፈጻጸም %', 'ኃላፊ'];
  const planRows = report.planTaskEntries.map((p) => [
    p.unitNameAm,
    p.task,
    p.unit,
    p.target,
    p.done,
    `${p.pct}%`,
    p.role || '—'
  ]);
  const wsPlans = XLSX.utils.aoa_to_sheet([planHeader, ...planRows]);
  wsPlans['!cols'] = [
    { wch: 30 },
    { wch: 46 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 24 }
  ];
  XLSX.utils.book_append_sheet(wb, wsPlans, 'የስራ ክንውን ዕቅዶች');

  // Sheet 7: Activities
  const actHeader = ['ቀን', 'ዘርፍ', 'ርዕስ / ተግባር', 'ምድብ', 'ቦታ / ቡድን', 'ተሳታፊዎች', 'ሁኔታ', 'ማብራሪያ'];
  const actRows = report.activityEntries.map((a) => [
    a.date,
    a.unitNameAm,
    a.title,
    a.category,
    a.locationOrGroup || '—',
    a.participantsCount,
    a.status,
    a.summary || ''
  ]);
  const wsActs = XLSX.utils.aoa_to_sheet([actHeader, ...actRows]);
  wsActs['!cols'] = [
    { wch: 14 },
    { wch: 28 },
    { wch: 34 },
    { wch: 20 },
    { wch: 20 },
    { wch: 12 },
    { wch: 14 },
    { wch: 36 }
  ];
  XLSX.utils.book_append_sheet(wb, wsActs, 'የአገልግሎት ተግባራት');

  // Sheet 8: Submissions
  const subHeader = ['ቀን', 'ዓይነት', 'ላኪ ዘርፍ / ቻፕል', 'ርዕስ', 'ጊዜ', 'ሁኔታ'];
  const subRows = report.submissions.map((s) => [
    formatDualDateText(s.submittedAt, 'am'),
    s.type,
    s.senderChapel ? `${s.senderUnitName} (${s.senderChapel})` : s.senderUnitName,
    s.title,
    s.period || s.year,
    s.status
  ]);
  const wsSubs = XLSX.utils.aoa_to_sheet([subHeader, ...subRows]);
  wsSubs['!cols'] = [
    { wch: 24 },
    { wch: 12 },
    { wch: 30 },
    { wch: 40 },
    { wch: 16 },
    { wch: 22 }
  ];
  XLSX.utils.book_append_sheet(wb, wsSubs, 'የቀረቡ ሪፖርቶች');

  XLSX.writeFile(wb, `${safeFileSlug(report)}.xlsx`);
}

// =========================================================================
// 2. WORD EXPORT (.doc) — Sector-by-Sector First -> Full Church Overall Totals
// =========================================================================
export function exportExecutiveReportToWord(
  report: ExecutiveConsolidatedReport,
  lang: 'am' | 'en' = 'am'
): void {
  const { totals } = report;
  const chapelTotals = computeChapelTotals(report);
  const periodTitle = lang === 'en' ? report.periodLabelEn : report.periodLabelAm;

  const sectorBlocksHtml = report.sectorDetails
    .map((block, idx) => {
      const { row, plans, activities, finances, submissions, hasAnyRecords } = block;
      const plansHtml =
        plans.length > 0
          ? `<div class="subhead">ሀ) የስራ ክንውን (ዕቅድ እና አፈጻጸም — ${plans.length})</div>
             <table>
               <thead><tr><th>የታቀደ ተግባር</th><th>መለኪያ</th><th style="text-align:right;">ዒላማ</th><th style="text-align:right;">ክንውን</th><th style="text-align:right;">%</th><th>ኃላፊ / ቻፕል</th></tr></thead>
               <tbody>
                 ${plans
                   .map(
                     (p, i) => `<tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                       <td>${escapeHtml(p.task)}</td>
                       <td>${escapeHtml(p.unit)}</td>
                       <td style="text-align:right;">${p.target.toLocaleString()}</td>
                       <td style="text-align:right;font-weight:bold;">${p.done.toLocaleString()}</td>
                       <td style="text-align:right;font-weight:bold;">${p.pct}%</td>
                       <td>${escapeHtml(p.chapelName ? `${p.chapelName}${p.role ? ` (${p.role})` : ''}` : p.role || '—')}</td>
                     </tr>`
                   )
                   .join('')}
               </tbody>
             </table>`
          : '';

      const actsHtml =
        activities.length > 0
          ? `<div class="subhead">ለ) የተከናወኑ ተግባራት (${activities.length})</div>
             <table>
               <thead><tr><th>ቀን</th><th>ርዕስ / ተግባር</th><th>ምድብ / ቦታ</th><th style="text-align:right;">ተሳታፊ</th><th>ሁኔታ</th><th>ማብራሪያ</th></tr></thead>
               <tbody>
                 ${activities
                   .map(
                     (a, i) => `<tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                       <td>${escapeHtml(a.date)}</td>
                       <td style="font-weight:bold;">${escapeHtml(a.title)}</td>
                       <td>${escapeHtml(a.locationOrGroup ? `${a.category} · ${a.locationOrGroup}` : a.category)}</td>
                       <td style="text-align:right;">${a.participantsCount.toLocaleString()}</td>
                       <td>${escapeHtml(a.status)}</td>
                       <td>${escapeHtml(a.summary || '—')}</td>
                     </tr>`
                   )
                   .join('')}
               </tbody>
             </table>`
          : '';

      const finsHtml =
        finances.length > 0
          ? `<div class="subhead">ሐ) የዘርፉ ገቢ እና ወጪ ዝርዝር (${finances.length})</div>
             <table>
               <thead><tr><th>ቀን</th><th>ዓይነት</th><th>የሂሳብ ምድብ</th><th>መግለጫ</th><th>ደረሰኝ</th><th style="text-align:right;">መጠን (ብር)</th></tr></thead>
               <tbody>
                 ${finances
                   .map(
                     (f, i) => `<tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                       <td>${escapeHtml(f.date)}</td>
                       <td style="font-weight:bold;color:${f.type === 'ገቢ' ? '#047857' : '#be123c'};">${escapeHtml(f.type)}</td>
                       <td>${escapeHtml(f.category)}</td>
                       <td>${escapeHtml(f.description)}</td>
                       <td>${escapeHtml(f.receiptOrRef || '—')}</td>
                       <td style="text-align:right;font-weight:bold;">${f.type === 'ወጪ' ? '−' : '+'}${f.amount.toLocaleString()}</td>
                     </tr>`
                   )
                   .join('')}
                 <tr style="background:#f1f5f9;font-weight:bold;">
                   <td colspan="5" style="text-align:right;">የዘርፉ ድምር፦ ገቢ ${row.income.toLocaleString()} ብር | ወጪ ${row.expense.toLocaleString()} ብር</td>
                   <td style="text-align:right;color:#1e3a8a;">ቀሪ፦ ${row.balance.toLocaleString()}</td>
                 </tr>
               </tbody>
             </table>`
          : '';

      const subsHtml =
        submissions.length > 0
          ? `<div class="subhead">መ) የቀረቡ ሪፖርቶች (${submissions.length})</div>
             <table>
               <thead><tr><th>ቀን</th><th>ላኪ</th><th>ርዕስ</th><th>ጊዜ</th><th>ሁኔታ</th></tr></thead>
               <tbody>
                 ${submissions
                   .map(
                     (s, i) => `<tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                       <td>${escapeHtml(formatDualDateText(s.submittedAt, 'am'))}</td>
                       <td>${escapeHtml(s.senderChapel || s.senderUnitName)}</td>
                       <td>${escapeHtml(s.title)}</td>
                       <td>${escapeHtml(s.period || s.year)}</td>
                       <td>${escapeHtml(s.status)}</td>
                     </tr>`
                   )
                   .join('')}
               </tbody>
             </table>`
          : '';

      return `
        <div class="sector-box">
          <div class="sector-head">
            <strong>${idx + 1}. [${escapeHtml(row.code)}] ${escapeHtml(row.nameAm)}</strong>
            <span style="font-size:10px;color:#e2e8f0;">
              &nbsp;|&nbsp; አባላት: ${row.membersCount.toLocaleString()}
              &nbsp;|&nbsp; ክንውን: ${row.planDone.toLocaleString()}/${row.planTarget.toLocaleString()} (${row.executionPct}%)
              &nbsp;|&nbsp; ተግባራት: ${row.activitiesCompleted}/${row.activitiesCount}
              &nbsp;|&nbsp; ገቢ: ${row.income.toLocaleString()} ብር
              &nbsp;|&nbsp; ወጪ: ${row.expense.toLocaleString()} ብር
              &nbsp;|&nbsp; ቀሪ: ${row.balance.toLocaleString()} ብር
            </span>
          </div>
          ${
            hasAnyRecords
              ? `<div class="sector-body">${plansHtml}${actsHtml}${finsHtml}${subsHtml}</div>`
              : `<div class="sector-empty">ለተመረጠው የሪፖርት ጊዜ በዚህ ዘርፍ ስም የተመዘገበ የስራ ክንውን፣ ተግባር ወይም ፋይናንስ የለም።</div>`
          }
        </div>
      `;
    })
    .join('');

  const sectorTableRows = report.sectorRows
    .map(
      (s, i) => `
      <tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
        <td style="font-weight:bold;">${escapeHtml(s.code)}</td>
        <td style="font-weight:bold;">${escapeHtml(s.nameAm)}</td>
        <td style="text-align:right;">${s.membersCount.toLocaleString()}</td>
        <td style="text-align:right;">${s.planTarget.toLocaleString()}</td>
        <td style="text-align:right;">${s.planDone.toLocaleString()}</td>
        <td style="text-align:right;font-weight:bold;color:${s.executionPct >= 75 ? '#047857' : s.executionPct >= 40 ? '#b45309' : '#334155'};">${s.executionPct}%</td>
        <td style="text-align:right;">${s.activitiesCompleted}/${s.activitiesCount}</td>
        <td style="text-align:right;color:#065f46;">${s.income.toLocaleString()}</td>
        <td style="text-align:right;color:#9f1239;">${s.expense.toLocaleString()}</td>
        <td style="text-align:right;font-weight:bold;">${s.balance.toLocaleString()}</td>
      </tr>`
    )
    .join('');

  const chapelTableRows = report.chapelRows
    .map(
      (c, i) => `
      <tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
        <td style="text-align:center;">${i + 1}</td>
        <td style="font-weight:bold;">${escapeHtml(c.chapelName)}</td>
        <td style="text-align:right;">${c.churchMembersCount.toLocaleString()}</td>
        <td style="text-align:right;">${c.churchChildrenCount.toLocaleString()}</td>
        <td style="text-align:right;">${c.sundayStudentsCount.toLocaleString()}</td>
        <td style="text-align:right;">${c.planTarget.toLocaleString()}</td>
        <td style="text-align:right;">${c.planDone.toLocaleString()} (${c.executionPct}%)</td>
        <td style="text-align:right;">${(c.evangelismCollection + c.childrenCollection).toLocaleString()}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="am">
<head>
  <meta charset="UTF-8" />
  <title>የስራ አስፈጻሚዎች የተጠቃለለ ሪፖርት</title>
  <style>
    @page { size: A4 landscape; margin: 1.2cm; }
    body { font-family: "Noto Sans Ethiopic", "Nyala", "Ebrima", Arial, sans-serif; color: #0f172a; font-size: 10.5px; line-height: 1.4; }
    .banner { background: #0f172a; color: #ffffff; padding: 14px 18px; border-bottom: 4px solid #f59e0b; margin-bottom: 14px; }
    .banner h1 { margin: 0 0 4px 0; font-size: 17px; }
    .banner p { margin: 2px 0; font-size: 10.5px; color: #cbd5e1; }
    h2 { font-size: 13px; color: #1e3a8a; border-bottom: 2px solid #1e3a8a; padding-bottom: 4px; margin-top: 18px; margin-bottom: 10px; }
    .sector-box { border: 1px solid #cbd5e1; margin-bottom: 12px; page-break-inside: avoid; }
    .sector-head { background: #1e3a8a; color: #ffffff; padding: 6px 10px; font-size: 11px; }
    .sector-body { padding: 8px 10px; }
    .sector-empty { padding: 7px 10px; color: #64748b; font-style: italic; font-size: 10px; }
    .subhead { font-weight: bold; color: #0f172a; margin: 6px 0 4px 0; font-size: 10.5px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 10px; }
    th { background: #e2e8f0; color: #0f172a; padding: 5px 7px; border: 1px solid #cbd5e1; text-align: left; }
    td { padding: 4px 7px; border: 1px solid #cbd5e1; vertical-align: top; }
    .overall-th { background: #1e3a8a; color: #ffffff; border-color: #1e3a8a; }
    .kpi-grid td { border: 1px solid #cbd5e1; padding: 9px; background: #f8fafc; }
    .kpi-val { font-size: 14px; font-weight: bold; color: #0f172a; margin-top: 3px; }
  </style>
</head>
<body>
  <div class="banner">
    <h1>የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን — የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች)</h1>
    <p><strong>ክፍል 1፦ በእያንዳንዱ ዘርፍ ስም የተዘረዘረ ሪፖርት  |  ክፍል 2፦ ሙሉ የቤተ ክርስቲያን አጠቃላይ ድምር</strong></p>
    <p>የሪፖርት ጊዜ፦ ${escapeHtml(periodTitle)} &nbsp;|&nbsp; የተዘጋጀበት ቀን፦ ${escapeHtml(report.generatedAtDisplay)}</p>
  </div>

  <h2>ክፍል 1፦ በእያንዳንዱ ዘርፍ ስም የተዘረዘሩ የስራ ክንውን፣ የተከናወኑ ተግባራት፣ ገቢ እና ወጪ (${report.sectorDetails.length} ዘርፎች)</h2>
  ${sectorBlocksHtml}

  <h2 style="page-break-before: always;">ክፍል 2፦ ሙሉ የቤተ ክርስቲያን አጠቃላይ ሪፖርት እና ጠቅላላ ድምር</h2>

  <table class="kpi-grid">
    <tr>
      <td><div>የቤተ ክርስቲያን ጠቅላላ ስራ ክንውን</div><div class="kpi-val">${totals.overallExecutionPct}% (${totals.totalPlanDone.toLocaleString()} / ${totals.totalPlanTarget.toLocaleString()})</div></td>
      <td><div>ጠቅላላ የቤተ ክርስቲያን ገቢ</div><div class="kpi-val" style="color:#047857;">${totals.totalCombinedIncome.toLocaleString()} ብር</div></td>
      <td><div>ጠቅላላ የቤተ ክርስቲያን ወጪ</div><div class="kpi-val" style="color:#be123c;">${totals.totalCombinedExpense.toLocaleString()} ብር</div></td>
      <td><div>የተጣራ ቀሪ ሂሳብ</div><div class="kpi-val" style="color:#1e3a8a;">${totals.netCombinedBalance.toLocaleString()} ብር</div></td>
      <td><div>ተግባራት &amp; አባላት</div><div class="kpi-val">${totals.completedActivities}/${totals.totalActivities} ተግባራት · ${totals.totalChurchMembers.toLocaleString()} አባላት</div></td>
    </tr>
  </table>

  <h3>ሀ) የሁሉም 19 የቤተ ክርስቲያን ዘርፎች አጠቃላይ ንጽጽር እና ጠቅላላ ድምር</h3>
  <table>
    <thead>
      <tr>
        <th class="overall-th">መለያ</th>
        <th class="overall-th">ዘርፍ / መምሪያ</th>
        <th class="overall-th" style="text-align:right;">አባላት</th>
        <th class="overall-th" style="text-align:right;">ዒላማ</th>
        <th class="overall-th" style="text-align:right;">ክንውን</th>
        <th class="overall-th" style="text-align:right;">%</th>
        <th class="overall-th" style="text-align:right;">ተግባራት</th>
        <th class="overall-th" style="text-align:right;">ገቢ (ብር)</th>
        <th class="overall-th" style="text-align:right;">ወጪ (ብር)</th>
        <th class="overall-th" style="text-align:right;">ቀሪ (ብር)</th>
      </tr>
    </thead>
    <tbody>
      ${sectorTableRows}
      <tr style="background:#e2e8f0;font-weight:bold;">
        <td colspan="2">ሙሉ የቤተ ክርስቲያን ጠቅላላ ድምር</td>
        <td style="text-align:right;">${totals.totalMembersInUnits.toLocaleString()}</td>
        <td style="text-align:right;">${totals.totalPlanTarget.toLocaleString()}</td>
        <td style="text-align:right;">${totals.totalPlanDone.toLocaleString()}</td>
        <td style="text-align:right;">${totals.overallExecutionPct}%</td>
        <td style="text-align:right;">${totals.completedActivities}/${totals.totalActivities}</td>
        <td style="text-align:right;">${totals.totalCombinedIncome.toLocaleString()}</td>
        <td style="text-align:right;">${totals.totalCombinedExpense.toLocaleString()}</td>
        <td style="text-align:right;">${totals.netCombinedBalance.toLocaleString()}</td>
      </tr>
    </tbody>
  </table>

  <h3>ለ) የ10ሩ ቻፕሎች አባላት፣ ስራ ክንውን እና ተሳትፎ አጠቃላይ ድምር</h3>
  <table>
    <thead>
      <tr>
        <th class="overall-th" style="text-align:center;">ተ.ቁ</th>
        <th class="overall-th">ቻፕል</th>
        <th class="overall-th" style="text-align:right;">አባላት</th>
        <th class="overall-th" style="text-align:right;">ልጆች (0–14)</th>
        <th class="overall-th" style="text-align:right;">ሰንበት ተማሪዎች</th>
        <th class="overall-th" style="text-align:right;">የዕቅድ ዒላማ</th>
        <th class="overall-th" style="text-align:right;">ክንውን (%)</th>
        <th class="overall-th" style="text-align:right;">የተሳትፎ ገቢ (ብር)</th>
      </tr>
    </thead>
    <tbody>
      ${chapelTableRows}
      <tr style="background:#e2e8f0;font-weight:bold;">
        <td colspan="2">የ10ሩ ቻፕሎች ጠቅላላ ድምር</td>
        <td style="text-align:right;">${chapelTotals.members.toLocaleString()}</td>
        <td style="text-align:right;">${chapelTotals.children.toLocaleString()}</td>
        <td style="text-align:right;">${chapelTotals.sunday.toLocaleString()}</td>
        <td style="text-align:right;">${chapelTotals.target.toLocaleString()}</td>
        <td style="text-align:right;">${chapelTotals.done.toLocaleString()} (${chapelTotals.target > 0 ? Math.round((chapelTotals.done / chapelTotals.target) * 100) : 0}%)</td>
        <td style="text-align:right;">${(chapelTotals.evang + chapelTotals.chEvg).toLocaleString()}</td>
      </tr>
    </tbody>
  </table>

  <table style="margin-top:20px;">
    <tr>
      <td style="width:33%;border:none;padding-top:14px;">ያዘጋጀው (ጸሐፊ / ቢሮ)፦ _____________________</td>
      <td style="width:33%;border:none;padding-top:14px;">ያረጋገጠው (ፋይናንስ / ኦዲት)፦ _____________________</td>
      <td style="width:33%;border:none;padding-top:14px;">ያጸደቀው (የሽማግሌዎች ጉባኤ ሰብሳቢ)፦ _____________________</td>
    </tr>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  triggerFileDownload(blob, `${safeFileSlug(report)}.doc`);
}

// =========================================================================
// 3. PDF EXPORT (.pdf) — Sector-by-Sector First -> Full Church Overall Totals
// =========================================================================
export async function exportExecutiveReportToPdf(
  report: ExecutiveConsolidatedReport,
  lang: 'am' | 'en' = 'am'
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const PAGE_W = 1600;
  const PAGE_H = 1130;
  const MARGIN = 44;
  const FONT = '"Noto Sans Ethiopic", "Nyala", "Ebrima", Arial, sans-serif';

  const pages: HTMLCanvasElement[] = [];
  const createPage = (
    pageNum: number,
    subtitle: string
  ): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; y: number } => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, PAGE_W, 88);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 84, PAGE_W, 4);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 23px ${FONT}`;
    ctx.fillText('የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን — የስራ አስፈጻሚዎች (የሽማግሌዎች ጉባኤ)', MARGIN, 36);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 14px ${FONT}`;
    const pText = lang === 'en' ? report.periodLabelEn : report.periodLabelAm;
    ctx.fillText(`${subtitle}  |  ${pText}  |  ${report.generatedAtDisplay}`, MARGIN, 66);

    ctx.fillStyle = '#64748b';
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText(`ገጽ ${pageNum} — የስራ አስፈጻሚዎች የተጠቃለለ ሪፖርት (${report.year} ዓ/ም)`, MARGIN, PAGE_H - 18);

    pages.push(canvas);
    return { canvas, ctx, y: 112 };
  };

  const truncateFit = (ctx: CanvasRenderingContext2D, text: string, maxW: number): string => {
    const s = String(text ?? '');
    if (ctx.measureText(s).width <= maxW) return s;
    let out = s;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) {
      out = out.slice(0, -1);
    }
    return `${out}…`;
  };

  const drawTableHeader = (
    ctx: CanvasRenderingContext2D,
    y: number,
    cols: { label: string; w: number; align: 'left' | 'right' }[],
    bgColor = '#1e3a8a'
  ): number => {
    ctx.fillStyle = bgColor;
    ctx.fillRect(MARGIN, y, PAGE_W - MARGIN * 2, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    let cx = MARGIN;
    cols.forEach((col) => {
      if (col.align === 'right') {
        const tw = ctx.measureText(col.label).width;
        ctx.fillText(col.label, cx + col.w - tw - 10, y + 20);
      } else {
        ctx.fillText(col.label, cx + 10, y + 20);
      }
      cx += col.w;
    });
    return y + 30;
  };

  const drawRow = (
    ctx: CanvasRenderingContext2D,
    y: number,
    cols: { w: number; align: 'left' | 'right' }[],
    cells: string[],
    bg: string,
    bold = false
  ): number => {
    const rowH = 27;
    ctx.fillStyle = bg;
    ctx.fillRect(MARGIN, y, PAGE_W - MARGIN * 2, rowH);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y + rowH);
    ctx.lineTo(PAGE_W - MARGIN, y + rowH);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = `${bold ? 'bold' : '600'} 12px ${FONT}`;
    let cx = MARGIN;
    cols.forEach((col, i) => {
      const text = truncateFit(ctx, cells[i] || '', col.w - 16);
      if (col.align === 'right') {
        const tw = ctx.measureText(text).width;
        ctx.fillText(text, cx + col.w - tw - 10, y + 18);
      } else {
        ctx.fillText(text, cx + 10, y + 18);
      }
      cx += col.w;
    });
    return y + rowH;
  };

  // --- PART 1: BY EACH SECTOR NAME ---
  let pageNo = 1;
  let cur = createPage(pageNo, 'ክፍል 1፦ በእያንዳንዱ ዘርፍ ስም የተዘረዘሩ የስራ ክንውን፣ ተግባራት፣ ገቢ እና ወጪ');

  const ensureSpace = (neededH: number, contSubtitle: string) => {
    if (cur.y + neededH > PAGE_H - 50) {
      pageNo += 1;
      cur = createPage(pageNo, contSubtitle);
    }
  };

  const planCols = [
    { label: 'የታቀደ ተግባር (ዕቅድ)', w: 620, align: 'left' as const },
    { label: 'መለኪያ', w: 150, align: 'left' as const },
    { label: 'ዒላማ', w: 120, align: 'right' as const },
    { label: 'ክንውን', w: 120, align: 'right' as const },
    { label: '%', w: 92, align: 'right' as const },
    { label: 'ኃላፊ / ቻፕል', w: 410, align: 'left' as const }
  ];

  const actCols = [
    { label: 'ቀን', w: 165, align: 'left' as const },
    { label: 'የተከናወነ ተግባር / ርዕስ', w: 470, align: 'left' as const },
    { label: 'ምድብ / ቦታ', w: 300, align: 'left' as const },
    { label: 'ተሳታፊ', w: 110, align: 'right' as const },
    { label: 'ሁኔታ', w: 140, align: 'left' as const },
    { label: 'ማብራሪያ', w: 327, align: 'left' as const }
  ];

  const finCols = [
    { label: 'ቀን', w: 165, align: 'left' as const },
    { label: 'ዓይነት', w: 95, align: 'left' as const },
    { label: 'የሂሳብ ምድብ', w: 330, align: 'left' as const },
    { label: 'መግለጫ', w: 542, align: 'left' as const },
    { label: 'ደረሰኝ', w: 180, align: 'left' as const },
    { label: 'መጠን (ብር)', w: 200, align: 'right' as const }
  ];

  report.sectorDetails.forEach((block: ExecutiveSectorDetailBlock, idx: number) => {
    const { row, plans, activities, finances, hasAnyRecords } = block;
    ensureSpace(hasAnyRecords ? 115 : 70, `ክፍል 1፦ [${row.code}] ${row.nameAm} (ቀጣይ)`);

    // Sector banner
    cur.ctx.fillStyle = '#0f172a';
    cur.ctx.fillRect(MARGIN, cur.y, PAGE_W - MARGIN * 2, 36);
    cur.ctx.fillStyle = '#f59e0b';
    cur.ctx.fillRect(MARGIN, cur.y, 6, 36);

    cur.ctx.fillStyle = '#ffffff';
    cur.ctx.font = `bold 14px ${FONT}`;
    cur.ctx.fillText(
      truncateFit(cur.ctx, `${idx + 1}. [${row.code}] ${row.nameAm}`, 640),
      MARGIN + 16,
      cur.y + 23
    );

    const summaryStr = `ክንውን: ${row.planDone.toLocaleString()}/${row.planTarget.toLocaleString()} (${row.executionPct}%)  |  ተግባራት: ${row.activitiesCompleted}/${row.activitiesCount}  |  ገቢ: ${row.income.toLocaleString()}  |  ወጪ: ${row.expense.toLocaleString()}  |  ቀሪ: ${row.balance.toLocaleString()} ብር`;
    cur.ctx.fillStyle = '#fcd34d';
    cur.ctx.font = `bold 12px ${FONT}`;
    const sWidth = cur.ctx.measureText(summaryStr).width;
    cur.ctx.fillText(summaryStr, PAGE_W - MARGIN - Math.min(sWidth, 830) - 12, cur.y + 23);
    cur.y += 40;

    if (!hasAnyRecords) {
      cur.ctx.fillStyle = '#64748b';
      cur.ctx.font = `500 12px ${FONT}`;
      cur.ctx.fillText('በተመረጠው የሪፖርት ጊዜ በዚህ ዘርፍ የተመዘገበ የስራ ክንውን፣ ተግባር ወይም ፋይናንስ የለም።', MARGIN + 12, cur.y + 14);
      cur.y += 28;
      return;
    }

    if (plans.length > 0) {
      ensureSpace(64, `ክፍል 1፦ [${row.code}] ${row.nameAm} — ዕቅዶች`);
      cur.ctx.fillStyle = '#1e3a8a';
      cur.ctx.font = `bold 12px ${FONT}`;
      cur.ctx.fillText(`ሀ) የስራ ክንውን ዕቅዶች (${plans.length})`, MARGIN + 4, cur.y + 12);
      cur.y += 18;
      cur.y = drawTableHeader(cur.ctx, cur.y, planCols, '#334155');
      plans.forEach((p, i) => {
        if (cur.y > PAGE_H - 65) {
          pageNo += 1;
          cur = createPage(pageNo, `ክፍል 1፦ [${row.code}] ${row.nameAm} — ዕቅዶች (ቀጣይ)`);
          cur.y = drawTableHeader(cur.ctx, cur.y, planCols, '#334155');
        }
        cur.y = drawRow(
          cur.ctx,
          cur.y,
          planCols,
          [
            p.task,
            p.unit,
            p.target.toLocaleString(),
            p.done.toLocaleString(),
            `${p.pct}%`,
            p.chapelName ? `${p.chapelName}${p.role ? ` · ${p.role}` : ''}` : p.role || '—'
          ],
          i % 2 === 0 ? '#ffffff' : '#f8fafc'
        );
      });
      cur.y += 8;
    }

    if (activities.length > 0) {
      ensureSpace(64, `ክፍል 1፦ [${row.code}] ${row.nameAm} — ተግባራት`);
      cur.ctx.fillStyle = '#312e81';
      cur.ctx.font = `bold 12px ${FONT}`;
      cur.ctx.fillText(`ለ) የተከናወኑ ተግባራት (${activities.length})`, MARGIN + 4, cur.y + 12);
      cur.y += 18;
      cur.y = drawTableHeader(cur.ctx, cur.y, actCols, '#334155');
      activities.forEach((a, i) => {
        if (cur.y > PAGE_H - 65) {
          pageNo += 1;
          cur = createPage(pageNo, `ክፍል 1፦ [${row.code}] ${row.nameAm} — ተግባራት (ቀጣይ)`);
          cur.y = drawTableHeader(cur.ctx, cur.y, actCols, '#334155');
        }
        cur.y = drawRow(
          cur.ctx,
          cur.y,
          actCols,
          [
            a.date,
            a.title,
            a.locationOrGroup ? `${a.category} · ${a.locationOrGroup}` : a.category,
            a.participantsCount > 0 ? a.participantsCount.toLocaleString() : '—',
            a.status,
            a.summary || '—'
          ],
          i % 2 === 0 ? '#ffffff' : '#f8fafc'
        );
      });
      cur.y += 8;
    }

    if (finances.length > 0) {
      ensureSpace(64, `ክፍል 1፦ [${row.code}] ${row.nameAm} — ገቢ እና ወጪ`);
      cur.ctx.fillStyle = '#065f46';
      cur.ctx.font = `bold 12px ${FONT}`;
      cur.ctx.fillText(`ሐ) የዘርፉ ገቢ እና ወጪ ዝርዝር (${finances.length})`, MARGIN + 4, cur.y + 12);
      cur.y += 18;
      cur.y = drawTableHeader(cur.ctx, cur.y, finCols, '#334155');
      finances.forEach((f, i) => {
        if (cur.y > PAGE_H - 65) {
          pageNo += 1;
          cur = createPage(pageNo, `ክፍል 1፦ [${row.code}] ${row.nameAm} — ገቢ እና ወጪ (ቀጣይ)`);
          cur.y = drawTableHeader(cur.ctx, cur.y, finCols, '#334155');
        }
        cur.y = drawRow(
          cur.ctx,
          cur.y,
          finCols,
          [
            f.date,
            f.type,
            f.category,
            f.description,
            f.receiptOrRef || '—',
            `${f.type === 'ወጪ' ? '−' : '+'}${f.amount.toLocaleString()}`
          ],
          i % 2 === 0 ? '#ffffff' : '#f8fafc'
        );
      });
      cur.y += 8;
    }

    cur.y += 6;
  });

  // --- PART 2: FULL CHURCH OVERALL SUMMARY & GRAND TOTALS ---
  pageNo += 1;
  cur = createPage(pageNo, 'ክፍል 2፦ ሙሉ የቤተ ክርስቲያን አጠቃላይ ማጠቃለያ እና ጠቅላላ ድምር');
  const { totals } = report;
  const chapelTotals = computeChapelTotals(report);

  const kpiCards = [
    {
      label: 'ጠቅላላ የቤተ ክርስቲያን ስራ ክንውን',
      val: `${totals.overallExecutionPct}%`,
      sub: `${totals.totalPlanDone.toLocaleString()} / ${totals.totalPlanTarget.toLocaleString()} (${totals.totalPlansCount} ዕቅዶች)`,
      accent: '#1e3a8a'
    },
    {
      label: 'ጠቅላላ የቤተ ክርስቲያን ገቢ',
      val: `${totals.totalCombinedIncome.toLocaleString()} ብር`,
      sub: `መዝገብ ${totals.ledgerIncome.toLocaleString()} + ተሳትፎ ${(totals.evangelismCollections + totals.childrenEvangCollections + totals.compassionSupporterCollections).toLocaleString()}`,
      accent: '#047857'
    },
    {
      label: 'ጠቅላላ የቤተ ክርስቲያን ወጪ',
      val: `${totals.totalCombinedExpense.toLocaleString()} ብር`,
      sub: `የተጣራ ቀሪ ሂሳብ፦ ${totals.netCombinedBalance.toLocaleString()} ብር`,
      accent: '#be123c'
    },
    {
      label: 'ተግባራት፣ አባላት እና ሪፖርቶች',
      val: `${totals.completedActivities}/${totals.totalActivities} ተግባራት`,
      sub: `${totals.totalChurchMembers.toLocaleString()} አባላት · ${totals.totalChurchChildren.toLocaleString()} ልጆች · ${totals.totalSubmissions} ሪፖርቶች`,
      accent: '#b45309'
    }
  ];

  const cardGap = 16;
  const cardW = (PAGE_W - MARGIN * 2 - cardGap * 3) / 4;
  kpiCards.forEach((c, idx) => {
    const x = MARGIN + idx * (cardW + cardGap);
    cur.ctx.fillStyle = '#f8fafc';
    cur.ctx.strokeStyle = '#cbd5e1';
    cur.ctx.lineWidth = 1.5;
    cur.ctx.beginPath();
    cur.ctx.roundRect(x, cur.y, cardW, 90, 10);
    cur.ctx.fill();
    cur.ctx.stroke();

    cur.ctx.fillStyle = c.accent;
    cur.ctx.fillRect(x, cur.y, cardW, 5);

    cur.ctx.fillStyle = '#475569';
    cur.ctx.font = `bold 13px ${FONT}`;
    cur.ctx.fillText(truncateFit(cur.ctx, c.label, cardW - 24), x + 14, cur.y + 28);

    cur.ctx.fillStyle = '#0f172a';
    cur.ctx.font = `bold 22px ${FONT}`;
    cur.ctx.fillText(truncateFit(cur.ctx, c.val, cardW - 24), x + 14, cur.y + 56);

    cur.ctx.fillStyle = '#64748b';
    cur.ctx.font = `600 12px ${FONT}`;
    cur.ctx.fillText(truncateFit(cur.ctx, c.sub, cardW - 24), x + 14, cur.y + 78);
  });

  cur.y += 114;

  cur.ctx.fillStyle = '#1e3a8a';
  cur.ctx.font = `bold 17px ${FONT}`;
  cur.ctx.fillText('ሀ) የሁሉም 19 የቤተ ክርስቲያን ዘርፎች አጠቃላይ ድምር ሠንጠረዥ', MARGIN, cur.y);
  cur.y += 12;

  const sectorCols = [
    { label: 'መለያ', w: 72, align: 'left' as const },
    { label: 'የዘርፍ / መምሪያ ስም', w: 380, align: 'left' as const },
    { label: 'አባላት', w: 96, align: 'right' as const },
    { label: 'ዒላማ', w: 105, align: 'right' as const },
    { label: 'ክንውን', w: 105, align: 'right' as const },
    { label: '%', w: 80, align: 'right' as const },
    { label: 'ተግባራት', w: 110, align: 'right' as const },
    { label: 'ገቢ (ብር)', w: 185, align: 'right' as const },
    { label: 'ወጪ (ብር)', w: 185, align: 'right' as const },
    { label: 'ቀሪ ሂሳብ', w: 194, align: 'right' as const }
  ];

  cur.y = drawTableHeader(cur.ctx, cur.y, sectorCols);
  report.sectorRows.forEach((s, idx) => {
    if (cur.y > PAGE_H - 80) {
      pageNo += 1;
      cur = createPage(pageNo, 'ክፍል 2፦ የሁሉም ዘርፎች ጠቅላላ ድምር (ቀጣይ)');
      cur.y = drawTableHeader(cur.ctx, cur.y, sectorCols);
    }
    cur.y = drawRow(
      cur.ctx,
      cur.y,
      sectorCols,
      [
        s.code,
        s.nameAm,
        s.membersCount.toLocaleString(),
        s.planTarget.toLocaleString(),
        s.planDone.toLocaleString(),
        `${s.executionPct}%`,
        `${s.activitiesCompleted}/${s.activitiesCount}`,
        s.income.toLocaleString(),
        s.expense.toLocaleString(),
        s.balance.toLocaleString()
      ],
      idx % 2 === 0 ? '#ffffff' : '#f8fafc'
    );
  });

  cur.y = drawRow(
    cur.ctx,
    cur.y,
    sectorCols,
    [
      'ድምር',
      'ሙሉ የቤተ ክርስቲያን ጠቅላላ ድምር',
      totals.totalMembersInUnits.toLocaleString(),
      totals.totalPlanTarget.toLocaleString(),
      totals.totalPlanDone.toLocaleString(),
      `${totals.overallExecutionPct}%`,
      `${totals.completedActivities}/${totals.totalActivities}`,
      totals.totalCombinedIncome.toLocaleString(),
      totals.totalCombinedExpense.toLocaleString(),
      totals.netCombinedBalance.toLocaleString()
    ],
    '#e2e8f0',
    true
  );

  // Next page: All 10 Chapels Overall Totals
  pageNo += 1;
  cur = createPage(pageNo, 'ክፍል 2፦ የ10ሩ ቻፕሎች አጠቃላይ ድምር');
  cur.ctx.fillStyle = '#1e3a8a';
  cur.ctx.font = `bold 17px ${FONT}`;
  cur.ctx.fillText('ለ) የ10ሩ ቻፕሎች አባላት፣ ዕቅድ ክንውን እና የተሳትፎ ገቢ ጠቅላላ ድምር', MARGIN, cur.y);
  cur.y += 14;

  const chapelCols = [
    { label: 'ተ.ቁ', w: 60, align: 'left' as const },
    { label: 'ቻፕል', w: 280, align: 'left' as const },
    { label: 'አባላት', w: 130, align: 'right' as const },
    { label: 'ልጆች (0–14)', w: 140, align: 'right' as const },
    { label: 'ሰንበት ተማሪ', w: 140, align: 'right' as const },
    { label: 'ዒላማ', w: 130, align: 'right' as const },
    { label: 'ክንውን', w: 160, align: 'right' as const },
    { label: 'ወንጌል ተሳትፎ (ብር)', w: 236, align: 'right' as const },
    { label: 'የልጆች ገቢ (ብር)', w: 236, align: 'right' as const }
  ];
  cur.y = drawTableHeader(cur.ctx, cur.y, chapelCols);
  report.chapelRows.forEach((c, idx) => {
    cur.y = drawRow(
      cur.ctx,
      cur.y,
      chapelCols,
      [
        String(idx + 1),
        c.chapelName,
        c.churchMembersCount.toLocaleString(),
        c.churchChildrenCount.toLocaleString(),
        c.sundayStudentsCount.toLocaleString(),
        c.planTarget.toLocaleString(),
        `${c.planDone.toLocaleString()} (${c.executionPct}%)`,
        c.evangelismCollection.toLocaleString(),
        c.childrenCollection.toLocaleString()
      ],
      idx % 2 === 0 ? '#ffffff' : '#f8fafc'
    );
  });
  cur.y = drawRow(
    cur.ctx,
    cur.y,
    chapelCols,
    [
      'ድምር',
      'የ10ሩ ቻፕሎች ጠቅላላ ድምር',
      chapelTotals.members.toLocaleString(),
      chapelTotals.children.toLocaleString(),
      chapelTotals.sunday.toLocaleString(),
      chapelTotals.target.toLocaleString(),
      `${chapelTotals.done.toLocaleString()} (${chapelTotals.target > 0 ? Math.round((chapelTotals.done / chapelTotals.target) * 100) : 0}%)`,
      chapelTotals.evang.toLocaleString(),
      chapelTotals.chEvg.toLocaleString()
    ],
    '#e2e8f0',
    true
  );

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/png', 0.96);
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
  });
  pdf.save(`${safeFileSlug(report)}.pdf`);
}

// =========================================================================
// 4. POWERPOINT EXPORT (.pptx) — Sector-by-Sector First -> Full Church Totals
// =========================================================================
export async function exportExecutiveReportToPowerPoint(
  report: ExecutiveConsolidatedReport,
  lang: 'am' | 'en' = 'am'
): Promise<void> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Birbir Town Kale Heywet Church';
  pptx.subject = 'Executive Consolidated Report';
  pptx.title = `የስራ አስፈጻሚዎች የተጠቃለለ ሪፖርት (${report.year})`;

  const FONT_AM = 'Noto Sans Ethiopic';
  const NAVY = '0F172A';
  const ROYAL = '1E3A8A';
  const GOLD = 'F59E0B';
  const EMERALD = '047857';
  const ROSE = 'BE123C';
  const SLATE_BG = 'F8FAFC';
  const SLATE_TXT = '334155';
  const BORDER = 'CBD5E1';

  const periodTitle = lang === 'en' ? report.periodLabelEn : report.periodLabelAm;
  const { totals } = report;
  const chapelTotals = computeChapelTotals(report);

  const addSlideChrome = (slide: PptxGenJS.Slide, title: string, slideIdx: number) => {
    slide.background = { color: 'FFFFFF' };
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.9, fill: { color: NAVY } });
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0.87, w: 13.333, h: 0.05, fill: { color: GOLD } });
    slide.addText(title, {
      x: 0.45,
      y: 0.14,
      w: 12.2,
      h: 0.45,
      fontFace: FONT_AM,
      fontSize: 17,
      bold: true,
      color: 'FFFFFF'
    });
    slide.addText(`የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን  ·  ${periodTitle}`, {
      x: 0.45,
      y: 0.56,
      w: 11.2,
      h: 0.25,
      fontFace: FONT_AM,
      fontSize: 10,
      color: 'CBD5E1'
    });
    slide.addText(`ገጽ ${slideIdx}  ·  ${report.generatedAtDisplay}`, {
      x: 0.45,
      y: 7.12,
      w: 12.4,
      h: 0.28,
      fontFace: FONT_AM,
      fontSize: 9,
      color: '64748B',
      align: 'right'
    });
  };

  // --- SLIDE 1: COVER SLIDE ---
  const slide1 = pptx.addSlide();
  slide1.background = { color: NAVY };
  slide1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.28, h: 7.5, fill: { color: GOLD } });
  slide1.addShape(pptx.ShapeType.rect, { x: 0.85, y: 1.1, w: 1.5, h: 0.08, fill: { color: GOLD } });
  slide1.addText('የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን', {
    x: 0.85,
    y: 1.35,
    w: 11.5,
    h: 0.65,
    fontFace: FONT_AM,
    fontSize: 28,
    bold: true,
    color: 'FFFFFF'
  });
  slide1.addText('የሽማግሌዎች ጉባኤ (ስራ አስፈጻሚዎች) — የሁሉም ገጾች የተጠቃለለ ሪፖርት', {
    x: 0.85,
    y: 2.15,
    w: 11.5,
    h: 0.7,
    fontFace: FONT_AM,
    fontSize: 21,
    bold: true,
    color: GOLD
  });
  slide1.addText(
    `ክፍል 1፦ በእያንዳንዱ ዘርፍ ስም የተዘረዘሩ ስራዎች፣ ተግባራት፣ ገቢ እና ወጪ\nክፍል 2፦ ሙሉ የቤተ ክርስቲያን አጠቃላይ ማጠቃለያ እና ጠቅላላ ድምር`,
    {
      x: 0.85,
      y: 3.1,
      w: 11.2,
      h: 1.0,
      fontFace: FONT_AM,
      fontSize: 15,
      color: 'E2E8F0'
    }
  );
  slide1.addShape(pptx.ShapeType.roundRect, {
    x: 0.85,
    y: 4.55,
    w: 11.6,
    h: 1.35,
    fill: { color: '1E293B' },
    line: { color: '334155', width: 1 }
  });
  slide1.addText(
    `የሪፖርት ጊዜ፦ ${periodTitle}\nየተዘጋጀበት ቀን፦ ${report.generatedAtDisplay}\nአቅራቢ፦ የስራ አስፈጻሚዎች ጉባኤ / የቤተ ክርስቲያን ጽ/ቤት`,
    {
      x: 1.15,
      y: 4.72,
      w: 11.0,
      h: 1.05,
      fontFace: FONT_AM,
      fontSize: 13,
      color: 'F8FAFC'
    }
  );

  let currentSlideNum = 2;

  // --- PART 1 SLIDES: BY EACH SECTOR NAME ---
  const populatedSectors = report.sectorDetails.filter((b) => b.hasAnyRecords);
  const emptySectors = report.sectorDetails.filter((b) => !b.hasAnyRecords);

  populatedSectors.forEach((block) => {
    const { row, plans, activities, finances } = block;
    // Build unified itemized rows for this sector so slides remain crisp
    const unifiedRows: { kind: string; title: string; detail: string; metric: string; color: string }[] = [];
    plans.forEach((p) => {
      unifiedRows.push({
        kind: 'የስራ ክንውን',
        title: p.task,
        detail: p.chapelName ? `${p.chapelName} (${p.unit})` : `${p.unit}${p.role ? ` · ${p.role}` : ''}`,
        metric: `${p.done.toLocaleString()} / ${p.target.toLocaleString()} (${p.pct}%)`,
        color: ROYAL
      });
    });
    activities.forEach((a) => {
      unifiedRows.push({
        kind: 'ተግባር',
        title: a.title,
        detail: `${a.date} · ${a.category}${a.locationOrGroup ? ` · ${a.locationOrGroup}` : ''}`,
        metric: `${a.status} (${a.participantsCount})`,
        color: '312E81'
      });
    });
    finances.forEach((f) => {
      unifiedRows.push({
        kind: f.type === 'ገቢ' ? 'ገቢ' : 'ወጪ',
        title: f.category,
        detail: `${f.date} · ${f.description}`,
        metric: `${f.type === 'ወጪ' ? '−' : '+'}${f.amount.toLocaleString()} ብር`,
        color: f.type === 'ገቢ' ? EMERALD : ROSE
      });
    });

    const rowsPerSlide = 9;
    for (let i = 0; i < Math.max(1, unifiedRows.length); i += rowsPerSlide) {
      const slice = unifiedRows.slice(i, i + rowsPerSlide);
      const slide = pptx.addSlide();
      addSlideChrome(
        slide,
        `ክፍል 1 · [${row.code}] ${row.nameAm}${unifiedRows.length > rowsPerSlide ? ` (${Math.floor(i / rowsPerSlide) + 1})` : ''}`,
        currentSlideNum++
      );

      // Sector subtotals bar
      const miniStats = [
        { k: 'ክንውን', v: `${row.planDone.toLocaleString()}/${row.planTarget.toLocaleString()} (${row.executionPct}%)`, c: ROYAL },
        { k: 'ተግባራት', v: `${row.activitiesCompleted}/${row.activitiesCount}`, c: SLATE_TXT },
        { k: 'ገቢ', v: `${row.income.toLocaleString()} ብር`, c: EMERALD },
        { k: 'ወጪ / ቀሪ', v: `${row.expense.toLocaleString()} / ${row.balance.toLocaleString()} ብር`, c: ROSE }
      ];
      miniStats.forEach((ms, mIdx) => {
        const mx = 0.45 + mIdx * 3.14;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: mx,
          y: 1.04,
          w: 2.98,
          h: 0.68,
          fill: { color: SLATE_BG },
          line: { color: BORDER, width: 0.8 }
        });
        slide.addText(ms.k, {
          x: mx + 0.14,
          y: 1.09,
          w: 2.7,
          h: 0.2,
          fontFace: FONT_AM,
          fontSize: 9,
          color: '64748B'
        });
        slide.addText(ms.v, {
          x: mx + 0.14,
          y: 1.32,
          w: 2.7,
          h: 0.32,
          fontFace: FONT_AM,
          fontSize: 12,
          bold: true,
          color: ms.c
        });
      });

      const tblHeaders: PptxGenJS.TableCell[] = ['ምድብ', 'የተሰራ ስራ / ተግባር / ሂሳብ', 'ዝርዝር መረጃ', 'ውጤት / መጠን (ብር)'].map((t) => ({
        text: t,
        options: { fill: { color: ROYAL }, color: 'FFFFFF', bold: true, fontSize: 10, fontFace: FONT_AM }
      }));

      const tblBody: PptxGenJS.TableRow[] = slice.map((item, rIdx) => {
        const bg = rIdx % 2 === 0 ? 'FFFFFF' : SLATE_BG;
        return [
          { text: item.kind, options: { fill: { color: bg }, bold: true, color: item.color } },
          { text: item.title, options: { fill: { color: bg }, bold: true } },
          { text: item.detail, options: { fill: { color: bg }, color: SLATE_TXT } },
          { text: item.metric, options: { fill: { color: bg }, align: 'right', bold: true, color: item.color } }
        ];
      });

      slide.addTable([tblHeaders, ...tblBody], {
        x: 0.45,
        y: 1.85,
        w: 12.43,
        colW: [1.5, 4.3, 4.43, 2.2],
        border: { pt: 0.75, color: BORDER },
        fontFace: FONT_AM,
        fontSize: 9.5,
        valign: 'middle',
        rowH: 0.48
      });
    }
  });

  if (emptySectors.length > 0) {
    const emptySlide = pptx.addSlide();
    addSlideChrome(emptySlide, 'ክፍል 1 · ሌሎች ዘርፎች (በተመረጠው ጊዜ መረጃ ያልተመዘገበባቸው)', currentSlideNum++);
    const hdrs: PptxGenJS.TableCell[] = ['መለያ', 'የዘርፍ ስም', 'አባላት', 'ሁኔታ'].map((t) => ({
      text: t,
      options: { fill: { color: ROYAL }, color: 'FFFFFF', bold: true, fontSize: 10, fontFace: FONT_AM }
    }));
    const rows: PptxGenJS.TableRow[] = emptySectors.slice(0, 12).map((b, rIdx) => {
      const bg = rIdx % 2 === 0 ? 'FFFFFF' : SLATE_BG;
      return [
        { text: b.row.code, options: { fill: { color: bg }, bold: true } },
        { text: b.row.nameAm, options: { fill: { color: bg }, bold: true } },
        { text: b.row.membersCount.toLocaleString(), options: { fill: { color: bg }, align: 'right' } },
        { text: 'በተመረጠው ጊዜ የተመዘገበ የስራ ክንውን ወይም ፋይናንስ የለም', options: { fill: { color: bg }, color: '64748B' } }
      ];
    });
    emptySlide.addTable([hdrs, ...rows], {
      x: 0.45,
      y: 1.15,
      w: 12.43,
      colW: [1.1, 4.3, 1.3, 5.73],
      border: { pt: 0.75, color: BORDER },
      fontFace: FONT_AM,
      fontSize: 9.5,
      valign: 'middle',
      rowH: 0.42
    });
  }

  // --- PART 2 SLIDES: FULL CHURCH OVERALL GRAND SUMMARY ---
  const kpiSlide = pptx.addSlide();
  addSlideChrome(kpiSlide, 'ክፍል 2 · ሙሉ የቤተ ክርስቲያን አጠቃላይ ዋና አሃዞች (Full Church Grand Totals)', currentSlideNum++);

  const deckKpis = [
    {
      title: 'የቤተ ክርስቲያን ስራ ክንውን',
      value: `${totals.overallExecutionPct}%`,
      sub: `${totals.totalPlanDone.toLocaleString()} / ${totals.totalPlanTarget.toLocaleString()} (${totals.totalPlansCount} ዕቅዶች)`,
      color: ROYAL
    },
    {
      title: 'ጠቅላላ የቤተ ክርስቲያን ገቢ',
      value: `${totals.totalCombinedIncome.toLocaleString()} ብር`,
      sub: `መዝገብ ${totals.ledgerIncome.toLocaleString()} + ተሳትፎ ${(totals.evangelismCollections + totals.childrenEvangCollections + totals.compassionSupporterCollections).toLocaleString()}`,
      color: EMERALD
    },
    {
      title: 'ጠቅላላ የቤተ ክርስቲያን ወጪ',
      value: `${totals.totalCombinedExpense.toLocaleString()} ብር`,
      sub: `የአገልጋዮች ደመወዝ/ወር፦ ${totals.monthlyPayrollGross.toLocaleString()} ብር`,
      color: ROSE
    },
    {
      title: 'የተጣራ ቀሪ ሂሳብ (Net Balance)',
      value: `${totals.netCombinedBalance.toLocaleString()} ብር`,
      sub: `በሁሉም ዘርፎች የተመዘገበ የተጣራ ቀሪ`,
      color: NAVY
    },
    {
      title: 'ጠቅላላ ተግባራት (Activities)',
      value: `${totals.completedActivities} / ${totals.totalActivities}`,
      sub: `ጠቅላላ ተሳታፊዎች፦ ${totals.totalParticipants.toLocaleString()}`,
      color: '0369A1'
    },
    {
      title: 'አባላት፣ ልጆች እና ሪፖርቶች',
      value: `${totals.totalChurchMembers.toLocaleString()} አባላት`,
      sub: `ልጆች ${totals.totalChurchChildren.toLocaleString()} · ሰንበት ${totals.totalSundayStudents.toLocaleString()} · ሪፖርቶች ${totals.totalSubmissions}`,
      color: 'B45309'
    }
  ];

  deckKpis.forEach((k, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 0.55 + col * 4.18;
    const y = 1.25 + row * 2.65;
    kpiSlide.addShape(pptx.ShapeType.roundRect, {
      x,
      y,
      w: 3.9,
      h: 2.3,
      fill: { color: SLATE_BG },
      line: { color: BORDER, width: 1 }
    });
    kpiSlide.addShape(pptx.ShapeType.rect, { x, y, w: 3.9, h: 0.1, fill: { color: k.color } });
    kpiSlide.addText(k.title, {
      x: x + 0.22,
      y: y + 0.25,
      w: 3.45,
      h: 0.4,
      fontFace: FONT_AM,
      fontSize: 12,
      bold: true,
      color: SLATE_TXT
    });
    kpiSlide.addText(k.value, {
      x: x + 0.22,
      y: y + 0.78,
      w: 3.45,
      h: 0.65,
      fontFace: FONT_AM,
      fontSize: 22,
      bold: true,
      color: k.color
    });
    kpiSlide.addText(k.sub, {
      x: x + 0.22,
      y: y + 1.55,
      w: 3.45,
      h: 0.55,
      fontFace: FONT_AM,
      fontSize: 10.5,
      color: '475569'
    });
  });

  // Work execution chart slide
  const chartExecSlide = pptx.addSlide();
  addSlideChrome(chartExecSlide, 'ክፍል 2 · የዘርፎች የስራ ክንውን ንጽጽር (Planned vs Executed)', currentSlideNum++);
  const topPlanSectors = report.sectorRows.filter((s) => s.planTarget > 0 || s.planDone > 0).slice(0, 10);
  if (topPlanSectors.length > 0) {
    chartExecSlide.addChart(
      pptx.ChartType.bar,
      [
        { name: 'የታቀደ ዒላማ (Target)', labels: topPlanSectors.map((s) => s.nameAm.slice(0, 22)), values: topPlanSectors.map((s) => s.planTarget) },
        { name: 'የተከናወነ (Executed)', labels: topPlanSectors.map((s) => s.nameAm.slice(0, 22)), values: topPlanSectors.map((s) => s.planDone) }
      ],
      {
        x: 0.55,
        y: 1.2,
        w: 12.2,
        h: 5.6,
        barDir: 'col',
        barGrouping: 'clustered',
        chartColors: ['94A3B8', ROYAL],
        showLegend: true,
        legendPos: 't',
        dataLabelFormatCode: '#,##0',
        catAxisLabelFontSize: 9,
        valAxisLabelFontSize: 10
      }
    );
  } else {
    chartExecSlide.addText('ለተመረጠው ጊዜ የተመዘገበ የዕቅድ ዒላማ የለም።', {
      x: 1,
      y: 3.2,
      w: 11,
      h: 0.6,
      fontFace: FONT_AM,
      fontSize: 16,
      align: 'center',
      color: SLATE_TXT
    });
  }

  // Finance chart slide
  const chartFinSlide = pptx.addSlide();
  addSlideChrome(chartFinSlide, 'ክፍል 2 · የዘርፎች የገቢ እና የወጪ ንጽጽር (Income vs Expense ETB)', currentSlideNum++);
  const finSectors = report.sectorRows.filter((s) => s.income > 0 || s.expense > 0).slice(0, 10);
  if (finSectors.length > 0) {
    chartFinSlide.addChart(
      pptx.ChartType.bar,
      [
        { name: 'ገቢ (ብር)', labels: finSectors.map((s) => s.nameAm.slice(0, 22)), values: finSectors.map((s) => s.income) },
        { name: 'ወጪ (ብር)', labels: finSectors.map((s) => s.nameAm.slice(0, 22)), values: finSectors.map((s) => s.expense) }
      ],
      {
        x: 0.55,
        y: 1.2,
        w: 12.2,
        h: 5.6,
        barDir: 'col',
        barGrouping: 'clustered',
        chartColors: [EMERALD, ROSE],
        showLegend: true,
        legendPos: 't',
        dataLabelFormatCode: '#,##0',
        catAxisLabelFontSize: 9,
        valAxisLabelFontSize: 10
      }
    );
  } else {
    chartFinSlide.addText('ለተመረጠው ጊዜ የተመዘገበ ገቢ ወይም ወጪ የለም።', {
      x: 1,
      y: 3.2,
      w: 11,
      h: 0.6,
      fontFace: FONT_AM,
      fontSize: 16,
      align: 'center',
      color: SLATE_TXT
    });
  }

  // All Sectors Summary Table (chunked 10 rows per slide)
  const chunkSize = 10;
  for (let i = 0; i < report.sectorRows.length; i += chunkSize) {
    const chunk = report.sectorRows.slice(i, i + chunkSize);
    const slide = pptx.addSlide();
    addSlideChrome(
      slide,
      `ክፍል 2 · የሁሉም ዘርፎች አጠቃላይ ድምር (${i + 1}–${i + chunk.length} ከ ${report.sectorRows.length})`,
      currentSlideNum++
    );

    const headerCells: PptxGenJS.TableCell[] = [
      'መለያ',
      'ዘርፍ / መምሪያ',
      'አባላት',
      'ዒላማ',
      'ክንውን',
      '%',
      'ተግባራት',
      'ገቢ (ብር)',
      'ወጪ (ብር)',
      'ቀሪ (ብር)'
    ].map((txt) => ({
      text: txt,
      options: { fill: { color: ROYAL }, color: 'FFFFFF', bold: true, fontSize: 10, fontFace: FONT_AM }
    }));

    const bodyRows: PptxGenJS.TableRow[] = chunk.map((s, rIdx) => {
      const fill = rIdx % 2 === 0 ? 'FFFFFF' : SLATE_BG;
      return [
        { text: s.code, options: { fill: { color: fill }, bold: true } },
        { text: s.nameAm, options: { fill: { color: fill }, bold: true } },
        { text: s.membersCount.toLocaleString(), options: { fill: { color: fill }, align: 'right' } },
        { text: s.planTarget.toLocaleString(), options: { fill: { color: fill }, align: 'right' } },
        { text: s.planDone.toLocaleString(), options: { fill: { color: fill }, align: 'right' } },
        { text: `${s.executionPct}%`, options: { fill: { color: fill }, align: 'right', bold: true } },
        { text: `${s.activitiesCompleted}/${s.activitiesCount}`, options: { fill: { color: fill }, align: 'right' } },
        { text: s.income.toLocaleString(), options: { fill: { color: fill }, align: 'right', color: EMERALD } },
        { text: s.expense.toLocaleString(), options: { fill: { color: fill }, align: 'right', color: ROSE } },
        { text: s.balance.toLocaleString(), options: { fill: { color: fill }, align: 'right', bold: true } }
      ];
    });

    if (i + chunkSize >= report.sectorRows.length) {
      bodyRows.push([
        { text: 'ድምር', options: { fill: { color: 'E2E8F0' }, bold: true } },
        { text: 'ሙሉ የቤተ ክርስቲያን ጠቅላላ ድምር', options: { fill: { color: 'E2E8F0' }, bold: true } },
        { text: totals.totalMembersInUnits.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
        { text: totals.totalPlanTarget.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
        { text: totals.totalPlanDone.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
        { text: `${totals.overallExecutionPct}%`, options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true, color: ROYAL } },
        { text: `${totals.completedActivities}/${totals.totalActivities}`, options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
        { text: totals.totalCombinedIncome.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true, color: EMERALD } },
        { text: totals.totalCombinedExpense.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true, color: ROSE } },
        { text: totals.netCombinedBalance.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } }
      ]);
    }

    slide.addTable([headerCells, ...bodyRows], {
      x: 0.45,
      y: 1.15,
      w: 12.43,
      colW: [0.7, 3.63, 0.85, 0.9, 0.9, 0.65, 1.0, 1.25, 1.25, 1.3],
      border: { pt: 0.75, color: BORDER },
      fontFace: FONT_AM,
      fontSize: 9.5,
      valign: 'middle',
      rowH: 0.45
    });
  }

  // All 10 Chapels Comparison
  const chapelSlide = pptx.addSlide();
  addSlideChrome(chapelSlide, 'ክፍል 2 · የ10ሩ ቻፕሎች አጠቃላይ ሁኔታ እና ድምር (All 10 Chapels)', currentSlideNum++);
  const chapelHeaders: PptxGenJS.TableCell[] = [
    'ተ.ቁ',
    'ቻፕል',
    'አባላት',
    'ልጆች',
    'ሰንበት ተማሪ',
    'የዕቅድ ዒላማ',
    'ክንውን (%)',
    'የወንጌል ተሳትፎ (ብር)',
    'የልጆች ገቢ (ብር)'
  ].map((txt) => ({
    text: txt,
    options: { fill: { color: ROYAL }, color: 'FFFFFF', bold: true, fontSize: 10, fontFace: FONT_AM }
  }));
  const chapelBody: PptxGenJS.TableRow[] = report.chapelRows.map((c, idx) => {
    const fill = idx % 2 === 0 ? 'FFFFFF' : SLATE_BG;
    return [
      { text: String(idx + 1), options: { fill: { color: fill }, align: 'center' } },
      { text: c.chapelName, options: { fill: { color: fill }, bold: true } },
      { text: c.churchMembersCount.toLocaleString(), options: { fill: { color: fill }, align: 'right' } },
      { text: c.churchChildrenCount.toLocaleString(), options: { fill: { color: fill }, align: 'right' } },
      { text: c.sundayStudentsCount.toLocaleString(), options: { fill: { color: fill }, align: 'right' } },
      { text: c.planTarget.toLocaleString(), options: { fill: { color: fill }, align: 'right' } },
      { text: `${c.planDone.toLocaleString()} (${c.executionPct}%)`, options: { fill: { color: fill }, align: 'right', bold: true } },
      { text: c.evangelismCollection.toLocaleString(), options: { fill: { color: fill }, align: 'right', color: EMERALD } },
      { text: c.childrenCollection.toLocaleString(), options: { fill: { color: fill }, align: 'right', color: ROYAL } }
    ];
  });
  chapelBody.push([
    { text: 'ድምር', options: { fill: { color: 'E2E8F0' }, align: 'center', bold: true } },
    { text: 'የ10ሩ ቻፕሎች ጠቅላላ ድምር', options: { fill: { color: 'E2E8F0' }, bold: true } },
    { text: chapelTotals.members.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
    { text: chapelTotals.children.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
    { text: chapelTotals.sunday.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
    { text: chapelTotals.target.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true } },
    {
      text: `${chapelTotals.done.toLocaleString()} (${chapelTotals.target > 0 ? Math.round((chapelTotals.done / chapelTotals.target) * 100) : 0}%)`,
      options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true, color: ROYAL }
    },
    { text: chapelTotals.evang.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true, color: EMERALD } },
    { text: chapelTotals.chEvg.toLocaleString(), options: { fill: { color: 'E2E8F0' }, align: 'right', bold: true, color: ROYAL } }
  ]);
  chapelSlide.addTable([chapelHeaders, ...chapelBody], {
    x: 0.45,
    y: 1.15,
    w: 12.43,
    colW: [0.6, 2.5, 1.1, 1.0, 1.2, 1.2, 1.53, 1.65, 1.65],
    border: { pt: 0.75, color: BORDER },
    fontFace: FONT_AM,
    fontSize: 9.5,
    valign: 'middle',
    rowH: 0.45
  });

  // Closing Slide
  const closeSlide = pptx.addSlide();
  closeSlide.background = { color: NAVY };
  closeSlide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.14, fill: { color: GOLD } });
  closeSlide.addText('የስራ አስፈጻሚዎች ጉባኤ ማጠቃለያ እና ምስጋና', {
    x: 0.9,
    y: 1.7,
    w: 11.5,
    h: 0.7,
    fontFace: FONT_AM,
    fontSize: 26,
    bold: true,
    color: 'FFFFFF',
    align: 'center'
  });
  closeSlide.addText(
    `የሪፖርት ጊዜ፦ ${periodTitle}\n\n` +
      `• አጠቃላይ የስራ ክንውን፦ ${totals.overallExecutionPct}% (${totals.totalPlanDone.toLocaleString()} / ${totals.totalPlanTarget.toLocaleString()})\n` +
      `• ጠቅላላ ገቢ፦ ${totals.totalCombinedIncome.toLocaleString()} ብር  |  ጠቅላላ ወጪ፦ ${totals.totalCombinedExpense.toLocaleString()} ብር\n` +
      `• የተጣራ ቀሪ ሂሳብ፦ ${totals.netCombinedBalance.toLocaleString()} ብር\n` +
      `• ተግባራት፦ ${totals.completedActivities}/${totals.totalActivities}  |  ሪፖርቶች፦ ${totals.totalSubmissions}`,
    {
      x: 1.4,
      y: 2.75,
      w: 10.5,
      h: 2.6,
      fontFace: FONT_AM,
      fontSize: 15,
      color: 'E2E8F0',
      align: 'center'
    }
  );
  closeSlide.addText(`እግዚአብሔር ቤተ ክርስቲያናችንን ይባርክ! — ${report.generatedAtDisplay}`, {
    x: 0.9,
    y: 6.0,
    w: 11.5,
    h: 0.5,
    fontFace: FONT_AM,
    fontSize: 14,
    bold: true,
    color: GOLD,
    align: 'center'
  });

  await pptx.writeFile({ fileName: `${safeFileSlug(report)}.pptx` });
}
