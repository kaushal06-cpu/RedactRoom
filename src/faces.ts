import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';
import type { Box } from './redact';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

let detector: Promise<FaceDetector> | undefined;

type EmscriptenModule = { printErr?: (text: string) => void };

async function load() {
  const files = await FilesetResolver.forVisionTasks(WASM);
  const scope = self as typeof self & { Module?: EmscriptenModule };
  const previousModule = scope.Module;
  const moduleConfig: EmscriptenModule = {
    ...previousModule,
    printErr: (text: string) => {
      const trimmed = text.trimStart();
      if (trimmed.startsWith('INFO:')) {
        console.info(text);
      } else if (trimmed.startsWith('WARNING:')) {
        console.warn(text);
      } else if (previousModule?.printErr) {
        previousModule.printErr(text);
      } else {
        console.error(text);
      }
    },
  };
  scope.Module = moduleConfig;
  try {
    return await FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL },
      runningMode: 'IMAGE',
    });
  } finally {
    if (scope.Module === moduleConfig) {
      scope.Module = previousModule;
    }
  }
}

export async function findFaces(image: ImageBitmap): Promise<Box[]> {
  detector ??= load().catch((error) => {
    detector = undefined;
    throw error;
  });
  const result = (await detector).detect(image);

  return result.detections.flatMap(({ boundingBox: b }) => {
    if (!b) return [];
    const pad = b.width * 0.2;
    return [{ x: b.originX - pad, y: b.originY - pad, w: b.width + pad * 2, h: b.height + pad * 2 }];
  });
}
