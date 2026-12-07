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

export interface SubtitleWordTimingState {
  activeWordIdx: number;
  wordStart: number;
  wordEnd: number;
  wordDuration: number;
  wordElapsed: number;
}

export function computeWordPopScale(wordElapsed: number): number {
  const t = Math.min(1, Math.max(0, Number(wordElapsed) || 0) / 0.16);
  if (t < 0.48) {
    return 0.72 + (1.14 - 0.72) * (t / 0.48);
  }
  return 1.14 - 0.14 * ((t - 0.48) / 0.52);
}

export function splitGoldActiveTwoRows(words: string[]): { w: string; idx: number }[][] {
  if (!Array.isArray(words) || words.length === 0) return [];
  if (words.length <= 2) {
    return [words.map((w, idx) => ({ w, idx }))];
  }
  let bestSplit = Math.ceil(words.length / 2);
  let bestDiff = Infinity;
  for (let s = 1; s < words.length; s++) {
    const leftLen = words.slice(0, s).join(' ').length;
    const rightLen = words.slice(s).join(' ').length;
    const diff = Math.abs(leftLen - rightLen);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = s;
    }
  }
  return [
    words.slice(0, bestSplit).map((w, k) => ({ w, idx: k })),
    words.slice(bestSplit).map((w, k) => ({ w, idx: bestSplit + k })),
  ];
}

export function splitStackedKineticRows(words: string[]): { w: string; idx: number }[][] {
  const n = words.length;
  if (n <= 1) {
    return [words.map((w, idx) => ({ w, idx }))];
  }
  if (n <= 3) {
    return words.map((w, idx) => [{ w, idx }]);
  }
  if (n === 4) {
    return [
      words.slice(0, 2).map((w, k) => ({ w, idx: k })),
      words.slice(2).map((w, k) => ({ w, idx: 2 + k })),
    ];
  }
  const r1 = Math.ceil(n / 3);
  const r2 = Math.ceil((n - r1) / 2);
  return [
    words.slice(0, r1).map((w, k) => ({ w, idx: k })),
    words.slice(r1, r1 + r2).map((w, k) => ({ w, idx: r1 + k })),
    words.slice(r1 + r2).map((w, k) => ({ w, idx: r1 + r2 + k })),
  ].filter((row) => row.length > 0);
}

export function findKeywordTokenIndex(words: string[], preferredWord?: string): number {
  if (!Array.isArray(words) || words.length <= 1) return 0;
  const target = pickBestHighlightWordClient(words, preferredWord);
  const targetClean = stripSubtitleWordPunct(target).toLowerCase();
  if (targetClean) {
    for (let i = 0; i < words.length; i++) {
      if (stripSubtitleWordPunct(words[i]).toLowerCase() === targetClean) return i;
    }
    for (let i = 0; i < words.length; i++) {
      const wClean = stripSubtitleWordPunct(words[i]).toLowerCase();
      if (wClean && (wClean.includes(targetClean) || targetClean.includes(wClean))) return i;
    }
  }
  return Math.floor(words.length / 2);
}

export function getSubtitleWordTimingState(
  params: {
    text: string;
    start: number;
    end: number;
    words?: { word: string; start: number; end: number }[];
  },
  curTime: number
): SubtitleWordTimingState {
  const tokens = String(params.text || '').trim().split(/\s+/).filter(Boolean);
  const sStart = Number(params.start) || 0;
  const sEnd = Math.max(sStart + 0.1, Number(params.end) || sStart + 2.0);
  if (tokens.length <= 1) {
    return {
      activeWordIdx: 0,
      wordStart: sStart,
      wordEnd: sEnd,
      wordDuration: Math.max(0.1, sEnd - sStart),
      wordElapsed: Math.max(0, curTime - sStart),
    };
  }

  const intervals: { start: number; end: number }[] = [];
  const explicitWords = Array.isArray(params.words) ? params.words : [];
  if (explicitWords.length === tokens.length) {
    let prevEnd = sStart;
    for (let i = 0; i < explicitWords.length; i++) {
      const ew = explicitWords[i];
      const ws = Math.max(prevEnd, Math.min(sEnd - 0.04, Number(ew.start) || prevEnd));
      const we =
        i === explicitWords.length - 1
          ? sEnd
          : Math.max(ws + 0.04, Math.min(sEnd, Number(ew.end) || ws + 0.12));
      intervals.push({ start: ws, end: we });
      prevEnd = we;
    }
  } else {
    const weights = tokens.map((w) => {
      const cleanLen = stripSubtitleWordPunct(w).length;
      return Math.max(2, cleanLen + 1.5);
    });
    const totalW = Math.max(1, weights.reduce((acc, v) => acc + v, 0));
    const dur = Math.max(0.1, sEnd - sStart);
    let cursor = sStart;
    for (let i = 0; i < tokens.length; i++) {
      const frac = weights[i] / totalW;
      const nextCursor = i === tokens.length - 1 ? sEnd : Math.min(sEnd, cursor + dur * frac);
      intervals.push({ start: cursor, end: Math.max(cursor + 0.02, nextCursor) });
      cursor = nextCursor;
    }
  }

  let activeIdx = 0;
  if (curTime >= sEnd) {
    activeIdx = intervals.length - 1;
  } else if (curTime > sStart) {
    for (let i = 0; i < intervals.length; i++) {
      if (curTime < intervals[i].end || i === intervals.length - 1) {
        activeIdx = i;
        break;
      }
    }
  }

  const activeIv = intervals[activeIdx] || { start: sStart, end: sEnd };
  return {
    activeWordIdx: activeIdx,
    wordStart: activeIv.start,
    wordEnd: activeIv.end,
    wordDuration: Math.max(0.05, activeIv.end - activeIv.start),
    wordElapsed: Math.max(0, curTime - activeIv.start),
  };
}


