import React, { useState, useEffect, useRef } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import { ClipMotionComposition } from '../remotion/ClipMotionComposition';
import { ClipItem, AspectRatioType, CaptionStyleType } from '../types';
import { SAMPLE_VIDEO_STREAM, CLIP_THUMBNAILS } from '../data/sampleData';
import { extractYouTubeVideoId, isDirectPlayableMediaUrl } from '../utils/youtubeTranscript';
import {
  formatSubtitleTextByCase,
  getAspectRatioTailwindClass,
  resolveClipFraming,
  resolveClipSubtitleRenderSpec,
} from '../utils/subtitleStyleMatcher';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  Edit3,
  Crop,
  Maximize2,
  Sliders,
  Music,
  Type,
  MessageSquareText,
  Image as ImageIcon,
  X,
  Check,
  Sparkles,
} from 'lucide-react';

type CropPresetType =
  | 'free'
  | 'original'
  | '9:16'
  | '16:9'
  | '1:1'
  | '4:3'
  | '3:4'
  | '5:8'
  | '2:1'
  | '2.35:1'
  | '1.85:1';

type MobileDockTab = 'edit' | 'audio' | 'teks' | 'subtitle' | 'latar' | 'rasio' | null;

interface CropRectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_CROP_RECT: CropRectBox = { x: 0, y: 0, width: 100, height: 100 };

const CROP_PRESET_OPTIONS: {
  id: CropPresetType;
  label: string;
  ratio: number | 'original' | null;
  glyphW: number;
  glyphH: number;
  dashed?: boolean;
}[] = [
  { id: 'free', label: 'Bebas', ratio: null, glyphW: 14, glyphH: 14, dashed: true },
  { id: 'original', label: 'Asli', ratio: 'original', glyphW: 14, glyphH: 14, dashed: true },
  { id: '9:16', label: '9:16', ratio: 9 / 16, glyphW: 9, glyphH: 16 },
  { id: '16:9', label: '16:9', ratio: 16 / 9, glyphW: 18, glyphH: 10 },
  { id: '1:1', label: '1:1', ratio: 1, glyphW: 14, glyphH: 14 },
  { id: '4:3', label: '4:3', ratio: 4 / 3, glyphW: 16, glyphH: 12 },
  { id: '3:4', label: '3:4', ratio: 3 / 4, glyphW: 12, glyphH: 16 },
  { id: '5:8', label: '5:8', ratio: 5 / 8, glyphW: 10, glyphH: 16 },
  { id: '2:1', label: '2:1', ratio: 2, glyphW: 20, glyphH: 10 },
  { id: '2.35:1', label: '2.35:1', ratio: 2.35, glyphW: 22, glyphH: 9 },
  { id: '1.85:1', label: '1.85:1', ratio: 1.85, glyphW: 19, glyphH: 10 },
];

const ASPECT_OPTIONS: {
  value: AspectRatioType;
  label: string;
  glyphW: number;
  glyphH: number;
  dashed?: boolean;
}[] = [
  { value: 'original', label: 'Asli', glyphW: 14, glyphH: 14, dashed: true },
  { value: '9:16', label: '9:16', glyphW: 9, glyphH: 16 },
  { value: '16:9', label: '16:9', glyphW: 18, glyphH: 10 },
  { value: '1:1', label: '1:1', glyphW: 14, glyphH: 14 },
  { value: '4:3', label: '4:3', glyphW: 16, glyphH: 12 },
  { value: '3:4', label: '3:4', glyphW: 12, glyphH: 16 },
  { value: '5:8', label: '5:8', glyphW: 10, glyphH: 16 },
  { value: '2:1', label: '2:1', glyphW: 20, glyphH: 10 },
  { value: '2.35:1', label: '2.35:1', glyphW: 22, glyphH: 9 },
  { value: '1.85:1', label: '1.85:1', glyphW: 19, glyphH: 10 },
];

const captureSmallFrameThumbnail = (video: HTMLVideoElement | null): string | null => {
  if (!video) return null;
  try {
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 54;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, 96, 54);
    return canvas.toDataURL('image/jpeg', 0.55);
  } catch {
    return null;
  }
};

interface VideoPlayerVerticalProps {
  clip: ClipItem;
  videoId: string;
  videoSrc?: string;
  thumbnailUrl?: string;
  captionStyle: CaptionStyleType;
  setCaptionStyle: (style: CaptionStyleType) => void;
  aspectRatio: AspectRatioType;
  setAspectRatio: (ratio: AspectRatioType) => void;
  currentTime: number;
  setCurrentTime: React.Dispatch<React.SetStateAction<number>>;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenCaptionEditor: () => void;
  onOpenExportModal: () => void;
  onUpdateClipTransform?: (patch: Partial<ClipItem>) => void;
  onVideoFrameReady?: (dataUrl: string) => void;
  videoRef?: React.MutableRefObject<HTMLVideoElement | null>;
  seekSignal?: { time: number; seq: number } | null;
  onExplicitSeek?: (seconds: number) => void;
  togglePlayRef?: React.MutableRefObject<(() => void) | null>;
}

export const VideoPlayerVertical: React.FC<VideoPlayerVerticalProps> = ({
  clip,
  videoId,
  videoSrc,
  thumbnailUrl,
  captionStyle,
  setCaptionStyle,
  aspectRatio,
  setAspectRatio,
  currentTime,
  setCurrentTime,
  isPlaying,
  setIsPlaying,
  onOpenCaptionEditor,
  onOpenExportModal,
  onUpdateClipTransform,
  onVideoFrameReady,
  videoRef: externalVideoRef,
  seekSignal,
  onExplicitSeek,
  togglePlayRef,
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isAutoMutedByPolicy, setIsAutoMutedByPolicy] = useState(false);
  const [activeCaptionIndex, setActiveCaptionIndex] = useState(0);
  const [isPangkasOpen, setIsPangkasOpen] = useState(false);
  const [isAutoReframeOpen, setIsAutoReframeOpen] = useState(false);
  const [isRasioPanelOpen, setIsRasioPanelOpen] = useState(false);
  const [mobileDockTab, setMobileDockTab] = useState<MobileDockTab>(null);
  const [pinchBadgeText, setPinchBadgeText] = useState<string | null>(null);
  const [liveSubScale, setLiveSubScale] = useState<number | null>(null);
  const [liveHookScale, setLiveHookScale] = useState<number | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 1280, h: 720 });
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 320, h: 568 });
  const [cropDraft, setCropDraft] = useState<CropRectBox | null>(null);

  const stageFrameRef = useRef<HTMLDivElement | null>(null);
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const bgVideoElementRef = useRef<HTMLVideoElement | null>(null);
  const splitBottomVideoRef = useRef<HTMLVideoElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const remotionPlayerRef = useRef<PlayerRef | null>(null);
  const cropDragRef = useRef<{
    handle: 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e';
    startX: number;
    startY: number;
    startRect: CropRectBox;
    fitW: number;
    fitH: number;
    lockedAspect: number | null;
  } | null>(null);
  const pinchStateRef = useRef<{
    target: 'subtitle' | 'hook';
    startDist: number;
    startScale: number;
  } | null>(null);
  const pinchBadgeTimerRef = useRef<number | null>(null);
  const justPinchedUntilRef = useRef<number>(0);

  useEffect(() => {
    if (externalVideoRef) {
      externalVideoRef.current = videoElementRef.current;
    }
  });

  useEffect(() => {
    setLiveSubScale(null);
    setLiveHookScale(null);
    setCropDraft(null);
  }, [clip.id]);

  // Capture instant 0ms thumbnail whenever trimStart / trimEnd changes
  useEffect(() => {
    const thumb = captureSmallFrameThumbnail(videoElementRef.current);
    if (thumb) {
      onVideoFrameReady?.(thumb);
    }
  }, [clip.startTime, clip.endTime, onVideoFrameReady]);

  useEffect(() => {
    const el = stageFrameRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [aspectRatio, naturalSize.w, naturalSize.h, isPangkasOpen]);

  const { framingLayout } = resolveClipFraming({
    ...clip,
    aspectRatio: aspectRatio === 'original' ? '16:9' : aspectRatio,
  });
  const subSpec = resolveClipSubtitleRenderSpec(clip.styleRecipe, captionStyle);
  const canvasBgMode = clip.canvasBgMode || 'blur';
  const canvasBgColor = clip.canvasBgColor || '#FFFFFF';
  const clipCropZoom = Math.max(50, Math.min(250, Number(clip.clipCropZoom) || 100));
  const clipCropPanX = Math.max(-50, Math.min(50, Number(clip.clipCropPanX) || 0));
  const clipCropPanY = Math.max(-50, Math.min(50, Number(clip.clipCropPanY) || 0));

  const normalizeCropRect = (raw?: Partial<CropRectBox> | null): CropRectBox => {
    if (!raw) return DEFAULT_CROP_RECT;
    const width = Math.max(10, Math.min(100, Number(raw.width ?? 100)));
    const height = Math.max(10, Math.min(100, Number(raw.height ?? 100)));
    const x = Math.max(0, Math.min(100 - width, Number(raw.x ?? 0)));
    const y = Math.max(0, Math.min(100 - height, Number(raw.y ?? 0)));
    return {
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      width: Math.round(width * 100) / 100,
      height: Math.round(height * 100) / 100,
    };
  };

  const vw = Math.max(1, naturalSize.w || 1280);
  const vh = Math.max(1, naturalSize.h || 720);
  const sourceAspectRatio = vw / vh;
  const stageW = Math.max(40, stageSize.w || 320);
  const stageH = Math.max(40, stageSize.h || 568);
  const stageAspect = stageW / stageH;

  const activeCropRect = normalizeCropRect(cropDraft || clip.cropRect);
  const activeCropPreset: CropPresetType = (clip.cropPreset as CropPresetType) || 'free';
  const selectedPresetOpt = CROP_PRESET_OPTIONS.find((p) => p.id === activeCropPreset);
  const activePresetRatio: number | null =
    selectedPresetOpt?.ratio === 'original'
      ? sourceAspectRatio
      : typeof selectedPresetOpt?.ratio === 'number'
      ? selectedPresetOpt.ratio
      : null;

  const effectiveSubScale = Math.max(
    40,
    Math.min(250, Math.round(liveSubScale ?? Number(clip.subtitleScale ?? 85)))
  );
  const effectiveHookScale = Math.max(
    40,
    Math.min(250, Math.round(liveHookScale ?? Number(clip.hookScale ?? 100)))
  );
  const clipTransformStyle: React.CSSProperties = {
    transform: `scale(${(clipCropZoom / 100).toFixed(3)}) translate(${clipCropPanX}%, ${clipCropPanY}%)`,
    transformOrigin: 'center center',
  };

  // Source video fitted strictly (contain) inside stage while Pangkas overlay is active
  const sourceFitBox =
    sourceAspectRatio > stageAspect
      ? { w: stageW, h: stageW / sourceAspectRatio }
      : { w: stageH * sourceAspectRatio, h: stageH };

  // Cropped video viewport inside stage when Pangkas editor is closed
  const croppedAspectRatio =
    (vw * (activeCropRect.width / 100)) / Math.max(1, vh * (activeCropRect.height / 100));
  const isContainFraming = framingLayout === 'blur-backdrop-center';
  const croppedBox = isContainFraming
    ? croppedAspectRatio > stageAspect
      ? { w: stageW, h: stageW / croppedAspectRatio }
      : { w: stageH * croppedAspectRatio, h: stageH }
    : croppedAspectRatio > stageAspect
      ? { w: stageH * croppedAspectRatio, h: stageH }
      : { w: stageW, h: stageW / croppedAspectRatio };

  const applyCropPreset = (preset: CropPresetType) => {
    const presetOpt = CROP_PRESET_OPTIONS.find((p) => p.id === preset);
    if (!presetOpt || presetOpt.ratio === null) {
      onUpdateClipTransform?.({ cropPreset: 'free' });
      return;
    }
    if (presetOpt.ratio === 'original') {
      setCropDraft(null);
      onUpdateClipTransform?.({
        cropRect: DEFAULT_CROP_RECT,
        cropPreset: 'original',
      });
      return;
    }
    const targetRatio = presetOpt.ratio;
    let wPct = 100;
    let hPct = 100;
    if (targetRatio < sourceAspectRatio) {
      hPct = 100;
      wPct = Math.max(12, Math.min(100, (targetRatio / sourceAspectRatio) * 100));
    } else {
      wPct = 100;
      hPct = Math.max(12, Math.min(100, (sourceAspectRatio / targetRatio) * 100));
    }
    const nextRect = normalizeCropRect({
      x: (100 - wPct) / 2,
      y: (100 - hPct) / 2,
      width: wPct,
      height: hPct,
    });
    setCropDraft(null);
    onUpdateClipTransform?.({ cropRect: nextRect, cropPreset: preset });
  };

  const handleConfirmPangkas = () => {
    if (cropDraft) {
      onUpdateClipTransform?.({ cropRect: cropDraft });
      setCropDraft(null);
    }
    setIsPangkasOpen(false);
  };

  const handleCropPointerDown = (
    handle: 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e',
    e: React.PointerEvent<HTMLElement>
  ) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    cropDragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startRect: activeCropRect,
      fitW: Math.max(40, sourceFitBox.w),
      fitH: Math.max(40, sourceFitBox.h),
      lockedAspect: handle === 'move' ? null : activePresetRatio,
    };
  };

  useEffect(() => {
    if (!isPangkasOpen) {
      cropDragRef.current = null;
      return;
    }
    const handlePointerMove = (e: PointerEvent) => {
      const drag = cropDragRef.current;
      if (!drag) return;
      const { handle, startX, startY, startRect, fitW, fitH, lockedAspect } = drag;
      const dxPx = e.clientX - startX;
      const dyPx = e.clientY - startY;
      const minW = Math.max(24, fitW * 0.12);
      const minH = Math.max(24, fitH * 0.12);

      let px = (startRect.x / 100) * fitW;
      let py = (startRect.y / 100) * fitH;
      let pw = (startRect.width / 100) * fitW;
      let ph = (startRect.height / 100) * fitH;
      const right0 = px + pw;
      const bottom0 = py + ph;

      if (handle === 'move') {
        px = Math.max(0, Math.min(fitW - pw, px + dxPx));
        py = Math.max(0, Math.min(fitH - ph, py + dyPx));
      } else {
        let nextLeft = px;
        let nextTop = py;
        let nextRight = right0;
        let nextBottom = bottom0;

        if (handle.includes('w')) {
          nextLeft = Math.max(0, Math.min(right0 - minW, px + dxPx));
        }
        if (handle.includes('e')) {
          nextRight = Math.min(fitW, Math.max(px + minW, right0 + dxPx));
        }
        if (handle.includes('n')) {
          nextTop = Math.max(0, Math.min(bottom0 - minH, py + dyPx));
        }
        if (handle.includes('s')) {
          nextBottom = Math.min(fitH, Math.max(py + minH, bottom0 + dyPx));
        }

        pw = nextRight - nextLeft;
        ph = nextBottom - nextTop;
        px = nextLeft;
        py = nextTop;

        if (lockedAspect && lockedAspect > 0) {
          if (handle === 'n' || handle === 's') {
            const targetW = Math.max(minW, ph * lockedAspect);
            const cx = nextLeft + pw / 2;
            const clampedW = Math.min(fitW, targetW);
            const clampedH = clampedW / lockedAspect;
            px = Math.max(0, Math.min(fitW - clampedW, cx - clampedW / 2));
            pw = clampedW;
            ph = Math.min(fitH, clampedH);
            py = handle === 'n' ? Math.max(0, bottom0 - ph) : Math.min(fitH - ph, nextTop);
          } else {
            let targetH = Math.max(minH, pw / lockedAspect);
            if (handle.includes('n')) {
              const maxAvailH = bottom0;
              if (targetH > maxAvailH) {
                targetH = maxAvailH;
                pw = targetH * lockedAspect;
                px = handle.includes('w') ? right0 - pw : nextLeft;
              }
              ph = targetH;
              py = bottom0 - ph;
            } else {
              const maxAvailH = fitH - nextTop;
              if (targetH > maxAvailH) {
                targetH = maxAvailH;
                pw = targetH * lockedAspect;
                px = handle.includes('w') ? right0 - pw : nextLeft;
              }
              ph = targetH;
              py = nextTop;
            }
          }
        }
      }

      const nextRect = normalizeCropRect({
        x: (px / fitW) * 100,
        y: (py / fitH) * 100,
        width: (pw / fitW) * 100,
        height: (ph / fitH) * 100,
      });
      setCropDraft(nextRect);
    };

    const handlePointerUp = () => {
      const drag = cropDragRef.current;
      if (!drag) return;
      cropDragRef.current = null;
      setCropDraft((current) => {
        if (current) {
          onUpdateClipTransform?.({ cropRect: current });
        }
        return null;
      });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isPangkasOpen, onUpdateClipTransform]);

  const getTouchDistance = (touches: React.TouchList) => {
    const t0 = touches[0];
    const t1 = touches[1];
    return Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
  };

  const showPinchPercentageBadge = (pct: number) => {
    setPinchBadgeText(`${pct}%`);
    if (pinchBadgeTimerRef.current) {
      window.clearTimeout(pinchBadgeTimerRef.current);
    }
    pinchBadgeTimerRef.current = window.setTimeout(() => {
      setPinchBadgeText(null);
    }, 900);
  };

  const handleOverlayPinchStart = (
    target: 'subtitle' | 'hook',
    e: React.TouchEvent<HTMLDivElement>
  ) => {
    if (e.touches.length !== 2) return;
    e.stopPropagation();
    e.preventDefault();
    const startDist = Math.max(12, getTouchDistance(e.touches));
    const startScale = target === 'subtitle' ? effectiveSubScale : effectiveHookScale;
    pinchStateRef.current = { target, startDist, startScale };
    justPinchedUntilRef.current = Date.now() + 450;
    showPinchPercentageBadge(startScale);
  };

  const handleOverlayPinchMove = (
    target: 'subtitle' | 'hook',
    e: React.TouchEvent<HTMLDivElement>
  ) => {
    if (e.touches.length !== 2 || !pinchStateRef.current || pinchStateRef.current.target !== target) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    const dist = Math.max(12, getTouchDistance(e.touches));
    const nextPct = Math.max(
      40,
      Math.min(250, Math.round(pinchStateRef.current.startScale * (dist / pinchStateRef.current.startDist)))
    );
    justPinchedUntilRef.current = Date.now() + 450;
    if (target === 'subtitle') {
      setLiveSubScale(nextPct);
      onUpdateClipTransform?.({ subtitleScale: nextPct });
    } else {
      setLiveHookScale(nextPct);
      onUpdateClipTransform?.({ hookScale: nextPct });
    }
    showPinchPercentageBadge(nextPct);
  };

  const handleOverlayPinchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pinchStateRef.current && e.touches.length < 2) {
      e.stopPropagation();
      justPinchedUntilRef.current = Date.now() + 350;
      pinchStateRef.current = null;
    }
  };

  const directCandidate = clip.mp4Url || clip.videoSrc || videoSrc || '';
  const hasDirectVideo = isDirectPlayableMediaUrl(directCandidate);
  const ytId = !hasDirectVideo
    ? extractYouTubeVideoId(clip.youtubeVideoId || videoId || clip.thumbnailUrl || '')
    : null;
  const isYoutubeMode = Boolean(ytId && !hasDirectVideo);

  const effectiveDirectSrc = hasDirectVideo ? directCandidate : SAMPLE_VIDEO_STREAM;
  const effectivePoster =
    clip.thumbnailUrl ||
    thumbnailUrl ||
    (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : CLIP_THUMBNAILS[0]);

  const sendYtCommand = (func: string, args: any[] = []) => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
    } catch {
      // ignore cross-origin postMessage startup timing
    }
  };

  useEffect(() => {
    if (!isYoutubeMode) return;
    const handleMessage = (ev: MessageEvent) => {
      if (typeof ev.origin !== 'string' || !ev.origin.includes('youtube')) return;
      try {
        const msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (msg?.event === 'onReady') {
          sendYtCommand('seekTo', [Math.max(0, clip.startTime + currentTime), true]);
          sendYtCommand(isMuted ? 'mute' : 'unMute');
          if (isPlaying) sendYtCommand('playVideo');
        } else if (msg?.event === 'onStateChange' && typeof msg.info === 'number') {
          if (msg.info === 1) setIsPlaying(true);
          else if (msg.info === 2 || msg.info === 0) setIsPlaying(false);
        } else if (msg?.event === 'infoDelivery' && msg?.info) {
          if (typeof msg.info.playerState === 'number') {
            if (msg.info.playerState === 1) setIsPlaying(true);
            else if (msg.info.playerState === 2 || msg.info.playerState === 0) setIsPlaying(false);
          }
          if (typeof msg.info.currentTime === 'number') {
            const clipDurationSeconds = Math.max(1, clip.endTime - clip.startTime || 30);
            const rel = msg.info.currentTime - clip.startTime;
            if (isPlaying && rel >= clipDurationSeconds) {
              sendYtCommand('seekTo', [Math.max(0, clip.startTime), true]);
              setCurrentTime(0);
            } else if (isPlaying && rel >= 0 && Math.abs(rel - currentTime) > 0.45) {
              setCurrentTime(rel);
            }
          }
        }
      } catch {
        // ignore non-JSON messages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isYoutubeMode, clip.startTime, clip.endTime, isPlaying, isMuted]);

  const handleTogglePlayGesture = async () => {
    if (isYoutubeMode) {
      if (isPlaying) {
        sendYtCommand('pauseVideo');
        setIsPlaying(false);
      } else {
        const clipDur = Math.max(1, clip.endTime - clip.startTime || 30);
        const resumeRel = currentTime >= clipDur - 0.08 ? 0 : currentTime;
        if (resumeRel !== currentTime) setCurrentTime(0);
        sendYtCommand('seekTo', [Math.max(0, clip.startTime + resumeRel), true]);
        sendYtCommand('playVideo');
        setIsPlaying(true);
      }
      return;
    }

    const video = videoElementRef.current;
    if (!video) return;

    const clipStartSeconds = Math.max(0, Number(clip.startTime) || 0);
    const clipDurationSeconds = Math.max(1, clip.endTime - clip.startTime || 30);
    const clipEndSeconds = clipStartSeconds + clipDurationSeconds;

    if (!video.paused && !video.ended) {
      video.pause();
      bgVideoElementRef.current?.pause();
      splitBottomVideoRef.current?.pause();
      setIsPlaying(false);
      return;
    }

    const shouldRewind =
      video.currentTime < clipStartSeconds - 0.1 ||
      video.currentTime >= clipEndSeconds - 0.08 ||
      currentTime >= clipDurationSeconds - 0.08;
    const targetSrcTime = shouldRewind
      ? clipStartSeconds
      : Math.max(clipStartSeconds, Math.min(clipEndSeconds - 0.05, clipStartSeconds + currentTime));

    if (shouldRewind) {
      setCurrentTime(0);
    }
    try {
      if (Math.abs(video.currentTime - targetSrcTime) > 0.12) {
        video.currentTime = targetSrcTime;
      }
      if (bgVideoElementRef.current) bgVideoElementRef.current.currentTime = targetSrcTime;
      if (splitBottomVideoRef.current) splitBottomVideoRef.current.currentTime = targetSrcTime;
    } catch {
      // ignore seek if metadata still loading
    }

    try {
      video.muted = isMuted;
      await video.play();
      setIsAutoMutedByPolicy(false);
      setIsPlaying(true);
      bgVideoElementRef.current?.play().catch(() => {});
      splitBottomVideoRef.current?.play().catch(() => {});
    } catch {
      try {
        video.muted = true;
        setIsMuted(true);
        setIsAutoMutedByPolicy(true);
        await video.play();
        setIsPlaying(true);
        bgVideoElementRef.current?.play().catch(() => {});
        splitBottomVideoRef.current?.play().catch(() => {});
      } catch {
        setIsPlaying(false);
      }
    }
  };

  useEffect(() => {
    if (togglePlayRef) {
      togglePlayRef.current = () => {
        void handleTogglePlayGesture();
      };
    }
  });

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastStamp = performance.now();
    const clipDurationSeconds = Math.max(1, clip.endTime - clip.startTime || 30);
    const clipStartSeconds = Math.max(0, Number(clip.startTime) || 0);
    const clipEndSeconds = clipStartSeconds + clipDurationSeconds;

    const step = (now: number) => {
      if (isYoutubeMode) {
        const dt = Math.min(0.1, Math.max(0, (now - lastStamp) / 1000));
        lastStamp = now;
        if (dt > 0) {
          setCurrentTime((prev) => {
            const next = prev + dt;
            if (next >= clipDurationSeconds) {
              sendYtCommand('pauseVideo');
              setIsPlaying(false);
              return clipDurationSeconds;
            }
            return next;
          });
        }
        rafId = requestAnimationFrame(step);
        return;
      }

      const video = videoElementRef.current;
      if (video && !video.paused && !video.seeking) {
        if (video.readyState >= 2) {
          const live = Math.max(0, video.currentTime - clipStartSeconds);
          if (video.currentTime >= clipEndSeconds || live >= clipDurationSeconds) {
            video.pause();
            bgVideoElementRef.current?.pause();
            splitBottomVideoRef.current?.pause();
            try {
              video.currentTime = clipEndSeconds;
            } catch {
              // ignore
            }
            setCurrentTime(clipDurationSeconds);
            setIsPlaying(false);
            return;
          }
          setCurrentTime(live);
        }
        lastStamp = now;
      } else if (video && video.paused) {
        setIsPlaying(false);
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isYoutubeMode, clip.startTime, clip.endTime, setCurrentTime, setIsPlaying]);

  useEffect(() => {
    if (isYoutubeMode) {
      sendYtCommand(isMuted ? 'mute' : 'unMute');
      return;
    }
    if (videoElementRef.current) {
      videoElementRef.current.muted = isMuted;
    }
    if (!isMuted) {
      setIsAutoMutedByPolicy(false);
    }
  }, [isMuted, isYoutubeMode]);

  useEffect(() => {
    if (!seekSignal) return;
    const clipStartSeconds = Math.max(0, Number(clip.startTime) || 0);
    const clipDurationSeconds = Math.max(1, clip.endTime - clip.startTime || 30);
    const clampedRel = Math.max(0, Math.min(clipDurationSeconds, seekSignal.time));
    const targetSrcTime = clipStartSeconds + clampedRel;
    if (isYoutubeMode) {
      sendYtCommand('seekTo', [targetSrcTime, true]);
      return;
    }
    [videoElementRef.current, bgVideoElementRef.current, splitBottomVideoRef.current].forEach((v) => {
      if (!v) return;
      try {
        v.currentTime = targetSrcTime;
      } catch {
        // ignore seek before metadata ready
      }
    });
  }, [seekSignal?.seq, isYoutubeMode, clip.startTime, clip.endTime]);

  useEffect(() => {
    if (clip.captions && clip.captions.length > 0) {
      const idx = clip.captions.findIndex(
        (c) => currentTime >= c.start && currentTime <= c.end
      );
      if (idx !== -1) {
        setActiveCaptionIndex(idx);
      } else {
        setActiveCaptionIndex(-1);
      }
    } else {
      setActiveCaptionIndex(-1);
    }
  }, [currentTime, clip]);

  useEffect(() => {
    const targetFrame = Math.max(0, Math.round((Number(currentTime) || 0) * 30));
    try {
      remotionPlayerRef.current?.seekTo(targetFrame);
    } catch {
      // ignore if player has not mounted yet
    }
  }, [currentTime, isPlaying, clip.motionGraphics]);

  const currentCaption = activeCaptionIndex >= 0 ? clip.captions[activeCaptionIndex] : undefined;

  const renderStyledCaption = (text: string, subStart: number, subEnd: number) => {
    const formatted = formatSubtitleTextByCase(text, subSpec.textTransform, subSpec.wordsPerCue);
    const words = formatted.split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;

    const progress = Math.max(0, Math.min(1, (currentTime - subStart) / Math.max(0.1, subEnd - subStart)));
    const activeWordIndex = Math.min(words.length - 1, Math.max(0, Math.floor(progress * words.length)));
    const hasDistinctHighlight =
      subSpec.highlightWordColor.toUpperCase() !== subSpec.primaryTextColor.toUpperCase();

    const containerStyle: React.CSSProperties = {
      fontFamily: subSpec.fontFamily,
      fontWeight: subSpec.fontWeight,
      fontSize: 'clamp(15px, 4vw, 21px)',
      backgroundColor:
        subSpec.backgroundShape === 'none' ? 'transparent' : subSpec.backgroundColor,
      borderRadius:
        subSpec.backgroundShape === 'pill'
          ? '9999px'
          : subSpec.backgroundShape === 'box'
          ? '10px'
          : undefined,
      padding: subSpec.backgroundShape === 'none' ? '2px 6px' : '6px 14px',
      textShadow: subSpec.hasDropShadow ? '0 3px 10px rgba(0, 0, 0, 0.95)' : undefined,
      WebkitTextStroke:
        subSpec.strokeWidth > 0 ? `${Math.max(1, subSpec.strokeWidth)}px ${subSpec.strokeColor}` : undefined,
      paintOrder: 'stroke fill',
    };

    return (
      <div
        style={containerStyle}
        className="inline-flex flex-wrap justify-center items-center gap-x-[0.28em] gap-y-0.5 max-w-[84%] mx-auto text-center break-words leading-tight"
      >
        {currentCaption?.emoji && <span className="mr-1">{currentCaption.emoji}</span>}
        {words.map((word, wIdx) => {
          const isHighlight = hasDistinctHighlight && wIdx === activeWordIndex;
          return (
            <span
              key={wIdx}
              style={{
                color: isHighlight ? subSpec.highlightWordColor : subSpec.primaryTextColor,
              }}
              className={`inline-block max-w-full break-words transition-transform duration-100 ${
                wIdx === activeWordIndex && subSpec.animationStyle === 'pop' ? 'scale-105' : ''
              }`}
            >
              {word}
            </span>
          );
        })}
      </div>
    );
  };

  const getAspectRatioDimensions = () => {
    if (aspectRatio === 'original') {
      return vw >= vh ? 'w-full max-w-[500px] h-auto max-h-[380px]' : 'h-full max-h-[395px] w-auto';
    }
    const cls = getAspectRatioTailwindClass(aspectRatio);
    switch (aspectRatio) {
      case '16:9':
      case '4:3':
      case '2:1':
      case '2.35:1':
      case '1.85:1':
        return `${cls} w-full max-w-[500px] h-auto max-h-[380px]`;
      case '1:1':
      case '4:5':
      case '3:4':
      case '5:8':
        return `${cls} h-full max-h-[395px] w-auto`;
      case '9:16':
      default:
        return `${cls} h-full max-h-[410px] w-auto`;
    }
  };

  const totalClipSeconds = Math.max(1, clip.endTime - clip.startTime || 30);

  const getRemotionCompositionSize = (): { w: number; h: number } => {
    if (aspectRatio === 'original') {
      return vw >= vh
        ? { w: 1920, h: Math.max(360, Math.round((1920 * vh) / vw)) }
        : { w: 1080, h: Math.max(360, Math.round((1080 * vh) / vw)) };
    }
    switch (aspectRatio) {
      case '16:9':
        return { w: 1920, h: 1080 };
      case '1:1':
        return { w: 1080, h: 1080 };
      case '4:5':
        return { w: 1080, h: 1350 };
      case '3:4':
        return { w: 1080, h: 1440 };
      case '4:3':
        return { w: 1440, h: 1080 };
      case '5:8':
        return { w: 1000, h: 1600 };
      case '2:1':
        return { w: 1920, h: 960 };
      case '2.35:1':
        return { w: 1920, h: 816 };
      case '1.85:1':
        return { w: 1920, h: 1038 };
      case '9:16':
      default:
        return { w: 1080, h: 1920 };
    }
  };

  const remotionSize = getRemotionCompositionSize();
  const motionItems = clip.motionGraphics || [];
  const activeRatioLabel = ASPECT_OPTIONS.find((opt) => opt.value === aspectRatio)?.label || '9:16';

  const handleVideoLoadedData = (video: HTMLVideoElement) => {
    const thumb = captureSmallFrameThumbnail(video);
    if (thumb) onVideoFrameReady?.(thumb);
  };

  const renderRasioPanelContent = (onClosePanel?: () => void) => (
    <div className="w-full px-3 py-2.5 rounded-xl bg-[#0A192F] border border-[#2563EB]/40 flex flex-col gap-2.5 text-xs z-30 shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold text-sky-300 flex items-center gap-1.5">
          <Maximize2 className="w-3.5 h-3.5 text-[#2563EB]" />
          Ukuran Lembar Kerja (Kanvas)
        </span>
        {onClosePanel && (
          <button
            type="button"
            onClick={onClosePanel}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            aria-label="Tutup Menu Rasio Aspek"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {ASPECT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              setAspectRatio(opt.value);
              onUpdateClipTransform?.({ aspectRatio: opt.value });
            }}
            className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap font-mono flex flex-col items-center justify-center gap-1 ${
              aspectRatio === opt.value
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            <span
              className={`inline-block rounded-[2px] border-[1.5px] ${
                opt.dashed ? 'border-dashed' : 'border-solid'
              } ${aspectRatio === opt.value ? 'border-white' : 'border-slate-400'}`}
              style={{ width: `${opt.glyphW}px`, height: `${opt.glyphH}px` }}
            />
            <span>{opt.label}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Pengisi Latar Kanvas:
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onUpdateClipTransform?.({ framingLayout: 'full-bleed' })}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
              framingLayout === 'full-bleed'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            Isi Bingkai
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateClipTransform?.({
                framingLayout: 'blur-backdrop-center',
                canvasBgMode: 'black',
              })
            }
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
              framingLayout === 'blur-backdrop-center' && canvasBgMode === 'black'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            Hitam
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateClipTransform?.({
                framingLayout: 'blur-backdrop-center',
                canvasBgMode: 'blur',
              })
            }
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
              framingLayout === 'blur-backdrop-center' && canvasBgMode === 'blur'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
            }`}
          >
            Blur Latar
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onUpdateClipTransform?.({
                  framingLayout: 'blur-backdrop-center',
                  canvasBgMode: 'white',
                })
              }
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                framingLayout === 'blur-backdrop-center' && canvasBgMode === 'white'
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              Putih/Warna
            </button>
            <input
              type="color"
              value={canvasBgColor}
              onChange={(e) =>
                onUpdateClipTransform?.({
                  framingLayout: 'blur-backdrop-center',
                  canvasBgMode: 'white',
                  canvasBgColor: e.target.value,
                })
              }
              title="Pilih Warna Latar Kanvas"
              className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );

  const stageInlineStyle: React.CSSProperties = {
    ...(aspectRatio === 'original' ? { aspectRatio: `${vw} / ${vh}` } : undefined),
    ...(framingLayout === 'blur-backdrop-center' && canvasBgMode === 'white'
      ? { backgroundColor: canvasBgColor }
      : undefined),
  };

  return (
    <div className="flex flex-col items-center justify-between h-full w-full bg-[#0A192F] rounded-2xl p-3 sm:p-4 relative overflow-hidden">
      {/* Desktop Top Toolbar */}
      <div className="hidden md:flex w-full flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800 mb-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsRasioPanelOpen((prev) => !prev);
              setIsPangkasOpen(false);
              setIsAutoReframeOpen(false);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isRasioPanelOpen
                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-white'
            }`}
            title="Atur Ukuran Lembar Kerja (Rasio Aspek Kanvas)"
          >
            <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Rasio Aspek</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[10px]">
              {activeRatioLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPangkasOpen((prev) => !prev);
              setIsRasioPanelOpen(false);
              setIsAutoReframeOpen(false);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isPangkasOpen
                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-white'
            }`}
            title="Pangkas (Crop) Bingkai Video"
          >
            <Crop className="w-3.5 h-3.5 text-emerald-400" />
            <span>Pangkas (Crop)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsAutoReframeOpen((prev) => !prev);
              setIsPangkasOpen(false);
              setIsRasioPanelOpen(false);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isAutoReframeOpen
                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-white'
            }`}
            title="Ubah Bingkai Otomatis (Fokus Pembicara)"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>Ubah Bingkai Otomatis</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenCaptionEditor}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Edit Subtitle</span>
          </button>
          <button
            type="button"
            onClick={onOpenExportModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shadow-md"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor MP4</span>
          </button>
        </div>
      </div>

      {/* Mobile Compact Header */}
      <div className="flex md:hidden w-full items-center justify-between gap-2 pb-2 border-b border-slate-800 mb-1.5">
        <span className="text-[11px] font-bold text-slate-300 font-mono truncate">
          Kanvas: <strong className="text-sky-300">{activeRatioLabel}</strong>
        </span>
        <button
          type="button"
          onClick={onOpenExportModal}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2563EB] text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3 h-3" />
          <span>Ekspor MP4</span>
        </button>
      </div>

      {/* Rasio Aspek Drawer */}
      {(isRasioPanelOpen || mobileDockTab === 'rasio') && (
        <div className="w-full mb-2">
          {renderRasioPanelContent(() => {
            setIsRasioPanelOpen(false);
            if (mobileDockTab === 'rasio') setMobileDockTab(null);
          })}
        </div>
      )}

      {/* Mobile Dock Sub-Panels */}
      {mobileDockTab === 'edit' && !isPangkasOpen && !isAutoReframeOpen && (
        <div className="w-full mb-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs md:hidden">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsPangkasOpen(true);
                setIsAutoReframeOpen(false);
                setIsRasioPanelOpen(false);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white font-bold cursor-pointer whitespace-nowrap"
            >
              <Crop className="w-3.5 h-3.5" />
              <span>Pangkas (Crop)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAutoReframeOpen(true);
                setIsPangkasOpen(false);
                setIsRasioPanelOpen(false);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ubah Bingkai Otomatis</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              if (onExplicitSeek) onExplicitSeek(0);
              else setCurrentTime(0);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Awal Klip</span>
          </button>
        </div>
      )}

      {/* Ubah Bingkai Otomatis (Auto Reframe) Panel (Mobile & Desktop) */}
      {isAutoReframeOpen && (
        <div className="w-full mb-2 px-3 py-2.5 rounded-xl bg-slate-900/95 border border-[#2563EB]/40 flex flex-col gap-2.5 text-xs z-30 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-sky-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
              Ubah Bingkai Otomatis (Rasio Aspek Target)
            </span>
            <button
              type="button"
              onClick={() => setIsAutoReframeOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              aria-label="Tutup Ubah Bingkai Otomatis"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setAspectRatio(opt.value);
                  onUpdateClipTransform?.({
                    aspectRatio: opt.value,
                    framingLayout: opt.value === 'original' ? 'blur-backdrop-center' : 'full-bleed',
                    clipCropPanX: 0,
                    clipCropPanY: 0,
                    autoReframeEnabled: opt.value !== 'original',
                    autoReframeSpeed: clip.autoReframeSpeed || 'normal',
                  });
                }}
                className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap font-mono flex flex-col items-center justify-center gap-1 ${
                  aspectRatio === opt.value
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700/70'
                }`}
              >
                <span
                  className={`inline-block rounded-[2px] border-[1.5px] ${
                    opt.dashed ? 'border-dashed' : 'border-solid'
                  } ${aspectRatio === opt.value ? 'border-white' : 'border-slate-400'}`}
                  style={{ width: `${opt.glyphW}px`, height: `${opt.glyphH}px` }}
                />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400">Kecepatan Kamera:</span>
              {(['slow', 'normal', 'fast'] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onUpdateClipTransform?.({ autoReframeSpeed: spd })}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                    (clip.autoReframeSpeed || 'normal') === spd
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {spd === 'slow' ? 'Lambat' : spd === 'fast' ? 'Cepat' : 'Normal'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateClipTransform?.({
                  autoReframeEnabled: !clip.autoReframeEnabled,
                  clipCropPanX: 0,
                  clipCropPanY: 0,
                });
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer whitespace-nowrap ${
                clip.autoReframeEnabled
                  ? 'bg-emerald-500 text-gray-950'
                  : 'bg-[#2563EB] text-white'
              }`}
            >
              {clip.autoReframeEnabled ? 'Fokus Pembicara Aktif' : 'Aktifkan Fokus Pembicara'}
            </button>
          </div>
        </div>
      )}

      {mobileDockTab === 'subtitle' && (
        <div className="w-full mb-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 flex flex-col gap-2 text-xs md:hidden">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {(['hormozi', 'neon', 'karaoke', 'minimal'] as CaptionStyleType[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setCaptionStyle(st)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${
                    captionStyle === st ? 'bg-[#2563EB] text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenCaptionEditor}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 text-gray-950 font-extrabold text-[10px] cursor-pointer"
            >
              Ubah Teks
            </button>
          </div>
          <label className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
            <span className="whitespace-nowrap font-bold">Ukuran Teks ({effectiveSubScale}%)</span>
            <input
              type="range"
              min={40}
              max={250}
              step={2}
              value={effectiveSubScale}
              onChange={(e) => {
                const nextPct = Number(e.target.value);
                setLiveSubScale(nextPct);
                onUpdateClipTransform?.({ subtitleScale: nextPct });
              }}
              className="flex-1 max-w-[170px] accent-emerald-400 cursor-pointer"
            />
          </label>
        </div>
      )}

      {mobileDockTab === 'latar' && (
        <div className="w-full mb-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-1.5 text-xs md:hidden">
          <button
            type="button"
            onClick={() =>
              onUpdateClipTransform?.({ framingLayout: 'blur-backdrop-center', canvasBgMode: 'black' })
            }
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              framingLayout === 'blur-backdrop-center' && canvasBgMode === 'black'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            Hitam
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateClipTransform?.({ framingLayout: 'blur-backdrop-center', canvasBgMode: 'blur' })
            }
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              framingLayout === 'blur-backdrop-center' && canvasBgMode === 'blur'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            Blur Latar
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateClipTransform?.({ framingLayout: 'blur-backdrop-center', canvasBgMode: 'white' })
            }
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              framingLayout === 'blur-backdrop-center' && canvasBgMode === 'white'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            Putih/Warna
          </button>
          <input
            type="color"
            value={canvasBgColor}
            onChange={(e) =>
              onUpdateClipTransform?.({
                framingLayout: 'blur-backdrop-center',
                canvasBgMode: 'white',
                canvasBgColor: e.target.value,
              })
            }
            className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
          />
        </div>
      )}

      {/* Pangkas (Crop) Panel (Mobile & Desktop) */}
      {isPangkasOpen && (
        <div className="w-full mb-2 px-3 py-2.5 rounded-xl bg-slate-900/95 border border-[#2563EB]/40 flex flex-col gap-2.5 text-xs z-30 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-emerald-400 flex items-center gap-1.5 whitespace-nowrap">
              <Crop className="w-3.5 h-3.5" />
              Rasio Potong Video ({Math.round(activeCropRect.width)}% × {Math.round(activeCropRect.height)}%)
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCropDraft(null);
                  onUpdateClipTransform?.({
                    cropRect: DEFAULT_CROP_RECT,
                    cropPreset: 'free',
                    clipCropZoom: 100,
                    clipCropPanX: 0,
                    clipCropPanY: 0,
                  });
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Reset Pangkas
              </button>
              <button
                type="button"
                onClick={handleConfirmPangkas}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                aria-label="Konfirmasi & Tutup Pangkas"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Selesai</span>
              </button>
            </div>
          </div>

          {/* Complete Crop Ratio Presets Grid with Visual Aspect Glyphs */}
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {CROP_PRESET_OPTIONS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyCropPreset(preset.id)}
                className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap font-mono transition-colors flex flex-col items-center justify-center gap-1 ${
                  activeCropPreset === preset.id
                    ? 'bg-emerald-500 text-gray-950 shadow-sm'
                    : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700/70'
                }`}
              >
                <span
                  className={`inline-block rounded-[2px] border-[1.5px] ${
                    preset.dashed ? 'border-dashed' : 'border-solid'
                  } ${activeCropPreset === preset.id ? 'border-gray-950' : 'border-slate-400'}`}
                  style={{ width: `${preset.glyphW}px`, height: `${preset.glyphH}px` }}
                />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateClipTransform?.({
                    framingLayout: 'blur-backdrop-center',
                    canvasBgMode: clip.canvasBgMode || 'black',
                  })
                }
                className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                  framingLayout === 'blur-backdrop-center'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Sesuaikan Utuh
              </button>
              <button
                type="button"
                onClick={() => onUpdateClipTransform?.({ framingLayout: 'full-bleed' })}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                  framingLayout === 'full-bleed'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Isi Bingkai
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span className="whitespace-nowrap">Zoom {clipCropZoom}%</span>
                <input
                  type="range"
                  min={50}
                  max={250}
                  value={clipCropZoom}
                  onChange={(e) => onUpdateClipTransform?.({ clipCropZoom: Number(e.target.value) })}
                  className="w-20 accent-emerald-400 cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span className="whitespace-nowrap">X {clipCropPanX}%</span>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  value={clipCropPanX}
                  onChange={(e) => onUpdateClipTransform?.({ clipCropPanX: Number(e.target.value) })}
                  className="w-16 accent-emerald-400 cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span className="whitespace-nowrap">Y {clipCropPanY}%</span>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  value={clipCropPanY}
                  onChange={(e) => onUpdateClipTransform?.({ clipCropPanY: Number(e.target.value) })}
                  className="w-16 accent-emerald-400 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Center Player Frame Container */}
      <div className="flex-1 w-full h-full flex items-center justify-center my-1 relative min-h-0">
        <div
          ref={stageFrameRef}
          style={stageInlineStyle}
          className={`relative ${getAspectRatioDimensions()} rounded-2xl overflow-hidden border border-slate-800 shadow-lg flex flex-col items-center justify-center group ${
            framingLayout === 'blur-backdrop-center' && canvasBgMode === 'white'
              ? 'bg-white'
              : 'bg-black'
          }`}
        >
          {isYoutubeMode && ytId ? (
            <div
              style={
                framingLayout === 'blur-backdrop-center' && canvasBgMode === 'white'
                  ? { backgroundColor: canvasBgColor }
                  : undefined
              }
              className={`absolute inset-0 overflow-hidden ${
                framingLayout === 'blur-backdrop-center' && canvasBgMode === 'white'
                  ? 'bg-white'
                  : 'bg-black'
              }`}
            >
              {framingLayout === 'blur-backdrop-center' && canvasBgMode === 'blur' && (
                <img
                  src={effectivePoster}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 brightness-50 pointer-events-none"
                />
              )}
              <div className="relative z-[1] w-full h-full" style={clipTransformStyle}>
                <iframe
                  ref={ytIframeRef}
                  onLoad={() => {
                    try {
                      ytIframeRef.current?.contentWindow?.postMessage(
                        JSON.stringify({ event: 'listening', id: 'clipa-yt-player' }),
                        '*'
                      );
                    } catch {
                      // ignore
                    }
                  }}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(ytId)}?start=${Math.max(0, Math.floor(clip.startTime))}&enablejsapi=1&rel=0&modestbranding=1&iv_load_policy=3&controls=0&disablekb=1&fs=0&playsinline=1&cc_load_policy=0&mute=${isMuted ? 1 : 0}`}
                  title={clip.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  className={`w-full h-full border-0 pointer-events-none ${
                    framingLayout === 'blur-backdrop-center'
                      ? 'scale-100'
                      : aspectRatio === '9:16'
                      ? 'scale-[1.85]'
                      : aspectRatio === '4:5' || aspectRatio === '3:4'
                      ? 'scale-[1.55]'
                      : aspectRatio === '1:1'
                      ? 'scale-[1.35]'
                      : 'scale-100'
                  }`}
                />
              </div>
            </div>
          ) : isPangkasOpen ? (
            /* Pangkas Active: Full Uncropped Source Video with 3x3 Dashed Crop Box Snapped to Video Rect */
            <div className="absolute inset-0 bg-black flex items-center justify-center overflow-hidden">
              <div
                className="relative shrink-0 overflow-hidden"
                style={{
                  width: `${sourceFitBox.w}px`,
                  height: `${sourceFitBox.h}px`,
                }}
              >
                <video
                  ref={videoElementRef}
                  src={effectiveDirectSrc}
                  poster={effectivePoster}
                  playsInline
                  preload="auto"
                  muted={isMuted}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (v.videoWidth > 0 && v.videoHeight > 0) {
                      setNaturalSize({ w: v.videoWidth, h: v.videoHeight });
                    }
                  }}
                  onLoadedData={(e) => handleVideoLoadedData(e.currentTarget)}
                  onSeeked={(e) => handleVideoLoadedData(e.currentTarget)}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  className="w-full h-full object-fill block"
                />

                {/* 4-Region Dim Mask Strictly Inside Source Video Rect */}
                <div
                  className="absolute inset-x-0 top-0 bg-black/60 pointer-events-none z-[22]"
                  style={{ height: `${activeCropRect.y}%` }}
                />
                <div
                  className="absolute inset-x-0 bottom-0 bg-black/60 pointer-events-none z-[22]"
                  style={{ height: `${Math.max(0, 100 - activeCropRect.y - activeCropRect.height)}%` }}
                />
                <div
                  className="absolute left-0 bg-black/60 pointer-events-none z-[22]"
                  style={{
                    top: `${activeCropRect.y}%`,
                    height: `${activeCropRect.height}%`,
                    width: `${activeCropRect.x}%`,
                  }}
                />
                <div
                  className="absolute right-0 bg-black/60 pointer-events-none z-[22]"
                  style={{
                    top: `${activeCropRect.y}%`,
                    height: `${activeCropRect.height}%`,
                    width: `${Math.max(0, 100 - activeCropRect.x - activeCropRect.width)}%`,
                  }}
                />

                {/* Interactive Draggable 3x3 Dashed Crop Frame */}
                <div
                  role="presentation"
                  onPointerDown={(e) => handleCropPointerDown('move', e)}
                  style={{
                    left: `${activeCropRect.x}%`,
                    top: `${activeCropRect.y}%`,
                    width: `${activeCropRect.width}%`,
                    height: `${activeCropRect.height}%`,
                    touchAction: 'none',
                  }}
                  className="absolute z-[25] border-2 border-dashed border-white cursor-move select-none"
                >
                  {/* 3x3 Dashed Rule-of-Thirds Grid */}
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-0 bottom-0 left-1/3 border-l border-dashed border-white/60" />
                    <div className="absolute top-0 bottom-0 left-2/3 border-l border-dashed border-white/60" />
                    <div className="absolute left-0 right-0 top-1/3 border-t border-dashed border-white/60" />
                    <div className="absolute left-0 right-0 top-2/3 border-t border-dashed border-white/60" />
                  </div>

                  {/* 4 Corner Drag Handles */}
                  <div
                    onPointerDown={(e) => handleCropPointerDown('nw', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute -top-3 -left-3 w-7 h-7 flex items-center justify-center cursor-nwse-resize"
                  >
                    <div className="w-3.5 h-3.5 border-t-[3px] border-l-[3px] border-emerald-400 rounded-tl-sm" />
                  </div>
                  <div
                    onPointerDown={(e) => handleCropPointerDown('ne', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute -top-3 -right-3 w-7 h-7 flex items-center justify-center cursor-nesw-resize"
                  >
                    <div className="w-3.5 h-3.5 border-t-[3px] border-r-[3px] border-emerald-400 rounded-tr-sm" />
                  </div>
                  <div
                    onPointerDown={(e) => handleCropPointerDown('sw', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute -bottom-3 -left-3 w-7 h-7 flex items-center justify-center cursor-nesw-resize"
                  >
                    <div className="w-3.5 h-3.5 border-b-[3px] border-l-[3px] border-emerald-400 rounded-bl-sm" />
                  </div>
                  <div
                    onPointerDown={(e) => handleCropPointerDown('se', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute -bottom-3 -right-3 w-7 h-7 flex items-center justify-center cursor-nwse-resize"
                  >
                    <div className="w-3.5 h-3.5 border-b-[3px] border-r-[3px] border-emerald-400 rounded-br-sm" />
                  </div>

                  {/* 4 Edge Drag Handles */}
                  <div
                    onPointerDown={(e) => handleCropPointerDown('n', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-10 h-5 flex items-center justify-center cursor-ns-resize"
                  >
                    <div className="w-6 h-1 rounded-full bg-white shadow" />
                  </div>
                  <div
                    onPointerDown={(e) => handleCropPointerDown('s', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-10 h-5 flex items-center justify-center cursor-ns-resize"
                  >
                    <div className="w-6 h-1 rounded-full bg-white shadow" />
                  </div>
                  <div
                    onPointerDown={(e) => handleCropPointerDown('w', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute top-1/2 -translate-y-1/2 -left-2.5 w-5 h-10 flex items-center justify-center cursor-ew-resize"
                  >
                    <div className="w-1 h-6 rounded-full bg-white shadow" />
                  </div>
                  <div
                    onPointerDown={(e) => handleCropPointerDown('e', e)}
                    style={{ touchAction: 'none' }}
                    className="absolute top-1/2 -translate-y-1/2 -right-2.5 w-5 h-10 flex items-center justify-center cursor-ew-resize"
                  >
                    <div className="w-1 h-6 rounded-full bg-white shadow" />
                  </div>
                </div>
              </div>
            </div>
          ) : framingLayout === 'split-screen' ? (
            <div className="absolute inset-0 flex flex-col" style={clipTransformStyle}>
              <div className="relative h-1/2 w-full overflow-hidden border-b border-white/15">
                <video
                  ref={videoElementRef}
                  src={effectiveDirectSrc}
                  poster={effectivePoster}
                  playsInline
                  preload="auto"
                  muted={isMuted}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (v.videoWidth > 0 && v.videoHeight > 0) {
                      setNaturalSize({ w: v.videoWidth, h: v.videoHeight });
                    }
                  }}
                  onLoadedData={(e) => handleVideoLoadedData(e.currentTarget)}
                  onSeeked={(e) => handleVideoLoadedData(e.currentTarget)}
                  onPlay={() => {
                    setIsPlaying(true);
                    splitBottomVideoRef.current?.play().catch(() => {});
                  }}
                  onPause={() => {
                    setIsPlaying(false);
                    splitBottomVideoRef.current?.pause();
                  }}
                  onEnded={() => {
                    setIsPlaying(false);
                    splitBottomVideoRef.current?.pause();
                  }}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="relative h-1/2 w-full overflow-hidden">
                <video
                  ref={splitBottomVideoRef}
                  src={effectiveDirectSrc}
                  poster={effectivePoster}
                  playsInline
                  preload="auto"
                  muted
                  className="w-full h-full object-cover object-bottom"
                />
              </div>
            </div>
          ) : (
            /* Cropped-Only Live Playback Preview (Matches Canvas MP4 Export 1:1) */
            <>
              {framingLayout === 'blur-backdrop-center' && canvasBgMode === 'blur' && (
                <video
                  ref={bgVideoElementRef}
                  src={effectiveDirectSrc}
                  poster={effectivePoster}
                  playsInline
                  preload="auto"
                  muted
                  className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 brightness-50 pointer-events-none"
                />
              )}
              <div
                className="relative z-[1] w-full h-full flex items-center justify-center overflow-hidden"
                style={clipTransformStyle}
              >
                <div
                  className="relative overflow-hidden shrink-0"
                  style={{
                    width: `${croppedBox.w}px`,
                    height: `${croppedBox.h}px`,
                  }}
                >
                  <video
                    ref={videoElementRef}
                    src={effectiveDirectSrc}
                    poster={effectivePoster}
                    playsInline
                    preload="auto"
                    muted={isMuted}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (v.videoWidth > 0 && v.videoHeight > 0) {
                        setNaturalSize({ w: v.videoWidth, h: v.videoHeight });
                      }
                    }}
                    onLoadedData={(e) => handleVideoLoadedData(e.currentTarget)}
                    onSeeked={(e) => handleVideoLoadedData(e.currentTarget)}
                    onPlay={() => {
                      setIsPlaying(true);
                      bgVideoElementRef.current?.play().catch(() => {});
                    }}
                    onPause={() => {
                      setIsPlaying(false);
                      bgVideoElementRef.current?.pause();
                    }}
                    onEnded={() => {
                      setIsPlaying(false);
                      bgVideoElementRef.current?.pause();
                    }}
                    style={{
                      position: 'absolute',
                      left: `${-(activeCropRect.x / activeCropRect.width) * croppedBox.w}px`,
                      top: `${-(activeCropRect.y / activeCropRect.height) * croppedBox.h}px`,
                      width: `${(100 / activeCropRect.width) * croppedBox.w}px`,
                      height: `${(100 / activeCropRect.height) * croppedBox.h}px`,
                      maxWidth: 'none',
                      maxHeight: 'none',
                      objectFit: 'fill',
                    }}
                  />
                </div>
              </div>
            </>
          )}

          {pinchBadgeText && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-3 py-1 rounded-full bg-slate-950/90 border border-blue-400/60 text-white text-xs font-extrabold tabular-nums shadow-lg">
              {pinchBadgeText}
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 pointer-events-none z-[2]" />

          {clip.styleRecipe?.cornerBadge?.enabled && (
            <div
              className={`absolute top-3 z-20 pointer-events-none ${
                clip.styleRecipe.cornerBadge.position === 'top-right' ? 'right-3' : 'left-3'
              }`}
            >
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 bg-[#0A192F]/85 backdrop-blur-sm"
                style={{
                  borderLeft: clip.styleRecipe.cornerBadge.hasLeftBracket
                    ? `3px solid ${clip.styleRecipe.cornerBadge.accentColor || '#DC2626'}`
                    : undefined,
                  borderTop: clip.styleRecipe.cornerBadge.hasLeftBracket
                    ? `2px solid ${clip.styleRecipe.cornerBadge.accentColor || '#DC2626'}`
                    : undefined,
                  borderBottom: clip.styleRecipe.cornerBadge.hasLeftBracket
                    ? `2px solid ${clip.styleRecipe.cornerBadge.accentColor || '#DC2626'}`
                    : undefined,
                }}
              >
                <span className="text-[10px] font-black tracking-wider uppercase text-white">
                  {clip.styleRecipe.cornerBadge.text}
                </span>
              </div>
            </div>
          )}

          {motionItems.length > 0 && (
            <div className="absolute inset-0 z-[18] pointer-events-none">
              <Player
                ref={remotionPlayerRef}
                component={ClipMotionComposition}
                inputProps={{ items: motionItems }}
                durationInFrames={Math.max(30, Math.round(totalClipSeconds * 30))}
                fps={30}
                compositionWidth={remotionSize.w}
                compositionHeight={remotionSize.h}
                controls={false}
                autoPlay={false}
                loop={false}
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: 'transparent',
                  pointerEvents: 'none',
                }}
              />
            </div>
          )}

          {currentCaption && (
            <div
              style={{
                top: `${subSpec.subtitleY}%`,
                transform: `translateY(-50%) scale(${(effectiveSubScale / 100).toFixed(3)})`,
                transformOrigin: 'center center',
                touchAction: 'none',
              }}
              onTouchStart={(e) => handleOverlayPinchStart('subtitle', e)}
              onTouchMove={(e) => handleOverlayPinchMove('subtitle', e)}
              onTouchEnd={handleOverlayPinchEnd}
              onTouchCancel={handleOverlayPinchEnd}
              onClick={() => {
                if (Date.now() > justPinchedUntilRef.current) {
                  void handleTogglePlayGesture();
                }
              }}
              className="absolute inset-x-2 z-20 flex flex-col items-center justify-center pointer-events-auto touch-none select-none"
            >
              {renderStyledCaption(
                currentCaption.text,
                currentCaption.start,
                currentCaption.end
              )}
            </div>
          )}

          {clip.styleRecipe?.hasEditorialCard && clip.styleRecipe.editorialCard ? (
            <div className="absolute bottom-3 inset-x-3 z-20 pointer-events-none">
              <div className="relative pt-2.5">
                <span
                  className="absolute top-0 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-extrabold text-white shadow-sm"
                  style={{ backgroundColor: clip.styleRecipe.editorialCard.badgeBgColor || '#991B1B' }}
                >
                  {clip.styleRecipe.editorialCard.channelBadge || '@Insight_Cuan'}
                </span>
                <div
                  className="rounded-xl px-3 pt-3.5 pb-2.5 shadow-xl"
                  style={{
                    backgroundColor: clip.styleRecipe.editorialCard.cardBgColor || '#FFFFFF',
                    color: clip.styleRecipe.editorialCard.textColor || '#0A192F',
                  }}
                >
                  <p className="text-xs font-extrabold leading-snug line-clamp-2">
                    {clip.editorialHeadline || clip.title}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            clip.hook &&
            clip.hook.trim().length > 0 &&
            (!clip.hookDuration || currentTime <= clip.hookDuration) && (
              <div
                style={{
                  transform: `translate(-50%, -50%) scale(${(effectiveHookScale / 100).toFixed(3)})`,
                  transformOrigin: 'center center',
                  touchAction: 'none',
                }}
                onTouchStart={(e) => handleOverlayPinchStart('hook', e)}
                onTouchMove={(e) => handleOverlayPinchMove('hook', e)}
                onTouchEnd={handleOverlayPinchEnd}
                onTouchCancel={handleOverlayPinchEnd}
                onClick={() => {
                  if (Date.now() > justPinchedUntilRef.current) {
                    void handleTogglePlayGesture();
                  }
                }}
                className={`absolute ${
                  clip.hookPosition === 'top' ? 'top-[16%]' : 'top-[76%]'
                } left-1/2 max-w-[88%] w-max z-20 pointer-events-auto touch-none select-none text-center`}
              >
                <div
                  className={
                    clip.hookPosition === 'top' || clip.hookTemplate === 'quote_white'
                      ? 'bg-white/95 text-[#0F172A] font-extrabold text-[11px] px-3.5 py-2.5 rounded-xl shadow-xl border border-slate-200/90 leading-snug line-clamp-3 text-center whitespace-normal break-words overflow-hidden'
                      : 'bg-black/80 text-white font-extrabold text-[11px] px-3.5 py-2.5 rounded-xl shadow-lg border border-white/15 leading-snug line-clamp-3 text-center whitespace-normal break-words overflow-hidden'
                  }
                >
                  {clip.hook}
                </div>
              </div>
            )
          )}

          {isAutoMutedByPolicy && isMuted && (
            <button
              type="button"
              onClick={() => {
                setIsMuted(false);
                setIsAutoMutedByPolicy(false);
                if (videoElementRef.current) videoElementRef.current.muted = false;
              }}
              className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-gray-950 text-[11px] font-extrabold shadow-lg cursor-pointer"
              title="Aktifkan Suara Video"
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Ketuk untuk Suara</span>
            </button>
          )}

          {!isPangkasOpen && (
            <button
              type="button"
              onClick={handleTogglePlayGesture}
              aria-label={isPlaying ? 'Jeda video' : 'Putar video'}
              className={`absolute inset-0 z-10 pointer-events-auto flex items-center justify-center transition-opacity cursor-pointer ${
                isYoutubeMode && !isPlaying
                  ? 'bg-black/35 opacity-100'
                  : 'bg-black/25 opacity-0 group-hover:opacity-100'
              }`}
            >
              <div className="w-14 h-14 rounded-full bg-white text-gray-950 flex items-center justify-center shadow-xl">
                {isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                )}
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Desktop Bottom Transport & Caption Style Bar */}
      <div className="hidden md:flex w-full pt-3 border-t border-slate-800 flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (onExplicitSeek) {
                onExplicitSeek(0);
              } else {
                setCurrentTime(0);
                if (videoElementRef.current) {
                  try {
                    videoElementRef.current.currentTime = Math.max(0, Number(clip.startTime) || 0);
                  } catch {
                    // ignore
                  }
                }
                if (isYoutubeMode) sendYtCommand('seekTo', [Math.max(0, clip.startTime), true]);
              }
            }}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
            title="Ulang dari awal"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTogglePlayGesture}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const nextMuted = !isMuted;
              setIsMuted(nextMuted);
              if (!nextMuted) setIsAutoMutedByPolicy(false);
              if (videoElementRef.current) videoElementRef.current.muted = nextMuted;
            }}
            className={`p-2 rounded-lg border cursor-pointer ${
              isAutoMutedByPolicy && isMuted
                ? 'bg-amber-500/20 border-amber-400 text-amber-300 animate-pulse'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
            title={isMuted ? 'Aktifkan Suara' : 'Bisukan'}
          >
            {isMuted ? (
              <VolumeX className={`w-3.5 h-3.5 ${isAutoMutedByPolicy ? 'text-amber-300' : 'text-rose-400'}`} />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl">
          {(['hormozi', 'neon', 'karaoke', 'minimal'] as CaptionStyleType[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setCaptionStyle(st)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                captionStyle === st
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-slate-300" title="Ukuran Subtitle">
            <span className="font-mono text-[10px]">{effectiveSubScale}%</span>
            <input
              type="range"
              min={40}
              max={250}
              step={2}
              value={effectiveSubScale}
              onChange={(e) => {
                const nextPct = Number(e.target.value);
                setLiveSubScale(nextPct);
                onUpdateClipTransform?.({ subtitleScale: nextPct });
              }}
              className="w-16 accent-emerald-400 cursor-pointer"
            />
          </label>
          <span className="font-mono tabular-nums text-xs font-bold text-slate-300">
            {currentTime.toFixed(1)}s / {totalClipSeconds.toFixed(1)}s
          </span>
        </div>
      </div>

      {/* Mobile Bottom Dock: Edit, Audio, Teks, Subtitle, Latar, Rasio Aspek */}
      <div className="flex md:hidden w-full pt-2 border-t border-slate-800 items-center justify-between gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            setIsPangkasOpen(false);
            setIsAutoReframeOpen(false);
            setMobileDockTab((prev) => (prev === 'edit' ? null : 'edit'));
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-bold shrink-0 cursor-pointer ${
            mobileDockTab === 'edit' || isPangkasOpen || isAutoReframeOpen
              ? 'bg-[#2563EB] text-white'
              : 'text-slate-300 hover:bg-slate-900'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const nextMuted = !isMuted;
            setIsMuted(nextMuted);
            if (!nextMuted) setIsAutoMutedByPolicy(false);
            if (videoElementRef.current) videoElementRef.current.muted = nextMuted;
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-bold shrink-0 cursor-pointer ${
            isMuted ? 'bg-rose-500/20 text-rose-300' : 'text-slate-300 hover:bg-slate-900'
          }`}
        >
          <Music className="w-4 h-4" />
          <span>Audio</span>
        </button>

        <button
          type="button"
          onClick={onOpenCaptionEditor}
          className="flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-bold text-slate-300 hover:bg-slate-900 shrink-0 cursor-pointer"
        >
          <Type className="w-4 h-4" />
          <span>Teks</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsPangkasOpen(false);
            setIsAutoReframeOpen(false);
            setMobileDockTab((prev) => (prev === 'subtitle' ? null : 'subtitle'));
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-bold shrink-0 cursor-pointer ${
            mobileDockTab === 'subtitle' ? 'bg-[#2563EB] text-white' : 'text-slate-300 hover:bg-slate-900'
          }`}
        >
          <MessageSquareText className="w-4 h-4" />
          <span>Subtitle</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsPangkasOpen(false);
            setIsAutoReframeOpen(false);
            setMobileDockTab((prev) => (prev === 'latar' ? null : 'latar'));
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-bold shrink-0 cursor-pointer ${
            mobileDockTab === 'latar' ? 'bg-[#2563EB] text-white' : 'text-slate-300 hover:bg-slate-900'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>Latar</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsPangkasOpen(false);
            setIsAutoReframeOpen(false);
            setMobileDockTab((prev) => (prev === 'rasio' ? null : 'rasio'));
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-bold shrink-0 cursor-pointer ${
            mobileDockTab === 'rasio' ? 'bg-[#2563EB] text-white' : 'text-slate-300 hover:bg-slate-900'
          }`}
        >
          <Maximize2 className="w-4 h-4" />
          <span>Rasio Aspek</span>
        </button>
      </div>
    </div>
  );
};