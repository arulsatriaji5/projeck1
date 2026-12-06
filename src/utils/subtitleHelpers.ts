const SUBTITLE_STOP_WORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'untuk', 'pada', 'dengan', 'adalah', 'atau',
  'juga', 'kalau', 'jika', 'jadi', 'karena', 'agar', 'supaya', 'bisa', 'akan', 'sudah', 'belum',
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'it', 'for', 'that', 'this', 'with', 'on', 'at',
]);

export function stripSubtitleWordPunct(word: string): string {
  return String(word || '').replace(/^[^\w\u00C0-\u024F]+|[^\w\u00C0-\u024F]+$/g, '');
}

export function pickBestHighlightWordClient(
  textOrWords: string | string[],
  preferredWord?: string
): string {
  const rawTokens = Array.isArray(textOrWords)
    ? textOrWords.map((w) => String(w || '').trim()).filter(Boolean)
    : String(textOrWords || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

  if (rawTokens.length === 0) return '';

  const fullText = rawTokens.join(' ');
  const prefRaw = String(preferredWord || '').trim();
  if (prefRaw) {
    const escaped = prefRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const exactSubMatch = fullText.match(new RegExp(escaped, 'i'));
    if (exactSubMatch && exactSubMatch[0]) {
      return exactSubMatch[0];
    }

    const prefClean = stripSubtitleWordPunct(prefRaw.split(/\s+/)[0] || '').toLowerCase();
    if (prefClean) {
      for (const tok of rawTokens) {
        if (stripSubtitleWordPunct(tok).toLowerCase() === prefClean) {
          return stripSubtitleWordPunct(tok) || tok;
        }
      }
      if (prefClean.length >= 3) {
        for (const tok of rawTokens) {
          const cleanTok = stripSubtitleWordPunct(tok).toLowerCase();
          if (cleanTok && (cleanTok.includes(prefClean) || prefClean.includes(cleanTok))) {
            return stripSubtitleWordPunct(tok) || tok;
          }
        }
      }
    }
  }

  let bestWord = stripSubtitleWordPunct(rawTokens[rawTokens.length - 1]) || rawTokens[rawTokens.length - 1] || rawTokens[0];
  let bestScore = -1;

  for (const tok of rawTokens) {
    const clean = stripSubtitleWordPunct(tok);
    if (!clean) continue;
    const lower = clean.toLowerCase();
    const isUpperKey = clean.length >= 2 && clean === clean.toUpperCase() && /[A-Z\u00C0-\u024F]/.test(clean);
    const hasDigit = /\d/.test(clean);
    const score =
      clean.length +
      (clean.length >= 4 ? 4 : 0) +
      (isUpperKey ? 4 : 0) +
      (hasDigit ? 4 : 0) +
      (SUBTITLE_STOP_WORDS.has(lower) ? 0 : 3);

    if (score > bestScore) {
      bestScore = score;
      bestWord = clean;
    }
  }

  return bestWord || rawTokens[0] || '';
}

const BLUE_FILL_TEMPLATE_IDS = new Set([
  'blue_pill_1baris',
  'royal_highlight',
  'gradient_blue_sky',
  'blue_pill_highlight',
]);

export function isBlueFillSubtitleConfig(cfg?: {
  templateId?: string;
  bgColor?: string;
  bgGradient?: string;
  singleLine?: boolean;
} | null): boolean {
  if (!cfg) return false;
  if (cfg.singleLine) return true;
  if (cfg.templateId && BLUE_FILL_TEMPLATE_IDS.has(cfg.templateId)) return true;
  const bg = String(cfg.bgColor || '').toLowerCase();
  const grad = String(cfg.bgGradient || '').toLowerCase();
  return (
    bg.includes('#2563eb') ||
    bg.includes('37, 99, 235') ||
    grad.includes('#2563eb') ||
    grad.includes('37, 99, 235')
  );
}

export function splitLongCaptionsIntoShortPhrases<
  T extends { id: string; start: number; end: number; text: string; highlight?: string; highlightWord?: string }
>(captions: T[], maxWords = 4): T[] {
  if (!Array.isArray(captions) || captions.length === 0) return [];
  const capMax = Math.max(2, Math.min(4, maxWords));
  const result: T[] = [];

  for (const cap of captions) {
    const words = String(cap.text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length <= capMax) {
      result.push(cap);
      continue;
    }

    const groups: string[][] = [];
    let idx = 0;
    while (idx < words.length) {
      const remaining = words.length - idx;
      if (remaining <= capMax) {
        groups.push(words.slice(idx));
        break;
      }
      if (remaining === 5) {
        groups.push(words.slice(idx, idx + 3));
        groups.push(words.slice(idx + 3));
        break;
      }
      const take = capMax >= 3 ? 3 : capMax;
      groups.push(words.slice(idx, idx + take));
      idx += take;
    }

    const totalDur = Math.max(0.4, cap.end - cap.start);
    const weights = groups.map((grp) =>
      grp.reduce((sum, w) => sum + Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length + 1), 0)
    );
    const totalWeight = Math.max(1, weights.reduce((a, b) => a + b, 0));

    let cursor = cap.start;
    groups.forEach((grp, gIdx) => {
      const frac = weights[gIdx] / totalWeight;
      const nextCursor =
        gIdx === groups.length - 1
          ? cap.end
          : Math.round(Math.min(cap.end, cursor + totalDur * frac) * 100) / 100;
      const phrase = grp.join(' ');
      result.push({
        ...cap,
        id: `${cap.id}-p${gIdx + 1}`,
        start: Math.round(cursor * 100) / 100,
        end: Math.max(Math.round((cursor + 0.15) * 100) / 100, nextCursor),
        text: phrase,
        highlight: pickBestHighlightWordClient(grp, cap.highlight || cap.highlightWord),
      });
      cursor = nextCursor;
    });
  }

  return result;
}

