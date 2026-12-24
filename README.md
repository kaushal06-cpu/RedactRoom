# RedactRoom

Hide faces and private details in an image, in your browser.

## Features

- Face detection (MediaPipe)
- Private text detection with OCR: emails, phone and long ID numbers, PAN
- Manual boxes, undo and redo (Ctrl+Z / Ctrl+Y)
- Solid, labelled or pixelated redaction
- Drag and drop or paste an image
- Export PNG, JPEG or WebP, or copy to clipboard
- SHA-256 of each download

## Security

- Images are processed locally and never uploaded or saved
- File type is checked by its first bytes, with size and pixel limits
- Re-encoding on export drops the original EXIF metadata
- Production builds add a Content Security Policy; `vercel.json` adds security headers
- Detection code and models are downloaded from jsDelivr and Google Storage

No app is hack-proof. Always check the exported image yourself.

## Run

```bash
npm install
npm run dev
# test the security policy
npm run build && npm run preview
```

## Limits

- Face and text detection can miss things. OCR reads English only.
- Pixelation may be reversible. Use solid black for sensitive data.
