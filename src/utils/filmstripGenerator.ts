const PLACEHOLDER_SVG =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="135" viewBox="0 0 240 135">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#1E293B"/><stop offset="50%" stop-color="#273549"/><stop offset="100%" stop-color="#0F172A"/>' +
      '</linearGradient></defs>' +
      '<rect width="240" height="135" fill="url(#g)"/>' +
      '<rect x="14" y="106" width="90" height="8" rx="4" fill="#3B82F6" fill-opacity="0.35"/>' +
      '</svg>'
  );

export const INSTANT_FILMSTRIP_PLACEHOLDERS: string[] = Array.from({ length: 6 }, () => PLACEHOLDER_SVG);

export interface TimedFilmstripFrame {
  timeSec: number;
  dataUrl: string;
}

const timedFilmstripCache = new Map<string, TimedFilmstripFrame[]>();

function measureCanvasBrightness(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 16) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      count++;
    }
    return count > 0 ? sum / count : 255;
  } catch {
    return 255;
  }
}

function drawVideoElementTo240x135Sample(
  video: HTMLVideoElement
): { dataUrl: string; brightness: number } | null {
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 135;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const scale = Math.max(canvas.width / vw, canvas.height / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const drawY = dh > canvas.height ? (canvas.height - dh) * 0.2 : (canvas.height - dh) / 2;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(video, (canvas.width - dw) / 2, drawY, dw, dh);
  const brightness = measureCanvasBrightness(ctx, canvas.width, canvas.height);
  try {
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.85),
      brightness,
    };
  } catch {
    return null;
  }
}

function upsertTimedCache(videoUrl: string, timeSec: number, dataUrl: string) {
  if (!videoUrl || !dataUrl) return;
  const list = timedFilmstripCache.get(videoUrl) || [];
  const filtered = list.filter((item) => Math.abs(item.timeSec - timeSec) > 0.12);
  filtered.push({ timeSec, dataUrl });
  filtered.sort((a, b) => a.timeSec - b.timeSec);
  timedFilmstripCache.set(videoUrl, filtered.slice(-36));
}

/**
 * 0ms instant capture of the currently visible frame from a live <video> element
 * onto a sharp 240x135 offscreen canvas (JPEG 0.85), skipping pure-black 0.0s intro frames.
 */
export function captureVideoFrameThumbnail(video: HTMLVideoElement | null): string | null {
  if (!video) return null;
  const sample = drawVideoElementTo240x135Sample(video);
  if (!sample) return null;
  if ((Number(video.currentTime) || 0) < 0.25 && sample.brightness < 12) {
    return null;
  }
  const src = (video.currentSrc || video.src || '').trim();
  if (sample.dataUrl && src) {
    upsertTimedCache(src, Number(video.currentTime) || 0, sample.dataUrl);
  }
  return sample.dataUrl;
}

/**
 * Filters/re-maps existing cached thumbnails to a new [startSec, endSec] trim range
 * so trimming never resets the filmstrip strip to black.
 */
export function getCachedFilmstripForRange(
  videoUrl: string,
  startSec = 0,
  endSec = 0,
  instantFallback?: string | null
): string[] {
  const cached = videoUrl ? timedFilmstripCache.get(videoUrl) || [] : [];
  const safeStart = Math.max(0, Number(startSec) || 0);
  const safeEnd = Math.max(safeStart + 0.5, Number(endSec) || safeStart + 15);
  const inRange = cached.filter(
    (entry) => entry.timeSec >= Math.max(0.35, safeStart - 0.25) && entry.timeSec <= safeEnd + 0.5
  );
  const sourcePool = inRange.length > 0 ? inRange : cached;
  if (sourcePool.length > 0) {
    const firstT = Math.max(0.4, safeStart + (safeEnd - safeStart) * 0.08);
    const lastT = Math.max(firstT + 0.2, safeEnd - (safeEnd - safeStart) * 0.08);
    return Array.from({ length: 6 }, (_, i) => {
      const targetT = firstT + (lastT - firstT) * (i / 5);
      let best = sourcePool[0];
      let bestDist = Math.abs(best.timeSec - targetT);
      for (let k = 1; k < sourcePool.length; k++) {
        const d = Math.abs(sourcePool[k].timeSec - targetT);
        if (d < bestDist) {
          best = sourcePool[k];
          bestDist = d;
        }
      }
      return best.dataUrl;
    });
  }
  if (instantFallback) {
    return Array.from({ length: 6 }, () => instantFallback);
  }
  return [];
}

async function seekOffscreenVideo(video: HTMLVideoElement, targetT: number, timeoutMs = 550): Promise<void> {
  await new Promise<void>((resolve) => {
    let done = false;
    const finishSeek = () => {
      if (done) return;
      done = true;
      clearTimeout(seekTimer);
      video.onseeked = null;
      resolve();
    };
    const seekTimer = setTimeout(finishSeek, timeoutMs);
    video.onseeked = finishSeek;
    try {
      video.currentTime = targetT;
    } catch {
      finishSeek();
    }
  });
}

/**
 * Asynchronously extracts 6 evenly spaced sharp 240x135 thumbnails (JPEG 0.85),
 * starting at Math.max(0.4, trimStart + 0.08 * duration) and shifting +0.5s if brightness < 12.
 */
export async function extractFastFilmstripThumbnails(
  videoUrl: string,
  startSec = 0,
  endSec = 0,
  isCancelled?: () => boolean,
  onProgress?: (frames: string[]) => void,
  instantFallback?: string | null
): Promise<string[]> {
  if (typeof window === 'undefined' || !videoUrl) return [];

  const initialSlots = getCachedFilmstripForRange(videoUrl, startSec, endSec, instantFallback);
  const baseFill = initialSlots[0] || instantFallback || PLACEHOLDER_SVG;
  const slots: string[] = Array.from({ length: 6 }, (_, idx) => initialSlots[idx] || baseFill);
  if (initialSlots.length > 0) {
    onProgress?.([...slots]);
  }

  const offscreenVid = document.createElement('video');
  offscreenVid.muted = true;
  offscreenVid.playsInline = true;
  offscreenVid.preload = 'metadata';
  if (!videoUrl.startsWith('blob:') && !videoUrl.startsWith('data:')) {
    offscreenVid.crossOrigin = 'anonymous';
  }
  offscreenVid.src = videoUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, 900);
      offscreenVid.onloadedmetadata = finish;
      offscreenVid.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error('Failed to load filmstrip metadata'));
      };
    });

    if (isCancelled?.()) return [];

    const vidDur =
      Number.isFinite(offscreenVid.duration) && offscreenVid.duration > 0
        ? offscreenVid.duration
        : Math.max(5, Number(endSec) || 15);
    const safeStart = Math.max(0, Number(startSec) || 0);
    const safeEnd = Math.min(vidDur, Math.max(safeStart + 0.5, Number(endSec) || vidDur));
    const span = Math.max(0.4, safeEnd - safeStart);
    const maxSeekT = Math.max(0.4, vidDur - 0.08);
    const firstT = Math.min(maxSeekT, Math.max(0.4, safeStart + 0.08 * span));
    const lastT = Math.min(maxSeekT, Math.max(firstT + 0.2, safeEnd - 0.08 * span));

    const sampleCount = 6;
    let decodedAny = false;

    for (let i = 0; i < sampleCount; i++) {
      if (isCancelled?.()) return [];
      let targetT = Math.min(maxSeekT, firstT + (lastT - firstT) * (i / (sampleCount - 1)));
      await seekOffscreenVideo(offscreenVid, targetT, 550);
      if (isCancelled?.()) return [];

      let sample = drawVideoElementTo240x135Sample(offscreenVid);
      let attempts = 0;
      while (sample && sample.brightness < 12 && attempts < 2 && targetT + 0.5 <= maxSeekT) {
        attempts++;
        targetT = Math.min(maxSeekT, targetT + 0.5);
        await seekOffscreenVideo(offscreenVid, targetT, 500);
        if (isCancelled?.()) return [];
        const retrySample = drawVideoElementTo240x135Sample(offscreenVid);
        if (retrySample) {
          sample = retrySample;
        }
      }

      if (sample?.dataUrl) {
        upsertTimedCache(videoUrl, targetT, sample.dataUrl);
        if (!decodedAny) {
          decodedAny = true;
          for (let k = 0; k < sampleCount; k++) {
            if (!initialSlots[k]) slots[k] = sample.dataUrl;
          }
        }
        slots[i] = sample.dataUrl;
        onProgress?.([...slots]);
      }
    }

    return slots;
  } catch {
    return initialSlots;
  } finally {
    try {
      offscreenVid.pause();
      offscreenVid.removeAttribute('src');
      offscreenVid.load();
    } catch {
      // ignore cleanup
    }
  }
}
