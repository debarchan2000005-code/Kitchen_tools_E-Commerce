// Pure geometry for the image cropper (kept separate so it can be unit-tested).
//
// Model: the crop "frame" is fw x fh pixels. The image is drawn centred in the
// frame, rotated by a multiple of 90 degrees, scaled so it always COVERS the
// frame (no empty edges) times a user zoom >= 1, and shifted by an offset.

export interface Size { w: number; h: number }
export interface Point { x: number; y: number }

export function rotatedSize(w: number, h: number, rotation: number): Size {
  return Math.abs(rotation) % 180 === 90 ? { w: h, h: w } : { w, h };
}

/** Smallest scale at which the (rotated) image still covers the whole frame. */
export function coverScale(iw: number, ih: number, rotation: number, fw: number, fh: number): number {
  const r = rotatedSize(iw, ih, rotation);
  return Math.max(fw / r.w, fh / r.h);
}

/** Keep the image covering the frame: it can never be dragged past its edges. */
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

/** Frame size for an aspect ratio (width / height), fitted inside a max box. */
export function fitFrame(aspect: number, maxW: number, maxH: number): Size {
  let w = maxW;
  let h = w / aspect;
  if (h > maxH) {
    h = maxH;
    w = h * aspect;
  }
  return { w: Math.round(w), h: Math.round(h) };
}

/** Output pixel size for an aspect ratio, with the long side capped. */
export function outputSize(aspect: number, longSide: number): Size {
  return aspect >= 1
    ? { w: longSide, h: Math.round(longSide / aspect) }
    : { w: Math.round(longSide * aspect), h: longSide };
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
