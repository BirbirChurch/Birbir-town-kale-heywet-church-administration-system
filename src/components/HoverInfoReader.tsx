import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { Info } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface HoverInfoContextValue {
  enabled: boolean;
  setEnabled: (next: boolean) => void;
  toggleEnabled: () => void;
}

const HoverInfoContext = createContext<HoverInfoContextValue>({
  enabled: true,
  setEnabled: () => {},
  toggleEnabled: () => {}
});

export const useHoverInfoReader = () => useContext(HoverInfoContext);

const STORAGE_KEY = 'church_hover_info_reader_enabled';

interface ActiveTooltipData {
  title: string;
  detail?: string;
  contextBadge?: string;
}

const INTERACTIVE_SELECTOR = [
  '[data-hover-info]',
  '[title]',
  '[data-hover-orig-title]',
  'button',
  'a[href]',
  'select',
  'input',
  'textarea',
  '[role="button"]',
  '[role="tab"]',
  'th',
  'td',
  '[data-kpi]'
].join(',');

// Use textContent instead of innerText to avoid synchronous browser layout reflow on hover.
function extractReadableText(el: HTMLElement): string {
  const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
  if (txt.length > 220) {
    return `${txt.slice(0, 217)}…`;
  }
  return txt;
}

function getTableColumnHeader(td: HTMLElement): string | undefined {
  const cell = td.closest('td') as HTMLTableCellElement | null;
  if (!cell) return undefined;
  const table = cell.closest('table');
  if (!table) return undefined;
  const idx = cell.cellIndex;
  const headerRow = table.tHead?.rows?.[0];
  const th = headerRow?.cells?.[idx] as HTMLElement | undefined;
  if (!th) return undefined;
  const headerText = (th.textContent || '').replace(/\s+/g, ' ').trim();
  return headerText || undefined;
}

function inspectElementForHoverInfo(
  rawTarget: EventTarget | null
): { title: string; detail?: string; contextBadge?: string; hostEl: HTMLElement } | null {
  if (!(rawTarget instanceof Element)) return null;
  if (rawTarget.closest('[data-hover-reader-ignore="true"]')) return null;

  const hostEl = rawTarget.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
  if (!hostEl) return null;

  const explicitInfo = hostEl.getAttribute('data-hover-info')?.trim();
  const nativeTitle = (
    hostEl.getAttribute('data-hover-orig-title') ||
    hostEl.getAttribute('title') ||
    ''
  ).trim();
  const ariaLabel = hostEl.getAttribute('aria-label')?.trim() || '';

  const tag = hostEl.tagName.toLowerCase();

  if (tag === 'td') {
    const colHeader = getTableColumnHeader(hostEl);
    const cellText = extractReadableText(hostEl);
    const detail = explicitInfo || nativeTitle || ariaLabel || undefined;
    if (!cellText && !detail) return null;
    if (cellText === '—' && !detail) return null;
    return {
      hostEl,
      contextBadge: colHeader,
      title: cellText || detail || '',
      detail: cellText && detail && detail !== cellText ? detail : undefined
    };
  }

  if (tag === 'th') {
    const headerText = extractReadableText(hostEl);
    const detail = explicitInfo || nativeTitle || ariaLabel || undefined;
    if (!headerText && !detail) return null;
    return {
      hostEl,
      contextBadge: 'የሠንጠረዥ ዓምድ (Column)',
      title: headerText || detail || '',
      detail: detail && detail !== headerText ? detail : undefined
    };
  }

  if (tag === 'input' || tag === 'textarea' || tag === 'select') {
    const inputEl = hostEl as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    const labelText =
      (inputEl.id
        ? document.querySelector(`label[for="${CSS.escape(inputEl.id)}"]`)?.textContent?.trim()
        : undefined) ||
      hostEl.parentElement?.querySelector('label')?.textContent?.replace(/\s+/g, ' ').trim();

    let currentVal = '';
    if (tag === 'select') {
      const sel = inputEl as HTMLSelectElement;
      currentVal = sel.options[sel.selectedIndex]?.text || '';
    } else if (inputEl.type === 'password') {
      currentVal = inputEl.value ? '••••••••' : '';
    } else if (inputEl.type === 'checkbox' || inputEl.type === 'radio') {
      currentVal = (inputEl as HTMLInputElement).checked ? 'ተመርጧል (Checked)' : 'አልተመረጠም';
    } else if (inputEl.type !== 'file') {
      currentVal = inputEl.value?.trim() || '';
    }

    const placeholder = (inputEl as HTMLInputElement).placeholder?.trim() || '';
    const title = labelText || explicitInfo || nativeTitle || ariaLabel || placeholder;
    if (!title) return null;
    const detailParts = [
      explicitInfo && explicitInfo !== title ? explicitInfo : '',
      nativeTitle && nativeTitle !== title && nativeTitle !== explicitInfo ? nativeTitle : '',
      currentVal ? `ዋጋ፦ ${currentVal}` : placeholder && placeholder !== title ? placeholder : ''
    ].filter(Boolean);

    return {
      hostEl,
      contextBadge: tag === 'select' ? 'ምርጫ ዝርዝር' : 'የመረጃ መሙያ',
      title,
      detail: detailParts.join(' · ') || undefined
    };
  }

  const primaryText = extractReadableText(hostEl);
  const title = primaryText || ariaLabel || nativeTitle || explicitInfo || '';
  if (!title) return null;

  const secondary =
    explicitInfo && explicitInfo !== title
      ? explicitInfo
      : nativeTitle && nativeTitle !== title
      ? nativeTitle
      : ariaLabel && ariaLabel !== title
      ? ariaLabel
      : undefined;

  const hasMeaningfulPayload = Boolean(
    explicitInfo ||
      nativeTitle ||
      ariaLabel ||
      hostEl.matches('button,a,[role="tab"],[data-kpi]') ||
      Boolean(hostEl.querySelector('.truncate, .line-clamp-1, .line-clamp-2'))
  );
  if (!hasMeaningfulPayload) return null;

  return {
    hostEl,
    contextBadge: hostEl.getAttribute('data-hover-badge') || undefined,
    title,
    detail: secondary
  };
}

/**
 * Isolated tooltip overlay component so hover/mousemove events NEVER re-render
 * HoverInfoReaderProvider or any of its children. Position updates run directly
 * on GPU-composited transform: translate3d(...) via ref.
 */
const HoverTooltipOverlay: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const { t } = useLanguage();
  const [tooltip, setTooltip] = useState<ActiveTooltipData | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lastHostRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasDetailRef = useRef(false);

  const applyPosition = useCallback((x: number, y: number) => {
    const el = cardRef.current;
    if (!el || typeof window === 'undefined') return;
    const maxW = 320;
    const estH = hasDetailRef.current ? 96 : 58;
    const offset = 16;
    let left = x + offset;
    let top = y + offset;

    if (left + maxW > window.innerWidth - 12) {
      left = Math.max(12, x - maxW - 12);
    }
    if (top + estH > window.innerHeight - 12) {
      top = Math.max(12, y - estH - 12);
    }
    el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }, []);

  useEffect(() => {
    if (tooltip) {
      hasDetailRef.current = Boolean(tooltip.detail);
      applyPosition(pointerPosRef.current.x, pointerPosRef.current.y);
    }
  }, [tooltip, applyPosition]);

  useEffect(() => {
    if (!enabled) {
      if (lastHostRef.current) {
        const orig = lastHostRef.current.getAttribute('data-hover-orig-title');
        if (orig !== null) {
          lastHostRef.current.setAttribute('title', orig);
          lastHostRef.current.removeAttribute('data-hover-orig-title');
        }
        lastHostRef.current = null;
      }
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      setTooltip(null);
      return;
    }

    const restoreStashedTitle = (el: HTMLElement | null) => {
      if (!el) return;
      const orig = el.getAttribute('data-hover-orig-title');
      if (orig !== null) {
        el.setAttribute('title', orig);
        el.removeAttribute('data-hover-orig-title');
      }
    };

    const stashNativeTitle = (el: HTMLElement) => {
      const nativeTitle = el.getAttribute('title');
      if (nativeTitle) {
        el.setAttribute('data-hover-orig-title', nativeTitle);
        el.removeAttribute('title');
      }
    };

    const clearHoverTimer = () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
    };

    const handleMouseOver = (e: MouseEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
      const target = e.target;
      // Fast-path: ignore mouseover bubbling inside the currently hovered element
      if (lastHostRef.current && target instanceof Node && lastHostRef.current.contains(target)) {
        return;
      }

      clearHoverTimer();
      restoreStashedTitle(lastHostRef.current);
      lastHostRef.current = null;

      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        const info = inspectElementForHoverInfo(target);
        if (!info) {
          setTooltip((prev) => (prev ? null : prev));
          return;
        }
        stashNativeTitle(info.hostEl);
        lastHostRef.current = info.hostEl;
        hasDetailRef.current = Boolean(info.detail);
        setTooltip({
          title: info.title,
          detail: info.detail,
          contextBadge: info.contextBadge
        });
      }, 75);
    };

    const handleMouseMove = (e: MouseEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
      if (!cardRef.current || !lastHostRef.current) return;
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        applyPosition(pointerPosRef.current.x, pointerPosRef.current.y);
      });
    };

    const handleMouseLeaveWindow = () => {
      clearHoverTimer();
      restoreStashedTitle(lastHostRef.current);
      lastHostRef.current = null;
      setTooltip((prev) => (prev ? null : prev));
    };

    const handleFocusIn = (e: FocusEvent) => {
      clearHoverTimer();
      const info = inspectElementForHoverInfo(e.target);
      if (!info) return;
      const rect = info.hostEl.getBoundingClientRect();
      pointerPosRef.current = {
        x: Math.min(rect.left + 12, window.innerWidth - 280),
        y: Math.min(rect.bottom + 8, window.innerHeight - 90)
      };
      hasDetailRef.current = Boolean(info.detail);
      setTooltip({
        title: info.title,
        detail: info.detail,
        contextBadge: info.contextBadge
      });
    };

    const handleHide = () => {
      clearHoverTimer();
      setTooltip((prev) => (prev ? null : prev));
    };

    document.addEventListener('mouseover', handleMouseOver, { capture: true, passive: true });
    document.addEventListener('mousemove', handleMouseMove, { capture: true, passive: true });
    document.addEventListener('mouseleave', handleMouseLeaveWindow, { passive: true });
    document.addEventListener('focusin', handleFocusIn, { capture: true, passive: true });
    document.addEventListener('scroll', handleHide, { capture: true, passive: true });
    document.addEventListener('mousedown', handleHide, { capture: true, passive: true });

    return () => {
      document.removeEventListener('mouseover', handleMouseOver, true);
      document.removeEventListener('mousemove', handleMouseMove, true);
      document.removeEventListener('mouseleave', handleMouseLeaveWindow);
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('scroll', handleHide, true);
      document.removeEventListener('mousedown', handleHide, true);
      clearHoverTimer();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      restoreStashedTitle(lastHostRef.current);
      lastHostRef.current = null;
    };
  }, [enabled, applyPosition]);

  if (!enabled || !tooltip) return null;

  return (
    <div
      ref={cardRef}
      aria-hidden="true"
      data-hover-reader-ignore="true"
      className="fixed top-0 left-0 z-[9999] max-w-[320px] pointer-events-none select-none will-change-transform print:hidden"
    >
      <div className="rounded-xl bg-slate-950/95 text-white border border-slate-700/90 shadow-lg px-3 py-2 text-xs space-y-1">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-300">
          <Info className="w-3 h-3 shrink-0" />
          <span className="truncate">
            {tooltip.contextBadge || t('የመረጃ አንባቢ', 'Info Reader')}
          </span>
        </div>
        <div className="font-bold text-white leading-snug break-words">{tooltip.title}</div>
        {tooltip.detail && (
          <div className="text-[11px] text-slate-300 leading-snug break-words pt-0.5 border-t border-slate-800">
            {tooltip.detail}
          </div>
        )}
      </div>
    </div>
  );
};

export const HoverInfoReaderProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const [enabled, setEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const toggleEnabled = useCallback(() => {
    setEnabledState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const ctxValue = useMemo<HoverInfoContextValue>(
    () => ({ enabled, setEnabled, toggleEnabled }),
    [enabled, setEnabled, toggleEnabled]
  );

  return (
    <HoverInfoContext.Provider value={ctxValue}>
      {children}
      <HoverTooltipOverlay enabled={enabled} />
    </HoverInfoContext.Provider>
  );
};
