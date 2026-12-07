import { AspectRatioType, CaptionStyleType, ClipItem, FramingLayoutType, ReferenceStyleRecipe } from '../types';

export interface ResolvedSubtitleRenderSpec {
  presetName: string | null;
  wordsPerCue: number;
  fontFamily: string;
  fontWeight: number;
  textTransform: 'uppercase' | 'capitalize' | 'none';
  primaryTextColor: string;
  highlightWordColor: string;
  strokeColor: string;
  strokeWidth: number;
  hasDropShadow: boolean;
  backgroundShape: 'none' | 'pill' | 'box';
  backgroundColor: string;
  animationStyle: 'pop' | 'slide-up' | 'fade' | 'karaoke' | 'none';
  subtitleY: number;
}

export const BUILTIN_SUBTITLE_PRESETS: Record<string, Omit<ResolvedSubtitleRenderSpec, 'presetName'>> = {
  'Mozi Pop': {
    wordsPerCue: 2,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FACC15',
    strokeColor: '#000000',
    strokeWidth: 3,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'pop',
    subtitleY: 56,
  },
  'Single Word Clean': {
    wordsPerCue: 1,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FFFFFF',
    strokeColor: '#000000',
    strokeWidth: 2,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'pop',
    subtitleY: 56,
  },
  'Simple Clean': {
    wordsPerCue: 3,
    fontFamily: '"Plus Jakarta Sans", Inter, sans-serif',
    fontWeight: 700,
    textTransform: 'none',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FACC15',
    strokeColor: '#000000',
    strokeWidth: 1.5,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'fade',
    subtitleY: 62,
  },
  'Cyan Kinetic': {
    wordsPerCue: 2,
    fontFamily: '"Plus Jakarta Sans", Inter, sans-serif',
    fontWeight: 800,
    textTransform: 'none',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#38BDF8',
    strokeColor: '#000000',
    strokeWidth: 2,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'karaoke',
    subtitleY: 58,
  },
  'Single Yellow Pop': {
    wordsPerCue: 1,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FACC15',
    highlightWordColor: '#FACC15',
    strokeColor: '#000000',
    strokeWidth: 4,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'pop',
    subtitleY: 56,
  },
  'Blue Pill 1-Baris': {
    wordsPerCue: 3,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 800,
    textTransform: 'none',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FACC15',
    strokeColor: '#0A192F',
    strokeWidth: 0,
    hasDropShadow: true,
    backgroundShape: 'pill',
    backgroundColor: '#2563EB',
    animationStyle: 'pop',
    subtitleY: 58,
  },
  'Royal Highlight': {
    wordsPerCue: 3,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FFFFFF',
    strokeColor: '#0A192F',
    strokeWidth: 2.5,
    hasDropShadow: true,
    backgroundShape: 'pill',
    backgroundColor: '#2563EB',
    animationStyle: 'karaoke',
    subtitleY: 58,
  },
  'Blue Pill Highlight': {
    wordsPerCue: 3,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 800,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FFFFFF',
    strokeColor: '#000000',
    strokeWidth: 2,
    hasDropShadow: true,
    backgroundShape: 'pill',
    backgroundColor: '#2563EB',
    animationStyle: 'karaoke',
    subtitleY: 58,
  },
  'Neon Glow': {
    wordsPerCue: 2,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 800,
    textTransform: 'uppercase',
    primaryTextColor: '#6EE7B7',
    highlightWordColor: '#38BDF8',
    strokeColor: '#022C22',
    strokeWidth: 2,
    hasDropShadow: true,
    backgroundShape: 'pill',
    backgroundColor: 'rgba(10, 25, 47, 0.86)',
    animationStyle: 'pop',
    subtitleY: 58,
  },
  'Karaoke Highlight': {
    wordsPerCue: 3,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FACC15',
    strokeColor: '#000000',
    strokeWidth: 2.5,
    hasDropShadow: true,
    backgroundShape: 'box',
    backgroundColor: 'rgba(10, 25, 47, 0.88)',
    animationStyle: 'karaoke',
    subtitleY: 60,
  },
  'Single Word Pop': {
    wordsPerCue: 3,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FFFFFF',
    strokeColor: '#000000',
    strokeWidth: 4,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'pop',
    subtitleY: 50,
  },
  'Gold Active Word': {
    wordsPerCue: 4,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'none',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FACC15',
    strokeColor: '#000000',
    strokeWidth: 3.5,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'karaoke',
    subtitleY: 76,
  },
  'Dark Pill Phrase': {
    wordsPerCue: 3,
    fontFamily: '"Plus Jakarta Sans", Inter, sans-serif',
    fontWeight: 800,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FFFFFF',
    strokeColor: '#0A192F',
    strokeWidth: 0,
    hasDropShadow: true,
    backgroundShape: 'box',
    backgroundColor: 'rgba(10, 25, 47, 0.78)',
    animationStyle: 'slide-up',
    subtitleY: 76,
  },
  'Stacked Kinetic Pop': {
    wordsPerCue: 4,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FACC15',
    strokeColor: '#000000',
    strokeWidth: 3.5,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'pop',
    subtitleY: 50,
  },
  'Mixed Editorial Stack': {
    wordsPerCue: 4,
    fontFamily: 'Montserrat, Inter, sans-serif',
    fontWeight: 900,
    textTransform: 'uppercase',
    primaryTextColor: '#FFFFFF',
    highlightWordColor: '#FACC15',
    strokeColor: '#000000',
    strokeWidth: 3.2,
    hasDropShadow: true,
    backgroundShape: 'none',
    backgroundColor: 'transparent',
    animationStyle: 'pop',
    subtitleY: 50,
  },
};

const PRESET_ALIAS_MAP: Record<string, string> = {
  blue_pill_1baris: 'Blue Pill 1-Baris',
  'blue pill 1-baris': 'Blue Pill 1-Baris',
  royal_highlight: 'Royal Highlight',
  'royal highlight': 'Royal Highlight',
  mozi_pop: 'Mozi Pop',
  'mozi pop': 'Mozi Pop',
  'mozi gold pop': 'Mozi Pop',
  hormozi: 'Mozi Pop',
  single_word_clean: 'Single Word Clean',
  'single word clean': 'Single Word Clean',
  simple_clean: 'Simple Clean',
  'simple clean': 'Simple Clean',
  minimal: 'Simple Clean',
  cyan_kinetic: 'Cyan Kinetic',
  'cyan kinetic': 'Cyan Kinetic',
  cyan_neon_glow: 'Cyan Kinetic',
  cyberpunk: 'Cyan Kinetic',
  single_yellow_pop: 'Single Yellow Pop',
  'single yellow pop': 'Single Yellow Pop',
  blue_pill_highlight: 'Blue Pill Highlight',
  'blue pill highlight': 'Blue Pill Highlight',
  neon_glow: 'Neon Glow',
  'neon glow': 'Neon Glow',
  neon: 'Neon Glow',
  karaoke_highlight: 'Karaoke Highlight',
  'karaoke highlight': 'Karaoke Highlight',
  karaoke_pill: 'Karaoke Highlight',
  karaoke: 'Karaoke Highlight',
  single_word_pop: 'Single Word Pop',
  'single word pop': 'Single Word Pop',
  gold_active_word: 'Gold Active Word',
  'gold active word': 'Gold Active Word',
  dark_pill_phrase: 'Dark Pill Phrase',
  'dark pill phrase': 'Dark Pill Phrase',
  stacked_kinetic_pop: 'Stacked Kinetic Pop',
  'stacked kinetic pop': 'Stacked Kinetic Pop',
  mixed_editorial_stack: 'Mixed Editorial Stack',
  'mixed editorial stack': 'Mixed Editorial Stack',
};

export function normalizePresetName(rawPreset?: string | null): string | null {
  if (!rawPreset) return null;
  const trimmed = String(rawPreset).trim();
  if (!trimmed || trimmed.toLowerCase() === 'none') return null;
  if (BUILTIN_SUBTITLE_PRESETS[trimmed]) return trimmed;
  return PRESET_ALIAS_MAP[trimmed.toLowerCase()] || null;
}

export function resolveClipSubtitleRenderSpec(
  recipe?: ReferenceStyleRecipe | null,
  fallbackStyle?: CaptionStyleType
): ResolvedSubtitleRenderSpec {
  const matchedPresetName = normalizePresetName(recipe?.matchesExistingPreset);
  const fallbackPresetName = normalizePresetName(fallbackStyle) || 'Mozi Pop';
  const base =
    (matchedPresetName && BUILTIN_SUBTITLE_PRESETS[matchedPresetName]) ||
    BUILTIN_SUBTITLE_PRESETS[fallbackPresetName] ||
    BUILTIN_SUBTITLE_PRESETS['Mozi Pop'];

  if (!recipe) {
    return {
      presetName: matchedPresetName || fallbackPresetName,
      ...base,
    };
  }

  const wordsPerCue = recipe.wordsPerCue
    ? Math.max(1, Math.min(4, Math.round(recipe.wordsPerCue)))
    : recipe.subtitleMode === 'single-word'
    ? 1
    : base.wordsPerCue;

  const backgroundShape: 'none' | 'pill' | 'box' =
    recipe.backgroundShape === 'pill' || recipe.backgroundShape === 'box' || recipe.backgroundShape === 'none'
      ? recipe.backgroundShape
      : base.backgroundShape;

  return {
    presetName: matchedPresetName,
    wordsPerCue,
    fontFamily: recipe.fontFamily || base.fontFamily,
    fontWeight: Math.max(300, Math.min(900, Number(recipe.fontWeight) || base.fontWeight)),
    textTransform: recipe.textTransform || base.textTransform,
    primaryTextColor: recipe.primaryTextColor || recipe.subtitleColor || base.primaryTextColor,
    highlightWordColor: recipe.highlightWordColor || base.highlightWordColor,
    strokeColor: recipe.strokeColor || recipe.subtitleStrokeColor || base.strokeColor,
    strokeWidth:
      recipe.strokeWidth !== undefined && Number.isFinite(Number(recipe.strokeWidth))
        ? Math.max(0, Math.min(8, Number(recipe.strokeWidth)))
        : base.strokeWidth,
    hasDropShadow: recipe.hasDropShadow !== undefined ? recipe.hasDropShadow : base.hasDropShadow,
    backgroundShape,
    backgroundColor:
      backgroundShape === 'none'
        ? 'transparent'
        : recipe.backgroundColor && recipe.backgroundColor !== 'transparent'
        ? recipe.backgroundColor
        : base.backgroundColor !== 'transparent'
        ? base.backgroundColor
        : 'rgba(10, 25, 47, 0.85)',
    animationStyle: recipe.animationStyle || base.animationStyle,
    subtitleY: recipe.subtitleY
      ? Math.max(15, Math.min(90, Math.round(recipe.subtitleY)))
      : recipe.hasEditorialCard
      ? 58
      : base.subtitleY,
  };
}

export function formatSubtitleTextByCase(
  text: string,
  transform: 'uppercase' | 'capitalize' | 'none',
  wordsPerCue?: number
): string {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const sliced = wordsPerCue && wordsPerCue > 0 ? words.slice(0, wordsPerCue) : words;
  const joined = sliced.join(' ');
  if (transform === 'uppercase') return joined.toUpperCase();
  if (transform === 'capitalize') {
    return joined.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return joined;
}

export function getAspectRatioNumeric(ratio?: AspectRatioType): number {
  switch (ratio) {
    case '16:9':
      return 16 / 9;
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '3:4':
      return 3 / 4;
    case '4:3':
      return 4 / 3;
    case '5:8':
      return 5 / 8;
    case '2:1':
      return 2;
    case '2.35:1':
      return 2.35;
    case '1.85:1':
      return 1.85;
    case '9:16':
    default:
      return 9 / 16;
  }
}

export function getAspectRatioTailwindClass(ratio?: AspectRatioType): string {
  switch (ratio) {
    case '16:9':
      return 'aspect-video';
    case '1:1':
      return 'aspect-square';
    case '4:5':
      return 'aspect-[4/5]';
    case '3:4':
      return 'aspect-[3/4]';
    case '4:3':
      return 'aspect-[4/3]';
    case '5:8':
      return 'aspect-[5/8]';
    case '2:1':
      return 'aspect-[2/1]';
    case '2.35:1':
      return 'aspect-[2.35/1]';
    case '1.85:1':
      return 'aspect-[1.85/1]';
    case '9:16':
    default:
      return 'aspect-[9/16]';
  }
}

export function getCanvasDimensionsForAspectRatio(
  ratio?: AspectRatioType,
  shortSide = 1080
): { width: number; height: number } {
  const numeric = getAspectRatioNumeric(ratio);
  let width: number;
  let height: number;
  if (numeric >= 1) {
    height = shortSide;
    width = Math.round(shortSide * numeric);
  } else {
    width = shortSide;
    height = Math.round(shortSide / numeric);
  }
  return {
    width: Math.max(360, Math.round(width / 2) * 2),
    height: Math.max(360, Math.round(height / 2) * 2),
  };
}

export function getFramingLayoutLabel(layout?: FramingLayoutType): string {
  switch (layout) {
    case 'blur-backdrop-center':
      return 'Blur Backdrop Center';
    case 'split-screen':
      return 'Split-Screen';
    case 'full-bleed':
    default:
      return 'Full-Bleed';
  }
}

export function resolveClipFraming(clip?: Partial<ClipItem> | null): {
  aspectRatio: AspectRatioType;
  framingLayout: FramingLayoutType;
} {
  return {
    aspectRatio: clip?.aspectRatio || clip?.styleRecipe?.aspectRatio || '9:16',
    framingLayout: clip?.framingLayout || clip?.styleRecipe?.framingLayout || 'full-bleed',
  };
}
