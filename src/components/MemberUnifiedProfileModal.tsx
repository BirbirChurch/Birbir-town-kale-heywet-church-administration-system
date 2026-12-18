import React, { useMemo, useState } from 'react';
import {
  X,
  BookOpen,
  Briefcase,
  Crown,
  Flame,
  HeartHandshake,
  Award,
  ArrowRightLeft,
  Wrench,
  FileText,
  Edit2,
  Printer,
  Copy,
  Check,
  MapPin,
  PhoneCall,
  Users
} from 'lucide-react';
import {
  ChurchMember,
  ChurchMemberActivityCategory,
  ChurchMemberSectorLinkRecord
} from '../types';
import { MemberMinistryProfile, EVANGELISM_MASTER_STATUS_META } from '../utils/memberMinistryProfile';
import { PersonAvatarBadge } from './PersonAvatarBadge';
import { DualDateBadge } from './DualDate';
import { copyTextSafely } from '../utils/clipboard';

interface MemberUnifiedProfileModalProps {
  member: ChurchMember | null;
  profile?: MemberMinistryProfile;
  onClose: () => void;
  onEditMember?: (member: ChurchMember) => void;
}

type CategoryFilterKey = 'all' | ChurchMemberActivityCategory;

const CATEGORY_META: Record<
  ChurchMemberActivityCategory,
  { labelAm: string; icon: React.ComponentType<{ className?: string }>; badgeTone: string }
> = {
  ministry: {
    labelAm: 'አገልግሎት',
    icon: Briefcase,
    badgeTone: 'text-indigo-800 bg-indigo-50 border-indigo-200'
  },
  education: {
    labelAm: 'ትምህርት / ስልጠና',
    icon: BookOpen,
    badgeTone: 'text-teal-800 bg-teal-50 border-teal-200'
  },
  leadership: {
    labelAm: 'መሪነት',
    icon: Crown,
    badgeTone: 'text-amber-900 bg-amber-50 border-amber-200'
  },
  evangelism: {
    labelAm: 'ወንጌል ተልዕኮ',
    icon: Flame,
    badgeTone: 'text-rose-800 bg-rose-50 border-rose-200'
  },
  compassion: {
    labelAm: 'ርኅራሄ / ድጋፍ',
    icon: HeartHandshake,
    badgeTone: 'text-emerald-800 bg-emerald-50 border-emerald-200'
  },
  movement: {
    labelAm: 'መሸኛ / ሞት / ጋብቻ',
    icon: ArrowRightLeft,
    badgeTone: 'text-sky-900 bg-sky-50 border-sky-200'
  },
  award: {
    labelAm: 'ሽልማት',
    icon: Award,
    badgeTone: 'text-purple-800 bg-purple-50 border-purple-200'
  },
  work: {
    labelAm: 'የተከናወነ ስራ',
    icon: Wrench,
    badgeTone: 'text-slate-800 bg-slate-100 border-slate-200'
  },
  registry: {
    labelAm: 'መዝገብ / ሰነድ',
    icon: FileText,
    badgeTone: 'text-slate-700 bg-slate-50 border-slate-200'
  }
};

export const MemberUnifiedProfileModal: React.FC<MemberUnifiedProfileModalProps> = ({
  member,
  profile,
  onClose,
  onEditMember
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterKey>('all');
  const [selectedSector, setSelectedSector] = useState<string>('all');
  const [copiedCode, setCopiedCode] = useState(false);

  const records: ChurchMemberSectorLinkRecord[] = useMemo(() => {
    if (!member) return [];
    const raw = profile?.linkedSectorRecords || member.linkedSectorRecords || [];
    return [...raw].sort((a, b) => {
      const da = a.date || a.periodOrYear || '';
      const db = b.date || b.periodOrYear || '';
      if (da !== db) return db.localeCompare(da);
      return a.sectorLabel.localeCompare(b.sectorLabel, 'am');
    });
  }, [member, profile]);

  const distinctSectors = useMemo(() => {
    const map = new Map<string, string>();
    records.forEach((r) => {
      if (!map.has(r.sectorId)) map.set(r.sectorId, r.sectorLabel);
    });
    return Array.from(map.entries());
  }, [records]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<ChurchMemberActivityCategory, number>();
    records.forEach((r) => {
      counts.set(r.category, (counts.get(r.category) || 0) + 1);
    });
    return counts;
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
      if (selectedSector !== 'all' && r.sectorId !== selectedSector) return false;
      return true;
    });
  }, [records, selectedCategory, selectedSector]);

  if (!member) return null;

  const evMeta =
    EVANGELISM_MASTER_STATUS_META[
      profile?.evangelismStatus || member.evangelismStatus || 'not_member'
    ];

  const handleCopyCode = () => {
    if (!member.memberCode) return;
    void copyTextSafely(member.memberCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`የ${member.name} አጠቃላይ የቤተክርስቲያን ተሳትፎ መዝገብ`}
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-4xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Institutional Identity Header */}
        <div className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <PersonAvatarBadge
              name={member.name}
              gender={member.gender}
              photoDataUrl={member.photoDataUrl}
              photoStorageKey={member.photoStorageKey}
              size="lg"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight truncate">
                  {member.name}
                </h2>
                {member.memberCode && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-800 text-amber-300 border border-slate-700 hover:bg-slate-700 cursor-pointer"
                    title="ኮዱን ቅዳ"
                  >
                    <span>{member.memberCode}</span>
                    {copiedCode ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 text-slate-400" />
                    )}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300 tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <MapPin className="w-3.5 h-3.5 text-amber-300" />
                  {member.chapel || 'አጥቢያ አልተጠቀሰም'}
                </span>
                <span className="text-slate-600">·</span>
                <span>{member.gender === 'ሴ' ? 'ሴት' : 'ወንድ'}</span>
                {member.age !== undefined && member.age !== '' && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span>{member.age} ዓመት</span>
                  </>
                )}
                {member.educationLevel && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span>{member.educationLevel}</span>
                  </>
                )}
                {member.occupation && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span>{member.occupation}</span>
                  </>
                )}
                {member.phone && (
                  <>
                    <span className="text-slate-600">·</span>
                    <a
                      href={`tel:${member.phone}`}
                      className="inline-flex items-center gap-1 text-emerald-300 hover:underline font-mono"
                    >
                      <PhoneCall className="w-3 h-3" />
                      {member.phone}
                    </a>
                  </>
                )}
                {member.familyCode && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="inline-flex items-center gap-1 font-mono text-cyan-300">
                      <Users className="w-3 h-3" />
                      ቤተሰብ፦ {member.familyCode}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onEditMember && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditMember(member);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">አስተካክል</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold cursor-pointer print:hidden"
              title="አትም"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              aria-label="ዝጋ"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200 bg-slate-50/70 divide-x divide-slate-200">
          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500">የተያያዙ መዝገቦች</div>
            <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {records.length.toLocaleString('am-ET')}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500">የተሳተፈባቸው ዘርፎች</div>
            <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {distinctSectors.length.toLocaleString('am-ET')}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500">የአገልግሎት / ትምህርት</div>
            <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {((profile?.serviceRoles.length || 0) + (profile?.spiritualCourses.length || 0)).toLocaleString('am-ET')}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500">የወንጌል ሁኔታ / ጥምቀት</div>
            <div className="text-xs font-bold text-slate-900 mt-1 truncate">
              {evMeta.shortAm} · {member.isBaptized === true ? 'ተጠምቋል' : member.isBaptized === false ? 'አልተጠመቀም' : 'ጥምቀት ያልተገለጸ'}
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border whitespace-nowrap cursor-pointer transition ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              ሁሉም ({records.length})
            </button>
            {(Object.keys(CATEGORY_META) as ChurchMemberActivityCategory[]).map((cat) => {
              const cnt = categoryCounts.get(cat) || 0;
              if (cnt === 0) return null;
              const meta = CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border whitespace-nowrap cursor-pointer transition ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {meta.labelAm} ({cnt})
                </button>
              );
            })}
          </div>

          {distinctSectors.length > 1 && (
            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-bold border border-slate-200 rounded-lg bg-slate-50 text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600 shrink-0"
              aria-label="በዘርፍ አጣራ"
            >
              <option value="all">ሁሉም ዘርፎች ({distinctSectors.length})</option>
              {distinctSectors.map(([sId, sLabel]) => (
                <option key={sId} value={sId}>
                  {sLabel}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Linked Records Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {filteredRecords.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                በተመረጠው ማጣሪያ ውስጥ የተያያዘ የዘርፍ ተሳትፎ መዝገብ የለም
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                ይህ አባል በየትኛውም ዘርፍ (ትምህርት፣ መዝሙር፣ አገልግሎት፣ መሪነት፣ ወንጌል፣ ሽልማት፣ መሸኛ ወይም የስራ ክንውን) ሲመዘገብ ወዲያውኑ እዚህ በራሱ ይታያል።
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <th className="py-2.5 px-3">ዘርፍ / ክፍል</th>
                    <th className="py-2.5 px-3">ቦታ / ቻፕል</th>
                    <th className="py-2.5 px-3">የአገልግሎት / የትምህርት ዓይነት</th>
                    <th className="py-2.5 px-3">ድርሻ / ሁኔታ</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">ዓመት / ቀን</th>
                    <th className="py-2.5 px-3">ዝርዝር ማስታወሻ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec) => {
                    const meta = CATEGORY_META[rec.category] || CATEGORY_META.registry;
                    const Icon = meta.icon;
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3 align-top">
                          <div className="font-bold text-slate-900">{rec.sectorLabel}</div>
                          <span
                            className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold ${meta.badgeTone}`}
                          >
                            <Icon className="w-3 h-3 shrink-0" />
                            <span>{meta.labelAm}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top text-slate-700 font-medium">
                          {rec.placeOrChapel || '—'}
                        </td>
                        <td className="py-2.5 px-3 align-top font-semibold text-slate-900">
                          {rec.serviceOrProgramType || '—'}
                        </td>
                        <td className="py-2.5 px-3 align-top text-slate-700">
                          {[rec.roleOrTitle, rec.status].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="py-2.5 px-3 align-top tabular-nums whitespace-nowrap text-slate-700">
                          {rec.date ? (
                            <DualDateBadge value={rec.date} mode="inline" />
                          ) : rec.periodOrYear ? (
                            <span>{rec.periodOrYear}</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-top text-slate-600 max-w-xs">
                          {rec.detailNote || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Direct Manually Entered Service Roles & Spiritual Courses Summary */}
          {((member.serviceRoles && member.serviceRoles.length > 0) ||
            (member.spiritualCourses && member.spiritualCourses.length > 0)) && (
            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row gap-4 text-xs">
              {member.serviceRoles && member.serviceRoles.length > 0 && (
                <div className="flex-1">
                  <div className="font-bold text-slate-500 mb-1">በመረጃ ቋት የተመዘገቡ የአገልግሎት ድርሻዎች</div>
                  <div className="text-slate-800 font-semibold">
                    {member.serviceRoles.join(' · ')}
                  </div>
                </div>
              )}
              {member.spiritualCourses && member.spiritualCourses.length > 0 && (
                <div className="flex-1">
                  <div className="font-bold text-slate-500 mb-1">በመረጃ ቋት የተመዘገቡ መንፈሳዊ ትምህርቶች</div>
                  <div className="text-slate-800 font-semibold">
                    {member.spiritualCourses.join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
