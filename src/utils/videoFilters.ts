import { ClipItem } from '../types';

export type VideoFilterCategoryId =
  | 'unggulan'
  | 'jernih_hd'
  | 'sinematik'
  | 'hangat'
  | 'dingin'
  | 'monokrom';

export interface VideoFilterPreset {
  id: string;
  label: string;
  categories: VideoFilterCategoryId[];
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
  grayscale: number;
  hueRotate: number;
}

export const VIDEO_FILTER_CATEGORIES: { id: VideoFilterCategoryId; label: string }[] = [
  { id: 'unggulan', label: 'Unggulan' },
  { id: 'jernih_hd', label: 'Jernih & HD' },
  { id: 'sinematik', label: 'Sinematik' },
  { id: 'hangat', label: 'Hangat' },
  { id: 'dingin', label: 'Dingin' },
  { id: 'monokrom', label: 'Monokrom' },
];

export const VIDEO_FILTERS_CATALOG: VideoFilterPreset[] = [
  {
    id: 'asli',
    label: 'Asli',
    categories: ['unggulan', 'jernih_hd', 'sinematik', 'hangat', 'dingin', 'monokrom'],
    brightness: 1,
    contrast: 1,
    saturate: 1,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
  },
  {
    id: '4k_jernih',
    label: '4K Jernih',
    categories: ['unggulan', 'jernih_hd'],
    brightness: 1.04,
    contrast: 1.16,
    saturate: 1.14,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
  },
  {
    id: '8k_tajam',
    label: '8K Tajam',
    categories: ['unggulan', 'jernih_hd'],
    brightness: 1.03,
    contrast: 1.24,
    saturate: 1.18,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    categories: ['unggulan', 'sinematik'],
    brightness: 0.96,
    contrast: 1.2,
    saturate: 0.88,
    sepia: 0.14,
    grayscale: 0,
    hueRotate: -4,
  },
  {
    id: 'hd_gelap',
    label: 'HD Gelap',
    categories: ['unggulan', 'jernih_hd', 'sinematik'],
    brightness: 0.86,
    contrast: 1.28,
    saturate: 0.85,
    sepia: 0.06,
    grayscale: 0,
    hueRotate: 0,
  },
  {
    id: 'cahaya_pagi',
    label: 'Cahaya Pagi',
    categories: ['unggulan', 'hangat'],
    brightness: 1.1,
    contrast: 1.06,
    saturate: 1.18,
    sepia: 0.14,
    grayscale: 0,
    hueRotate: -5,
  },
  {
    id: 'teal_orange',
    label: 'Teal & Orange',
    categories: ['unggulan', 'sinematik'],
    brightness: 0.98,
    contrast: 1.22,
    saturate: 1.16,
    sepia: 0.18,
    grayscale: 0,
    hueRotate: -10,
  },
  {
    id: 'vibrant',
    label: 'Vibrant',
    categories: ['unggulan', 'hangat'],
    brightness: 1.05,
    contrast: 1.14,
    saturate: 1.42,
    sepia: 0,
    grayscale: 0,
    hueRotate: 0,
  },
  {
    id: 'bw_kontras',
    label: 'B&W Kontras',
    categories: ['unggulan', 'monokrom'],
    brightness: 1.02,
    contrast: 1.34,
    saturate: 0,
    sepia: 0,
    grayscale: 1,
    hueRotate: 0,
  },
  {
    id: 'studio_hd',
    label: 'Studio HD',
    categories: ['jernih_hd'],
    brightness: 1.06,
    contrast: 1.18,
    saturate: 1.1,
    sepia: 0,
    grayscale: 0,
    hueRotate: 2,
  },
  {
    id: 'film_klasik',
    label: 'Film Klasik',
    categories: ['sinematik'],
    brightness: 0.97,
    contrast: 1.14,
    saturate: 0.84,
    sepia: 0.34,
    grayscale: 0,
    hueRotate: -2,
  },
  {
    id: 'sunset_emas',
    label: 'Sunset Emas',
    categories: ['hangat'],
    brightness: 1.04,
    contrast: 1.1,
    saturate: 1.28,
    sepia: 0.28,
    grayscale: 0,
    hueRotate: -8,
  },
  {
    id: 'kopi_hangat',
    label: 'Kopi Hangat',
    categories: ['hangat'],
    brightness: 0.96,
    contrast: 1.15,
    saturate: 0.92,
    sepia: 0.36,
    grayscale: 0,
    hueRotate: -4,
  },
  {
    id: 'es_biru',
    label: 'Es Biru',
    categories: ['dingin'],
    brightness: 1.02,
    contrast: 1.12,
    saturate: 0.92,
    sepia: 0,
    grayscale: 0,
    hueRotate: 14,
  },
  {
    id: 'salju_bersih',
    label: 'Salju Bersih',
    categories: ['dingin'],
    brightness: 1.08,
    contrast: 1.08,
    saturate: 0.88,
    sepia: 0,
    grayscale: 0,
    hueRotate: 8,
  },
  {
    id: 'malam_neon',
    label: 'Malam Neon',
    categories: ['dingin'],
    brightness: 0.94,
    contrast: 1.26,
    saturate: 1.32,
    sepia: 0,
    grayscale: 0,
    hueRotate: 18,
  },
  {
    id: 'noir_klasik',
    label: 'Noir Klasik',
    categories: ['monokrom'],
    brightness: 0.92,
    contrast: 1.45,
    saturate: 0,
    sepia: 0,
    grayscale: 1,
    hueRotate: 0,
  },
  {
    id: 'monokrom_lembut',
    label: 'Monokrom Lembut',
    categories: ['monokrom'],
    brightness: 1.05,
    contrast: 1.08,
    saturate: 0,
    sepia: 0.08,
    grayscale: 1,
    hueRotate: 0,
  },
];

export const buildFilterCssForPreset = (
  preset: VideoFilterPreset,
  intensityPct = 88
): string => {
  if (!preset || preset.id === 'asli') return 'none';
  const t = Math.max(0, Math.min(1, intensityPct / 100));
  const b = 1 + (preset.brightness - 1) * t;
  const c = 1 + (preset.contrast - 1) * t;
  const s = 1 + (preset.saturate - 1) * t;
  const sep = preset.sepia * t;
  const gs = preset.grayscale * t;
  const hue = preset.hueRotate * t;

  const parts = [
    `brightness(${b.toFixed(3)})`,
    `contrast(${c.toFixed(3)})`,
    `saturate(${s.toFixed(3)})`,
  ];
  if (sep > 0.005) parts.push(`sepia(${sep.toFixed(3)})`);
  if (gs > 0.005) parts.push(`grayscale(${gs.toFixed(3)})`);
  if (Math.abs(hue) > 0.2) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  return parts.join(' ');
};

export const buildClipCssFilter = (clip: Partial<ClipItem>): string => {
  const bright = (clip.brightness ?? 100) / 100;
  const contr = (clip.contrast ?? 100) / 100;
  const sat = (clip.saturation ?? 100) / 100;
  const filterId = clip.videoFilterId || 'asli';
  const intensity = clip.videoFilterIntensity ?? 85;
  const preset = VIDEO_FILTERS_CATALOG.find((p) => p.id === filterId);

  let bMult = bright;
  let cMult = contr;
  let sMult = sat;
  let sepAmt = 0;
  let gsAmt = 0;
  let hueDeg = 0;

  if (preset && preset.id !== 'asli') {
    const t = Math.max(0, Math.min(1, intensity / 100));
    bMult *= 1 + (preset.brightness - 1) * t;
    cMult *= 1 + (preset.contrast - 1) * t;
    sMult *= 1 + (preset.saturate - 1) * t;
    sepAmt = preset.sepia * t;
    gsAmt = preset.grayscale * t;
    hueDeg = preset.hueRotate * t;
  }

  const isNeutral =
    Math.abs(bMult - 1) < 0.004 &&
    Math.abs(cMult - 1) < 0.004 &&
    Math.abs(sMult - 1) < 0.004 &&
    sepAmt <= 0.005 &&
    gsAmt <= 0.005 &&
    Math.abs(hueDeg) <= 0.2;

  if (isNeutral) return 'none';

  const tokens = [
    `brightness(${bMult.toFixed(3)})`,
    `contrast(${cMult.toFixed(3)})`,
    `saturate(${sMult.toFixed(3)})`,
  ];
  if (sepAmt > 0.005) tokens.push(`sepia(${sepAmt.toFixed(3)})`);
  if (gsAmt > 0.005) tokens.push(`grayscale(${gsAmt.toFixed(3)})`);
  if (Math.abs(hueDeg) > 0.2) tokens.push(`hue-rotate(${hueDeg.toFixed(1)}deg)`);
  return tokens.join(' ');
};
