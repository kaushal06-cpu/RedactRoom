export type Box = { x: number; y: number; w: number; h: number };
export type Style = 'solid' | 'label' | 'pixelate';

export function render(canvas: HTMLCanvasElement, image: ImageBitmap, boxes: Box[], style: Style) {
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);

  for (const box of boxes) {
    const x = Math.max(0, Math.floor(box.x));
    const y = Math.max(0, Math.floor(box.y));
    const w = Math.min(image.width, Math.ceil(box.x + box.w)) - x;
    const h = Math.min(image.height, Math.ceil(box.y + box.h)) - y;
    if (w <= 0 || h <= 0) continue;

    if (style !== 'pixelate') {
      ctx.fillStyle = '#000';
      ctx.fillRect(x, y, w, h);
      if (style === 'label') {
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.min(h * 0.6, w / 6)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('REDACTED', x + w / 2, y + h / 2, w);
      }
      continue;
    }

    const block = Math.max(w, h) / 6;
    const tiny = document.createElement('canvas');
    tiny.width = Math.max(1, Math.round(w / block));
    tiny.height = Math.max(1, Math.round(h / block));
    tiny.getContext('2d')!.drawImage(canvas, x, y, w, h, 0, 0, tiny.width, tiny.height);
    ctx.clearRect(x, y, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, 0, 0, tiny.width, tiny.height, x, y, w, h);
    ctx.imageSmoothingEnabled = true;
  }
}
