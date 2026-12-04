const PLACEHOLDER_SVG =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="54" viewBox="0 0 96 54">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#1E293B"/><stop offset="50%" stop-color="#273549"/><stop offset="100%" stop-color="#0F172A"/>' +
      '</linearGradient></defs>' +
      '<rect width="96" height="54" fill="url(#g)"/>' +
      '<rect x="6" y="42" width="36" height="4" rx="2" fill="#3B82F6" fill-opacity="0.35"/>' +
      '</svg>'
  );

export const INSTANT_FILMSTRIP_PLACEHOLDERS: string[] = Array.from({ length: 6 }, () => PLACEHOLDER_SVG);

export interface TimedFilmstripFrame {
  timeSec: number;
  dataUrl: string;
}

const timedFilmstripCache = new Map<string, TimedFilmstripFrame[]>();

function drawVideoElementTo96x54DataUrl(video: HTMLVideoElement): string | null {
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 54;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const scale = Math.max(canvas.width / vw, canvas.height / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const drawY = dh > canvas.height ? (canvas.height - dh) * 0.2 : (canvas.height - dh) / 2;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(video, (canvas.width - dw) / 2, drawY, dw, dh);
  try {
    return canvas.toDataURL('image/jpeg', 0.55);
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
 * (e.g., on `loadeddata`) onto a tiny 96x54 offscreen canvas (JPEG 0.55).
 */
export function captureVideoFrameThumbnail(video: HTMLVideoElement | null): string | null {
  if (!video) return null;
  const dataUrl = drawVideoElementTo96x54DataUrl(video);
  const src = (video.currentSrc || video.src || '').trim();
  if (dataUrl && src) {
    upsertTimedCache(src, Number(video.currentTime) || 0, dataUrl);
  }
  return dataUrl;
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
    (entry) => entry.timeSec >= safeStart - 0.5 && entry.timeSec <= safeEnd + 0.5
  );
  const sourcePool = inRange.length > 0 ? inRange : cached;
  if (sourcePool.length > 0) {
    return Array.from({ length: 6 }, (_, i) => {
      const targetT = safeStart + (safeEnd - safeStart) * (0.1 + 0.8 * (i / 5));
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

/**
 * Asynchronously extracts 6 evenly spaced thumbnails across 10%–90% of [startSec, endSec]
 * using a detached muted playsInline <video> with a strict 500ms timeout per frame,
 * progressively updating slots as each frame decodes.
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
  offscreenVid.crossOrigin = 'anonymous';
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

    const sampleCount = 6;
    let decodedAny = false;

    for (let i = 0; i < sampleCount; i++) {
      if (isCancelled?.()) return [];
      const frac = 0.1 + 0.8 * (i / (sampleCount - 1));
      const targetT = Math.max(
        0.05,
        Math.min(Math.max(0.08, vidDur - 0.05), safeStart + span * frac)
      );

      await new Promise<void>((resolve) => {
        let done = false;
        const finishSeek = () => {
          if (done) return;
          done = true;
          clearTimeout(seekTimer);
          offscreenVid.onseeked = null;
          resolve();
        };
        const seekTimer = setTimeout(finishSeek, 500);
        offscreenVid.onseeked = finishSeek;
        try {
          offscreenVid.currentTime = targetT;
        } catch {
          finishSeek();
        }
      });

      if (isCancelled?.()) return [];
      const frameDataUrl = drawVideoElementTo96x54DataUrl(offscreenVid);
      if (frameDataUrl) {
        upsertTimedCache(videoUrl, targetT, frameDataUrl);
        if (!decodedAny) {
          decodedAny = true;
          for (let k = i; k < sampleCount; k++) {
            if (!initialSlots[k]) slots[k] = frameDataUrl;
          }
        }
        slots[i] = frameDataUrl;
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
