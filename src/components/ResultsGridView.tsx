import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Download,
  Pencil,
  ArrowLeft,
  Flame,
  X,
  Volume2,
  VolumeX,
  Sparkles,
} from 'lucide-react';
import { VideoData, ClipItem } from '../types';
import { CLIP_THUMBNAILS, SAMPLE_VIDEO_STREAM } from '../data/sampleData';
import { extractYouTubeVideoId, isDirectPlayableMediaUrl } from '../utils/youtubeTranscript';
import {
  formatSubtitleTextByCase,
  getAspectRatioTailwindClass,
  getFramingLayoutLabel,
  resolveClipFraming,
  resolveClipSubtitleRenderSpec,
} from '../utils/subtitleStyleMatcher';

interface ResultsGridViewProps {
  videoData: VideoData;
  onDownloadClip: (clip: ClipItem) => void;
  onEditManual: (clip: ClipItem) => void;
  onBackToHome: () => void;
  onOpenAnalysis: (clip: ClipItem) => void;
}

function formatSecondsRange(start: number, end: number): string {
  const fmt = (sec: number) => {
    const safe = Math.max(0, Math.round(sec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };
  return `${fmt(start)} - ${fmt(end)}`;
}

export const ResultsGridView: React.FC<ResultsGridViewProps> = ({
  videoData,
  onDownloadClip,
  onEditManual,
  onBackToHome,
  onOpenAnalysis,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'top'>('all');
  const [previewClip, setPreviewClip] = useState<ClipItem | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isYtPreviewPlaying, setIsYtPreviewPlaying] = useState(true);
  const [ytPreviewRelTime, setYtPreviewRelTime] = useState(0);
  const ytPreviewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const ytPreviewRelTimeRef = useRef(0);

  const sendYtModalCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = ytPreviewIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
    } catch {
      // ignore startup cross-origin timing
    }
  }, []);

  useEffect(() => {
    if (!previewClip) return;
    setIsYtPreviewPlaying(true);
    setYtPreviewRelTime(0);
    ytPreviewRelTimeRef.current = 0;
    const clipDur = Math.max(1, previewClip.endTime - previewClip.startTime || 30);

    const handleMessage = (ev: MessageEvent) => {
      if (typeof ev.origin !== 'string' || !ev.origin.includes('youtube')) return;
      try {
        const msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (msg?.event === 'onReady') {
          sendYtModalCommand('unloadModule', ['captions']);
          sendYtModalCommand('unloadModule', ['cc']);
          sendYtModalCommand(isMuted ? 'mute' : 'unMute');
          sendYtModalCommand('playVideo');
          setIsYtPreviewPlaying(true);
        } else if (msg?.event === 'onStateChange' && typeof msg.info === 'number') {
          if (msg.info === 1) setIsYtPreviewPlaying(true);
          else if (msg.info === 2 || msg.info === 0) setIsYtPreviewPlaying(false);
        } else if (msg?.event === 'infoDelivery' && msg?.info) {
          if (typeof msg.info.playerState === 'number') {
            if (msg.info.playerState === 1) setIsYtPreviewPlaying(true);
            else if (msg.info.playerState === 2 || msg.info.playerState === 0) setIsYtPreviewPlaying(false);
          }
          if (typeof msg.info.currentTime === 'number') {
            const rawAbs = msg.info.currentTime;
            if (previewClip.startTime > 2.0 && rawAbs < previewClip.startTime - 0.8) {
              return;
            }
            const rel = rawAbs - previewClip.startTime;
            if (rel >= clipDur - 0.05) {
              ytPreviewRelTimeRef.current = 0;
              setYtPreviewRelTime(0);
              sendYtModalCommand('seekTo', [Math.max(0, previewClip.startTime), true]);
            } else if (rel >= -0.05) {
              const clamped = Math.max(0, Math.min(clipDur, rel));
              ytPreviewRelTimeRef.current = clamped;
              setYtPreviewRelTime(clamped);
            }
          }
        }
      } catch {
        // ignore non-JSON messages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [previewClip, sendYtModalCommand, isMuted]);

  useEffect(() => {
    if (!previewClip || !isYtPreviewPlaying) return;
    let rafId = 0;
    let lastStamp = performance.now();
    let lastPoll = 0;
    const clipDur = Math.max(1, previewClip.endTime - previewClip.startTime || 30);

    const step = (now: number) => {
      if (!lastPoll || now - lastPoll >= 60) {
        lastPoll = now;
        sendYtModalCommand('getCurrentTime');
      }
      const dt = Math.min(0.1, Math.max(0, (now - lastStamp) / 1000));
      lastStamp = now;
      if (dt > 0) {
        const next = ytPreviewRelTimeRef.current + dt;
        const wrapped = next >= clipDur ? 0 : next;
        ytPreviewRelTimeRef.current = wrapped;
        setYtPreviewRelTime(wrapped);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [previewClip, isYtPreviewPlaying, sendYtModalCommand]);

  useEffect(() => {
    if (!previewClip) return;
    sendYtModalCommand(isMuted ? 'mute' : 'unMute');
  }, [isMuted, previewClip, sendYtModalCommand]);

  const handleToggleYtPreviewPlay = () => {
    if (isYtPreviewPlaying) {
      sendYtModalCommand('pauseVideo');
      setIsYtPreviewPlaying(false);
    } else {
      sendYtModalCommand('playVideo');
      setIsYtPreviewPlaying(true);
    }
  };

  const visibleClips = videoData.clips.filter((c) =>
    filterMode === 'top' ? c.viralScore >= 95 : true
  );

  const getClipThumbnail = (clip: ClipItem, index: number) => {
    return clip.thumbnailUrl || CLIP_THUMBNAILS[index % CLIP_THUMBNAILS.length];
  };

  const getClipVideoUrl = (clip: ClipItem) => {
    return clip.mp4Url || clip.videoSrc || SAMPLE_VIDEO_STREAM;
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white px-4 sm:px-8 py-8 pt-20 lg:pt-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Bar Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-800">
          <div className="space-y-1.5 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              title="Kembali"
              aria-label="Kembali"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-gray-800/80 text-gray-300 hover:text-emerald-400 transition-colors cursor-pointer mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white line-clamp-1">
              {videoData.videoTitle}
            </h1>
            <p className="text-xs sm:text-sm text-gray-400">
              {videoData.channelName} ·{' '}
              <span className="font-mono tabular-nums text-emerald-400 font-bold">
                {videoData.clips.length} Klip Dihasilkan
              </span>
            </p>
          </div>

          {/* Filter Switch */}
          <div className="flex items-center gap-2 bg-gray-950 border border-gray-800 p-1 rounded-xl shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === 'all'
                  ? 'bg-gray-800 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Semua ({videoData.clips.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('top')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                filterMode === 'top'
                  ? 'bg-gray-800 text-emerald-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Skor ≥ 95</span>
            </button>
          </div>
        </header>

        {/* Strict 3-4 Column Results Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {visibleClips.map((clip, index) => {
            const thumb = getClipThumbnail(clip, index);
            const timeRange = formatSecondsRange(clip.startTime, clip.endTime);
            const { aspectRatio, framingLayout } = resolveClipFraming(clip);
            const aspectClass = getAspectRatioTailwindClass(aspectRatio);
            const subSpec = resolveClipSubtitleRenderSpec(clip.styleRecipe);
            const firstCapText =
              clip.captions && clip.captions.length > 0
                ? formatSubtitleTextByCase(
                    clip.captions[0].text,
                    subSpec.textTransform,
                    subSpec.wordsPerCue
                  )
                : '';

            return (
              <article
                key={clip.id}
                className="bg-gray-950 border border-gray-800 hover:border-gray-700 rounded-2xl overflow-hidden flex flex-col transition-colors group"
              >
                {/* Dynamic Aspect Ratio Stage + Framing Layout */}
                <div className="w-full bg-black flex items-center justify-center p-2">
                  <div className={`relative ${aspectClass} w-full max-h-[380px] bg-gray-950 rounded-xl overflow-hidden flex items-center justify-center`}>
                    {framingLayout === 'blur-backdrop-center' ? (
                      <>
                        <img
                          src={thumb}
                          alt=""
                          className="absolute inset-0 w-full h-full object-cover blur-lg scale-110 brightness-50"
                        />
                        <img
                          src={thumb}
                          alt={clip.title}
                          className="relative z-[1] w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </>
                    ) : framingLayout === 'split-screen' ? (
                      <div className="w-full h-full flex flex-col">
                        <img
                          src={thumb}
                          alt={clip.title}
                          className="w-full h-1/2 object-cover object-top border-b border-white/15"
                        />
                        <img
                          src={thumb}
                          alt=""
                          className="w-full h-1/2 object-cover object-bottom"
                        />
                      </div>
                    ) : (
                      <img
                        src={thumb}
                        alt={clip.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-black/15 to-black/45 pointer-events-none z-[2]" />

                    {/* Top-Left Large Colored Viral Score */}
                    <button
                      type="button"
                      onClick={() => onOpenAnalysis(clip)}
                      className="absolute top-2.5 left-2.5 z-20 px-2.5 py-1.5 rounded-xl bg-gray-950/90 border border-emerald-500/40 backdrop-blur-xs flex items-baseline gap-1 cursor-pointer hover:border-emerald-400 transition-colors"
                      title="Lihat analisis skor viral AI"
                    >
                      <span className="text-xl font-black font-mono tabular-nums text-emerald-400 leading-none">
                        {clip.viralScore}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-emerald-300/80">
                        Skor
                      </span>
                    </button>

                    {/* Top-Right Ratio & Duration Badges */}
                    <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1">
                      <span className="px-1.5 py-1 rounded-lg bg-gray-950/85 border border-gray-800 text-[10px] font-mono tabular-nums text-emerald-300 font-bold">
                        {aspectRatio}
                      </span>
                      <span className="px-2 py-1 rounded-lg bg-gray-950/85 border border-gray-800 text-[11px] font-mono tabular-nums text-gray-200 font-semibold">
                        {clip.duration}
                      </span>
                    </div>

                    {/* Prominent Clickable Play Overlay in Absolute Center */}
                    <button
                      type="button"
                      onClick={() => setPreviewClip(clip)}
                      aria-label={`Putar pratinjau ${clip.title}`}
                      className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-white/95 hover:bg-emerald-400 text-gray-950 flex items-center justify-center shadow-2xl transition-all group-hover:scale-110">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </button>

                    {/* Bottom Subtitle Preview Hint */}
                    {firstCapText && (
                      <div
                        style={{ top: `${Math.min(78, subSpec.subtitleY)}%` }}
                        className="absolute -translate-y-1/2 inset-x-2 z-10 flex justify-center pointer-events-none"
                      >
                        <span
                          style={{
                            fontFamily: subSpec.fontFamily,
                            fontWeight: subSpec.fontWeight,
                            fontSize: 'clamp(12px, 3.3vw, 16px)',
                            color: subSpec.primaryTextColor,
                            backgroundColor:
                              subSpec.backgroundShape === 'none'
                                ? 'transparent'
                                : subSpec.backgroundColor,
                            borderRadius:
                              subSpec.backgroundShape === 'pill'
                                ? '9999px'
                                : subSpec.backgroundShape === 'box'
                                ? '8px'
                                : undefined,
                            padding:
                              subSpec.backgroundShape === 'none' ? '2px 4px' : '4px 10px',
                            textShadow: subSpec.hasDropShadow
                              ? '0 2px 6px rgba(0,0,0,0.95)'
                              : undefined,
                            WebkitTextStroke:
                              subSpec.strokeWidth > 0
                                ? `1px ${subSpec.strokeColor}`
                                : undefined,
                            paintOrder: 'stroke fill',
                          }}
                          className="inline-block max-w-[84%] mx-auto text-center break-words leading-snug whitespace-normal"
                        >
                          {firstCapText}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Bottom Section */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-white line-clamp-2 leading-snug">
                      {clip.title}
                    </h2>
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <p className="text-xs font-mono tabular-nums text-gray-400">
                        {timeRange}
                      </p>
                      <span className="text-[10px] font-semibold text-gray-400 truncate">
                        {getFramingLayoutLabel(framingLayout)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAnalysis(clip)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Analisis</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDownloadClip(clip)}
                        className="p-2 rounded-lg bg-gray-900 hover:bg-emerald-500 text-gray-200 hover:text-gray-950 border border-gray-800 transition-colors cursor-pointer"
                        title="Unduh Video MP4"
                        aria-label="Unduh Video MP4"
                      >
                        <Download className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditManual(clip)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-white border border-gray-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        title="Edit Klip"
                      >
                        <Pencil className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Playable Video Preview Modal */}
      {previewClip && (() => {
        const { aspectRatio: modalRatio, framingLayout: modalFraming } = resolveClipFraming(previewClip);
        const modalAspectClass = getAspectRatioTailwindClass(modalRatio);
        return (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-gray-950 border border-gray-800 rounded-2xl p-4 space-y-4 shadow-2xl relative">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono tabular-nums font-bold text-emerald-400">
                      Skor {previewClip.viralScore}
                    </span>
                    <span className="text-xs text-gray-500">·</span>
                    <span className="text-xs font-mono tabular-nums text-emerald-300">
                      {modalRatio}
                    </span>
                    <span className="text-xs text-gray-500">·</span>
                    <span className="text-xs font-mono tabular-nums text-gray-400">
                      {previewClip.duration}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white line-clamp-1 mt-0.5">
                    {previewClip.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                    className="p-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-gray-300 cursor-pointer"
                    title={isMuted ? 'Aktifkan suara' : 'Bisukan'}
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewClip(null)}
                    className="p-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-gray-300 hover:text-white cursor-pointer"
                    aria-label="Tutup pratinjau"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="w-full flex items-center justify-center bg-black rounded-xl overflow-hidden">
                <div className={`relative w-full ${modalAspectClass} max-h-[520px] bg-black overflow-hidden flex items-center justify-center`}>
                  {(() => {
                    const directUrl = previewClip.mp4Url || previewClip.videoSrc || '';
                    const hasDirect = isDirectPlayableMediaUrl(directUrl);
                    const ytId = !hasDirect
                      ? extractYouTubeVideoId(previewClip.youtubeVideoId || videoData.videoId || previewClip.thumbnailUrl || '')
                      : null;
                    if (ytId) {
                      const modalSubSpec = resolveClipSubtitleRenderSpec(previewClip.styleRecipe);
                      const activeModalCap =
                        (previewClip.captions || []).find(
                          (cap) => ytPreviewRelTime >= cap.start - 0.04 && ytPreviewRelTime <= cap.end + 0.04
                        ) || previewClip.captions?.[0];
                      const activeModalSubText = activeModalCap
                        ? formatSubtitleTextByCase(
                            activeModalCap.text,
                            modalSubSpec.textTransform,
                            modalSubSpec.wordsPerCue
                          )
                        : '';
                      return (
                        <div className="relative w-full h-full overflow-hidden bg-black group">
                          <iframe
                            ref={ytPreviewIframeRef}
                            onLoad={() => {
                              try {
                                ytPreviewIframeRef.current?.contentWindow?.postMessage(
                                  JSON.stringify({ event: 'listening', id: 'clipa-modal-yt' }),
                                  '*'
                                );
                                sendYtModalCommand('unloadModule', ['captions']);
                                sendYtModalCommand('unloadModule', ['cc']);
                              } catch {
                                // ignore
                              }
                            }}
                            src={`https://www.youtube.com/embed/${ytId}?start=${Math.max(0, Math.floor(previewClip.startTime))}&end=${Math.max(Math.floor(previewClip.startTime) + 1, Math.ceil(previewClip.endTime))}&autoplay=1&mute=${isMuted ? 1 : 0}&rel=0&modestbranding=1&iv_load_policy=3&controls=0&disablekb=1&fs=0&playsinline=1&cc_load_policy=0&enablejsapi=1`}
                            title={previewClip.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            className={`w-full h-full border-0 pointer-events-none ${
                              modalFraming === 'blur-backdrop-center'
                                ? 'scale-100'
                                : modalRatio === '9:16'
                                ? 'scale-[1.85]'
                                : modalRatio === '4:5' || modalRatio === '3:4'
                                ? 'scale-[1.55]'
                                : modalRatio === '1:1'
                                ? 'scale-[1.35]'
                                : 'scale-100'
                            }`}
                          />
                          {activeModalSubText && (
                            <div
                              style={{ top: `${Math.min(78, modalSubSpec.subtitleY)}%` }}
                              className="absolute -translate-y-1/2 inset-x-2 z-[8] flex justify-center pointer-events-none"
                            >
                              <span
                                style={{
                                  fontFamily: modalSubSpec.fontFamily,
                                  fontWeight: modalSubSpec.fontWeight,
                                  fontSize: 'clamp(13px, 3.6vw, 17px)',
                                  color: modalSubSpec.primaryTextColor,
                                  backgroundColor:
                                    modalSubSpec.backgroundShape === 'none'
                                      ? 'transparent'
                                      : modalSubSpec.backgroundColor,
                                  borderRadius:
                                    modalSubSpec.backgroundShape === 'pill'
                                      ? '9999px'
                                      : modalSubSpec.backgroundShape === 'box'
                                      ? '8px'
                                      : undefined,
                                  padding:
                                    modalSubSpec.backgroundShape === 'none' ? '2px 4px' : '4px 12px',
                                  textShadow: modalSubSpec.hasDropShadow
                                    ? '0 2px 6px rgba(0,0,0,0.95)'
                                    : undefined,
                                  WebkitTextStroke:
                                    modalSubSpec.strokeWidth > 0
                                      ? `1px ${modalSubSpec.strokeColor}`
                                      : undefined,
                                  paintOrder: 'stroke fill',
                                }}
                                className="inline-block max-w-[92%] mx-auto text-center leading-snug whitespace-nowrap overflow-hidden text-ellipsis"
                              >
                                {activeModalSubText}
                              </span>
                            </div>
                          )}
                          {/* Non-intrusive Pause/Hover Shield: blocks YouTube "More videos" shelf & toggles YT Player API */}
                          <button
                            type="button"
                            onClick={handleToggleYtPreviewPlay}
                            aria-label={isYtPreviewPlaying ? 'Jeda pratinjau' : 'Putar pratinjau'}
                            className={`absolute inset-0 z-10 pointer-events-auto flex items-center justify-center transition-opacity cursor-pointer ${
                              !isYtPreviewPlaying
                                ? 'bg-black/40 opacity-100'
                                : 'bg-black/20 opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            <div className="w-12 h-12 rounded-full bg-white/95 text-gray-950 flex items-center justify-center shadow-xl">
                              {isYtPreviewPlaying ? (
                                <Pause className="w-5 h-5 fill-current" />
                              ) : (
                                <Play className="w-5 h-5 fill-current ml-0.5" />
                              )}
                            </div>
                          </button>
                        </div>
                      );
                    }
                    if (modalFraming === 'blur-backdrop-center') {
                      return (
                        <>
                          <video
                            src={getClipVideoUrl(previewClip)}
                            poster={previewClip.thumbnailUrl || CLIP_THUMBNAILS[0]}
                            playsInline
                            autoPlay
                            muted
                            loop
                            className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 brightness-50"
                          />
                          <video
                            src={getClipVideoUrl(previewClip)}
                            poster={previewClip.thumbnailUrl || CLIP_THUMBNAILS[0]}
                            playsInline
                            autoPlay
                            controls
                            muted={isMuted}
                            className="relative z-[1] w-full h-full object-contain"
                          />
                        </>
                      );
                    }
                    return (
                      <video
                        src={getClipVideoUrl(previewClip)}
                        poster={previewClip.thumbnailUrl || CLIP_THUMBNAILS[0]}
                        playsInline
                        autoPlay
                        controls
                        muted={isMuted}
                        className="w-full h-full object-cover"
                      />
                    );
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onDownloadClip(previewClip)}
                  className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh MP4</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewClip;
                    setPreviewClip(null);
                    onEditManual(target);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-gray-900 hover:bg-gray-800 border border-gray-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-4 h-4 text-emerald-400" />
                  <span>Edit Klip</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
