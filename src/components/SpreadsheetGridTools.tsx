import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

export type GridDirection = 'up' | 'down' | 'left' | 'right';

export const navigateGridCell = (
  container: HTMLElement | null,
  direction: GridDirection,
  fromRow: number,
  fromCol: number
): boolean => {
  if (!container) return false;
  const cells = Array.from(
    container.querySelectorAll<HTMLInputElement>(
      'input[data-grid-row][data-grid-col]:not(:disabled)'
    )
  ).map((el) => ({
    el,
    row: Number(el.dataset.gridRow),
    col: Number(el.dataset.gridCol)
  }));

  if (cells.length === 0) return false;

  let target: { el: HTMLInputElement; row: number; col: number } | undefined;

  if (direction === 'left') {
    const sameRowLeft = cells
      .filter((c) => c.row === fromRow && c.col < fromCol)
      .sort((a, b) => b.col - a.col);
    target = sameRowLeft[0];
  } else if (direction === 'right') {
    const sameRowRight = cells
      .filter((c) => c.row === fromRow && c.col > fromCol)
      .sort((a, b) => a.col - b.col);
    target = sameRowRight[0];
  } else if (direction === 'up') {
    const sameColAbove = cells
      .filter((c) => c.col === fromCol && c.row < fromRow)
      .sort((a, b) => b.row - a.row);
    if (sameColAbove.length > 0) {
      target = sameColAbove[0];
    } else {
      const anyAbove = cells
        .filter((c) => c.row < fromRow)
        .sort((a, b) => b.row - a.row || Math.abs(a.col - fromCol) - Math.abs(b.col - fromCol));
      target = anyAbove[0];
    }
  } else if (direction === 'down') {
    const sameColBelow = cells
      .filter((c) => c.col === fromCol && c.row > fromRow)
      .sort((a, b) => a.row - b.row);
    if (sameColBelow.length > 0) {
      target = sameColBelow[0];
    } else {
      const anyBelow = cells
        .filter((c) => c.row > fromRow)
        .sort((a, b) => a.row - b.row || Math.abs(a.col - fromCol) - Math.abs(b.col - fromCol));
      target = anyBelow[0];
    }
  }

  if (!target) return false;

  target.el.dataset.gridNavFocus = '1';
  target.el.focus();
  target.el.select();
  target.el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  return true;
};

interface SpreadsheetCellInputProps {
  value: string | number;
  onCommit: (nextValue: string) => void;
  numeric?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  title?: string;
  gridRow?: number;
  gridCol?: number;
  onGridNavigate?: (direction: GridDirection, row: number, col: number) => void;
  debounceMs?: number;
}

export const SpreadsheetCellInput: React.FC<SpreadsheetCellInputProps> = React.memo(
  ({
    value,
    onCommit,
    numeric = true,
    disabled = false,
    placeholder,
    className = '',
    ariaLabel,
    title,
    gridRow,
    gridCol,
    onGridNavigate,
    debounceMs = 380
  }) => {
    const normalizedProp = value === undefined || value === null ? '' : String(value);
    const [draft, setDraft] = useState<string>(normalizedProp);
    const draftRef = useRef<string>(normalizedProp);
    const dirtyRef = useRef<boolean>(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const onCommitRef = useRef(onCommit);
    onCommitRef.current = onCommit;

    useEffect(() => {
      if (!dirtyRef.current && draftRef.current !== normalizedProp) {
        draftRef.current = normalizedProp;
        setDraft(normalizedProp);
      }
    }, [normalizedProp]);

    const commitNow = (valToCommit: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      onCommitRef.current(valToCommit);
    };

    useEffect(() => {
      return () => {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        if (dirtyRef.current) {
          dirtyRef.current = false;
          onCommitRef.current(draftRef.current);
        }
      };
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      draftRef.current = next;
      dirtyRef.current = true;
      setDraft(next);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        commitNow(draftRef.current);
      }, debounceMs);
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      if (e.currentTarget.dataset.gridNavFocus === '1') {
        delete e.currentTarget.dataset.gridNavFocus;
        e.currentTarget.select();
      } else if (numeric && e.currentTarget.value === '0') {
        e.currentTarget.select();
      }
    };

    const handleBlur = () => {
      commitNow(draftRef.current);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Tab') {
        commitNow(draftRef.current);
        return;
      }

      if (!onGridNavigate || gridRow === undefined || gridCol === undefined) {
        if (e.key === 'Enter') {
          commitNow(draftRef.current);
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        commitNow(draftRef.current);
        onGridNavigate('up', gridRow, gridCol);
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        commitNow(draftRef.current);
        onGridNavigate('down', gridRow, gridCol);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        commitNow(draftRef.current);
        onGridNavigate(e.shiftKey ? 'up' : 'down', gridRow, gridCol);
        return;
      }

      if (e.key === 'ArrowLeft') {
        const el = e.currentTarget;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const len = el.value.length;
        if (
          start === null ||
          end === null ||
          (start === 0 && end === len) ||
          (start === 0 && end === 0)
        ) {
          e.preventDefault();
          commitNow(draftRef.current);
          onGridNavigate('left', gridRow, gridCol);
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        const el = e.currentTarget;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const len = el.value.length;
        if (
          start === null ||
          end === null ||
          (start === 0 && end === len) ||
          (start === len && end === len)
        ) {
          e.preventDefault();
          commitNow(draftRef.current);
          onGridNavigate('right', gridRow, gridCol);
        }
      }
    };

    return (
      <input
        type="text"
        inputMode={numeric ? 'decimal' : undefined}
        value={draft}
        disabled={disabled}
        placeholder={placeholder}
        aria-label={ariaLabel}
        title={title}
        data-grid-row={gridRow}
        data-grid-col={gridCol}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={className}
      />
    );
  }
);

SpreadsheetCellInput.displayName = 'SpreadsheetCellInput';

interface TableDirectionalPadProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  className?: string;
}

export const TableDirectionalPad: React.FC<TableDirectionalPadProps> = ({
  containerRef,
  className = ''
}) => {
  const handleStep = (direction: GridDirection) => {
    const container = containerRef.current;
    if (!container) return;

    const active = document.activeElement;
    if (
      active instanceof HTMLInputElement &&
      container.contains(active) &&
      active.dataset.gridRow !== undefined &&
      active.dataset.gridCol !== undefined
    ) {
      const moved = navigateGridCell(
        container,
        direction,
        Number(active.dataset.gridRow),
        Number(active.dataset.gridCol)
      );
      if (moved) return;
    }

    if (direction === 'left') {
      container.scrollBy({ left: -240, behavior: 'smooth' });
    } else if (direction === 'right') {
      container.scrollBy({ left: 240, behavior: 'smooth' });
    } else if (direction === 'up') {
      if (container.scrollTop > 0) {
        container.scrollBy({ top: -200, behavior: 'smooth' });
      } else {
        window.scrollBy({ top: -240, behavior: 'smooth' });
      }
    } else if (direction === 'down') {
      const maxTop = container.scrollHeight - container.clientHeight;
      if (maxTop > 4 && container.scrollTop < maxTop - 2) {
        container.scrollBy({ top: 200, behavior: 'smooth' });
      } else {
        window.scrollBy({ top: 240, behavior: 'smooth' });
      }
    }
  };

  const btnCls =
    'w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-950 hover:bg-white active:bg-slate-200 transition cursor-pointer';

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5 print:hidden ${className}`}
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleStep('left')}
        aria-label="Left"
        className={btnCls}
      >
        <ArrowLeft className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleStep('up')}
        aria-label="Up"
        className={btnCls}
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleStep('down')}
        aria-label="Down"
        className={btnCls}
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => handleStep('right')}
        aria-label="Right"
        className={btnCls}
      >
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
