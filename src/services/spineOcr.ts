import { createWorker } from 'tesseract.js';

export interface SpineOcrResult {
  rawText: string;
  suggestedTitle: string;
  suggestedAuthor: string;
}

export const OCR_LANGUAGES: { label: string; ocrCode: string }[] = [
  { label: 'English', ocrCode: 'eng' },
  { label: 'Hindi', ocrCode: 'hin' },
  { label: 'Telugu', ocrCode: 'tel' },
  { label: 'Spanish', ocrCode: 'spa' },
  { label: 'French', ocrCode: 'fra' },
  { label: 'German', ocrCode: 'deu' },
  { label: 'Japanese', ocrCode: 'jpn' },
];

function transformDataUrl(
  dataUrl: string,
  degrees: 0 | 90 | -90 | 180,
  mirror = false
): Promise<string> {
  if (degrees === 0 && !mirror) return Promise.resolve(dataUrl);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const swapDims = degrees === 90 || degrees === -90;
      const canvas = document.createElement('canvas');
      canvas.width = swapDims ? img.naturalHeight : img.naturalWidth;
      canvas.height = swapDims ? img.naturalWidth : img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.translate(canvas.width / 2, canvas.height / 2);
      if (mirror) {
        ctx.scale(-1, 1);
      }
      ctx.rotate((degrees * Math.PI) / 180);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to transform spine image for OCR'));
    img.src = dataUrl;
  });
}

function scoreReadableText(text: string): number {
  const words = text
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}'-]/gu, ''))
    .filter((w) => w.length >= 2);
  return words.reduce((acc, w) => acc + w.length, 0);
}

function parseTitleAndAuthor(raw: string): { title: string; author: string } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/[^\p{L}\p{N}\s'.,:&-]/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 2);

  if (lines.length === 0) {
    return { title: '', author: '' };
  }

  if (lines.length === 1) {
    return { title: lines[0], author: '' };
  }

  let titleIdx = 0;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].length > lines[titleIdx].length) {
      titleIdx = i;
    }
  }

  const title = lines[titleIdx];
  const remaining = lines.filter((_, idx) => idx !== titleIdx);
  const author =
    remaining.find((l) => l.split(' ').length >= 1 && l.split(' ').length <= 4) ||
    remaining[0] ||
    '';

  return { title, author };
}

/**
 * Runs client-side OCR on a cropped spine image.
 * Checks standard vertical (90/-90), landscape (0/180), and mirrored orientations.
 */
export async function scanSpineText(
  croppedDataUrl: string,
  ocrLang = 'eng'
): Promise<SpineOcrResult> {
  const worker = await createWorker(ocrLang);
  try {
    const transforms: { deg: 0 | 90 | -90 | 180; mirror: boolean }[] = [
      { deg: 90, mirror: false },
      { deg: -90, mirror: false },
      { deg: 0, mirror: false },
      { deg: 180, mirror: false },
      { deg: 90, mirror: true },
      { deg: -90, mirror: true },
      { deg: 0, mirror: true },
    ];

    let bestText = '';
    let bestScore = -1;

    for (const t of transforms) {
      const imgUrl = await transformDataUrl(croppedDataUrl, t.deg, t.mirror);
      const {
        data: { text },
      } = await worker.recognize(imgUrl);
      const score = scoreReadableText(text);
      if (score > bestScore) {
        bestScore = score;
        bestText = text;
      }
      if (score >= 16) break;
    }

    const { title, author } = parseTitleAndAuthor(bestText);
    return {
      rawText: bestText.trim(),
      suggestedTitle: title,
      suggestedAuthor: author,
    };
  } finally {
    await worker.terminate();
  }
}
