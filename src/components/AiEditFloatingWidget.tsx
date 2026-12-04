import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Sparkles, X, Send, RotateCcw, Loader2, AlertCircle, GripHorizontal } from 'lucide-react';
import { AspectRatioType, CaptionStyleType, ClipItem, MotionGraphicType } from '../types';
import { normalizePresetName, BUILTIN_SUBTITLE_PRESETS } from '../utils/subtitleStyleMatcher';

export interface VideoAiEditActions {
  setAspectRatio?: string | null;
  enableAutoReframe?: boolean | null;
  setPlaybackSpeed?: number | null;
  setSubtitleTemplate?: string | null;
  setSubtitleHighlightColor?: string | null;
  generateAutoSubtitles?: boolean | null;
  clearSubtitles?: boolean | null;
  addHookOverlay?: {
    text: string;
    template: string;
    durationSeconds: number;
  } | null;
  updateExistingHookText?: string | null;
  addSfx?: {
    type: 'whoosh' | 'pop' | 'ding' | 'impact';
    atSeconds: number;
  } | null;
  trimEndSeconds?: number | null;
  trimRange?: {
    startSeconds: number;
    endSeconds: number;
  } | null;
  matchQuoteToTrim?: string | null;
  setVideoTitle?: string | null;
  autoGenerateSubtitlesForTrim?: boolean | null;
  addMotionGraphic?: {
    type: MotionGraphicType;
    title: string;
    subtitle: string;
    startValue?: string | null;
    endValue?: string | null;
    accentColor: string;
    atSeconds?: number;
    durationSeconds?: number;
  } | null;
}

export interface EditorUndoSnapshot {
  clip: ClipItem;
  aspectRatio: AspectRatioType;
  captionStyle: CaptionStyleType;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  badges?: string[];
  isError?: boolean;
  undoSnapshot?: EditorUndoSnapshot;
  undone?: boolean;
}

interface AiEditFloatingWidgetProps {
  clip: ClipItem;
  aspectRatio: AspectRatioType;
  captionStyle: CaptionStyleType;
  playheadSeconds?: number;
  sourceDurationSeconds?: number;
  onApplySnapshot: (snapshot: EditorUndoSnapshot) => void;
  onApplyAiActions: (actions: VideoAiEditActions) => Promise<string[]> | string[];
}

const PRESET_CHIPS: Array<{ label: string; prompt: string }> = [
  {
    label: '+ Grafik Kenaikan Animasi',
    prompt: 'Tambahkan grafik kenaikan animasi growth-chart dari 300 Rb menjadi 1 Miliar di posisi playhead',
  },
  {
    label: '+ Lower-Third Pembicara',
    prompt: 'Tambahkan lower-third nama pembicara dengan gaya Deep Navy dan Royal Blue di posisi playhead',
  },
  {
    label: '9:16 + Subtitle Kuning',
    prompt: 'Ubah rasio ke 9:16 dan ganti subtitle warna kuning',
  },
  {
    label: 'Buat Hook Pembuka',
    prompt: 'Buat hook judul pembuka yang menarik di awal video',
  },
  {
    label: 'Percepat 1.2x + Whoosh',
    prompt: 'Percepat video 1.2x dan tambah efek suara whoosh di awal',
  },
  {
    label: 'Hapus Subtitle',
    prompt: 'Hapus semua subtitle dari video ini',
  },
];

const DEFAULT_WIDTH = 340;
const DEFAULT_HEIGHT = 380;
const MIN_WIDTH = 300;
const MIN_HEIGHT = 320;
const MAX_WIDTH = 680;
const PILL_WIDTH_EST = 104;
const PILL_HEIGHT_EST = 36;
const VIEWPORT_MARGIN = 8;

type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

function getViewportBounds() {
  if (typeof window === 'undefined') {
    return { vw: 1280, vh: 800, isDesktop: true };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return { vw, vh, isDesktop: vw >= 768 };
}

function getDefaultBottomRightPos(): { x: number; y: number } {
  const { vw, vh, isDesktop } = getViewportBounds();
  const rightMargin = isDesktop ? 16 : 12;
  const bottomMargin = isDesktop ? 16 : 74;
  return {
    x: Math.max(VIEWPORT_MARGIN, vw - PILL_WIDTH_EST - rightMargin),
    y: Math.max(VIEWPORT_MARGIN, vh - PILL_HEIGHT_EST - bottomMargin),
  };
}

function clampToViewport(
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number } {
  const { vw, vh } = getViewportBounds();
  const maxX = Math.max(VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, vh - height - VIEWPORT_MARGIN);
  return {
    x: Math.round(Math.max(VIEWPORT_MARGIN, Math.min(maxX, x))),
    y: Math.round(Math.max(VIEWPORT_MARGIN, Math.min(maxY, y))),
  };
}

export const AiEditFloatingWidget: React.FC<AiEditFloatingWidgetProps> = ({
  clip,
  aspectRatio,
  captionStyle,
  playheadSeconds = 0,
  sourceDurationSeconds,
  onApplySnapshot,
  onApplyAiActions,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [position, setPosition] = useState<{ x: number; y: number }>(() =>
    getDefaultBottomRightPos()
  );
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
  });

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const adjustTextareaHeight = useCallback((el?: HTMLTextAreaElement | null) => {
    const target = el || textareaRef.current;
    if (!target) return;
    target.style.height = 'auto';
    const nextH = Math.min(112, Math.max(32, target.scrollHeight));
    target.style.height = `${nextH}px`;
  }, []);

  useEffect(() => {
    adjustTextareaHeight();
  }, [inputText, isOpen, adjustTextareaHeight]);

  const getExpandedDimensions = useCallback(() => {
    const { vw, vh, isDesktop } = getViewportBounds();
    if (!isDesktop) {
      return {
        width: Math.min(340, Math.round(vw * 0.92)),
        height: Math.min(380, Math.round(vh * 0.62)),
      };
    }
    const maxDesktopH = Math.max(MIN_HEIGHT, Math.round(vh * 0.78));
    return {
      width: Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.min(vw - 16, size.width))),
      height: Math.max(MIN_HEIGHT, Math.min(maxDesktopH, size.height)),
    };
  }, [size.height, size.width]);

  const getActiveClampedPos = useCallback(() => {
    if (isOpen) {
      const dims = getExpandedDimensions();
      return clampToViewport(position.x, position.y, dims.width, dims.height);
    }
    const pillW = triggerRef.current?.offsetWidth || PILL_WIDTH_EST;
    const pillH = triggerRef.current?.offsetHeight || PILL_HEIGHT_EST;
    return clampToViewport(position.x, position.y, pillW, pillH);
  }, [getExpandedDimensions, isOpen, position.x, position.y]);

  useEffect(() => {
    const handleViewportResize = () => {
      const { vh, isDesktop } = getViewportBounds();
      setSize((prev) => {
        if (!isDesktop) return prev;
        const maxH = Math.max(MIN_HEIGHT, Math.round(vh * 0.78));
        return {
          width: Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, prev.width)),
          height: Math.max(MIN_HEIGHT, Math.min(maxH, prev.height)),
        };
      });
      setPosition((prev) => {
        const dims = isOpen
          ? getExpandedDimensions()
          : {
              width: triggerRef.current?.offsetWidth || PILL_WIDTH_EST,
              height: triggerRef.current?.offsetHeight || PILL_HEIGHT_EST,
            };
        return clampToViewport(prev.x, prev.y, dims.width, dims.height);
      });
    };

    window.addEventListener('resize', handleViewportResize);
    return () => window.removeEventListener('resize', handleViewportResize);
  }, [getExpandedDimensions, isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending, isOpen]);

  // Smooth Pointer Drag for Collapsed Pill (< 5px = click, >= 5px = drag)
  const handleTriggerPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = e.currentTarget.getBoundingClientRect();
    const origX = rect.left;
    const origY = rect.top;
    const elW = rect.width || PILL_WIDTH_EST;
    const elH = rect.height || PILL_HEIGHT_EST;
    let moved = false;

    const onMove = (mv: PointerEvent) => {
      const dx = mv.clientX - startX;
      const dy = mv.clientY - startY;
      if (!moved && Math.hypot(dx, dy) >= 5) {
        moved = true;
      }
      if (moved) {
        const nextPos = clampToViewport(origX + dx, origY + dy, elW, elH);
        setPosition(nextPos);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (!moved) {
        setIsOpen(true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Smooth Pointer Drag for Expanded Popover Header
  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('button')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const dims = getExpandedDimensions();
    const currentPos = getActiveClampedPos();
    const origX = currentPos.x;
    const origY = currentPos.y;

    const onMove = (mv: PointerEvent) => {
      const dx = mv.clientX - startX;
      const dy = mv.clientY - startY;
      const nextPos = clampToViewport(origX + dx, origY + dy, dims.width, dims.height);
      setPosition(nextPos);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Desktop Corner Resize Handler (nw, ne, sw, se)
  const handleCornerResizePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    corner: ResizeCorner
  ) => {
    const { vw, vh, isDesktop } = getViewportBounds();
    if (!isDesktop) return;
    e.stopPropagation();
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const startDims = getExpandedDimensions();
    const startPos = getActiveClampedPos();
    const maxAllowedH = Math.max(MIN_HEIGHT, Math.min(Math.round(vh * 0.78), vh - VIEWPORT_MARGIN * 2));
    const maxAllowedW = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, vw - VIEWPORT_MARGIN * 2));

    const onMove = (mv: PointerEvent) => {
      const dx = mv.clientX - startX;
      const dy = mv.clientY - startY;

      let nextW = startDims.width;
      let nextH = startDims.height;
      let nextX = startPos.x;
      let nextY = startPos.y;

      if (corner === 'nw' || corner === 'sw') {
        const rightEdge = startPos.x + startDims.width;
        const proposedW = Math.max(MIN_WIDTH, Math.min(maxAllowedW, startDims.width - dx));
        const clampedLeft = Math.max(VIEWPORT_MARGIN, rightEdge - proposedW);
        nextW = Math.max(MIN_WIDTH, Math.min(maxAllowedW, rightEdge - clampedLeft));
        nextX = rightEdge - nextW;
      } else {
        const maxWidthFromLeft = Math.max(MIN_WIDTH, vw - VIEWPORT_MARGIN - startPos.x);
        nextW = Math.max(MIN_WIDTH, Math.min(Math.min(maxAllowedW, maxWidthFromLeft), startDims.width + dx));
      }

      if (corner === 'nw' || corner === 'ne') {
        const bottomEdge = startPos.y + startDims.height;
        const proposedH = Math.max(MIN_HEIGHT, Math.min(maxAllowedH, startDims.height - dy));
        const clampedTop = Math.max(VIEWPORT_MARGIN, bottomEdge - proposedH);
        nextH = Math.max(MIN_HEIGHT, Math.min(maxAllowedH, bottomEdge - clampedTop));
        nextY = bottomEdge - nextH;
      } else {
        const maxHeightFromTop = Math.max(MIN_HEIGHT, vh - VIEWPORT_MARGIN - startPos.y);
        nextH = Math.max(MIN_HEIGHT, Math.min(Math.min(maxAllowedH, maxHeightFromTop), startDims.height + dy));
      }

      const safePos = clampToViewport(nextX, nextY, nextW, nextH);
      setSize({ width: Math.round(nextW), height: Math.round(nextH) });
      setPosition(safePos);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleSend = async (rawPrompt: string) => {
    const cleanPrompt = rawPrompt.trim();
    if (!cleanPrompt || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: cleanPrompt,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const durationSeconds = Math.max(1.5, Math.round((clip.endTime - clip.startTime || 30) * 10) / 10);
      const resolvedSourceDuration = Math.max(
        durationSeconds,
        Number(sourceDurationSeconds) || Number(clip.sourceDuration) || durationSeconds
      );
      const transcriptSnippet = (clip.captions || [])
        .slice(0, 12)
        .map((c) => c.text)
        .filter(Boolean)
        .join(' ');

      const presetName = normalizePresetName(captionStyle) || 'Mozi Pop';
      const activePresetMeta = BUILTIN_SUBTITLE_PRESETS[presetName] ? presetName : captionStyle;

      const res = await fetch('/api/video-ai-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: cleanPrompt,
          projectState: {
            currentAspectRatio: aspectRatio,
            durationSeconds,
            sourceDurationSeconds: Math.round(resolvedSourceDuration * 10) / 10,
            playheadSeconds: Math.round((Number(playheadSeconds) || 0) * 10) / 10,
            playbackSpeed: 1.0,
            activeSubtitleStyle: activePresetMeta,
            subtitleCount: clip.captions?.length || 0,
            hookCount: clip.hook ? 1 : 0,
            motionGraphicCount: clip.motionGraphics?.length || 0,
            existingHookText: clip.hook || '',
            transcriptSnippet: transcriptSnippet || clip.title,
          },
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.success) {
        let errMsg = (data && data.error) || 'Gagal memproses perintah AI Edit.';
        if (res.status === 429 || data?.code === 'QUOTA_EXCEEDED') {
          errMsg = 'Kuota Gemini API sedang penuh sementara (429). Tunggu beberapa detik lalu coba lagi.';
        } else if (data?.code === 'NO_API_KEY' || /GEMINI_API_KEY|API Key/i.test(errMsg)) {
          errMsg = 'API Key Gemini belum diisi di menu Settings (atau Settings > Secrets server). Tambahkan API Key Gemini agar AI Edit otomatis dapat berjalan.';
        }
        setMessages((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, role: 'ai', text: errMsg, isError: true },
        ]);
        return;
      }

      const preSnapshot: EditorUndoSnapshot = {
        clip: JSON.parse(JSON.stringify(clip)) as ClipItem,
        aspectRatio,
        captionStyle,
      };

      const badges = await onApplyAiActions((data.actions || {}) as VideoAiEditActions);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'ai',
          text: String(data.replyMessage || 'Perintah edit berhasil diterapkan.'),
          badges,
          undoSnapshot: badges.length > 0 ? preSnapshot : undefined,
          undone: false,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'ai',
          text: 'Koneksi ke layanan AI Edit terganggu. Coba beberapa saat lagi.',
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleUndoMessage = (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target || !target.undoSnapshot || target.undone) return;
    onApplySnapshot(target.undoSnapshot);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, undone: true } : m))
    );
  };

  const activePos = getActiveClampedPos();
  const expandedDims = getExpandedDimensions();

  if (!isOpen) {
    return (
      <button
        ref={triggerRef}
        type="button"
        onPointerDown={handleTriggerPointerDown}
        aria-label="Buka AI Edit Otomatis"
        style={{
          left: `${activePos.x}px`,
          top: `${activePos.y}px`,
          touchAction: 'none',
        }}
        className="fixed z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-br from-[#0A192F] to-[#2563EB] text-white text-xs font-bold shadow-xl border border-white/30 hover:brightness-110 transition-shadow cursor-grab active:cursor-grabbing whitespace-nowrap select-none"
      >
        <Sparkles className="w-3.5 h-3.5 text-white shrink-0 pointer-events-none" />
        <span className="pointer-events-none">AI Edit</span>
      </button>
    );
  }

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="AI Edit Otomatis"
      style={{
        left: `${activePos.x}px`,
        top: `${activePos.y}px`,
        width: `${expandedDims.width}px`,
        height: `${expandedDims.height}px`,
        minWidth: '300px',
        minHeight: '320px',
        maxWidth: '680px',
        maxHeight: '78vh',
      }}
      className="fixed max-w-[92vw] max-h-[62vh] md:max-w-[680px] md:max-h-[78vh] rounded-2xl bg-[#E6ECF5]/95 backdrop-blur-md shadow-2xl border border-white/80 z-50 flex flex-col overflow-hidden"
    >
      {/* Desktop Corner Resize Handles */}
      <div
        onPointerDown={(e) => handleCornerResizePointerDown(e, 'nw')}
        title="Ubah ukuran (tarik sudut)"
        className="hidden md:flex items-start justify-start p-1 absolute top-0 left-0 w-4 h-4 z-30 cursor-nwse-resize select-none"
        style={{ touchAction: 'none' }}
      >
        <span className="w-2 h-2 border-t-2 border-l-2 border-white/75 rounded-tl-xs pointer-events-none" />
      </div>
      <div
        onPointerDown={(e) => handleCornerResizePointerDown(e, 'ne')}
        title="Ubah ukuran"
        className="hidden md:block absolute top-0 right-0 w-3.5 h-3.5 z-30 cursor-nesw-resize select-none"
        style={{ touchAction: 'none' }}
      />
      <div
        onPointerDown={(e) => handleCornerResizePointerDown(e, 'sw')}
        title="Ubah ukuran"
        className="hidden md:block absolute bottom-0 left-0 w-3.5 h-3.5 z-30 cursor-nesw-resize select-none"
        style={{ touchAction: 'none' }}
      />
      <div
        onPointerDown={(e) => handleCornerResizePointerDown(e, 'se')}
        title="Ubah ukuran (tarik sudut)"
        className="hidden md:flex items-end justify-end p-1 absolute bottom-0 right-0 w-4 h-4 z-30 cursor-nwse-resize select-none"
        style={{ touchAction: 'none' }}
      >
        <span className="w-2 h-2 border-b-2 border-r-2 border-[#0A192F]/45 rounded-br-xs pointer-events-none" />
      </div>

      {/* Compact Draggable Header */}
      <div
        onPointerDown={handleHeaderPointerDown}
        style={{ touchAction: 'none' }}
        className="flex items-center justify-between gap-2 px-3 py-2.5 bg-gradient-to-r from-[#0A192F] to-[#162B4D] text-white shrink-0 cursor-grab active:cursor-grabbing select-none"
      >
        <span className="text-xs font-extrabold tracking-tight flex items-center gap-1.5 pointer-events-none">
          <GripHorizontal className="w-3.5 h-3.5 text-white/60 shrink-0" />
          <span aria-hidden="true">&#10024;</span>
          <span>AI Edit Otomatis</span>
        </span>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setIsOpen(false)}
          title="Tutup"
          aria-label="Tutup"
          className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Chat Body */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2">
        {messages.length === 0 && !isSending && (
          <div className="self-start max-w-[92%] rounded-xl rounded-tl-sm bg-white/90 border border-slate-200 px-3 py-2 text-xs text-[#0A192F] shadow-sm">
            <p className="font-bold">Ketik instruksi edit video Anda.</p>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Misalnya ubah rasio 9:16, buat hook pembuka, ganti warna subtitle, atau hapus subtitle.
            </p>
          </div>
        )}

        {messages.map((msg) =>
          msg.role === 'user' ? (
            <div
              key={msg.id}
              className="self-end max-w-[85%] rounded-xl rounded-br-sm bg-[#2563EB] text-white px-3 py-2 text-xs font-medium shadow-sm whitespace-pre-wrap break-words"
            >
              {msg.text}
            </div>
          ) : msg.isError ? (
            <div
              key={msg.id}
              className="self-start max-w-[92%] rounded-xl rounded-tl-sm bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 text-xs font-medium flex items-start gap-1.5"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{msg.text}</span>
            </div>
          ) : (
            <div
              key={msg.id}
              className="self-start max-w-[92%] rounded-xl rounded-tl-sm bg-white/95 border border-slate-200 text-[#0A192F] px-3 py-2 text-xs shadow-sm"
            >
              <p className="leading-snug">{msg.text}</p>
              {msg.badges && msg.badges.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {msg.badges.map((badge, bIdx) => (
                    <span
                      key={bIdx}
                      className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] border border-blue-200/70 text-[10px] font-bold"
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              )}
              {msg.undoSnapshot && (
                <button
                  type="button"
                  disabled={msg.undone}
                  onClick={() => handleUndoMessage(msg.id)}
                  className="mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-[#0A192F] hover:text-white disabled:opacity-50 text-[#0A192F] text-[10px] font-bold border border-slate-300/60 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{msg.undone ? 'Sudah Dibatalkan' : 'Batalkan (Undo)'}</span>
                </button>
              )}
            </div>
          )
        )}

        {isSending && (
          <div className="self-start max-w-[90%] rounded-xl rounded-tl-sm bg-white/90 border border-slate-200 px-3 py-2 text-xs text-slate-600 flex items-center gap-1.5 shadow-sm">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
            <span>Menerapkan perintah...</span>
          </div>
        )}
      </div>

      {/* Horizontal Quick-Prompt Chips */}
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 overflow-x-auto border-t border-slate-300/60 bg-white/50 shrink-0">
        {PRESET_CHIPS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={isSending}
            onClick={() => handleSend(preset.prompt)}
            className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full bg-white hover:bg-[#2563EB] hover:text-white border border-[#2563EB]/25 text-[#0A192F] text-[10px] font-semibold transition-colors cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Compact Auto-Expanding Multi-Line Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(inputText);
        }}
        className="flex items-end gap-1.5 px-2.5 py-2 border-t border-slate-300/60 bg-white/75 shrink-0"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={inputText}
          onChange={(e) => {
            setInputText(e.target.value);
            adjustTextareaHeight(e.currentTarget);
          }}
          onKeyDown={(e) => {
            const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
            if (e.key === 'Enter' && !e.shiftKey && isDesktop) {
              e.preventDefault();
              handleSend(inputText);
            }
          }}
          placeholder="Contoh: Ubah 9:16, subtitle kuning, atau tempel catatan klip..."
          className="flex-1 w-full min-w-0 resize-none whitespace-pre-wrap break-words overflow-y-auto leading-snug max-h-[112px] min-h-[32px] bg-white border border-slate-300 focus:border-[#2563EB] rounded-lg px-2.5 py-1.5 text-xs text-[#0A192F] outline-none"
        />
        <button
          type="submit"
          disabled={isSending || !inputText.trim()}
          title="Kirim"
          className="shrink-0 h-8 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-br from-[#0A192F] to-[#2563EB] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-3 h-3" />
          <span>Kirim</span>
        </button>
      </form>
    </div>
  );
};
