
export interface Size { w: number; h: number }
export interface Point { x: number; y: number }

export function rotatedSize(w: number, h: number, rotation: number): Size {
  return Math.abs(rotation) % 180 === 90 ? { w: h, h: w } : { w, h };
}

export function coverScale(iw: number, ih: number, rotation: number, fw: number, fh: number): number {
  const r = rotatedSize(iw, ih, rotation);
  return Math.max(fw / r.w, fh / r.h);
}

export function clampOffset(
  offset: Point,
  iw: number,
  ih: number,
  rotation: number,
  zoom: number,
  fw: number,
  fh: number
): Point {
  const r = rotatedSize(iw, ih, rotation);
  const s = coverScale(iw, ih, rotation, fw, fh) * zoom;
  const maxX = Math.max(0, (r.w * s - fw) / 2);
  const maxY = Math.max(0, (r.h * s - fh) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)),
    y: Math.min(maxY, Math.max(-maxY, offset.y)),
  };
}

export function fitFrame(aspect: number, maxW: number, maxH: number): Size {
  let w = maxW;
  let h = w / aspect;
  if (h > maxH) {
    h = maxH;
    w = h * aspect;
  }
  return { w: Math.round(w), h: Math.round(h) };
}

export function outputSize(aspect: number, longSide: number): Size {
  return aspect >= 1
    ? { w: longSide, h: Math.round(longSide / aspect) }
    : { w: Math.round(longSide * aspect), h: longSide };
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
