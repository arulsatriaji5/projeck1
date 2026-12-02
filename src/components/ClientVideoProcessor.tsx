import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  Download,
  Sparkles,
  Cpu,
  AlertCircle,
  RefreshCw,
  FileVideo,
  Scissors,
  Crop,
  Type,
} from 'lucide-react';
import { useFFmpeg, VideoBlueprint, FFmpegProcessResult } from '../hooks/useFFmpeg';
import { ReferenceStyleRecipe } from '../types';
import {
  formatSubtitleTextByCase,
  getAspectRatioTailwindClass,
  getFramingLayoutLabel,
  resolveClipSubtitleRenderSpec,
} from '../utils/subtitleStyleMatcher';

interface ClientVideoProcessorProps {
  sourceFile: File | null;
  blueprint: VideoBlueprint | null;
  styleRecipe?: ReferenceStyleRecipe | null;
  onBlueprintChange?: (bp: VideoBlueprint) => void;
  onRequestAnalyze?: () => Promise<void>;
  isAnalyzing?: boolean;
}

export const ClientVideoProcessor: React.FC<ClientVideoProcessorProps> = ({
  sourceFile,
  blueprint: initialBlueprint,
  styleRecipe,
  onBlueprintChange,
  onRequestAnalyze,
  isAnalyzing = false
}) => {
  const {
    isLoading: isFfmpegLoading,
    isProcessing,
    progress,
    statusMessage,
    error: ffmpegError,
    processVideoClip
  } = useFFmpeg();

  const [blueprint, setBlueprint] = useState<VideoBlueprint | null>(initialBlueprint);
  const [processedResult, setProcessedResult] = useState<FFmpegProcessResult | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (initialBlueprint) {
      setBlueprint(initialBlueprint);
      onBlueprintChange?.(initialBlueprint);
    }
  }, [initialBlueprint, onBlueprintChange]);

  useEffect(() => {
    if (sourceFile) {
      const url = URL.createObjectURL(sourceFile);
      setPreviewObjectUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    } else {
      setPreviewObjectUrl(null);
    }
  }, [sourceFile]);

  const effectiveRatio = blueprint?.aspectRatio || styleRecipe?.aspectRatio || '9:16';
  const effectiveFraming = blueprint?.framingLayout || styleRecipe?.framingLayout || 'full-bleed';
  const subSpec = resolveClipSubtitleRenderSpec(styleRecipe);

  const handleTimeUpdate = () => {
    if (!videoRef.current || !blueprint) return;
    const current = videoRef.current.currentTime;
    setCurrentTime(current);

    if (bgVideoRef.current && Math.abs(bgVideoRef.current.currentTime - current) > 0.2) {
      bgVideoRef.current.currentTime = current;
    }

    if (current >= blueprint.end_time) {
      videoRef.current.currentTime = blueprint.start_time;
      if (bgVideoRef.current) bgVideoRef.current.currentTime = blueprint.start_time;
      if (!isPlaying) {
        videoRef.current.pause();
        bgVideoRef.current?.pause();
      }
    }
  };

  const togglePlay = () => {
    if (!videoRef.current || !blueprint) return;
    if (isPlaying) {
      videoRef.current.pause();
      bgVideoRef.current?.pause();
      setIsPlaying(false);
    } else {
      if (videoRef.current.currentTime < blueprint.start_time || videoRef.current.currentTime >= blueprint.end_time) {
        videoRef.current.currentTime = blueprint.start_time;
        if (bgVideoRef.current) bgVideoRef.current.currentTime = blueprint.start_time;
      }
      videoRef.current.play().catch(() => {});
      bgVideoRef.current?.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const activeSubtitle = React.useMemo(() => {
    if (!blueprint || !blueprint.subtitles) return null;
    const relativeTime = Math.max(0, currentTime - blueprint.start_time);
    return blueprint.subtitles.find(sub => relativeTime >= sub.start && relativeTime <= sub.end);
  }, [blueprint, currentTime]);

  const handleRenderVideo = async () => {
    if (!sourceFile || !blueprint) return;
    try {
      const result = await processVideoClip(sourceFile, {
        ...blueprint,
        aspectRatio: effectiveRatio,
        framingLayout: effectiveFraming,
      });
      setProcessedResult(result);
    } catch (err) {
      console.error('Rendering gagal:', err);
    }
  };

  const handleDownload = () => {
    if (!processedResult) return;
    const a = document.createElement('a');
    a.href = processedResult.url;
    a.download = processedResult.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!sourceFile) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center text-slate-500 space-y-3 shadow-sm">
        <FileVideo className="w-10 h-10 text-slate-400 mx-auto" />
        <h4 className="text-base font-bold text-[#0B1F3A]">Belum Ada Berkas Video Sumber</h4>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Silakan unggah video lokal berformat .mp4 di tab atas untuk memulai pemrosesan FFmpeg di memori peramban Anda.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 space-y-6 text-left shadow-sm relative overflow-hidden">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[#EEF2F7] text-[#0B1F3A]">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-[#0B1F3A]">Mesin Rendering FFmpeg.wasm</h3>
              <span className="text-[11px] font-semibold text-emerald-700">
                · Client-Side (Tanpa Server Timeout)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Diproses 100% pada memori browser Anda via WebAssembly — aman &amp; bebas batas timeout Vercel.
            </p>
          </div>
        </div>

        {onRequestAnalyze && (
          <button
            type="button"
            onClick={onRequestAnalyze}
            disabled={isAnalyzing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EEF2F7] hover:bg-[#0B1F3A] text-[#0B1F3A] hover:text-white font-bold text-xs transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Analisis Gemini 2.5 Flash...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Perbarui Blueprint AI</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Panel */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#F8F9FA] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-white shadow-sm text-[#1D4ED8] shrink-0">
                <FileVideo className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0B1F3A] truncate max-w-[220px] sm:max-w-xs">{sourceFile.name}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {(sourceFile.size / (1024 * 1024)).toFixed(1)} MB · Format MP4
                </p>
              </div>
            </div>

            <span className="text-[11px] text-[#0B1F3A] font-mono tabular-nums font-semibold">
              {blueprint ? `${(blueprint.end_time - blueprint.start_time).toFixed(1)}s Klip` : 'Siap'}
            </span>
          </div>

          {blueprint ? (
            <div className="bg-[#F8F9FA] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                <span className="text-xs font-bold text-[#0B1F3A] flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" /> Blueprint Gemini 2.5 Flash
                </span>
                <span className="text-[11px] text-emerald-700 font-bold">
                  Skema Valid
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-white shadow-sm">
                  <p className="text-[10px] text-slate-500 uppercase font-semibold flex items-center justify-center gap-1">
                    <Scissors className="w-3 h-3 text-[#1D4ED8]" /> Titik Potong
                  </p>
                  <p className="text-xs font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">
                    {blueprint.start_time.toFixed(1)}s - {blueprint.end_time.toFixed(1)}s
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-white shadow-sm">
                  <p className="text-[10px] text-slate-500 uppercase font-semibold flex items-center justify-center gap-1">
                    <Crop className="w-3 h-3 text-emerald-600" /> Rasio &amp; Framing
                  </p>
                  <p className="text-xs font-bold text-[#0B1F3A] mt-1 font-mono truncate">
                    {effectiveRatio} ({getFramingLayoutLabel(effectiveFraming)})
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-white shadow-sm">
                  <p className="text-[10px] text-slate-500 uppercase font-semibold flex items-center justify-center gap-1">
                    <Type className="w-3 h-3 text-amber-600" /> Subtitles
                  </p>
                  <p className="text-xs font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">
                    {blueprint.subtitles?.length || 0} Baris
                  </p>
                </div>
              </div>

              {blueprint.subtitles && blueprint.subtitles.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    Pratinjau Garis Waktu Subtitle ({subSpec.presetName || 'Kustom Referensi'}):
                  </p>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1 text-xs">
                    {blueprint.subtitles.map((sub, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl text-[11px] flex items-center justify-between transition-colors ${
                          activeSubtitle?.text === sub.text
                            ? 'bg-[#0B1F3A] text-white'
                            : 'bg-white text-[#0B1F3A] shadow-sm'
                        }`}
                      >
                        <span className="font-medium truncate max-w-[260px] sm:max-w-xs">{sub.text}</span>
                        <span className={`text-[10px] font-mono tabular-nums shrink-0 ${activeSubtitle?.text === sub.text ? 'text-sky-300' : 'text-slate-500'}`}>
                          {sub.start.toFixed(1)}s - {sub.end.toFixed(1)}s
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#F8F9FA] text-xs text-slate-600">
              Menunggu blueprint dari Gemini 2.5 Flash...
            </div>
          )}

          {(isProcessing || isFfmpegLoading) && (
            <div className="p-4 rounded-2xl bg-[#EEF2F7] space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#0B1F3A] font-bold flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                  {statusMessage}
                </span>
                <span className="font-mono tabular-nums text-[#1D4ED8] font-bold">{progress}%</span>
              </div>

              <div className="w-full h-2.5 bg-white rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#0B1F3A] to-[#1D4ED8] transition-all duration-300 rounded-full"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <p className="text-[11px] text-slate-600 leading-relaxed font-mono">
                FFmpeg.wasm sedang merender subclip, memotong frame {effectiveRatio}, dan mengkodekan berkas MP4 langsung pada RAM peramban Anda.
              </p>
            </div>
          )}

          {ffmpegError && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{ffmpegError}</span>
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            {!processedResult ? (
              <button
                type="button"
                onClick={handleRenderVideo}
                disabled={isProcessing || !blueprint}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-[#0B1F3A] hover:bg-[#122E56] text-white font-bold text-sm sm:text-base transition-all duration-200 cursor-pointer shadow-md flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>Mengeksekusi FFmpeg ({progress}%)...</span>
                  </>
                ) : (
                  <>
                    <Scissors className="w-5 h-5" />
                    <span>Render &amp; Unduh Klip (FFmpeg.wasm)</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-[#1D4ED8] hover:bg-[#2563EB] text-white font-bold text-sm sm:text-base transition-all duration-200 cursor-pointer shadow-md flex items-center justify-center gap-2.5"
              >
                <Download className="w-5 h-5" />
                <span>Unduh {processedResult.fileName} (MP4)</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Panel: Dynamic Aspect Ratio Interactive Preview */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className={`relative w-full max-w-[280px] ${getAspectRatioTailwindClass(effectiveRatio)} bg-[#071324] rounded-3xl overflow-hidden shadow-xl flex items-center justify-center group`}>
            {previewObjectUrl && effectiveFraming === 'blur-backdrop-center' ? (
              <>
                <video
                  ref={bgVideoRef}
                  src={previewObjectUrl}
                  playsInline
                  muted
                  className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 brightness-50 pointer-events-none"
                />
                <video
                  ref={videoRef}
                  src={previewObjectUrl}
                  onTimeUpdate={handleTimeUpdate}
                  playsInline
                  className="relative z-[1] w-full h-full object-contain pointer-events-none"
                />
              </>
            ) : previewObjectUrl ? (
              <video
                ref={videoRef}
                src={previewObjectUrl}
                onTimeUpdate={handleTimeUpdate}
                playsInline
                className="w-full h-full object-cover pointer-events-none bg-[#071324]"
              />
            ) : null}

            {activeSubtitle && (
              <div
                style={{ top: `${subSpec.subtitleY}%` }}
                className="absolute -translate-y-1/2 inset-x-3 text-center pointer-events-none z-20"
              >
                <span
                  style={{
                    fontFamily: subSpec.fontFamily,
                    fontWeight: subSpec.fontWeight,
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
                    padding: subSpec.backgroundShape === 'none' ? '2px 4px' : '4px 12px',
                    textShadow: subSpec.hasDropShadow
                      ? '0 2px 8px rgba(0, 0, 0, 0.95)'
                      : undefined,
                    WebkitTextStroke:
                      subSpec.strokeWidth > 0
                        ? `${Math.max(1, subSpec.strokeWidth)}px ${subSpec.strokeColor}`
                        : undefined,
                  }}
                  className="inline-block text-sm"
                >
                  {formatSubtitleTextByCase(
                    activeSubtitle.text,
                    subSpec.textTransform,
                    subSpec.wordsPerCue
                  )}
                </span>
              </div>
            )}

            <div className="absolute top-3 left-3 z-20 pointer-events-none">
              <span className="text-[10px] font-bold text-white/90 bg-[#0B1F3A]/80 backdrop-blur-md px-2 py-0.5 rounded font-mono">
                {effectiveRatio} · {getFramingLayoutLabel(effectiveFraming)}
              </span>
            </div>

            <button
              type="button"
              onClick={togglePlay}
              className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/35 transition-colors z-10 cursor-pointer"
            >
              <div className="w-12 h-12 rounded-full bg-[#0B1F3A]/95 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
              </div>
            </button>
          </div>

          <p className="text-[11px] text-slate-500 mt-2.5 text-center">
            Pratinjau Instan {effectiveRatio} (Klik video untuk memutar segmen klip)
          </p>
        </div>
      </div>
    </div>
  );
};
