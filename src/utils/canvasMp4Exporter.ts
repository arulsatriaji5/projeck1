import { ClipItem, CaptionItem } from '../types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderReferenceOverlayToCanvas(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  clip: ClipItem,
  relativeTime: number,
  width = 1080,
  height = 1920
) {
  const recipe = clip.styleRecipe;
  const allowZoom = Boolean(clip.applyZoomTransitions && recipe?.hasZoomTransitions);

  // 1. Gambar Video + Transisi Zoom HANYA jika hasZoomTransitions === true
  ctx.save();
  ctx.globalAlpha = 1;
  let scale = 1;
  if (allowZoom) {
    // Punch-in halus 1.0 -> 1.08 setiap 4 detik pergantian beat
    const beatProgress = (relativeTime % 4) / 4;
    scale = 1 + Math.sin(beatProgress * Math.PI) * 0.08;
  }

  const videoAspect = (video.videoWidth || 1080) / Math.max(1, video.videoHeight || 1920);
  const canvasAspect = width / height;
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
  ctx.restore();

  // 2. Lencana Sudut (cornerBadge) dengan garis siku merah di kiri
  if (recipe?.cornerBadge?.enabled && recipe.cornerBadge.text) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.font = '800 32px Inter, system-ui, sans-serif';
    const badgeText = recipe.cornerBadge.text.toUpperCase();
    const textW = ctx.measureText(badgeText).width;
    const padX = 24;
    const boxW = textW + padX * 2;
    const boxH = 58;
    const x = recipe.cornerBadge.position === 'top-right' ? width - boxW - 48 : 48;
    const y = 72;

    ctx.fillStyle = 'rgba(10, 25, 47, 0.82)';
    ctx.fillRect(x, y, boxW, boxH);

    if (recipe.cornerBadge.hasLeftBracket) {
      const accent = recipe.cornerBadge.accentColor || '#DC2626';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 7;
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

  // 3. Subtitle Putih Solid 100% (opacity: 1) dengan outline & bayangan hitam tajam
  const activeCaption: CaptionItem | undefined = clip.captions?.find(
    (c) => relativeTime >= c.start && relativeTime <= c.end
  );

  if (activeCaption?.text) {
    ctx.save();
    ctx.globalAlpha = 1; // Wajib 100% solid, tidak transparan
    const displayText =
      recipe?.subtitleMode === 'single-word'
        ? activeCaption.text.trim().split(/\s+/)[0].toUpperCase()
        : activeCaption.text.trim().toUpperCase();

    const subY = recipe?.hasEditorialCard ? height - 470 : height - 280;
    ctx.font = '900 72px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Bayangan hitam tajam
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;

    // Outline hitam pekat
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = recipe?.subtitleStrokeColor || '#000000';
    ctx.strokeText(displayText, width / 2, subY, width - 120);

    // Isi putih solid murni
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(displayText, width / 2, subY, width - 120);
    ctx.restore();
  }

  // 4. Kartu Judul Editorial Bawah 2-Warna (hasEditorialCard)
  if (recipe?.hasEditorialCard && recipe.editorialCard) {
    ctx.save();
    ctx.globalAlpha = 1;
    const cardMargin = 54;
    const cardW = width - cardMargin * 2;
    const cardH = 260;
    const cardX = cardMargin;
    const cardY = height - cardH - 110;

    // Kartu putih
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = recipe.editorialCard.cardBgColor || '#FFFFFF';
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Badge kanal berwarna di pojok kiri atas kartu
    const badgeLabel = recipe.editorialCard.channelBadge || '@Insight_Cuan';
    ctx.font = '800 32px Inter, system-ui, sans-serif';
    const badgeW = ctx.measureText(badgeLabel).width + 44;
    const badgeH = 54;
    ctx.fillStyle = recipe.editorialCard.badgeBgColor || '#991B1B';
    drawRoundedRect(ctx, cardX + 28, cardY - 26, badgeW, badgeH, 14);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, cardX + 50, cardY - 26 + badgeH / 2 + 1);

    // Judul 2-warna (hitam + sorotan merah)
    const headline = clip.editorialHeadline || clip.title;
    const highlightWord = (clip.editorialHighlightWord || '').toLowerCase();
    const words = headline.split(/\s+/);
    const maxLineW = cardW - 64;
    ctx.font = '800 44px Inter, system-ui, sans-serif';

    let cursorX = cardX + 32;
    let cursorY = cardY + 86;
    const lineHeight = 56;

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