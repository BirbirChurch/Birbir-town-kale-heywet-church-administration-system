import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, LayoutGrid } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export interface CompactMenuItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: number | string;
  badgeHighlight?: boolean;
  groupLabel?: string;
}

interface CompactMenuTabBarProps {
  items: CompactMenuItem[];
  activeId: string;
  onSelect: (id: string) => void;
  maxInline?: number;
  activeButtonClass?: string;
  inactiveButtonClass?: string;
  menuButtonLabelAm?: string;
  menuButtonLabelEn?: string;
  className?: string;
}

export const CompactMenuTabBar: React.FC<CompactMenuTabBarProps> = ({
  items,
  activeId,
  onSelect,
  maxInline = 5,
  activeButtonClass = 'bg-blue-900 text-white shadow-xs',
  inactiveButtonClass = 'bg-white/95 border border-slate-200 text-slate-700 hover:bg-slate-100',
  menuButtonLabelAm = 'ተጨማሪ ሜኑ',
  menuButtonLabelEn = 'More Menu',
  className = ''
}) => {
  const { t } = useLanguage();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMenuOpen]);

  if (items.length === 0) return null;

  const hasOverflow = items.length > maxInline;
  const inlineItems = hasOverflow ? items.slice(0, maxInline) : items;
  const overflowItems = hasOverflow ? items.slice(maxInline) : [];
  const activeInOverflow = overflowItems.find((item) => item.id === activeId);
  const overflowBadgeTotal = overflowItems.reduce(
    (sum, item) => sum + (item.badgeHighlight && typeof item.badge === 'number' ? item.badge : 0),
    0
  );

  return (
    <div
      ref={containerRef}
      className={`relative print:hidden ${className}`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <div
          className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5 flex-1"
          role="tablist"
        >
          {inlineItems.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  onSelect(tab.id);
                  setIsMenuOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? activeButtonClass : inactiveButtonClass
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                <span className="whitespace-nowrap">{tab.label}</span>
                {tab.badge !== undefined && Number(tab.badge) > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums whitespace-nowrap shrink-0 ${
                      tab.badgeHighlight
                        ? 'bg-amber-400 text-slate-950'
                        : isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasOverflow && (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-extrabold transition whitespace-nowrap shrink-0 cursor-pointer border ${
                activeInOverflow
                  ? `${activeButtonClass} border-transparent`
                  : isMenuOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
            >
              {activeInOverflow?.icon ? (
                <activeInOverflow.icon className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="max-w-[180px] truncate whitespace-nowrap">
                {activeInOverflow
                  ? activeInOverflow.label
                  : t(
                      `${menuButtonLabelAm} (${overflowItems.length})`,
                      `${menuButtonLabelEn} (${overflowItems.length})`
                    )}
              </span>
              {overflowBadgeTotal > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums">
                  {overflowBadgeTotal}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                  isMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isMenuOpen && (
              <div
                className={`absolute right-0 top-full mt-2 z-40 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 ${
                  items.length >= 9
                    ? 'w-[min(92vw,540px)] grid grid-cols-1 sm:grid-cols-2 gap-1.5'
                    : 'w-[min(92vw,310px)] flex flex-col gap-1'
                }`}
              >
                <div
                  className={`${
                    items.length >= 9 ? 'sm:col-span-2' : ''
                  } px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-500`}
                >
                  <span>
                    {t(`ሁሉም የገጽ ክፍሎች (${items.length})`, `All Workspace Sections (${items.length})`)}
                  </span>
                  <span className="text-slate-400 font-semibold whitespace-nowrap">
                    {t('ይምረጡ', 'Select')}
                  </span>
                </div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeId;
                  return (
                    <button
                      key={`menu_${item.id}`}
                      type="button"
                      onClick={() => {
                        onSelect(item.id);
                        setIsMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between gap-2 cursor-pointer ${
                        isActive
                          ? `${activeButtonClass}`
                          : 'text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {item.badge !== undefined && Number(item.badge) > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                              item.badgeHighlight
                                ? 'bg-amber-400 text-slate-950'
                                : isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export interface ActionMenuItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  buttonClass?: string;
  badge?: string | number;
  title?: string;
}

interface ActionMenuBarProps {
  primaryItems: ActionMenuItem[];
  menuItems?: ActionMenuItem[];
  menuLabelAm?: string;
  menuLabelEn?: string;
  menuButtonClass?: string;
  trailingNode?: React.ReactNode;
  className?: string;
}

export const ActionMenuBar: React.FC<ActionMenuBarProps> = ({
  primaryItems,
  menuItems = [],
  menuLabelAm = 'ተጨማሪ ሜኑ',
  menuLabelEn = 'More Menu',
  menuButtonClass = 'bg-slate-900 hover:bg-slate-800 text-white border border-slate-800',
  trailingNode,
  className = ''
}) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className={`relative flex items-center gap-2 flex-wrap sm:flex-nowrap print:hidden ${className}`}
    >
      <div className="flex items-center gap-2 overflow-x-auto max-w-full py-0.5">
        {primaryItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.title}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                item.buttonClass || 'bg-blue-900 hover:bg-blue-800 text-white'
              }`}
            >
              {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
              <span className="whitespace-nowrap">{item.label}</span>
              {item.badge !== undefined && item.badge !== '' && (
                <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-black tabular-nums whitespace-nowrap">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {menuItems.length > 0 && (
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 ${menuButtonClass}`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t(`${menuLabelAm} (${menuItems.length})`, `${menuLabelEn} (${menuItems.length})`)}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>

          {open && (
            <div className="absolute right-0 top-full mt-2 z-40 w-[min(90vw,290px)] bg-white border border-slate-200 rounded-2xl shadow-xl p-1.5 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      item.onClick();
                    }}
                    title={item.title}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-100 transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {Icon && <Icon className="w-3.5 h-3.5 text-slate-600 shrink-0" />}
                      <span className="truncate whitespace-nowrap">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge !== '' && (
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[10px] font-black tabular-nums shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {trailingNode && <div className="shrink-0">{trailingNode}</div>}
    </div>
  );
};
