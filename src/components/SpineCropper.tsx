import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crop,
  Loader2,
  RotateCcw,
  RotateCw,
  ScanText,
  Sparkles,
  Upload,
} from 'lucide-react';
import { OCR_LANGUAGES, scanSpineText } from '../services/spineOcr';
import {
  compressSpineToWebP,
  detectSpineTiltAngle,
  detectVerticalSpineBounds,
  estimateDataUrlKb,
  renderRotatedImageToCanvas,
  type CropRect,
} from '../utils/spineUtils';

interface SpineCropperProps {
  currentDataUrl?: string;
  onCropped: (dataUrl: string) => void;
  onDetectedMetadata?: (info: {
    title: string;
    author: string;
    rawText: string;
  }) => void;
}

type DragMode = 'move' | 'left' | 'right' | 'top' | 'bottom' | null;

export function SpineCropper({
  currentDataUrl,
  onCropped,
  onDetectedMetadata,
}: SpineCropperProps) {
  const [rawImg, setRawImg] = useState<HTMLImageElement | null>(null);
  const [rotatedImg, setRotatedImg] = useState<HTMLImageElement | null>(null);
  const [tiltDeg, setTiltDeg] = useState<number>(0);
  const [crop, setCrop] = useState<CropRect>({
    x: 0.3,
    y: 0.04,
    width: 0.4,
    height: 0.92,
  });
  const [sizeKb, setSizeKb] = useState<number | null>(
    currentDataUrl ? estimateDataUrlKb(currentDataUrl) : null
  );
  const [scanningOcr, setScanningOcr] = useState(false);
  const [ocrLang, setOcrLang] = useState<string>('eng');
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const lastCroppedUrlRef = useRef<string | undefined>(currentDataUrl);
  const dragStateRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startCrop: CropRect;
  } | null>(null);

  const applyCompression = useCallback(
    (img: HTMLImageElement, nextCrop: CropRect): string | null => {
      try {
        const result = compressSpineToWebP(img, nextCrop, 120, 550);
        setSizeKb(result.sizeKb);
        lastCroppedUrlRef.current = result.dataUrl;
        onCropped(result.dataUrl);
        return result.dataUrl;
      } catch {
        setError('Could not process image in this browser.');
        return null;
      }
    },
    [onCropped]
  );

  const runOcrOnUrl = useCallback(
    async (dataUrl: string, lang = ocrLang) => {
      if (!onDetectedMetadata) return;
      setScanningOcr(true);
      setOcrStatus('Scanning spine text (landscape, vertical & mirrored)...');
      try {
        const res = await scanSpineText(dataUrl, lang);
        if (res.suggestedTitle || res.suggestedAuthor) {
          onDetectedMetadata({
            title: res.suggestedTitle,
            author: res.suggestedAuthor,
            rawText: res.rawText,
          });
          setOcrStatus(
            `Detected: ${res.suggestedTitle || 'text'}${res.suggestedAuthor ? ` — ${res.suggestedAuthor}` : ''
            }`
          );
        } else {
          setOcrStatus(
            'Could not read spine text clearly — you can enter or search details below.'
          );
        }
      } catch {
        setOcrStatus('Spine OCR unavailable right now.');
      } finally {
        setScanningOcr(false);
      }
    },
    [onDetectedMetadata, ocrLang]
  );

  const rebuildRotatedAndDetect = useCallback(
    (baseImg: HTMLImageElement, angle: number, triggerOcr = false) => {
      if (angle === 0) {
        const detected = detectVerticalSpineBounds(baseImg);
        setRotatedImg(baseImg);
        setCrop(detected);
        const url = applyCompression(baseImg, detected);
        if (triggerOcr && url) void runOcrOnUrl(url);
        return;
      }

      const canvas = renderRotatedImageToCanvas(baseImg, angle);
      const rImg = new Image();
      rImg.onload = () => {
        const detected = detectVerticalSpineBounds(rImg);
        setRotatedImg(rImg);
        setCrop(detected);
        const url = applyCompression(rImg, detected);
        if (triggerOcr && url) void runOcrOnUrl(url);
      };
      rImg.src = canvas.toDataURL('image/png');
    },
    [applyCompression, runOcrOnUrl]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setOcrStatus(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const autoAngle = detectSpineTiltAngle(img);
        setRawImg(img);
        setTiltDeg(autoAngle);
        rebuildRotatedAndDetect(img, autoAngle, true);
      };
      img.onerror = () => setError('Unsupported or corrupted image file.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleTiltChange = (nextAngle: number) => {
    setTiltDeg(nextAngle);
    if (!rawImg) return;
    rebuildRotatedAndDetect(rawImg, nextAngle, false);
  };

  const handleAutoStraightenAndDetect = () => {
    if (!rawImg) return;
    const autoAngle = detectSpineTiltAngle(rawImg);
    setTiltDeg(autoAngle);
    rebuildRotatedAndDetect(rawImg, autoAngle, false);
  };

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const stage = stageRef.current;
    if (!drag || !stage || !drag.mode) return;

    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const s = drag.startCrop;
    const minW = 0.08;
    const minH = 0.2;

    const next: CropRect = { ...s };

    if (drag.mode === 'move') {
      next.x = Math.max(0, Math.min(1 - s.width, s.x + dx));
      next.y = Math.max(0, Math.min(1 - s.height, s.y + dy));
    } else if (drag.mode === 'left') {
      const newX = Math.max(0, Math.min(s.x + s.width - minW, s.x + dx));
      next.width = s.width + (s.x - newX);
      next.x = newX;
    } else if (drag.mode === 'right') {
      next.width = Math.max(minW, Math.min(1 - s.x, s.width + dx));
    } else if (drag.mode === 'top') {
      const newY = Math.max(0, Math.min(s.y + s.height - minH, s.y + dy));
      next.height = s.height + (s.y - newY);
      next.y = newY;
    } else if (drag.mode === 'bottom') {
      next.height = Math.max(minH, Math.min(1 - s.y, s.height + dy));
    }

    setCrop(next);
  };

  const endDrag = () => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    if (rotatedImg) {
      applyCompression(rotatedImg, crop);
    }
  };

  useEffect(() => {
    if (currentDataUrl && sizeKb === null) {
      setSizeKb(estimateDataUrlKb(currentDataUrl));
    }
  }, [currentDataUrl, sizeKb]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 rounded-xl bg-[#7a4b2a] px-3.5 py-2 text-xs font-medium text-amber-50 shadow-sm hover:bg-[#653c20] transition cursor-pointer">
          <Upload className="h-3.5 w-3.5" />
          {rawImg ? 'Choose another photo' : 'Upload spine photo'}
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {rawImg && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAutoStraightenAndDetect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6c4ae] bg-white px-3 py-1.5 text-xs font-medium text-[#4a392d] hover:bg-[#f4ece0] transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-700" />
              Auto-Straighten & Edge Detect
            </button>
            <select
              value={ocrLang}
              onChange={(e) => setOcrLang(e.target.value)}
              aria-label="OCR scan language"
              className="rounded-xl border border-[#d6c4ae] bg-white px-2 py-1.5 text-xs text-[#4a392d] focus:outline-none cursor-pointer"
            >
              {OCR_LANGUAGES.map((l) => (
                <option key={l.ocrCode} value={l.ocrCode}>
                  {l.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={scanningOcr || !lastCroppedUrlRef.current}
              onClick={() =>
                lastCroppedUrlRef.current &&
                void runOcrOnUrl(lastCroppedUrlRef.current, ocrLang)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6c4ae] bg-white px-3 py-1.5 text-xs font-medium text-[#4a392d] hover:bg-[#f4ece0] disabled:opacity-60 transition cursor-pointer"
            >
              {scanningOcr ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
              ) : (
                <ScanText className="h-3.5 w-3.5 text-amber-700" />
              )}
              Scan Spine Text
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {rotatedImg ? (
        <div className="space-y-2.5">
          {/* Tilt / Straighten controls for angled spines */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e5d9c7] bg-[#fbf7f0] px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#4a392d]">
              <RotateCw className="h-3.5 w-3.5 text-amber-800" />
              <span>Tilt: {tiltDeg > 0 ? `+${tiltDeg}°` : `${tiltDeg}°`}</span>
            </div>
            <input
              type="range"
              min={-25}
              max={25}
              step={0.5}
              value={tiltDeg}
              onChange={(e) => handleTiltChange(Number(e.target.value))}
              aria-label="Straighten tilted spine angle"
              className="flex-1 min-w-[120px] accent-[#7a4b2a] cursor-pointer"
            />
            <button
              type="button"
              onClick={() => handleTiltChange(0)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#dccdb9] bg-white px-2 py-1 text-[11px] font-medium text-[#5b483a] hover:bg-[#efe6d8] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              0°
            </button>
          </div>

          <p className="flex items-center gap-1.5 text-xs text-[#6b5748]">
            <Crop className="h-3.5 w-3.5 text-amber-700" />
            Drag the box or edges to fine-tune the upright spine crop.
          </p>

          <div
            ref={stageRef}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative mx-auto max-h-64 w-fit overflow-hidden rounded-xl border border-[#d6c4ae] bg-[#241a13] select-none touch-none"
          >
            <img
              src={rotatedImg.src}
              alt="Straightened spine source"
              className="block max-h-64 w-auto object-contain opacity-45"
              draggable={false}
            />

            {/* Highlighted crop window */}
            <div
              onPointerDown={(e) => startDrag('move', e)}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.width * 100}%`,
                height: `${crop.height * 100}%`,
              }}
              className="absolute border-2 border-amber-400 bg-transparent shadow-[0_0_0_9999px_rgba(20,14,10,0.45)] cursor-move"
            >
              <div
                onPointerDown={(e) => startDrag('left', e)}
                className="absolute -left-1.5 top-1/2 h-8 w-3 -translate-y-1/2 rounded-full bg-amber-400 border border-amber-950 cursor-ew-resize"
              />
              <div
                onPointerDown={(e) => startDrag('right', e)}
                className="absolute -right-1.5 top-1/2 h-8 w-3 -translate-y-1/2 rounded-full bg-amber-400 border border-amber-950 cursor-ew-resize"
              />
              <div
                onPointerDown={(e) => startDrag('top', e)}
                className="absolute left-1/2 -top-1.5 h-3 w-8 -translate-x-1/2 rounded-full bg-amber-400 border border-amber-950 cursor-ns-resize"
              />
              <div
                onPointerDown={(e) => startDrag('bottom', e)}
                className="absolute left-1/2 -bottom-1.5 h-3 w-8 -translate-x-1/2 rounded-full bg-amber-400 border border-amber-950 cursor-ns-resize"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#cbb8a0] bg-[#f7f1e7] p-4 text-center text-xs text-[#6b5748]">
          {currentDataUrl
            ? 'Using saved spine photo. Upload a new photo anytime to re-crop or straighten.'
            : 'Upload a spine photo (even tilted!). Shelf-Lyfe auto-straightens, detects edges, scans text to prefill title/author, and compresses to ~15–30 KB WebP.'}
        </div>
      )}

      {ocrStatus && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-900">
          {scanningOcr && <Loader2 className="h-3.5 w-3.5 animate-spin flex-shrink-0" />}
          <span>{ocrStatus}</span>
        </div>
      )}

      {sizeKb !== null && (
        <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs text-emerald-800">
          <span>Compressed WebP (120×550px)</span>
          <strong>{sizeKb} KB · Firestore ready</strong>
        </div>
      )}
    </div>
  );
}
