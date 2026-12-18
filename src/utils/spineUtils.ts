import type { SpineFont, SpineHeight, SpineTexture } from '../types/book';

export interface SpinePreset {
  name: string;
  color: string;
  textColor: string;
  accentColor: string;
  texture: SpineTexture;
}

export const COZY_SPINE_PRESETS: SpinePreset[] = [
  {
    name: 'Oxblood Leather',
    color: '#6b272d',
    textColor: '#f4e3c1',
    accentColor: '#d4af37',
    texture: 'leather',
  },
  {
    name: 'Forest Cloth',
    color: '#2c4c3e',
    textColor: '#f3ebd8',
    accentColor: '#c9a66b',
    texture: 'linen',
  },
  {
    name: 'Midnight Navy',
    color: '#23344d',
    textColor: '#f5efe6',
    accentColor: '#d8b467',
    texture: 'linen',
  },
  {
    name: 'Warm Terracotta',
    color: '#b45a3c',
    textColor: '#fdf6ec',
    accentColor: '#f0cfa0',
    texture: 'paper',
  },
  {
    name: 'Mustard Linen',
    color: '#c48f32',
    textColor: '#251a12',
    accentColor: '#5c3b16',
    texture: 'linen',
  },
  {
    name: 'Sage Paperback',
    color: '#738a72',
    textColor: '#1f281f',
    accentColor: '#eef3ea',
    texture: 'paper',
  },
  {
    name: 'Cream Penguin',
    color: '#efe5d1',
    textColor: '#2a211b',
    accentColor: '#c45b2c',
    texture: 'paper',
  },
  {
    name: 'Plum Velvet',
    color: '#4f2d4c',
    textColor: '#f5e7dc',
    accentColor: '#d9b589',
    texture: 'matte',
  },
  {
    name: 'Espresso',
    color: '#3c281e',
    textColor: '#efe1cc',
    accentColor: '#c49a52',
    texture: 'leather',
  },
  {
    name: 'Dusty Blue',
    color: '#5a768a',
    textColor: '#f8f4ed',
    accentColor: '#dfd3be',
    texture: 'matte',
  },
];

export const SPINE_HEIGHT_PX: Record<SpineHeight, number> = {
  pocket: 214,
  standard: 244,
  tall: 274,
};

export const SPINE_FONT_CLASS: Record<SpineFont, string> = {
  serif: 'font-spine-serif',
  sans: 'font-spine-sans',
  typewriter: 'font-spine-typewriter',
  vintage: 'font-spine-vintage',
};

export function getSpineWidthPx(pageCount?: number): number {
  const pages = pageCount && pageCount > 0 ? pageCount : 280;
  // Map ~100..900 pages to 34..66 px
  const clamped = Math.max(90, Math.min(950, pages));
  return Math.round(34 + ((clamped - 90) / (950 - 90)) * 32);
}

export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#f6efe4';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#241a13' : '#f7f0e4';
}

export function pickColorFromTitle(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = title.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % COZY_SPINE_PRESETS.length;
  return COZY_SPINE_PRESETS[index].color;
}

export interface CropRect {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  width: number; // normalized 0..1
  height: number; // normalized 0..1
}

/**
 * Smart edge detector for vertical book spines in an uploaded photo.
 * Analyzes vertical column gradient energy to locate the most prominent
 * vertical book spine strip, returning a normalized CropRect.
 */
export function detectVerticalSpineBounds(img: HTMLImageElement): CropRect {
  const sampleW = 160;
  const sampleH = 160;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { x: 0.3, y: 0.04, width: 0.4, height: 0.92 };
  }

  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  // Compute vertical edge strength per column (horizontal luminance differences)
  const colEdge = new Float32Array(sampleW);
  for (let x = 1; x < sampleW - 1; x++) {
    let sum = 0;
    for (let y = Math.floor(sampleH * 0.1); y < Math.floor(sampleH * 0.9); y++) {
      const idxL = (y * sampleW + (x - 1)) * 4;
      const idxR = (y * sampleW + (x + 1)) * 4;
      const lumL = 0.299 * data[idxL] + 0.587 * data[idxL + 1] + 0.114 * data[idxL + 2];
      const lumR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
      sum += Math.abs(lumR - lumL);
    }
    colEdge[x] = sum / (sampleH * 0.8);
  }

  // Find strongest left edge in [0.05..0.48] and strongest right edge in [0.52..0.95]
  // or if image is already narrow/vertical, keep generous bounds
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  if (aspect < 0.42) {
    return { x: 0.04, y: 0.02, width: 0.92, height: 0.96 };
  }

  let bestLeft = Math.floor(sampleW * 0.28);
  let bestLeftScore = -1;
  for (let x = Math.floor(sampleW * 0.06); x <= Math.floor(sampleW * 0.46); x++) {
    if (colEdge[x] > bestLeftScore) {
      bestLeftScore = colEdge[x];
      bestLeft = x;
    }
  }

  let bestRight = Math.floor(sampleW * 0.72);
  let bestRightScore = -1;
  for (let x = Math.max(bestLeft + 18, Math.floor(sampleW * 0.52)); x <= Math.floor(sampleW * 0.94); x++) {
    if (colEdge[x] > bestRightScore) {
      bestRightScore = colEdge[x];
      bestRight = x;
    }
  }

  const normX = Math.max(0.02, bestLeft / sampleW);
  const normW = Math.min(0.96 - normX, Math.max(0.14, (bestRight - bestLeft) / sampleW));

  return {
    x: Number(normX.toFixed(3)),
    y: 0.03,
    width: Number(normW.toFixed(3)),
    height: 0.94,
  };
}

/**
 * Crops the image to CropRect, resizes to ~120x550px, and compresses as WebP
 * aiming for ~15-30 KB so it fits comfortably inside Cloud Firestore documents.
 */
export function compressSpineToWebP(
  img: HTMLImageElement,
  crop: CropRect,
  targetWidth = 120,
  targetHeight = 550
): { dataUrl: string; sizeKb: number } {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const sx = Math.max(0, Math.round(crop.x * img.naturalWidth));
  const sy = Math.max(0, Math.round(crop.y * img.naturalHeight));
  const sw = Math.max(10, Math.round(crop.width * img.naturalWidth));
  const sh = Math.max(10, Math.round(crop.height * img.naturalHeight));

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);

  // Try WebP quality steps until <= 30 KB
  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  while (estimateDataUrlKb(dataUrl) > 30 && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/webp', quality);
  }

  return {
    dataUrl,
    sizeKb: estimateDataUrlKb(dataUrl),
  };
}

export function estimateDataUrlKb(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  const bytes = Math.ceil((base64.length * 3) / 4);
  return Math.max(1, Math.round(bytes / 1024));
}

/**
 * Renders an image rotated by angleDeg onto a new canvas, returning a data URL
 * or canvas that can be used for upright cropping & edge detection.
 */
export function renderRotatedImageToCanvas(
  img: HTMLImageElement,
  angleDeg: number
): HTMLCanvasElement {
  const rad = (angleDeg * Math.PI) / 180;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const newW = Math.max(1, Math.round(w * cos + h * sin));
  const newH = Math.max(1, Math.round(w * sin + h * cos));

  const canvas = document.createElement('canvas');
  canvas.width = newW;
  canvas.height = newH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#1f1712';
  ctx.fillRect(0, 0, newW, newH);
  ctx.translate(newW / 2, newH / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, -w / 2, -h / 2);
  return canvas;
}

/**
 * Estimates the tilt angle (in degrees, -18..+18) of a tilted vertical spine
 * by testing column-edge sharpness across candidate angles.
 */
export function detectSpineTiltAngle(img: HTMLImageElement): number {
  const sampleSize = 96;
  const testCanvas = document.createElement('canvas');
  testCanvas.width = sampleSize;
  testCanvas.height = sampleSize;
  const ctx = testCanvas.getContext('2d');
  if (!ctx) return 0;

  let bestAngle = 0;
  let bestPeak = -1;

  for (let angle = -18; angle <= 18; angle += 2) {
    ctx.clearRect(0, 0, sampleSize, sampleSize);
    ctx.save();
    ctx.translate(sampleSize / 2, sampleSize / 2);
    ctx.rotate((angle * Math.PI) / 180);
    const scale = Math.min(
      sampleSize / Math.max(1, img.naturalWidth),
      sampleSize / Math.max(1, img.naturalHeight)
    );
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
    let maxColScore = 0;
    for (let x = 8; x < sampleSize - 8; x++) {
      let colSum = 0;
      for (let y = 12; y < sampleSize - 12; y++) {
        const idxL = (y * sampleSize + (x - 1)) * 4;
        const idxR = (y * sampleSize + (x + 1)) * 4;
        const lumL = 0.299 * data[idxL] + 0.587 * data[idxL + 1] + 0.114 * data[idxL + 2];
        const lumR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
        colSum += Math.abs(lumR - lumL);
      }
      if (colSum > maxColScore) maxColScore = colSum;
    }

    // Slight preference for 0° if tie
    const weighted = maxColScore * (angle === 0 ? 1.03 : 1);
    if (weighted > bestPeak) {
      bestPeak = weighted;
      bestAngle = angle;
    }
  }

  return bestAngle;
}

/**
 * Compresses an optional uploaded book cover image to a lightweight WebP (~180x270px).
 */
export function compressCoverToWebP(
  img: HTMLImageElement,
  targetWidth = 180,
  targetHeight = 270
): { dataUrl: string; sizeKb: number } {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Center-crop to 2:3 aspect ratio
  const targetRatio = targetWidth / targetHeight;
  const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcRatio > targetRatio) {
    sw = Math.round(img.naturalHeight * targetRatio);
    sx = Math.round((img.naturalWidth - sw) / 2);
  } else {
    sh = Math.round(img.naturalWidth / targetRatio);
    sy = Math.round((img.naturalHeight - sh) / 2);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  while (estimateDataUrlKb(dataUrl) > 30 && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/webp', quality);
  }

  return { dataUrl, sizeKb: estimateDataUrlKb(dataUrl) };
}

/**
 * Generates a realistic photographic-style SVG data URL for demo "photo" spines
 * so demo books with spineType === 'photo' render crisp, offline-safe spine imagery.
 */
export function createDemoSpinePhotoUrl(
  title: string,
  author: string,
  bg: string,
  accent: string,
  textColor: string
): string {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeAuthor = author.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="550" viewBox="0 0 120 550">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
        <stop offset="18%" stop-color="#ffffff" stop-opacity="0.02"/>
        <stop offset="82%" stop-color="#000000" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.34"/>
      </linearGradient>
    </defs>
    <rect width="120" height="550" fill="${bg}"/>
    <rect width="120" height="550" fill="url(#g)"/>
    <rect x="8" y="24" width="104" height="5" fill="${accent}" opacity="0.85"/>
    <rect x="8" y="34" width="104" height="2" fill="${accent}" opacity="0.6"/>
    <rect x="8" y="514" width="104" height="2" fill="${accent}" opacity="0.6"/>
    <rect x="8" y="521" width="104" height="5" fill="${accent}" opacity="0.85"/>
    <text x="60" y="260" fill="${textColor}" font-family="Georgia, serif" font-size="22" font-weight="bold" text-anchor="middle" transform="rotate(-90 60 260)">${safeTitle}</text>
    <text x="60" y="470" fill="${accent}" font-family="Georgia, serif" font-size="13" text-anchor="middle">${safeAuthor.split(' ').slice(-1)[0]}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
