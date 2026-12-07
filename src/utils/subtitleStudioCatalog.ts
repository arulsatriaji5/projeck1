import { CaptionItem, CaptionStyleType, ClipItem, SubtitleStudioStyleConfig } from '../types';

export type SubtitleTemplateCategoryId = 'semua' | 'trending' | 'classic' | 'podcast';

export interface SubtitleTemplateItem {
  id: string;
  label: string;
  cat: Exclude<SubtitleTemplateCategoryId, 'semua'>;
  legacyStyle: CaptionStyleType;
  defaultPosY?: number;
  config: SubtitleStudioStyleConfig;
}

export const SUBTITLE_TEMPLATE_CATEGORIES: { id: SubtitleTemplateCategoryId; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'trending', label: 'Sedang Tren' },
  { id: 'classic', label: 'Klasik' },
  { id: 'podcast', label: 'Podcast' },
];

export const SUBTITLE_AUTO_MINI_PRESET_IDS = [
  'blue_pill_1baris',
  'royal_highlight',
  'mozi_pop',
  'gradient_blue_sky',
  'navy_editorial',
];

export const SUBTITLE_TEMPLATES: SubtitleTemplateItem[] = [
  {
    id: 'blue_pill_1baris',
    label: 'Blue Pill 1-Baris',
    cat: 'trending',
    legacyStyle: 'karaoke',
    config: {
      templateId: 'blue_pill_1baris',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#0A192F',
      strokeWidth: 0,
      bgColor: '#2563EB',
      bgBorderColor: 'rgba(147, 197, 253, 0.45)',
      bgRadius: 999,
      bgPadding: 9,
      shadowColor: 'rgba(37, 99, 235, 0.55)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'pop_bounce',
      uppercase: false,
      opacity: 100,
      singleLine: true,
    },
  },
  {
    id: 'royal_highlight',
    label: 'Royal Highlight',
    cat: 'trending',
    legacyStyle: 'karaoke',
    config: {
      templateId: 'royal_highlight',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#FFFFFF',
      strokeColor: '#0A192F',
      strokeWidth: 2.5,
      bgColor: 'transparent',
      bgBorderColor: '#2563EB',
      bgRadius: 999,
      bgPadding: 6,
      shadowColor: 'rgba(10, 25, 47, 0.85)',
      shadowBlur: 8,
      textEffect: 'royal_box',
      animation: 'word_scale',
      uppercase: true,
      opacity: 100,
      singleLine: true,
    },
  },
  {
    id: 'mozi_pop',
    label: 'Mozi Gold Pop',
    cat: 'trending',
    legacyStyle: 'hormozi',
    config: {
      templateId: 'mozi_pop',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#000000',
      strokeWidth: 3.5,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'pop_bounce',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'clean_white_outline',
    label: 'Clean White Outline',
    cat: 'classic',
    legacyStyle: 'minimal',
    config: {
      templateId: 'clean_white_outline',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#E2E8F0',
      strokeColor: '#0A192F',
      strokeWidth: 2.8,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'fade_smooth',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'navy_editorial',
    label: 'Navy Editorial',
    cat: 'podcast',
    legacyStyle: 'karaoke',
    config: {
      templateId: 'navy_editorial',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#38BDF8',
      strokeColor: '#0A192F',
      strokeWidth: 1.5,
      bgColor: 'rgba(10, 25, 47, 0.92)',
      bgBorderColor: 'rgba(59, 130, 246, 0.48)',
      bgRadius: 12,
      bgPadding: 9,
      shadowColor: 'rgba(10, 25, 47, 0.9)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'slide_up',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'glass_blur_pill',
    label: 'Glass Blur Pill',
    cat: 'classic',
    legacyStyle: 'minimal',
    config: {
      templateId: 'glass_blur_pill',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 700,
      textColor: '#F8FAFC',
      highlightColor: '#93C5FD',
      strokeColor: '#0F172A',
      strokeWidth: 0,
      bgColor: 'rgba(15, 23, 42, 0.48)',
      bgBorderColor: 'rgba(255, 255, 255, 0.34)',
      bgRadius: 999,
      bgPadding: 9,
      shadowColor: 'rgba(15, 23, 42, 0.65)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'blur_reveal',
      uppercase: false,
      opacity: 100,
      glassBlur: true,
    },
  },
  {
    id: 'yellow_box_bold',
    label: 'Yellow Box Bold',
    cat: 'trending',
    legacyStyle: 'hormozi',
    config: {
      templateId: 'yellow_box_bold',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#0A192F',
      highlightColor: '#2563EB',
      strokeColor: '#FACC15',
      strokeWidth: 0,
      bgColor: '#FACC15',
      bgBorderColor: 'rgba(10, 25, 47, 0.16)',
      bgRadius: 10,
      bgPadding: 9,
      shadowColor: 'rgba(2, 6, 23, 0.45)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'pop_bounce',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'cyan_neon_glow',
    label: 'Cyan Neon Glow',
    cat: 'trending',
    legacyStyle: 'cyberpunk',
    config: {
      templateId: 'cyan_neon_glow',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#E0F2FE',
      highlightColor: '#38BDF8',
      strokeColor: '#0284C7',
      strokeWidth: 1.5,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: '#38BDF8',
      shadowBlur: 18,
      textEffect: 'neon_white',
      animation: 'wave_pulse',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'minimalist_subtitle',
    label: 'Minimalist Subtitle',
    cat: 'classic',
    legacyStyle: 'minimal',
    config: {
      templateId: 'minimalist_subtitle',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 700,
      textColor: '#F8FAFC',
      highlightColor: '#FACC15',
      strokeColor: '#000000',
      strokeWidth: 1.5,
      bgColor: 'rgba(7, 19, 36, 0.48)',
      bgRadius: 8,
      bgPadding: 6,
      shadowColor: 'rgba(0,0,0,0.8)',
      shadowBlur: 6,
      textEffect: 'none',
      animation: 'fade_smooth',
      uppercase: false,
      opacity: 96,
    },
  },
  {
    id: 'gradient_blue_sky',
    label: 'Gradient Blue-Sky',
    cat: 'trending',
    legacyStyle: 'cyberpunk',
    config: {
      templateId: 'gradient_blue_sky',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#FEF08A',
      strokeColor: '#0A192F',
      strokeWidth: 0,
      bgColor: '#2563EB',
      bgGradient: 'linear-gradient(135deg, #2563EB 0%, #0EA5E9 100%)',
      bgBorderColor: 'rgba(186, 230, 253, 0.45)',
      bgRadius: 999,
      bgPadding: 9,
      shadowColor: 'rgba(14, 165, 233, 0.45)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'karaoke_fill',
      uppercase: false,
      opacity: 100,
      singleLine: true,
    },
  },
  {
    id: 'soft_cream_pill',
    label: 'Soft Cream Pill',
    cat: 'podcast',
    legacyStyle: 'minimal',
    config: {
      templateId: 'soft_cream_pill',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 800,
      textColor: '#0F172A',
      highlightColor: '#2563EB',
      strokeColor: '#FEF9C3',
      strokeWidth: 0,
      bgColor: '#FEF9C3',
      bgBorderColor: 'rgba(217, 119, 6, 0.28)',
      bgRadius: 999,
      bgPadding: 9,
      shadowColor: 'rgba(15, 23, 42, 0.35)',
      shadowBlur: 8,
      textEffect: 'bw_contrast',
      animation: 'slide_up',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'high_contrast_cinema',
    label: 'High-Contrast Cinema',
    cat: 'podcast',
    legacyStyle: 'minimal',
    config: {
      templateId: 'high_contrast_cinema',
      fontFamily: "'Roboto Condensed', sans-serif",
      fontWeight: 800,
      textColor: '#F8FAFC',
      highlightColor: '#FACC15',
      strokeColor: '#000000',
      strokeWidth: 1,
      bgColor: 'rgba(2, 6, 23, 0.92)',
      bgBorderColor: 'rgba(255, 255, 255, 0.22)',
      bgRadius: 6,
      bgPadding: 8,
      shadowColor: 'rgba(0, 0, 0, 0.95)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'typewriter',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'single_word_pop',
    label: 'Single Word Pop',
    cat: 'trending',
    legacyStyle: 'hormozi',
    defaultPosY: 50,
    config: {
      templateId: 'single_word_pop',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 4,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.92)',
      shadowBlur: 12,
      textEffect: 'none',
      animation: 'single_word_pop',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'gold_active_word',
    label: 'Gold Active Word',
    cat: 'trending',
    legacyStyle: 'karaoke',
    defaultPosY: 76,
    config: {
      templateId: 'gold_active_word',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#000000',
      strokeWidth: 3.5,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'gold_active_word',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'dark_pill_phrase',
    label: 'Dark Pill Phrase',
    cat: 'podcast',
    legacyStyle: 'minimal',
    defaultPosY: 76,
    config: {
      templateId: 'dark_pill_phrase',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#FFFFFF',
      strokeColor: '#0A192F',
      strokeWidth: 0,
      bgColor: 'rgba(10, 25, 47, 0.78)',
      bgBorderColor: 'rgba(255, 255, 255, 0.14)',
      bgRadius: 12,
      bgPadding: 10,
      shadowColor: 'rgba(2, 6, 23, 0.5)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'dark_pill_phrase',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'stacked_kinetic_pop',
    label: 'Stacked Kinetic Pop',
    cat: 'trending',
    legacyStyle: 'hormozi',
    defaultPosY: 50,
    config: {
      templateId: 'stacked_kinetic_pop',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#000000',
      strokeWidth: 3.5,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'stacked_kinetic_pop',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'mixed_editorial_stack',
    label: 'Mixed Editorial Stack',
    cat: 'trending',
    legacyStyle: 'hormozi',
    defaultPosY: 50,
    config: {
      templateId: 'mixed_editorial_stack',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#000000',
      strokeWidth: 3.2,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'mixed_editorial_stack',
      uppercase: true,
      opacity: 100,
    },
  },
];

const LEGACY_TEMPLATE_ALIASES: Record<string, string> = {
  default: 'blue_pill_1baris',
  blue_pill_highlight: 'royal_highlight',
  simple_clean: 'minimalist_subtitle',
  cyan_kinetic: 'cyan_neon_glow',
  chrome_glow: 'cyan_neon_glow',
  neon_glow: 'cyan_neon_glow',
  gold_word_reveal: 'mozi_pop',
  karaoke_pill: 'navy_editorial',
  handwritten_glow: 'soft_cream_pill',
  single_word_clean: 'clean_white_outline',
  podcast_navy: 'navy_editorial',
};

export const SUBTITLE_FONTS: { id: string; label: string; css: string }[] = [
  { id: 'montserrat', label: 'Montserrat', css: "'Montserrat', sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta Sans', css: "'Plus Jakarta Sans', sans-serif" },
  { id: 'bebas', label: 'Bebas Neue', css: "'Bebas Neue', sans-serif" },
  { id: 'anton', label: 'Anton', css: "'Anton', sans-serif" },
  { id: 'oswald', label: 'Oswald', css: "'Oswald', sans-serif" },
  { id: 'rubik', label: 'Rubik', css: "'Rubik', sans-serif" },
  { id: 'roboto_cond', label: 'Roboto Condensed', css: "'Roboto Condensed', sans-serif" },
  { id: 'playfair', label: 'Playfair Display', css: "'Playfair Display', serif" },
  { id: 'caveat', label: 'Caveat', css: "'Caveat', cursive" },
  { id: 'poppins', label: 'Poppins', css: "'Poppins', sans-serif" },
  { id: 'ibm_plex', label: 'IBM Plex Sans', css: "'IBM Plex Sans', sans-serif" },
  { id: 'inter', label: 'Inter', css: "'Inter', sans-serif" },
];

export const SUBTITLE_EFFECTS: {
  id: string;
  label: string;
  patch: Partial<SubtitleStudioStyleConfig>;
}[] = [
  {
    id: 'none',
    label: 'Tidak Ada',
    patch: {
      textEffect: 'none',
      strokeWidth: 3,
      strokeColor: '#000000',
      shadowBlur: 6,
      shadowColor: 'rgba(0,0,0,0.85)',
      bgColor: 'transparent',
      bgGradient: undefined,
    },
  },
  {
    id: 'neon_white',
    label: 'Neon Putih',
    patch: {
      textEffect: 'neon_white',
      textColor: '#FFFFFF',
      strokeColor: '#0A192F',
      strokeWidth: 2,
      shadowColor: '#38BDF8',
      shadowBlur: 16,
      bgColor: 'transparent',
      bgGradient: undefined,
    },
  },
  {
    id: 'royal_box',
    label: 'Kotak Royal Blue',
    patch: {
      textEffect: 'royal_box',
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#0A192F',
      strokeWidth: 0,
      bgColor: '#2563EB',
      bgGradient: undefined,
      bgRadius: 999,
      bgPadding: 9,
      shadowBlur: 8,
      singleLine: true,
    },
  },
  {
    id: 'red_glow',
    label: 'Glow Merah Bara',
    patch: {
      textEffect: 'red_glow',
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#7F1D1D',
      strokeWidth: 3,
      shadowColor: '#EF4444',
      shadowBlur: 16,
      bgColor: 'transparent',
      bgGradient: undefined,
    },
  },
  {
    id: 'shadow_3d',
    label: 'Bayangan 3D Tebal',
    patch: {
      textEffect: 'shadow_3d',
      textColor: '#FFFFFF',
      strokeColor: '#0A192F',
      strokeWidth: 4,
      shadowColor: '#2563EB',
      shadowBlur: 12,
      bgColor: 'transparent',
      bgGradient: undefined,
    },
  },
  {
    id: 'bw_contrast',
    label: 'Kontras Putih',
    patch: {
      textEffect: 'bw_contrast',
      textColor: '#0F172A',
      highlightColor: '#2563EB',
      strokeColor: '#FFFFFF',
      strokeWidth: 0,
      bgColor: '#FFFFFF',
      bgGradient: undefined,
      bgRadius: 8,
      bgPadding: 9,
      shadowBlur: 4,
    },
  },
];

export const SUBTITLE_ANIMATIONS: { id: string; label: string }[] = [
  { id: 'none', label: 'Tanpa Animasi' },
  { id: 'single_word_pop', label: 'Single Word Pop' },
  { id: 'gold_active_word', label: 'Gold Active Word' },
  { id: 'dark_pill_phrase', label: 'Dark Pill Phrase' },
  { id: 'stacked_kinetic_pop', label: 'Stacked Kinetic Pop' },
  { id: 'mixed_editorial_stack', label: 'Mixed Editorial Stack' },
  { id: 'pop_bounce', label: 'Pop Bounce' },
  { id: 'word_scale', label: 'Word Scale' },
  { id: 'karaoke_fill', label: 'Karaoke Fill' },
  { id: 'slide_up', label: 'Slide Up' },
  { id: 'fade_smooth', label: 'Fade Smooth' },
  { id: 'zoom_in', label: 'Zoom In' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'blur_reveal', label: 'Blur Reveal' },
  { id: 'wave_pulse', label: 'Wave Pulse' },
];

export const SUBTITLE_SWATCHES = {
  text: ['#FFFFFF', '#FACC15', '#38BDF8', '#4ADE80', '#F43F5E', '#000000', '#0A192F', '#2563EB'],
  highlight: ['#FACC15', '#38BDF8', '#4ADE80', '#F43F5E', '#FFFFFF'],
  stroke: ['#000000', '#FFFFFF', '#0A192F', '#2563EB', '#EF4444', '#FACC15'],
  background: ['transparent', '#2563EB', '#0A192F', '#FFFFFF', '#FACC15', '#FEF9C3', '#000000'],
  shadow: ['#000000', '#0A192F', '#1E293B', '#2563EB', '#DC2626', '#FACC15'],
};

export const DEFAULT_SUBTITLE_STUDIO_CONFIG: SubtitleStudioStyleConfig =
  SUBTITLE_TEMPLATES[0].config;

export function getSubtitleTemplateById(id?: string): SubtitleTemplateItem {
  const mappedId = id ? LEGACY_TEMPLATE_ALIASES[id] || id : undefined;
  return SUBTITLE_TEMPLATES.find((t) => t.id === mappedId) || SUBTITLE_TEMPLATES[0];
}

export function mapCaptionStyleToTemplateId(style?: CaptionStyleType): string {
  switch (style) {
    case 'neon':
      return 'cyan_neon_glow';
    case 'karaoke':
      return 'blue_pill_1baris';
    case 'minimal':
      return 'minimalist_subtitle';
    case 'cyberpunk':
      return 'gradient_blue_sky';
    case 'hormozi':
      return 'mozi_pop';
    default:
      return 'blue_pill_1baris';
  }
}

export function resolveEffectiveSubtitleStudioConfig(
  clip: ClipItem,
  caption?: CaptionItem | null,
  fallbackStyle?: CaptionStyleType
): SubtitleStudioStyleConfig {
  const baseTemplate = getSubtitleTemplateById(
    clip.subtitleStudioConfig?.templateId || mapCaptionStyleToTemplateId(fallbackStyle)
  );
  const clipCfg: SubtitleStudioStyleConfig = {
    ...baseTemplate.config,
    ...(clip.subtitleStudioConfig || {}),
  };
  const merged: SubtitleStudioStyleConfig =
    caption?.styleOverride && clip.applySubtitleStyleToAll === false
      ? { ...clipCfg, ...caption.styleOverride }
      : clipCfg;

  if (
    merged.animation === 'dark_pill_phrase' &&
    (!merged.bgColor || merged.bgColor === 'transparent') &&
    !merged.bgGradient
  ) {
    return {
      ...merged,
      bgColor: 'rgba(10, 25, 47, 0.78)',
      bgBorderColor: merged.bgBorderColor || 'rgba(255, 255, 255, 0.14)',
      bgRadius: merged.bgRadius || 12,
      bgPadding: merged.bgPadding || 10,
    };
  }
  return merged;
}
