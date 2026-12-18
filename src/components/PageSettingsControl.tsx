import React, { useEffect, useState } from 'react';
import { Settings, X, RotateCcw, Check, SlidersHorizontal, Info } from 'lucide-react';
import { PageSettingsConfig } from '../types';
import { useLanguage } from '../context/LanguageContext';

export type PageSettingFieldType = 'boolean' | 'select' | 'number' | 'text';

export interface PageSettingOption {
  value: string;
  labelAm: string;
  labelEn: string;
}

export interface PageSettingField {
  key: keyof PageSettingsConfig;
  type: PageSettingFieldType;
  labelAm: string;
  labelEn: string;
  descriptionAm?: string;
  descriptionEn?: string;
  sectionAm?: string;
  sectionEn?: string;
  defaultValue: boolean | string | number;
  options?: PageSettingOption[];
  min?: number;
  max?: number;
  placeholderAm?: string;
  placeholderEn?: string;
}

interface PageSettingsControlProps {
  pageKey: string;
  pageTitleAm: string;
  pageTitleEn: string;
  pageSubtitleAm?: string;
  pageSubtitleEn?: string;
  fields: PageSettingField[];
  settings?: PageSettingsConfig;
  onSaveSettings: (next: PageSettingsConfig) => void;
  compactButton?: boolean;
}

export function resolvePageSettings(
  fields: PageSettingField[],
  saved?: PageSettingsConfig
): PageSettingsConfig {
  const merged: Record<string, unknown> = {};
  fields.forEach((f) => {
    merged[f.key] = f.defaultValue;
  });
  if (saved && typeof saved === 'object') {
    Object.entries(saved).forEach(([k, v]) => {
      if (v !== undefined) {
        merged[k] = v;
      }
    });
  }
  return merged as PageSettingsConfig;
}

export const PageCustomNoteBanner: React.FC<{ note?: string }> = ({ note }) => {
  const clean = (note || '').trim();
  if (!clean) return null;
  return (
    <div className="mt-3 px-3.5 py-2 rounded-xl bg-indigo-50/80 border border-indigo-200/90 text-indigo-950 text-xs font-semibold flex items-start gap-2">
      <Info className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
      <span>{clean}</span>
    </div>
  );
};

export const PageSettingsControl: React.FC<PageSettingsControlProps> = ({
  pageKey,
  pageTitleAm,
  pageTitleEn,
  pageSubtitleAm,
  pageSubtitleEn,
  fields,
  settings,
  onSaveSettings,
  compactButton = false
}) => {
  const { t, lang } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<PageSettingsConfig>(() =>
    resolvePageSettings(fields, settings)
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(resolvePageSettings(fields, settings));
      setSavedNotice(false);
    }
  }, [isOpen, pageKey, settings, fields]);

  const allFieldsWithNote: PageSettingField[] = React.useMemo(() => {
    const hasNote = fields.some((f) => f.key === 'customHeaderNote');
    if (hasNote) return fields;
    return [
      ...fields,
      {
        key: 'customHeaderNote',
        type: 'text',
        sectionAm: 'የገጹ መመሪያ እና ማስታወሻ',
        sectionEn: 'Page Banner Note',
        labelAm: 'በዚህ ገጽ አናት ላይ የሚታይ ብጁ ማስታወሻ / መመሪያ',
        labelEn: 'Custom Banner Note / Guideline on This Page',
        descriptionAm: 'ለዚህ ገጽ ተጠቃሚዎች በገጹ አናት ላይ እንዲታይ የሚፈልጉትን መልዕክት ይጻፉ (አማራጭ)።',
        descriptionEn: 'Optional announcement or operational note displayed at the top of this page.',
        defaultValue: '',
        placeholderAm: 'ምሳሌ፦ ሪፖርቶች ሁሉ እስከ አርብ ይላኩ...',
        placeholderEn: 'e.g., Submit all reports by Friday...'
      }
    ];
  }, [fields]);

  const sections = React.useMemo(() => {
    const grouped = new Map<string, { titleAm: string; titleEn: string; items: PageSettingField[] }>();
    allFieldsWithNote.forEach((f) => {
      const titleAm = f.sectionAm || 'የገጹ ማስተካከያዎች';
      const titleEn = f.sectionEn || 'Page Preferences';
      const groupKey = `${titleAm}::${titleEn}`;
      const existing = grouped.get(groupKey);
      if (existing) {
        existing.items.push(f);
      } else {
        grouped.set(groupKey, { titleAm, titleEn, items: [f] });
      }
    });
    return Array.from(grouped.values());
  }, [allFieldsWithNote]);

  const handleFieldUpdate = (key: keyof PageSettingsConfig, val: unknown) => {
    setDraft((prev) => ({
      ...prev,
      [key]: val
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...draft,
      updatedAt: new Date().toISOString()
    });
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      setIsOpen(false);
    }, 650);
  };

  const handleResetDefaults = () => {
    const defaults = resolvePageSettings(allFieldsWithNote, undefined);
    setDraft(defaults);
    onSaveSettings({
      ...defaults,
      updatedAt: new Date().toISOString()
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-xl font-bold border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 shadow-2xs transition cursor-pointer whitespace-nowrap print:hidden ${
          compactButton ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        }`}
        title={t(`${pageTitleAm} — የገጽ ማስተካከያ (Settings)`, `${pageTitleEn} — Page Settings`)}
      >
        <Settings className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
        <span>{t('ማስተካከያ (Settings)', 'Settings')}</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-[11px] font-bold text-amber-300">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{t('የራሱ ገጽ ማስተካከያ (Page Settings)', 'Page-Specific Settings')}</span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                  {lang === 'en' ? pageTitleEn : pageTitleAm}
                </h3>
                {(pageSubtitleAm || pageSubtitleEn) && (
                  <p className="text-[11px] text-slate-300">
                    {lang === 'en' ? pageSubtitleEn || pageSubtitleAm : pageSubtitleAm || pageSubtitleEn}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label={t('ዝጋ', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Content */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {savedNotice && (
                <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{t('✓ የዚህ ገጽ ማስተካከያ ተቀምጧል!', '✓ Page settings saved!')}</span>
                </div>
              )}

              {sections.map((sec, sIdx) => (
                <div
                  key={`sec_${sIdx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden"
                >
                  <div className="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200 font-extrabold text-slate-800 text-[11px] uppercase tracking-wide">
                    {lang === 'en' ? sec.titleEn : sec.titleAm}
                  </div>
                  <div className="divide-y divide-slate-200/70">
                    {sec.items.map((field) => {
                      const rawVal = draft[field.key] ?? field.defaultValue;

                      if (field.type === 'boolean') {
                        const checked = Boolean(rawVal);
                        return (
                          <label
                            key={String(field.key)}
                            className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-white transition cursor-pointer"
                          >
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-900">
                                {lang === 'en' ? field.labelEn : field.labelAm}
                              </div>
                              {(field.descriptionAm || field.descriptionEn) && (
                                <div className="text-[11px] text-slate-500">
                                  {lang === 'en'
                                    ? field.descriptionEn || field.descriptionAm
                                    : field.descriptionAm || field.descriptionEn}
                                </div>
                              )}
                            </div>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => handleFieldUpdate(field.key, e.target.checked)}
                              className="w-4 h-4 accent-indigo-900 rounded cursor-pointer shrink-0"
                            />
                          </label>
                        );
                      }

                      if (field.type === 'select') {
                        return (
                          <div key={String(field.key)} className="px-4 py-3 space-y-1.5 bg-white/60">
                            <div className="font-bold text-slate-900">
                              {lang === 'en' ? field.labelEn : field.labelAm}
                            </div>
                            {(field.descriptionAm || field.descriptionEn) && (
                              <div className="text-[11px] text-slate-500">
                                {lang === 'en'
                                  ? field.descriptionEn || field.descriptionAm
                                  : field.descriptionAm || field.descriptionEn}
                              </div>
                            )}
                            <select
                              value={String(rawVal ?? '')}
                              onChange={(e) => handleFieldUpdate(field.key, e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold text-slate-900 cursor-pointer"
                            >
                              {(field.options || []).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {lang === 'en' ? opt.labelEn : opt.labelAm}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      }

                      if (field.type === 'number') {
                        return (
                          <div
                            key={String(field.key)}
                            className="flex items-center justify-between gap-4 px-4 py-3 bg-white/60"
                          >
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-900">
                                {lang === 'en' ? field.labelEn : field.labelAm}
                              </div>
                              {(field.descriptionAm || field.descriptionEn) && (
                                <div className="text-[11px] text-slate-500">
                                  {lang === 'en'
                                    ? field.descriptionEn || field.descriptionAm
                                    : field.descriptionAm || field.descriptionEn}
                                </div>
                              )}
                            </div>
                            <input
                              type="number"
                              min={field.min}
                              max={field.max}
                              value={Number(rawVal ?? field.defaultValue ?? 0)}
                              onChange={(e) => {
                                const parsed = parseInt(e.target.value, 10);
                                if (!Number.isNaN(parsed)) {
                                  handleFieldUpdate(field.key, parsed);
                                }
                              }}
                              className="w-24 px-3 py-1.5 border border-slate-200 rounded-xl bg-white font-bold text-slate-900 text-center tabular-nums"
                            />
                          </div>
                        );
                      }

                      return (
                        <div key={String(field.key)} className="px-4 py-3 space-y-1.5 bg-white/60">
                          <div className="font-bold text-slate-900">
                            {lang === 'en' ? field.labelEn : field.labelAm}
                          </div>
                          {(field.descriptionAm || field.descriptionEn) && (
                            <div className="text-[11px] text-slate-500">
                              {lang === 'en'
                                ? field.descriptionEn || field.descriptionAm
                                : field.descriptionAm || field.descriptionEn}
                            </div>
                          )}
                          <input
                            type="text"
                            value={String(rawVal ?? '')}
                            onChange={(e) => handleFieldUpdate(field.key, e.target.value)}
                            placeholder={
                              lang === 'en' ? field.placeholderEn || '' : field.placeholderAm || ''
                            }
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-semibold text-slate-900"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Footer Actions */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('ወደ ነባሪ መልስ', 'Reset Defaults')}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    {t('ተው', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-extrabold bg-indigo-900 hover:bg-indigo-800 text-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('ማስተካከያ አስቀምጥ', 'Save Settings')}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
