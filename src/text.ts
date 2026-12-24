import { createWorker } from 'tesseract.js';
import type { Box } from './redact';

const PATTERNS = [
  /[\w.+-]+@[\w-]+\.[\w.-]+/g, // email
  /(?:\+?\d[\s-]?){9,}\d/g, // phone, Aadhaar, card and account numbers
  /\b[A-Z]{5}\d{4}[A-Z]\b/g, // PAN
];

export async function findSensitiveText(image: ImageBitmap): Promise<Box[]> {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.drawImage(image, 0, 0);

  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(canvas);
    return data.lines.flatMap((line) => {
      let text = '';
      const words = line.words.map((word) => {
        const start = text.length;
        text += word.text + ' ';
        return { start, end: start + word.text.length, bbox: word.bbox };
      });
      return PATTERNS.flatMap((p) => Array.from(text.matchAll(p))).flatMap((m) =>
        words
          .filter((w) => w.start < m.index! + m[0].length && w.end > m.index!)
          .map(({ bbox: b }) => ({ x: b.x0 - 3, y: b.y0 - 3, w: b.x1 - b.x0 + 6, h: b.y1 - b.y0 + 6 })),
      );
    });
  } finally {
    await worker.terminate();
  }
}
