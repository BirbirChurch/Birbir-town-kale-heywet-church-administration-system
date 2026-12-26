/**
 * Universal, zero-lag keyboard arrow-key navigation across tables, spreadsheet grids,
 * editable rows, and horizontally scrollable table wrappers.
 *
 * Uses a single delegated `keydown` listener on `document` so it adds zero React
 * re-renders and zero per-cell overhead even on very large tables.
 */

const FOCUSABLE_CELL_SELECTOR =
  'input:not([disabled]):not([type="hidden"]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly])';

function isTextEditableInput(el: HTMLElement): el is HTMLInputElement | HTMLTextAreaElement {
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName !== 'INPUT') return false;
  const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
  return type === 'text' || type === 'search' || type === 'tel' || type === 'url' || type === 'email' || type === 'password';
}

function isAtHorizontalEdge(el: HTMLInputElement | HTMLTextAreaElement, direction: 'left' | 'right'): boolean {
  try {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null) return true;
    if (start !== end) return false;
    const len = el.value.length;
    return direction === 'left' ? start === 0 : end === len;
  } catch {
    return true;
  }
}

function focusElementClean(target: HTMLElement | null): boolean {
  if (!target) return false;
  try {
    target.focus({ preventScroll: false });
    if (target.tagName === 'INPUT') {
      const inp = target as HTMLInputElement;
      const t = (inp.type || 'text').toLowerCase();
      if (t === 'text' || t === 'number' || t === 'tel' || t === 'search') {
        try {
          inp.select();
        } catch {
          // ignore select errors
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

function findBestHorizontalScrollContainer(): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>('.overflow-x-auto'));
  let best: HTMLElement | null = null;
  let bestScore = -1;
  const vh = window.innerHeight || 800;

  for (const el of candidates) {
    if (el.scrollWidth <= el.clientWidth + 4) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    if (rect.bottom < 0 || rect.top > vh) continue;
    const visibleH = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
    if (visibleH > bestScore) {
      bestScore = visibleH;
      best = el;
    }
  }
  return best;
}

export function installGlobalArrowKeyNavigation(): () => void {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const key = e.key;
    if (
      key !== 'ArrowUp' &&
      key !== 'ArrowDown' &&
      key !== 'ArrowLeft' &&
      key !== 'ArrowRight' &&
      key !== 'Enter'
    ) {
      return;
    }

    const active = document.activeElement as HTMLElement | null;

    // 1. Inside an editable control inside a table cell (spreadsheet-like navigation)
    if (
      active &&
      (active.tagName === 'INPUT' || active.tagName === 'SELECT' || active.tagName === 'TEXTAREA')
    ) {
      const cell = active.closest('td, th') as HTMLTableCellElement | null;
      const row = cell?.closest('tr') as HTMLTableRowElement | null;
      const section = row?.parentElement;

      if (!cell || !row || !section) return;

      // Never intercept if user explicitly opted out on this field (e.g. open dropdown list)
      if (active.getAttribute('data-arrow-nav') === 'off') return;

      // Allow normal native cursor movement inside a text field unless at the edge
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        if (isTextEditableInput(active)) {
          if (!isAtHorizontalEdge(active, key === 'ArrowLeft' ? 'left' : 'right')) {
            return;
          }
        }
        // For <select>, keep Left/Right moving between cells instead of doing nothing
        const cells = Array.from(row.cells);
        const startIdx = cells.indexOf(cell);
        const step = key === 'ArrowLeft' ? -1 : 1;
        for (let i = startIdx + step; i >= 0 && i < cells.length; i += step) {
          const candidate = cells[i].querySelector<HTMLElement>(FOCUSABLE_CELL_SELECTOR);
          if (candidate && candidate.offsetParent !== null) {
            e.preventDefault();
            focusElementClean(candidate);
            return;
          }
        }
        return;
      }

      if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'Enter') {
        // Leave native <select> dropdown option selection intact on ArrowUp/ArrowDown
        if (active.tagName === 'SELECT' && (key === 'ArrowUp' || key === 'ArrowDown')) {
          return;
        }
        // Leave <textarea> multi-line navigation intact on ArrowUp/ArrowDown/Enter
        if (active.tagName === 'TEXTAREA') {
          return;
        }

        const step = key === 'ArrowUp' ? -1 : 1;
        const rows = Array.from(section.children).filter(
          (child): child is HTMLTableRowElement => child.tagName === 'TR'
        );
        const rowIdx = rows.indexOf(row);
        const colIdx = Array.from(row.cells).indexOf(cell);
        if (rowIdx === -1 || colIdx === -1) return;

        for (let r = rowIdx + step; r >= 0 && r < rows.length; r += step) {
          const targetCell = rows[r].cells[colIdx];
          if (!targetCell) continue;
          const candidate = targetCell.querySelector<HTMLElement>(FOCUSABLE_CELL_SELECTOR);
          if (candidate && candidate.offsetParent !== null) {
            e.preventDefault();
            focusElementClean(candidate);
            return;
          }
        }
        return;
      }
      return;
    }

    // 2. Not inside an input/select/textarea: allow Left/Right arrows to pan wide tables horizontally
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (active && active.isContentEditable) return;
      const scroller = findBestHorizontalScrollContainer();
      if (!scroller) return;
      e.preventDefault();
      scroller.scrollBy({
        left: key === 'ArrowLeft' ? -200 : 200,
        behavior: 'auto'
      });
    }
  };

  document.addEventListener('keydown', handleKeyDown, { passive: false });
  return () => {
    document.removeEventListener('keydown', handleKeyDown);
  };
}
