import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, RefreshCw, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { Button, IconButton, Modal } from "../ui";
import { clamp, clampOffset, coverScale, fitFrame, outputSize, type Point } from "../../lib/cropMath";

export interface AspectOption {
  label: string;
  /** width / height. `null` keeps the image's own proportions. */
  value: number | null;
}

interface Props {
  file: File;
  title?: string;
  /** Initial aspect ratio (width/height). `null` = original proportions. Default 1 (square). */
  aspectRatio?: number | null;
  /** When given, the user can switch between these ratios. */
  aspectOptions?: AspectOption[];
  /**
   * "auto": PNG/WebP/GIF stay PNG (keeps transparency, e.g. logos), others become JPEG.
   * Use "png" for QR codes (JPEG artefacts can break scanning).
   */
  outputType?: "auto" | "png" | "jpeg";
  /** Longest side of the saved image in pixels. */
  maxSize?: number;
  onCancel: () => void;
  onSave: (blob: Blob) => void;
}

const MAX_ZOOM = 4;

export function ImageCropper({
  file,
  title = "Crop image",
  aspectRatio = 1,
  aspectOptions,
  outputType = "auto",
  maxSize = 1200,
  onCancel,
  onSave,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [aspect, setAspect] = useState<number | null>(aspectRatio);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  // Load the picked file.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => setImg(image);
    image.onerror = () => setLoadError(true);
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Frame size: depends on the aspect ratio and the screen.
  const effectiveAspect = useMemo(() => {
    if (aspect !== null) return aspect;
    if (!img) return 1;
    const rotated = Math.abs(rotation) % 180 === 90;
    return rotated ? img.naturalHeight / img.naturalWidth : img.naturalWidth / img.naturalHeight;
  }, [aspect, img, rotation]);

  const frame = useMemo(() => {
    const maxW = Math.min(420, (typeof window !== "undefined" ? window.innerWidth : 420) - 72);
    const maxH = Math.min(380, (typeof window !== "undefined" ? window.innerHeight : 700) * 0.42);
    return fitFrame(effectiveAspect, maxW, maxH);
  }, [effectiveAspect]);

  const clampTo = useCallback(
    (o: Point, z: number, r: number) =>
      img ? clampOffset(o, img.naturalWidth, img.naturalHeight, r, z, frame.w, frame.h) : o,
    [img, frame.w, frame.h]
  );

  // One drawing routine used by the main view, the result preview AND the export,
  // so what the admin sees is exactly what gets saved.
  const drawTo = useCallback(
    (canvas: HTMLCanvasElement, outW: number, outH: number, fill: string | null) => {
      if (!img) return;
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const k = outW / frame.w;
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, outW, outH);
      } else {
        ctx.clearRect(0, 0, outW, outH);
      }
      const s = coverScale(img.naturalWidth, img.naturalHeight, rotation, frame.w, frame.h) * zoom * k;
      ctx.save();
      ctx.translate(outW / 2 + offset.x * k, outH / 2 + offset.y * k);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (-img.naturalWidth * s) / 2, (-img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
      ctx.restore();
    },
    [img, frame.w, frame.h, rotation, zoom, offset]
  );

  useEffect(() => {
    if (canvasRef.current) drawTo(canvasRef.current, frame.w, frame.h, "#e5e7eb");
    if (previewRef.current) {
      const pw = 96;
      drawTo(previewRef.current, pw, Math.round(pw / (frame.w / frame.h)), "#e5e7eb");
    }
  }, [drawTo, frame.w, frame.h]);

  // Wheel zoom: a native, non-passive listener so the page behind doesn't scroll.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => {
        const next = clamp(z - e.deltaY * 0.0015, 1, MAX_ZOOM);
        setOffset((o) => clampTo(o, next, rotation));
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [clampTo, rotation, img]);

  function changeZoom(next: number) {
    const z = clamp(next, 1, MAX_ZOOM);
    setZoom(z);
    setOffset((o) => clampTo(o, z, rotation));
  }
  function changeRotation(delta: number) {
    const r = rotation + delta;
    setRotation(r);
    setOffset((o) => clampTo(o, zoom, r));
  }
  function changeAspect(value: number | null) {
    setAspect(value);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }
  function reset() {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }

  // Pointer events cover mouse, pen and touch.
  function onPointerDown(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    setOffset(
      clampTo(
        { x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) },
        zoom,
        rotation
      )
    );
  }
  function onPointerUp() {
    drag.current = null;
  }
  function onKeyDown(e: React.KeyboardEvent) {
    const step = 12;
    const delta: Record<string, Point> = {
      ArrowLeft: { x: step, y: 0 },
      ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    setOffset((o) => clampTo({ x: o.x + d.x, y: o.y + d.y }, zoom, rotation));
  }

  function handleSave() {
    if (!img) return;
    setSaving(true);
    // Use the exact requested ratio (the on-screen frame is rounded to whole pixels).
    const out = outputSize(effectiveAspect, maxSize);
    const canvas = document.createElement("canvas");

    const keepsAlpha = /png|webp|gif/.test(file.type);
    const type = outputType === "png" || (outputType === "auto" && keepsAlpha) ? "image/png" : "image/jpeg";
    // JPEG has no transparency: paint white underneath. PNG keeps transparent edges.
    drawTo(canvas, out.w, out.h, type === "image/jpeg" ? "#ffffff" : null);

    canvas.toBlob(
      (blob) => {
        setSaving(false);
        if (blob) onSave(blob);
      },
      type,
      type === "image/jpeg" ? 0.9 : undefined
    );
  }

  const previewH = Math.round(96 / (frame.w / frame.h));

  return (
    <Modal
      open
      persistent
      size="sm"
      title={title}
      subtitle="Drag to reposition, zoom to fit, then confirm."
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="success" icon={Check} onClick={handleSave} loading={saving} disabled={!img}>
            Use this crop
          </Button>
        </>
      }
    >
      {aspectOptions && aspectOptions.length > 1 && (
        <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Aspect ratio">
          {aspectOptions.map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => changeAspect(o.value)}
              aria-pressed={aspect === o.value}
              className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                aspect === o.value
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      {loadError ? (
        <p className="text-sm text-red-600" role="alert">
          This file could not be read as an image. Choose a JPG, PNG or WebP file.
        </p>
      ) : (
        <>
          <div
            ref={frameRef}
            tabIndex={0}
            role="application"
            aria-label="Crop area. Drag or use arrow keys to reposition."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            className="relative mx-auto bg-gray-200 rounded-lg overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing ring-1 ring-gray-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            style={{ width: frame.w, height: frame.h }}
          >
            {!img && <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-500">Loading…</div>}
            <canvas ref={canvasRef} className="block" style={{ width: frame.w, height: frame.h }} />
          </div>

          <div className="mt-4 flex items-center gap-2">
            <IconButton icon={ZoomOut} label="Zoom out" onClick={() => changeZoom(zoom - 0.1)} />
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => changeZoom(Number(e.target.value))}
              aria-label="Zoom"
              className="flex-1 accent-blue-600"
            />
            <IconButton icon={ZoomIn} label="Zoom in" onClick={() => changeZoom(zoom + 0.1)} />
          </div>

          <div className="mt-2 flex items-center justify-center gap-1">
            <IconButton icon={RotateCcw} label="Rotate left" onClick={() => changeRotation(-90)} />
            <IconButton icon={RotateCw} label="Rotate right" onClick={() => changeRotation(90)} />
            <IconButton icon={RefreshCw} label="Reset" onClick={reset} />
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-lg bg-gray-50 border border-gray-200 p-3">
            <canvas
              ref={previewRef}
              className="rounded border border-gray-300 bg-white flex-shrink-0"
              style={{ width: 96, height: previewH }}
              aria-label="Preview of the saved image"
            />
            <p className="text-xs text-gray-500">
              This is how the saved image will look. Nothing is uploaded until you confirm
              and save the page.
            </p>
          </div>
        </>
      )}
    </Modal>
  );
}
