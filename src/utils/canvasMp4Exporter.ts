import { AspectRatioType, ClipItem, CaptionItem } from '../types';
import {
  formatSubtitleTextByCase,
  getCanvasDimensionsForAspectRatio,
  resolveClipFraming,
  resolveClipSubtitleRenderSpec,
} from './subtitleStyleMatcher';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const safeR = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + safeR, y);
  ctx.arcTo(x + w, y, x + w, y + h, safeR);
  ctx.arcTo(x + w, y + h, x, y + h, safeR);
  ctx.arcTo(x, y + h, x, y, safeR);
  ctx.arcTo(x, y, x + w, y, safeR);
  ctx.closePath();
}

export function calculateTargetCanvasDimensions(aspectRatio?: AspectRatioType, shortSide = 1080) {
  return getCanvasDimensionsForAspectRatio(aspectRatio, shortSide);
}

export function getExportCanvasSizeForClip(clip: ClipItem, shortSide = 1080) {
  const { aspectRatio } = resolveClipFraming(clip);
  return calculateTargetCanvasDimensions(aspectRatio, shortSide);
}

export function renderReferenceOverlayToCanvas(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  clip: ClipItem,
  relativeTime: number,
  widthOverride?: number,
  heightOverride?: number
) {
  const recipe = clip.styleRecipe;
  const { aspectRatio, framingLayout } = resolveClipFraming(clip);
  const autoDims = getCanvasDimensionsForAspectRatio(aspectRatio, 1080);
  const width = widthOverride || autoDims.width;
  const height = heightOverride || autoDims.height;

  const allowZoom = Boolean(clip.applyZoomTransitions && recipe?.hasZoomTransitions);

  // 1. Gambar Video sesuai framingLayout (full-bleed / blur-backdrop-center / split-screen)
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#071324';
  ctx.fillRect(0, 0, width, height);

  let scale = 1;
  if (allowZoom) {
    // Punch-in halus 1.0 -> 1.08 setiap 4 detik pergantian beat
    const beatProgress = (relativeTime % 4) / 4;
    scale = 1 + Math.sin(beatProgress * Math.PI) * 0.08;
  }

  const vw = Math.max(1, video.videoWidth || 1080);
  const vh = Math.max(1, video.videoHeight || 1920);
  const videoAspect = vw / vh;
  const canvasAspect = width / height;

  if (framingLayout === 'blur-backdrop-center') {
    // Layer 1: Blurred darkened cover backdrop
    const bgCoverScale = Math.max(width / vw, height / vh) * 1.15;
    const bgW = vw * bgCoverScale;
    const bgH = vh * bgCoverScale;
    ctx.save();
    ctx.filter = 'blur(28px) brightness(0.55)';
    ctx.drawImage(video, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH);
    ctx.restore();
    ctx.filter = 'none';

    // Layer 2: Crisp centered contain foreground
    const fgScale = Math.min(width / vw, height / vh) * scale;
    const fgW = vw * fgScale;
    const fgH = vh * fgScale;
    ctx.drawImage(video, (width - fgW) / 2, (height - fgH) / 2, fgW, fgH);
  } else if (framingLayout === 'split-screen') {
    const halfH = Math.floor(height / 2);
    const panelCoverScale = Math.max(width / vw, halfH / vh) * scale;
    const drawW = vw * panelCoverScale;
    const drawH = vh * panelCoverScale;

    // Top half (speaker / primary framing)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, halfH);
    ctx.clip();
    ctx.drawImage(video, (width - drawW) / 2, 0, drawW, drawH);
    ctx.restore();

    // Divider line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(0, halfH - 2, width, 4);

    // Bottom half (contextual reaction / lower framing)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, halfH, width, height - halfH);
    ctx.clip();
    ctx.drawImage(
      video,
      (width - drawW) / 2,
      halfH + (height - halfH - drawH) * 0.65,
      drawW,
      drawH
    );
    ctx.restore();
  } else {
    // Full-bleed cover
    let drawW = width;
    let drawH = height;
    if (videoAspect > canvasAspect) {
      drawH = height * scale;
      drawW = drawH * videoAspect;
    } else {
      drawW = width * scale;
      drawH = drawW / videoAspect;
    }
    ctx.drawImage(video, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
  }
  ctx.restore();

  // 2. Lencana Sudut (cornerBadge) dengan garis siku di kiri
  if (recipe?.cornerBadge?.enabled && recipe.cornerBadge.text) {
    ctx.save();
    ctx.globalAlpha = 1;
    const basePx = Math.round(Math.min(width, height) * 0.03);
    ctx.font = `800 ${basePx}px Inter, system-ui, sans-serif`;
    const badgeText = recipe.cornerBadge.text.toUpperCase();
    const textW = ctx.measureText(badgeText).width;
    const padX = Math.round(basePx * 0.75);
    const boxW = textW + padX * 2;
    const boxH = Math.round(basePx * 1.8);
    const margin = Math.round(width * 0.045);
    const x = recipe.cornerBadge.position === 'top-right' ? width - boxW - margin : margin;
    const y = Math.round(height * 0.038);

    ctx.fillStyle = 'rgba(10, 25, 47, 0.82)';
    ctx.fillRect(x, y, boxW, boxH);

    if (recipe.cornerBadge.hasLeftBracket) {
      const accent = recipe.cornerBadge.accentColor || '#DC2626';
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(4, Math.round(basePx * 0.22));
      ctx.beginPath();
      ctx.moveTo(x + 22, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + boxH);
      ctx.lineTo(x + 22, y + boxH);
      ctx.stroke();
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, x + padX, y + boxH / 2 + 1);
    ctx.restore();
  }

  // 3. Subtitle Presisi 1:1 sesuai Preset / Ekstrak Referensi
  const activeCaption: CaptionItem | undefined = clip.captions?.find(
    (c) => relativeTime >= c.start && relativeTime <= c.end
  );

  if (activeCaption?.text) {
    const subSpec = resolveClipSubtitleRenderSpec(recipe);
    const displayText = formatSubtitleTextByCase(
      activeCaption.text,
      subSpec.textTransform,
      subSpec.wordsPerCue
    );

    if (displayText) {
      ctx.save();
      ctx.globalAlpha = 1;

      const shortSide = Math.min(width, height);
      const fontPx = Math.max(36, Math.round(shortSide * (subSpec.wordsPerCue === 1 ? 0.072 : 0.062)));
      ctx.font = `${subSpec.fontWeight} ${fontPx}px ${subSpec.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const yPct = recipe?.hasEditorialCard ? Math.min(subSpec.subtitleY, 64) : subSpec.subtitleY;
      const subY = Math.round((yPct / 100) * height);

      // Animasi masuk ringan
      const segProgress = Math.max(
        0,
        Math.min(1, (relativeTime - activeCaption.start) / Math.max(0.15, activeCaption.end - activeCaption.start))
      );
      if (subSpec.animationStyle === 'pop' && segProgress < 0.2) {
        const popScale = 0.9 + (segProgress / 0.2) * 0.14;
        ctx.translate(width / 2, subY);
        ctx.scale(popScale, popScale);
        ctx.translate(-width / 2, -subY);
      }

      const words = displayText.split(/\s+/).filter(Boolean);
      const activeWordIndex = Math.min(
        words.length - 1,
        Math.max(0, Math.floor(segProgress * words.length))
      );

      // Measure full line to draw pill / box background if enabled
      const lineWidth = Math.min(width - 96, ctx.measureText(displayText).width);
      if (subSpec.backgroundShape !== 'none') {
        const padX = Math.round(fontPx * 0.55);
        const padY = Math.round(fontPx * 0.32);
        const boxW = lineWidth + padX * 2;
        const boxH = fontPx + padY * 2;
        const boxX = width / 2 - boxW / 2;
        const boxY = subY - boxH / 2;
        const radius = subSpec.backgroundShape === 'pill' ? boxH / 2 : Math.round(fontPx * 0.22);

        ctx.fillStyle = subSpec.backgroundColor || 'rgba(10, 25, 47, 0.85)';
        drawRoundedRect(ctx, boxX, boxY, boxW, boxH, radius);
        ctx.fill();
      }

      // Draw word-by-word so highlightWordColor stands out on active word
      const spaceW = ctx.measureText(' ').width;
      const wordWidths = words.map((w) => ctx.measureText(w).width);
      const rawTotalW =
        wordWidths.reduce((sum, w) => sum + w, 0) + spaceW * Math.max(0, words.length - 1);
      const fitScale = rawTotalW > width - 110 ? (width - 110) / rawTotalW : 1;

      ctx.save();
      if (fitScale < 1) {
        ctx.translate(width / 2, subY);
        ctx.scale(fitScale, fitScale);
        ctx.translate(-width / 2, -subY);
      }

      let cursorX = width / 2 - rawTotalW / 2;
      ctx.textAlign = 'left';

      words.forEach((word, wIdx) => {
        const wWidth = wordWidths[wIdx];
        const isHighlightedWord =
          subSpec.highlightWordColor.toUpperCase() !== subSpec.primaryTextColor.toUpperCase() &&
          wIdx === activeWordIndex;

        if (subSpec.hasDropShadow) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
          ctx.shadowBlur = Math.round(fontPx * 0.14);
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = Math.round(fontPx * 0.06);
        } else {
          ctx.shadowColor = 'transparent';
        }

        if (subSpec.strokeWidth > 0) {
          ctx.lineJoin = 'round';
          ctx.lineWidth = Math.max(4, Math.round(subSpec.strokeWidth * (fontPx / 24)));
          ctx.strokeStyle = subSpec.strokeColor || '#000000';
          ctx.strokeText(word, cursorX, subY);
        }

        ctx.shadowColor = 'transparent';
        ctx.fillStyle = isHighlightedWord ? subSpec.highlightWordColor : subSpec.primaryTextColor;
        ctx.fillText(word, cursorX, subY);

        cursorX += wWidth + spaceW;
      });
      ctx.restore();
      ctx.restore();
    }
  }

  // 4. Kartu Judul Editorial Bawah 2-Warna (hasEditorialCard)
  if (recipe?.hasEditorialCard && recipe.editorialCard) {
    ctx.save();
    ctx.globalAlpha = 1;
    const cardMargin = Math.round(width * 0.05);
    const cardW = width - cardMargin * 2;
    const cardH = Math.round(height * 0.14);
    const cardX = cardMargin;
    const cardY = height - cardH - Math.round(height * 0.058);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = recipe.editorialCard.cardBgColor || '#FFFFFF';
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    const badgeLabel = recipe.editorialCard.channelBadge || '@Insight_Cuan';
    const badgeFontPx = Math.round(width * 0.029);
    ctx.font = `800 ${badgeFontPx}px Inter, system-ui, sans-serif`;
    const badgeW = ctx.measureText(badgeLabel).width + 44;
    const badgeH = Math.round(badgeFontPx * 1.7);
    ctx.fillStyle = recipe.editorialCard.badgeBgColor || '#991B1B';
    drawRoundedRect(ctx, cardX + 28, cardY - Math.round(badgeH * 0.48), badgeW, badgeH, 14);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, cardX + 50, cardY - Math.round(badgeH * 0.48) + badgeH / 2 + 1);

    const headline = clip.editorialHeadline || clip.title;
    const highlightWord = (clip.editorialHighlightWord || '').toLowerCase();
    const words = headline.split(/\s+/);
    const maxLineW = cardW - 64;
    const headFontPx = Math.round(width * 0.04);
    ctx.font = `800 ${headFontPx}px Inter, system-ui, sans-serif`;

    let cursorX = cardX + 32;
    let cursorY = cardY + Math.round(cardH * 0.34);
    const lineHeight = Math.round(headFontPx * 1.28);

    for (const word of words) {
      const wordWithSpace = `${word} `;
      const wordW = ctx.measureText(wordWithSpace).width;
      if (cursorX + wordW > cardX + 32 + maxLineW) {
        cursorX = cardX + 32;
        cursorY += lineHeight;
      }
      const isHighlight =
        highlightWord.length > 0 && word.toLowerCase().includes(highlightWord);
      ctx.fillStyle = isHighlight
        ? recipe.editorialCard.highlightColor || '#DC2626'
        : recipe.editorialCard.textColor || '#0A192F';
      ctx.fillText(wordWithSpace, cursorX, cursorY);
      cursorX += wordW;
    }
    ctx.restore();
  }
}

/**
 * Memutar efek suara whoosh/pop secara kondisional saat ekspor audio
 * HANYA dipanggil jika clip.applySfx === true && clip.styleRecipe?.hasSfx === true
 */
export function triggerConditionalSfx(audioCtx: AudioContext, destination: AudioNode, clip: ClipItem) {
  if (!clip.applySfx || !clip.styleRecipe?.hasSfx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(620, now + 0.14);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

  osc.connect(gain);
  gain.connect(destination);
  osc.start(now);
  osc.stop(now + 0.19);
}