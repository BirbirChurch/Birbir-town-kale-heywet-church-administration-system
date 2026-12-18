import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eraser, RotateCcw, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { DualDateInput } from './DualDate';
import { getTodayIsoDate } from '../utils/ethiopianDate';

interface StrokePoint {
  x: number;
  y: number;
}

interface CanvasStroke {
  color: string;
  width: number;
  points: StrokePoint[];
}

const PEN_COLORS = [
  { id: 'navy', labelAm: 'ጥቁር ሰማያዊ', hex: '#0f172a' },
  { id: 'blue', labelAm: 'ሰማያዊ እስክሪብቶ', hex: '#1d4ed8' },
  { id: 'black', labelAm: 'ጥቁር', hex: '#111827' }
];

const PEN_WIDTHS = [
  { id: 'thin', labelAm: 'ቀጭን', value: 2 },
  { id: 'medium', labelAm: 'መካከለኛ', value: 3.2 },
  { id: 'bold', labelAm: 'ወፍራም', value: 4.8 }
];

function drawSmoothStroke(ctx: CanvasRenderingContext2D, stroke: CanvasStroke) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export interface SignaturePadModalProps {
  isOpen: boolean;
  subtitle: string;
  title: string;
  initialSignerName?: string;
  initialSignedDate?: string;
  initialNote?: string;
  initialSignatureDataUrl?: string;
  quickNameCandidates?: string[];
  reusableSignature?: {
    signerName?: string;
    signatureDataUrl?: string;
  } | null;
  requireDrawnSignature?: boolean;
  onClose: () => void;
  onSave: (payload: {
    signerName: string;
    signedAt: string;
    note?: string;
    signatureDataUrl?: string;
  }) => void;
}

export const SignaturePadModal: React.FC<SignaturePadModalProps> = ({
  isOpen,
  subtitle,
  title,
  initialSignerName = '',
  initialSignedDate,
  initialNote = '',
  initialSignatureDataUrl,
  quickNameCandidates = [],
  reusableSignature = null,
  requireDrawnSignature = false,
  onClose,
  onSave
}) => {
  const { t } = useLanguage();

  const [signerName, setSignerName] = useState(initialSignerName);
  const [signedDate, setSignedDate] = useState(initialSignedDate || getTodayIsoDate());
  const [signNote, setSignNote] = useState(initialNote);
  const [penColor, setPenColor] = useState(PEN_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState<number>(PEN_WIDTHS[1].value);
  const [reusedExistingDataUrl, setReusedExistingDataUrl] = useState<string | undefined>(
    initialSignatureDataUrl
  );
  const [formError, setFormError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const [strokes, setStrokes] = useState<CanvasStroke[]>([]);
  const activeStrokeRef = useRef<CanvasStroke | null>(null);
  const isDrawingRef = useRef(false);
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: 520,
    height: 210
  });

  useEffect(() => {
    if (!isOpen) return;
    setSignerName(initialSignerName);
    setSignedDate(initialSignedDate || getTodayIsoDate());
    setSignNote(initialNote);
    setReusedExistingDataUrl(initialSignatureDataUrl);
    setStrokes([]);
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    setFormError('');
  }, [isOpen, initialSignerName, initialSignedDate, initialNote, initialSignatureDataUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const el = canvasWrapRef.current;
    if (!el) return;

    const updateDims = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));
      setCanvasSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    updateDims();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateDims) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateDims);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateDims);
    };
  }, [isOpen]);

  const redrawCanvas = useCallback(
    (extraStroke?: CanvasStroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const targetW = Math.round(canvasSize.width * dpr);
      const targetH = Math.round(canvasSize.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);

      const scaleToCanvas = (pt: StrokePoint): StrokePoint => ({
        x: pt.x * canvasSize.width,
        y: pt.y * canvasSize.height
      });

      strokes.forEach((st) => {
        drawSmoothStroke(ctx, {
          ...st,
          points: st.points.map(scaleToCanvas)
        });
      });

      if (extraStroke) {
        drawSmoothStroke(ctx, {
          ...extraStroke,
          points: extraStroke.points.map(scaleToCanvas)
        });
      }
    },
    [canvasSize, strokes]
  );

  useEffect(() => {
    if (!isOpen) return;
    redrawCanvas(activeStrokeRef.current);
  }, [isOpen, redrawCanvas]);

  if (!isOpen) return null;

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    if (reusedExistingDataUrl) {
      setReusedExistingDataUrl(undefined);
    }
    setFormError('');
    isDrawingRef.current = true;
    const pt = getNormalizedPoint(e);
    const nextStroke: CanvasStroke = {
      color: penColor,
      width: penWidth,
      points: [pt]
    };
    activeStrokeRef.current = nextStroke;
    redrawCanvas(nextStroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getNormalizedPoint(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.0015) {
      return;
    }
    activeStrokeRef.current.points.push(pt);
    redrawCanvas(activeStrokeRef.current);
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    isDrawingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    const completed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (completed && completed.points.length > 0) {
      setStrokes((prev) => [...prev, completed]);
    }
  };

  const exportCompactSignaturePng = (): string | undefined => {
    if (strokes.length === 0) {
      return reusedExistingDataUrl;
    }
    const exportW = 440;
    const exportH = 160;
    const offscreen = document.createElement('canvas');
    offscreen.width = exportW;
    offscreen.height = exportH;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return undefined;

    strokes.forEach((st) => {
      drawSmoothStroke(ctx, {
        ...st,
        points: st.points.map((p) => ({ x: p.x * exportW, y: p.y * exportH }))
      });
    });

    return offscreen.toDataURL('image/png');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = signerName.trim();
    const signaturePng = exportCompactSignaturePng();

    if (requireDrawnSignature && !signaturePng) {
      setFormError(
        t(
          'እባክዎ በሳጥኑ ውስጥ በማውዝ ወይም በስልክ ጣት ፊርማዎን ይፈርሙ።',
          'Please draw your signature in the pad using mouse or touch.'
        )
      );
      return;
    }

    if (!cleanName && !signaturePng) {
      setFormError(
        t(
          'እባክዎ የፈራሚውን ስም ያስገቡ ወይም በሳጥኑ ውስጥ በማውዝ/በጣት ይፈርሙ።',
          'Please enter the signer name or draw a signature on the pad.'
        )
      );
      return;
    }

    onSave({
      signerName: cleanName || t('ያልተጠቀሰ ፈራሚ', 'Unnamed Signatory'),
      signedAt: signedDate || getTodayIsoDate(),
      note: signNote.trim() || undefined,
      signatureDataUrl: signaturePng
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-contain print:hidden"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-xl bg-white sm:rounded-2xl rounded-t-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[95dvh] flex flex-col"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] text-amber-300 font-bold truncate">{subtitle}</div>
            <h4 className="text-sm sm:text-base font-extrabold truncate">{title}</h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t('ዝጋ', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">
              {t('የፈራሚው ሙሉ ስም', 'Signatory Full Name')}
            </label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder={t('ሙሉ ስም ያስገቡ...', 'Enter full name...')}
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
            {quickNameCandidates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-500 font-semibold">
                  {t('ፈጣን ምርጫ፦', 'Quick select:')}
                </span>
                {quickNameCandidates.slice(0, 5).map((cand) => (
                  <button
                    key={cand}
                    type="button"
                    onClick={() => setSignerName(cand)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                      signerName === cand
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {cand}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-600">{t('ቀለም፦', 'Ink:')}</span>
              {PEN_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setPenColor(c.hex)}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer transition ${
                    penColor === c.hex ? 'border-amber-500 scale-110' : 'border-white shadow-xs'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.labelAm}
                />
              ))}
              <span className="text-slate-300 mx-0.5">|</span>
              <span className="text-[11px] font-bold text-slate-600">{t('ውፍረት፦', 'Size:')}</span>
              {PEN_WIDTHS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setPenWidth(w.value)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    penWidth === w.value
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {w.labelAm}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                disabled={strokes.length === 0}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('ቀልብስ', 'Undo')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStrokes([]);
                  activeStrokeRef.current = null;
                  setReusedExistingDataUrl(undefined);
                }}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-xs font-bold text-rose-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{t('አጽዳ', 'Clear')}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700">
                {t(
                  'እዚህ ሳጥን ውስጥ በማውዝ ወይም በስልክ ጣት ይፈርሙ',
                  'Draw signature below with mouse or touch'
                )}
              </span>
              {reusableSignature?.signatureDataUrl && strokes.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setReusedExistingDataUrl(reusableSignature.signatureDataUrl);
                    if (!signerName.trim() && reusableSignature.signerName) {
                      setSignerName(reusableSignature.signerName);
                    }
                  }}
                  className="text-[11px] font-bold text-blue-800 hover:underline cursor-pointer"
                >
                  {t('ቀድሞ የነበረውን ፊርማ አምጣ', 'Load previous signature')}
                </button>
              )}
            </div>

            <div
              ref={canvasWrapRef}
              className="relative w-full h-[200px] sm:h-[220px] rounded-xl border-2 border-slate-300 bg-white overflow-hidden select-none"
              style={{ touchAction: 'none' }}
            >
              <div className="absolute left-6 right-6 bottom-9 border-b border-dashed border-slate-200 pointer-events-none" />

              {strokes.length === 0 && reusedExistingDataUrl && (
                <div className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none">
                  <img
                    src={reusedExistingDataUrl}
                    alt="Saved signature"
                    className="max-h-full max-w-full object-contain opacity-90"
                  />
                </div>
              )}

              {strokes.length === 0 && !reusedExistingDataUrl && (
                <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-slate-300 pointer-events-none">
                  {t('ፊርማዎን እዚህ ይጻፉ (Mouse / Touch)...', 'Sign here (Mouse / Touch)...')}
                </div>
              )}

              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                className="relative z-10 w-full h-full block cursor-crosshair touch-none"
                style={{ touchAction: 'none', userSelect: 'none' }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                {t('የተፈረመበት ቀን', 'Date Signed')}
              </label>
              <DualDateInput value={signedDate} onChange={setSignedDate} compact />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                {t('አጭር ማስታወሻ (አማራጭ)', 'Optional Note')}
              </label>
              <input
                type="text"
                value={signNote}
                onChange={(e) => setSignNote(e.target.value)}
                placeholder={t('ለምሳሌ፦ በስብሰባ ጸድቋል', 'e.g. Approved at council')}
                className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
              {formError}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            {t('ተው', 'Cancel')}
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{t('ፊርማውን አስቀምጥ', 'Save Signature')}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
