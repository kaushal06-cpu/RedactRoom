# RedactRoom

Hide faces and private details in an image, entirely in your browser.

## Features

- Automatic face detection (MediaPipe)
- Drag to draw redaction boxes, tap a box to remove it
- Solid black or pixelate
- PNG export, which does not carry over the original EXIF metadata

## Run

```bash
npm install
npm run dev
```

## Limits

- The face model is short-range and can miss small, distant or turned faces. Always check the result.
- Pixelation may be reversible in some cases. Use solid black for sensitive data.
- Images are not uploaded. The face detection runtime and model are downloaded from jsDelivr and Google Storage.

## Roadmap

- PDF support
- Detect phone numbers, emails and ID numbers with OCR
