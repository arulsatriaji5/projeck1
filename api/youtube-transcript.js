// api/youtube-transcript.js
import { GoogleGenAI, Type } from "@google/genai";

export function extractYouTubeVideoId(rawUrl = "") {
  const match = String(rawUrl || "").match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

function extractPlayerResponseFromHtml(html = "") {
  const marker = html.match(/ytInitialPlayerResponse\s*=\s*/);
  if (marker && typeof marker.index === "number") {
    const startIdx = html.indexOf("{", marker.index);
    if (startIdx !== -1) {
      let depth = 0;
      let inStr = false;
      let escaped = false;
      for (let i = startIdx; i < html.length; i++) {
        const ch = html[i];
        if (inStr) {
          if (escaped) {
            escaped = false;
          } else if (ch === "\\") {
            escaped = true;
          } else if (ch === '"') {
            inStr = false;
          }
          continue;
        }
        if (ch === '"') {
          inStr = true;
        } else if (ch === "{") {
          depth++;
        } else if (ch === "}") {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(html.slice(startIdx, i + 1));
            } catch {
              break;
            }
          }
        }
      }
    }
  }
  const simpleMatch = html.match(/ytInitialPlayerResponse\s*=\s*(\{.+?\});/s);
  if (simpleMatch) {
    try {
      return JSON.parse(simpleMatch[1]);
    } catch {
      return null;
    }
  }
  return null;
}

async function fetchTier1Captions(videoId, cleanUrl) {
  let title = "";
  let durationSeconds = 0;
  let tracks = [];

  try {
    const [pageRes, oembedRes] = await Promise.all([
      fetch(cleanUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        },
      }),
      fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`).catch(() => null),
    ]);

    if (oembedRes && oembedRes.ok) {
      const oembedJson = await oembedRes.json().catch(() => null);
      if (oembedJson?.title) title = String(oembedJson.title);
    }

    if (pageRes.ok) {
      const html = await pageRes.text();
      const playerData = extractPlayerResponseFromHtml(html);
      if (playerData) {
        if (playerData?.videoDetails?.title) {
          title = String(playerData.videoDetails.title);
        }
        if (playerData?.videoDetails?.lengthSeconds) {
          durationSeconds = Number(playerData.videoDetails.lengthSeconds || 0);
        }
        tracks = playerData?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      } else {
        const tracksMatch = html.match(/"captionTracks"\s*:\s*(\[.*?\])/);
        if (tracksMatch) {
          try {
            tracks = JSON.parse(tracksMatch[1]);
          } catch {
            tracks = [];
          }
        }
      }
    }
  } catch {
    return {
      ok: false,
      fallbackToGeminiUri: true,
      videoId,
      cleanUrl,
      title: title || `YouTube (${videoId})`,
      durationSeconds,
      segments: [],
    };
  }

  if (!Array.isArray(tracks) || tracks.length === 0) {
    return {
      ok: false,
      fallbackToGeminiUri: true,
      videoId,
      cleanUrl,
      title: title || `YouTube (${videoId})`,
      durationSeconds,
      segments: [],
    };
  }

  const selectedTrack =
    tracks.find((t) => t?.languageCode === "id" && t?.kind !== "asr") ||
    tracks.find((t) => t?.languageCode === "id") ||
    tracks.find((t) => String(t?.languageCode || "").startsWith("en") && t?.kind !== "asr") ||
    tracks.find((t) => String(t?.languageCode || "").startsWith("en")) ||
    tracks[0];

  if (!selectedTrack?.baseUrl) {
    return {
      ok: false,
      fallbackToGeminiUri: true,
      videoId,
      cleanUrl,
      title: title || `YouTube (${videoId})`,
      durationSeconds,
      segments: [],
    };
  }

  try {
    const captionUrl = `${selectedTrack.baseUrl}${selectedTrack.baseUrl.includes("?") ? "&" : "?"}fmt=json3`;
    const captionRes = await fetch(captionUrl);
    if (!captionRes.ok) {
      throw new Error(`HTTP ${captionRes.status}`);
    }
    const captionJson = await captionRes.json();
    const segments = (captionJson?.events || [])
      .filter((ev) => Array.isArray(ev?.segs))
      .map((ev) => {
        const start = Number(((ev.tStartMs || 0) / 1000).toFixed(2));
        const dur = Number(((ev.dDurationMs || 2000) / 1000).toFixed(2));
        const text = ev.segs
          .map((s) => s?.utf8 || "")
          .join("")
          .replace(/\s+/g, " ")
          .trim();
        return { start, end: Number((start + Math.max(0.2, dur)).toFixed(2)), text };
      })
      .filter((seg) => seg.text.length > 0 && seg.text !== "\n");

    const maxSegEnd = segments.reduce((m, s) => Math.max(m, s.end), 0);
    return {
      ok: segments.length > 0,
      fallbackToGeminiUri: segments.length === 0,
      videoId,
      cleanUrl,
      title: title || `YouTube (${videoId})`,
      durationSeconds: durationSeconds || Math.round(maxSegEnd),
      segments,
    };
  } catch {
    return {
      ok: false,
      fallbackToGeminiUri: true,
      videoId,
      cleanUrl,
      title: title || `YouTube (${videoId})`,
      durationSeconds,
      segments: [],
    };
  }
}

async function fetchTier2GeminiFileUri(videoId, cleanUrl, fallbackTitle = "") {
  const apiKey =
    (typeof process.env.GEMINI_API === "string" && process.env.GEMINI_API.trim()) ||
    (typeof process.env.GEMINI_API_KEY === "string" && !/^(MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY|REPLACE_ME)$/i.test(process.env.GEMINI_API_KEY.trim()) && process.env.GEMINI_API_KEY.trim()) ||
    "";

  if (!apiKey) {
    const err = new Error("API Key Gemini belum diisi di Settings > Secrets.");
    err.statusCode = 500;
    err.code = "NO_API_KEY";
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });

  const prompt = `Transkripsikan video YouTube ini (${cleanUrl}) secara verbatim 100% sesuai bahasa yang diucapkan pembicara (Indonesia, Inggris, atau campuran) dari detik 0 hingga akhir video.
Kelompokkan per kalimat atau klausa alami dengan timestamp akurat (start dan end dalam detik).
Kembalikan JSON murni dengan format:
- title: judul video yang akurat
- durationSeconds: total durasi video dalam detik
- segments: array [{ start, end, text }]`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      { fileData: { fileUri: cleanUrl } },
      { text: prompt },
    ],
    config: {
      temperature: 0.0,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          durationSeconds: { type: Type.NUMBER },
          segments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                start: { type: Type.NUMBER },
                end: { type: Type.NUMBER },
                text: { type: Type.STRING },
              },
              required: ["start", "end", "text"],
            },
          },
        },
        required: ["title", "durationSeconds", "segments"],
      },
    },
  });

  const parsed = JSON.parse((response.text || "{}").trim());
  const segments = (Array.isArray(parsed?.segments) ? parsed.segments : [])
    .map((s) => {
      const start = Math.max(0, Number(s?.start) || 0);
      const end = Math.max(start + 0.25, Number(s?.end) || start + 2);
      const text = String(s?.text || "").replace(/\s+/g, " ").trim();
      return {
        start: Number(start.toFixed(2)),
        end: Number(end.toFixed(2)),
        text,
      };
    })
    .filter((s) => s.text.length > 0);

  const maxSegEnd = segments.reduce((m, s) => Math.max(m, s.end), 0);
  return {
    ok: segments.length > 0,
    fallbackToGeminiUri: false,
    source: "gemini_uri",
    videoId,
    cleanUrl,
    title: String(parsed?.title || fallbackTitle || `YouTube (${videoId})`).trim(),
    durationSeconds: Math.max(Number(parsed?.durationSeconds) || 0, Math.round(maxSegEnd)),
    segments,
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  try {
    const rawUrl = String(req.query?.url || req.body?.url || "").trim();
    const videoId = extractYouTubeVideoId(rawUrl);

    if (!videoId) {
      return res.status(400).json({ ok: false, error: "Link YouTube tidak valid." });
    }

    const cleanUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const wantGeminiFallback =
      req.method === "POST" ||
      req.query?.fallback === "gemini" ||
      Boolean(req.body?.useGeminiFallback);

    const tier1 = await fetchTier1Captions(videoId, cleanUrl);
    if (tier1.ok && tier1.segments.length > 0) {
      return res.status(200).json({
        ...tier1,
        source: "captions",
      });
    }

    if (!wantGeminiFallback) {
      return res.status(200).json(tier1);
    }

    // Tier 2: Gemini 2.5 Flash multimodal fileUri fallback
    const tier2 = await fetchTier2GeminiFileUri(videoId, cleanUrl, tier1.title);
    if (!tier2.ok || tier2.segments.length === 0) {
      return res.status(400).json({
        ok: false,
        videoId,
        cleanUrl,
        error: "Video YouTube tidak memiliki ucapan yang dapat disalin atau video tidak dapat diakses.",
      });
    }

    return res.status(200).json(tier2);
  } catch (err) {
    const rawMsg = String(err?.message || err || "");
    const status = Number(err?.statusCode || err?.status || err?.code) || 500;
    if (err?.code === "NO_API_KEY" || status === 401 || status === 403 || /API_KEY_INVALID|API key/i.test(rawMsg)) {
      return res.status(status === 401 ? 401 : 403).json({
        ok: false,
        code: "NO_API_KEY",
        error: "API Key Gemini belum diisi di Settings > Secrets atau tidak valid.",
      });
    }
    if (status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
      return res.status(429).json({
        ok: false,
        code: "QUOTA_EXCEEDED",
        error: "Kuota API Gemini habis, coba lagi nanti.",
      });
    }
    if (/private|unavailable|restricted|not found|404/i.test(rawMsg)) {
      return res.status(400).json({
        ok: false,
        error: "Video YouTube ini bersifat pribadi, dihapus, atau dibatasi sehingga tidak dapat diakses.",
      });
    }
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      ok: false,
      error: rawMsg || "Gagal memproses transkrip video YouTube.",
    });
  }
}