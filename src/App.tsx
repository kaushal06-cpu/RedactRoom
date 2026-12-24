import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { findFaces } from './faces';
import { render, type Box, type Style } from './redact';

export default function App() {
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [draft, setDraft] = useState<Box | null>(null);
  const [style, setStyle] = useState<Style>('solid');
  const [status, setStatus] = useState('Choose an image to start.');
  const canvas = useRef<HTMLCanvasElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const current = useRef<ImageBitmap | null>(null);

  useEffect(() => {
    if (!image || !canvas.current) return;
    render(canvas.current, image, boxes, style);
    if (draft) {
      const ctx = canvas.current.getContext('2d')!;
      ctx.strokeStyle = '#ff3b6b';
      ctx.lineWidth = Math.max(2, image.width / 300);
      ctx.strokeRect(draft.x, draft.y, draft.w, draft.h);
    }
  }, [image, boxes, draft, style]);

  async function open(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      current.current = bitmap;
      setImage(bitmap);
      setBoxes([]);
      setStatus('Drag to hide an area. Tap a box to remove it.');
    } catch {
      setStatus('That file could not be read as an image.');
    }
  }

  async function detect() {
    if (!image) return;
    setStatus('Looking for faces…');
    try {
      const found = await findFaces(image);
      if (current.current !== image) return;
      setBoxes((old) => [...old, ...found]);
      setStatus(`Found ${found.length} face(s). Check the image and add any that were missed.`);
    } catch {
      setStatus('Face detection failed to load. You can still draw boxes by hand.');
    }
  }

  function point(e: PointerEvent<HTMLCanvasElement>) {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * el.width) / r.width,
      y: ((e.clientY - r.top) * el.height) / r.height,
    };
  }

  function boxTo(p: { x: number; y: number }): Box {
    const s = start.current!;
    return { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
  }

  function down(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = point(e);
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (start.current) setDraft(boxTo(point(e)));
  }

  function up(e: PointerEvent<HTMLCanvasElement>) {
    if (!start.current) return;
    const p = point(e);
    const box = boxTo(p);
    const scale = e.currentTarget.width / e.currentTarget.getBoundingClientRect().width;
    if (box.w < 6 * scale && box.h < 6 * scale) {
      setBoxes((old) => {
        for (let i = old.length - 1; i >= 0; i--) {
          const b = old[i];
          if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
            return old.filter((_, j) => j !== i);
          }
        }
        return old;
      });
    } else {
      setBoxes((old) => [...old, box]);
    }
    cancel();
  }

  function cancel() {
    start.current = null;
    setDraft(null);
  }

  function download() {
    if (!image) return;
    const out = document.createElement('canvas');
    render(out, image, boxes, style);
    out.toBlob((blob) => {
      if (!blob) return setStatus('Export failed. Try a smaller image.');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'redacted.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }

  return (
    <main>
      <h1>RedactRoom</h1>
      <p>Your image stays on this device.</p>
      <input type="file" accept="image/*" onChange={open} />
      {image && (
        <>
          <div className="bar">
            <button onClick={detect}>Detect faces</button>
            <select value={style} onChange={(e) => setStyle(e.target.value as Style)}>
              <option value="solid">Solid black</option>
              <option value="pixelate">Pixelate</option>
            </select>
            <button onClick={() => setBoxes((b) => b.slice(0, -1))}>Undo</button>
            <button onClick={() => setBoxes([])}>Clear</button>
            <button onClick={download}>Download PNG</button>
          </div>
          <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} />
        </>
      )}
      <p role="status">{status}</p>
    </main>
  );
}
