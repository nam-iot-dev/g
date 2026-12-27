import { computeCenterSquareCrop } from './deckLogic';

/**
 * Captures the exact visible center square region inside the 280x280 viewfinder
 * from a video stream rendered with object-cover.
 */
export function captureVideoViewfinderCrop(
  video: HTMLVideoElement,
  viewfinderPx = 280,
  maxOutputPx = 640,
): string {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) {
    throw new Error('CAMERA_EMPTY_FRAME');
  }

  const rect = video.getBoundingClientRect();
  const displayW = rect.width || vw;
  const displayH = rect.height || vh;

  // object-cover scale factor from source video pixels to displayed CSS pixels
  const coverScale = Math.max(displayW / vw, displayH / vh);
  const cropSourceSize = Math.min(vw, vh, Math.round(viewfinderPx / coverScale));
  const sx = Math.max(0, Math.floor((vw - cropSourceSize) / 2));
  const sy = Math.max(0, Math.floor((vh - cropSourceSize) / 2));
  const outSize = Math.min(cropSourceSize, maxOutputPx);

  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('CANVAS_UNAVAILABLE');
  }
  ctx.drawImage(video, sx, sy, cropSourceSize, cropSourceSize, 0, 0, outSize, outSize);
  return canvas.toDataURL('image/jpeg', 0.85);
}

/**
 * Crops an uploaded gallery image file to a centered 1:1 square JPEG (max 640px).
 */
export function cropImageFileSquare(file: File, maxOutputPx = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const { sx, sy, sSize, outputSize } = computeCenterSquareCrop(
          img.naturalWidth,
          img.naturalHeight,
          maxOutputPx,
        );
        const canvas = document.createElement('canvas');
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_UNAVAILABLE'));
          return;
        }
        ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, outputSize, outputSize);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('BAD_IMAGE'));
    };
    img.src = objectUrl;
  });
}

export interface BoxCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  outW: number;
  outH: number;
}

/**
 * Computes source & output pixel dimensions from a normalized [ymin, xmin, ymax, xmax] (0-100%) box.
 */
export function computePercentBoxCropRect(
  sourceWidth: number,
  sourceHeight: number,
  box: [number, number, number, number],
  paddingPct = 8,
  maxOutputPx = 420,
): BoxCropRect {
  const safeW = Math.max(1, Math.floor(sourceWidth));
  const safeH = Math.max(1, Math.floor(sourceHeight));

  const [rawYMin, rawXMin, rawYMax, rawXMax] = box;
  const yMin = Math.max(0, Math.min(95, Math.min(rawYMin, rawYMax) - paddingPct));
  const xMin = Math.max(0, Math.min(95, Math.min(rawXMin, rawXMax) - paddingPct));
  const yMax = Math.min(100, Math.max(yMin + 8, Math.max(rawYMin, rawYMax) + paddingPct));
  const xMax = Math.min(100, Math.max(xMin + 8, Math.max(rawXMin, rawXMax) + paddingPct));

  const sx = Math.max(0, Math.floor((xMin / 100) * safeW));
  const sy = Math.max(0, Math.floor((yMin / 100) * safeH));
  const sw = Math.max(16, Math.min(safeW - sx, Math.ceil(((xMax - xMin) / 100) * safeW)));
  const sh = Math.max(16, Math.min(safeH - sy, Math.ceil(((yMax - yMin) / 100) * safeH)));

  const scale = Math.min(1, maxOutputPx / Math.max(sw, sh));
  const outW = Math.max(16, Math.round(sw * scale));
  const outH = Math.max(16, Math.round(sh * scale));

  return { sx, sy, sw, sh, outW, outH };
}

/**
 * Crops an image data URL around a normalized bounding box [ymin, xmin, ymax, xmax] (0-100).
 * Falls back gracefully to the original imageDataUrl if cropping fails or no box is provided.
 */
export function cropDataUrlByBox(
  imageDataUrl: string,
  box?: [number, number, number, number],
  maxOutputPx = 420,
): Promise<string> {
  if (!imageDataUrl || !box || typeof document === 'undefined') {
    return Promise.resolve(imageDataUrl);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const rect = computePercentBoxCropRect(
          img.naturalWidth,
          img.naturalHeight,
          box,
          8,
          maxOutputPx,
        );
        const canvas = document.createElement('canvas');
        canvas.width = rect.outW;
        canvas.height = rect.outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imageDataUrl);
          return;
        }
        ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.outW, rect.outH);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch {
        resolve(imageDataUrl);
      }
    };
    img.onerror = () => resolve(imageDataUrl);
    img.src = imageDataUrl;
  });
}

/**
 * Captures the full visible video frame preserving aspect ratio (ideal for Scene & OCR scans
 * so text and secondary objects near the edges are never cropped away).
 */
export function captureFullVideoFrame(
  video: HTMLVideoElement,
  maxLongSide = 960,
  quality = 0.88,
): string {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) {
    throw new Error('CAMERA_EMPTY_FRAME');
  }
  const scale = Math.min(1, maxLongSide / Math.max(vw, vh));
  const outW = Math.max(1, Math.round(vw * scale));
  const outH = Math.max(1, Math.round(vh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('CANVAS_UNAVAILABLE');
  }
  ctx.drawImage(video, 0, 0, vw, vh, 0, 0, outW, outH);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Resizes an uploaded image file preserving aspect ratio (ideal for Scene & OCR scans).
 */
export function resizeImageFileAspect(
  file: File,
  maxLongSide = 960,
  quality = 0.88,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const vw = img.naturalWidth;
        const vh = img.naturalHeight;
        if (!vw || !vh) {
          reject(new Error('BAD_IMAGE'));
          return;
        }
        const scale = Math.min(1, maxLongSide / Math.max(vw, vh));
        const outW = Math.max(1, Math.round(vw * scale));
        const outH = Math.max(1, Math.round(vh * scale));
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_UNAVAILABLE'));
          return;
        }
        ctx.drawImage(img, 0, 0, vw, vh, 0, 0, outW, outH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('BAD_IMAGE'));
    };
    img.src = objectUrl;
  });
}
