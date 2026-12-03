export type AspectRatioType = '9:16' | '16:9' | '1:1' | '4:5' | '3:4' | '4:3' | '5:8' | '2:1' | '2.35:1' | '1.85:1';

export type FramingLayoutType = 'full-bleed' | 'blur-backdrop-center' | 'split-screen';

export type CaptionStyleType = 'hormozi' | 'neon' | 'karaoke' | 'minimal' | 'cyberpunk';

export interface CaptionItem {
  id: string;
  start: number;
  end: number;
  text: string;
  highlight?: string;
  highlightWord?: string;
  emoji?: string;
}

export interface TranscriptWord {
  word: string;
  start: number;
  end: number;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
  words: TranscriptWord[];
}

export interface CornerBadgeConfig {
  enabled: boolean;
  text: string; // mis. "KODE: AJAIBKLIP"
  position: 'top-left' | 'top-right';
  accentColor: string; // mis. "#DC2626" untuk garis siku merah
  hasLeftBracket: boolean;
}

export interface EditorialCardConfig {
  channelBadge: string; // mis. "@Insight_Cuan"
  badgeBgColor: string; // mis. "#991B1B" (merah tua)
  cardBgColor: string; // mis. "#FFFFFF"
  textColor: string; // mis. "#0A192F" / "#111827"
  highlightColor: string; // mis. "#DC2626"
}

export interface ReferenceStyleRecipe {
  // Framing & Aspect Ratio terdeteksi dari video referensi
  aspectRatio?: AspectRatioType;
  framingLayout?: FramingLayoutType;
  sourceWidth?: number;
  sourceHeight?: number;

  // Overlay & Lencana
  cornerBadge: CornerBadgeConfig;
  hasEditorialCard: boolean;
  editorialCard?: EditorialCardConfig;

  // Anatomi Subtitle Lengkap (Preset Bawaan atau Gaya Kustom 1:1)
  matchesExistingPreset?: string | null;
  subtitleMode: 'single-word' | 'multi-word';
  wordsPerCue?: number;
  fontFamily?: string;
  fontWeight?: number;
  textTransform?: 'uppercase' | 'capitalize' | 'none';
  subtitleColor: string;
  primaryTextColor?: string;
  highlightWordColor?: string;
  subtitleStrokeColor: string;
  strokeColor?: string;
  strokeWidth?: number;
  hasDropShadow?: boolean;
  backgroundShape?: 'none' | 'pill' | 'box';
  backgroundColor?: string;
  animationStyle?: 'pop' | 'slide-up' | 'fade' | 'karaoke' | 'none';
  subtitleY?: number;

  // Audio & Transisi Kondisional
  hasSfx: boolean; // true HANYA jika audio referensi memakai whoosh/pop/riser
  hasZoomTransitions: boolean; // true HANYA jika video referensi memakai zoom/punch-in
  detectedSfxNotes?: string;
}

export type MotionGraphicType = 'growth-chart' | 'lower-third' | 'callout-card' | 'counter-badge';

export interface MotionGraphicItem {
  id: string;
  type: MotionGraphicType;
  title: string;
  subtitle: string;
  startValue?: string;
  endValue?: string;
  accentColor: string;
  startTime: number;
  duration: number;
}

export interface ClipItem {
  id: string;
  title: string;
  hook: string;
  startTime: number;
  endTime: number;
  duration: string;
  viralScore: number;
  scoreReason: string;
  aspectRatio: AspectRatioType;
  framingLayout?: FramingLayoutType;
  category: string;
  captions: CaptionItem[];
  viewsEstimate?: string;
  engagementRating?: 'Extremely High' | 'Very High' | 'High' | 'Moderate';
  videoSrc?: string;
  mp4Url?: string;
  thumbnailUrl?: string;
  youtubeVideoId?: string;
  sourceMode?: 'local' | 'youtube';
  // Replikasi Gaya Referensi & Audio Kondisional
  styleRecipe?: ReferenceStyleRecipe;
  editorialHeadline?: string;
  editorialHighlightWord?: string;
  applySfx?: boolean;
  applyZoomTransitions?: boolean;
  motionGraphics?: MotionGraphicItem[];
  sourceDuration?: number;
  hookPosition?: 'top' | 'bottom';
  hookDuration?: number;
  hookTemplate?: string;
}

export interface VideoData {
  videoId: string;
  videoTitle: string;
  channelName: string;
  totalDuration: string;
  thumbnailUrl: string;
  fullTranscript?: TranscriptSegment[];
  clips: ClipItem[];
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: 'video' | 'audio' | 'captions';
  muted?: boolean;
  locked?: boolean;
}

export type MediaType = 'video' | 'image' | 'document' | 'url';

export interface ReferenceItem {
  id: string;
  title: string;
  mediaType: MediaType;
  url?: string;
  fileData?: {
    name: string;
    size: string;
    type: string;
    previewUrl?: string;
  };
  platform?: 'tiktok' | 'instagram' | 'youtube' | 'lainnya';
  category: string;
  notes: string;
  createdAt: string;
  styleRecipe?: ReferenceStyleRecipe;
}

export interface RecipeStyleConfig {
  layout: AspectRatioType;
  framingLayout?: FramingLayoutType;
  autoHook: boolean;
  subtitleTemplateId: string;
  subtitleTemplateName: string;
  customInstructions: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  sourceUrl: string;
  sourceType: 'youtube' | 'local';
  createdAt: string;
  aspectRatio: AspectRatioType;
  framingLayout?: FramingLayoutType;
  clipsCount: number;
  topScore: number;
  thumbnailUrl: string;
  fullTranscript?: TranscriptSegment[];
  videoData: VideoData;
}

export type SubtitleAnimationType = 'pop' | 'karaoke' | 'fade' | 'none';

export interface ManualSubtitleItem {
  id: string;
  start: number;
  end: number;
  text: string;
  highlight?: string;
  highlightWord?: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  highlightColor?: string;
  strokeColor: string;
  strokeWidth: number;
  shadowBlur: number;
  animation: SubtitleAnimationType;
  yOffsetPercent: number;
}

export interface ManualBlueprint {
  clip_title: string;
  start_time: number;
  end_time: number;
  duration: number;
  videoSrc: string;
  aspectRatio: AspectRatioType;
  subtitles: ManualSubtitleItem[];
}