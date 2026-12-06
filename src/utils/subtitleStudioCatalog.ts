import { CaptionItem, CaptionStyleType, ClipItem, SubtitleStudioStyleConfig } from '../types';

export type SubtitleTemplateCategoryId = 'semua' | 'trending' | 'classic' | 'podcast';

export interface SubtitleTemplateItem {
  id: string;
  label: string;
  cat: Exclude<SubtitleTemplateCategoryId, 'semua'>;
  legacyStyle: CaptionStyleType;
  config: SubtitleStudioStyleConfig;
}

export const SUBTITLE_TEMPLATE_CATEGORIES: { id: SubtitleTemplateCategoryId; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'trending', label: 'Sedang Tren' },
  { id: 'classic', label: 'Klasik' },
  { id: 'podcast', label: 'Podcast' },
];

export const SUBTITLE_AUTO_MINI_PRESET_IDS = [
  'default',
  'mozi_pop',
  'simple_clean',
  'cyan_kinetic',
  'gold_word_reveal',
];

export const SUBTITLE_TEMPLATES: SubtitleTemplateItem[] = [
  {
    id: 'default',
    label: 'Default',
    cat: 'classic',
    legacyStyle: 'minimal',
    config: {
      templateId: 'default',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 2,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.85)',
      shadowBlur: 6,
      textEffect: 'none',
      animation: 'fade',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'mozi_pop',
    label: 'Mozi Pop',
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
      animation: 'pop',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'simple_clean',
    label: 'Simple Clean',
    cat: 'classic',
    legacyStyle: 'minimal',
    config: {
      templateId: 'simple_clean',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 700,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#000000',
      strokeWidth: 2,
      bgColor: 'rgba(7, 19, 36, 0.56)',
      bgRadius: 8,
      bgPadding: 6,
      shadowColor: 'rgba(0,0,0,0.8)',
      shadowBlur: 6,
      textEffect: 'none',
      animation: 'fade',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'cyan_kinetic',
    label: 'Cyan Kinetic',
    cat: 'trending',
    legacyStyle: 'cyberpunk',
    config: {
      templateId: 'cyan_kinetic',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#38BDF8',
      strokeColor: '#000000',
      strokeWidth: 2,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'word_highlight',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'gold_word_reveal',
    label: 'Gold Word Reveal',
    cat: 'trending',
    legacyStyle: 'hormozi',
    config: {
      templateId: 'gold_word_reveal',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#F59E0B',
      strokeColor: '#000000',
      strokeWidth: 3.5,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'word_reveal',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'karaoke_pill',
    label: 'Karaoke Pill',
    cat: 'trending',
    legacyStyle: 'karaoke',
    config: {
      templateId: 'karaoke_pill',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      strokeColor: '#0A192F',
      strokeWidth: 2,
      bgColor: 'rgba(10, 25, 47, 0.9)',
      bgRadius: 24,
      bgPadding: 9,
      shadowColor: 'rgba(10,25,47,0.85)',
      shadowBlur: 10,
      textEffect: 'none',
      animation: 'pop',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'handwritten_glow',
    label: 'Handwritten',
    cat: 'podcast',
    legacyStyle: 'neon',
    config: {
      templateId: 'handwritten_glow',
      fontFamily: "'Caveat', cursive",
      fontWeight: 700,
      textColor: '#FDE047',
      highlightColor: '#FACC15',
      strokeColor: '#071324',
      strokeWidth: 2,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: '#FACC15',
      shadowBlur: 12,
      textEffect: 'neon_white',
      animation: 'pop',
      uppercase: false,
      opacity: 100,
    },
  },
  {
    id: 'single_word_clean',
    label: 'Single Word Clean',
    cat: 'classic',
    legacyStyle: 'minimal',
    config: {
      templateId: 'single_word_clean',
      fontFamily: "'Montserrat', sans-serif",
      fontWeight: 900,
      textColor: '#FFFFFF',
      highlightColor: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 2,
      bgColor: 'transparent',
      bgRadius: 8,
      bgPadding: 4,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'pop',
      uppercase: true,
      opacity: 100,
    },
  },
  {
    id: 'podcast_navy',
    label: 'Podcast Navy',
    cat: 'podcast',
    legacyStyle: 'karaoke',
    config: {
      templateId: 'podcast_navy',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      fontWeight: 800,
      textColor: '#FFFFFF',
      highlightColor: '#38BDF8',
      strokeColor: '#0A192F',
      strokeWidth: 2,
      bgColor: 'rgba(10, 25, 47, 0.9)',
      bgRadius: 12,
      bgPadding: 8,
      shadowColor: 'rgba(10,25,47,0.9)',
      shadowBlur: 8,
      textEffect: 'none',
      animation: 'word_highlight',
      uppercase: false,
      opacity: 100,
    },
  },
];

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
      strokeWidth: 1,
      bgColor: '#2563EB',
      bgRadius: 10,
      bgPadding: 9,
      shadowBlur: 6,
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
      bgRadius: 8,
      bgPadding: 9,
      shadowBlur: 4,
    },
  },
];

export const SUBTITLE_ANIMATIONS: { id: string; label: string }[] = [
  { id: 'none', label: 'Tidak Ada' },
  { id: 'pop', label: 'Pop Up' },
  { id: 'word_highlight', label: 'Sorotan Kata' },
  { id: 'word_reveal', label: 'Kata Demi Kata' },
  { id: 'fade', label: 'Fade In' },
  { id: 'slide', label: 'Geser Halus' },
  { id: 'kinetic_scale', label: 'Penskalaan Kata' },
];

export const SUBTITLE_SWATCHES = {
  text: ['#FFFFFF', '#FACC15', '#38BDF8', '#4ADE80', '#F43F5E', '#000000', '#0A192F', '#2563EB'],
  highlight: ['#FACC15', '#38BDF8', '#4ADE80', '#F43F5E', '#FFFFFF'],
  stroke: ['#000000', '#FFFFFF', '#0A192F', '#2563EB', '#EF4444', '#FACC15'],
  background: ['transparent', '#FFFFFF', '#000000', '#0A192F', '#2563EB', '#DC2626', '#FACC15'],
  shadow: ['#000000', '#0A192F', '#1E293B', '#2563EB', '#DC2626', '#FACC15'],
};

export const DEFAULT_SUBTITLE_STUDIO_CONFIG: SubtitleStudioStyleConfig =
  SUBTITLE_TEMPLATES[0].config;

export function getSubtitleTemplateById(id?: string): SubtitleTemplateItem {
  return SUBTITLE_TEMPLATES.find((t) => t.id === id) || SUBTITLE_TEMPLATES[0];
}

export function mapCaptionStyleToTemplateId(style?: CaptionStyleType): string {
  switch (style) {
    case 'neon':
      return 'handwritten_glow';
    case 'karaoke':
      return 'karaoke_pill';
    case 'minimal':
      return 'simple_clean';
    case 'cyberpunk':
      return 'cyan_kinetic';
    case 'hormozi':
    default:
      return 'mozi_pop';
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
  if (caption?.styleOverride && clip.applySubtitleStyleToAll === false) {
    return { ...clipCfg, ...caption.styleOverride };
  }
  return clipCfg;
}
