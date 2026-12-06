import { AutoReframeKeyframe, ClipItem } from '../types';

export const REFRAME_CAMERA_RATES: Record<'slow' | 'normal' | 'fast', number> = {
  slow: 2.2,
  normal: 5.5,
  fast: 12.5,
};

function sampleLinear(keyframes: AutoReframeKeyframe[], relSec: number): AutoReframeKeyframe {
  if (keyframes.length <= 1 || relSec <= keyframes[0].time) {
    return keyframes[0];
  }
  const last = keyframes[keyframes.length - 1];
  if (relSec >= last.time) return last;
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (relSec >= a.time && relSec <= b.time) {
      const span = Math.max(0.001, b.time - a.time);
      const frac = Math.max(0, Math.min(1, (relSec - a.time) / span));
      return {
        time: relSec,
        focusX: a.focusX + (b.focusX - a.focusX) * frac,
        focusY: a.focusY + (b.focusY - a.focusY) * frac,
        boxW: a.boxW + (b.boxW - a.boxW) * frac,
        boxH: a.boxH + (b.boxH - a.boxH) * frac,
      };
    }
  }
  return last;
}

export function evaluateAutoReframeCropRectAtTime(
  clip: ClipItem,
  relSec: number
): { x: number; y: number; width: number; height: number } {
  const raw = clip.cropRect || { x: 0, y: 0, width: 100, height: 100 };
  const width = Math.max(10, Math.min(100, Number(raw.width ?? 100)));
  const height = Math.max(10, Math.min(100, Number(raw.height ?? 100)));
  const baseX = Math.max(0, Math.min(100 - width, Number(raw.x ?? 0)));
  const baseY = Math.max(0, Math.min(100 - height, Number(raw.y ?? 0)));

  const kfs = clip.autoReframeKeyframes;
  if (!clip.autoReframeEnabled || !Array.isArray(kfs) || kfs.length === 0) {
    return { x: baseX, y: baseY, width, height };
  }

  const speedKey = clip.autoReframeSpeed || 'normal';
  const rate = REFRAME_CAMERA_RATES[speedKey] ?? REFRAME_CAMERA_RATES.normal;
  let sx = kfs[0].focusX;
  let sy = kfs[0].focusY;
  let sh = kfs[0].boxH;
  const simStep = 0.08;
  const tTarget = Math.max(0, relSec);
  for (let st = simStep; st <= tTarget + 0.001; st += simStep) {
    const sample = sampleLinear(kfs, Math.min(tTarget, st));
    const a = 1 - Math.exp(-rate * simStep);
    sx += (sample.focusX - sx) * a;
    sy += (sample.focusY - sy) * a;
    sh += (sample.boxH - sh) * a;
  }

  const cx = Math.max(8, Math.min(92, sx * 100));
  const cy = Math.max(18, Math.min(78, (sy + (sh || 0.34) * 0.22) * 100));
  const x = Math.max(0, Math.min(100 - width, cx - width / 2));
  const y = Math.max(0, Math.min(100 - height, cy - height / 2));
  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    width: Math.round(width * 100) / 100,
    height: Math.round(height * 100) / 100,
  };
}
