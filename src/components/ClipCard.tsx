import React, { useState } from 'react';
import { ClipItem } from '../types';
import { Flame, Play, Pause, Clock, Sparkles, Check, Volume2, ZoomIn } from 'lucide-react';
import { extractYouTubeVideoId, isDirectPlayableMediaUrl } from '../utils/youtubeTranscript';
import {
  formatSubtitleTextByCase,
  getAspectRatioTailwindClass,
  resolveClipFraming,
  resolveClipSubtitleRenderSpec,
} from '../utils/subtitleStyleMatcher';

interface ClipCardProps {
  clip: ClipItem;
  isSelected: boolean;
  onSelect: (clip: ClipItem) => void;
  onOpenAnalysis: (clip: ClipItem) => void;
}

export const ClipCard: React.FC<ClipCardProps> = ({
  clip,
  isSelected,
  onSelect,
  onOpenAnalysis,
}) => {
  const [isInlineYtPlaying, setIsInlineYtPlaying] = useState(false);
  const recipe = clip.styleRecipe;
  const { aspectRatio, framingLayout } = resolveClipFraming(clip);
  const aspectClass = getAspectRatioTailwindClass(aspectRatio);
  const subSpec = resolveClipSubtitleRenderSpec(recipe);

  const rawFirstCaption = clip.captions?.[0]?.text || clip.hook || clip.title;
  const formattedSubtitle = formatSubtitleTextByCase(
    rawFirstCaption,
    subSpec.textTransform,
    subSpec.wordsPerCue
  );

  const editorialHeadline = clip.editorialHeadline || clip.title;
  const editorialHighlight =
    clip.editorialHighlightWord || editorialHeadline.split(' ').slice(-2).join(' ');

  const hasDirectMp4 =
    isDirectPlayableMediaUrl(clip.mp4Url) || isDirectPlayableMediaUrl(clip.videoSrc);
  const ytVideoId =
    !hasDirectMp4
      ? extractYouTubeVideoId(clip.youtubeVideoId || clip.thumbnailUrl || '')
      : null;

  const renderEditorialHeadline = (
    headline: string,
    highlight: string,
    highlightColor: string
  ) => {
    if (!highlight) return headline;
    const idx = headline.toLowerCase().indexOf(highlight.toLowerCase());
    if (idx === -1) return headline;
    const before = headline.slice(0, idx);
    const match = headline.slice(idx, idx + highlight.length);
    const after = headline.slice(idx + highlight.length);
    return (
      <>
        {before}
        <span style={{ color: highlightColor }} className="font-black">
          {match}
        </span>
        {after}
      </>
    );
  };

  return (
    <article
      onClick={() => onSelect(clip)}
      className={`group rounded-2xl p-4 transition-all cursor-pointer bg-[#E6ECF5] text-[#0A192F] ${
        isSelected
          ? 'shadow-[inset_5px_5px_10px_#c5d0e0,inset_-5px_-5px_10px_#ffffff] ring-2 ring-[#2563EB]'
          : 'shadow-[7px_7px_14px_#c5d0e0,-7px_-7px_14px_#ffffff] hover:shadow-[9px_9px_18px_#bcc8dc,-9px_-9px_18px_#ffffff]'
      }`}
    >
      {/* Pratinjau Visual sesuai Rasio Aspek & Framing Layout Referensi */}
      <div className={`relative w-full ${aspectClass} max-h-[340px] mx-auto rounded-xl overflow-hidden bg-[#0A192F] mb-3 shadow-inner`}>
        {isInlineYtPlaying && ytVideoId ? (
          <div className="absolute inset-0 overflow-hidden bg-black">
            <iframe
              onLoad={(e) => {
                try {
                  const win = e.currentTarget.contentWindow;
                  if (!win) return;
                  win.postMessage(JSON.stringify({ event: 'listening', id: `clipcard-yt-${clip.id}` }), '*');
                  win.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: ['captions'] }), '*');
                  win.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: ['cc'] }), '*');
                } catch {
                  // ignore startup timing
                }
              }}
              src={`https://www.youtube.com/embed/${encodeURIComponent(ytVideoId)}?start=${Math.max(0, Math.floor(clip.startTime))}&end=${Math.max(Math.floor(clip.startTime) + 1, Math.ceil(clip.endTime))}&autoplay=1&mute=1&rel=0&modestbranding=1&iv_load_policy=3&controls=0&disablekb=1&fs=0&playsinline=1&cc_load_policy=0&enablejsapi=1`}
              title={clip.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              className={`w-full h-full border-0 pointer-events-none ${
                framingLayout === 'blur-backdrop-center'
                  ? 'scale-100'
                  : aspectRatio === '9:16' || aspectRatio === '3:4'
                  ? 'scale-[1.85]'
                  : 'scale-[1.15]'
              }`}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsInlineYtPlaying(false);
              }}
              aria-label="Jeda pratinjau YouTube"
              className="absolute inset-0 z-10 pointer-events-auto bg-transparent cursor-pointer"
            />
          </div>
        ) : clip.thumbnailUrl ? (
          framingLayout === 'blur-backdrop-center' ? (
            <>
              <img
                src={clip.thumbnailUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover scale-125 blur-md brightness-50"
              />
              <img
                src={clip.thumbnailUrl}
                alt={clip.title}
                className="relative z-10 w-full h-full object-contain"
              />
            </>
          ) : framingLayout === 'split-screen' ? (
            <div className="absolute inset-0 flex flex-col">
              <img
                src={clip.thumbnailUrl}
                alt={clip.title}
                className="w-full h-1/2 object-cover object-top border-b border-white/15"
              />
              <img
                src={clip.thumbnailUrl}
                alt=""
                aria-hidden="true"
                className="w-full h-1/2 object-cover object-bottom brightness-90"
              />
            </div>
          ) : (
            <img
              src={clip.thumbnailUrl}
              alt={clip.title}
              className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
            />
          )
        ) : null}

        {/* Tombol Putar Cepat Pratinjau YouTube */}
        {ytVideoId && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsInlineYtPlaying((prev) => !prev);
            }}
            aria-label={isInlineYtPlaying ? 'Hentikan pratinjau YouTube' : 'Putar pratinjau YouTube'}
            title={isInlineYtPlaying ? 'Jeda pratinjau YouTube' : 'Putar pratinjau YouTube'}
            className="absolute top-2.5 right-2.5 z-30 w-7 h-7 rounded-full bg-[#2563EB]/90 hover:bg-[#1D4ED8] text-white flex items-center justify-center shadow-md transition-transform hover:scale-105 cursor-pointer"
          >
            {isInlineYtPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>
        )}

        {/* 1. Lencana Sudut (cornerBadge) */}
        {recipe?.cornerBadge?.enabled && (
          <div
            className={`absolute top-2.5 z-20 ${
              recipe.cornerBadge.position === 'top-right' ? 'right-11' : 'left-2.5'
            }`}
          >
            <div
              className="flex items-center gap-1.5 px-2 py-0.5 bg-[#0A192F]/80 backdrop-blur-sm"
              style={{
                borderLeft: recipe.cornerBadge.hasLeftBracket
                  ? `3px solid ${recipe.cornerBadge.accentColor || '#DC2626'}`
                  : undefined,
                borderTop: recipe.cornerBadge.hasLeftBracket
                  ? `2px solid ${recipe.cornerBadge.accentColor || '#DC2626'}`
                  : undefined,
                borderBottom: recipe.cornerBadge.hasLeftBracket
                  ? `2px solid ${recipe.cornerBadge.accentColor || '#DC2626'}`
                  : undefined,
              }}
            >
              <span className="text-[9px] font-black tracking-wider uppercase text-white">
                {recipe.cornerBadge.text}
              </span>
            </div>
          </div>
        )}

        {/* 2. Subtitle Presisi Sesuai Preset / Resep Referensi */}
        <div
          className="absolute inset-x-2 z-20 flex justify-center pointer-events-none -translate-y-1/2"
          style={{
            top: `${recipe?.hasEditorialCard ? Math.min(subSpec.subtitleY, 64) : subSpec.subtitleY}%`,
          }}
        >
          <span
            className="inline-block max-w-[84%] mx-auto text-center break-words leading-snug whitespace-normal tracking-wide line-clamp-2"
            style={{
              fontFamily: subSpec.fontFamily,
              fontWeight: subSpec.fontWeight,
              fontSize: 'clamp(12px, 3.3vw, 16px)',
              color: subSpec.primaryTextColor,
              opacity: 1,
              backgroundColor:
                subSpec.backgroundShape !== 'none' ? subSpec.backgroundColor : 'transparent',
              padding: subSpec.backgroundShape !== 'none' ? '3px 9px' : '0px',
              borderRadius:
                subSpec.backgroundShape === 'pill'
                  ? '9999px'
                  : subSpec.backgroundShape === 'box'
                  ? '6px'
                  : '0px',
              WebkitTextStroke:
                subSpec.strokeWidth > 0
                  ? `${Math.max(0.6, Math.min(2, subSpec.strokeWidth * 0.45))}px ${subSpec.strokeColor}`
                  : undefined,
              paintOrder: 'stroke fill',
              textShadow: subSpec.hasDropShadow
                ? '0 2px 4px rgba(0,0,0,0.95), 0 0 2px #000000'
                : undefined,
            }}
          >
            {formattedSubtitle}
          </span>
        </div>

        {/* 3. Kartu Judul Editorial Bawah 2-Warna */}
        {recipe?.hasEditorialCard && recipe.editorialCard && (
          <div className="absolute bottom-2.5 inset-x-2.5 z-20 pointer-events-none">
            <div className="relative pt-2.5">
              <span
                className="absolute top-0 left-2 px-2 py-0.5 rounded-md text-[9px] font-extrabold text-white shadow-sm"
                style={{ backgroundColor: recipe.editorialCard.badgeBgColor || '#991B1B' }}
              >
                {recipe.editorialCard.channelBadge || '@Insight_Cuan'}
              </span>

              <div
                className="rounded-lg px-2.5 pt-3 pb-2 shadow-lg"
                style={{
                  backgroundColor: recipe.editorialCard.cardBgColor || '#FFFFFF',
                  color: recipe.editorialCard.textColor || '#0A192F',
                }}
              >
                <p className="text-[10px] font-extrabold leading-snug line-clamp-2">
                  {renderEditorialHeadline(
                    editorialHeadline,
                    editorialHighlight,
                    recipe.editorialCard.highlightColor || '#DC2626'
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Metadata & Viral Score */}
      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-[#2563EB] truncate">{clip.category}</span>
          <span className="px-1.5 py-0.5 rounded bg-[#0A192F] text-white text-[10px] font-mono font-bold shrink-0">
            {aspectRatio}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenAnalysis(clip);
          }}
          className="flex items-center gap-1 text-xs font-extrabold text-[#0A192F] hover:text-[#2563EB] cursor-pointer font-mono tabular-nums shrink-0"
          title="Klik untuk lihat Analisis Virality AI"
        >
          <Flame className="w-3.5 h-3.5 text-amber-500 fill-current" />
          <span>{clip.viralScore}/100</span>
        </button>
      </div>

      <h4 className="text-sm font-extrabold text-[#0A192F] group-hover:text-[#2563EB] transition-colors line-clamp-2 leading-snug">
        {clip.title}
      </h4>

      <p className="mt-2 text-xs text-slate-600 italic line-clamp-2 bg-[#E6ECF5] shadow-[inset_3px_3px_6px_#c5d0e0,inset_-3px_-3px_6px_#ffffff] p-2.5 rounded-xl leading-relaxed">
        &ldquo;{clip.hook}&rdquo;
      </p>

      {/* Indikator SFX & Transisi Kondisional */}
      {(clip.applySfx || clip.applyZoomTransitions) && (
        <div className="mt-2 flex items-center gap-1.5">
          {clip.applySfx && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#2563EB]/15 text-[#2563EB]">
              <Volume2 className="w-3 h-3" /> SFX
            </span>
          )}
          {clip.applyZoomTransitions && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#0A192F]/10 text-[#0A192F]">
              <ZoomIn className="w-3 h-3" /> Zoom
            </span>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-xs text-slate-600 pt-2.5 border-t border-slate-300/70">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>{clip.duration}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenAnalysis(clip);
            }}
            className="p-1.5 rounded-lg text-slate-600 hover:text-[#2563EB] bg-[#E6ECF5] shadow-[3px_3px_6px_#c5d0e0,-3px_-3px_6px_#ffffff] transition-colors cursor-pointer"
            title="Analisis AI"
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>

          <span
            className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap ${
              isSelected
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#0A192F] text-white'
            }`}
          >
            {isSelected ? (
              <>
                <Check className="w-3 h-3" /> Aktif
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" /> Putar
              </>
            )}
          </span>
        </div>
      </div>
    </article>
  );
};