import React, { useRef, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  RotateCw, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Sparkles,
  Smartphone
} from 'lucide-react';
import { ManualSubtitleItem } from '../../types';

interface VideoPreviewCanvasProps {
  videoSrc: string;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onVideoTimeUpdate?: (time: number) => void;
  subtitles: ManualSubtitleItem[];
  selectedSubtitleId: string | null;
  onSelectSubtitle: (id: string) => void;
}

export const VideoPreviewCanvas: React.FC<VideoPreviewCanvasProps> = ({
  videoSrc,
  currentTime,
  duration,
  isPlaying,
  onTogglePlay,
  onSeek,
  onVideoTimeUpdate,
  subtitles,
  selectedSubtitleId,
  onSelectSubtitle
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = React.useState(false);
  const [isAutoMutedByPolicy, setIsAutoMutedByPolicy] = React.useState(false);
  const prevParentTimeRef = useRef<number>(currentTime);

  // Guarantee valid playable MP4 stream to avoid broken media icons
  const effectiveVideoSrc = React.useMemo(() => {
    if (!videoSrc) return 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
    if (videoSrc.startsWith('blob:') || videoSrc.includes('.mp4') || videoSrc.includes('sample')) {
      return videoSrc;
    }
    // If it's a YouTube URL or invalid string, fallback to reliable sample MP4
    return 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
  }, [videoSrc]);

  // Only seek <video>.currentTime on explicit manual seek (when paused or large jump > 0.6s)
  useEffect(() => {
    const v = videoRef.current;
    const prev = prevParentTimeRef.current;
    prevParentTimeRef.current = currentTime;
    if (!v) return;
    if (v.paused || Math.abs(currentTime - prev) > 0.6) {
      if (Math.abs(v.currentTime - currentTime) > 0.3) {
        try {
          v.currentTime = currentTime;
        } catch {
          // ignore
        }
      }
    }
  }, [currentTime]);

  const handleDirectTogglePlay = async () => {
    const v = videoRef.current;
    if (!v) {
      onTogglePlay();
      return;
    }
    if (!v.paused && !v.ended) {
      v.pause();
      if (isPlaying) onTogglePlay();
      return;
    }
    try {
      v.muted = isMuted;
      await v.play();
      setIsAutoMutedByPolicy(false);
      if (!isPlaying) onTogglePlay();
    } catch {
      try {
        v.muted = true;
        setIsMuted(true);
        setIsAutoMutedByPolicy(true);
        await v.play();
        if (!isPlaying) onTogglePlay();
      } catch {
        if (isPlaying) onTogglePlay();
      }
    }
  };

  // Sync play/pause triggered by external hotkeys (e.g. Spacebar)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying && v.paused) {
      v.play().catch(() => {
        v.muted = true;
        setIsMuted(true);
        setIsAutoMutedByPolicy(true);
        v.play().catch(() => {});
      });
    } else if (!isPlaying && !v.paused) {
      v.pause();
    }
  }, [isPlaying]);

  const latestTimeRef = useRef<number>(currentTime);
  useEffect(() => {
    latestTimeRef.current = currentTime;
  }, [currentTime]);

  // 60fps requestAnimationFrame loop reading directly from <video>.currentTime while actively playing
  useEffect(() => {
    if (!isPlaying || !onVideoTimeUpdate) return;
    let rafId = 0;
    let lastStamp = performance.now();

    const tick = (now: number) => {
      const video = videoRef.current;
      if (video && !video.paused && !video.seeking && video.readyState >= 2) {
        const live = video.currentTime;
        if (live >= duration) {
          video.currentTime = 0;
          latestTimeRef.current = 0;
          onVideoTimeUpdate(0);
        } else {
          latestTimeRef.current = live;
          onVideoTimeUpdate(live);
        }
        lastStamp = now;
      } else if (!video || video.readyState < 2) {
        const dt = Math.min(0.1, Math.max(0, (now - lastStamp) / 1000));
        lastStamp = now;
        if (dt > 0) {
          const prev = latestTimeRef.current;
          const next = prev + dt >= duration ? 0 : prev + dt;
          latestTimeRef.current = next;
          onVideoTimeUpdate(next);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, duration, onVideoTimeUpdate]);

  // Find active subtitle at current playhead
  const activeSubtitle = subtitles.find(
    (sub) => currentTime >= sub.start && currentTime <= sub.end
  );

  const formatTimecode = (seconds: number) => {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins}:${secs}.${ms}`;
  };

  // Render Subtitle with selected font, stroke, shadow, and animation
  const renderSubtitleText = (sub: ManualSubtitleItem) => {
    const isSelected = selectedSubtitleId === sub.id;

    // Animation classes based on animation type
    let animationClass = '';
    if (sub.animation === 'pop') {
      animationClass = 'animate-in zoom-in-75 duration-150 ease-out';
    } else if (sub.animation === 'fade') {
      animationClass = 'animate-in fade-in duration-300';
    } else if (sub.animation === 'karaoke') {
      animationClass = 'animate-pulse duration-1000';
    }

    // Split text into words for clean single-word kinetic highlight
    const words = sub.text.trim().split(/\s+/).filter(Boolean);
    const subDuration = Math.max(0.1, sub.end - sub.start);
    const progress = Math.max(0, Math.min(1, (currentTime - sub.start) / subDuration));
    const activeWordIndex = words.length > 0
      ? Math.min(words.length - 1, Math.max(0, Math.floor(progress * words.length)))
      : 0;

    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          onSelectSubtitle(sub.id);
        }}
        className={`cursor-pointer transition-all flex flex-wrap justify-center items-center gap-x-[0.28em] gap-y-1 max-w-[84%] mx-auto text-center break-words leading-tight ${animationClass} ${
          isSelected ? 'ring-2 ring-sky-400/80 ring-offset-2 ring-offset-black rounded-lg p-1' : ''
        }`}
        style={{
          fontFamily: sub.fontFamily,
          fontSize: `calc(clamp(15px, 4vw, 21px) * ${Math.max(0.5, Math.min(2.5, (Number(sub.fontSize) || 34) / 34)).toFixed(2)})`,
          color: sub.color,
          WebkitTextStroke: `${Math.max(1, sub.strokeWidth * 0.65)}px ${sub.strokeColor}`,
          paintOrder: 'stroke fill',
          textShadow: sub.shadowBlur > 0 ? `0 4px ${sub.shadowBlur * 2}px rgba(0,0,0,0.9)` : 'none',
          fontWeight: 900,
          textAlign: 'center',
          letterSpacing: '-0.02em',
          textTransform: 'uppercase'
        }}
      >
        {words.map((word, wIdx) => {
          const isHighlight = wIdx === activeWordIndex;
          return (
            <span
              key={wIdx}
              className="inline-block max-w-full break-words transition-transform duration-100"
              style={{
                paintOrder: 'stroke fill',
                color: isHighlight ? (sub.highlightColor || '#FACC15') : sub.color,
                transform: isHighlight && sub.animation === 'karaoke' ? 'scale(1.12)' : 'scale(1)',
                textShadow: isHighlight && sub.animation === 'karaoke'
                  ? '0 0 15px rgba(250,204,21,0.8), 0 4px 10px rgba(0,0,0,0.9)'
                  : undefined
              }}
            >
              {word}{' '}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="h-full bg-white rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden select-none">
      
      {/* Top Header of Preview Panel */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-[#1D4ED8]" />
          <span className="font-bold text-[#0B1F3A] tracking-wide">
            Kanvas Video 9:16 (Vertikal)
          </span>
          <span className="text-[11px] text-slate-500 hidden sm:inline">
            · 1080×1920
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[#0B1F3A] font-mono tabular-nums text-[11px] bg-[#EEF2F7] px-2.5 py-1 rounded-lg font-semibold">
            {formatTimecode(currentTime)} / {formatTimecode(duration)}
          </span>
        </div>
      </div>

      {/* Center 9:16 Video Player Container */}
      <div className="flex-1 flex items-center justify-center p-2 min-h-0 relative bg-[#F8F9FA] rounded-2xl my-3">
        <div className="relative h-full max-h-[380px] sm:max-h-[420px] aspect-[9/16] bg-[#071324] rounded-2xl shadow-lg overflow-hidden flex items-center justify-center group">
          
          {/* Native HTML5 Video with Subclip (Uncropped object-contain) */}
          <video
            ref={videoRef}
            src={effectiveVideoSrc}
            poster="/assets/thumbnails/clip_podcast_studio.jpg"
            playsInline
            preload="auto"
            muted={isMuted}
            onPlay={() => {
              if (!isPlaying) onTogglePlay();
            }}
            onPause={() => {
              if (isPlaying) onTogglePlay();
            }}
            onEnded={() => {
              if (isPlaying) onTogglePlay();
            }}
            onError={(e) => {
              if (e.currentTarget.src !== 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4') {
                e.currentTarget.src = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
                e.currentTarget.play().catch(() => {});
              }
            }}
            className="w-full h-full object-contain pointer-events-none bg-[#071324]"
          />

          {isAutoMutedByPolicy && isMuted && (
            <button
              type="button"
              onClick={() => {
                setIsMuted(false);
                setIsAutoMutedByPolicy(false);
                if (videoRef.current) videoRef.current.muted = false;
              }}
              className="absolute top-2.5 right-2.5 z-30 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-400 text-[#0B1F3A] text-[10px] font-extrabold shadow cursor-pointer"
            >
              <VolumeX className="w-3 h-3" />
              <span>Aktifkan Suara</span>
            </button>
          )}

          {/* Subtitle Overlay Layer */}
          {activeSubtitle && (
            <div 
              className="absolute inset-x-3 pointer-events-auto z-20 flex justify-center"
              style={{
                top: `${activeSubtitle.yOffsetPercent || 54}%`,
                transform: 'translateY(-50%)'
              }}
            >
              {renderSubtitleText(activeSubtitle)}
            </div>
          )}

          {/* Play/Pause Hover Overlay */}
          <button
            type="button"
            onClick={handleDirectTogglePlay}
            className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-pointer"
          >
            <div className="w-14 h-14 rounded-full bg-[#0B1F3A]/95 text-white flex items-center justify-center shadow-xl transform group-hover:scale-105 transition-transform">
              {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-1" />}
            </div>
          </button>

          {/* 9:16 Safe Area Watermark */}
          <div className="absolute top-2.5 left-2.5 pointer-events-none z-10">
            <span className="text-[9px] font-bold uppercase tracking-widest text-white/80 bg-[#0B1F3A]/80 backdrop-blur-md px-2 py-0.5 rounded">
              Safe Zone
            </span>
          </div>

        </div>
      </div>

      {/* Bottom Transport Controls Bar */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
        
        {/* Playback Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 1))}
            className="p-2 rounded-xl bg-[#EEF2F7] hover:bg-slate-200 text-[#0B1F3A] transition-colors cursor-pointer"
            title="Mundur 1 Detik"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleDirectTogglePlay}
            className="px-4 py-2 rounded-xl bg-[#0B1F3A] hover:bg-[#122E56] text-white font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                <span>Putar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSeek(Math.min(duration, currentTime + 1))}
            className="p-2 rounded-xl bg-[#EEF2F7] hover:bg-slate-200 text-[#0B1F3A] transition-colors cursor-pointer"
            title="Maju 1 Detik"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Current Active Subtitle */}
        <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-600 truncate max-w-[220px]">
          {activeSubtitle ? (
            <span className="text-[#1D4ED8] font-semibold truncate">
              &ldquo;{activeSubtitle.text}&rdquo;
            </span>
          ) : (
            <span className="text-slate-400">Tidak ada subtitle aktif</span>
          )}
        </div>

        {/* Audio Toggle */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsMuted(!isMuted)}
            className="p-2 rounded-xl bg-[#EEF2F7] hover:bg-slate-200 text-[#0B1F3A] transition-colors cursor-pointer"
            title={isMuted ? "Bunyikan Suara" : "Bisukan Suara"}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-600" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

      </div>

    </div>
  );
};
