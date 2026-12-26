import React, { useMemo, useRef, useState } from 'react';
import {
  Baby,
  Plus,
  Search,
  Printer,
  Download,
  FileSpreadsheet,
  Edit2,
  Trash2,
  X,
  LayoutGrid,
  Table2,
  IdCard,
  Image as ImageIcon,
  Upload,
  CheckCircle2,
  Loader2,
  Clock,
  Hospital,
  Calendar,
  UserCheck,
  Camera,
  Link2
} from 'lucide-react';
import { ChildBirthRecord, ChurchChild, ChurchMember, DepartmentWorkspaceData } from '../types';
import { generateUniqueId } from '../utils/idGenerator';
import { useLanguage } from '../context/LanguageContext';
import { DualDateBadge, DualDateInput } from './DualDate';
import { ChurchLogoBadge } from './ChurchLogoBadge';
import { normalizeAmharicSearchText } from '../utils/amharicSearchAndChapel';
import {
  BirthCardColorMode,
  computeAgeFromBirthDate,
  exportBirthCardsToPdf,
  exportBirthRegistryToExcel,
  exportSingleBirthCardToPng,
  findMatchingFamiliesByParents,
  formatBirthDateDual,
  formatBirthTimeDisplay,
  formatGenderValueBilingual,
  formatNationalityBilingual,
  generateBirthCardNumber,
  processChildPhotoFile,
  resolveBilingualText,
  resolveChurchChairpersonCandidates,
  resolveShortChairTitle,
  transliterateAmharicToEnglish
} from '../utils/childBirthCardExport';

interface ChildBirthRegistryPanelProps {
  sourceUnit: 'women_ministry' | 'children_ministry';
  currentYear: string;
  records: ChildBirthRecord[];
  departmentDataMap?: { [unitId: string]: DepartmentWorkspaceData };
  churchMembers?: ChurchMember[];
  churchChildren?: ChurchChild[];
  chapelList?: string[];
  onSaveRecords: (next: ChildBirthRecord[]) => void;
  onAddChurchMember?: (member: Omit<ChurchMember, 'id'>) => ChurchMember | void;
}

const getTodayIso = (): string => {
  try {
    return new Date().toISOString().split('T')[0];
  } catch {
    return '';
  }
};

const DEFAULT_CHAIR_TITLE = 'የቤተክርስቲያኒቱ ሰብሳቢ / Church Chairperson';

interface OfficialBirthCardViewProps {
  record: ChildBirthRecord;
  compact?: boolean;
  colorMode?: BirthCardColorMode;
}

const OfficialBirthCardView: React.FC<OfficialBirthCardViewProps> = ({
  record,
  compact = false,
  colorMode = 'color'
}) => {
  const isBw = colorMode === 'bw';
  const birthDual = formatBirthDateDual(record.birthDate);
  const issueDual = formatBirthDateDual(record.cardIssueDate);
  const sexDisplay = formatGenderValueBilingual(record.childGender);
  const childBi = resolveBilingualText(record.childName, record.childNameEn);
  const fatherBi = resolveBilingualText(record.fatherName, record.fatherNameEn);
  const motherBi = resolveBilingualText(record.motherName, record.motherNameEn);
  const facBi = resolveBilingualText(record.healthFacility);
  const placeBi = resolveBilingualText(record.birthPlace || record.chapel || 'ብርብር ከተማ');
  const chairBi = record.chairpersonName
    ? resolveBilingualText(record.chairpersonName, record.chairpersonNameEn)
    : { am: '________________', en: '' };
  const codeValue = record.linkedMemberCode || record.linkedFamilyCode || '';

  const outerClass = isBw
    ? 'bg-white border-[4px] border-black'
    : 'bg-gradient-to-br from-[#fffdf7] via-white to-[#fffaf0] border-[4px] border-[#0f2942]';

  const innerFrameClass = isBw ? 'border-2 border-slate-700' : 'border-2 border-amber-600/80';

  const headerClass = isBw
    ? 'bg-white text-black border-b-4 border-black'
    : 'bg-gradient-to-r from-[#0f2942] via-[#1e3a8a] to-[#0f2942] text-white border-b-4 border-amber-500';

  const highlightBoxClass = isBw
    ? 'bg-white border border-black border-l-4 border-l-black'
    : 'bg-amber-50/70 border border-amber-500/70 border-l-4 border-l-amber-600';

  const parentBoxClass = isBw
    ? 'bg-white border border-slate-700 border-l-4 border-l-slate-700'
    : 'bg-slate-50 border border-slate-300 border-l-4 border-l-[#1e3a8a]';

  const facBoxClass = isBw
    ? 'bg-white border border-slate-700 border-l-4 border-l-slate-700'
    : 'bg-slate-50 border border-slate-300 border-l-4 border-l-teal-700';

  const dateBoxClass = isBw
    ? 'bg-white border border-slate-700 border-l-4 border-l-slate-700'
    : 'bg-slate-50 border border-slate-300 border-l-4 border-l-blue-800';

  const labelClass = isBw ? 'text-slate-800' : 'text-slate-500';
  const highlightLabelClass = isBw ? 'text-black' : 'text-amber-900';
  const subTextClass = isBw ? 'text-slate-800' : 'text-slate-600';

  return (
    <div
      className={`relative ${outerClass} rounded-xl overflow-hidden shadow-md print:shadow-none ${
        compact ? 'p-2.5 text-[10px]' : 'p-4 sm:p-5 text-xs'
      }`}
    >
      {/* Inner frame */}
      <div
        className={`relative ${innerFrameClass} rounded-lg overflow-hidden ${
          compact ? 'space-y-2' : 'space-y-3'
        }`}
      >
        {/* Top header: Church Logo (left) | Stacked Bilingual Titles (center) | Child Photo Frame (right) */}
        <div
          className={`${headerClass} flex items-center justify-between gap-3 ${
            compact ? 'px-3 py-2.5' : 'px-5 py-4'
          }`}
        >
          <ChurchLogoBadge
            className={`${compact ? 'w-11 h-11' : 'w-16 h-16 sm:w-20 sm:h-20'} rounded-full shrink-0 ${
              isBw ? 'grayscale contrast-125 ring-2 ring-black' : ''
            }`}
          />
          <div className="text-center min-w-0 flex-1 space-y-0.5">
            <div
              className={`font-extrabold leading-tight ${
                isBw ? 'text-black' : 'text-amber-200'
              } ${compact ? 'text-[9px]' : 'text-sm sm:text-base'}`}
            >
              የኢትዮጵያ ቃለ ሕይወት ቤተ ክርስቲያን
            </div>
            <div
              className={`font-semibold leading-tight ${
                isBw ? 'text-slate-700' : 'text-sky-100/90'
              } ${compact ? 'text-[7px]' : 'text-[10px] sm:text-[11px]'}`}
            >
              Ethiopian Kale Heywet Church
            </div>
            <div
              className={`font-extrabold leading-tight ${
                isBw ? 'text-black' : 'text-amber-100'
              } ${compact ? 'text-[8.5px]' : 'text-xs sm:text-sm'}`}
            >
              የብርብር ከተማ አጥቢያ
            </div>
            <div
              className={`font-semibold leading-tight ${
                isBw ? 'text-slate-700' : 'text-sky-200/90'
              } ${compact ? 'text-[6.5px]' : 'text-[10px]'}`}
            >
              Birbir Town Local Church
            </div>
            <div
              className={`mx-auto my-1 w-3/4 border-t ${
                isBw ? 'border-black' : 'border-amber-400/60'
              }`}
            />
            <div
              className={`font-black leading-tight ${
                isBw ? 'text-black' : 'text-white'
              } ${compact ? 'text-[10px]' : 'text-base sm:text-xl'}`}
            >
              የልጅ ልደት ካርድ · Child Birth Certificate
            </div>
            {!compact && (
              <div className={`text-[10px] ${isBw ? 'text-slate-700' : 'text-sky-100/90'}`}>
                የሴቶችና የልጆች አገልግሎት የጋራ የልደት መዝገብ | Women&apos;s &amp; Children&apos;s Ministry
              </div>
            )}
          </div>
          {/* Dedicated Child Photo Box */}
          <div
            className={`shrink-0 rounded-lg border-2 ${
              isBw ? 'border-black bg-white' : 'border-amber-400 bg-[#fffdf7]'
            } overflow-hidden flex flex-col items-center justify-center text-center ${
              compact ? 'w-12 h-14' : 'w-20 h-24 sm:w-[88px] sm:h-[106px]'
            }`}
          >
            {record.childPhotoDataUrl ? (
              <img
                src={record.childPhotoDataUrl}
                alt={`${record.childName} ፎቶ`}
                className={`w-full h-full object-cover ${isBw ? 'grayscale contrast-110' : ''}`}
              />
            ) : (
              <div className="w-full h-full p-1 flex flex-col items-center justify-center">
                <div
                  className={`w-full h-full border border-dashed ${
                    isBw ? 'border-slate-700 text-slate-800' : 'border-slate-400 text-slate-500'
                  } rounded flex flex-col items-center justify-center font-bold leading-tight ${
                    compact ? 'text-[6px]' : 'text-[8.5px]'
                  }`}
                >
                  <Camera className={compact ? 'w-3 h-3 mb-0.5' : 'w-4 h-4 mb-0.5'} />
                  <span>የልጁ ፎቶ</span>
                  <span className="font-semibold opacity-80">Photo</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Body Content */}
        <div className={compact ? 'px-3 pb-2.5 space-y-2' : 'px-5 pb-4 space-y-2.5'}>
          {!compact && (
            <div
              className={`text-center text-[10.5px] font-bold italic ${
                isBw ? 'text-slate-900' : 'text-amber-900'
              }`}
            >
              «እነሆ፥ ልጆች የእግዚአብሔር ስጦታ ናቸው።» — መዝ. 127:3 &nbsp;|&nbsp; &quot;Children are a heritage from the LORD.&quot; — Ps. 127:3
            </div>
          )}

          {/* UNIFORM col-span-8 | col-span-4 vertical split across ALL 5 rows */}
          <div className={`grid grid-cols-12 ${compact ? 'gap-1.5' : 'gap-2.5'}`}>
            {/* Row 1: Child Name (Amharic + English) | Sex (inside col-span-8) || Child Nationality (col-span-4) */}
            <div className={`col-span-8 ${highlightBoxClass} rounded-lg flex items-stretch ${compact ? 'px-2 py-1.5 gap-2' : 'px-3.5 py-2 gap-3'}`}>
              <div className="flex-1 min-w-0">
                <div className={`font-bold ${highlightLabelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                  የተወለደው ልጅ ሙሉ ስም / Child&apos;s Full Name
                </div>
                <div className={`font-black text-black truncate leading-snug ${compact ? 'text-[10.5px]' : 'text-base'}`}>
                  {childBi.am}
                </div>
                {childBi.en && (
                  <div className={`font-bold ${subTextClass} truncate leading-tight ${compact ? 'text-[8px]' : 'text-xs'}`}>
                    {childBi.en}
                  </div>
                )}
              </div>
              <div
                className={`shrink-0 border-l flex flex-col justify-center ${
                  isBw ? 'border-slate-500' : 'border-amber-400/80'
                } ${compact ? 'pl-1.5 min-w-[58px]' : 'pl-3 min-w-[100px]'}`}
              >
                <div className={`font-bold ${highlightLabelClass} ${compact ? 'text-[6.5px]' : 'text-[9.5px]'}`}>
                  ጾታ / Sex
                </div>
                <div className={`font-black text-black whitespace-nowrap ${compact ? 'text-[8.5px]' : 'text-sm'}`}>
                  {sexDisplay}
                </div>
              </div>
            </div>
            <div className={`col-span-4 ${highlightBoxClass} rounded-lg flex flex-col justify-center ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${highlightLabelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የልጁ ዜግነት / Nationality
              </div>
              <div className={`font-black text-black truncate ${compact ? 'text-[9.5px]' : 'text-sm sm:text-base'}`}>
                {formatNationalityBilingual(record.childNationality)}
              </div>
            </div>

            {/* Row 2: Father Name (Amharic + English) | Father Nationality */}
            <div className={`col-span-8 ${parentBoxClass} rounded-lg ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የአባት ሙሉ ስም / Father&apos;s Full Name
              </div>
              <div className={`font-extrabold text-black truncate leading-snug ${compact ? 'text-[10px]' : 'text-sm sm:text-base'}`}>
                {fatherBi.am}
              </div>
              {fatherBi.en && (
                <div className={`font-semibold ${subTextClass} truncate leading-tight ${compact ? 'text-[7.5px]' : 'text-[11px]'}`}>
                  {fatherBi.en}
                </div>
              )}
            </div>
            <div className={`col-span-4 ${parentBoxClass} rounded-lg flex flex-col justify-center ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የአባት ዜግነት / Nationality
              </div>
              <div className={`font-extrabold text-black truncate ${compact ? 'text-[9px]' : 'text-sm'}`}>
                {formatNationalityBilingual(record.fatherNationality)}
              </div>
            </div>

            {/* Row 3: Mother Name (Amharic + English) | Mother Nationality */}
            <div className={`col-span-8 ${parentBoxClass} rounded-lg ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የእናት ሙሉ ስም / Mother&apos;s Full Name
              </div>
              <div className={`font-extrabold text-black truncate leading-snug ${compact ? 'text-[10px]' : 'text-sm sm:text-base'}`}>
                {motherBi.am}
              </div>
              {motherBi.en && (
                <div className={`font-semibold ${subTextClass} truncate leading-tight ${compact ? 'text-[7.5px]' : 'text-[11px]'}`}>
                  {motherBi.en}
                </div>
              )}
            </div>
            <div className={`col-span-4 ${parentBoxClass} rounded-lg flex flex-col justify-center ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የእናት ዜግነት / Nationality
              </div>
              <div className={`font-extrabold text-black truncate ${compact ? 'text-[9px]' : 'text-sm'}`}>
                {formatNationalityBilingual(record.motherNationality)}
              </div>
            </div>

            {/* Row 4: Health Facility | Place of Birth */}
            <div className={`col-span-8 ${facBoxClass} rounded-lg ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የተወለደበት ጤና ተቋም / Health Facility
              </div>
              <div className={`font-extrabold text-black truncate leading-snug ${compact ? 'text-[10px]' : 'text-sm'}`}>
                {facBi.am}
              </div>
              {facBi.en && (
                <div className={`font-semibold ${subTextClass} truncate leading-tight ${compact ? 'text-[7.5px]' : 'text-[11px]'}`}>
                  {facBi.en}
                </div>
              )}
            </div>
            <div className={`col-span-4 ${facBoxClass} rounded-lg ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የተወለደበት ቦታ / Place of Birth
              </div>
              <div className={`font-extrabold text-black truncate leading-snug ${compact ? 'text-[9.5px]' : 'text-sm'}`}>
                {placeBi.am}
              </div>
              {placeBi.en && (
                <div className={`font-semibold ${subTextClass} truncate leading-tight ${compact ? 'text-[7.5px]' : 'text-[10.5px]'}`}>
                  {placeBi.en}
                </div>
              )}
            </div>

            {/* Row 5: Date of Birth | Time of Birth */}
            <div className={`col-span-8 ${dateBoxClass} rounded-lg ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የተወለደበት ቀን / Date of Birth (E.C. &amp; G.C.)
              </div>
              <div className={`font-extrabold text-black ${compact ? 'text-[9.5px]' : 'text-sm'}`}>
                {birthDual.primary}
                {birthDual.secondary && (
                  <span className={`font-semibold ${isBw ? 'text-slate-700' : 'text-slate-500'} ${compact ? 'text-[7.5px] ml-1.5' : 'text-[11px] ml-2'}`}>
                    | G.C.: {birthDual.secondary}
                  </span>
                )}
              </div>
            </div>
            <div className={`col-span-4 ${dateBoxClass} rounded-lg ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2'}`}>
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የተወለደበት ሰዓት / Time of Birth
              </div>
              <div className={`font-extrabold text-black truncate ${compact ? 'text-[9px]' : 'text-xs sm:text-sm'}`}>
                {formatBirthTimeDisplay(record.birthTime)}
              </div>
            </div>
          </div>

          {/* Footer: Issue Date | Seal | Chairperson Name & Signature */}
          <div
            className={`border-t-2 ${isBw ? 'border-black' : 'border-amber-500/80'} grid grid-cols-12 items-end gap-2 ${
              compact ? 'pt-2' : 'pt-3'
            }`}
          >
            <div className="col-span-5 space-y-0.5">
              <div className={`font-bold ${labelClass} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                የልደት ካርድ የተሰጠበት ቀን / Date Issued
              </div>
              <div className={`font-extrabold text-black ${compact ? 'text-[9.5px]' : 'text-sm'}`}>
                {issueDual.primary}
              </div>
              {issueDual.secondary && (
                <div className={`font-semibold ${isBw ? 'text-slate-700' : 'text-slate-500'} ${compact ? 'text-[7.5px]' : 'text-[10px]'}`}>
                  እ.ኤ.አ / G.C.: {issueDual.secondary}
                </div>
              )}
            </div>

            <div className="col-span-2 flex justify-center">
              <div
                className={`rounded-full border-2 border-dashed ${
                  isBw
                    ? 'border-black/70 text-black'
                    : 'border-blue-900/40 text-blue-900/60'
                } flex flex-col items-center justify-center text-center font-bold leading-tight ${
                  compact ? 'w-11 h-11 text-[6px]' : 'w-20 h-20 text-[8.5px]'
                }`}
              >
                <span>የቤተ/ክ ማህተም</span>
                <span className="opacity-80 font-semibold">Church Seal</span>
              </div>
            </div>

            <div className="col-span-5 text-center space-y-0.5">
              <div className={`font-bold leading-tight ${isBw ? 'text-black' : 'text-slate-600'} ${compact ? 'text-[7px]' : 'text-[9.5px]'}`}>
                {resolveShortChairTitle(record.chairpersonTitle)}
              </div>
              <div
                className={`flex items-end justify-center border-b-2 border-black mx-auto ${
                  compact ? 'h-5 w-full max-w-[130px]' : 'h-11 w-full max-w-[230px]'
                }`}
              >
                {record.chairpersonSignatureDataUrl && (
                  <img
                    src={record.chairpersonSignatureDataUrl}
                    alt="ፊርማ"
                    className={`${compact ? 'max-h-4' : 'max-h-10'} object-contain ${
                      isBw ? 'grayscale contrast-125' : ''
                    }`}
                  />
                )}
              </div>
              <div className={`font-extrabold text-black truncate ${compact ? 'text-[8.5px]' : 'text-xs'}`}>
                ስም / Name: {chairBi.am}
              </div>
              {chairBi.en && (
                <div className={`font-semibold ${subTextClass} truncate ${compact ? 'text-[7px]' : 'text-[10px]'}`}>
                  {chairBi.en}
                </div>
              )}
              {!compact && (
                <div className={`text-[9px] font-semibold ${isBw ? 'text-slate-700' : 'text-slate-500'}`}>
                  ፊርማ / Signature
                </div>
              )}
            </div>
          </div>

          {/* Subtle small bottom strip with Card Number & Church Code */}
          <div
            className={`border-t ${
              isBw ? 'border-slate-400 text-slate-800' : 'border-slate-200 text-slate-600'
            } pt-1.5 text-center font-mono font-bold tracking-wide ${
              compact ? 'text-[6.5px]' : 'text-[9.5px]'
            }`}
          >
            <span>ካርድ ቁ / Card No: {record.cardNumber || '—'}</span>
            {codeValue && (
              <>
                <span className="mx-2 opacity-60">|</span>
                <span>ኮድ / Code: {codeValue}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ChildBirthRegistryPanel: React.FC<ChildBirthRegistryPanelProps> = ({
  sourceUnit,
  currentYear,
  records,
  departmentDataMap,
  churchMembers = [],
  churchChildren = [],
  chapelList = [],
  onSaveRecords,
  onAddChurchMember
}) => {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [colorMode, setColorMode] = useState<BirthCardColorMode>('color');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'women_ministry' | 'children_ministry'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [exporting, setExporting] = useState<'pdf_all' | 'pdf_single' | 'png' | 'excel' | null>(null);

  // Add / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ChildBirthRecord | null>(null);
  const [formError, setFormError] = useState('');
  const sigInputRef = useRef<HTMLInputElement>(null);
  const childPhotoInputRef = useRef<HTMLInputElement>(null);

  // Form fields
  const [cardNumber, setCardNumber] = useState('');
  const [childName, setChildName] = useState('');
  const [childNameEn, setChildNameEn] = useState('');
  const [childGender, setChildGender] = useState<'ወ' | 'ሴ' | ''>('');
  const [childNationality, setChildNationality] = useState('ኢትዮጵያዊ');
  const [childPhotoDataUrl, setChildPhotoDataUrl] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [fatherNameEn, setFatherNameEn] = useState('');
  const [fatherNationality, setFatherNationality] = useState('ኢትዮጵያዊ');
  const [motherName, setMotherName] = useState('');
  const [motherNameEn, setMotherNameEn] = useState('');
  const [motherNationality, setMotherNationality] = useState('ኢትዮጵያዊ');
  const [healthFacility, setHealthFacility] = useState('');
  const [birthDate, setBirthDate] = useState(getTodayIso());
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('ብርብር ከተማ');
  const [chapel, setChapel] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [cardIssueDate, setCardIssueDate] = useState(getTodayIso());
  const [chairpersonName, setChairpersonName] = useState('');
  const [chairpersonNameEn, setChairpersonNameEn] = useState('');
  const [chairpersonTitle, setChairpersonTitle] = useState(DEFAULT_CHAIR_TITLE);
  const [chairpersonSignatureDataUrl, setChairpersonSignatureDataUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [autoRegisterInMaster, setAutoRegisterInMaster] = useState(true);
  const [selectedMatchFamilyKey, setSelectedMatchFamilyKey] = useState<string>('');

  // Card Preview / Print Modal (single or batch)
  const [previewCards, setPreviewCards] = useState<ChildBirthRecord[] | null>(null);

  const currentYearNum = parseInt(currentYear, 10) || 2019;

  const chairpersonCandidates = useMemo(
    () => resolveChurchChairpersonCandidates(departmentDataMap),
    [departmentDataMap]
  );

  // Live match against Church Master Registry by father & mother names
  const parentMatches = useMemo(
    () =>
      isFormOpen
        ? findMatchingFamiliesByParents(
            fatherName,
            motherName,
            childName,
            churchMembers,
            churchChildren,
            currentYearNum
          )
        : [],
    [isFormOpen, fatherName, motherName, childName, churchMembers, churchChildren, currentYearNum]
  );

  const activeParentMatch = useMemo(() => {
    if (parentMatches.length === 0) return null;
    if (selectedMatchFamilyKey) {
      const picked = parentMatches.find((m) => m.family.familyKey === selectedMatchFamilyKey);
      if (picked) return picked;
    }
    return parentMatches[0];
  }, [parentMatches, selectedMatchFamilyKey]);

  const unlinkedMatchIds = useMemo(() => {
    const ids = new Set<number>();
    if (!onAddChurchMember || churchMembers.length === 0) return ids;
    records.forEach((rec) => {
      if (rec.linkedMemberCode) return;
      const matches = findMatchingFamiliesByParents(
        rec.fatherName,
        rec.motherName,
        rec.childName,
        churchMembers,
        churchChildren,
        currentYearNum
      );
      if (matches.length > 0) ids.add(rec.id);
    });
    return ids;
  }, [records, churchMembers, churchChildren, currentYearNum, onAddChurchMember]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setErrorMsg('');
    window.setTimeout(() => setNotice(''), 4500);
  };

  const filteredRecords = useMemo(() => {
    const q = normalizeAmharicSearchText(search);
    return [...records]
      .sort((a, b) => (b.birthDate || '').localeCompare(a.birthDate || '') || b.id - a.id)
      .filter((r) => {
        if (sourceFilter !== 'all' && (r.registeredFrom || 'children_ministry') !== sourceFilter) {
          return false;
        }
        if (!q) return true;
        return (
          normalizeAmharicSearchText(r.childName).includes(q) ||
          normalizeAmharicSearchText(r.fatherName).includes(q) ||
          normalizeAmharicSearchText(r.motherName).includes(q) ||
          normalizeAmharicSearchText(r.healthFacility).includes(q) ||
          normalizeAmharicSearchText(r.cardNumber || '').includes(q) ||
          normalizeAmharicSearchText(r.chapel || '').includes(q) ||
          normalizeAmharicSearchText(r.chairpersonName || '').includes(q)
        );
      });
  }, [records, search, sourceFilter]);

  const stats = useMemo(() => {
    const boys = records.filter((r) => r.childGender === 'ወ').length;
    const girls = records.filter((r) => r.childGender === 'ሴ').length;
    const fromWomen = records.filter((r) => r.registeredFrom === 'women_ministry').length;
    const fromChildren = records.length - fromWomen;
    return { total: records.length, boys, girls, fromWomen, fromChildren };
  }, [records]);

  const openAddModal = () => {
    setEditingRecord(null);
    setFormError('');
    setCardNumber(generateBirthCardNumber(currentYear, records));
    setChildName('');
    setChildNameEn('');
    setChildGender('');
    setChildNationality('ኢትዮጵያዊ');
    setChildPhotoDataUrl('');
    setFatherName('');
    setFatherNameEn('');
    setFatherNationality('ኢትዮጵያዊ');
    setMotherName('');
    setMotherNameEn('');
    setMotherNationality('ኢትዮጵያዊ');
    setHealthFacility('');
    setBirthDate(getTodayIso());
    setBirthTime('');
    setBirthPlace('ብርብር ከተማ');
    setChapel('');
    setParentPhone('');
    setCardIssueDate(getTodayIso());
    const defaultChair = chairpersonCandidates[0];
    setChairpersonName(defaultChair?.name || '');
    setChairpersonNameEn('');
    setChairpersonTitle(defaultChair?.title || DEFAULT_CHAIR_TITLE);
    setChairpersonSignatureDataUrl('');
    setNotes('');
    setAutoRegisterInMaster(true);
    setSelectedMatchFamilyKey('');
    setIsFormOpen(true);
  };

  const openEditModal = (rec: ChildBirthRecord) => {
    setEditingRecord(rec);
    setFormError('');
    setCardNumber(rec.cardNumber || generateBirthCardNumber(currentYear, records));
    setChildName(rec.childName || '');
    setChildNameEn(rec.childNameEn || '');
    setChildGender(rec.childGender === 'ወ' || rec.childGender === 'ሴ' ? rec.childGender : '');
    setChildNationality(rec.childNationality || 'ኢትዮጵያዊ');
    setChildPhotoDataUrl(rec.childPhotoDataUrl || '');
    setFatherName(rec.fatherName || '');
    setFatherNameEn(rec.fatherNameEn || '');
    setFatherNationality(rec.fatherNationality || 'ኢትዮጵያዊ');
    setMotherName(rec.motherName || '');
    setMotherNameEn(rec.motherNameEn || '');
    setMotherNationality(rec.motherNationality || 'ኢትዮጵያዊ');
    setHealthFacility(rec.healthFacility || '');
    setBirthDate(rec.birthDate || getTodayIso());
    setBirthTime(rec.birthTime || '');
    setBirthPlace(rec.birthPlace || 'ብርብር ከተማ');
    setChapel(rec.chapel || '');
    setParentPhone(rec.parentPhone || '');
    setCardIssueDate(rec.cardIssueDate || getTodayIso());
    setChairpersonName(rec.chairpersonName || '');
    setChairpersonNameEn(rec.chairpersonNameEn || '');
    setChairpersonTitle(rec.chairpersonTitle || DEFAULT_CHAIR_TITLE);
    setChairpersonSignatureDataUrl(rec.chairpersonSignatureDataUrl || '');
    setNotes(rec.notes || '');
    setAutoRegisterInMaster(!rec.linkedMemberCode);
    setSelectedMatchFamilyKey('');
    setIsFormOpen(true);
  };

  const handleChildPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await processChildPhotoFile(file);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setChildPhotoDataUrl(res.dataUrl);
    setFormError('');
  };

  const handleSignatureFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400 * 1024) {
      setFormError('የፊርማ ምስል መጠን ከ400KB መብለጥ የለበትም።');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setChairpersonSignatureDataUrl(reader.result);
        setFormError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!childName.trim()) {
      setFormError('እባክዎ የተወለደውን ልጅ ስም ያስገቡ።');
      return;
    }
    if (!fatherName.trim()) {
      setFormError('እባክዎ የአባት ስም ያስገቡ።');
      return;
    }
    if (!motherName.trim()) {
      setFormError('እባክዎ የእናት ስም ያስገቡ።');
      return;
    }
    if (!healthFacility.trim()) {
      setFormError('እባክዎ የተወለደበትን ጤና ተቋም ያስገቡ።');
      return;
    }
    if (!birthDate.trim()) {
      setFormError('እባክዎ የተወለደበትን ቀን ያስገቡ።');
      return;
    }
    if (!birthTime.trim()) {
      setFormError('እባክዎ የተወለደበትን ሰዓት ያስገቡ።');
      return;
    }

    // Auto-link or auto-register child directly under matched parents' family in Church Master Registry
    let linkedMemberId = editingRecord?.linkedMemberId;
    let linkedMemberCode = editingRecord?.linkedMemberCode;
    let linkedFamilyCode = editingRecord?.linkedFamilyCode;
    let resolvedChapel = chapel.trim() || undefined;
    let registrySyncNote = '';

    if (autoRegisterInMaster && !linkedMemberCode && activeParentMatch && onAddChurchMember) {
      const fam = activeParentMatch.family;
      if (activeParentMatch.existingChildMember) {
        linkedMemberId = activeParentMatch.existingChildMember.id;
        linkedMemberCode = activeParentMatch.existingChildMember.memberCode;
        linkedFamilyCode = activeParentMatch.existingChildMember.familyCode || fam.familyCode;
        resolvedChapel = resolvedChapel || fam.chapel;
        registrySyncNote = ` · በቤተክርስቲያን መረጃ ቋት ከነባሩ መዝገብ ጋር ተገናኝቷል (ኮድ፦ ${linkedMemberCode || linkedFamilyCode})`;
      } else {
        const savedMember = onAddChurchMember({
          name: childName.trim(),
          gender: childGender === 'ሴ' ? 'ሴ' : 'ወ',
          age: computeAgeFromBirthDate(birthDate.trim()),
          familyCode: fam.familyCode,
          chapel: fam.chapel,
          residence: fam.residence,
          phone: parentPhone.trim() || fam.phone,
          parentName: fatherName.trim() || fam.headName,
          relationToHead: 'ልጅ',
          registeredDate: birthDate.trim(),
          photoDataUrl: childPhotoDataUrl || undefined
        });
        if (savedMember) {
          linkedMemberId = savedMember.id;
          linkedMemberCode = savedMember.memberCode;
          linkedFamilyCode = savedMember.familyCode || fam.familyCode;
          resolvedChapel = resolvedChapel || savedMember.chapel || fam.chapel;
          registrySyncNote = ` · በቤተክርስቲያን መረጃ ቋት በልጅ ቦታ ተመዝግቧል (ኮድ፦ ${linkedMemberCode || linkedFamilyCode})`;
        } else {
          linkedFamilyCode = fam.familyCode;
          resolvedChapel = resolvedChapel || fam.chapel;
        }
      }
    }

    const nowIso = new Date().toISOString();
    const cleanPayload: ChildBirthRecord = {
      id: editingRecord ? editingRecord.id : generateUniqueId(),
      cardNumber: cardNumber.trim() || generateBirthCardNumber(currentYear, records),
      childName: childName.trim(),
      childNameEn: childNameEn.trim() || undefined,
      childGender: childGender || undefined,
      childNationality: childNationality.trim() || 'ኢትዮጵያዊ',
      childPhotoDataUrl: childPhotoDataUrl || undefined,
      fatherName: fatherName.trim(),
      fatherNameEn: fatherNameEn.trim() || undefined,
      fatherNationality: fatherNationality.trim() || 'ኢትዮጵያዊ',
      motherName: motherName.trim(),
      motherNameEn: motherNameEn.trim() || undefined,
      motherNationality: motherNationality.trim() || 'ኢትዮጵያዊ',
      healthFacility: healthFacility.trim(),
      birthDate: birthDate.trim(),
      birthTime: birthTime.trim(),
      birthPlace: birthPlace.trim() || undefined,
      chapel: resolvedChapel,
      parentPhone: parentPhone.trim() || undefined,
      cardIssueDate: cardIssueDate.trim() || getTodayIso(),
      chairpersonName: chairpersonName.trim(),
      chairpersonNameEn: chairpersonNameEn.trim() || undefined,
      chairpersonTitle: chairpersonTitle.trim() || DEFAULT_CHAIR_TITLE,
      chairpersonSignatureDataUrl: chairpersonSignatureDataUrl || undefined,
      linkedMemberId,
      linkedMemberCode,
      linkedFamilyCode,
      registeredFrom: editingRecord?.registeredFrom || sourceUnit,
      notes: notes.trim() || undefined,
      createdAt: editingRecord?.createdAt || nowIso,
      updatedAt: nowIso
    };

    const nextList = editingRecord
      ? records.map((r) => (r.id === editingRecord.id ? cleanPayload : r))
      : [cleanPayload, ...records];

    onSaveRecords(nextList);
    setIsFormOpen(false);
    setEditingRecord(null);
    flashNotice(
      editingRecord
        ? `✓ የ${cleanPayload.childName} የልደት መረጃና ካርድ ተስተካክሏል!${registrySyncNote}`
        : `✓ ${cleanPayload.childName} በልደት መመዘገቢያ ላይ ተመዝግቧል፤ የልደት ካርዱም ተዘጋጅቷል!${registrySyncNote}`
    );
  };

  const handleQuickRegisterExisting = (rec: ChildBirthRecord) => {
    if (!onAddChurchMember || rec.linkedMemberCode) return;
    const matches = findMatchingFamiliesByParents(
      rec.fatherName,
      rec.motherName,
      rec.childName,
      churchMembers,
      churchChildren,
      currentYearNum
    );
    if (matches.length === 0) {
      setErrorMsg(`ለ${rec.childName} የአባትና የእናት ስም መመሳሰል በቤተክርስቲያን መረጃ ቋት አልተገኘም።`);
      return;
    }
    const best = matches[0];
    const fam = best.family;
    let linkedMemberId = best.existingChildMember?.id;
    let linkedMemberCode = best.existingChildMember?.memberCode;
    const linkedFamilyCode = best.existingChildMember?.familyCode || fam.familyCode;

    if (!best.existingChildMember) {
      const saved = onAddChurchMember({
        name: rec.childName,
        gender: rec.childGender === 'ሴ' ? 'ሴ' : 'ወ',
        age: computeAgeFromBirthDate(rec.birthDate),
        familyCode: fam.familyCode,
        chapel: fam.chapel,
        residence: fam.residence,
        phone: rec.parentPhone || fam.phone,
        parentName: rec.fatherName || fam.headName,
        relationToHead: 'ልጅ',
        registeredDate: rec.birthDate,
        photoDataUrl: rec.childPhotoDataUrl || undefined
      });
      if (saved) {
        linkedMemberId = saved.id;
        linkedMemberCode = saved.memberCode;
      }
    }

    const updatedRec: ChildBirthRecord = {
      ...rec,
      linkedMemberId,
      linkedMemberCode,
      linkedFamilyCode,
      chapel: rec.chapel || fam.chapel,
      updatedAt: new Date().toISOString()
    };
    onSaveRecords(records.map((r) => (r.id === rec.id ? updatedRec : r)));
    flashNotice(
      `✓ ${rec.childName} በ${fam.familyCode} ቤተሰብ ስር በልጅ ቦታ ተመዝግቧል! (ኮድ፦ ${linkedMemberCode || linkedFamilyCode})`
    );
  };

  const handleDeleteRecord = (id: number) => {
    const target = records.find((r) => r.id === id);
    onSaveRecords(records.filter((r) => r.id !== id));
    setConfirmDeleteId(null);
    if (previewCards) {
      const remaining = previewCards.filter((r) => r.id !== id);
      setPreviewCards(remaining.length > 0 ? remaining : null);
    }
    if (target) {
      flashNotice(`የ${target.childName} የልደት መዝገብ ተሰርዟል።`);
    }
  };

  const handleExportAllPdf = async () => {
    if (filteredRecords.length === 0) return;
    setErrorMsg('');
    setExporting('pdf_all');
    try {
      await exportBirthCardsToPdf(filteredRecords, currentYear, undefined, colorMode);
    } catch (err) {
      console.error('Batch birth card PDF export failed:', err);
      setErrorMsg('የልደት ካርዶችን በPDF ማውረድ አልተቻለም። እባክዎ እንደገና ይሞክሩ።');
    } finally {
      setExporting(null);
    }
  };

  const handleExportSinglePdf = async (rec: ChildBirthRecord) => {
    setErrorMsg('');
    setExporting('pdf_single');
    try {
      await exportBirthCardsToPdf([rec], currentYear, undefined, colorMode);
    } catch (err) {
      console.error('Single birth card PDF export failed:', err);
      setErrorMsg('የልደት ካርዱን በPDF ማውረድ አልተቻለም። እባክዎ እንደገና ይሞክሩ።');
    } finally {
      setExporting(null);
    }
  };

  const handleExportSinglePng = async (rec: ChildBirthRecord) => {
    setErrorMsg('');
    setExporting('png');
    try {
      await exportSingleBirthCardToPng(rec, currentYear, colorMode);
    } catch (err) {
      console.error('Birth card PNG export failed:', err);
      setErrorMsg('የልደት ካርዱን በPNG ማውረድ አልተቻለም። እባክዎ እንደገና ይሞክሩ።');
    } finally {
      setExporting(null);
    }
  };

  const handleExportExcel = () => {
    if (filteredRecords.length === 0) return;
    setErrorMsg('');
    setExporting('excel');
    try {
      exportBirthRegistryToExcel(filteredRecords, currentYear);
    } catch (err) {
      console.error('Birth registry Excel export failed:', err);
      setErrorMsg('የልደት መዝገቡን በኤክሴል ማውረድ አልተቻለም።');
    } finally {
      setExporting(null);
    }
  };

  const accentBg =
    sourceUnit === 'women_ministry'
      ? 'from-rose-50/90 via-amber-50/50 to-white border-rose-200/90'
      : 'from-cyan-50/90 via-amber-50/50 to-white border-cyan-200/90';

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <section className={`bg-gradient-to-br ${accentBg} border rounded-2xl p-5 shadow-xs space-y-4 print:hidden`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#0f2942] text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
              <Baby className="w-6 h-6" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  {t('የልጆች የልደት መመዘገቢያ እና የልደት ካርድ', "Children's Birth Registry & Birth Cards")}
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  <CheckCircle2 className="w-3 h-3" />
                  {t('በሴቶችና በልጆች አገልግሎት የተገናኘ', 'Synced: Women & Children')}
                </span>
              </div>
              <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
                {t(
                  'የተወለደው ልጅ ስም፣ የአባት ስም፣ የእናት ስም፣ የተወለደበት ጤና ተቋም፣ ሰዓት፣ ቀን፣ ዜግነት (ከልጁና ከአባት ፊት ለፊት)፣ ካርድ የተሰጠበት ቀን እና የወቅቱ የቤተክርስቲያኒቱ ሰብሳቢ ስምና ፊርማ ያካተተ የልደት መዝገብና ለሁሉም የተዘጋጀ የልደት ካርድ።',
                  'Shared birth registry capturing child, father, mother, health facility, date, time, nationality, card issue date, and church chairperson name/signature with printable Birth Cards for every child.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-[#0f2942] hover:bg-blue-900 text-white shadow-xs transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>{t('አዲስ የልደት ምዝገባ', 'Register Birth')}</span>
            </button>
            <button
              type="button"
              disabled={filteredRecords.length === 0}
              onClick={() => setPreviewCards(filteredRecords)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer whitespace-nowrap"
            >
              <IdCard className="w-3.5 h-3.5" />
              <span>{t(`ሁሉንም ካርዶች እይ/አትም (${filteredRecords.length})`, `View/Print All Cards (${filteredRecords.length})`)}</span>
            </button>
            <button
              type="button"
              disabled={filteredRecords.length === 0 || exporting !== null}
              onClick={handleExportAllPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-700 hover:bg-rose-800 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer whitespace-nowrap"
            >
              {exporting === 'pdf_all' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{t('ካርዶች PDF', 'Cards PDF')}</span>
            </button>
            <button
              type="button"
              disabled={filteredRecords.length === 0 || exporting !== null}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer whitespace-nowrap"
            >
              {exporting === 'excel' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              <span>Excel</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] font-bold text-slate-500">ጠቅላላ የተመዘገቡ</div>
            <div className="text-lg font-black text-slate-900 tabular-nums">{stats.total}</div>
          </div>
          <div className="bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] font-bold text-slate-500">ወንድ / ሴት</div>
            <div className="text-lg font-black text-slate-900 tabular-nums">
              <span className="text-blue-800">{stats.boys}</span>
              <span className="text-slate-400 mx-1">/</span>
              <span className="text-rose-700">{stats.girls}</span>
            </div>
          </div>
          <div className="bg-white/90 border border-slate-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] font-bold text-slate-500">ከሴቶች / ከልጆች</div>
            <div className="text-lg font-black text-slate-900 tabular-nums">
              {stats.fromWomen} <span className="text-slate-400">/</span> {stats.fromChildren}
            </div>
          </div>
          <div className="bg-white/90 border border-amber-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] font-bold text-amber-800">የተዘጋጁ የልደት ካርዶች</div>
            <div className="text-lg font-black text-amber-900 tabular-nums">{stats.total}</div>
          </div>
        </div>
      </section>

      {/* Inline Feedback Notices */}
      {notice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2 print:hidden">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-xl px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2 print:hidden">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-rose-700 hover:text-rose-950 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search, Filter & View Switcher Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="የልጅ፣ የአባት፣ የእናት፣ ጤና ተቋም ወይም ካርድ ቁ. ፈልግ..."
              className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white w-64 sm:w-72"
            />
          </div>
          <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
            {(
              [
                { id: 'all', label: 'ሁሉም' },
                { id: 'women_ministry', label: 'ሴቶች' },
                { id: 'children_ministry', label: 'ልጆች' }
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSourceFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  sourceFilter === f.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setColorMode('color')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                colorMode === 'color' ? 'bg-amber-500 text-slate-950 shadow-xs' : 'text-slate-600'
              }`}
            >
              በከለር (Color)
            </button>
            <button
              type="button"
              onClick={() => setColorMode('bw')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                colorMode === 'bw' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              ያለ ከለር (B&amp;W)
            </button>
          </div>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>ሰንጠረዥ</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>የልደት ካርዶች ({filteredRecords.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-14 px-6 text-center space-y-3 print:hidden">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <Baby className="w-7 h-7" />
          </div>
          <p className="text-sm font-extrabold text-slate-800">
            {records.length === 0
              ? 'ገና ምንም የልጆች የልደት መዝገብ አልተመዘገበም።'
              : 'በተመረጠው ማጣሪያ ምንም መዝገብ አልተገኘም።'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            አዲስ ልጅ ሲመዘገብ የልደት ካርዱ (ዜግነት፣ የተሰጠበት ቀን እና የሰብሳቢ ስምና ፊርማ ጨምሮ) ወዲያውኑ ይዘጋጃል።
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#0f2942] hover:bg-blue-900 text-white cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>የመጀመሪያውን የልደት መዝገብ ጨምር</span>
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden print:hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-3 text-center">#</th>
                  <th className="py-3 px-3 text-left">የካርድ ቁጥር</th>
                  <th className="py-3 px-3 text-left">የተወለደው ልጅ ስም & ዜግነት</th>
                  <th className="py-3 px-3 text-left">የአባት ስም & ዜግነት</th>
                  <th className="py-3 px-3 text-left">የእናት ስም</th>
                  <th className="py-3 px-3 text-left">የተወለደበት ጤና ተቋም</th>
                  <th className="py-3 px-3 text-left">የተወለደበት ቀን & ሰዓት</th>
                  <th className="py-3 px-3 text-left">ካርድ የተሰጠበት & ሰብሳቢ</th>
                  <th className="py-3 px-3 text-right">እርምጃ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec, idx) => (
                  <tr key={rec.id} className="hover:bg-slate-50/80 align-top">
                    <td className="py-3 px-3 text-center text-slate-500 font-semibold">{idx + 1}</td>
                    <td className="py-3 px-3 font-mono text-[11px] font-bold text-[#0f2942] whitespace-nowrap">
                      <div>{rec.cardNumber || '—'}</div>
                      {rec.linkedMemberCode ? (
                        <div className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 mt-0.5 inline-block">
                          ኮድ፦ {rec.linkedMemberCode}
                        </div>
                      ) : unlinkedMatchIds.has(rec.id) ? (
                        <button
                          type="button"
                          onClick={() => handleQuickRegisterExisting(rec)}
                          className="font-sans inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                          title="ከተገኘው ቤተሰብ ጋር አገናኝቶ ኮድ በመስጠት በመረጃ ቋት መዝግብ"
                        >
                          <Link2 className="w-2.5 h-2.5" />
                          <span>ኮድ ሰጥተህ መዝግብ</span>
                        </button>
                      ) : null}
                      <div className="font-sans text-[10px] font-semibold text-slate-500 mt-0.5">
                        {rec.registeredFrom === 'women_ministry' ? 'ሴቶች አገ.' : 'ልጆች አገ.'}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-extrabold text-slate-900">
                        {rec.childName}
                        {rec.childGender && (
                          <span className="ml-1 text-[10px] font-bold text-slate-500">
                            ({rec.childGender})
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-bold text-amber-800">
                        ዜግነት፦ {rec.childNationality || 'ኢትዮጵያዊ'}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800">{rec.fatherName}</div>
                      <div className="text-[10px] font-semibold text-slate-500">
                        ዜግነት፦ {rec.fatherNationality || 'ኢትዮጵያዊ'}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800">{rec.motherName}</div>
                      {rec.motherNationality && (
                        <div className="text-[10px] font-semibold text-slate-500">
                          ዜግነት፦ {rec.motherNationality}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      <div className="font-semibold flex items-center gap-1">
                        <Hospital className="w-3 h-3 text-teal-700 shrink-0" />
                        <span>{rec.healthFacility}</span>
                      </div>
                      {(rec.birthPlace || rec.chapel) && (
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {rec.birthPlace || rec.chapel}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <DualDateBadge value={rec.birthDate} mode="stacked" />
                      <div className="text-[10px] font-bold text-blue-800 flex items-center gap-1 mt-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{formatBirthTimeDisplay(rec.birthTime)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <DualDateBadge value={rec.cardIssueDate} mode="stacked" />
                      <div className="text-[10px] font-bold text-slate-700 flex items-center gap-1 mt-1">
                        <UserCheck className="w-3 h-3 text-amber-700 shrink-0" />
                        <span className="truncate max-w-[140px]">
                          {rec.chairpersonName || 'ያልተሞላ'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {confirmDeleteId === rec.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(rec.id)}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            አዎ ሰርዝ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                          >
                            ተው
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewCards([rec])}
                            title="የልደት ካርድ እይ እና አትም"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold cursor-pointer"
                          >
                            <IdCard className="w-3.5 h-3.5" />
                            <span>ካርድ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            title="አርም"
                            className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            title="ሰርዝ"
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 print:hidden">
          {filteredRecords.map((rec) => (
            <div key={rec.id} className="space-y-2">
              <OfficialBirthCardView record={rec} compact colorMode={colorMode} />
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  <span>{rec.childName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewCards([rec])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f2942] hover:bg-blue-900 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Printer className="w-3 h-3" />
                    <span>ሙሉ እይታ / አትም</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExportSinglePdf(rec)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3 h-3" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExportSinglePng(rec)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    <ImageIcon className="w-3 h-3" />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(rec)}
                    className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                    title="አርም"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Birth Registration Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 print:hidden">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 z-10 bg-[#0f2942] text-white px-5 py-4 flex items-center justify-between gap-3 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <Baby className="w-5 h-5 text-amber-300 shrink-0" />
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold">
                    {editingRecord ? 'የልደት መዝገብ እና ካርድ አስተካክል' : 'አዲስ የልጅ ልደት መመዝገቢያ'}
                  </h4>
                  <p className="text-[11px] text-sky-200">
                    መረጃው በሴቶችና በልጆች አገልግሎት በጋራ ይቀመጣል፤ የልደት ካርዱም ወዲያውኑ ይዘጋጃል።
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-xl px-3.5 py-2.5 font-bold">
                  {formError}
                </div>
              )}

              {/* Child + Nationality side-by-side + Child Photo */}
              <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 space-y-3">
                <div className="text-[11px] font-extrabold text-amber-950 uppercase">
                  1. የተወለደው ልጅ መረጃ (ስም፣ ዜግነት ፊት ለፊት እና ፎቶ)
                </div>
                <div className="flex flex-col sm:flex-row gap-3 items-start">
                  {/* Child Photo Upload Box */}
                  <div className="shrink-0 flex flex-col items-center gap-1.5">
                    <input
                      ref={childPhotoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleChildPhotoChange}
                    />
                    <button
                      type="button"
                      onClick={() => childPhotoInputRef.current?.click()}
                      className="w-20 h-24 rounded-xl border-2 border-dashed border-amber-400 bg-white hover:bg-amber-50 overflow-hidden flex flex-col items-center justify-center text-amber-900 cursor-pointer transition"
                      title="የልጁን ፎቶ ጫን"
                    >
                      {childPhotoDataUrl ? (
                        <img
                          src={childPhotoDataUrl}
                          alt="የልጁ ፎቶ"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 p-1 text-center">
                          <Camera className="w-5 h-5 text-amber-600" />
                          <span className="text-[9px] font-bold leading-tight">የልጁ ፎቶ ጫን</span>
                        </div>
                      )}
                    </button>
                    {childPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setChildPhotoDataUrl('')}
                        className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        ፎቶ አስወግድ
                      </button>
                    )}
                  </div>

                  <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6">
                      <label className="block font-bold text-slate-700 mb-1">
                        የተወለደው ልጅ ሙሉ ስም <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={childName}
                        onChange={(e) => setChildName(e.target.value)}
                        placeholder="ምሳሌ፦ ገላትያ ደስታ"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block font-bold text-slate-700 mb-1">
                        የልጁ ዜግነት <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={childNationality}
                        onChange={(e) => setChildNationality(e.target.value)}
                        placeholder="ኢትዮጵያዊ"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">ጾታ / Sex</label>
                      <select
                        value={childGender}
                        onChange={(e) => setChildGender(e.target.value as 'ወ' | 'ሴ' | '')}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white"
                      >
                        <option value="">—</option>
                        <option value="ወ">ወንድ</option>
                        <option value="ሴ">ሴት</option>
                      </select>
                    </div>
                    <div className="sm:col-span-12">
                      <label className="block font-bold text-slate-600 mb-1 text-[10.5px]">
                        በእንግሊዝኛ (Name in English — ባዶ ከተተወ በራሱ ይቀየራል)
                      </label>
                      <input
                        type="text"
                        value={childNameEn}
                        onChange={(e) => setChildNameEn(e.target.value)}
                        placeholder={transliterateAmharicToEnglish(childName) || 'e.g. Gelatya Desta'}
                        className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white text-[11.5px]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Parents + Nationality side-by-side */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="text-[11px] font-extrabold text-slate-800 uppercase">
                  2. የወላጆች መረጃ (ከስም ፊት ለፊት ዜግነት)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-8">
                    <label className="block font-bold text-slate-700 mb-1">
                      የአባት ሙሉ ስም <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={fatherName}
                      onChange={(e) => setFatherName(e.target.value)}
                      placeholder="ምሳሌ፦ አበበ ከበደ ታደሰ"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block font-bold text-slate-700 mb-1">
                      የአባት ዜግነት <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={fatherNationality}
                      onChange={(e) => setFatherNationality(e.target.value)}
                      placeholder="ኢትዮጵያዊ"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div className="sm:col-span-12 -mt-1">
                    <input
                      type="text"
                      value={fatherNameEn}
                      onChange={(e) => setFatherNameEn(e.target.value)}
                      placeholder={`የአባት ስም በእንግሊዝኛ (ራስ-ሰር፦ ${transliterateAmharicToEnglish(fatherName) || 'Father Name'})`}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white text-[11px]"
                    />
                  </div>

                  <div className="sm:col-span-8">
                    <label className="block font-bold text-slate-700 mb-1">
                      የእናት ሙሉ ስም <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={motherName}
                      onChange={(e) => setMotherName(e.target.value)}
                      placeholder="ምሳሌ፦ ማርታ ተስፋዬ"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block font-bold text-slate-700 mb-1">የእናት ዜግነት</label>
                    <input
                      type="text"
                      value={motherNationality}
                      onChange={(e) => setMotherNationality(e.target.value)}
                      placeholder="ኢትዮጵያዊ"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div className="sm:col-span-12 -mt-1">
                    <input
                      type="text"
                      value={motherNameEn}
                      onChange={(e) => setMotherNameEn(e.target.value)}
                      placeholder={`የእናት ስም በእንግሊዝኛ (ራስ-ሰር፦ ${transliterateAmharicToEnglish(motherName) || 'Mother Name'})`}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white text-[11px]"
                    />
                  </div>
                </div>

                {/* Live Church Master Registry Parent Match Banner */}
                {editingRecord?.linkedMemberCode ? (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-xl px-3.5 py-2.5 text-emerald-950 font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      በቤተክርስቲያን መረጃ ቋት ተገናኝቷል — የአባል ኮድ፦{' '}
                      <span className="font-mono">{editingRecord.linkedMemberCode}</span>
                      {editingRecord.linkedFamilyCode && (
                        <> (ቤተሰብ፦ <span className="font-mono">{editingRecord.linkedFamilyCode}</span>)</>
                      )}
                    </span>
                  </div>
                ) : parentMatches.length > 0 ? (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                        <Link2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          በቤተክርስቲያን መረጃ ቋት {parentMatches.length} ተመሳሳይ ቤተሰብ ተገኝቷል!
                        </span>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoRegisterInMaster}
                          onChange={(e) => setAutoRegisterInMaster(e.target.checked)}
                          className="accent-emerald-700"
                        />
                        <span>ኮድ ሰጥቶ በልጅ ቦታ ቀጥታ መዝግብ</span>
                      </label>
                    </div>
                    <div className="space-y-1.5">
                      {parentMatches.map((m) => {
                        const isSelected = activeParentMatch?.family.familyKey === m.family.familyKey;
                        return (
                          <label
                            key={m.family.familyKey}
                            className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition ${
                              isSelected
                                ? 'bg-white border-emerald-500 shadow-xs'
                                : 'bg-emerald-50/40 border-emerald-200 hover:bg-white'
                            }`}
                          >
                            <input
                              type="radio"
                              name="matched-family"
                              checked={isSelected}
                              onChange={() => setSelectedMatchFamilyKey(m.family.familyKey)}
                              className="mt-0.5 accent-emerald-700"
                            />
                            <div className="text-[11px] space-y-0.5 min-w-0">
                              <div className="font-extrabold text-slate-900 flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-emerald-900">{m.family.familyCode}</span>
                                <span className="text-slate-500">· {m.family.chapel}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                  m.matchType === 'both'
                                    ? 'bg-emerald-200 text-emerald-950'
                                    : 'bg-amber-200 text-amber-950'
                                }`}>
                                  {m.matchType === 'both'
                                    ? 'አባት እና እናት ተመሳስለዋል'
                                    : m.matchType === 'father_only'
                                      ? 'አባት ተመሳስሏል'
                                      : 'እናት ተመሳስላለች'}
                                </span>
                              </div>
                              <div className="text-slate-600">
                                {m.matchedFatherMember && <>አባት፦ <strong>{m.matchedFatherMember.name}</strong></>}
                                {m.matchedFatherMember && m.matchedMotherMember && ' | '}
                                {m.matchedMotherMember && <>እናት፦ <strong>{m.matchedMotherMember.name}</strong></>}
                              </div>
                              {m.existingChildMember && (
                                <div className="text-blue-800 font-bold">
                                  ✓ {m.existingChildMember.name} ቀድሞ በዚህ ቤተሰብ ውስጥ አለ ({m.existingChildMember.memberCode}) — በቀጥታ ይገናኛል።
                                </div>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Birth Place, Health Facility, Date & Time */}
              <div className="bg-teal-50/40 border border-teal-200 rounded-xl p-4 space-y-3">
                <div className="text-[11px] font-extrabold text-teal-950 uppercase">
                  3. የተወለደበት ጤና ተቋም፣ ቀንና ሰዓት
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      የተወለደበት ጤና ተቋም <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={healthFacility}
                      onChange={(e) => setHealthFacility(e.target.value)}
                      placeholder="ምሳሌ፦ ብርብር ጤና ጣቢያ / ሆስፒታል"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">የተወለደበት ቦታ / ከተማ</label>
                    <input
                      type="text"
                      value={birthPlace}
                      onChange={(e) => setBirthPlace(e.target.value)}
                      placeholder="ብርብር ከተማ"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      የተወለደበት ቀን <span className="text-rose-600">*</span>
                    </label>
                    <DualDateInput value={birthDate} onChange={setBirthDate} />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      የተወለደበት ሰዓት <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="time"
                      value={birthTime}
                      onChange={(e) => setBirthTime(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      required
                    />
                    {birthTime && (
                      <div className="text-[10px] font-bold text-teal-800 mt-1">
                        በካርድ ላይ የሚታየው፦ {formatBirthTimeDisplay(birthTime)}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ቻፕል / አጥቢያ (አማራጭ)</label>
                    <input
                      type="text"
                      list="birth-chapel-options"
                      value={chapel}
                      onChange={(e) => setChapel(e.target.value)}
                      placeholder="ቻፕል ምረጥ ወይም ጻፍ"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                    <datalist id="birth-chapel-options">
                      {chapelList.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">የወላጅ ስልክ (አማራጭ)</label>
                    <input
                      type="tel"
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="09..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Card Issuance & Chairperson Name/Signature */}
              <div className="bg-blue-50/40 border border-blue-200 rounded-xl p-4 space-y-3">
                <div className="text-[11px] font-extrabold text-blue-950 uppercase">
                  4. የልደት ካርድ መረጃ እና የቤተክርስቲያኒቱ ሰብሳቢ ስምና ፊርማ
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">የልደት ካርድ ቁጥር</label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      የልደት ካርድ የተሰጠበት ቀን <span className="text-rose-600">*</span>
                    </label>
                    <DualDateInput value={cardIssueDate} onChange={setCardIssueDate} />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      የቤተክርስቲያኒቱ ሰብሳቢ ስም
                    </label>
                    <input
                      type="text"
                      list="birth-chair-options"
                      value={chairpersonName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setChairpersonName(val);
                        const match = chairpersonCandidates.find((c) => c.name === val);
                        if (match) setChairpersonTitle(match.title);
                      }}
                      placeholder="የሰብሳቢው ሙሉ ስም"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                    <datalist id="birth-chair-options">
                      {chairpersonCandidates.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.title}
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">የሰብሳቢው ኃላፊነት / ማዕረግ</label>
                    <input
                      type="text"
                      value={chairpersonTitle}
                      onChange={(e) => setChairpersonTitle(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2 -mt-1">
                    <input
                      type="text"
                      value={chairpersonNameEn}
                      onChange={(e) => setChairpersonNameEn(e.target.value)}
                      placeholder={`የሰብሳቢ ስም በእንግሊዝኛ (ራስ-ሰር፦ ${transliterateAmharicToEnglish(chairpersonName) || 'Chairperson Name'})`}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white text-[11px]"
                    />
                  </div>
                </div>

                {/* Optional signature image upload */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <input
                      ref={sigInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleSignatureFileChange}
                    />
                    <button
                      type="button"
                      onClick={() => sigInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-blue-300 hover:bg-blue-50 text-blue-900 font-bold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>የሰብሳቢ ፊርማ ምስል ጫን (አማራጭ)</span>
                    </button>
                    {chairpersonSignatureDataUrl && (
                      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 py-1">
                        <img
                          src={chairpersonSignatureDataUrl}
                          alt="ፊርማ"
                          className="h-7 object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setChairpersonSignatureDataUrl('')}
                          className="text-rose-600 hover:text-rose-800 cursor-pointer"
                          title="ፊርማ አስወግድ"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500">
                    ባዶ ከተተወ በታተመው ካርድ ላይ በእጅ የሚፈረምበት መስመር ይኖራል።
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ተጨማሪ ማስታወሻ (አማራጭ)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  placeholder="ተጨማሪ መረጃ ካለ..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  ሰርዝ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0f2942] hover:bg-blue-900 text-white font-extrabold cursor-pointer"
                >
                  {editingRecord ? 'ማስተካከያ አስቀምጥ' : 'መዝግብ እና ካርድ አዘጋጅ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Birth Card Preview & Print Modal (single or ALL cards) */}
      {previewCards && previewCards.length > 0 && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col p-3 sm:p-6 overflow-y-auto print:static print:bg-white print:p-0 print:overflow-visible">
          <div className="max-w-5xl w-full mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden print:shadow-none print:rounded-none print:max-w-none">
            <div className="sticky top-0 z-10 bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex items-center gap-2 font-extrabold text-sm">
                <IdCard className="w-5 h-5 text-amber-300" />
                <span>
                  {previewCards.length === 1
                    ? `የልደት ካርድ — ${previewCards[0].childName}`
                    : `ሁሉም የልደት ካርዶች (${previewCards.length})`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex bg-white/10 p-0.5 rounded-xl gap-0.5 border border-white/15">
                  <button
                    type="button"
                    onClick={() => setColorMode('color')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      colorMode === 'color'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    በከለር
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorMode('bw')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      colorMode === 'bw'
                        ? 'bg-white text-slate-950'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    ያለ ከለር (B&amp;W)
                  </button>
                </div>
                {previewCards.length === 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const target = previewCards[0];
                        setPreviewCards(null);
                        openEditModal(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>አርም</span>
                    </button>
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() => handleExportSinglePng(previewCards[0])}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {exporting === 'png' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5" />
                      )}
                      <span>PNG</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={async () => {
                    setErrorMsg('');
                    setExporting(previewCards.length === 1 ? 'pdf_single' : 'pdf_all');
                    try {
                      await exportBirthCardsToPdf(previewCards, currentYear, undefined, colorMode);
                    } catch (err) {
                      console.error('Preview PDF export failed:', err);
                      setErrorMsg('የልደት ካርዱን በPDF ማውረድ አልተቻለም።');
                    } finally {
                      setExporting(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {exporting === 'pdf_single' || exporting === 'pdf_all' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>PDF አውርድ</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>አትም (Print)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCards(null)}
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                  aria-label="ዝጋ"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-6 bg-slate-100 print:bg-white print:p-0 print:space-y-0">
              {previewCards.map((rec, i) => (
                <div
                  key={rec.id}
                  className={i < previewCards.length - 1 ? 'break-after-page print:mb-0' : ''}
                >
                  <OfficialBirthCardView record={rec} colorMode={colorMode} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
