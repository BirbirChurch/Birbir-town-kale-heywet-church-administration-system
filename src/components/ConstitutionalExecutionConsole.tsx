import React, { useMemo, useState } from 'react';
import {
  BookCheck,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Flag,
  Gavel,
  Globe,
  HeartHandshake,
  Landmark,
  Lock,
  Mail,
  PackageCheck,
  Plus,
  Scale,
  ScrollText,
  ShieldAlert,
  Stamp,
  Trash2,
  Unlock,
  UserCheck,
  Wallet
} from 'lucide-react';
import {
  AnnualFiscalClosingRecord,
  ChurchChild,
  ChurchGovernanceState,
  ChurchMember,
  DepartmentFinanceRecord,
  DepartmentWorkspaceData,
  EldersMeetingSessionRecord,
  ExpenseAuthorizationRecord,
  GeneralAssemblySessionRecord,
  HigherUnionDirectiveRecord,
  LeadershipHandoverRecord,
  MinistrySubmission,
  OrdinanceExecutionRecord,
  OrgUnitId,
  PastoralDisciplineRecord,
  Role,
  SecretaryCorrespondenceRecord
} from '../types';
import { CHURCH_ORG_UNITS, getOrgUnitById } from '../constants/churchStructure';
import { useLanguage } from '../context/LanguageContext';
import { generateUniqueId } from '../utils/idGenerator';
import {
  computeChurchFinanceAndAuditRollup,
  computeEldersCouncilVotingStats,
  evaluateAssemblySessionCompliance
} from '../utils/constitutionalEngine';
import { DualDateBadge, DualDateInput } from './DualDate';

export type GovernanceConsoleSection =
  | 'assembly_council'
  | 'expense_auth'
  | 'pastoral_ordinances'
  | 'secretary_desk'
  | 'auditor_fiscal';

interface ConstitutionalExecutionConsoleProps {
  unitId: OrgUnitId;
  currentYear: string;
  currentUserRole: Role;
  governance: ChurchGovernanceState;
  onUpdateGovernance: (
    updater: (prev: ChurchGovernanceState) => ChurchGovernanceState
  ) => void;
  departmentDataMap: { [unitId: string]: DepartmentWorkspaceData };
  onUpdateDepartmentData: (
    targetUnitId: OrgUnitId,
    updater: (prev: DepartmentWorkspaceData) => DepartmentWorkspaceData
  ) => void;
  churchMembers: ChurchMember[];
  churchChildren?: ChurchChild[];
  chapelList: string[];
  submissions?: MinistrySubmission[];
  onNavigateToUnit?: (targetUnitId: OrgUnitId) => void;
  initialSection?: GovernanceConsoleSection;
}

const ORDINANCE_LABELS: Record<
  OrdinanceExecutionRecord['ordinanceType'],
  { am: string; en: string }
> = {
  baptism: { am: 'ጥምቀት (Baptism)', en: 'Baptism' },
  lords_supper: { am: 'የጌታ እራት (Lord’s Supper)', en: "Lord's Supper" },
  marriage_blessing: { am: 'ጋብቻ እና ጸሎተ ቡራኬ', en: 'Marriage Blessing' },
  sick_anointing: { am: 'የታመሙትን መቀባት (ያዕ. 5፡14)', en: 'Anointing the Sick' },
  baby_blessing: { am: 'ሕፃናትን መባረክ', en: 'Baby Dedication' }
};

const PASTORAL_STAGE_LABELS: Record<
  PastoralDisciplineRecord['stage'],
  { am: string; en: string; cls: string }
> = {
  counseling: { am: 'ምክርና ጸሎት (1ኛ ደረጃ)', en: 'Counseling', cls: 'bg-sky-50 text-sky-900 border-sky-200' },
  rebuke: { am: 'ተግሣጽና ቃለ ኪዳን (2ኛ)', en: 'Rebuke', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  council_review: { am: 'በሽማግሌዎች ጉባኤ ውሳኔ', en: 'Elders Review', cls: 'bg-orange-50 text-orange-900 border-orange-200' },
  assembly_dismissal: { am: 'ለጠቅላላ ጉባኤ የቀረበ (20.11)', en: 'Assembly Dismissal', cls: 'bg-rose-50 text-rose-900 border-rose-200' },
  union_escalated: { am: 'ለበላይ ኅብረት የቀረበ (20.12)', en: 'Escalated to Union', cls: 'bg-violet-50 text-violet-900 border-violet-200' },
  resolved: { am: 'በዕርቅ/በንስሐ ተፈትቷል', en: 'Resolved', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' }
};

const EMPTY_GOVERNANCE: ChurchGovernanceState = {
  assemblyMeetings: [],
  councilSessions: [],
  disbursementAuthorizations: [],
  pastoralCases: [],
  ordinanceLogs: [],
  higherUnionDirectives: [],
  correspondenceLogs: [],
  handoverRecords: [],
  fiscalClosings: []
};

export const ConstitutionalExecutionConsole: React.FC<ConstitutionalExecutionConsoleProps> = ({
  unitId,
  currentYear,
  currentUserRole,
  governance: rawGovernance,
  onUpdateGovernance,
  departmentDataMap,
  onUpdateDepartmentData,
  churchMembers,
  chapelList,
  submissions = [],
  initialSection
}) => {
  const { t, unitName: getUnitLabel } = useLanguage();
  const governance = rawGovernance || EMPTY_GOVERNANCE;

  const defaultSection: GovernanceConsoleSection = useMemo(() => {
    if (initialSection) return initialSection;
    if (unitId === 'general_assembly') return 'assembly_council';
    if (unitId === 'auditor' || unitId === 'admin_finance') return 'auditor_fiscal';
    if (unitId === 'office') return 'secretary_desk';
    if (unitId === 'spiritual_council') return 'pastoral_ordinances';
    return 'assembly_council';
  }, [initialSection, unitId]);

  const [section, setSection] = useState<GovernanceConsoleSection>(defaultSection);
  const [bannerMessage, setBannerMessage] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const notify = (msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => setBannerMessage(''), 4000);
  };

  const todayIso = () => new Date().toISOString().split('T')[0];

  // Computed Governance & Financial Context
  const votingStats = useMemo(
    () => computeEldersCouncilVotingStats(departmentDataMap.elders_council),
    [departmentDataMap.elders_council]
  );

  const rollup = useMemo(
    () => computeChurchFinanceAndAuditRollup(departmentDataMap),
    [departmentDataMap]
  );

  const endorsedSubmissions = useMemo(
    () => submissions.filter((s) => s.status === 'endorsed_for_assembly'),
    [submissions]
  );

  // ---------------- 1. GENERAL ASSEMBLY (ART 20-21) ----------------
  const [gaType, setGaType] = useState<'half_yearly' | 'annual' | 'urgent'>('half_yearly');
  const [gaTitle, setGaTitle] = useState('');
  const [gaNoticeDate, setGaNoticeDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 16);
    return d.toISOString().split('T')[0];
  });
  const [gaMeetingDate, setGaMeetingDate] = useState(todayIso);
  const [gaAttendeesCount, setGaAttendeesCount] = useState(() =>
    String(Math.max(1, Math.ceil((churchMembers.length || 2) * 0.55)))
  );
  const [gaAgenda, setGaAgenda] = useState('');
  const [gaResolutions, setGaResolutions] = useState('');
  const [gaElectionsRatified, setGaElectionsRatified] = useState('');
  const [gaChairedBy, setGaChairedBy] = useState('');
  const [gaRecordedBy, setGaRecordedBy] = useState('');

  const liveGaCompliance = useMemo(
    () =>
      evaluateAssemblySessionCompliance(
        gaNoticeDate,
        gaMeetingDate,
        churchMembers.length,
        Number(gaAttendeesCount) || 0
      ),
    [gaNoticeDate, gaMeetingDate, churchMembers.length, gaAttendeesCount]
  );

  const handleSaveAssemblySession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gaTitle.trim()) return;
    const rec: GeneralAssemblySessionRecord = {
      id: generateUniqueId(),
      year: currentYear,
      sessionType: gaType,
      title: gaTitle.trim(),
      noticeDate: gaNoticeDate,
      meetingDate: gaMeetingDate,
      noticeDaysNotice: liveGaCompliance.noticeDays,
      totalEligibleMembers: churchMembers.length,
      attendeesCount: Number(gaAttendeesCount) || 0,
      quorumPct: liveGaCompliance.quorumPct,
      quorumMet: liveGaCompliance.quorumMet,
      agendaSummary: gaAgenda.trim() || 'መደበኛ የአጥቢያ ጠቅላላ ጉባኤ አጀንዳ',
      resolutions: gaResolutions.trim() || '—',
      electionsRatified: gaElectionsRatified.trim() || undefined,
      reportedToUnion: false,
      chairedBy: gaChairedBy.trim() || undefined,
      recordedBy: gaRecordedBy.trim() || undefined,
      status: 'completed'
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      assemblyMeetings: [rec, ...(prev.assemblyMeetings || [])]
    }));
    setGaTitle('');
    setGaAgenda('');
    setGaResolutions('');
    setGaElectionsRatified('');
    notify(t('የጠቅላላ ጉባኤ ስብሰባ እና ውሳኔ ተመዝግቧል።', 'General Assembly session recorded.'));
  };

  // ---------------- 2. THURSDAY ELDERS MEETING (ART 22 & 24) ----------------
  const [emDate, setEmDate] = useState(todayIso);
  const [emType, setEmType] = useState<'thursday_weekly' | 'urgent'>('thursday_weekly');
  const [emSelectedNames, setEmSelectedNames] = useState<string[]>(() =>
    votingStats.votingRosterNames
  );
  const [emDecisionMethod, setEmDecisionMethod] = useState<
    'consensus' | 'prayer_deferral' | 'majority_vote'
  >('consensus');
  const [emVotesFor, setEmVotesFor] = useState('');
  const [emVotesAgainst, setEmVotesAgainst] = useState('');
  const [emAbstentions, setEmAbstentions] = useState('');
  const [emChairTieBreaker, setEmChairTieBreaker] = useState(false);
  const [emTieBreakerDecision, setEmTieBreakerDecision] = useState('');
  const [emAgenda, setEmAgenda] = useState('');
  const [emDecisions, setEmDecisions] = useState('');
  const [emAssignedUnit, setEmAssignedUnit] = useState<OrgUnitId | 'all'>('all');

  const emQuorumMet = emSelectedNames.length > votingStats.councilTotalCount * 0.5;

  const toggleEmAttendee = (name: string) => {
    setEmSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleSaveEldersSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emAgenda.trim() || !emDecisions.trim()) return;
    const rec: EldersMeetingSessionRecord = {
      id: generateUniqueId(),
      year: currentYear,
      meetingDate: emDate,
      meetingType: emType,
      attendeeNames: emSelectedNames,
      attendeeCount: emSelectedNames.length,
      councilTotalCount: votingStats.councilTotalCount,
      quorumMet: emQuorumMet,
      excludedHolisticRepCount: votingStats.excludedHolisticRepCount,
      excludedNonVotingNames: votingStats.nonVotingNames.join('፣ ') || undefined,
      agendaSummary: emAgenda.trim(),
      decisionMethod: emDecisionMethod,
      votesFor: emDecisionMethod === 'majority_vote' ? Number(emVotesFor) || 0 : undefined,
      votesAgainst: emDecisionMethod === 'majority_vote' ? Number(emVotesAgainst) || 0 : undefined,
      abstentions: emDecisionMethod === 'majority_vote' ? Number(emAbstentions) || 0 : undefined,
      chairTieBreakerUsed: emChairTieBreaker,
      chairTieBreakerDecision: emChairTieBreaker ? emTieBreakerDecision.trim() || undefined : undefined,
      decisions: emDecisions.trim(),
      assignedUnitId: emAssignedUnit,
      minutesApproved: true,
      recordedBy: currentUserRole === 'admin' ? 'ጸሐፊ / አስተዳደር' : 'የሽማግሌዎች ጉባኤ ጸሐፊ'
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      councilSessions: [rec, ...(prev.councilSessions || [])]
    }));
    setEmAgenda('');
    setEmDecisions('');
    setEmTieBreakerDecision('');
    notify(t('የሽማግሌዎች ጉባኤ ስብሰባ ቃለ ጉባኤ ተመዝግቧል።', 'Elders Council session & minutes saved.'));
  };

  // ---------------- 3. JOINT-SIGNATORY EXPENSE AUTHORIZATION (ART 25.1.4 & 36) ----------------
  const [exRequestingUnit, setExRequestingUnit] = useState<OrgUnitId>(
    unitId === 'elders_council' ? 'admin_finance' : unitId
  );
  const [exCategory, setExCategory] = useState('መደበኛ የአገልግሎት ወጪ');
  const [exDescription, setExDescription] = useState('');
  const [exAmount, setExAmount] = useState('');
  const [exBudgetSource, setExBudgetSource] = useState('የጸደቀ ዓመታዊ በጀት');
  const [exRequestedBy, setExRequestedBy] = useState('');
  const [exJointSignatories, setExJointSignatories] = useState('ሰብሳቢ እና ጸሐፊ / ገንዘብ ያዥ');

  const handleCreateExpenseAuth = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(exAmount);
    if (!exDescription.trim() || isNaN(num) || num <= 0) return;
    const reqUnit = getOrgUnitById(exRequestingUnit);
    const rec: ExpenseAuthorizationRecord = {
      id: generateUniqueId(),
      year: currentYear,
      requestDate: todayIso(),
      requestingUnitId: exRequestingUnit,
      requestingUnitName: reqUnit?.name || exRequestingUnit,
      category: exCategory.trim() || 'ወጪ',
      description: exDescription.trim(),
      amount: num,
      budgetSource: exBudgetSource.trim() || undefined,
      requestedBy: exRequestedBy.trim() || reqUnit?.name || 'ክፍል',
      chairDecision: 'pending',
      jointSignatoryNames: exJointSignatories.trim() || undefined,
      status: 'pending_secretary'
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      disbursementAuthorizations: [rec, ...(prev.disbursementAuthorizations || [])]
    }));
    setExDescription('');
    setExAmount('');
    notify(t('የወጪ ፈቃድ ጥያቄ ለጸሐፊ ቀርቧል።', 'Expense request submitted to Secretary.'));
  };

  const handleSecretaryVerifyExpense = (id: number) => {
    onUpdateGovernance((prev) => ({
      ...prev,
      disbursementAuthorizations: (prev.disbursementAuthorizations || []).map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'pending_chair',
              secretaryProcessedBy: 'የአጥቢያ ጸሐፊ (አንቀጽ 26)',
              secretaryProcessedAt: todayIso()
            }
          : r
      )
    }));
    notify(t('በጸሐፊ ተረጋግጦ ለሰብሳቢ ፊርማ ቀርቧል።', 'Verified by Secretary and routed to Chair.'));
  };

  const handleChairDecideExpense = (id: number, approve: boolean) => {
    onUpdateGovernance((prev) => ({
      ...prev,
      disbursementAuthorizations: (prev.disbursementAuthorizations || []).map((r) =>
        r.id === id
          ? {
              ...r,
              chairDecision: approve ? 'approved' : 'rejected',
              chairName: 'የሽማግሌዎች ጉባኤ ሰብሳቢ (25.1.4)',
              chairDecisionDate: todayIso(),
              status: approve ? 'authorized' : 'rejected'
            }
          : r
      )
    }));
    notify(
      approve
        ? t('በሰብሳቢ የጋራ ፊርማ ተፈቅዷል — አሁን ወደ ፋይናንስ መዝገብ ማስገባት ይቻላል።', 'Authorized by Chair. Ready to post to Ledger.')
        : t('የወጪ ጥያቄው በሰብሳቢ ውድቅ ተደርጓል።', 'Expense request rejected.')
    );
  };

  const handlePostAuthorizedExpenseToFinance = (rec: ExpenseAuthorizationRecord) => {
    const reqUnit = getOrgUnitById(rec.requestingUnitId);
    const targetFinanceUnitId: OrgUnitId = reqUnit?.supportsFinance
      ? rec.requestingUnitId
      : 'admin_finance';
    const finId = generateUniqueId();
    const newFin: DepartmentFinanceRecord = {
      id: finId,
      date: todayIso(),
      type: 'ወጪ',
      category: rec.category,
      description: `${rec.description} (${rec.requestingUnitName})`,
      amount: rec.amount,
      receiptOrRef: `AUTH-${rec.id}`,
      approvalStatus: 'approved_chair',
      approvedByChairName: rec.chairName || 'የሽማግሌዎች ጉባኤ ሰብሳቢ',
      approvalDate: rec.chairDecisionDate || todayIso(),
      jointSignatoryNames: rec.jointSignatoryNames,
      auditStatus: 'unverified'
    };
    onUpdateDepartmentData(targetFinanceUnitId, (prev) => ({
      ...prev,
      finances: [newFin, ...(prev.finances || [])]
    }));
    onUpdateGovernance((prev) => ({
      ...prev,
      disbursementAuthorizations: (prev.disbursementAuthorizations || []).map((r) =>
        r.id === rec.id ? { ...r, status: 'disbursed', linkedFinanceId: finId } : r
      )
    }));
    notify(
      t(
        `ወጪው በ${getUnitLabel(targetFinanceUnitId, targetFinanceUnitId)} ፋይናንስ መዝገብ ውስጥ ገብቷል!`,
        `Expense posted to ${targetFinanceUnitId} finance ledger!`
      )
    );
  };

  // ---------------- 4. PASTORAL DISCIPLINE, ORDINANCES & UNION DIRECTIVES ----------------
  const [pcSubject, setPcSubject] = useState('');
  const [pcChapel, setPcChapel] = useState(chapelList[0] || '');
  const [pcIssueType, setPcIssueType] = useState<PastoralDisciplineRecord['issueType']>('conflict_resolution');
  const [pcSummary, setPcSummary] = useState('');
  const [pcCounselors, setPcCounselors] = useState('');
  const [pcSteps, setPcSteps] = useState('');

  const handleSavePastoralCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pcSubject.trim() || !pcSummary.trim()) return;
    const rec: PastoralDisciplineRecord = {
      id: generateUniqueId(),
      year: currentYear,
      openedDate: todayIso(),
      subjectName: pcSubject.trim(),
      chapel: pcChapel || undefined,
      issueType: pcIssueType,
      stage: 'counseling',
      confidentialSummary: pcSummary.trim(),
      counselorNames: pcCounselors.trim() || 'መንፈሳዊ ዘርፍ እና ሽማግሌዎች',
      actionSteps: pcSteps.trim() || 'የመጽሐፍ ቅዱስ ምክርና ጸሎት',
      updatedAt: todayIso()
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      pastoralCases: [rec, ...(prev.pastoralCases || [])]
    }));
    setPcSubject('');
    setPcSummary('');
    setPcSteps('');
    notify(t('ሚስጥራዊ የምክርና የዕርቅ ጉዳይ ተመዝግቧል።', 'Pastoral care case logged.'));
  };

  const handleAdvancePastoralStage = (
    id: number,
    nextStage: PastoralDisciplineRecord['stage']
  ) => {
    onUpdateGovernance((prev) => ({
      ...prev,
      pastoralCases: (prev.pastoralCases || []).map((c) =>
        c.id === id ? { ...c, stage: nextStage, updatedAt: todayIso() } : c
      )
    }));
    notify(t(`የጉዳዩ ደረጃ ወደ "${PASTORAL_STAGE_LABELS[nextStage].am}" ተዘምኗል።`, 'Stage updated.'));
  };

  // Ordinances
  const [ordType, setOrdType] = useState<OrdinanceExecutionRecord['ordinanceType']>('lords_supper');
  const [ordDate, setOrdDate] = useState(todayIso);
  const [ordChapel, setOrdChapel] = useState(chapelList[0] || 'ዋና ቤተክርስቲያን');
  const [ordMinisters, setOrdMinisters] = useState('');
  const [ordCount, setOrdCount] = useState('1');
  const [ordNotes, setOrdNotes] = useState('');
  const [ordSyncActivity, setOrdSyncActivity] = useState(true);

  const handleSaveOrdinance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ordMinisters.trim()) return;
    const rec: OrdinanceExecutionRecord = {
      id: generateUniqueId(),
      year: currentYear,
      ordinanceType: ordType,
      date: ordDate,
      chapel: ordChapel.trim() || 'ዋና ቤተክርስቲያን',
      officiatingMinisters: ordMinisters.trim(),
      participantCount: Math.max(0, Number(ordCount) || 0),
      notes: ordNotes.trim() || undefined
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      ordinanceLogs: [rec, ...(prev.ordinanceLogs || [])]
    }));
    if (ordSyncActivity) {
      onUpdateDepartmentData('spiritual_council', (prev) => ({
        ...prev,
        activities: [
          {
            id: generateUniqueId(),
            date: ordDate,
            title: `${ORDINANCE_LABELS[ordType].am} — ${ordChapel}`,
            category: 'መንፈሳዊ ሥርዓቶች (አንቀጽ 23.1.16)',
            locationOrGroup: ordChapel,
            participantsCount: Math.max(0, Number(ordCount) || 0),
            status: 'ተጠናቋል',
            summary: `አገልጋዮች፦ ${ordMinisters.trim()}${ordNotes ? ` · ${ordNotes}` : ''}`
          },
          ...(prev.activities || [])
        ]
      }));
    }
    setOrdNotes('');
    notify(t('የቤተ ክርስቲያን ሥርዓት አፈጻጸም ተመዝግቧል።', 'Church ordinance execution logged.'));
  };

  // Higher Union Directives
  const [dirSource, setDirSource] = useState<HigherUnionDirectiveRecord['sourceBody']>('union');
  const [dirTitle, setDirTitle] = useState('');
  const [dirRef, setDirRef] = useState('20.12 / 25.1.7');
  const [dirDue, setDirDue] = useState('');
  const [dirAssignedUnit, setDirAssignedUnit] = useState<OrgUnitId>('elders_council');

  const handleSaveDirective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirTitle.trim()) return;
    const rec: HigherUnionDirectiveRecord = {
      id: generateUniqueId(),
      year: currentYear,
      sourceBody: dirSource,
      directiveTitle: dirTitle.trim(),
      articleRef: dirRef.trim() || undefined,
      receivedDate: todayIso(),
      dueDate: dirDue || undefined,
      assignedUnitId: dirAssignedUnit,
      handledBySecretary: 'ጽሕፈት ቤት (26.1.7)',
      status: 'pending'
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      higherUnionDirectives: [rec, ...(prev.higherUnionDirectives || [])]
    }));
    setDirTitle('');
    notify(t('የበላይ አካል / የኅብረት መመሪያ ተመዝግቧል።', 'Higher union directive registered.'));
  };

  // ---------------- 5. SECRETARY CORRESPONDENCE & HANDOVERS (ART 26 & 37.1.5) ----------------
  const [corDirection, setCorDirection] = useState<'incoming' | 'outgoing'>('incoming');
  const [corRefNo, setCorRefNo] = useState('');
  const [corDate, setCorDate] = useState(todayIso);
  const [corParty, setCorParty] = useState('');
  const [corSubject, setCorSubject] = useState('');
  const [corRoutedUnit, setCorRoutedUnit] = useState<OrgUnitId>('elders_council');
  const [corSealUsed, setCorSealUsed] = useState(false);
  const [corCustodian, setCorCustodian] = useState('የአጥቢያ ጸሐፊ (26.1.9)');

  const handleSaveCorrespondence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!corParty.trim() || !corSubject.trim()) return;
    const rec: SecretaryCorrespondenceRecord = {
      id: generateUniqueId(),
      year: currentYear,
      direction: corDirection,
      refNo: corRefNo.trim() || `EKHC-${String((governance.correspondenceLogs || []).length + 1).padStart(3, '0')}`,
      date: corDate,
      partyName: corParty.trim(),
      subject: corSubject.trim(),
      routedToUnitId: corRoutedUnit,
      sealUsed: corSealUsed,
      sealCustodian: corSealUsed ? corCustodian.trim() : undefined,
      handledBy: corCustodian.trim() || 'ጸሐፊ',
      status: 'routed'
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      correspondenceLogs: [rec, ...(prev.correspondenceLogs || [])]
    }));
    setCorRefNo('');
    setCorParty('');
    setCorSubject('');
    notify(t('የጽሕፈት ቤት ደብዳቤና የማኅተም መዝገብ ተቀምጧል።', 'Correspondence & seal record saved.'));
  };

  // Handover Form
  const [hoUnitId, setHoUnitId] = useState<OrgUnitId>('elders_council');
  const [hoOutgoing, setHoOutgoing] = useState('');
  const [hoIncoming, setHoIncoming] = useState('');
  const [hoCash, setHoCash] = useState('0');
  const [hoAssetsCount, setHoAssetsCount] = useState('0');
  const [hoSealTransferred, setHoSealTransferred] = useState(true);
  const [hoAuditors, setHoAuditors] = useState('');
  const [hoDocsSummary, setHoDocsSummary] = useState('');

  const handleSaveHandover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hoOutgoing.trim() || !hoIncoming.trim()) return;
    const u = getOrgUnitById(hoUnitId);
    const rec: LeadershipHandoverRecord = {
      id: generateUniqueId(),
      year: currentYear,
      handoverDate: todayIso(),
      unitId: hoUnitId,
      unitName: u?.name || hoUnitId,
      outgoingLeader: hoOutgoing.trim(),
      incomingLeader: hoIncoming.trim(),
      cashVerifiedAmount: Number(hoCash) || 0,
      assetsVerifiedCount: Number(hoAssetsCount) || 0,
      sealTransferred: hoSealTransferred,
      documentsTransferredSummary: hoDocsSummary.trim() || 'ሰነዶች፣ ቃለ ጉባኤ እና ንብረቶች',
      auditorWitnessNames: hoAuditors.trim() || 'ገለልተኛ ኦዲተር',
      secretaryWitnessName: 'የአጥቢያ ጸሐፊ',
      status: 'completed'
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      handoverRecords: [rec, ...(prev.handoverRecords || [])]
    }));
    setHoOutgoing('');
    setHoIncoming('');
    setHoDocsSummary('');
    notify(t('የርክክብ ሰነድ (37.1.5 / 26.1.9) ተመዝግቧል።', 'Official handover record saved.'));
  };

  // ---------------- 6. AUDITOR LEDGER AUDIT & SENE 30 CLOSING (ART 37) ----------------
  const [auditFilterUnit, setAuditFilterUnit] = useState<string>('all');
  const [auditFilterStatus, setAuditFilterStatus] = useState<'all' | 'unverified' | 'verified' | 'flagged'>('all');

  const allFinanceRows = useMemo(() => {
    const rows: { unitId: OrgUnitId; unitName: string; record: DepartmentFinanceRecord }[] = [];
    CHURCH_ORG_UNITS.forEach((u) => {
      if (!u.supportsFinance) return;
      const list = departmentDataMap[u.id]?.finances || [];
      list.forEach((rec) => rows.push({ unitId: u.id, unitName: u.name, record: rec }));
    });
    return rows
      .sort((a, b) => (b.record.date || '').localeCompare(a.record.date || ''))
      .filter((row) => {
        if (auditFilterUnit !== 'all' && row.unitId !== auditFilterUnit) return false;
        const st = row.record.auditStatus || 'unverified';
        if (auditFilterStatus !== 'all' && st !== auditFilterStatus) return false;
        return true;
      });
  }, [departmentDataMap, auditFilterUnit, auditFilterStatus]);

  const handleSetFinanceAuditStatus = (
    targetUnit: OrgUnitId,
    finId: number,
    nextAudit: 'unverified' | 'verified' | 'flagged'
  ) => {
    onUpdateDepartmentData(targetUnit, (prev) => ({
      ...prev,
      finances: (prev.finances || []).map((f) =>
        f.id === finId
          ? {
              ...f,
              auditStatus: nextAudit,
              auditedBy: 'የአጥቢያ ገለልተኛ ኦዲተር (አንቀጽ 37)',
              auditedAt: todayIso()
            }
          : f
      )
    }));
    notify(
      nextAudit === 'verified'
        ? t('የሂሳብ መዝገብ በኦዲተር ተረጋግጧል።', 'Finance entry verified by Auditor.')
        : nextAudit === 'flagged'
        ? t('በሂሳብ መዝገብ ላይ የኦዲት ማጣሪያ ምልክት ተደርጓል።', 'Finance entry flagged for review.')
        : t('የኦዲት ሁኔታ ወደ መጠባበቂያ ተመልሷል።', 'Audit status reset.')
    );
  };

  const adminAssets = departmentDataMap.admin_finance?.assetRecords || [];
  const handleToggleAssetAudit = (assetId: number, verified: boolean) => {
    onUpdateDepartmentData('admin_finance', (prev) => ({
      ...prev,
      assetRecords: (prev.assetRecords || []).map((a) =>
        a.id === assetId
          ? {
              ...a,
              auditVerified: verified,
              lastInventoriedDate: todayIso(),
              inventoryCommitteeVerifiedBy: 'የንብረት ቆጠራ ኮሚቴ እና ኦዲተር (25.1.5 / 37.1.2)'
            }
          : a
      )
    }));
    notify(t('የንብረት ቆጠራ እና የኦዲት ማረጋገጫ ተዘምኗል።', 'Asset inventory verification updated.'));
  };

  // Sene 30 Closing Form
  const [fcUnionPct, setFcUnionPct] = useState('10');
  const [fcRemittedPaid, setFcRemittedPaid] = useState('');
  const [fcAuditors, setFcAuditors] = useState('');
  const [fcInventoryComm, setFcInventoryComm] = useState('');
  const [fcOpinion, setFcOpinion] = useState<'clean' | 'qualified' | 'adverse'>('clean');
  const [fcFindings, setFcFindings] = useState('');
  const [fcSubmittedAssembly, setFcSubmittedAssembly] = useState(true);
  const [fcSubmittedUnion, setFcSubmittedUnion] = useState(false);

  const computedUnionShare = useMemo(
    () => Math.round(((rollup.totalIncome * (Number(fcUnionPct) || 0)) / 100) * 100) / 100,
    [rollup.totalIncome, fcUnionPct]
  );

  const handleSaveFiscalClosing = (e: React.FormEvent) => {
    e.preventDefault();
    const rec: AnnualFiscalClosingRecord = {
      id: generateUniqueId(),
      year: currentYear,
      closingDate: todayIso(),
      totalIncome: rollup.totalIncome,
      totalExpense: rollup.totalExpense,
      netBalance: rollup.netBalance,
      unionSharePercent: Number(fcUnionPct) || 0,
      unionShareAmount: computedUnionShare,
      remittancePaidAmount: Number(fcRemittedPaid) || 0,
      auditorNames: fcAuditors.trim() || 'ገለልተኛ ኦዲተሮች (አንቀጽ 37)',
      inventoryCommitteeNames: fcInventoryComm.trim() || 'የንብረት ቆጠራ ኮሚቴ (25.1.5)',
      assetCountVerified: adminAssets.filter((a) => a.auditVerified).length,
      auditOpinion: fcOpinion,
      auditFindingsNote: fcFindings.trim() || 'ዓመታዊ የሰኔ 30 የሂሳብና ንብረት መዝጊያ ተጠናቋል።',
      submittedToAssembly: fcSubmittedAssembly,
      submittedToUnion: fcSubmittedUnion,
      isYearLocked: true,
      closedAt: todayIso()
    };
    onUpdateGovernance((prev) => ({
      ...prev,
      fiscalClosings: [rec, ...(prev.fiscalClosings || [])]
    }));
    setFcFindings('');
    notify(t(`የ${currentYear} ዓ/ም የሰኔ 30 የኦዲትና የሂሳብ መዝጊያ ተፈጽሟል።`, `${currentYear} Fiscal closing recorded.`));
  };

  const sectionTabs: {
    id: GovernanceConsoleSection;
    label: string;
    badge?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'assembly_council',
      label: t('ጠቅላላ ጉባኤና የሐሙስ ስብሰባ (20–24)', 'Assembly & Council (20–24)'),
      badge: (governance.assemblyMeetings || []).length + (governance.councilSessions || []).length,
      icon: Landmark
    },
    {
      id: 'expense_auth',
      label: t('የሰብሳቢ የጋራ ፊርማ ወጪ (25.1.4)', 'Chair Expense Sign-Off (25.1.4)'),
      badge: (governance.disbursementAuthorizations || []).filter(
        (d) => d.status === 'pending_secretary' || d.status === 'pending_chair' || d.status === 'authorized'
      ).length,
      icon: Wallet
    },
    {
      id: 'pastoral_ordinances',
      label: t('ምክር፣ ሥርዓቶች እና የኅብረት መመሪያ', 'Pastoral, Ordinances & Union'),
      badge:
        (governance.pastoralCases || []).filter((c) => c.stage !== 'resolved').length +
        (governance.higherUnionDirectives || []).filter((d) => d.status !== 'completed').length,
      icon: HeartHandshake
    },
    {
      id: 'secretary_desk',
      label: t('ጽሕፈት ቤት፣ ማኅተምና ርክክብ (26)', 'Secretary, Seal & Handover (26)'),
      badge: (governance.correspondenceLogs || []).length + (governance.handoverRecords || []).length,
      icon: Stamp
    },
    {
      id: 'auditor_fiscal',
      label: t('ገለልተኛ ኦዲተር፣ ንብረትና ሰኔ 30 (37)', 'Auditor, Assets & June 30 (37)'),
      badge: rollup.unverifiedFinanceCount + rollup.unverifiedAssetsCount,
      icon: Scale
    }
  ];

  return (
    <div className="space-y-5 min-w-0 max-w-full">
      {/* Header & Section Switcher */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Gavel className="w-5 h-5 text-amber-700 shrink-0" />
              <span>
                {t(
                  'የመዋቅራዊ ስልጣንና የአንቀጽ 20–37 ተግባራዊ አፈጻጸም ማዕከል',
                  'Constitutional Governance & Execution Console (Art. 20–37)'
                )}
              </span>
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              {t(
                `ጠቅላላ ጉባኤ (${churchMembers.length} አባላት) · ድምፅ የሚሰጡ የሽማግሌዎች ጉባኤ (${votingStats.councilTotalCount} አባላት) · ያልተመረመረ ሂሳብ (${rollup.unverifiedFinanceCount})`,
                `General Assembly (${churchMembers.length} members) · Voting Elders Council (${votingStats.councilTotalCount}) · Unaudited entries (${rollup.unverifiedFinanceCount})`
              )}
            </p>
          </div>
          <div className="text-xs font-bold text-slate-700 tabular-nums bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 shrink-0">
            {t('የዓመቱ የተጣራ ቀሪ፦', 'Church Net Balance:')}{' '}
            <strong className={rollup.netBalance >= 0 ? 'text-emerald-800' : 'text-rose-700'}>
              {rollup.netBalance.toLocaleString()} {t('ብር', 'ETB')}
            </strong>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 print:hidden">
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-amber-300 border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums ${
                      active ? 'bg-amber-400/20 text-amber-200' : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {bannerMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{bannerMessage}</span>
        </div>
      )}

      {/* ==================== TAB 1: ASSEMBLY & ELDERS COUNCIL ==================== */}
      {section === 'assembly_council' && (
        <div className="space-y-5">
          {endorsedSubmissions.length > 0 && (
            <section className="bg-violet-50/70 border border-violet-200 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-extrabold text-violet-950 flex items-center gap-2">
                <Landmark className="w-4 h-4 text-violet-800 shrink-0" />
                <span>
                  {t(
                    `በሽማግሌዎች ጉባኤ ተመርተው ለጠቅላላ ጉባኤ ውሳኔ የቀረቡ ሰነዶች (${endorsedSubmissions.length})`,
                    `Items Endorsed by Elders for General Assembly Decision (${endorsedSubmissions.length})`
                  )}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {endorsedSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="bg-white border border-violet-200 rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 break-words leading-snug">{sub.title}</div>
                      <div className="text-[11px] text-slate-600 break-words leading-snug">
                        {sub.senderUnitName} · {sub.year} ዓ/ም
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setGaAgenda((prev) =>
                          prev ? `${prev}\n• ${sub.title} (${sub.senderUnitName})` : `• ${sub.title} (${sub.senderUnitName})`
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-violet-900 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      {t('ወደ አጀንዳ አስገባ', 'Add to Agenda')}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* General Assembly Runner (Articles 20 & 21) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-blue-900 shrink-0" />
                  <span>
                    {t(
                      'የአባላት ጠቅላላ ጉባኤ አስፈጻሚ (አንቀጽ 20 እና 21)',
                      'General Assembly Session Runner (Articles 20 & 21)'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t(
                    'በዓመት 2 ጊዜ (በየስድስት ወሩ) · የ15 ቀን የቅድሚያ ጥሪ (21.6) · ከ50%+1 በላይ ምልዓተ ጉባኤ (21.3) · ለኅብረቱ ሪፖርት (21.2)',
                    'Half-yearly cadence · 15-day prior notice (21.6) · >50% quorum (21.3) · Union reporting (21.2)'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold tabular-nums">
                <span
                  className={`px-2.5 py-1 rounded-lg border ${
                    liveGaCompliance.noticePeriodMet
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border-amber-200'
                  }`}
                >
                  {t(`የጥሪ ቀናት (21.6): ${liveGaCompliance.noticeDays} ቀን`, `Notice: ${liveGaCompliance.noticeDays}d`)}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-lg border ${
                    liveGaCompliance.quorumMet
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {t(
                    `ምልዓተ ጉባኤ (21.3): ${liveGaCompliance.quorumPct}% (${liveGaCompliance.quorumMet ? 'ተሟልቷል' : 'አልተሟላም'})`,
                    `Quorum: ${liveGaCompliance.quorumPct}%`
                  )}
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveAssemblySession} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የጉባኤው ዓይነት', 'Session Type')}</label>
                <select
                  value={gaType}
                  onChange={(e) => setGaType(e.target.value as 'half_yearly' | 'annual' | 'urgent')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                >
                  <option value="half_yearly">{t('መደበኛ የስድስት ወር ጉባኤ (21.1)', 'Half-Yearly Regular Assembly')}</option>
                  <option value="annual">{t('ዓመታዊ የበጀት/ምርጫ ጉባኤ (20.3 / 20.8)', 'Annual Budget & Election Assembly')}</option>
                  <option value="urgent">{t('አስቸኳይ ጠቅላላ ጉባኤ (21.5)', 'Urgent General Assembly')}</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">{t('የጉባኤው ርዕስ *', 'Session Title *')}</label>
                <input
                  type="text"
                  required
                  value={gaTitle}
                  onChange={(e) => setGaTitle(e.target.value)}
                  placeholder={t('ለምሳሌ፦ የ2019 1ኛ መንፈቅ ዓመት ጠቅላላ ጉባኤ', 'e.g., 2019 Half-Year General Assembly')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ጥሪ የተላለፈበት ቀን (21.6)', 'Notice Date')}</label>
                <DualDateInput value={gaNoticeDate} onChange={setGaNoticeDate} />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ጉባኤው የተካሄደበት ቀን', 'Meeting Date')}</label>
                <DualDateInput value={gaMeetingDate} onChange={setGaMeetingDate} />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t(`የተገኙ አባላት (ከ${churchMembers.length})`, `Attendees (of ${churchMembers.length})`)}
                </label>
                <input
                  type="number"
                  min={0}
                  value={gaAttendeesCount}
                  onChange={(e) => setGaAttendeesCount(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl tabular-nums font-bold"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">{t('አጀንዳና የቀረቡ ጉዳዮች', 'Agenda Items')}</label>
                <textarea
                  rows={2}
                  value={gaAgenda}
                  onChange={(e) => setGaAgenda(e.target.value)}
                  placeholder={t('የዕቅድ፣ የበጀት፣ የኦዲት ወይም የምርጫ አጀንዳ...', 'Plan, budget, audit or election agenda...')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ሰብሳቢ / ጸሐፊ', 'Chair / Secretary')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={gaChairedBy}
                    onChange={(e) => setGaChairedBy(e.target.value)}
                    placeholder={t('ሰብሳቢ', 'Chair')}
                    className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    value={gaRecordedBy}
                    onChange={(e) => setGaRecordedBy(e.target.value)}
                    placeholder={t('ጸሐፊ', 'Secretary')}
                    className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">{t('የጸደቁ ውሳኔዎች (Resolutions)', 'Resolutions Passed')}</label>
                <textarea
                  rows={2}
                  value={gaResolutions}
                  onChange={(e) => setGaResolutions(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የጸደቁ ምርጫዎች / አገልጋዮች (20.8)', 'Ratified Elections')}</label>
                <input
                  type="text"
                  value={gaElectionsRatified}
                  onChange={(e) => setGaElectionsRatified(e.target.value)}
                  placeholder={t('ካለ ይጻፉ...', 'Optional...')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
                />
              </div>

              <div className="md:col-span-3 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('የጠቅላላ ጉባኤ ውሳኔ መዝግብ', 'Record Assembly Session')}</span>
                </button>
              </div>
            </form>

            {(governance.assemblyMeetings || []).length > 0 && (
              <div className="space-y-2.5 pt-3 border-t border-slate-200">
                {(governance.assemblyMeetings || []).map((gm) => (
                  <div key={gm.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-slate-900">{gm.title}</span>
                        <span className="text-slate-500 ml-2 tabular-nums">
                          · {gm.attendeesCount}/{gm.totalEligibleMembers} ({gm.quorumPct}%) · የጥሪ {gm.noticeDaysNotice} ቀን
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <DualDateBadge value={gm.meetingDate} mode="inline" />
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateGovernance((prev) => ({
                              ...prev,
                              assemblyMeetings: prev.assemblyMeetings.map((x) =>
                                x.id === gm.id
                                  ? {
                                      ...x,
                                      reportedToUnion: !x.reportedToUnion,
                                      reportedToUnionDate: !x.reportedToUnion ? todayIso() : undefined
                                    }
                                  : x
                              )
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border cursor-pointer ${
                            gm.reportedToUnion
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {gm.reportedToUnion
                            ? t('✓ ለኅብረቱ ተልኳል (21.2)', '✓ Reported to Union')
                            : t('ለኅብረቱ ሪፖርት አድርግ (21.2)', 'Mark Union Reported')}
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{gm.resolutions}</p>
                    {gm.electionsRatified && (
                      <div className="text-[11px] font-bold text-indigo-900">
                        {t('የጸደቁ ምርጫዎች (20.8)፦', 'Ratified Elections:')} {gm.electionsRatified}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Elders Thursday Session Runner (Articles 22 & 24) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {t(
                      'የሽማግሌዎች ጉባኤ ሳምንታዊ (ሐሙስ) ስብሰባ እና የውሳኔ መዝገብ (አንቀጽ 24)',
                      'Elders Council Thursday Meeting & Decision Runner (Art. 24)'
                    )}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t(
                    'ከ50% በላይ ምልዓተ ጉባኤ (24.1.2) · በስምምነት -> በጸሎት ማሳደር -> በድምፅ + የሰብሳቢ ወሳኝ ድምፅ (24.1.3) · የሁለንተናዊ ተወካይ ያለ ድምፅ (24.2)',
                    '>50% quorum · Consensus -> Prayer deferral -> Vote + Chair tie-breaker · Holistic rep non-voting (24.2)'
                  )}
                </p>
              </div>
              <div className="text-[11px] font-extrabold tabular-nums">
                <span
                  className={`px-2.5 py-1 rounded-lg border ${
                    emQuorumMet
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {t(
                    `ምልዓተ ጉባኤ፦ ${emSelectedNames.length} / ${votingStats.councilTotalCount} (${emQuorumMet ? 'ተሟልቷል' : 'አልተሟላም'})`,
                    `Quorum: ${emSelectedNames.length}/${votingStats.councilTotalCount}`
                  )}
                </span>
              </div>
            </div>

            {votingStats.excludedHolisticRepCount > 0 && (
              <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-950">
                {t(
                  `አንቀጽ 24.2 ተፈጻሚ ሆኗል፦ ${votingStats.nonVotingNames.join('፣ ')} (የሁለንተናዊ ማሕበረሰብ አገልግሎት ተወካይ) ያለ ድምፅ ስለሚሳተፉ ከድምፅ ቆጠራ ተለይተዋል።`,
                  `Art. 24.2 applied: ${votingStats.nonVotingNames.join(', ')} attend without vote.`
                )}
              </div>
            )}

            <form onSubmit={handleSaveEldersSession} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የስብሰባ ቀን', 'Meeting Date')}</label>
                  <DualDateInput value={emDate} onChange={setEmDate} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የስብሰባ ዓይነት', 'Meeting Type')}</label>
                  <select
                    value={emType}
                    onChange={(e) => setEmType(e.target.value as 'thursday_weekly' | 'urgent')}
                    className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="thursday_weekly">{t('መደበኛ የሐሙስ ምሽት ስብሰባ (24.1.1)', 'Weekly Thursday Meeting')}</option>
                    <option value="urgent">{t('በሰብሳቢ ጥሪ የተደረገ አስቸኳይ ስብሰባ (24.1.1)', 'Urgent Council Session')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የውሳኔ አሰጣጥ (24.1.3)', 'Decision Method')}</label>
                  <select
                    value={emDecisionMethod}
                    onChange={(e) =>
                      setEmDecisionMethod(
                        e.target.value as 'consensus' | 'prayer_deferral' | 'majority_vote'
                      )
                    }
                    className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="consensus">{t('1. በሙሉ ስምምነት (Consensus)', '1. Consensus')}</option>
                    <option value="prayer_deferral">{t('2. በጸሎት ለቀጣይ ስብሰባ ማሳደር', '2. Defer for Prayer')}</option>
                    <option value="majority_vote">{t('3. በድምፅ ብልጫ (Majority Vote)', '3. Majority Vote')}</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold text-slate-700">
                    {t('የተገኙ ድምፅ ሰጪ የጉባኤ አባላት', 'Present Voting Council Members')}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEmSelectedNames(votingStats.votingRosterNames)}
                      className="text-[11px] font-bold text-blue-800 hover:underline cursor-pointer"
                    >
                      {t('ሁሉንም ምረጥ', 'Select All')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmSelectedNames([])}
                      className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                    >
                      {t('አጽዳ', 'Clear')}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {votingStats.votingRosterNames.map((name) => {
                    const checked = emSelectedNames.includes(name);
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => toggleEmAttendee(name)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          checked
                            ? 'bg-slate-900 text-amber-300 border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {emDecisionMethod === 'majority_vote' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('የደገፉ', 'For')}</label>
                    <input
                      type="number"
                      min={0}
                      value={emVotesFor}
                      onChange={(e) => setEmVotesFor(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('የተቃወሙ', 'Against')}</label>
                    <input
                      type="number"
                      min={0}
                      value={emVotesAgainst}
                      onChange={(e) => setEmVotesAgainst(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t('ድምጸ ተዓቅቦ', 'Abstain')}</label>
                    <input
                      type="number"
                      min={0}
                      value={emAbstentions}
                      onChange={(e) => setEmAbstentions(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg tabular-nums"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="inline-flex items-center gap-1.5 font-bold text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={emChairTieBreaker}
                        onChange={(e) => setEmChairTieBreaker(e.target.checked)}
                      />
                      <span>{t('የሰብሳቢ ወሳኝ ድምፅ (24.1.3)', 'Chair Tie-Breaker')}</span>
                    </label>
                  </div>
                  {emChairTieBreaker && (
                    <div className="col-span-2 sm:col-span-4">
                      <input
                        type="text"
                        value={emTieBreakerDecision}
                        onChange={(e) => setEmTieBreakerDecision(e.target.value)}
                        placeholder={t('የሰብሳቢ ወሳኝ ድምፅ ማብራሪያ...', 'Chair tie-breaker rationale...')}
                        className="w-full px-3 py-1.5 border border-amber-300 rounded-lg bg-white"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('አጀንዳ *', 'Agenda *')}</label>
                  <input
                    type="text"
                    required
                    value={emAgenda}
                    onChange={(e) => setEmAgenda(e.target.value)}
                    className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('የተወሰነ ውሳኔ / መመሪያ *', 'Decision *')}</label>
                  <input
                    type="text"
                    required
                    value={emDecisions}
                    onChange={(e) => setEmDecisions(e.target.value)}
                    className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t('ፈጻሚ ዘርፍ', 'Assigned Sector')}</label>
                  <select
                    value={emAssignedUnit}
                    onChange={(e) => setEmAssignedUnit(e.target.value as OrgUnitId | 'all')}
                    className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="all">{t('ሁሉም ዘርፎች', 'All Sectors')}</option>
                    {CHURCH_ORG_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-600 text-white font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('የሐሙስ ቃለ ጉባኤ አስቀምጥ', 'Save Elders Minutes')}</span>
                </button>
              </div>
            </form>

            {(governance.councilSessions || []).length > 0 && (
              <div className="overflow-x-auto pt-2 border-t border-slate-200">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-2 px-3 text-left">{t('ቀን', 'Date')}</th>
                      <th className="py-2 px-3 text-left">{t('አጀንዳና ውሳኔ', 'Agenda & Decision')}</th>
                      <th className="py-2 px-3 text-center">{t('ምልዓተ ጉባኤ', 'Quorum')}</th>
                      <th className="py-2 px-3 text-left">{t('የውሳኔ ዘዴ', 'Method')}</th>
                      <th className="py-2 px-3 text-left">{t('ፈጻሚ', 'Assigned')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(governance.councilSessions || []).map((cs) => (
                      <tr key={cs.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <DualDateBadge value={cs.meetingDate} mode="stacked" />
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-extrabold text-slate-900">{cs.agendaSummary}</div>
                          <div className="text-slate-600 mt-0.5">{cs.decisions}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums font-bold">
                          {cs.attendeeCount}/{cs.councilTotalCount} ({cs.quorumMet ? '✓' : '!'})
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-700">
                          {cs.decisionMethod === 'consensus'
                            ? t('በስምምነት', 'Consensus')
                            : cs.decisionMethod === 'prayer_deferral'
                            ? t('በጸሎት ተላለፈ', 'Prayer Deferral')
                            : t('በድምፅ ብልጫ', 'Majority Vote')}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-800">
                          {cs.assignedUnitId && cs.assignedUnitId !== 'all'
                            ? getOrgUnitById(cs.assignedUnitId)?.name || cs.assignedUnitId
                            : t('ሁሉም', 'All')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: EXPENSE AUTHORIZATION (ART 25.1.4 & 36) ==================== */}
      {section === 'expense_auth' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                {t(
                  'የሰብሳቢ የጋራ ፊርማ ወጪ ፈቃድ እና ፋይናንስ ትስስር (አንቀጽ 25.1.4 እና 36)',
                  'Chair Joint-Signatory Expense Authorization & Ledger Control (Art. 25.1.4 & 36)'
                )}
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t(
                'ከተፈቀደ በጀት ውጪ ያሉ ወይም የጋራ ፊርማ የሚጠይቁ ወጪዎች በጸሐፊ ተዘጋጅተው በሰብሳቢው ከጸደቁ በኋላ በቀጥታ ወደ ፋይናንስ መዝገብ ይገባሉ።',
                'Requests pass Secretary verification (Art. 26) -> Chair joint signature (25.1.4) -> direct posting to Ledger.'
              )}
            </p>
          </div>

          <form onSubmit={handleCreateExpenseAuth} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t('ጠያቂ ዘርፍ / ክፍል', 'Requesting Sector')}</label>
              <select
                value={exRequestingUnit}
                onChange={(e) => setExRequestingUnit(e.target.value as OrgUnitId)}
                className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold bg-white"
              >
                {CHURCH_ORG_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t('የወጪ ምድብ', 'Expense Category')}</label>
              <input
                type="text"
                value={exCategory}
                onChange={(e) => setExCategory(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-semibold bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t('መጠን (ብር) *', 'Amount (ETB) *')}</label>
              <input
                type="number"
                required
                min={1}
                step="any"
                value={exAmount}
                onChange={(e) => setExAmount(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-extrabold tabular-nums bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">{t('የወጪው ዓላማ / ዝርዝር *', 'Purpose / Description *')}</label>
              <input
                type="text"
                required
                value={exDescription}
                onChange={(e) => setExDescription(e.target.value)}
                placeholder={t('ዝርዝር ምክንያቱን ይጻፉ...', 'Enter purpose...')}
                className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">{t('የበጀት ምንጭ / ጠያቂ', 'Budget Source / Requester')}</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={exBudgetSource}
                  onChange={(e) => setExBudgetSource(e.target.value)}
                  className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                />
                <input
                  type="text"
                  value={exRequestedBy}
                  onChange={(e) => setExRequestedBy(e.target.value)}
                  placeholder={t('ጠያቂ ስም', 'Requester')}
                  className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">{t('የጋራ ፊርማ ሰጪዎች (25.1.4 / 36)', 'Joint Signatories')}</label>
              <input
                type="text"
                value={exJointSignatories}
                onChange={(e) => setExJointSignatories(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
              />
            </div>
            <div className="flex items-end justify-end">
              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('የወጪ ፈቃድ ጥያቄ ላክ', 'Submit Expense Request')}</span>
              </button>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-3 text-left">{t('ቀን', 'Date')}</th>
                  <th className="py-2.5 px-3 text-left">{t('ክፍልና ዝርዝር', 'Unit & Description')}</th>
                  <th className="py-2.5 px-3 text-right">{t('መጠን (ብር)', 'Amount')}</th>
                  <th className="py-2.5 px-3 text-left">{t('ደረጃ', 'Status')}</th>
                  <th className="py-2.5 px-3 text-right">{t('ውሳኔ / ተግባር', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(governance.disbursementAuthorizations || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-semibold">
                      {t('ገና የወጪ ፈቃድ ጥያቄ አልተመዘገበም።', 'No expense authorization requests yet.')}
                    </td>
                  </tr>
                ) : (
                  (governance.disbursementAuthorizations || []).map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <DualDateBadge value={rec.requestDate} mode="stacked" />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-extrabold text-slate-900">{rec.description}</div>
                        <div className="text-[11px] text-slate-500">
                          {rec.requestingUnitName} · {rec.category} · {rec.requestedBy}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-rose-800 tabular-nums">
                        {rec.amount.toLocaleString()} {t('ብር', 'ETB')}
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {rec.status === 'pending_secretary' && (
                          <span className="text-amber-800">{t('ጸሐፊ ማረጋገጫ ይጠብቃል (26)', 'Pending Secretary')}</span>
                        )}
                        {rec.status === 'pending_chair' && (
                          <span className="text-blue-900">{t('የሰብሳቢ ፊርማ ይጠብቃል (25.1.4)', 'Pending Chair Signature')}</span>
                        )}
                        {rec.status === 'authorized' && (
                          <span className="text-emerald-800">{t('በሰብሳቢ ተፈቅዷል — ለመዝገብ ዝግጁ', 'Authorized — Ready to Post')}</span>
                        )}
                        {rec.status === 'disbursed' && (
                          <span className="text-teal-800">{t('✓ ወደ ፋይናንስ መዝገብ ገብቷል', '✓ Posted to Ledger')}</span>
                        )}
                        {rec.status === 'rejected' && (
                          <span className="text-rose-700">{t('ውድቅ ተደርጓል', 'Rejected')}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {rec.status === 'pending_secretary' && (
                            <button
                              type="button"
                              onClick={() => handleSecretaryVerifyExpense(rec.id)}
                              className="px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {t('ጸሐፊ አረጋግጥ (26)', 'Secretary Verify')}
                            </button>
                          )}
                          {rec.status === 'pending_chair' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleChairDecideExpense(rec.id, true)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {t('ሰብሳቢ ፍቀድ (25.1.4)', 'Chair Approve')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleChairDecideExpense(rec.id, false)}
                                className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {t('ውድቅ', 'Reject')}
                              </button>
                            </>
                          )}
                          {rec.status === 'authorized' && (
                            <button
                              type="button"
                              onClick={() => handlePostAuthorizedExpenseToFinance(rec)}
                              className="px-2.5 py-1 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {t('ወደ ፋይናንስ መዝገብ አስገባ', 'Post to Finance Ledger')}
                            </button>
                          )}
                          {confirmDeleteKey === `exp-${rec.id}` ? (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateGovernance((prev) => ({
                                  ...prev,
                                  disbursementAuthorizations: prev.disbursementAuthorizations.filter(
                                    (x) => x.id !== rec.id
                                  )
                                }));
                                setConfirmDeleteKey(null);
                              }}
                              className="px-2 py-1 rounded bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {t('አጥፋ', 'Confirm')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`exp-${rec.id}`)}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                              title={t('ሰርዝ', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 3: PASTORAL, ORDINANCES & UNION DIRECTIVES ==================== */}
      {section === 'pastoral_ordinances' && (
        <div className="space-y-5">
          {/* Pastoral Discipline & Counseling (20.10-11, 23.1.17) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div>
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" />
                <span>
                  {t(
                    'የምክር፣ የዕርቅ እና የዲሲፕሊን ክትትል (አንቀጽ 20.10–20.11 & 23.1.17)',
                    'Pastoral Counseling, Conflict & Discipline Escalation (Art. 20.10–11)'
                  )}
                </span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {t(
                  'ከምክርና ጸሎት -> ተግሣጽ -> የሽማግሌዎች ጉባኤ -> ጠቅላላ ጉባኤ ስንብት (20.11) -> ለበላይ ኅብረት ሪፖርት (20.12)',
                  'Counseling -> Rebuke -> Council Review -> Assembly Dismissal (20.11) -> Higher Union (20.12)'
                )}
              </p>
            </div>

            <form onSubmit={handleSavePastoralCase} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ጉዳዩ የሚመለከተው አካል/ስም *', 'Subject Name *')}</label>
                <input
                  type="text"
                  required
                  value={pcSubject}
                  onChange={(e) => setPcSubject(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የጉዳዩ ዓይነት', 'Case Category')}</label>
                <select
                  value={pcIssueType}
                  onChange={(e) => setPcIssueType(e.target.value as PastoralDisciplineRecord['issueType'])}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold"
                >
                  <option value="conflict_resolution">{t('የዕርቅና የግጭት አፈታት (23.1.17)', 'Conflict Resolution')}</option>
                  <option value="doctrine_conduct">{t('የእምነት / የሥነ ምግባር ክትትል (20.10)', 'Doctrine & Conduct')}</option>
                  <option value="family_pastoral">{t('የቤተሰብ ምክርና ጸሎት', 'Family Pastoral Care')}</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ቻፕል / መካሪዎች', 'Chapel / Counselors')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={pcChapel}
                    onChange={(e) => setPcChapel(e.target.value)}
                    className="w-full px-2 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">{t('ዋናው', 'Main')}</option>
                    {chapelList.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={pcCounselors}
                    onChange={(e) => setPcCounselors(e.target.value)}
                    placeholder={t('መካሪዎች', 'Counselors')}
                    className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">{t('ሚስጥራዊ ማጠቃለያ *', 'Confidential Summary *')}</label>
                <input
                  type="text"
                  required
                  value={pcSummary}
                  onChange={(e) => setPcSummary(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                />
              </div>
              <div className="flex items-end gap-2">
                <input
                  type="text"
                  value={pcSteps}
                  onChange={(e) => setPcSteps(e.target.value)}
                  placeholder={t('የተወሰደ እርምጃ...', 'Action steps...')}
                  className="flex-1 px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-rose-800 hover:bg-rose-700 text-white font-bold cursor-pointer shrink-0"
                >
                  {t('መዝግብ', 'Log')}
                </button>
              </div>
            </form>

            {(governance.pastoralCases || []).length > 0 && (
              <div className="space-y-2">
                {(governance.pastoralCases || []).map((c) => {
                  const st = PASTORAL_STAGE_LABELS[c.stage];
                  return (
                    <div key={c.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-extrabold text-slate-900">{c.subjectName}</span>
                          <span className="text-slate-500 ml-2">
                            {c.chapel || 'ዋናው'} · {c.counselorNames} · <DualDateBadge value={c.openedDate} mode="inline" />
                          </span>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold ${st.cls}`}>
                          {t(st.am, st.en)}
                        </span>
                      </div>
                      <p className="text-slate-700">{c.confidentialSummary} — {c.actionSteps}</p>
                      <div className="flex flex-wrap gap-1.5 print:hidden">
                        {(
                          [
                            'counseling',
                            'rebuke',
                            'council_review',
                            'assembly_dismissal',
                            'union_escalated',
                            'resolved'
                          ] as PastoralDisciplineRecord['stage'][]
                        ).map((nextStage) => (
                          <button
                            key={nextStage}
                            type="button"
                            disabled={c.stage === nextStage}
                            onClick={() => handleAdvancePastoralStage(c.id, nextStage)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                              c.stage === nextStage
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {PASTORAL_STAGE_LABELS[nextStage].am}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Ordinances Ledger (23.1.16) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div>
              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                <BookCheck className="w-4 h-4 text-indigo-700 shrink-0" />
                <span>
                  {t(
                    'የቤተ ክርስቲያን ሥርዓቶች አፈጻጸም መዝገብ (አንቀጽ 23.1.16)',
                    'Church Ordinances Execution Log (Art. 23.1.16)'
                  )}
                </span>
              </h4>
            </div>
            <form onSubmit={handleSaveOrdinance} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የሥርዓቱ ዓይነት', 'Ordinance')}</label>
                <select
                  value={ordType}
                  onChange={(e) => setOrdType(e.target.value as OrdinanceExecutionRecord['ordinanceType'])}
                  className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                >
                  {(Object.keys(ORDINANCE_LABELS) as OrdinanceExecutionRecord['ordinanceType'][]).map((k) => (
                    <option key={k} value={k}>
                      {ORDINANCE_LABELS[k].am}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ቀን', 'Date')}</label>
                <DualDateInput value={ordDate} onChange={setOrdDate} />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ቦታ / ቻፕል', 'Chapel')}</label>
                <input
                  type="text"
                  value={ordChapel}
                  onChange={(e) => setOrdChapel(e.target.value)}
                  className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('አገልጋዮች *', 'Ministers *')}</label>
                <input
                  type="text"
                  required
                  value={ordMinisters}
                  onChange={(e) => setOrdMinisters(e.target.value)}
                  placeholder={t('መጋቢ / ሽማግሌዎች...', 'Ministers...')}
                  className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('ተሳታፊ ብዛት', 'Participants')}</label>
                <input
                  type="number"
                  min={0}
                  value={ordCount}
                  onChange={(e) => setOrdCount(e.target.value)}
                  className="w-full px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl tabular-nums font-bold"
                />
              </div>
              <div className="flex flex-col justify-end gap-1.5">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ordSyncActivity}
                    onChange={(e) => setOrdSyncActivity(e.target.checked)}
                  />
                  <span>{t('ወደ መንፈሳዊ ዘርፍ ተግባር አስገባ', 'Sync to Spiritual Activities')}</span>
                </label>
                <button
                  type="submit"
                  className="w-full px-3 py-2 rounded-xl bg-indigo-800 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                >
                  {t('ሥርዓት መዝግብ', 'Log Ordinance')}
                </button>
              </div>
            </form>

            {(governance.ordinanceLogs || []).length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-2 px-3 text-left">{t('ቀን', 'Date')}</th>
                      <th className="py-2 px-3 text-left">{t('ሥርዓት', 'Ordinance')}</th>
                      <th className="py-2 px-3 text-left">{t('ቦታ / ቻፕል', 'Chapel')}</th>
                      <th className="py-2 px-3 text-left">{t('አገልጋዮች', 'Officiating')}</th>
                      <th className="py-2 px-3 text-right">{t('ብዛት', 'Count')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(governance.ordinanceLogs || []).map((ol) => (
                      <tr key={ol.id}>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <DualDateBadge value={ol.date} mode="inline" />
                        </td>
                        <td className="py-2 px-3 font-extrabold text-slate-900">
                          {ORDINANCE_LABELS[ol.ordinanceType].am}
                        </td>
                        <td className="py-2 px-3 text-slate-700">{ol.chapel}</td>
                        <td className="py-2 px-3 text-slate-700">{ol.officiatingMinisters}</td>
                        <td className="py-2 px-3 text-right font-extrabold tabular-nums">{ol.participantCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Higher Union Directives Execution Tracker */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-700 shrink-0" />
              <span>
                {t(
                  'የበላይ አካል / ኅብረት እና የውጭ አካላት መመሪያዎች አፈጻጸም (20.12–13, 25.1.7, 26.1.7)',
                  'Higher-Union & External Directives Execution Tracker'
                )}
              </span>
            </h4>
            <form onSubmit={handleSaveDirective} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
              <select
                value={dirSource}
                onChange={(e) => setDirSource(e.target.value as HigherUnionDirectiveRecord['sourceBody'])}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              >
                <option value="union">{t('አጥቢያው ያለበት ኅብረት', 'Local Union')}</option>
                <option value="zone">{t('ቀጣና / ዞን ጽ/ቤት', 'Zone Office')}</option>
                <option value="national">{t('ብሔራዊ ቃለ ሕይወት', 'National EKHC')}</option>
                <option value="government_ngo">{t('መንግሥታዊ / በጎ አድራጎት', 'Gov / NGO Partner')}</option>
              </select>
              <input
                type="text"
                required
                value={dirTitle}
                onChange={(e) => setDirTitle(e.target.value)}
                placeholder={t('የመመሪያው / የሥራው ርዕስ *', 'Directive title *')}
                className="sm:col-span-2 px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              />
              <div className="flex gap-2">
                <select
                  value={dirAssignedUnit}
                  onChange={(e) => setDirAssignedUnit(e.target.value as OrgUnitId)}
                  className="flex-1 px-2.5 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
                >
                  {CHURCH_ORG_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-sky-800 hover:bg-sky-700 text-white font-bold cursor-pointer shrink-0"
                >
                  {t('ጨምር', 'Add')}
                </button>
              </div>
            </form>

            {(governance.higherUnionDirectives || []).length > 0 && (
              <div className="space-y-2">
                {(governance.higherUnionDirectives || []).map((dir) => (
                  <div key={dir.id} className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-slate-900">{dir.directiveTitle}</span>
                      <span className="text-slate-500 ml-2">
                        · {getOrgUnitById(dir.assignedUnitId)?.name || dir.assignedUnitId} · {dir.articleRef || '25.1.7'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['pending', 'in_progress', 'completed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            onUpdateGovernance((prev) => ({
                              ...prev,
                              higherUnionDirectives: prev.higherUnionDirectives.map((d) =>
                                d.id === dir.id
                                  ? {
                                      ...d,
                                      status: st,
                                      reportedBackDate: st === 'completed' ? todayIso() : d.reportedBackDate
                                    }
                                  : d
                              )
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            dir.status === st
                              ? st === 'completed'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {st === 'pending'
                            ? t('ያልተጀመረ', 'Pending')
                            : st === 'in_progress'
                            ? t('በሂደት', 'In Progress')
                            : t('✓ ተፈጽሟል', '✓ Completed')}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 4: SECRETARY, SEAL & HANDOVERS (ART 26 & 37.1.5) ==================== */}
      {section === 'secretary_desk' && (
        <div className="space-y-5">
          {/* Correspondence & Church Seal Log (26.1.6 & 26.1.9) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-900 shrink-0" />
              <span>
                {t(
                  'የጽሕፈት ቤት ገቢና ወጪ ደብዳቤዎች እና የማኅተም መቆጣጠሪያ (አንቀጽ 26.1.6 & 26.1.9)',
                  'Secretary Correspondence & Church Seal Custody Log (Art. 26.1.6 & 26.1.9)'
                )}
              </span>
            </h4>
            <form onSubmit={handleSaveCorrespondence} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              <select
                value={corDirection}
                onChange={(e) => setCorDirection(e.target.value as 'incoming' | 'outgoing')}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              >
                <option value="incoming">{t('ገቢ ደብዳቤ', 'Incoming')}</option>
                <option value="outgoing">{t('ወጪ ደብዳቤ', 'Outgoing')}</option>
              </select>
              <input
                type="text"
                value={corRefNo}
                onChange={(e) => setCorRefNo(e.target.value)}
                placeholder={t('ቁጥር (Ref No)', 'Ref No')}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-mono"
              />
              <input
                type="text"
                required
                value={corParty}
                onChange={(e) => setCorParty(e.target.value)}
                placeholder={t('ላኪ / ተቀባይ አካል *', 'From / To Party *')}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              />
              <input
                type="text"
                required
                value={corSubject}
                onChange={(e) => setCorSubject(e.target.value)}
                placeholder={t('ጉዳዩ / ርዕስ *', 'Subject *')}
                className="sm:col-span-2 px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              />
              <select
                value={corRoutedUnit}
                onChange={(e) => setCorRoutedUnit(e.target.value as OrgUnitId)}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              >
                {CHURCH_ORG_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <div className="sm:col-span-2">
                <DualDateInput value={corDate} onChange={setCorDate} />
              </div>
              <input
                type="text"
                value={corCustodian}
                onChange={(e) => setCorCustodian(e.target.value)}
                placeholder={t('አስተናጋጅ ጸሐፊ / ማኅተም ያዥ', 'Handled By / Seal Custodian')}
                className="sm:col-span-2 px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
              />
              <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={corSealUsed}
                  onChange={(e) => setCorSealUsed(e.target.checked)}
                />
                <span>{t('የቤተ ክርስቲያን ማኅተም ተደርጓል (26.1.9)', 'Church Seal Affixed')}</span>
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold cursor-pointer"
              >
                {t('ደብዳቤ መዝግብ', 'Save Log')}
              </button>
            </form>

            {(governance.correspondenceLogs || []).length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-2 px-3 text-left">{t('ቁጥር', 'Ref')}</th>
                      <th className="py-2 px-3 text-left">{t('ቀን', 'Date')}</th>
                      <th className="py-2 px-3 text-left">{t('ገቢ/ወጪ & አካል', 'Party')}</th>
                      <th className="py-2 px-3 text-left">{t('ጉዳይ', 'Subject')}</th>
                      <th className="py-2 px-3 text-left">{t('የተመራበት ክፍል', 'Routed Unit')}</th>
                      <th className="py-2 px-3 text-center">{t('ማኅተም', 'Seal')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(governance.correspondenceLogs || []).map((cl) => (
                      <tr key={cl.id}>
                        <td className="py-2 px-3 font-mono font-bold">{cl.refNo}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <DualDateBadge value={cl.date} mode="inline" />
                        </td>
                        <td className="py-2 px-3">
                          <span className="font-extrabold text-slate-900">
                            [{cl.direction === 'incoming' ? t('ገቢ', 'IN') : t('ወጪ', 'OUT')}] {cl.partyName}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-700">{cl.subject}</td>
                        <td className="py-2 px-3 font-semibold text-slate-700">
                          {cl.routedToUnitId ? getOrgUnitById(cl.routedToUnitId)?.name || cl.routedToUnitId : '—'}
                        </td>
                        <td className="py-2 px-3 text-center font-bold">
                          {cl.sealUsed ? '✓ ማኅተም' : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Election Handover & Seal Transfer Certificates (26.1.9 & 37.1.5) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                {t(
                  'የምርጫ ጊዜ ንብረት፣ ገንዘብ፣ ሰነድና ማኅተም ርክክብ መዝገብ (አንቀጽ 26.1.9 & 37.1.5)',
                  'Leadership Election Handover & Seal Transfer Register (Art. 26.1.9 & 37.1.5)'
                )}
              </span>
            </h4>
            <form onSubmit={handleSaveHandover} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <select
                value={hoUnitId}
                onChange={(e) => setHoUnitId(e.target.value as OrgUnitId)}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              >
                {CHURCH_ORG_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={hoOutgoing}
                onChange={(e) => setHoOutgoing(e.target.value)}
                placeholder={t('አስረካቢ መሪ *', 'Outgoing Leader *')}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              />
              <input
                type="text"
                required
                value={hoIncoming}
                onChange={(e) => setHoIncoming(e.target.value)}
                placeholder={t('ተረካቢ መሪ *', 'Incoming Leader *')}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl font-bold"
              />
              <input
                type="text"
                value={hoAuditors}
                onChange={(e) => setHoAuditors(e.target.value)}
                placeholder={t('ታዛቢ ኦዲተር / ጸሐፊ', 'Auditor Witness')}
                className="px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
              />
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የተረከበ ገንዘብ (ብር)', 'Verified Cash (ETB)')}</label>
                <input
                  type="number"
                  min={0}
                  value={hoCash}
                  onChange={(e) => setHoCash(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl tabular-nums font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የተቆጠሩ ንብረቶች ብዛት', 'Assets Count Verified')}</label>
                <input
                  type="number"
                  min={0}
                  value={hoAssetsCount}
                  onChange={(e) => setHoAssetsCount(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl tabular-nums font-bold"
                />
              </div>
              <div className="flex flex-col justify-end">
                <input
                  type="text"
                  value={hoDocsSummary}
                  onChange={(e) => setHoDocsSummary(e.target.value)}
                  placeholder={t('የተረከቡ ሰነዶችና ማህደር', 'Documents & Files')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex items-end justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer pb-2">
                  <input
                    type="checkbox"
                    checked={hoSealTransferred}
                    onChange={(e) => setHoSealTransferred(e.target.checked)}
                  />
                  <span>{t('ማኅተም ተረክቧል', 'Seal Transferred')}</span>
                </label>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold cursor-pointer shrink-0"
                >
                  {t('ርክክብ አጽድቅ', 'Record Handover')}
                </button>
              </div>
            </form>

            {(governance.handoverRecords || []).length > 0 && (
              <div className="space-y-2">
                {(governance.handoverRecords || []).map((hr) => (
                  <div key={hr.id} className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-slate-900">
                        {hr.unitName}: {hr.outgoingLeader} → {hr.incomingLeader}
                      </span>
                      <span className="text-slate-600 ml-2 tabular-nums">
                        · ገንዘብ: {hr.cashVerifiedAmount.toLocaleString()} ብር · ንብረት: {hr.assetsVerifiedCount} · ማኅተም: {hr.sealTransferred ? '✓' : '—'}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-600">
                      {t('ታዛቢ፦', 'Witness:')} {hr.auditorWitnessNames} · <DualDateBadge value={hr.handoverDate} mode="inline" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 5: INDEPENDENT AUDITOR & SENE 30 CLOSING (ART 37) ==================== */}
      {section === 'auditor_fiscal' && (
        <div className="space-y-5">
          {/* Live Church Audit Totals */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-500">{t('ጠቅላላ ገቢ (ሁሉም ዘርፎች)', 'Total Church Income')}</div>
              <div className="text-lg sm:text-xl font-extrabold text-emerald-800 tabular-nums mt-1">
                {rollup.totalIncome.toLocaleString()} {t('ብር', 'ETB')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-500">{t('ጠቅላላ ወጪ (ሁሉም ዘርፎች)', 'Total Church Expense')}</div>
              <div className="text-lg sm:text-xl font-extrabold text-rose-700 tabular-nums mt-1">
                {rollup.totalExpense.toLocaleString()} {t('ብር', 'ETB')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-500">{t('የሂሳብ ኦዲት ሁኔታ (37.1.1)', 'Ledger Audit Status')}</div>
              <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-1">
                {t(
                  `${rollup.verifiedFinanceCount} ተረጋግጠዋል · ${rollup.unverifiedFinanceCount} ይጠብቃሉ · ${rollup.flaggedFinanceCount} ምልክት`,
                  `${rollup.verifiedFinanceCount} Verified · ${rollup.unverifiedFinanceCount} Pending · ${rollup.flaggedFinanceCount} Flagged`
                )}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-500">{t('የንብረት ቆጠራ ኦዲት (37.1.2)', 'Asset Audit Status')}</div>
              <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-1">
                {t(
                  `${rollup.totalAssetsCount} ንብረቶች (${rollup.unverifiedAssetsCount} ያልተረጋገጡ)`,
                  `${rollup.totalAssetsCount} Assets (${rollup.unverifiedAssetsCount} Unverified)`
                )}
              </div>
            </div>
          </section>

          {/* Per-Record Finance Audit Desk (37.1.1) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{t('የገቢና የወጪ መዛግብት ኦዲት ማረጋገጫ (አንቀጽ 37.1.1)', 'Per-Record Financial Audit Desk (Art. 37.1.1)')}</span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t(
                    'ሁሉንም የገንዘብ መዛግብት በኦዲተር "ኦዲት አረጋግጥ" ወይም "ጉድለት ምልክት" በማድረግ በቀጥታ ማረጋገጥ ይቻላል።',
                    'Verify or flag every income/expense ledger record across all church units.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <select
                  value={auditFilterUnit}
                  onChange={(e) => setAuditFilterUnit(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl font-bold bg-slate-50"
                >
                  <option value="all">{t('ሁሉም ክፍሎች', 'All Units')}</option>
                  {CHURCH_ORG_UNITS.filter((u) => u.supportsFinance).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <select
                  value={auditFilterStatus}
                  onChange={(e) => setAuditFilterStatus(e.target.value as 'all' | 'unverified' | 'verified' | 'flagged')}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl font-bold bg-slate-50"
                >
                  <option value="all">{t('ሁሉም ሁኔታ', 'All Audit States')}</option>
                  <option value="unverified">{t('ኦዲት ያልተደረጉ', 'Pending Audit')}</option>
                  <option value="verified">{t('በኦዲተር የተረጋገጡ', 'Verified')}</option>
                  <option value="flagged">{t('ጉድለት / ማጣሪያ', 'Flagged')}</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto max-h-80 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-2 px-3 text-left">{t('ቀን & ክፍል', 'Date & Unit')}</th>
                    <th className="py-2 px-3 text-left">{t('መግለጫ', 'Description')}</th>
                    <th className="py-2 px-3 text-right">{t('መጠን (ብር)', 'Amount')}</th>
                    <th className="py-2 px-3 text-left">{t('የኦዲት ሁኔታ', 'Audit State')}</th>
                    <th className="py-2 px-3 text-right">{t('ውሳኔ', 'Audit Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allFinanceRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        {t('ምንም የሂሳብ መዝገብ አልተገኘም።', 'No finance records found.')}
                      </td>
                    </tr>
                  ) : (
                    allFinanceRows.slice(0, 80).map(({ unitId: fUnit, unitName, record: f }) => {
                      const st = f.auditStatus || 'unverified';
                      return (
                        <tr key={`${fUnit}-${f.id}`} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 whitespace-nowrap">
                            <div className="font-bold text-slate-800">{unitName}</div>
                            <div className="text-[11px] text-slate-500">
                              <DualDateBadge value={f.date} mode="inline" />
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-bold text-slate-900">{f.description}</div>
                            <div className="text-[11px] text-slate-500">
                              {f.type} · {f.category} {f.receiptOrRef ? `· #${f.receiptOrRef}` : ''}
                            </div>
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-extrabold tabular-nums ${
                              f.type === 'ገቢ' ? 'text-emerald-800' : 'text-rose-700'
                            }`}
                          >
                            {f.type === 'ወጪ' ? '−' : '+'}
                            {Number(f.amount).toLocaleString()}
                          </td>
                          <td className="py-2 px-3 font-bold">
                            {st === 'verified' ? (
                              <span className="text-emerald-800">{t('✓ በኦዲተር ተረጋግጧል', '✓ Verified')}</span>
                            ) : st === 'flagged' ? (
                              <span className="text-rose-700">{t('! ጉድለት/ማጣሪያ', '! Flagged')}</span>
                            ) : (
                              <span className="text-amber-800">{t('ኦዲት ይጠብቃል', 'Pending')}</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSetFinanceAuditStatus(fUnit, f.id, 'verified')}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  st === 'verified'
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
                                }`}
                              >
                                <CheckCircle2 className="w-3 h-3 inline mr-0.5" />
                                {t('አረጋግጥ', 'Verify')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetFinanceAuditStatus(fUnit, f.id, 'flagged')}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  st === 'flagged'
                                    ? 'bg-rose-700 text-white border-rose-700'
                                    : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                                }`}
                              >
                                <Flag className="w-3 h-3 inline mr-0.5" />
                                {t('ምልክት', 'Flag')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Asset Inventory Verification (25.1.5 & 37.1.2) */}
          {adminAssets.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3">
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-blue-900 shrink-0" />
                <span>
                  {t(
                    'የአጥቢያ ንብረት ቆጠራ ኮሚቴ እና የኦዲት ማረጋገጫ (አንቀጽ 25.1.5 & 37.1.2)',
                    'Church Asset Physical Inventory Verification (Art. 25.1.5 & 37.1.2)'
                  )}
                </span>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {adminAssets.map((a) => (
                  <div
                    key={a.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 break-words leading-snug">{a.name}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {a.category} · ብዛት {a.quantity} · {(Number(a.totalValue) || 0).toLocaleString()} ብር
                        {a.lastInventoriedDate ? ` · ተቆጥሯል (${a.lastInventoriedDate})` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleAssetAudit(a.id, !a.auditVerified)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 cursor-pointer ${
                        a.auditVerified
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {a.auditVerified ? t('✓ በቆጠራ ተረጋግጧል', '✓ Inventoried') : t('በቆጠራ አረጋግጥ', 'Verify Inventory')}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Sene 30 Fiscal Year-End Closing & Union Remittance (23.1.23 & 37.1.3–37.6) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                {t(
                  `የ${currentYear} ዓ/ም ሰኔ 30 የሂሳብ መዝጊያ፣ የኅብረት መቶኛ (%) እና የኦዲት ውጤት (23.1.23 & 37)`,
                  `${currentYear} Sene 30 Fiscal Closing, Union Remittance & Audit Opinion (23.1.23 & 37)`
                )}
              </span>
            </h4>
            <form onSubmit={handleSaveFiscalClosing} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-emerald-50/40 border border-emerald-200 rounded-xl p-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የኅብረት/ቀጣና ድርሻ % (37.1.6)', 'Union Share %')}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={fcUnionPct}
                  onChange={(e) => setFcUnionPct(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white tabular-nums font-bold"
                />
                <div className="text-[11px] font-bold text-emerald-900 mt-1 tabular-nums">
                  {t('የተሰላ ድርሻ፦', 'Calculated:')}{' '}
                  {computedUnionShare.toLocaleString()} {t('ብር', 'ETB')}
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የተላከ/የተከፈለ ድርሻ (ብር)', 'Remitted Amount (ETB)')}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={fcRemittedPaid}
                  onChange={(e) => setFcRemittedPaid(e.target.value)}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white tabular-nums font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የኦዲተሮች ስም', 'Auditors Names')}</label>
                <input
                  type="text"
                  value={fcAuditors}
                  onChange={(e) => setFcAuditors(e.target.value)}
                  placeholder={t('ኦዲተሮች...', 'Auditors...')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t('የኦዲት ውሳኔ (Opinion)', 'Audit Opinion')}</label>
                <select
                  value={fcOpinion}
                  onChange={(e) => setFcOpinion(e.target.value as 'clean' | 'qualified' | 'adverse')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white font-bold"
                >
                  <option value="clean">{t('ንጹሕ የኦዲት ውጤት (Clean)', 'Clean Audit Opinion')}</option>
                  <option value="qualified">{t('በማስተካከያ የተቀበለ (Qualified)', 'Qualified Opinion')}</option>
                  <option value="adverse">{t('ጉድለት ያለበት — አስቸኳይ እርምጃ (37.1.3)', 'Adverse / Findings (37.1.3)')}</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">{t('የንብረት ቆጠራ ኮሚቴ (25.1.5)', 'Inventory Committee')}</label>
                <input
                  type="text"
                  value={fcInventoryComm}
                  onChange={(e) => setFcInventoryComm(e.target.value)}
                  placeholder={t('የንብረት ቆጠራ ኮሚቴ አባላት...', 'Inventory committee members...')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">{t('የኦዲተር ማጠቃለያ አስተያየት', 'Audit Findings Note')}</label>
                <input
                  type="text"
                  value={fcFindings}
                  onChange={(e) => setFcFindings(e.target.value)}
                  placeholder={t('ማጠቃለያ ሪፖርት...', 'Summary findings...')}
                  className="w-full px-3 py-2 text-base sm:text-xs border border-slate-200 rounded-xl bg-white"
                />
              </div>
              <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap gap-4 font-bold text-slate-800">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fcSubmittedAssembly}
                      onChange={(e) => setFcSubmittedAssembly(e.target.checked)}
                    />
                    <span>{t('ለጠቅላላ ጉባኤ ቀርቧል (37.1.4)', 'Presented to Assembly')}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fcSubmittedUnion}
                      onChange={(e) => setFcSubmittedUnion(e.target.checked)}
                    />
                    <span>{t('ለኅብረቱ ጽ/ቤት ተልኳል (23.1.23)', 'Submitted to Union')}</span>
                  </label>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>{t(`የ${currentYear} ሰኔ 30 መዝጊያ አስቀምጥ`, `Save ${currentYear} Fiscal Close`)}</span>
                </button>
              </div>
            </form>

            {(governance.fiscalClosings || []).length > 0 && (
              <div className="space-y-2">
                {(governance.fiscalClosings || []).map((fc) => (
                  <div key={fc.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-slate-900">
                        {fc.year} ዓ/ም ({fc.auditOpinion.toUpperCase()})
                      </span>
                      <span className="text-slate-600 ml-2 tabular-nums">
                        · ገቢ {fc.totalIncome.toLocaleString()} · ወጪ {fc.totalExpense.toLocaleString()} · ቀሪ {fc.netBalance.toLocaleString()} · የኅብረት ድርሻ ({fc.unionSharePercent}%): {fc.unionShareAmount.toLocaleString()} ብር (የተከፈለ {fc.remittancePaidAmount.toLocaleString()} ብር)
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        ኦዲተሮች፦ {fc.auditorNames} · ቆጠራ፦ {fc.inventoryCommitteeNames} ({fc.assetCountVerified} ንብረቶች)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateGovernance((prev) => ({
                          ...prev,
                          fiscalClosings: prev.fiscalClosings.map((x) =>
                            x.id === fc.id ? { ...x, isYearLocked: !x.isYearLocked } : x
                          )
                        }))
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                        fc.isYearLocked
                          ? 'bg-slate-900 text-amber-300 border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {fc.isYearLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      <span>{fc.isYearLocked ? t('ዓመቱ ተዘግቷል', 'Locked') : t('ክፍት ነው', 'Open')}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
