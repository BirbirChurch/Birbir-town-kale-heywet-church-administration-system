import React, { useState, useMemo } from 'react';
import {
  Shield,
  GraduationCap,
  ArrowLeft,
  Church,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  Lock,
  Building2,
  ChevronRight,
  HeartHandshake,
  Wallet,
  BookOpen,
  Users,
  Megaphone,
  Baby,
  Sprout,
  HandHeart,
  School,
  Globe,
  Ban,
  Landmark,
  Scale
} from 'lucide-react';
import { DualLiveClock } from './DualDate';
import {
  BlockedBrowserRule,
  BrowserClientInfo,
  FailedLoginAttemptRecord,
  OrgUnitId,
  Role,
  Teacher
} from '../types';
import { DEFAULT_CHAPELS, DEFAULT_CHAPEL_PINS } from '../constants/initialData';
import {
  DEFAULT_ORG_UNIT_PINS,
  ORG_UNIT_THEMES,
  getOrgUnitById,
  getOrgUnitChildren,
  getOrgUnitTheme
} from '../constants/churchStructure';
import { useLanguage } from '../context/LanguageContext';
import { ChurchLogoBadge } from './ChurchLogoBadge';
import { TextWeightControl } from './TextWeightControl';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginPortalProps {
  teachers: Teacher[];
  adminPin?: string;
  leaderPin?: string;
  childrenCoordinatorPin?: string;
  youthCoordinatorPin?: string;
  chapelPins?: { [chapelName: string]: string };
  unitPins?: { [unitId: string]: string };
  chapelList?: string[];
  blockedRule?: BlockedBrowserRule | null;
  currentBrowserInfo?: BrowserClientInfo;
  onFailedLoginAttempt?: (attempt: Omit<FailedLoginAttemptRecord, 'id'>) => void;
  onLoginSuccess: (
    role: Role,
    teacher?: Teacher,
    chapel?: string,
    unitId?: OrgUnitId
  ) => void;
}

export const LoginPortal: React.FC<LoginPortalProps> = ({
  teachers,
  adminPin = '1234',
  leaderPin = '5678',
  childrenCoordinatorPin = '5679',
  youthCoordinatorPin = '3214',
  chapelPins = DEFAULT_CHAPEL_PINS,
  unitPins = DEFAULT_ORG_UNIT_PINS,
  chapelList = DEFAULT_CHAPELS,
  blockedRule = null,
  currentBrowserInfo,
  onFailedLoginAttempt,
  onLoginSuccess
}) => {
  const { lang, setLang, t, unitName, chapelLabel } = useLanguage();
  const [activeMode, setActiveMode] = useState<'admin' | 'teacher' | 'unit' | null>(null);
  const [activeUnitId, setActiveUnitId] = useState<OrgUnitId | null>(null);
  const [chapelAuthMode, setChapelAuthMode] = useState<'dept' | 'single_chapel'>('single_chapel');
  const [childrenAuthMode, setChildrenAuthMode] = useState<'coordinator' | 'leader' | 'teacher'>('coordinator');
  const [youthAuthMode, setYouthAuthMode] = useState<'coordinator' | 'leader'>('coordinator');
  const [selectedChapel, setSelectedChapel] = useState<string>(chapelList[0] || DEFAULT_CHAPELS[0]);
  const [pinInput, setPinInput] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const generalAssemblyUnit = useMemo(() => getOrgUnitById('general_assembly')!, []);
  const auditorUnit = useMemo(() => getOrgUnitById('auditor')!, []);
  const eldersUnit = useMemo(() => getOrgUnitById('elders_council')!, []);
  const officeUnit = useMemo(() => getOrgUnitById('office')!, []);
  const officeChildren = useMemo(() => getOrgUnitChildren('office'), []);
  const spiritualUnit = useMemo(() => getOrgUnitById('spiritual_council')!, []);
  const spiritualChildren = useMemo(() => getOrgUnitChildren('spiritual_council'), []);

  const handleSelectAdmin = () => {
    setActiveMode('admin');
    setActiveUnitId(null);
    setPinInput('');
    setShowPin(false);
    setErrorMsg('');
  };

  const handleSelectUnit = (unitId: OrgUnitId) => {
    setActiveMode('unit');
    setActiveUnitId(unitId);
    setPinInput('');
    setShowPin(false);
    setErrorMsg('');
    if (unitId === 'children_ministry') {
      setChildrenAuthMode('coordinator');
    }
    if (unitId === 'youth_ministry') {
      setYouthAuthMode('coordinator');
    }
    if (unitId === 'chapels_dept') {
      setChapelAuthMode('single_chapel');
      if (chapelList.length > 0) setSelectedChapel(chapelList[0]);
    }
  };

  const handleBack = () => {
    setActiveMode(null);
    setActiveUnitId(null);
    setPinInput('');
    setShowPin(false);
    setErrorMsg('');
  };

  const recordFailedAttempt = (
    attemptedTarget: string,
    attemptedRoleOrUnit: string,
    enteredPinPreview: string
  ) => {
    if (!onFailedLoginAttempt || !currentBrowserInfo) return;
    onFailedLoginAttempt({
      timestamp: new Date().toISOString(),
      attemptedTarget,
      attemptedRoleOrUnit,
      enteredPinPreview,
      browserId: currentBrowserInfo.browserId,
      browserFingerprint: currentBrowserInfo.browserFingerprint,
      browserName: currentBrowserInfo.browserName,
      osName: currentBrowserInfo.osName,
      deviceType: currentBrowserInfo.deviceType,
      screenResolution: currentBrowserInfo.screenResolution,
      timezone: currentBrowserInfo.timezone,
      language: currentBrowserInfo.language,
      userAgent: currentBrowserInfo.userAgent
    });
  };

  const handleVerifyAndLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (blockedRule?.isBlocked) {
      setErrorMsg(
        t(
          'ይህ ብራውዘር በዋና አዲሚን ታግዷል፤ መግባት አይችሉም።',
          'This browser is blocked by the Administrator and cannot sign in.'
        )
      );
      return;
    }

    const entered = pinInput.trim();
    if (!entered) {
      setErrorMsg(t('እባክዎን የመግቢያ ቁልፍ (PIN) ያስገቡ!', 'Please enter your access PIN!'));
      return;
    }

    if (activeMode === 'admin') {
      const expected = String(adminPin || '1234').trim();
      if (entered === expected) {
        onLoginSuccess('admin');
      } else {
        recordFailedAttempt('ዋና አዲሚን (Super Admin)', 'admin', entered);
        setErrorMsg(t('የዋና አዲሚን መግቢያ ቁልፍ (PIN) ትክክል አይደለም!', 'Incorrect Super Admin PIN!'));
      }
      return;
    }

    if (activeMode === 'teacher' || (activeMode === 'unit' && activeUnitId === 'children_ministry' && childrenAuthMode === 'teacher')) {
      const matchedTeacher = teachers.find(
        (tItem) => String(tItem.pin || '').trim() !== '' && String(tItem.pin || '').trim() === entered
      );
      if (matchedTeacher) {
        onLoginSuccess('teacher', matchedTeacher, undefined, 'children_ministry');
      } else {
        recordFailedAttempt('የልጆች አገልግሎት › የሰንበት ት/ቤት መምህር', 'teacher', entered);
        setErrorMsg(t('ያስገቡት የመምህር የምስጥር ቁጥር (PIN) ትክክል አይደለም!', 'Invalid Sunday School teacher PIN!'));
      }
      return;
    }

    if (activeMode === 'unit' && activeUnitId) {
      const unitDef = getOrgUnitById(activeUnitId);
      if (!unitDef) return;

      if (activeUnitId === 'chapels_dept' && chapelAuthMode === 'single_chapel') {
        const expected = String(
          chapelPins?.[selectedChapel] || DEFAULT_CHAPEL_PINS[selectedChapel] || ''
        ).trim();
        if (expected && entered === expected) {
          onLoginSuccess('leader', undefined, selectedChapel, 'chapels_dept');
        } else {
          recordFailedAttempt(`ቻፕል › ${selectedChapel}`, `chapel:${selectedChapel}`, entered);
          setErrorMsg(
            t(
              `የ${selectedChapel} መግቢያ ቁልፍ (PIN) ትክክል አይደለም!`,
              `Incorrect access PIN for ${chapelLabel(selectedChapel)}!`
            )
          );
        }
        return;
      }

      if (activeUnitId === 'children_ministry' && childrenAuthMode === 'coordinator') {
        const expectedCoordinatorPin = String(childrenCoordinatorPin || '5679').trim();
        if (entered === expectedCoordinatorPin) {
          onLoginSuccess('children_coordinator', undefined, undefined, 'children_ministry');
        } else {
          recordFailedAttempt('የልጆች አገልግሎት አስተባባሪ', 'children_coordinator', entered);
          setErrorMsg(
            t(
              'የ"የልጆች አገልግሎት አስተባባሪ" መግቢያ ቁልፍ (PIN) ትክክል አይደለም! እባክዎ ዋና አዲሚንን ይጠይቁ።',
              'Incorrect Children Ministry Coordinator PIN! Please contact Super Admin.'
            )
          );
        }
        return;
      }

      if (activeUnitId === 'youth_ministry' && youthAuthMode === 'coordinator') {
        const expectedYouthCoordinatorPin = String(youthCoordinatorPin || '3214').trim();
        if (entered === expectedYouthCoordinatorPin) {
          onLoginSuccess('youth_coordinator', undefined, undefined, 'youth_ministry');
        } else {
          recordFailedAttempt('የወጣቶች አገልግሎት አስተባባሪ', 'youth_coordinator', entered);
          setErrorMsg(
            t(
              'የ"የወጣቶች አገልግሎት አስተባባሪ" መግቢያ ቁልፍ (PIN) ትክክል አይደለም! እባክዎ ዋና አዲሚንን ይጠይቁ።',
              'Incorrect Youth Ministry Coordinator PIN! Please contact Super Admin.'
            )
          );
        }
        return;
      }

      const expectedUnitPin =
        activeUnitId === 'children_ministry'
          ? String(unitPins?.children_ministry || leaderPin || unitDef.defaultPin).trim()
          : String(unitPins?.[activeUnitId] || unitDef.defaultPin).trim();

      if (entered === expectedUnitPin) {
        onLoginSuccess('leader', undefined, undefined, activeUnitId);
      } else {
        const targetLabel =
          activeUnitId === 'youth_ministry'
            ? 'የወጣቶች አገልግሎት › የመሪዎች ገጽ'
            : activeUnitId === 'chapels_dept'
            ? 'የ10ሩ ቻፕሎች መምሪያ መሪ'
            : unitDef.name;
        recordFailedAttempt(targetLabel, activeUnitId, entered);
        setErrorMsg(
          t(
            `የ"${unitDef.name}" መግቢያ ቁልፍ (PIN) ትክክል አይደለም! እባክዎ ዋና አዲሚንን ይጠይቁ።`,
            `Incorrect access PIN for "${unitName(unitDef.id, unitDef.name)}"!`
          )
        );
      }
    }
  };

  const activeUnit = activeUnitId ? getOrgUnitById(activeUnitId) : null;

  const getUnitIcon = (id: OrgUnitId, className = 'w-4 h-4') => {
    switch (id) {
      case 'general_assembly':
        return <Landmark className={className} />;
      case 'auditor':
        return <Scale className={className} />;
      case 'elders_council':
        return <Shield className={className} />;
      case 'office':
        return <Building2 className={className} />;
      case 'holistic_community':
        return <HandHeart className={className} />;
      case 'admin_finance':
        return <Wallet className={className} />;
      case 'spiritual_council':
        return <BookOpen className={className} />;
      case 'evangelism':
        return <Megaphone className={className} />;
      case 'deacons':
        return <HeartHandshake className={className} />;
      case 'women_ministry':
        return <Users className={className} />;
      case 'youth_ministry':
        return <Users className={className} />;
      case 'children_ministry':
        return <Baby className={className} />;
      case 'chapels_dept':
        return <Church className={className} />;
      case 'love_compassion':
        return <HeartHandshake className={className} />;
      case 'development':
        return <Sprout className={className} />;
      case 'bible_school':
        return <BookOpen className={className} />;
      case 'rehoboth_school':
        return <School className={className} />;
      case 'men_fellowship':
        return <Users className={className} />;
      case 'women_fellowship':
        return <Users className={className} />;
      case 'youth_children_dev_et1004':
        return <Sprout className={className} />;
      default:
        return <Building2 className={className} />;
    }
  };

  const getHeaderMeta = () => {
    if (activeMode === 'admin') {
      return {
        title: t('የዋና አዲሚን መቆጣጠሪያ መግቢያ (Super Admin)', 'Super Admin Control Login'),
        subtitle: t(
          'ሁሉንም መምሪያዎች፣ ቻፕሎች፣ ሰንበት ት/ቤት እና PIN ቁልፎችን ለመቆጣጠር የዋና አዲሚን PIN ያስገቡ',
          'Enter the Super Admin PIN to manage all ministries, chapels, Sunday school, and access PINs'
        ),
        headerBg: 'bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950',
        buttonBg: 'bg-blue-900 hover:bg-blue-800',
        ringClass: 'focus:ring-blue-700',
        icon: <Shield className="w-6 h-6 text-amber-300" />
      };
    }
    if (activeMode === 'teacher') {
      return {
        title: t('የልጆች አገልግሎት › የሰንበት ት/ቤት መምህራን መግቢያ', 'Children Ministry › Sunday School Teachers Login'),
        subtitle: t(
          'በዋና አዲሚን ወይም በልጆች አገልግሎት የተሰጠዎትን የግል ምስጥር ቁጥር (PIN) ያስገቡ',
          'Enter your personal teacher PIN assigned by Super Admin or Children Coordinator'
        ),
        headerBg: 'bg-gradient-to-br from-indigo-900 via-violet-950 to-slate-900',
        buttonBg: 'bg-indigo-800 hover:bg-indigo-700',
        ringClass: 'focus:ring-indigo-600',
        icon: <GraduationCap className="w-6 h-6 text-indigo-200" />
      };
    }
    if (activeUnit) {
      const theme = getOrgUnitTheme(activeUnit.id);
      const unitSubtitle =
        activeUnit.id === 'general_assembly'
          ? t(
              'ከሁሉም የበላይ ከፍተኛ የሥልጣን አካል · አንቀጽ 20–21 (በዓመት 2 ጊዜ መደበኛ ስብሰባ)',
              'Supreme Governing Authority · Articles 20–21 (Biannual Regular Sessions)'
            )
          : activeUnit.id === 'auditor'
          ? t(
              'ከጠቅላላ ጉባኤ በታች · ገለልተኛ የፋይናንስና የንብረት ቁጥጥር (2–3 አባላት · አንቀጽ 37)',
              'Subordinate to General Assembly · Independent Audit Committee (2–3 Members · Art. 37)'
            )
          : '';
      return {
        title: unitName(activeUnit.id, activeUnit.name),
        subtitle: unitSubtitle,
        headerBg: theme.loginHeaderBg,
        buttonBg: `${theme.buttonBg} ${theme.buttonHover}`,
        ringClass: theme.ringClass,
        icon: getUnitIcon(activeUnit.id, 'w-6 h-6 text-white')
      };
    }
    return {
      title: t('መግቢያ', 'Sign In'),
      subtitle: '',
      headerBg: 'bg-slate-900',
      buttonBg: 'bg-blue-900 hover:bg-blue-800',
      ringClass: 'focus:ring-blue-600',
      icon: <KeyRound className="w-6 h-6 text-white" />
    };
  };

  const generalAssemblyTheme = ORG_UNIT_THEMES.general_assembly;
  const auditorTheme = ORG_UNIT_THEMES.auditor;
  const eldersTheme = ORG_UNIT_THEMES.elders_council;
  const officeTheme = ORG_UNIT_THEMES.office;
  const spiritualTheme = ORG_UNIT_THEMES.spiritual_council;

  if (blockedRule?.isBlocked) {
    return (
      <div className="max-w-xl mx-auto py-8 px-4 sm:px-6 w-full">
        <div className="bg-white border-2 border-rose-300 rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-gradient-to-r from-rose-950 via-rose-900 to-red-900 text-white p-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <ChurchLogoBadge className="w-12 h-12 rounded-xl" />
              <div className="w-10 h-10 rounded-xl bg-rose-700/70 border border-rose-300/40 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5 text-rose-100" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold">
                  {t('ይህ ብራውዘር በአዲሚን ታግዷል', 'Browser Access Blocked')}
                </h2>
                <p className="text-xs text-rose-100 mt-0.5">
                  {t(
                    'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን — የደህንነት ጥበቃ',
                    'Birbir Town Kale Heywet Church — Security Enforcement'
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <TextWeightControl variant="compact" />
              <div className="flex items-center gap-1 bg-white/10 border border-white/20 rounded-xl p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setLang('am')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    lang === 'am' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                  }`}
                >
                  አማ
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    lang === 'en' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4 text-xs">
            <p className="text-slate-700 font-semibold leading-relaxed">
              {t(
                'በዚህ ብራውዘር ወደ ሲስተሙ መግባት በዋና አዲሚን (Super Admin) ታግዷል። መልሶ መግባት የሚቻለው አዲሚኑ በአዲሚን ገጽ ላይ ሲፈቅድልዎ ብቻ ነው።',
                'Sign-in access from this browser has been blocked by the Super Admin. Access can only be restored once the Admin clicks Allow on the Admin panel.'
              )}
            </p>

            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-1.5 text-rose-950">
              <div>
                <span className="font-bold">{t('ብራውዘር / መሣሪያ፦ ', 'Browser / Device: ')}</span>
                <span className="font-extrabold">
                  {currentBrowserInfo?.browserName || blockedRule.browserName} ({currentBrowserInfo?.osName || blockedRule.osName})
                </span>
              </div>
              <div>
                <span className="font-bold">{t('የብራውዘር መለያ ID፦ ', 'Browser ID: ')}</span>
                <span className="font-mono font-bold">{currentBrowserInfo?.browserId || blockedRule.browserId}</span>
              </div>
              {blockedRule.reason && (
                <div>
                  <span className="font-bold">{t('ምክንያት፦ ', 'Reason: ')}</span>
                  <span>{blockedRule.reason}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-2 sm:px-4 w-full">
      {!activeMode ? (
        <div className="space-y-5">
          {/* Authoritative Church Hero Header: Primary identity locked cleanly at top, single-line utility bar below */}
          <section className="bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 text-white border border-indigo-800/80 border-b-2 border-b-amber-400/80 rounded-2xl shadow-lg overflow-hidden">
            {/* Tier 1: Primary Church Identity & Live Clock */}
            <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 border-b border-white/10">
              <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
                <ChurchLogoBadge className="w-13 h-13 sm:w-15 sm:h-15 rounded-2xl shrink-0 ring-2 ring-amber-400/40 shadow-md" />
                <div className="min-w-0 flex-1">
                  <h1
                    title={t('የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን', 'Birbir Town Kale Heywet Church')}
                    className="text-[clamp(16px,2.2vw,26px)] font-extrabold text-white tracking-tight leading-tight sm:whitespace-nowrap truncate"
                  >
                    {t('የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን', 'Birbir Town Kale Heywet Church')}
                  </h1>
                  <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                    <p
                      title={t(
                        'የአጥቢያ ቤተ ክርስቲያን መዋቅር — እያንዳንዱ አገልግሎት በራሱ ገጽ እና መግቢያ ቁልፍ (PIN)',
                        'Local Church Structure — Independent workspace & PIN login for every ministry & chapel'
                      )}
                      className="text-xs sm:text-[13px] text-blue-100/85 flex items-center gap-1.5 leading-snug min-w-0"
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="truncate">
                        {t(
                          'የአጥቢያ ቤተ ክርስቲያን መዋቅር — እያንዳንዱ አገልግሎት በራሱ ገጽ እና መግቢያ ቁልፍ (PIN)',
                          'Local Church Structure — Independent workspace & PIN login for every ministry & chapel'
                        )}
                      </span>
                    </p>
                    <DualLiveClock variant="login" className="!mt-0 shrink-0" />
                  </div>
                </div>
              </div>
            </div>

            {/* Tier 2: Dedicated Single-Line Preferences & Admin Toolbar */}
            <div className="px-4 sm:px-6 py-2.5 bg-slate-950/55 flex items-center justify-between gap-2 overflow-x-auto">
              <div className="flex items-center gap-2 shrink-0">
                {/* Bilingual Language Switcher */}
                <div className="flex items-center gap-1 bg-white/10 border border-white/20 rounded-xl p-0.5 shrink-0">
                  <Globe className="w-3.5 h-3.5 text-amber-300 ml-1.5 mr-0.5 shrink-0" />
                  <button
                    type="button"
                    onClick={() => setLang('am')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                      lang === 'am' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                    }`}
                  >
                    አማርኛ
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                      lang === 'en' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                    }`}
                  >
                    English
                  </button>
                </div>

                <TextWeightControl variant="login" />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <PWAInstallButton variant="login" />

                <button
                  type="button"
                  onClick={handleSelectAdmin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('የዋና አዲሚን ገጽ', 'Super Admin')}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Organizational Portal Directory Card */}
          <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
            {/* Level 1: Supreme Authority — General Assembly (ጠቅላላ ጉባኤ) */}
            <div
              className={`px-4 sm:px-6 py-3.5 border-b border-indigo-200/80 ${generalAssemblyTheme.surfaceBg} flex items-center justify-between gap-3`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl ${generalAssemblyTheme.iconBg} ${generalAssemblyTheme.iconText} flex items-center justify-center shrink-0 shadow-xs ring-2 ring-amber-400/50`}
                >
                  {getUnitIcon('general_assembly', 'w-5 h-5')}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2
                      title={unitName(generalAssemblyUnit.id, generalAssemblyUnit.name)}
                      className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug whitespace-nowrap truncate"
                    >
                      {unitName(generalAssemblyUnit.id, generalAssemblyUnit.name)}
                    </h2>
                    <span className="hidden sm:inline-block text-[11px] font-bold text-indigo-800 whitespace-nowrap shrink-0">
                      · {t('ከሁሉም የበላይ · አንቀጽ 20–21', 'Supreme Authority · Art. 20–21')}
                    </span>
                  </div>
                  <p
                    title={t(
                      'የአጥቢያ ቤተ ክርስቲያን ከፍተኛ የሥልጣን አካል — በዓመት 2 ጊዜ መደበኛ ስብሰባ፣ በጀት ማጽደቅና የሽማግሌዎች/ኦዲተር ሪፖርት ቁጥጥር',
                      'Highest church governing body — Biannual regular sessions, budget ratification, and oversight of Elders & Auditor'
                    )}
                    className="text-[11px] text-slate-600 font-medium mt-0.5 truncate"
                  >
                    {t(
                      'የአጥቢያ ቤተ ክርስቲያን ከፍተኛ የሥልጣን አካል — በዓመት 2 ጊዜ መደበኛ ስብሰባ፣ በጀት ማጽደቅና የሽማግሌዎች/ኦዲተር ሪፖርት ቁጥጥር',
                      'Highest church governing body — Biannual regular sessions, budget ratification, and oversight of Elders & Auditor'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectUnit('general_assembly')}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl ${generalAssemblyTheme.buttonBg} ${generalAssemblyTheme.buttonHover} text-white text-xs font-extrabold transition shadow-xs cursor-pointer shrink-0 whitespace-nowrap`}
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{t('ግባ', 'Enter')}</span>
              </button>
            </div>

            {/* Level 2: Direct Subordinate Tier Under General Assembly — Independent Auditor & Elders Council */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200/90 bg-slate-50/70">
              <div className="pl-3 sm:pl-4 border-l-2 border-indigo-300/90 grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Branch A: Independent Auditor (Direct to General Assembly, Art. 37) */}
                <div
                  className={`p-3.5 rounded-xl border ${auditorTheme.surfaceBg} ${auditorTheme.surfaceBorder} flex items-center justify-between gap-3 shadow-2xs min-w-0`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl ${auditorTheme.iconBg} ${auditorTheme.iconText} flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {getUnitIcon('auditor', 'w-4 h-4')}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        title={unitName(auditorUnit.id, auditorUnit.name)}
                        className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug whitespace-nowrap truncate"
                      >
                        {unitName(auditorUnit.id, auditorUnit.name)}
                      </h3>
                      <p
                        title={t(
                          'ከጠቅላላ ጉባኤ በታች · ገለልተኛ (2–3 አባላት · አንቀጽ 37)',
                          'Under General Assembly · Independent (2–3 Members · Art. 37)'
                        )}
                        className="text-[11px] text-slate-600 font-medium mt-0.5 truncate"
                      >
                        {t(
                          'ከጠቅላላ ጉባኤ በታች · ገለልተኛ (2–3 አባላት · አንቀጽ 37)',
                          'Under General Assembly · Independent (2–3 Members · Art. 37)'
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectUnit('auditor')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl ${auditorTheme.buttonBg} ${auditorTheme.buttonHover} text-white text-xs font-extrabold transition shadow-xs cursor-pointer shrink-0 whitespace-nowrap`}
                  >
                    <KeyRound className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                    <span>{t('ግባ', 'Enter')}</span>
                  </button>
                </div>

                {/* Branch B: Elders Council (Executive & Spiritual Leadership Under General Assembly, Art. 22–25) */}
                <div
                  className={`p-3.5 rounded-xl border ${eldersTheme.surfaceBg} ${eldersTheme.surfaceBorder} flex items-center justify-between gap-3 shadow-2xs min-w-0`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl ${eldersTheme.iconBg} ${eldersTheme.iconText} flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {getUnitIcon('elders_council', 'w-4 h-4')}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        title={unitName(eldersUnit.id, eldersUnit.name)}
                        className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug whitespace-nowrap truncate"
                      >
                        {unitName(eldersUnit.id, eldersUnit.name)}
                      </h3>
                      <p
                        title={t(
                          'ከጠቅላላ ጉባኤ በታች · አስፈጻሚና መንፈሳዊ አመራር (አንቀጽ 22–25)',
                          'Under General Assembly · Executive & Spiritual Governance (Art. 22–25)'
                        )}
                        className="text-[11px] text-slate-600 font-medium mt-0.5 truncate"
                      >
                        {t(
                          'ከጠቅላላ ጉባኤ በታች · አስፈጻሚና መንፈሳዊ አመራር (አንቀጽ 22–25)',
                          'Under General Assembly · Executive & Spiritual Governance (Art. 22–25)'
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectUnit('elders_council')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl ${eldersTheme.buttonBg} ${eldersTheme.buttonHover} text-white text-xs font-extrabold transition shadow-xs cursor-pointer shrink-0 whitespace-nowrap`}
                  >
                    <KeyRound className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{t('ግባ', 'Enter')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Level 3: Two-Column Balanced Organizational Branches Under Elders Council */}
            <div className="p-4 sm:p-5 bg-slate-50/40 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Branch 1: Church Office (5 columns) */}
              <div className="lg:col-span-5 space-y-2.5 min-w-0">
                <div
                  className={`flex items-center justify-between gap-2.5 p-3.5 rounded-xl border shadow-2xs ${officeTheme.surfaceBg} ${officeTheme.surfaceBorder}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl ${officeTheme.iconBg} ${officeTheme.iconText} flex items-center justify-center shrink-0`}
                    >
                      {getUnitIcon('office', 'w-4 h-4')}
                    </div>
                    <h3
                      title={unitName(officeUnit.id, officeUnit.name)}
                      className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug whitespace-nowrap truncate"
                    >
                      {unitName(officeUnit.id, officeUnit.name)}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectUnit('office')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl ${officeTheme.buttonBg} ${officeTheme.buttonHover} text-white text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap`}
                  >
                    <KeyRound className="w-3.5 h-3.5 text-indigo-200 shrink-0" />
                    <span>{t('ግባ', 'Enter')}</span>
                  </button>
                </div>

                {/* Compact stack under Office */}
                <div className="relative pl-3.5 ml-3 space-y-1.5 border-l border-indigo-200/90">
                  {officeChildren.map((child) => {
                    const tTheme = getOrgUnitTheme(child.id);
                    const nestedChildren = getOrgUnitChildren(child.id);
                    return (
                      <div key={child.id} className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => handleSelectUnit(child.id)}
                          title={unitName(child.id, child.name)}
                          className={`w-full text-left px-3 py-2.5 min-h-[42px] rounded-xl border transition duration-150 flex items-center justify-between gap-2 cursor-pointer group ${tTheme.surfaceBg} ${tTheme.surfaceBorder} ${tTheme.surfaceHover}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div
                              className={`w-7 h-7 rounded-lg ${tTheme.iconBg} ${tTheme.iconText} flex items-center justify-center shrink-0`}
                            >
                              {getUnitIcon(child.id, 'w-3.5 h-3.5')}
                            </div>
                            <span className="font-extrabold text-xs sm:text-[13px] text-slate-900 truncate whitespace-nowrap">
                              {unitName(child.id, child.name)}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-0.5 text-[11px] font-bold shrink-0 whitespace-nowrap ${tTheme.subtleText}`}
                          >
                            <span>{t('ግባ', 'Enter')}</span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </button>

                        {nestedChildren.length > 0 && (
                          <div className="pl-3.5 ml-2.5 space-y-1.5 border-l border-emerald-200">
                            {nestedChildren.map((subChild) => {
                              const sTheme = getOrgUnitTheme(subChild.id);
                              return (
                                <button
                                  key={subChild.id}
                                  type="button"
                                  onClick={() => handleSelectUnit(subChild.id)}
                                  title={unitName(subChild.id, subChild.name)}
                                  className={`w-full text-left px-3 py-2 min-h-[40px] rounded-xl border transition duration-150 flex items-center justify-between gap-2 cursor-pointer group ${sTheme.surfaceBg} ${sTheme.surfaceBorder} ${sTheme.surfaceHover}`}
                                >
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <div
                                      className={`w-6 h-6 rounded-lg ${sTheme.iconBg} ${sTheme.iconText} flex items-center justify-center shrink-0`}
                                    >
                                      {getUnitIcon(subChild.id, 'w-3.5 h-3.5')}
                                    </div>
                                    <span className="font-extrabold text-xs text-slate-900 truncate whitespace-nowrap">
                                      {unitName(subChild.id, subChild.name)}
                                    </span>
                                  </div>
                                  <span
                                    className={`inline-flex items-center gap-0.5 text-[11px] font-bold shrink-0 whitespace-nowrap ${sTheme.subtleText}`}
                                  >
                                    <span>{t('ግባ', 'Enter')}</span>
                                    <ChevronRight className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Branch 2: Spiritual Sector Council (7 columns, balanced 2-column sub-grid so 12 ministries fit cleanly alongside Office) */}
              <div className="lg:col-span-7 space-y-2.5 min-w-0">
                <div
                  className={`flex items-center justify-between gap-2.5 p-3.5 rounded-xl border shadow-2xs ${spiritualTheme.surfaceBg} ${spiritualTheme.surfaceBorder}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl ${spiritualTheme.iconBg} ${spiritualTheme.iconText} flex items-center justify-center shrink-0`}
                    >
                      {getUnitIcon('spiritual_council', 'w-4 h-4')}
                    </div>
                    <h3
                      title={unitName(spiritualUnit.id, spiritualUnit.name)}
                      className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug whitespace-nowrap truncate"
                    >
                      {unitName(spiritualUnit.id, spiritualUnit.name)}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectUnit('spiritual_council')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl ${spiritualTheme.buttonBg} ${spiritualTheme.buttonHover} text-white text-xs font-bold transition cursor-pointer shrink-0 whitespace-nowrap`}
                  >
                    <KeyRound className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                    <span>{t('ግባ', 'Enter')}</span>
                  </button>
                </div>

                {/* Compact 2-column grid under Spiritual Sector Council */}
                <div className="pl-3.5 ml-3 border-l border-sky-200/90 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {spiritualChildren.map((child) => {
                    const tTheme = getOrgUnitTheme(child.id);
                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => handleSelectUnit(child.id)}
                        title={unitName(child.id, child.name)}
                        className={`w-full text-left px-3 py-2.5 min-h-[42px] rounded-xl border transition duration-150 flex items-center justify-between gap-2 cursor-pointer group min-w-0 ${tTheme.surfaceBg} ${tTheme.surfaceBorder} ${tTheme.surfaceHover}`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <div
                            className={`w-7 h-7 rounded-lg ${tTheme.iconBg} ${tTheme.iconText} flex items-center justify-center shrink-0`}
                          >
                            {getUnitIcon(child.id, 'w-3.5 h-3.5')}
                          </div>
                          <span className="font-extrabold text-xs sm:text-[13px] text-slate-900 truncate whitespace-nowrap">
                            {unitName(child.id, child.name)}
                          </span>
                        </div>
                        <ChevronRight className={`w-4 h-4 opacity-70 shrink-0 group-hover:translate-x-0.5 transition-transform ${tTheme.subtleText}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* Role / Unit + PIN Entry Card with Distinct Color Header */
        (() => {
          const hdr = getHeaderMeta();
          return (
            <div className="max-w-xl mx-auto bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-md">
              <div className={`${hdr.headerBg} text-white p-6 sm:p-7`}>
                <div className="flex items-center justify-between gap-3 mb-5">
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-white font-bold transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{t('ወደ ዋናው መዋቅር መግቢያ ተመለስ', 'Back to Structure Directory')}</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <TextWeightControl variant="compact" />
                    <div className="flex items-center gap-1 bg-white/10 border border-white/20 rounded-xl p-0.5">
                      <button
                        type="button"
                        onClick={() => setLang('am')}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                          lang === 'am' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                        }`}
                      >
                        አማ
                      </button>
                      <button
                        type="button"
                        onClick={() => setLang('en')}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                          lang === 'en' ? 'bg-amber-400 text-slate-950' : 'text-white hover:bg-white/10'
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <ChurchLogoBadge className="w-12 h-12 rounded-xl" />
                  <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    {hdr.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg sm:text-xl font-extrabold text-white">{hdr.title}</h3>
                    {hdr.subtitle && (
                      <p className="text-xs text-white/85 mt-1 leading-relaxed">{hdr.subtitle}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-7">
                {errorMsg && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyAndLogin} className="space-y-4">
                  {/* Chapel Selector for Chapels Department */}
                  {activeMode === 'unit' && activeUnitId === 'chapels_dept' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 p-1 bg-amber-50/80 border border-amber-200 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setChapelAuthMode('single_chapel');
                            setErrorMsg('');
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                            chapelAuthMode === 'single_chapel'
                              ? 'bg-amber-600 text-white'
                              : 'text-amber-900 hover:bg-amber-100/70'
                          }`}
                        >
                          {t('የአንድ ቻፕል መግቢያ (ከ10ሩ)', 'Single Chapel Login (1 of 10)')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChapelAuthMode('dept');
                            setErrorMsg('');
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                            chapelAuthMode === 'dept'
                              ? 'bg-amber-600 text-white'
                              : 'text-amber-900 hover:bg-amber-100/70'
                          }`}
                        >
                          {t('የሁሉም 10 ቻፕሎች መሪ', 'All 10 Chapels Director')}
                        </button>
                      </div>

                      {chapelAuthMode === 'single_chapel' && (
                        <div>
                          <label className="block text-xs font-bold text-slate-800 mb-2">
                            {t('የሚመሩትን ቻፕል ይምረጡ፦', 'Select your Chapel:')}
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {chapelList.map((ch) => (
                              <button
                                key={`direct_ch_${ch}`}
                                type="button"
                                onClick={() => {
                                  setSelectedChapel(ch);
                                  setErrorMsg('');
                                }}
                                className={`p-2.5 rounded-xl border text-left transition font-extrabold text-xs flex items-center justify-between cursor-pointer ${
                                  selectedChapel === ch
                                    ? 'border-amber-600 bg-amber-50 text-amber-950'
                                    : 'border-slate-200 hover:border-amber-300 hover:bg-amber-50/40 text-slate-700'
                                }`}
                              >
                                <span className="leading-snug break-words">{chapelLabel(ch)}</span>
                                {selectedChapel === ch && (
                                  <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Children Ministry: Coordinator vs Leader vs Sunday School Teacher Switcher */}
                  {activeMode === 'unit' && activeUnitId === 'children_ministry' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-cyan-50 border border-cyan-200 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setChildrenAuthMode('coordinator');
                            setErrorMsg('');
                          }}
                          className={`py-2 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            childrenAuthMode === 'coordinator'
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'text-emerald-950 hover:bg-emerald-100/70'
                          }`}
                        >
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('የልጆች አገልግሎት አስተባባሪ', 'Children Coordinator')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChildrenAuthMode('leader');
                            setErrorMsg('');
                          }}
                          className={`py-2 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            childrenAuthMode === 'leader'
                              ? 'bg-cyan-700 text-white shadow-xs'
                              : 'text-cyan-950 hover:bg-cyan-100/70'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('የልጆች አገልግሎት አመራር', 'Children Leadership')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChildrenAuthMode('teacher');
                            setErrorMsg('');
                          }}
                          className={`py-2 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            childrenAuthMode === 'teacher'
                              ? 'bg-indigo-700 text-white shadow-xs'
                              : 'text-indigo-950 hover:bg-indigo-100/70'
                          }`}
                        >
                          <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('የመምህራን መግቢያ', 'Teachers Login')}</span>
                        </button>
                      </div>

                      {childrenAuthMode === 'coordinator' && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-semibold">
                          {t(
                            'የልጆች አገልግሎት አስተባባሪ ገጹን ሙሉ በሙሉ የመቆጣጠር፣ የማስተዳደር፣ የማረም፣ አዳዲስ መረጃዎችንና መምህራንን የመጨመር ሙሉ ኃላፊነት አለው።',
                            'The Children Ministry Coordinator has full authority to control, manage, edit, add students & teachers, and oversee everything on this portal.'
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Youth Ministry: Coordinator vs Leaders Switcher */}
                  {activeMode === 'unit' && activeUnitId === 'youth_ministry' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1 bg-purple-50 border border-purple-200 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setYouthAuthMode('coordinator');
                            setErrorMsg('');
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            youthAuthMode === 'coordinator'
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'text-emerald-950 hover:bg-emerald-100/70'
                          }`}
                        >
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('የወጣቶች አገልግሎት አስተባባሪ ገጽ', 'Youth Coordinator Page')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setYouthAuthMode('leader');
                            setErrorMsg('');
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            youthAuthMode === 'leader'
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'text-purple-950 hover:bg-purple-100/70'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('የወጣቶች አገልግሎት መሪዎች ገጽ', 'Youth Leaders Page')}</span>
                        </button>
                      </div>

                      {youthAuthMode === 'coordinator' ? (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-semibold">
                          {t(
                            'የወጣቶች አገልግሎት አስተባባሪ የአስተባባሪ ገጽን፣ የመሪዎች ገጽን፣ የመዘምራን ህብረትን፣ የመዝሙር መሪዎችን፣ የደቀ መዝሙርነት ትምህርትንና PIN ቁልፎችን ሙሉ በሙሉ ያስተዳድራል።',
                            'Youth Ministry Coordinator oversees the Coordinator Page, Leaders Page, Choirs, Worship Leaders, Discipleship Trainings, and PIN access.'
                          )}
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 text-[11px] font-semibold">
                          {t(
                            'የመሪዎች ገጽ የወጣቶች አባላትን፣ 7ቱን የመዘምራን ህብረቶች፣ የመዝሙር መሪዎች ህብረትንና የደቀ መዝሙርነት ትምህርቶችን ለማስተዳደር ያገለግላል።',
                            'Youth Leaders Page manages Youth members, Choir fellowships, Worship Leaders fellowship, and Discipleship trainings.'
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* PIN Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-slate-700" />
                      <span>
                        {activeMode === 'unit' && activeUnitId === 'chapels_dept' && chapelAuthMode === 'single_chapel'
                          ? t(`የ${selectedChapel} መግቢያ ቁልፍ (PIN) ያስገቡ፦`, `Enter PIN for ${chapelLabel(selectedChapel)}:`)
                          : activeMode === 'teacher' || (activeMode === 'unit' && activeUnitId === 'children_ministry' && childrenAuthMode === 'teacher')
                          ? t('የመምህር የግል ምስጥር ቁጥር (PIN) ያስገቡ፦', 'Enter Teacher Personal PIN:')
                          : activeMode === 'unit' && activeUnitId === 'children_ministry' && childrenAuthMode === 'coordinator'
                          ? t('የልጆች አገልግሎት አስተባባሪ መግቢያ ቁልፍ (PIN) ያስገቡ፦', 'Enter Children Coordinator PIN:')
                          : activeMode === 'unit' && activeUnitId === 'youth_ministry' && youthAuthMode === 'coordinator'
                          ? t('የወጣቶች አገልግሎት አስተባባሪ መግቢያ ቁልፍ (PIN) ያስገቡ፦', 'Enter Youth Coordinator PIN:')
                          : activeMode === 'unit' && activeUnitId === 'youth_ministry' && youthAuthMode === 'leader'
                          ? t('የወጣቶች አገልግሎት መሪዎች መግቢያ ቁልፍ (PIN) ያስገቡ፦', 'Enter Youth Leaders PIN:')
                          : activeUnit
                          ? t(`የ${activeUnit.name} መግቢያ ቁልፍ (PIN) ያስገቡ፦`, `Enter PIN for ${unitName(activeUnit.id, activeUnit.name)}:`)
                          : t('የዋና አዲሚን መግቢያ ቁልፍ (PIN) ያስገቡ፦', 'Enter Super Admin PIN:')}
                      </span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPin ? 'text' : 'password'}
                        value={pinInput}
                        onChange={(e) => {
                          setPinInput(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder={t('የመግቢያ ቁልፍ (PIN) ይጻፉ...', 'Enter PIN...')}
                        autoFocus
                        className={`w-full px-4 py-3 pr-11 border border-slate-300 rounded-xl text-sm font-mono font-bold tracking-widest focus:outline-none focus:ring-2 ${hdr.ringClass} bg-slate-50 focus:bg-white`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPin(!showPin)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        title={showPin ? t('ደብቅ', 'Hide') : t('አሳይ', 'Show')}
                      >
                        {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className={`w-full ${hdr.buttonBg} text-white font-bold py-3 px-4 rounded-xl transition duration-200 cursor-pointer flex items-center justify-center gap-2`}
                  >
                    <span>{t('አረጋግጥና ግባ', 'Verify & Enter')}</span>
                    <Check className="w-4 h-4 text-amber-300" />
                  </button>
                </form>
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
};

