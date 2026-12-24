import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { findFaces } from './faces';
import { loadImage, sha256 } from './files';
import { render, type Box, type Style } from './redact';
import { findSensitiveText } from './text';

type History = { past: Box[][]; now: Box[]; future: Box[][] };
const EMPTY: History = { past: [], now: [], future: [] };

export default function App() {
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [history, setHistory] = useState<History>(EMPTY);
  const [draft, setDraft] = useState<Box | null>(null);
  const [style, setStyle] = useState<Style>('solid');
  const [format, setFormat] = useState('image/png');
  const [status, setStatus] = useState('');
  const [hash, setHash] = useState('');
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const current = useRef<ImageBitmap | null>(null);

  const commit = (next: (boxes: Box[]) => Box[]) =>
    setHistory((h) => ({ past: [...h.past, h.now], now: next(h.now), future: [] }));
  const undo = () =>
    setHistory((h) =>
      h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h,
    );
  const redo = () =>
    setHistory((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h));

  async function load(file?: File) {
    if (!file) return;
    try {
      const bitmap = await loadImage(file);
      current.current = bitmap;
      setImage(bitmap);
      setHistory(EMPTY);
      setHash('');
      setStatus('Drag to hide an area. Tap a box to remove it.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not read that file.');
    }
  }

  useEffect(() => {
    const paste = (e: ClipboardEvent) => load(e.clipboardData?.files[0]);
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || (k !== 'z' && k !== 'y')) return;
      e.preventDefault();
      if (k === 'y' || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('paste', paste);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('paste', paste);
      window.removeEventListener('keydown', key);
    };
  }, []);

  useEffect(() => {
    if (!image || !canvas.current) return;
    render(canvas.current, image, history.now, style);
    if (!draft) return;
    const ctx = canvas.current.getContext('2d')!;
    ctx.strokeStyle = '#7c5cff';
    ctx.lineWidth = Math.max(2, image.width / 300);
    ctx.strokeRect(draft.x, draft.y, draft.w, draft.h);
  }, [image, history.now, draft, style]);

  async function detect(finder: (i: ImageBitmap) => Promise<Box[]>, label: string) {
    if (!image) return;
    setBusy(true);
    setStatus(`Scanning for ${label}…`);
    try {
      const found = await finder(image);
      if (current.current !== image) return;
      if (found.length) commit((boxes) => [...boxes, ...found]);
      setStatus(`${found.length} area(s) marked for ${label}. Review the image before exporting.`);
    } catch {
      setStatus(`Could not scan for ${label}. You can still draw boxes by hand.`);
    } finally {
      setBusy(false);
    }
  }

  function exportBlob(type: string) {
    const out = document.createElement('canvas');
    render(out, image!, history.now, style);
    return new Promise<Blob>((resolve, reject) =>
      out.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), type, 0.92),
    );
  }

  async function download() {
    try {
      const blob = await exportBlob(format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `redacted.${blob.type.split('/')[1]}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setHash(await sha256(blob));
    } catch {
      setStatus('Export failed. Try a smaller image.');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportBlob('image/png') })]);
      setStatus('Copied to clipboard.');
    } catch {
      setStatus('This browser blocked copying. Use Download instead.');
    }
  }

  function point(e: PointerEvent<HTMLCanvasElement>) {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * el.width) / r.width, y: ((e.clientY - r.top) * el.height) / r.height };
  }

  function boxTo(p: { x: number; y: number }): Box {
    const s = start.current!;
    return { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
  }

  function cancel() {
    start.current = null;
    setDraft(null);
  }

  function up(e: PointerEvent<HTMLCanvasElement>) {
    if (!start.current) return;
    const p = point(e);
    const box = boxTo(p);
    const min = (6 * e.currentTarget.width) / e.currentTarget.getBoundingClientRect().width;
    if (box.w < min && box.h < min) {
      const hit = [...history.now].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      if (hit) commit((boxes) => boxes.filter((b) => b !== hit));
    } else {
      commit((boxes) => [...boxes, box]);
    }
    cancel();
  }

  return (
    <main
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        load(e.dataTransfer.files[0]);
      }}
    >
      <header>
        <h1>RedactRoom</h1>
        <span className="badge">Images stay on your device</span>
      </header>

      <label className={image ? 'drop small' : 'drop'}>
        <strong>{image ? 'Open another image' : 'Drop, paste or choose an image'}</strong>
        <span>PNG, JPEG or WebP, up to 25 MB</span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>

      {image && (
        <>
          <div className="bar">
            <button disabled={busy} onClick={() => detect(findFaces, 'faces')}>Find faces</button>
            <button disabled={busy} onClick={() => detect(findSensitiveText, 'private text')}>Find private text</button>
            <select aria-label="Redaction style" value={style} onChange={(e) => setStyle(e.target.value as Style)}>
              <option value="solid">Solid black</option>
              <option value="label">Labelled</option>
              <option value="pixelate">Pixelate</option>
            </select>
            <button disabled={!history.past.length} onClick={undo}>Undo</button>
            <button disabled={!history.future.length} onClick={redo}>Redo</button>
            <button disabled={!history.now.length} onClick={() => commit(() => [])}>Clear</button>
            <select aria-label="Export format" value={format} onChange={(e) => setFormat(e.target.value)}>
              <option value="image/png">PNG</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/webp">WebP</option>
            </select>
            <button onClick={copy}>Copy</button>
            <button className="primary" onClick={download}>Download</button>
          </div>
          <canvas
            ref={canvas}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current = point(e);
            }}
            onPointerMove={(e) => start.current && setDraft(boxTo(point(e)))}
            onPointerUp={up}
            onPointerCancel={cancel}
          />
        </>
      )}

      <p role="status">{status}</p>
      {hash && <p className="hash">SHA-256 of last download: {hash}</p>}
    </main>
  );
}
