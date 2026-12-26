export type Role = 'admin' | 'children_coordinator' | 'youth_coordinator' | 'leader' | 'teacher';

export interface Teacher {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  assignedClass: string;
  assignedSubject?: string;
  pin: string;
  phone?: string;
  order?: number;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface Student {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  age: number | string;
  gender: string;
  m1: number; // Max 10
  m2: number; // Max 10
  m3: number; // Max 10
  m4: number; // Max 20
  m5: number; // Max 10
  m6: number; // Max 10
  m7: number; // Max 30
  total?: number;
  rank?: number;
  chapel?: string; // ቻፕል
  parentName?: string; // የወላጅ ስም
  phone?: string; // የወላጅ ስልክ
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface AbsenteeRecord {
  id: number;
  date: string;
  className: string;
  studentName: string;
  gender: string;
  reason: string;
}

export interface ChoirMember {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  age: number | string;
  gender: string;
  group: string;
  phone?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface SpiritualMember {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  age: number | string;
  gender: string;
  group: string;
  studyType?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export type PlanQuarterKey = 'q1' | 'q2' | 'q3' | 'q4';

export interface PlanExecutionLogEntry {
  id: number;
  date: string; // ISO YYYY-MM-DD or YYYY-MM-DDTHH:mm
  quarter: PlanQuarterKey; // Auto-detected from Ethiopian calendar month (or selected)
  quantity: number; // የተሰራው መጠን (በዕቅዱ መለኪያ መሰረት)
  workTitle: string; // የተሰራው ስራ ዝርዝር
  performedBy?: string; // ስራውን ያከናወነው / ኃላፊ
  locationOrNotes?: string; // ቦታ / ማስታወሻ
  linkedActivityId?: number; // ከአገልግሎት ተግባራት ጋር የተገናኘ ከሆነ
  recordedAt?: string;
}

export interface AnnualPlanItem {
  id: number;
  year?: string;
  itemCode?: string;
  task: string;
  unit: string;
  yearPlan: number | string;
  q1Plan: number | string;
  q2Plan: number | string;
  q3Plan: number | string;
  q4Plan: number | string;
  q1Done: number | string;
  q2Done: number | string;
  q3Done: number | string;
  q4Done: number | string;
  role: string;
  remarks?: string;
  executionLogs?: PlanExecutionLogEntry[];
}

export type WeeklyAttendanceStatus = 'P' | 'A' | 'E' | '';

export interface StudentWeekAttendanceMap {
  [weekNumber: number]: WeeklyAttendanceStatus;
}

export interface ClassWeeklyAttendanceMap {
  [studentId: string]: StudentWeekAttendanceMap;
}

export interface YearWeeklyAttendanceMap {
  [className: string]: ClassWeeklyAttendanceMap;
}

export interface WeeklyAttendanceData {
  [year: string]: YearWeeklyAttendanceMap;
}

export interface WeekDatesData {
  [year: string]: {
    [weekNumber: number]: string; // ISO date YYYY-MM-DD
  };
}

export interface ChurchChild {
  id: number;
  linkedMemberId?: number;
  memberCode?: string; // የአባል መለያ ኮድ (ምሳሌ፦ ብከቃሕቤክኤልሮኢ 0001)
  familyCode?: string; // የቤተሰብ መለያ ኮድ
  name: string; // የልጁ ሙሉ ስም
  gender: 'ወ' | 'ሴ' | string; // ጾታ
  age: number | string; // ዕድሜ
  educationLevel?: string; // የትምህርት ደረጃ (e.g., ኬጂ፣ 1ኛ ክፍል፣ 2ኛ ክፍል፣ ወዘተ)
  sundaySchoolClass?: string; // በሰንበት ትምህርት ቤት የሚማረው ክፍል / መጽሐፍ
  occupation?: string; // የስራ ዓይነት (e.g., ተማሪ፣ የቤት ውስጥ፣ ወዘተ)
  chapel?: string; // ቻፕል / አጥቢያ ማዕከል
  parentName?: string; // የወላጅ/አሳዳጊ ስም
  phone?: string; // የወላጅ ስልክ ቁጥር
  residence?: string; // መኖሪያ ቀበሌ/መንደር/ሰፈር
  fellowshipOrVillage?: string; // የህብረት/የቡድን ስም ወይም መንደር
  isBaptized?: boolean; // የተጠመቀ/ች (አማራጭ)
  notes?: string; // ማስታወሻ
  registeredDate?: string; // የተመዘገበበት ቀን
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export type WomenHouseholdCategory = 'married' | 'female_head' | 'other';

export type EvangelismMemberStatus = 'paying' | 'unpaid' | 'discontinued' | 'not_member';

export type ChurchMemberActivityCategory =
  | 'ministry'
  | 'education'
  | 'leadership'
  | 'evangelism'
  | 'compassion'
  | 'movement'
  | 'award'
  | 'work'
  | 'registry';

export interface ChurchMemberSectorLinkRecord {
  id: string;
  category: ChurchMemberActivityCategory;
  sectorId: string;
  sectorLabel: string;
  placeOrChapel?: string;
  serviceOrProgramType?: string;
  roleOrTitle?: string;
  status?: string;
  periodOrYear?: string;
  date?: string;
  detailNote?: string;
  sourceCollection: string;
  sourceRecordId?: number;
}

export interface ChurchMember {
  id: number;
  memberCode?: string; // የአባል መለያ ኮድ (ምሳሌ፦ ብከቃሕቤክኤልሮኢ 0001)
  familyCode?: string; // የቤተሰብ መለያ ኮድ (በኮዱ የገቡ የቤተሰብ አባላትን ለማገናኘት)
  name: string; // የአባል/የቤተሰብ ሙሉ ስም
  gender?: string; // ጾታ
  age?: number | string; // ዕድሜ
  educationLevel?: string; // የትምህርት ደረጃ
  occupation?: string; // የስራ ዓይነት
  isBaptized?: boolean; // የተጠመቀ/ች
  takesLordsSupper?: boolean; // የጌታ እራት የሚካፈል/ምትካፈል
  paysTithe?: boolean; // አስራት የሚከፍል/ምትከፍል
  chapel?: string; // ቻፕል/አጥቢያ
  parentName?: string; // የወላጅ/የቤተሰብ መሪ ስም
  phone?: string; // የወላጅ/አባል ስልክ ቁጥር
  residence?: string; // መኖሪያ ቀበሌ/መንደር
  relationToHead?: string; // የቤተሰብ ዝምድና (ምሳሌ፦ አባት፣ እናት፣ ልጅ...)
  maritalStatus?: string; // የጋብቻ ሁኔታ (ባለትዳር፣ ራሷ የቤቱ አባወራ፣ ያላገባ...)
  womenCategory?: WomenHouseholdCategory; // የሴቶች ምድብ (ባለትዳር / ራሳቸው አባወራ)
  isYouth?: boolean; // በወጣቶች መረጃ ቋት ውስጥ በቀጥታ የተመዘገበ/ች
  youthMinistryRole?: string; // በወጣቶች አገልግሎት ድርሻ
  serviceRoles?: string[]; // በቤተክርስቲያኒቱ አገልግሎቶች ላይ የተሰማራበት ድርሻ (መሪ፣ መዘምራን፣ የመዝሙር መሪ፣ ዲያቆን...)
  evangelismStatus?: EvangelismMemberStatus; // የወንጌል አገልግሎት አባልነትና የክፍያ ሁኔታ
  spiritualCourses?: string[]; // በቤተክርስቲያኒቱ እየተማረ ያለው መንፈሳዊ ትምህርት (መቅህማ፣ BTCP፣ መጽሐፍ ቅዱስ ት/ቤት...)
  sundaySchoolClass?: string; // በሰንበት ትምህርት ቤት የሚማረው ክፍል / መጽሐፍ
  linkedSectorIds?: string[]; // ከሁሉም ዘርፎች የተገናኙ የዘርፍ መለያዎች
  linkedSectorRecords?: ChurchMemberSectorLinkRecord[]; // በሁሉም ዘርፎች/ቦታዎች የሰራቸውና የተማራቸው ዝርዝር መረጃዎች
  sheetName?: string; // የኤክሴል ሺት ስም
  registeredDate?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export type OrgUnitId =
  | 'general_assembly'
  | 'auditor'
  | 'elders_council'
  | 'office'
  | 'holistic_community'
  | 'admin_finance'
  | 'spiritual_council'
  | 'evangelism'
  | 'deacons'
  | 'women_ministry'
  | 'youth_ministry'
  | 'children_ministry'
  | 'chapels_dept'
  | 'love_compassion'
  | 'development'
  | 'bible_school'
  | 'rehoboth_school'
  | 'men_fellowship'
  | 'women_fellowship'
  | 'youth_children_dev_et1004';

export interface DepartmentMemberRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  age?: number | string;
  phone?: string;
  roleOrClass: string;
  educationOrLevel?: string;
  status: string;
  joinDate?: string;
  notes?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface DepartmentActivityRecord {
  id: number;
  date: string;
  title: string;
  category: string;
  locationOrGroup?: string;
  participantsCount?: number;
  status: 'ታቅዷል' | 'በሂደት ላይ' | 'ተጠናቋል';
  summary?: string;
  linkedPlanId?: number;
  linkedPlanTask?: string;
  linkedQuarter?: PlanQuarterKey;
  linkedQuantity?: number;
}

export interface DepartmentFinanceRecord {
  id: number;
  date: string;
  type: 'ገቢ' | 'ወጪ';
  category: string;
  description: string;
  amount: number;
  receiptOrRef?: string;
  recordedBy?: string;
  approvalStatus?: 'pending_chair' | 'approved_chair' | 'rejected_chair';
  approvedByChairName?: string;
  approvalDate?: string;
  jointSignatoryNames?: string;
  auditStatus?: 'unverified' | 'verified' | 'flagged';
  auditNote?: string;
  auditedBy?: string;
  auditedAt?: string;
}

export type HRCategory = 'full_time_minister' | 'admin_staff' | 'missionary';

export interface HREducationCredential {
  id: string;
  title: string; // e.g., Bachelor of Theology, Diploma, Grade 12
  institution?: string;
  fieldOfStudy?: string;
  yearCompleted?: string;
  notes?: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSize?: number;
  attachmentStorageKey?: string;
  attachmentDataUrl?: string;
  uploadedAt?: string;
}

export interface MinisterChildRecord {
  id: string;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  ageOrBirthDate?: string;
  notes?: string;
  memberCode?: string;
  linkedMemberId?: number;
  linkedChildId?: number;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface MinisterServiceHistoryItem {
  id: string;
  responsibility: string;
  sectorOrPlace?: string;
  startPeriod?: string;
  endPeriod?: string;
  notes?: string;
}

export interface ChurchHRRecord {
  id: number;
  category: HRCategory;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  roleTitle: string;
  roleTitles?: string[];
  department?: string;
  departments?: string[];
  phone?: string;
  hireDate?: string; // የቅጥር ዘመን / ቀን
  startingSalary?: number; // የመጀመሪያ ደሞዝ
  monthlySalary?: number; // የአሁን ወርሃዊ ደመወዝ
  pensionStartDate?: string; // ጡሬታ የተጀመረበት ጊዜ
  pensionExempt?: boolean; // ከጡሬታ ነጻ (ነባሪ false)
  bankName?: string; // የባንክ ስም
  bankAccountNumber?: string; // የባንክ አካውንት ቁጥር
  educationLevel?: string; // የትምህርት ደረጃ
  educationCredentials?: HREducationCredential[]; // የትምህርት ማስረጃዎችና ሰነዶች
  maritalStatus?: string; // የጋብቻ ሁኔታ
  spouseName?: string; // የትዳር ጓደኛ (ሚስት/ባል) ስም
  spousePhone?: string; // የትዳር ጓደኛ ስልክ
  children?: MinisterChildRecord[]; // የአገልጋዩ ልጆች
  serviceYears?: string; // የአገልግሎት ዘመን (ጽሁፍ ወይም ቁጥር)
  serviceHistory?: MinisterServiceHistoryItem[]; // በቆይታው ያገለገለበት ኃላፊነቶች
  photoDataUrl?: string; // የአገልጋዩ / የሠራተኛው ፎቶ (Thumbnail / Sync)
  photoStorageKey?: string; // ከፍተኛ ጥራት ያለው ፎቶ ማከማቻ ቁልፍ
  photoName?: string; // የፎቶው ፋይል ስም
  photoUpdatedAt?: string; // ፎቶው የተስተካከለበት ቀን
  spousePhotoDataUrl?: string; // የትዳር ጓደኛ ፎቶ
  spousePhotoStorageKey?: string;
  spousePhotoName?: string;
  spousePhotoUpdatedAt?: string;
  linkedMemberId?: number; // ከቤተክርስቲያን መረጃ ቋት ጋር የተገናኘው የአባል መለያ ID
  linkedMemberCode?: string; // ከመረጃ ቋት የተገናኘው የአባል ኮድ
  linkedFamilyCode?: string; // ከመረጃ ቋት የተገናኘው የቤተሰብ ኮድ
  linkedMissionaryId?: number; // ከወንጌል አገልግሎት ሚሽነሪ መዝገብ ጋር የተገናኘ ID
  missionScope?: MissionaryScope; // የሚሽነሪ አገልግሎት ክልል (ዓለም/አገር/ክልል/አከባቢ)
  missionField?: string; // የሚሽነሪው የአገልግሎት ቦታ / ክልል
  sendingOrganization?: string; // ላኪ አካል / ቤተ ክርስቲያን
  lifeTestimony?: string; // የሕይወት ምስክርነት (ለደብዳቤ እና ለHR ፕሮፋይል)
  status: string;
  notes?: string;
}

export type OfficialLetterType =
  | 'support'
  | 'transfer'
  | 'experience'
  | 'recommendation'
  | 'other';

export type OfficialLetterSubjectType = 'servant' | 'member';

export type OfficialLetterIssuerOffice =
  | 'spiritual_council'
  | 'admin_finance'
  | 'elders_council'
  | 'joint_spiritual_admin';

export type OfficialLetterSignatoryRole =
  | 'chairperson'
  | 'deputy_chairperson'
  | 'sector_chairperson'
  | 'sector_coordinator'
  | 'spiritual_pastor'
  | 'hr_officer';

export type LetterPreparedSignatoryOption =
  | 'sector_chairperson'
  | 'deputy_chairperson'
  | 'sector_coordinator'
  | 'church_chairperson'
  | 'hr_officer'
  | 'spiritual_council';

export interface OfficialLetterFamilyEntry {
  id: string;
  name: string;
  gender?: string;
  relation?: string;
  ageOrNote?: string;
  memberCode?: string;
  chapel?: string;
  maritalStatus?: string;
  isBaptized?: boolean;
  takesLordsSupper?: boolean;
  paysTithe?: boolean;
  churchStatusSummary?: string;
}

export interface OfficialChurchLetterRecord {
  id: number;
  year: string;
  letterNumber: string; // የደብዳቤ ቁጥር
  issueDate: string; // ISO YYYY-MM-DD (Dual Ethiopian + Gregorian displayed)
  letterOrigin?: 'internal' | 'external';
  letterType: OfficialLetterType;
  customLetterTypeTitle?: string;
  subjectType: OfficialLetterSubjectType;
  issuerOffice: OfficialLetterIssuerOffice;
  refIssuedByOffice?: string;
  refIssuedByName?: string;
  preparedByName?: string;
  recipientOrToWhom?: string;

  subjectId?: number;
  subjectName: string;
  subjectGender?: 'ወ' | 'ሴ' | string;
  subjectPhone?: string;
  subjectPhotoDataUrl?: string;
  subjectChapel?: string;
  subjectMaritalStatus?: string;
  familyCode?: string;
  includesFamily?: boolean;

  servantCategory?: HRCategory | string;
  servedSectors?: string[];
  servedRoles?: string[];
  missionField?: string;
  serviceYears?: string;
  lifeTestimony?: string;

  memberCode?: string;
  membershipDuration?: string;
  isBaptized?: boolean;
  takesLordsSupper?: boolean;
  paysTithe?: boolean;
  faithfulnessStatus?: 'faithful' | 'not_faithful';
  studiedTeachings?: string[];
  customTeachingsText?: string;
  familyMembers?: OfficialLetterFamilyEntry[];
  destinationChurchName?: string;
  destinationChurchAddress?: string;

  letterSubjectLine?: string;
  customBodyText?: string;
  additionalNote?: string;
  signatoryRole: OfficialLetterSignatoryRole;
  signatoryName: string;
  signatoryTitle?: string;
  designatedSignatoryRoles?: LetterPreparedSignatoryOption[];
  createdAt: string;
  updatedAt?: string;
}

export type AssetType = 'fixed' | 'consumable';

export interface ChurchAssetRecord {
  id: number;
  assetType: AssetType;
  name: string;
  category: string;
  codeOrSerial?: string;
  quantity: number;
  unit: string;
  unitValue: number;
  totalValue: number;
  conditionOrStatus: string;
  location?: string;
  acquiredDate?: string;
  notes?: string;
  lastInventoriedDate?: string;
  inventoryCommitteeVerifiedBy?: string;
  auditVerified?: boolean;
  auditNote?: string;
}

export interface YouthGroupMemberRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  age?: number | string;
  phone?: string;
  chapel?: string;
  group: string;
  studyType?: string;
  roleTitle?: string;
  status?: string;
  joinDate?: string;
  notes?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export type BeneficiarySupportType = 'permanent' | 'temporary';

export interface CompassionBeneficiaryRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  supportType: BeneficiarySupportType; // 'permanent' = ቋሚ ተረጂ | 'temporary' = ጊዜያዊ ተረጂ
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  age?: number | string;
  phone?: string;
  chapel?: string;
  address?: string;
  aidCategory: string;
  monthlyAidAmount?: number;
  startDate?: string;
  endDate?: string;
  familySize?: number;
  status: string;
  notes?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export type MissionaryScope = 'international' | 'national' | 'regional' | 'local';

export interface EvangelismMissionaryRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  scope: MissionaryScope; // international | national | regional | local
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  phone?: string;
  educationLevel?: string;
  missionField: string;
  sendingOrganization?: string;
  deployedDate?: string;
  monthlySupportAmount?: number;
  status: string;
  notes?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface GenderCountPair {
  male: number;
  female: number;
}

export interface EvangelismActivityMetrics {
  witnessed: GenderCountPair; // ወንጌል የተመሰከረላቸው
  saved: GenderCountPair; // የዳኑ ሰዎች
  repented: GenderCountPair; // በንስሐ የተመለሱ
  baptized: GenderCountPair; // የተጠመቁ ሰዎች
  discipleship: GenderCountPair; // የደቀመዝሙርነት ትምህርት የተማሩ ሰዎች
}

export interface MissionaryQuarterlyReportRecord {
  id: number;
  year: string; // 2019, 2020, ...
  missionaryId?: number;
  missionaryName: string;
  scope?: MissionaryScope;
  missionField?: string;
  q1: EvangelismActivityMetrics;
  q2: EvangelismActivityMetrics;
  q3: EvangelismActivityMetrics;
  q4: EvangelismActivityMetrics;
  notes?: string;
  updatedAt?: string;
}

export type EvangelismFiscalMonthKey =
  | 'hamle'
  | 'nehase'
  | 'meskerem'
  | 'tikimt'
  | 'hidar'
  | 'tahsas'
  | 'tir'
  | 'yekatit'
  | 'megabit'
  | 'miazia'
  | 'ginbot'
  | 'sene';

export interface EvangelismPaymentPledgeRecord {
  id: number;
  year: string;
  linkedMemberId?: number;
  memberCode?: string;
  memberName: string;
  gender: 'ወ' | 'ሴ' | string;
  age?: number | string;
  chapel?: string;
  phone?: string;
  pledgedAmount: number;
  monthlyPayments: {
    [K in EvangelismFiscalMonthKey]?: number;
  };
  notes?: string;
  updatedAt?: string;
}

export interface EvangelismUnpaidMemberEntry {
  memberId?: number;
  memberCode?: string;
  memberName: string;
  phone?: string;
  pledgedAmount?: number;
  unpaidMonthKeys: EvangelismFiscalMonthKey[];
  unpaidMonthLabels: string[];
}

export interface EvangelismPaidConfirmation {
  memberId?: number;
  memberCode?: string;
  memberName: string;
  monthKey: EvangelismFiscalMonthKey;
  monthLabel: string;
  amountPaid: number;
  confirmedAt: string;
  message: string;
}

export interface EvangelismOverdueAlert {
  id: number;
  year: string;
  chapel: string;
  sentAt: string;
  sentByName: string;
  checkedMonthKeys: EvangelismFiscalMonthKey[];
  checkedMonthLabels: string[];
  unpaidMembers: EvangelismUnpaidMemberEntry[];
  status: 'active' | 'resolved';
  resolvedAt?: string;
  note?: string;
  isAutoGenerated?: boolean;
  autoCycleKey?: string;
  paymentConfirmations?: EvangelismPaidConfirmation[];
  lastUpdatedAt?: string;
}

export interface ChapelEvangelismPartnerRecord {
  id: number;
  year: string;
  linkedMemberId?: number;
  memberCode?: string;
  memberName: string;
  pledgedAmount: number | string;
  chapel: string;
  phone?: string;
  memberType: 'new' | 'existing' | '';
  remarks?: string;
  updatedAt?: string;
}

export type ChildEvangelismStatusKey =
  | 'paying'
  | 'active_unpaid'
  | 'discontinued'
  | 'not_participating';

export interface ChildEvangelismParticipationRecord {
  id: number;
  year: string;
  linkedChildId?: number;
  childCode?: string;
  childName: string;
  gender: 'ወ' | 'ሴ' | string;
  age?: number | string;
  chapel?: string;
  className?: string;
  parentName?: string;
  phone?: string;
  status: ChildEvangelismStatusKey;
  pledgedAmount: number;
  monthlyPayments: {
    [K in EvangelismFiscalMonthKey]?: number;
  };
  notes?: string;
  updatedAt?: string;
}

export type ChildCompassionRoleKey =
  | 'supporter'
  | 'permanent_beneficiary'
  | 'temporary_beneficiary'
  | 'unassigned';

export interface ChildCompassionRecord {
  id: number;
  year: string;
  linkedChildId?: number;
  childCode?: string;
  childName: string;
  gender: 'ወ' | 'ሴ' | string;
  age?: number | string;
  chapel?: string;
  className?: string;
  parentName?: string;
  phone?: string;
  role: ChildCompassionRoleKey;
  aidCategory: string;
  amount: number;
  monthlyPayments?: {
    [K in EvangelismFiscalMonthKey]?: number;
  };
  status: string;
  notes?: string;
  updatedAt?: string;
}

export interface UnitLeaderRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  roleTitle: string;
  phone?: string;
  termOrStartDate?: string;
  electionTermNumber?: 1 | 2 | 3;
  ratifiedBy?: string;
  ratifiedDate?: string;
  status: string;
  notes?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export type ChapelLeaderCategoryId =
  | 'fathers_leaders'
  | 'women_leaders'
  | 'youth_leaders'
  | 'children_leaders'
  | 'evangelism_leaders'
  | 'compassion_leaders'
  | 'deacons';

export interface ChapelLeaderRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  chapel: string;
  category: ChapelLeaderCategoryId;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  roleTitle?: string;
  phone?: string;
  assignedDate?: string;
  status: string;
  notes?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface HistoricalLeaderRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  serviceYear: string;
  sectorId: OrgUnitId | 'other';
  sectorName: string;
  chapelName?: string;
  responsibility: string;
  phone?: string;
  status: string;
  notes?: string;
  recordedAt?: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export type BibleSchoolProgram = 'degree' | 'diploma';

export type BibleSchoolSemesterKey = 'sem1' | 'sem2' | 'summer';

export interface BibleSchoolSemesterFeeDecision {
  id: number;
  year: string;
  semester: BibleSchoolSemesterKey;
  semesterLabel?: string;
  program: BibleSchoolProgram;
  tuitionAmount: number;
  registrationFee?: number;
  bookAndExamFee?: number;
  dueDate?: string;
  decisionRef?: string;
  approvedBy?: string;
  decisionNotes?: string;
  updatedAt?: string;
}

export interface BibleSchoolStudentRecord {
  id: number;
  studentCode?: string;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  age?: number | string;
  phone?: string;
  chapel?: string;
  program: BibleSchoolProgram;
  yearLevel: string;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  studyMode?: string;
  decidedFeeOverride?: number;
  paidAmount: number;
  /** Optional explicit tuition-only portion eligible for upper-structure split */
  tuitionPaidAmount?: number;
  /** Optional registration fee paid (100% retained by school, excluded from upper split) */
  registrationFeePaid?: number;
  /** Optional book/exam/other non-tuition fee paid (100% retained by school, excluded from upper split) */
  otherFeePaid?: number;
  receiptNumber?: string;
  paymentDate?: string;
  scholarshipStatus?: string;
  eligibilityCategory?:
    | 'ACTIVE_PAYING'
    | 'SCHOOL_SPONSORED'
    | 'FREE_SCHOLARSHIP'
    | 'DROPOUT'
    | 'WITHDRAWAL';
  status: string;
  enrolledDate?: string;
  notes?: string;
}

export interface BibleSchoolTeacherRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  name: string;
  gender: 'ወ' | 'ሴ' | string;
  phone?: string;
  email?: string;
  chapel?: string;
  qualification: string;
  programScope: 'degree' | 'diploma' | 'both';
  coursesTaught: string;
  employmentType: string;
  monthlyCompensation?: number;
  startDate?: string;
  serviceExperienceYears?: string;
  bio?: string;
  status: string;
  photoDataUrl?: string;
  photoStorageKey?: string;
  photoName?: string;
  photoUpdatedAt?: string;
}

export interface BibleSchoolCourseRecord {
  id: number;
  sourceId?: string;
  courseCode?: string;
  title: string;
  titleEn?: string;
  program: 'degree' | 'diploma' | 'both';
  yearLevel?: string;
  academicYear?: string;
  semester?: BibleSchoolSemesterKey;
  schedule?: string;
  creditHours?: number;
  instructorName?: string;
  category?: string;
  description?: string;
  remarks?: string;
  assessmentSummary?: string;
  enrolledStudentCount?: number;
  gradedStudentCount?: number;
  missingGradeCount?: number;
  status: string;
  updatedAt?: string;
}

export interface BibleSchoolStudentGradeRecord {
  id: number;
  studentId?: number;
  studentCode?: string;
  studentName: string;
  gender?: 'ወ' | 'ሴ' | string;
  program: BibleSchoolProgram;
  yearLevel: string;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  studyMode?: string;
  courseId?: number;
  courseCode?: string;
  courseTitle: string;
  creditHours?: number;
  instructorName?: string;
  continuousAssessment?: number;
  midExam?: number;
  assignmentScore?: number;
  attendanceScore?: number;
  finalExam?: number;
  totalScore: number;
  letterGrade: string;
  gradePoint?: number;
  status: 'አልፏል' | 'ወድቋል' | 'ያልተሟላ' | 'በሂደት ላይ' | string;
  remarks?: string;
  importedBatchLabel?: string;
  sourceFileName?: string;
  recordedAt?: string;
  updatedAt?: string;
}

export type BibleSchoolTeacherPayBasis = 'per_course' | 'per_credit';

export interface BibleSchoolTeacherCourseRateConfig {
  year: string;
  degreeBasis: BibleSchoolTeacherPayBasis;
  degreeRate: number;
  diplomaBasis: BibleSchoolTeacherPayBasis;
  diplomaRate: number;
  approvedBy?: string;
  notes?: string;
  updatedAt?: string;
}

export interface BibleSchoolTeacherCoursePaymentRecord {
  id: number;
  teacherId?: number;
  teacherName: string;
  courseId?: number;
  courseCode?: string;
  courseTitle: string;
  program: BibleSchoolProgram;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  creditHours: number;
  payBasis: BibleSchoolTeacherPayBasis;
  rateUsed: number;
  calculatedAmount: number;
  bonusOrAdjustment?: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: 'ተከፍሏል' | 'በከፊል ተከፍሏል' | 'ያልተከፈለ';
  paymentDate: string;
  paymentMethod?: string;
  receiptOrVoucherNo?: string;
  financeSynced?: boolean;
  notes?: string;
  updatedAt?: string;
}

export type ExpenseOrderType =
  | 'teacher_payment'
  | 'goods_purchase'
  | 'transport'
  | 'per_diem'
  | 'hospitality'
  | 'labor_hire'
  | 'general_mixed'
  | 'other';

export interface BibleSchoolPaymentFormRow {
  id: string;
  serialNo: number;
  expenseCategory?: string;
  teacherName: string;
  gender: string;
  subjectType: string;
  teachingPeriod: string;
  quantity?: number | null;
  unitLabel?: string;
  unitPrice?: number | null;
  teachingStartDate?: string;
  teachingEndDate?: string;
  birr: number | null;
  santim: number | null;
  receiverName: string;
  receiverSignatureDataUrl?: string;
  sourceTeacherPaymentId?: number;
}

export interface BibleSchoolPaymentFormSignatory {
  id: 'prepared_by' | 'approved_by' | 'paid_by';
  roleLabel: string;
  name: string;
  signatureDataUrl?: string;
  date: string;
}

export interface BibleSchoolPaymentFormRecord {
  id: number;
  formId: 'birbir-bible-school-payment-form';
  voucherNo: string;
  academicYear: string;
  expenseType?: ExpenseOrderType;
  voucherDate?: string;
  serviceSector: string;
  paymentReason: string;
  rows: BibleSchoolPaymentFormRow[];
  footerSignatories: BibleSchoolPaymentFormSignatory[];
  syncedToFinance?: boolean;
  linkedFinanceId?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BibleSchoolStudentEligibilityCategory =
  | 'ACTIVE_PAYING'
  | 'SCHOOL_SPONSORED'
  | 'FREE_SCHOLARSHIP'
  | 'DROPOUT'
  | 'WITHDRAWAL';

export interface BibleSchoolUpperBeneficiaryConfig {
  headOfficeId: string;
  headOfficeNameAm: string;
  zonalOfficeId: string;
  zonalOfficeNameAm: string;
}

export interface BibleSchoolProgramPercentageRule {
  headOfficePct: number;
  zonalOfficePct: number;
}

export interface BibleSchoolSemesterUpperSplitRule {
  id: number;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  semesterNameAm?: string;
  allowPercentageDecision: boolean;
  diploma: BibleSchoolProgramPercentageRule;
  degree: BibleSchoolProgramPercentageRule;
  decisionRef?: string;
  approvedBy?: string;
  notes?: string;
  updatedAt?: string;
}

export interface BibleSchoolUpperRemittanceRecord {
  id: number;
  academicYear: string;
  semester: BibleSchoolSemesterKey;
  beneficiary: 'head_office' | 'zonal_office';
  amount: number;
  remittedDate: string;
  receiptOrRef?: string;
  notes?: string;
  financeSynced?: boolean;
}

export interface BibleSchoolUpperDistributionConfig {
  calculationMode: 'dynamic_on_student_payment';
  preserveHistoricalSemesters: boolean;
  beneficiaries: BibleSchoolUpperBeneficiaryConfig;
  defaultProgramRules: {
    diploma: BibleSchoolProgramPercentageRule;
    degree: BibleSchoolProgramPercentageRule;
  };
  semesterRules: BibleSchoolSemesterUpperSplitRule[];
  remittances?: BibleSchoolUpperRemittanceRecord[];
}

export type SpiritualMovementCategory =
  | 'incoming_transfer'
  | 'outgoing_transfer'
  | 'deceased'
  | 'newlywed';

export interface SpiritualMemberMovementRecord {
  id: number;
  year: string;
  category: SpiritualMovementCategory;
  personName: string;
  gender?: 'ወ' | 'ሴ' | string;
  age?: number | string;
  phone?: string;
  chapel?: string;
  linkedMemberId?: number;
  memberCode?: string;
  familyCount?: number;
  eventDate: string;
  // Incoming / Outgoing transfer fields (በመሸኛ የሚመጡ / በመሸኛ የሚወጡ)
  churchName?: string;
  letterRefNumber?: string;
  linkedLetterId?: number;
  faithfulnessVerified?: string;
  // Deceased fields (የሚሞቱ)
  funeralDate?: string;
  burialPlace?: string;
  causeOrContext?: string;
  bereavedFamilyContact?: string;
  consolationVisitStatus?: string;
  // Newlywed fields (አዲስ ተጋቢዎች)
  spouseName?: string;
  spouseLinkedMemberId?: number;
  spousePhone?: string;
  ceremonyPlace?: string;
  officiatingMinister?: string;
  counselingCompleted?: boolean;
  certificateNumber?: string;
  notes?: string;
  recordedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChildBirthRecord {
  id: number;
  cardNumber?: string;
  childName: string;
  childNameEn?: string;
  childGender?: 'ወ' | 'ሴ' | string;
  childNationality: string;
  fatherName: string;
  fatherNameEn?: string;
  fatherNationality: string;
  motherName: string;
  motherNameEn?: string;
  motherNationality?: string;
  healthFacility: string;
  birthTime: string;
  birthDate: string;
  birthPlace?: string;
  cardIssueDate: string;
  chairpersonName: string;
  chairpersonNameEn?: string;
  chairpersonTitle?: string;
  chairpersonSignatureDataUrl?: string;
  parentPhone?: string;
  chapel?: string;
  childPhotoDataUrl?: string;
  linkedMemberId?: number;
  linkedMemberCode?: string;
  linkedFamilyCode?: string;
  registeredFrom?: 'women_ministry' | 'children_ministry';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DepartmentWorkspaceData {
  members: DepartmentMemberRecord[];
  activities: DepartmentActivityRecord[];
  finances: DepartmentFinanceRecord[];
  plans: AnnualPlanItem[];
  leaders?: UnitLeaderRecord[];
  chapelLeaders?: ChapelLeaderRecord[];
  historicalLeaders?: HistoricalLeaderRecord[];
  spiritualMovements?: SpiritualMemberMovementRecord[];
  hrRecords?: ChurchHRRecord[];
  assetRecords?: ChurchAssetRecord[];
  chapelPlans?: { [chapelName: string]: AnnualPlanItem[] };
  spiritualMasterPlansByYear?: { [year: string]: SpiritualMasterPlanSheetData };
  chapelMasterPlans?: {
    [chapelName: string]: {
      [year: string]: SpiritualMasterPlanSheetData;
    };
  };
  chapelPerformanceAgreements?: {
    [chapelName: string]: {
      [year: string]: ChapelPerformanceAgreementData;
    };
  };
  sectorPerformanceAgreements?: {
    [year: string]: SectorPerformanceAgreementData;
  };
  youthChoirGroups?: string[];
  youthChoirMembers?: YouthGroupMemberRecord[];
  youthWorshipLeaders?: YouthGroupMemberRecord[];
  youthDiscipleshipGroups?: string[];
  youthDiscipleshipMembers?: YouthGroupMemberRecord[];
  youthCoordinatorNotes?: string;
  beneficiaryRecords?: CompassionBeneficiaryRecord[];
  missionaryRecords?: EvangelismMissionaryRecord[];
  missionaryReports?: MissionaryQuarterlyReportRecord[];
  evangelismPaymentRecords?: EvangelismPaymentPledgeRecord[];
  evangelismOverdueAlerts?: EvangelismOverdueAlert[];
  chapelEvangelismPartnerRecords?: ChapelEvangelismPartnerRecord[];
  childrenEvangelismRecords?: ChildEvangelismParticipationRecord[];
  childrenCompassionRecords?: ChildCompassionRecord[];
  childBirthRecords?: ChildBirthRecord[];
  bibleSchoolStudents?: BibleSchoolStudentRecord[];
  bibleSchoolFeeDecisions?: BibleSchoolSemesterFeeDecision[];
  bibleSchoolTeachers?: BibleSchoolTeacherRecord[];
  bibleSchoolCourses?: BibleSchoolCourseRecord[];
  bibleSchoolGrades?: BibleSchoolStudentGradeRecord[];
  bibleSchoolTeacherRates?: BibleSchoolTeacherCourseRateConfig;
  bibleSchoolTeacherPayments?: BibleSchoolTeacherCoursePaymentRecord[];
  bibleSchoolPaymentForms?: BibleSchoolPaymentFormRecord[];
  expenseOrderForms?: BibleSchoolPaymentFormRecord[];
  bibleSchoolUpperDistribution?: BibleSchoolUpperDistributionConfig;
  childrenInternalBylaws?: string;
  childrenAcademicAwards?: ChildAcademicAwardRecord[];
  childrenCharterSeeded?: boolean;
  womenInternalBylaws?: string;
  womenCharterSeeded?: boolean;
  youthInternalBylaws?: string;
  youthCharterSeeded?: boolean;
  unitCharterNotes?: string;
  unitCharterCustomMandates?: { [code: string]: string };
  unitCharterPlansSeeded?: boolean;
  eldersCharterNotes?: string;
  eldersCharterCustomMandates?: { [code: string]: string };
  eldersCharterSeeded?: boolean;
  eldersDefaultPlansSeeded?: boolean;
  eldersPlansV2Seeded?: boolean;
  eldersDefaultSeeded?: boolean;
  evangelismMissionariesDefaultSeeded?: boolean;
  adminHrDefaultSeeded?: boolean;
  adminHrMinistersV2Seeded?: boolean;
  adminHrMinistersV3Seeded?: boolean;
  adminHrMinistersV4Seeded?: boolean;
  adminHrMinistersV5Seeded?: boolean;
  sectorLeadersDefaultSeeded?: boolean;
  bibleSchoolCourses2019Seeded?: boolean;
  bibleSchoolTeachers2019Seeded?: boolean;
}

export interface SpiritualMasterPlanRowValues {
  yearPlan: number | string;
  half1: number | string;
  half2: number | string;
  q1: number | string;
  q2: number | string;
  q3: number | string;
  q4: number | string;
  remarks?: string;
}

export interface SpiritualMasterPlanNarratives {
  otherActivities: string[];
  challenges: string[];
  solutions: string[];
  thanksgiving: string[];
  prayer: string[];
}

export interface SpiritualMasterPlanSignOff {
  reporterName?: string;
  reporterSignature?: string;
  reporterDate?: string;
  receiverName?: string;
  receiverSignature?: string;
  receiverDate?: string;
}

export interface SpiritualMasterPlanSheetData {
  year: string;
  rows: { [itemCode: string]: SpiritualMasterPlanRowValues };
  narratives: SpiritualMasterPlanNarratives;
  signOff: SpiritualMasterPlanSignOff;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ChapelPerformanceAgreementRowValue {
  annualGoal: string;
  annualPlan: string;
  q1Plan: string;
  q2Plan: string;
  q3Plan: string;
  q4Plan: string;
  q1Exec: string;
  q2Exec: string;
  q3Exec: string;
  q4Exec: string;
  remarks?: string;
}

export interface ChapelPerformanceAgreementSignOff {
  evangelistHrId?: number;
  evangelistName?: string;
  evangelistSignature?: string;
  evangelistDate?: string;
  spiritualName?: string;
  spiritualSignature?: string;
  spiritualDate?: string;
  adminName?: string;
  adminSignature?: string;
  adminDate?: string;
}

export interface ChapelPerformanceAgreementData {
  year: string;
  chapelName: string;
  rows: { [itemCode: string]: ChapelPerformanceAgreementRowValue };
  signOff: ChapelPerformanceAgreementSignOff;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SectorPerformanceAgreementSignOff {
  leaderHrId?: number;
  leaderName?: string;
  leaderSignature?: string;
  leaderDate?: string;
  spiritualName?: string;
  spiritualSignature?: string;
  spiritualDate?: string;
  adminName?: string;
  adminSignature?: string;
  adminDate?: string;
}

export interface SectorPerformanceAgreementData {
  year: string;
  unitId: OrgUnitId;
  rowGoalOverrides?: { [planId: string]: string };
  rowRemarks?: { [planId: string]: string };
  signOff: SectorPerformanceAgreementSignOff;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ChildAcademicAwardRecord {
  id: number;
  linkedMemberId?: number;
  memberCode?: string;
  year: string;
  studentName: string;
  gender: 'ወ' | 'ሴ' | string;
  awardType: 'የቀለም ትምህርት' | 'መንፈሳዊ እና የቀለም ትምህርት' | 'መንፈሳዊ ትምህርት';
  schoolOrClass: string;
  rankOrAverage: string;
  prizeGiven?: string;
  awardDate?: string;
  notes?: string;
}

export type SubmissionType = 'plan' | 'report' | 'letter';

export type SubmissionStatus =
  | 'pending_spiritual'
  | 'returned_by_spiritual'
  | 'approved_spiritual'
  | 'forwarded_to_admin'
  | 'acknowledged_by_admin'
  | 'forwarded_to_elders'
  | 'returned_by_elders'
  | 'approved_by_elders'
  | 'endorsed_for_assembly';

export interface SubmissionAttachment {
  id: string;
  name: string;
  size?: number;
  mimeType?: string;
  storageKey?: string;
  dataUrl?: string;
}

export interface MinistrySubmission {
  id: number;
  type: SubmissionType;
  title: string;
  year: string;
  period?: string;
  periodCode?: 'year' | 'half' | 'h1' | 'h2' | 'q1' | 'q2' | 'q3' | 'q4';
  referenceNumber?: string;
  content: string;
  senderUnitId: OrgUnitId;
  senderUnitName: string;
  senderChapel?: string;
  senderPersonName?: string;
  targetAuthority?: 'spiritual_council' | 'elders_council' | 'vice_chair' | 'general_assembly';
  budgetAmount?: number;
  attachedPlans?: AnnualPlanItem[];
  designatedSignatoryRoles?: LetterPreparedSignatoryOption[];
  linkedPlanSummary?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  attachmentKey?: string;
  attachments?: SubmissionAttachment[];
  status: SubmissionStatus;
  submittedAt: string;
  updatedAt?: string;
  spiritualReviewedAt?: string;
  spiritualNote?: string;
  forwardedToAdmin?: boolean;
  forwardedToAdminAt?: string;
  forwardedToAdminNote?: string;
  adminReviewedAt?: string;
  adminNote?: string;
  forwardedToElders?: boolean;
  forwardedToEldersAt?: string;
  forwardedToEldersNote?: string;
  eldersReviewedAt?: string;
  eldersNote?: string;
  endorsedForAssemblyAt?: string;
  endorsedForAssemblyNote?: string;
}

export type PlanDispatchStatus = 'pending' | 'accepted' | 'returned';

export interface PlanDispatchItem {
  id: number;
  year: string;
  title: string;
  sourceFileName?: string;
  targetUnitId: OrgUnitId;
  targetUnitName: string;
  targetChapel?: string;
  plans: AnnualPlanItem[];
  sentByUnitId?: OrgUnitId;
  sentByName: string;
  sentAt: string;
  status: PlanDispatchStatus;
  acceptedAt?: string;
  acceptedMode?: 'append' | 'replace';
  receiverNote?: string;
}

export type BrowserDeviceType = 'mobile' | 'tablet' | 'desktop';

export interface BrowserClientInfo {
  browserId: string;
  browserFingerprint: string;
  browserName: string;
  osName: string;
  deviceType: BrowserDeviceType;
  screenResolution: string;
  timezone: string;
  language: string;
  userAgent: string;
}

export interface FailedLoginAttemptRecord {
  id: number;
  timestamp: string;
  attemptedTarget: string;
  attemptedRoleOrUnit: string;
  enteredPinPreview: string;
  browserId: string;
  browserFingerprint: string;
  browserName: string;
  osName: string;
  deviceType: BrowserDeviceType;
  screenResolution: string;
  timezone: string;
  language: string;
  userAgent: string;
}

export interface BlockedBrowserRule {
  id: number;
  browserId: string;
  browserFingerprint?: string;
  matchFingerprintToo?: boolean;
  browserName: string;
  osName: string;
  deviceType: BrowserDeviceType;
  screenResolution?: string;
  timezone?: string;
  userAgent?: string;
  isBlocked: boolean;
  reason?: string;
  lastTargetAttempted?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface PageSettingsConfig {
  defaultSubTab?: string;
  compactTables?: boolean;
  showKpiCards?: boolean;
  showQuickStatsBanner?: boolean;
  defaultPeriodView?: 'year' | 'half' | 'quarter';
  defaultRowsPerPage?: number;
  showWeekdayBadges?: boolean;
  hideInactiveRecords?: boolean;

  // Super Admin Dashboard
  showFinanceSnapshotOnDashboard?: boolean;
  showSecurityBadgeOnDashboard?: boolean;
  showAllOrgUnitsTree?: boolean;
  showWebUsageGuide?: boolean;

  // Security Monitor
  autoEmailOnFailedLogin?: boolean;
  autoEmailOnBrowserBlock?: boolean;
  autoSmsOnFailedLogin?: boolean;
  autoSmsOnBrowserBlock?: boolean;
  alertPhoneNumber?: string;
  maskEnteredPinInTable?: boolean;
  defaultFilterMode?: 'all' | 'blocked' | 'allowed';

  // Plan Dispatch & PIN Manager
  defaultDispatchMode?: 'inbox_only' | 'push_append' | 'push_replace';
  showPinPreviewByDefault?: boolean;
  enforceStrongPinLength?: boolean;

  // Church Statistics Dashboard
  showDemographicsCharts?: boolean;
  showChapelComparisonTable?: boolean;
  showMinistryRollups?: boolean;

  // Children Ministry & Sunday School
  defaultGradingPassingScore?: number;
  showSundaySchoolScores?: boolean;
  showAcademicAwardsTab?: boolean;
  autoFlagUnschooledChildren?: boolean;

  // Chapels Hub / Single Chapel
  showQuarterlyComparisonChart?: boolean;
  showChapelPerformanceAgreement?: boolean;
  showSpiritualParticipationStats?: boolean;
  defaultChapelPlanPeriod?: 'year' | 'h1' | 'h2' | 'q1' | 'q2' | 'q3' | 'q4';

  // Youth Ministry
  minYouthAge?: number;
  maxYouthAge?: number;
  showYouthGroupsBreakdown?: boolean;
  showYouthEmploymentStats?: boolean;

  // Department / Sector Workspaces
  defaultActivityStatus?: 'ታቅዷል' | 'በሂደት ላይ' | 'ተጠናቋል';
  defaultMemberFilter?: string;
  showFinanceLedgerSummary?: boolean;
  showHrPayrollQuickTotals?: boolean;
  showEvangelismParticipationStats?: boolean;
  showMissionariesOverview?: boolean;
  showCompassionAidTotals?: boolean;
  showSectorPerformanceAgreement?: boolean;
  showSpiritualCouncilMatrix?: boolean;

  // Editable page subtitle / banner note
  customHeaderNote?: string;
  updatedAt?: string;
}

export type PageSettingsMap = {
  [pageKey: string]: PageSettingsConfig;
};

export type ChurchAnnouncementCategory =
  | 'አጠቃላይ'
  | 'መንፈሳዊ'
  | 'ፋይናንስ'
  | 'የልጆች'
  | 'የወጣቶች'
  | 'ቻፕሎች'
  | 'አስቸኳይ';

export interface ChurchAnnouncement {
  id: number;
  title: string;
  body: string;
  category: ChurchAnnouncementCategory;
  targetAudience?: string;
  postedBy: string;
  postedByRole?: string;
  createdAt: string;
  pinned?: boolean;
  sentToEmail?: boolean;
  sentToTelegram?: boolean;
}

export type NotificationTopicKey = 'announcements' | 'reports' | 'activities' | 'finance';

export interface NotificationSubscriber {
  id: number;
  name: string;
  email?: string;
  telegramChatId?: string;
  telegramUsername?: string;
  roleOrChapel?: string;
  topics: NotificationTopicKey[];
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface TelegramBotConfig {
  botUsername?: string;
  channelOrGroupChatId?: string;
  autoBroadcastAnnouncements?: boolean;
  allowPublicFinancialSummary?: boolean;
  updatedAt?: string;
}

export interface GeneralAssemblySessionRecord {
  id: number;
  year: string;
  sessionType: 'half_yearly' | 'annual' | 'urgent';
  title: string;
  noticeDate: string;
  meetingDate: string;
  noticeDaysNotice: number;
  totalEligibleMembers: number;
  attendeesCount: number;
  quorumPct: number;
  quorumMet: boolean;
  agendaSummary: string;
  resolutions: string;
  electionsRatified?: string;
  reportedToUnion: boolean;
  reportedToUnionDate?: string;
  chairedBy?: string;
  recordedBy?: string;
  status: 'scheduled' | 'completed';
}

export interface EldersMeetingSessionRecord {
  id: number;
  year: string;
  meetingDate: string;
  meetingType: 'thursday_weekly' | 'urgent';
  attendeeNames: string[];
  attendeeCount: number;
  councilTotalCount: number;
  quorumMet: boolean;
  excludedHolisticRepCount: number;
  excludedNonVotingNames?: string;
  agendaSummary: string;
  decisionMethod: 'consensus' | 'prayer_deferral' | 'majority_vote';
  votesFor?: number;
  votesAgainst?: number;
  abstentions?: number;
  chairTieBreakerUsed?: boolean;
  chairTieBreakerDecision?: string;
  decisions: string;
  assignedUnitId?: OrgUnitId | 'all';
  minutesApproved: boolean;
  recordedBy?: string;
}

export interface ExpenseAuthorizationRecord {
  id: number;
  year: string;
  requestDate: string;
  requestingUnitId: OrgUnitId;
  requestingUnitName: string;
  category: string;
  description: string;
  amount: number;
  budgetSource?: string;
  requestedBy: string;
  secretaryProcessedBy?: string;
  secretaryProcessedAt?: string;
  chairDecision: 'pending' | 'approved' | 'rejected';
  chairName?: string;
  chairDecisionDate?: string;
  chairNote?: string;
  jointSignatoryNames?: string;
  status: 'pending_secretary' | 'pending_chair' | 'authorized' | 'disbursed' | 'rejected';
  linkedFinanceId?: number;
}

export interface PastoralDisciplineRecord {
  id: number;
  year: string;
  openedDate: string;
  subjectName: string;
  chapel?: string;
  unitOrGroup?: string;
  issueType: 'doctrine_conduct' | 'conflict_resolution' | 'family_pastoral';
  stage:
    | 'counseling'
    | 'rebuke'
    | 'council_review'
    | 'assembly_dismissal'
    | 'union_escalated'
    | 'resolved';
  confidentialSummary: string;
  counselorNames: string;
  actionSteps: string;
  outcome?: string;
  updatedAt?: string;
}

export interface OrdinanceExecutionRecord {
  id: number;
  year: string;
  ordinanceType: 'baptism' | 'lords_supper' | 'marriage_blessing' | 'sick_anointing' | 'baby_blessing';
  date: string;
  chapel: string;
  officiatingMinisters: string;
  participantCount: number;
  participantNames?: string;
  notes?: string;
}

export interface HigherUnionDirectiveRecord {
  id: number;
  year: string;
  sourceBody: 'union' | 'zone' | 'national' | 'government_ngo';
  directiveTitle: string;
  articleRef?: string;
  receivedDate: string;
  dueDate?: string;
  assignedUnitId: OrgUnitId;
  handledBySecretary?: string;
  status: 'pending' | 'in_progress' | 'completed';
  executionReport?: string;
  reportedBackDate?: string;
}

export interface SecretaryCorrespondenceRecord {
  id: number;
  year: string;
  direction: 'incoming' | 'outgoing';
  refNo: string;
  date: string;
  partyName: string;
  subject: string;
  routedToUnitId?: OrgUnitId;
  sealUsed: boolean;
  sealCustodian?: string;
  handledBy: string;
  status: 'open' | 'routed' | 'filed';
}

export interface LeadershipHandoverRecord {
  id: number;
  year: string;
  handoverDate: string;
  unitId: OrgUnitId;
  unitName: string;
  outgoingLeader: string;
  incomingLeader: string;
  cashVerifiedAmount: number;
  assetsVerifiedCount: number;
  sealTransferred: boolean;
  documentsTransferredSummary: string;
  auditorWitnessNames: string;
  secretaryWitnessName?: string;
  status: 'draft' | 'completed';
}

export interface AnnualFiscalClosingRecord {
  id: number;
  year: string;
  closingDate: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  unionSharePercent: number;
  unionShareAmount: number;
  remittancePaidAmount: number;
  auditorNames: string;
  inventoryCommitteeNames: string;
  assetCountVerified: number;
  auditOpinion: 'clean' | 'qualified' | 'adverse';
  auditFindingsNote: string;
  submittedToAssembly: boolean;
  submittedToUnion: boolean;
  isYearLocked: boolean;
  closedAt?: string;
}

export interface ChurchGovernanceState {
  assemblyMeetings: GeneralAssemblySessionRecord[];
  councilSessions: EldersMeetingSessionRecord[];
  disbursementAuthorizations: ExpenseAuthorizationRecord[];
  pastoralCases: PastoralDisciplineRecord[];
  ordinanceLogs: OrdinanceExecutionRecord[];
  higherUnionDirectives: HigherUnionDirectiveRecord[];
  correspondenceLogs: SecretaryCorrespondenceRecord[];
  handoverRecords: LeadershipHandoverRecord[];
  fiscalClosings: AnnualFiscalClosingRecord[];
}

export type OfficialSignatureRoleKey =
  | 'chairperson'
  | 'deputy_chairperson'
  | 'spiritual_coordinator'
  | 'evangelism_coordinator'
  | 'women_coordinator'
  | 'youth_coordinator'
  | 'children_coordinator';

export interface SignatureRenewalHistoryEntry {
  previousSignerName?: string;
  previousSignedAt?: string;
  previousTermEndDate?: string;
  renewedAt: string;
  renewedBy?: string;
  note?: string;
}

export interface PageOfficialSignatureRecord {
  roleKey: OfficialSignatureRoleKey;
  signerName: string;
  roleTitleOverride?: string;
  signatureDataUrl?: string;
  signedAt?: string;
  note?: string;
  isLocked?: boolean;
  editAllowedByAdmin?: boolean;
  permissionExpiresAt?: string;
  termStartDate?: string;
  termEndDate?: string;
  renewalCount?: number;
  lastRenewedAt?: string;
  renewalHistory?: SignatureRenewalHistoryEntry[];
  updatedAt?: string;
}

export interface PageLetterSignatureRecord {
  id: number;
  roleKey?: OfficialSignatureRoleKey;
  signerScopeKey: string;
  signedByActorScopeKey?: string;
  signerUnitOrRoleLabel: string;
  signerName: string;
  signatureDataUrl: string;
  signedAt: string;
  note?: string;
  isLocked: boolean;
  editAllowedByAdmin?: boolean;
  permissionGrantedAt?: string;
  permissionExpiresAt?: string;
  editRequestedAt?: string;
  editRequestNote?: string;
  termStartDate?: string;
  termEndDate?: string;
  renewalCount?: number;
  lastRenewedAt?: string;
  renewalHistory?: SignatureRenewalHistoryEntry[];
  updatedAt?: string;
}

export interface SignatureActorControl {
  scopeKey: string;
  actorLabel: string;
  roleKey?: OfficialSignatureRoleKey;
  holderName?: string;
  termStartDate?: string;
  termEndDate?: string;
  termStatus: 'active' | 'expired' | 'renewed';
  canEditExistingSignature: boolean;
  editPermissionExpiresAt?: string;
  editRequestedAt?: string;
  editRequestNote?: string;
  lastRenewedAt?: string;
  renewalCount?: number;
  renewalHistory?: SignatureRenewalHistoryEntry[];
  updatedAt?: string;
}

export type LetterRecipientCategory =
  | 'subordinate'
  | 'upper_structure'
  | 'government'
  | 'organization'
  | 'other';

export interface PageCorrespondenceLetterRecord {
  id: number;
  pageScopeKey: string;
  year: string;
  direction: 'outgoing' | 'incoming';
  letterOrigin?: 'internal' | 'external';
  refNo: string;
  date: string;
  senderOrRecipient: string;
  recipientCategory?: LetterRecipientCategory;
  targetUnitId?: OrgUnitId | 'all';
  subject: string;
  letterBody?: string;
  category?: string;
  handledBy?: string;
  deliveryChannel?: string;
  status: 'open' | 'routed' | 'filed';
  notes?: string;
  linkedPlanId?: number;
  linkedPlanTask?: string;
  planUnit?: string;
  planAnnualTarget?: string;
  planQuarterPeriod?: string;
  planQuarterDone?: string;
  planOwnerRole?: string;
  designatedSignatoryRoles?: LetterPreparedSignatoryOption[];
  attachmentName?: string;
  attachmentStorageKey?: string;
  scanMimeType?: string;
  routedFromPageKey?: string;
  routedFromUnitId?: OrgUnitId;
  routedToUnitId?: OrgUnitId;
  routingStage?:
    | 'local'
    | 'submitted_to_spiritual'
    | 'spiritual_reviewed'
    | 'forwarded_to_executive'
    | 'executive_reviewed';
  routedToSpiritualAt?: string;
  forwardedToExecutiveBy?: string;
  forwardedToExecutiveAt?: string;
  executiveNote?: string;
  letterSignatures?: PageLetterSignatureRecord[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AppData {
  years: string[];
  pins: {
    admin: string;
    leader: string;
    childrenCoordinator?: string;
    youthCoordinator?: string;
    chapels?: { [chapelName: string]: string };
    units?: { [unitId: string]: string };
  };
  teachers: Teacher[];
  subjects: string[];
  classSubjects?: {
    [className: string]: string[];
  };
  choirGroups: string[];
  choirMembers: ChoirMember[];
  spiritualGroups: string[];
  spiritualMembers: SpiritualMember[];
  attendance: AbsenteeRecord[];
  weeklyAttendance?: WeeklyAttendanceData;
  weekDates?: WeekDatesData;
  plans: AnnualPlanItem[];
  students: {
    [year: string]: {
      [className: string]: Student[];
    };
  };
  chapels?: string[];
  churchChildren?: ChurchChild[];
  churchMembers?: ChurchMember[];
  departmentData?: { [unitId: string]: DepartmentWorkspaceData };
  submissions?: MinistrySubmission[];
  planDispatches?: PlanDispatchItem[];
  officialLetters?: OfficialChurchLetterRecord[];
  governance?: ChurchGovernanceState;
  pageCorrespondenceLogs?: { [pageKey: string]: PageCorrespondenceLetterRecord[] };
  pageSignatures?: {
    [pageKey: string]: Partial<Record<OfficialSignatureRoleKey, PageOfficialSignatureRecord>>;
  };
  signatureActorControls?: { [scopeKey: string]: SignatureActorControl };
  ageReferenceYear?: number; // የአባላት ዕድሜ የተዘጋጀበት መነሻ ዓ/ም (ለምሳሌ 2017)
  failedLoginAttempts?: FailedLoginAttemptRecord[];
  blockedBrowsers?: BlockedBrowserRule[];
  pageSettings?: PageSettingsMap;
  announcements?: ChurchAnnouncement[];
  notificationSubscribers?: NotificationSubscriber[];
  telegramSettings?: TelegramBotConfig;
}
