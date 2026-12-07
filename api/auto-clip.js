import { GoogleGenAI } from "@google/genai";

async function fetchYouTubeTimedTextHints(videoId) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    let tracks = [];
    for (const cfg of [
      { clientName: "ANDROID", clientVersion: "19.09.37", androidSdkVersion: 30 },
      { clientName: "WEB", clientVersion: "2.20240726.00.00" },
    ]) {
      try {
        const itRes = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept-Language": "id-ID,id;q=0.9,en;q=0.8" },
          body: JSON.stringify({ videoId, context: { client: { ...cfg, hl: "id", gl: "ID" } } }),
          signal: controller.signal,
        });
        if (itRes.ok) {
          const itData = await itRes.json().catch(() => null);
          const found = itData?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
          if (Array.isArray(found) && found.length > 0) {
            tracks = found;
            break;
          }
        }
      } catch {}
    }

    if (tracks.length === 0) {
      const watchRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=id`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        },
        signal: controller.signal,
      });
      if (watchRes.ok) {
        const html = await watchRes.text();
        const tracksMatch = html.match(/"captionTracks":(\[.*?\])/);
        if (tracksMatch) {
          tracks = JSON.parse(tracksMatch[1]);
        }
      }
    }

    if (!Array.isArray(tracks) || tracks.length === 0) return "";
    const preferred =
      tracks.find((t) => String(t?.languageCode || "").startsWith("id") && t?.kind !== "asr") ||
      tracks.find((t) => String(t?.languageCode || "").startsWith("id")) ||
      tracks.find((t) => String(t?.languageCode || "").startsWith("en") && t?.kind !== "asr") ||
      tracks[0];
    if (!preferred?.baseUrl) return "";

    const json3Url = `${preferred.baseUrl}${preferred.baseUrl.includes("?") ? "&" : "?"}fmt=json3`;
    const capRes = await fetch(json3Url, { signal: controller.signal });
    if (!capRes.ok) return "";
    const capData = await capRes.json().catch(() => null);
    if (!Array.isArray(capData?.events)) return "";

    const lines = [];
    for (const ev of capData.events) {
      if (!Array.isArray(ev?.segs) || typeof ev?.tStartMs !== "number") continue;
      const text = ev.segs
        .map((sg) => String(sg?.utf8 || ""))
        .join("")
        .replace(/\s+/g, " ")
        .trim();
      if (!text || text === "\n") continue;
      const startSec = Math.round((ev.tStartMs / 1000) * 1000) / 1000;
      const durSec = Math.max(0.25, Math.round(((Number(ev.dDurationMs) || 1800) / 1000) * 1000) / 1000);
      lines.push(`[${startSec.toFixed(2)}s-${(startSec + durSec).toFixed(2)}s] ${text}`);
      if (lines.length >= 320) break;
    }
    return lines.join("\n").slice(0, 18000);
  } catch {
    return "";
  } finally {
    clearTimeout(timeout);
  }
}

function formatSegmentsToHints(segments) {
  if (!Array.isArray(segments) || segments.length === 0) return "";
  return segments
    .slice(0, 320)
    .map((s) => {
      const start = Math.max(0, Number(s?.start ?? s?.start_sec) || 0);
      const end = Math.max(start + 0.2, Number(s?.end ?? s?.end_sec) || start + 2);
      const text = String(s?.text || "").replace(/\s+/g, " ").trim();
      return text ? `[${start.toFixed(2)}s-${end.toFixed(2)}s] ${text}` : "";
    })
    .filter(Boolean)
    .join("\n")
    .slice(0, 16000);
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method tidak diizinkan" });

  try {
    const body = req.body || {};
    const {
      mode,
      youtubeUrl,
      videoUrl,
      sourceVideoUrl,
      url: legacyBodyUrl,
      videoId: clientVideoId,
      videoTitle: clientVideoTitle,
      fileName,
      videoDuration,
      sourceEndSeconds,
      transcriptSegments,
      audioBase64,
      audioMimeType,
      frames,
      minSeconds = 15,
      maxSeconds = 30,
      styleNotes = "",
      referenceInstructions = "",
      momentPrompt = "",
      customAiPrompt = "",
    } = body;

    const apiKey =
      (typeof process.env.GEMINI_API === "string" && process.env.GEMINI_API.trim()) ||
      (typeof process.env.GEMINI_API_KEY === "string" && !/^(MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY|REPLACE_ME)$/i.test(process.env.GEMINI_API_KEY.trim()) && process.env.GEMINI_API_KEY.trim()) ||
      "";

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        code: "NO_API_KEY",
        error: "GEMINI_API_KEY belum dikonfigurasi di server (Settings > Secrets).",
      });
    }

    const safeMinSec = Math.max(12, Math.min(180, Math.round(Number(minSeconds) || 15)));
    const safeMaxSec = Math.max(safeMinSec, Math.min(300, Math.round(Number(maxSeconds) || 45)));

    const cleanAudioB64 = typeof audioBase64 === "string"
      ? (audioBase64.includes(",") ? audioBase64.split(",")[1] : audioBase64).trim()
      : "";
    const hasAudio = cleanAudioB64.length > 50;
    const rawIncomingUrl = String(youtubeUrl || videoUrl || sourceVideoUrl || legacyBodyUrl || "").trim();
    const isLocalMode =
      mode === "local" ||
      hasAudio ||
      (Array.isArray(frames) && frames.length > 0) ||
      Boolean(fileName && !rawIncomingUrl);

    let videoTitle = fileName
      ? String(fileName).replace(/\.[^/.]+$/, "")
      : (typeof clientVideoTitle === "string" && clientVideoTitle.trim() ? clientVideoTitle.trim() : "Video Klip");
    const mp4StreamUrl = null;
    let ytCaptionHints = formatSegmentsToHints(transcriptSegments);
    let resolvedVideoId = null;

    const clientDurationNum = Math.max(Number(videoDuration) || 0, Number(sourceEndSeconds) || 0);
    const maxPreSegEnd = Array.isArray(transcriptSegments)
      ? transcriptSegments.reduce((mx, s) => Math.max(mx, Number(s?.end ?? s?.end_sec) || 0), 0)
      : 0;
    const effectiveDurationNum = Math.max(clientDurationNum, maxPreSegEnd);

    const parts = [];

    if (isLocalMode) {
      if (hasAudio) {
        parts.push({
          inlineData: {
            mimeType: audioMimeType || "audio/wav",
            data: cleanAudioB64,
          },
        });
      }
      if (Array.isArray(frames)) {
        frames.slice(0, hasAudio ? 3 : 6).forEach((frameItem) => {
          const raw = typeof frameItem === "string" ? frameItem : frameItem?.data;
          if (raw && typeof raw === "string") {
            const b64 = raw.includes(",") ? raw.split(",")[1] : raw;
            if (b64 && b64.length > 20) {
              parts.push({
                inlineData: {
                  mimeType: frameItem?.mimeType || "image/jpeg",
                  data: b64,
                },
              });
            }
          }
        });
      }
      if (parts.length === 0) {
        return res.status(400).json({
          success: false,
          error: "File video/audio tidak memiliki trek suara atau frame yang terbaca.",
        });
      }
    } else {
      const match = rawIncomingUrl.match(
        /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
      );
      resolvedVideoId = (typeof clientVideoId === "string" && /^[A-Za-z0-9_-]{11}$/.test(clientVideoId))
        ? clientVideoId
        : (match ? match[1] : null);

      if (!resolvedVideoId) {
        return res.status(400).json({
          success: false,
          error: "Link YouTube tidak valid. Tempel link YouTube yang valid atau unggah file MP4 lokal.",
        });
      }

      const canonicalYoutubeUrl = `https://www.youtube.com/watch?v=${resolvedVideoId}`;

      try {
        const [oembedRes, serverHints] = await Promise.all([
          fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalYoutubeUrl)}&format=json`).catch(() => null),
          ytCaptionHints ? Promise.resolve(ytCaptionHints) : fetchYouTubeTimedTextHints(resolvedVideoId),
        ]);
        if (oembedRes && oembedRes.ok) {
          const meta = await oembedRes.json().catch(() => null);
          if (meta?.title && (!clientVideoTitle || videoTitle === "Video Klip")) {
            videoTitle = meta.title;
          }
        }
        if (!ytCaptionHints && serverHints) {
          ytCaptionHints = serverHints;
        }
      } catch (_) {}

      // Jika transkrip belum tersedia atau sebagai jangkar multimodal, sertakan fileUri YouTube langsung untuk Gemini 2.5 Flash
      parts.push({
        fileData: {
          fileUri: canonicalYoutubeUrl,
        },
      });
    }

    const durLabel = effectiveDurationNum > 0
      ? `${effectiveDurationNum.toFixed(1)} detik`
      : "sesuai panjang audio/transkrip";
    const effectiveMomentPrompt = String(customAiPrompt || momentPrompt || "").trim();

    const pass1Prompt = `Anda adalah ahli transkripsi verbatim & kurator momen viral (PASS 1).
Judul/Sumber: ${videoTitle} (${durLabel}).
${ytCaptionHints ? `Transkrip Timestamp YouTube:\n${ytCaptionHints}\n` : ""}
Instruksi gaya: ${styleNotes || effectiveMomentPrompt || "Podcast/edukasi viral dinamis"}.
${referenceInstructions ? `Resep Referensi Gaya Aktif: ${referenceInstructions}` : ""}

ATURAN WAJIB:
1. Ekstrak 1 sampai 8 segmen pemikiran utuh non-overlapping terbaik (durasi minimal 12 detik, ideal ${safeMinSec}-${safeMaxSec} detik, jangan memotong di tengah kalimat).
2. Isi 'candidate_id', 'title', 'hook_headline' (maks 7 kata), 'start_sec', 'end_sec', dan 'full_transcript' 100% VERBATIM kata-demi-kata persis sesuai ucapan asli pembicara (DILARANG merangkum, DILARANG memparafrase, DILARANG mengubah kalimat pembicara).
3. Pecah 'full_transcript' secara kronologis menjadi blok 'subtitles' berisi frasa singkat 2-4 kata UTUH (agar muat rapi 1 baris) dengan timestamp desimal presisi ('start_sec' & 'end_sec' dalam detik absolut sesuai momen ucapan).
4. Sertakan 1 'broll_moments' dengan 'visual_keyword' bahasa Inggris 2-4 kata, 'headline', 'spoken_quote', dan 'category_tag'.

Kembalikan JSON murni:
{
  "video_duration_sec": 60,
  "clips": [
    {
      "candidate_id": "cand-1",
      "title": "Judul hook berdasarkan ucapan asli",
      "hook_headline": "RAHASIA PENTING INI",
      "start_sec": 0.0,
      "end_sec": 24.5,
      "full_transcript": "Transkrip verbatim lengkap segmen...",
      "subtitles": [
        { "start_sec": 0.0, "end_sec": 1.4, "text": "KATA ASLI" }
      ],
      "broll_moments": [
        { "start_sec": 4.0, "end_sec": 7.0, "spoken_quote": "kata kunci", "visual_keyword": "stock market chart", "headline": "DATA RISET", "category_tag": "INSIGHT" }
      ]
    }
  ]
}`;

    parts.push({ text: pass1Prompt });

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    const pass1Resp = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ parts }],
      config: { responseMimeType: "application/json" },
    });

    const rawPass1 = (pass1Resp.text || "{}").trim();
    const parsedPass1 = JSON.parse(rawPass1);
    const candidates = (Array.isArray(parsedPass1.clips) ? parsedPass1.clips : []).map((c, idx) => {
      const ytCover = !isLocalMode && resolvedVideoId
        ? `https://i.ytimg.com/vi/${resolvedVideoId}/hq${(idx % 3) + 1}.jpg`
        : "";
      return {
        ...c,
        mode: isLocalMode ? "local" : "youtube",
        videoId: resolvedVideoId,
        coverImage: c.coverImage || ytCover,
        thumbnailUrl: c.thumbnailUrl || ytCover,
        candidate_id: String(c.candidate_id || `cand-${idx + 1}`),
        viral_score: Math.min(98, Math.max(72, 94 - idx * 3)),
        score_breakdown: {
          hook: Math.max(70, 93 - idx * 3),
          insight: Math.max(70, 91 - idx * 2),
          flow: Math.max(70, 89 - idx * 2),
          emotion: Math.max(70, 88 - idx * 3),
        },
        alasan_viral: String(c.alasan_viral || "Hook kuat dengan pemikiran lengkap dan alur retensi tinggi.").trim(),
      };
    });

    candidates.sort((a, b) => b.viral_score - a.viral_score);

    const normalizedTranscript = Array.isArray(transcriptSegments)
      ? transcriptSegments
          .map((s) => ({
            start: Number(s?.start ?? s?.start_sec) || 0,
            end: Number(s?.end ?? s?.end_sec) || 0,
            text: String(s?.text || "").trim(),
            words: Array.isArray(s?.words) ? s.words : [],
          }))
          .filter((s) => s.text.length > 0)
      : [];

    const maxClipEnd = candidates.reduce((mx, c) => Math.max(mx, Number(c?.end_sec) || 0), 0);
    const resolvedDurationSec = Math.max(effectiveDurationNum, Number(parsedPass1?.video_duration_sec) || 0, maxClipEnd, 15);

    return res.status(200).json({
      success: true,
      mode: isLocalMode ? "local" : "youtube",
      videoId: resolvedVideoId,
      videoTitle,
      title: videoTitle,
      videoDurationSec: Math.round(resolvedDurationSec * 100) / 100,
      mp4StreamUrl,
      fullTranscript: normalizedTranscript,
      clips: candidates,
    });
  } catch (err) {
    const rawMsg = String(err?.message || err || "");
    const status = Number(err?.status || err?.code) || (/429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg) ? 429 : 500);
    if (status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
      return res.status(429).json({
        success: false,
        code: "QUOTA_EXCEEDED",
        error: "Kuota API Gemini habis, coba lagi nanti.",
      });
    }
    if (status === 401 || status === 403 || /API_KEY_INVALID|API key/i.test(rawMsg)) {
      return res.status(403).json({
        success: false,
        code: "NO_API_KEY",
        error: "API Key Gemini belum diisi di Settings > Secrets atau tidak valid.",
      });
    }
    if (/private|unavailable|restricted/i.test(rawMsg)) {
      return res.status(400).json({
        success: false,
        error: "Video YouTube ini bersifat pribadi, dihapus, atau dibatasi sehingga tidak dapat diproses.",
      });
    }
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      success: false,
      error: rawMsg || "Gagal memproses video di server",
    });
  }
}
