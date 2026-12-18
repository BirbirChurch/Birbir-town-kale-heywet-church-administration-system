import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  x: number;
  y: number;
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

function extractReadableText(el: HTMLElement): string {
  const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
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
  const thList = table.querySelectorAll('thead tr:first-child th');
  const th = thList[idx] as HTMLElement | undefined;
  if (!th) return undefined;
  const headerText = (th.innerText || th.textContent || '').replace(/\s+/g, ' ').trim();
  return headerText || undefined;
}

function inspectElementForHoverInfo(
  rawTarget: EventTarget | null
): { title: string; detail?: string; contextBadge?: string; hostEl: HTMLElement } | null {
  if (!(rawTarget instanceof Element)) return null;
  if (rawTarget.closest('[data-hover-reader-ignore="true"]')) return null;

  const hostEl = rawTarget.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
  if (!hostEl) return null;

  // 1. Explicit data-hover-info
  const explicitInfo = hostEl.getAttribute('data-hover-info')?.trim();
  // 2. Native title (or stashed original title)
  const nativeTitle = (
    hostEl.getAttribute('data-hover-orig-title') ||
    hostEl.getAttribute('title') ||
    ''
  ).trim();
  // 3. aria-label
  const ariaLabel = hostEl.getAttribute('aria-label')?.trim() || '';

  const tag = hostEl.tagName.toLowerCase();

  // Table cell inspection: show Column Header + Cell Text (plus any button info inside)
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
      hostEl.closest('div')?.querySelector('label')?.textContent?.replace(/\s+/g, ' ').trim();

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

  // Interactive button / link / tab / card with explicit hover info or text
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

  // Check if host or an immediate child is visually truncated
  const isTruncated =
    hostEl.scrollWidth > hostEl.clientWidth + 2 ||
    Boolean(hostEl.querySelector('.truncate, .line-clamp-1, .line-clamp-2'));

  // Only show generic buttons/divs if they have useful detail, are truncated, or have readable label >= 2 chars
  const hasMeaningfulPayload = Boolean(
    explicitInfo || nativeTitle || ariaLabel || isTruncated || hostEl.matches('button,a,[role="tab"],[data-kpi]')
  );
  if (!hasMeaningfulPayload) return null;

  return {
    hostEl,
    contextBadge: hostEl.getAttribute('data-hover-badge') || undefined,
    title,
    detail: secondary
  };
}

export const HoverInfoReaderProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const { t } = useLanguage();
  const [enabled, setEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [tooltip, setTooltip] = useState<ActiveTooltipData | null>(null);
  const lastHostRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore storage quota errors
    }
    if (!next) {
      setTooltip(null);
    }
  }, []);

  const toggleEnabled = useCallback(() => {
    setEnabled(!enabled);
  }, [enabled, setEnabled]);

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

    const handleMouseOver = (e: MouseEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
      const info = inspectElementForHoverInfo(e.target);

      if (lastHostRef.current && lastHostRef.current !== info?.hostEl) {
        restoreStashedTitle(lastHostRef.current);
      }

      if (!info) {
        lastHostRef.current = null;
        setTooltip(null);
        return;
      }

      stashNativeTitle(info.hostEl);
      lastHostRef.current = info.hostEl;

      setTooltip({
        x: e.clientX,
        y: e.clientY,
        title: info.title,
        detail: info.detail,
        contextBadge: info.contextBadge
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
      if (!lastHostRef.current) return;
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        setTooltip((prev) =>
          prev
            ? {
                ...prev,
                x: pointerPosRef.current.x,
                y: pointerPosRef.current.y
              }
            : null
        );
      });
    };

    const handleMouseLeaveWindow = () => {
      restoreStashedTitle(lastHostRef.current);
      lastHostRef.current = null;
      setTooltip(null);
    };

    const handleFocusIn = (e: FocusEvent) => {
      const info = inspectElementForHoverInfo(e.target);
      if (!info) return;
      const rect = info.hostEl.getBoundingClientRect();
      setTooltip({
        x: Math.min(rect.left + 12, window.innerWidth - 280),
        y: Math.min(rect.bottom + 8, window.innerHeight - 90),
        title: info.title,
        detail: info.detail,
        contextBadge: info.contextBadge
      });
    };

    const handleHide = () => {
      setTooltip(null);
    };

    document.addEventListener('mouseover', handleMouseOver, true);
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('mouseleave', handleMouseLeaveWindow);
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('scroll', handleHide, true);
    document.addEventListener('mousedown', handleHide, true);

    return () => {
      document.removeEventListener('mouseover', handleMouseOver, true);
      document.removeEventListener('mousemove', handleMouseMove, true);
      document.removeEventListener('mouseleave', handleMouseLeaveWindow);
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('scroll', handleHide, true);
      document.removeEventListener('mousedown', handleHide, true);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      restoreStashedTitle(lastHostRef.current);
      lastHostRef.current = null;
    };
  }, [enabled]);

  // Smart viewport clamping for floating reader card
  const computeStyle = (): React.CSSProperties => {
    if (!tooltip || typeof window === 'undefined') return { display: 'none' };
    const maxW = 320;
    const estH = tooltip.detail ? 96 : 58;
    const offset = 16;
    let left = tooltip.x + offset;
    let top = tooltip.y + offset;

    if (left + maxW > window.innerWidth - 12) {
      left = Math.max(12, tooltip.x - maxW - 12);
    }
    if (top + estH > window.innerHeight - 12) {
      top = Math.max(12, tooltip.y - estH - 12);
    }
    return {
      left: `${Math.round(left)}px`,
      top: `${Math.round(top)}px`
    };
  };

  return (
    <HoverInfoContext.Provider value={{ enabled, setEnabled, toggleEnabled }}>
      {children}
      {enabled && tooltip && (
        <div
          aria-hidden="true"
          data-hover-reader-ignore="true"
          style={computeStyle()}
          className="fixed z-[9999] max-w-[320px] pointer-events-none select-none print:hidden"
        >
          <div className="rounded-xl bg-slate-950/95 text-white border border-slate-700/90 shadow-lg px-3 py-2 text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-300">
              <Info className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {tooltip.contextBadge || t('የመረጃ አንባቢ', 'Info Reader')}
              </span>
            </div>
            <div className="font-bold text-white leading-snug break-words">
              {tooltip.title}
            </div>
            {tooltip.detail && (
              <div className="text-[11px] text-slate-300 leading-snug break-words pt-0.5 border-t border-slate-800">
                {tooltip.detail}
              </div>
            )}
          </div>
        </div>
      )}
    </HoverInfoContext.Provider>
  );
};
