import { GoogleGenAI, Type } from "@google/genai";

function getGeminiApiKey() {
  return (
    (typeof process.env.GEMINI_API_KEY === "string" && process.env.GEMINI_API_KEY.trim()) ||
    (typeof process.env.GEMINI_API === "string" && process.env.GEMINI_API.trim()) ||
    ""
  );
}

const LOCATE_QUOTE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    found: {
      type: Type.BOOLEAN,
      description: "true jika kutipan atau makna kalimat pembicara ditemukan di dalam audio/video, false jika tidak ada.",
    },
    startSeconds: {
      type: Type.NUMBER,
      description: "Detik mulai ucapan kutipan tersebut dalam audio yang dikirim (relatif 0 terhadap awal audio ini).",
    },
    endSeconds: {
      type: Type.NUMBER,
      description: "Detik selesai kalimat/kutipan tersebut dalam audio yang dikirim.",
    },
    matchedTranscript: {
      type: Type.STRING,
      description: "Transkrip verbatim ucapan pada rentang tersebut.",
    },
    subtitles: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          start_sec: { type: Type.NUMBER },
          end_sec: { type: Type.NUMBER },
          text: { type: Type.STRING },
        },
        required: ["start_sec", "end_sec", "text"],
      },
      description: "Blok subtitle verbatim pendek (2-5 kata per blok) dengan timestamp akurat dalam detik (start_sec, end_sec) di dalam rentang startSeconds..endSeconds.",
    },
  },
  required: ["found", "startSeconds", "endSeconds", "matchedTranscript", "subtitles"],
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method tidak diizinkan." });
  }

  try {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return res.status(400).json({
        success: false,
        code: "NO_API_KEY",
        error: "GEMINI_API_KEY belum dikonfigurasi di server (Settings > Secrets).",
      });
    }

    const {
      quoteText = "",
      audioBase64 = "",
      audioMimeType = "audio/wav",
      audioOffsetSeconds = 0,
      videoDurationSeconds = 0,
      youtubeUrl = "",
      videoId = "",
    } = req.body || {};

    const cleanQuote = String(quoteText || "").trim();
    if (!cleanQuote) {
      return res.status(400).json({
        success: false,
        error: "Teks kutipan (Kutipan Inti) tidak boleh kosong.",
      });
    }

    const cleanAudioB64 = typeof audioBase64 === "string"
      ? (audioBase64.includes(",") ? audioBase64.split(",")[1] : audioBase64).trim()
      : "";
    const hasAudio = cleanAudioB64.length > 50;
    const ytMatch = String(youtubeUrl || "").match(
      /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    const resolvedYtId = videoId || (ytMatch ? ytMatch[1] : "");

    if (!hasAudio && !resolvedYtId) {
      return res.status(400).json({
        success: false,
        error: "Kirimkan audio video lokal atau video YouTube yang valid untuk memindai kutipan.",
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const mediaParts = [];
    if (hasAudio) {
      mediaParts.push({
        inlineData: {
          mimeType: audioMimeType || "audio/wav",
          data: cleanAudioB64,
        },
      });
    } else if (resolvedYtId && /^[A-Za-z0-9_-]{11}$/.test(resolvedYtId)) {
      mediaParts.push({
        fileData: {
          fileUri: `https://www.youtube.com/watch?v=${resolvedYtId}`,
        },
      });
    }

    const prompt = `Anda adalah editor audio-video forensik di ClipA Studio.
Dengarkan audio yang diberikan dan temukan segmen ucapan yang paling cocok dengan Kutipan Inti berikut:
"${cleanQuote}"

Aturan ketat:
1. Cari kata-kata atau inti kalimat tersebut di dalam audio (perhitungkan variasi ejaan/imbuhan ringan jika ucapan pembicara sedikit berbeda dari catatan).
2. Jika ditemukan:
   - Set "found": true.
   - Tentukan "startSeconds" (detik awal kalimat pembuka kutipan tersebut, beri napas ~0.2s sebelum kata pertama) dan "endSeconds" (detik selesainya gagasan/kalimat kutipan tersebut secara tuntas tanpa terpotong di tengah kalimat).
   - Semua angka detik pada "startSeconds", "endSeconds", dan "subtitles" HARUS mengacu pada waktu di dalam audio yang dikirim ini (mulai dari 0.0).
   - Pecah ucapan verbatim di dalam rentang [startSeconds, endSeconds] menjadi blok "subtitles" pendek (2 hingga 5 kata utuh per blok, berurutan, tanpa tumpang tindih).
3. Jika benar-benar tidak terdengar kutipan tersebut di dalam potongan audio ini:
   - Set "found": false, startSeconds: 0, endSeconds: 0, matchedTranscript: "", subtitles: [].`;

    const resp = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [...mediaParts, { text: prompt }],
      config: {
        temperature: 0.0,
        responseMimeType: "application/json",
        responseSchema: LOCATE_QUOTE_SCHEMA,
      },
    });

    const rawJson = (resp.text || "{}").trim();
    const parsed = JSON.parse(rawJson.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim());

    const offset = Math.max(0, Number(audioOffsetSeconds) || 0);
    const found = Boolean(parsed?.found);
    if (!found) {
      return res.json({
        success: true,
        found: false,
        startSeconds: 0,
        endSeconds: 0,
        matchedTranscript: "",
        subtitles: [],
      });
    }

    let absStart = Math.max(0, offset + (Number(parsed.startSeconds) || 0));
    let absEnd = Math.max(absStart + 1.5, offset + (Number(parsed.endSeconds) || (absStart + 5)));
    const maxDur = Number(videoDurationSeconds) || 0;
    if (maxDur > 1.5) {
      absEnd = Math.min(maxDur, absEnd);
      absStart = Math.min(Math.max(0, absEnd - 1.5), absStart);
    }

    const rawSubs = Array.isArray(parsed.subtitles) ? parsed.subtitles : [];
    const shiftedSubtitles = rawSubs
      .map((s) => {
        const sAbs = Math.max(absStart, Math.min(absEnd, offset + (Number(s?.start_sec) || 0)));
        const eAbs = Math.max(sAbs + 0.12, Math.min(absEnd, offset + (Number(s?.end_sec) || sAbs + 1.2)));
        return {
          start_sec: Math.round(sAbs * 100) / 100,
          end_sec: Math.round(eAbs * 100) / 100,
          text: String(s?.text || "").trim(),
        };
      })
      .filter((s) => s.text.length > 0 && s.end_sec > s.start_sec);

    return res.json({
      success: true,
      found: true,
      startSeconds: Math.round(absStart * 100) / 100,
      endSeconds: Math.round(absEnd * 100) / 100,
      matchedTranscript: String(parsed.matchedTranscript || "").trim(),
      subtitles: shiftedSubtitles,
    });
  } catch (err) {
    const rawMsg = String(err?.message || err || "");
    const status = Number(err?.status || err?.code || 0);
    const isQuota = status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg);
    return res.status(isQuota ? 429 : 500).json({
      success: false,
      code: isQuota ? "QUOTA_EXCEEDED" : undefined,
      error: isQuota
        ? "Kuota API Gemini habis sementara (429). Tunggu beberapa detik lalu coba lagi."
        : rawMsg || "Gagal memindai audio untuk mencocokkan kutipan.",
    });
  }
}
