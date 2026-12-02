import { MotionGraphicItem } from '../types';

export interface ParsedMetric {
  prefix: string;
  numberValue: number;
  decimals: number;
  suffix: string;
  raw: string;
}

export function parseMetricValue(raw: string | undefined, fallbackNumber: number): ParsedMetric {
  const txt = String(raw || '').trim();
  if (!txt) {
    return {
      prefix: '',
      numberValue: fallbackNumber,
      decimals: 0,
      suffix: '',
      raw: String(fallbackNumber),
    };
  }
  const match = txt.match(/^([^0-9\-]*?)(\-?\d+(?:[.,]\d+)?)(.*)$/);
  if (!match) {
    return {
      prefix: '',
      numberValue: fallbackNumber,
      decimals: 0,
      suffix: '',
      raw: txt,
    };
  }
  const prefix = match[1] || '';
  const numStr = match[2].replace(',', '.');
  const suffix = match[3] || '';
  const num = Number.parseFloat(numStr);
  const dotIdx = numStr.indexOf('.');
  const decimals = dotIdx >= 0 ? Math.min(2, numStr.length - dotIdx - 1) : 0;
  return {
    prefix,
    numberValue: Number.isFinite(num) ? num : fallbackNumber,
    decimals,
    suffix,
    raw: txt,
  };
}

export function formatInterpolatedMetric(
  startRaw: string | undefined,
  endRaw: string | undefined,
  progress: number,
  defaultStart = 0,
  defaultEnd = 100
): string {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped >= 0.995 && endRaw && endRaw.trim()) return endRaw.trim();
  if (clamped <= 0.005 && startRaw && startRaw.trim()) return startRaw.trim();

  const startParsed = parseMetricValue(startRaw, defaultStart);
  const endParsed = parseMetricValue(endRaw, defaultEnd);

  // Handle scale jump like "300 Rb" -> "1 Miliar" smoothly
  const startLower = (startParsed.suffix || '').toLowerCase();
  const endLower = (endParsed.suffix || '').toLowerCase();
  const isScaleStep =
    (startLower.includes('rb') || startLower.includes('ribu')) &&
    (endLower.includes('miliar') || endLower.includes('m') || endLower.includes('jt') || endLower.includes('juta'));

  if (isScaleStep) {
    if (clamped < 0.55) {
      const subP = clamped / 0.55;
      const val = Math.round(startParsed.numberValue + (999 - startParsed.numberValue) * subP);
      return `${startParsed.prefix}${val}${startParsed.suffix}`;
    }
    const subP = (clamped - 0.55) / 0.45;
    const dec = endParsed.decimals > 0 ? endParsed.decimals : endParsed.numberValue < 10 ? 1 : 0;
    const val = (endParsed.numberValue * subP).toFixed(dec).replace(/\.0$/, '');
    return `${endParsed.prefix}${val}${endParsed.suffix}`;
  }

  const currentVal = startParsed.numberValue + (endParsed.numberValue - startParsed.numberValue) * clamped;
  const formattedNum =
    endParsed.decimals > 0
      ? currentVal.toFixed(endParsed.decimals)
      : String(Math.round(currentVal));

  const prefix = endParsed.prefix || startParsed.prefix;
  const suffix = endParsed.suffix || startParsed.suffix;
  return `${prefix}${formattedNum}${suffix}`;
}

/**
 * Deterministic spring approximation matching Remotion spring({ damping: 14, stiffness: 120 })
 */
export function computeDeterministicSpring(elapsedSec: number): number {
  if (elapsedSec <= 0) return 0;
  if (elapsedSec >= 0.9) return 1;
  // Slightly underdamped spring curve matching damping: 14, stiffness: 120
  const omega = 10.95;
  const zeta = 0.64;
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const env = Math.exp(-zeta * omega * elapsedSec);
  const raw =
    1 -
    env * (Math.cos(wd * elapsedSec) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * elapsedSec));
  return Math.max(0, Math.min(1.06, raw));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function clampTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const cand = cur ? `${cur} ${words[i]}` : words[i];
    if (ctx.measureText(cand).width <= maxWidth || !cur) {
      cur = cand;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

export function drawMotionGraphicsOnCanvas(
  ctx: CanvasRenderingContext2D,
  items: MotionGraphicItem[] | undefined,
  currentTimeSec: number,
  canvasWidth: number,
  canvasHeight: number
) {
  if (!Array.isArray(items) || items.length === 0) return;

  const baseScale = Math.min(canvasWidth, canvasHeight) / 1080;

  items.forEach((item) => {
    const start = Math.max(0, Number(item.startTime) || 0);
    const dur = Math.max(0.5, Number(item.duration) || 4);
    const end = start + dur;
    if (currentTimeSec < start || currentTimeSec > end) return;

    const elapsed = Math.max(0, currentTimeSec - start);
    const remaining = Math.max(0, end - currentTimeSec);
    const sp = computeDeterministicSpring(elapsed);
    const exitAlpha = remaining < 0.3 ? Math.max(0, remaining / 0.3) : 1;
    const alpha = Math.max(0, Math.min(1, Math.min(1, sp * 1.4) * exitAlpha));
    const accent = item.accentColor || '#2563EB';
    const counterProgress = Math.max(0, Math.min(1, (elapsed - 0.1) / Math.min(1.4, Math.max(0.5, dur * 0.55))));
    const easedCounter = 1 - Math.pow(1 - counterProgress, 3);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (item.type === 'growth-chart') {
      const cardW = Math.min(canvasWidth * 0.84, Math.round(780 * baseScale));
      const cardH = Math.round(350 * baseScale);
      const cx = canvasWidth / 2;
      const cy = Math.round(canvasHeight * 0.27) + Math.round((1 - sp) * 28 * baseScale);

      ctx.translate(cx, cy);
      const popScale = 0.86 + sp * 0.14;
      ctx.scale(popScale, popScale);

      ctx.shadowColor = 'rgba(10, 25, 47, 0.45)';
      ctx.shadowBlur = Math.round(32 * baseScale);
      ctx.fillStyle = 'rgba(10, 25, 47, 0.90)';
      drawRoundedRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, Math.round(28 * baseScale));
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.lineWidth = Math.max(2, Math.round(3 * baseScale));
      ctx.strokeStyle = accent;
      ctx.stroke();

      const pad = Math.round(34 * baseScale);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.max(18, Math.round(34 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(item.title || 'Pertumbuhan Pesat', -cardW / 2 + pad, -cardH / 2 + pad, cardW - pad * 2);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `600 ${Math.max(14, Math.round(23 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(item.subtitle || 'Perbandingan Performa', -cardW / 2 + pad, -cardH / 2 + pad + Math.round(44 * baseScale), cardW - pad * 2);

      // Animated metric ticker on top right
      const liveMetric = formatInterpolatedMetric(item.startValue || '300 Rb', item.endValue || '1 Miliar', easedCounter, 300, 1000);
      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = `900 ${Math.max(20, Math.round(40 * baseScale))}px 'JetBrains Mono', monospace`;
      ctx.fillText(liveMetric, cardW / 2 - pad, -cardH / 2 + pad + Math.round(4 * baseScale));

      // Two spring comparison bars + ascending arrow
      const chartTop = -cardH / 2 + Math.round(135 * baseScale);
      const chartBottom = cardH / 2 - Math.round(52 * baseScale);
      const maxBarH = Math.max(40, chartBottom - chartTop);
      const barW = Math.round(96 * baseScale);
      const gap = Math.round(76 * baseScale);

      const bar1Target = maxBarH * 0.36;
      const bar2Target = maxBarH * 0.96;
      const bar1H = Math.max(8, bar1Target * Math.min(1, sp * 1.15));
      const bar2H = Math.max(8, bar2Target * Math.min(1, Math.max(0, (elapsed - 0.12) / 0.55)));

      const b1X = -gap / 2 - barW;
      const b2X = gap / 2;

      // Bar 1 (Before)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      drawRoundedRectPath(ctx, b1X, chartBottom - bar1H, barW, bar1H, Math.round(12 * baseScale));
      ctx.fill();

      // Bar 2 (After - Accent gradient)
      const grad = ctx.createLinearGradient(0, chartBottom - bar2H, 0, chartBottom);
      grad.addColorStop(0, accent);
      grad.addColorStop(1, '#1D4ED8');
      ctx.fillStyle = grad;
      drawRoundedRectPath(ctx, b2X, chartBottom - bar2H, barW, bar2H, Math.round(12 * baseScale));
      ctx.fill();

      // Bar labels
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 ${Math.max(12, Math.round(20 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(item.startValue || 'Awal', b1X + barW / 2, chartBottom + Math.round(10 * baseScale));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(item.endValue || 'Target', b2X + barW / 2, chartBottom + Math.round(10 * baseScale));
    } else if (item.type === 'lower-third') {
      const boxW = Math.min(canvasWidth * 0.84, Math.round(720 * baseScale));
      const boxH = Math.round(136 * baseScale);
      const slideX = Math.round((1 - sp) * -120 * baseScale);
      const bx = Math.round(canvasWidth * 0.08) + slideX;
      const by = Math.round(canvasHeight * 0.72);

      ctx.shadowColor = 'rgba(10, 25, 47, 0.45)';
      ctx.shadowBlur = Math.round(24 * baseScale);
      const bgGrad = ctx.createLinearGradient(bx, by, bx + boxW, by + boxH);
      bgGrad.addColorStop(0, '#0A192F');
      bgGrad.addColorStop(1, '#162B4D');
      ctx.fillStyle = bgGrad;
      drawRoundedRectPath(ctx, bx, by, boxW, boxH, Math.round(20 * baseScale));
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.lineWidth = Math.max(2, Math.round(2.5 * baseScale));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.stroke();

      // Left accent stripe
      const stripeW = Math.round(12 * baseScale);
      ctx.fillStyle = accent;
      drawRoundedRectPath(ctx, bx + Math.round(14 * baseScale), by + Math.round(18 * baseScale), stripeW, boxH - Math.round(36 * baseScale), Math.round(6 * baseScale));
      ctx.fill();

      const tx = bx + Math.round(44 * baseScale);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.max(20, Math.round(38 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(item.title || 'Pembicara Utama', tx, by + Math.round(22 * baseScale), boxW - Math.round(68 * baseScale));

      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.max(14, Math.round(24 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(item.subtitle || 'Founder & Content Strategist', tx, by + Math.round(74 * baseScale), boxW - Math.round(68 * baseScale));
    } else if (item.type === 'callout-card') {
      const cardW = Math.min(canvasWidth * 0.84, Math.round(740 * baseScale));
      const cardH = Math.round(174 * baseScale);
      const cx = canvasWidth / 2;
      const cy = Math.round(canvasHeight * 0.22) + Math.round((1 - sp) * -28 * baseScale);

      ctx.translate(cx, cy);
      const popScale = 0.85 + sp * 0.15;
      ctx.scale(popScale, popScale);

      ctx.shadowColor = 'rgba(10, 25, 47, 0.35)';
      ctx.shadowBlur = Math.round(26 * baseScale);
      ctx.fillStyle = 'rgba(230, 236, 245, 0.96)';
      drawRoundedRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, Math.round(24 * baseScale));
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.lineWidth = Math.max(2, Math.round(3 * baseScale));
      ctx.strokeStyle = accent;
      ctx.stroke();

      // Icon badge
      const badgeSize = Math.round(74 * baseScale);
      const badgeX = -cardW / 2 + Math.round(28 * baseScale);
      const badgeY = -badgeSize / 2;
      ctx.fillStyle = accent;
      drawRoundedRectPath(ctx, badgeX, badgeY, badgeSize, badgeSize, Math.round(18 * baseScale));
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.max(22, Math.round(40 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText('★', badgeX + badgeSize / 2, badgeY + badgeSize / 2 + Math.round(2 * baseScale));

      const tx = badgeX + badgeSize + Math.round(24 * baseScale);
      const maxTW = cardW - (badgeSize + Math.round(80 * baseScale));
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#0A192F';
      ctx.font = `900 ${Math.max(18, Math.round(34 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(item.title || 'Poin Penting', tx, -cardH / 2 + Math.round(32 * baseScale), maxTW);

      ctx.fillStyle = '#334155';
      ctx.font = `600 ${Math.max(14, Math.round(24 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      const lines = clampTextLines(ctx, item.subtitle || 'Ringkasan utama dari pembahasan ini.', maxTW, 2);
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, tx, -cardH / 2 + Math.round((82 + idx * 32) * baseScale), maxTW);
      });
    } else if (item.type === 'counter-badge') {
      const pillW = Math.min(canvasWidth * 0.72, Math.round(440 * baseScale));
      const pillH = Math.round(140 * baseScale);
      const cx = canvasWidth / 2;
      const cy = Math.round(canvasHeight * 0.22);

      ctx.translate(cx, cy);
      const popScale = 0.8 + sp * 0.2;
      ctx.scale(popScale, popScale);

      ctx.shadowColor = 'rgba(10, 25, 47, 0.45)';
      ctx.shadowBlur = Math.round(26 * baseScale);
      ctx.fillStyle = 'rgba(10, 25, 47, 0.92)';
      drawRoundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, Math.round(pillH / 2));
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.lineWidth = Math.max(3, Math.round(4 * baseScale));
      ctx.strokeStyle = accent;
      ctx.stroke();

      const targetText = item.endValue || item.title || '94%';
      const animatedVal = formatInterpolatedMetric(item.startValue || '0', targetText, easedCounter, 0, 100);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent;
      ctx.font = `900 ${Math.max(28, Math.round(52 * baseScale))}px 'JetBrains Mono', monospace`;
      ctx.fillText(animatedVal, 0, -Math.round(18 * baseScale), pillW - Math.round(48 * baseScale));

      ctx.fillStyle = '#E2E8F0';
      ctx.font = `700 ${Math.max(14, Math.round(24 * baseScale))}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillText(item.subtitle || item.title || 'Pencapaian', 0, Math.round(30 * baseScale), pillW - Math.round(48 * baseScale));
    }

    ctx.restore();
  });
}
