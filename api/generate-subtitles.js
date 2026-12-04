import { GoogleGenAI, Type } from "@google/genai";

function getOrderedGeminiApiKeys() {
  return Array.from(
    new Set(
      [process.env.GEMINI_API, process.env.GEMINI_API_KEY]
        .filter((v) => typeof v === "string" && v.trim() && !/^(MY_GEMINI_API_KEY|YOUR_GEMINI_API_KEY|REPLACE_ME|undefined|null)$/i.test(v.trim()))
        .map((v) => v.trim())
    )
  );
}

function getGeminiApiKey() {
  return getOrderedGeminiApiKeys()[0] || "";
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method tidak diizinkan." });
  }

  try {
    const {
      audioBase64,
      audioMimeType = "audio/wav",
      youtubeUrl,
      videoId,
      startSec = 0,
      endSec = 30,
      fileName = "Clip Video",
    } = req.body || {};

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return res.status(500).json({
        success: false,
        code: "NO_API_KEY",
        error: "GEMINI_API_KEY belum dikonfigurasi di server (Settings > Secrets).",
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
        error: "Kirimkan audio video lokal atau tautan YouTube yang valid untuk membuat subtitle otomatis.",
      });
    }

    const sSec = Math.max(0, Number(startSec) || 0);
    const eSec = Math.max(sSec + 1, Number(endSec) || (sSec + 30));

    const prompt = `Anda adalah pembuat subtitle verbatim presisi tinggi untuk video pendek (TikTok/Reels/Shorts).
Dengarkan audio dari "${fileName || "Video"}" khususnya pada rentang waktu ${sSec.toFixed(1)} detik hingga ${eSec.toFixed(1)} detik.
Tugas Anda:
1. Transkripsikan ucapan pembicara secara 100% verbatim sesuai bahasa asli yang diucapkan (Indonesia, Inggris, atau campur/code-switching) tanpa meringkas atau mengarang.
2. Pecah menjadi blok subtitle pendek yang enak dibaca (2 hingga 5 kata utuh per blok).
3. Berikan start_sec dan end_sec akurat dalam detik absolut pada audio asli (rentang ${sSec.toFixed(1)} sampai ${eSec.toFixed(1)}, tanpa tumpang tindih).
4. Hindari pengulangan kata/gagap yang tidak perlu dan jangan memotong kata di tengah.`;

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

    const candidateKeys = getOrderedGeminiApiKeys();
    const candidateModels = ["gemini-2.5-flash", "gemini-3.1-flash-lite", "gemini-4-hydrogen"];
    const subSchema = {
      type: Type.OBJECT,
      properties: {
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
        },
      },
      required: ["subtitles"],
    };
    let resp = null;
    let lastErr = null;
    outer: for (let mIdx = 0; mIdx < candidateModels.length; mIdx++) {
      const modelName = candidateModels[mIdx];
      const baseCfg = {
        responseMimeType: "application/json",
        responseSchema: subSchema,
      };
      if (!/^gemini-[34]/.test(modelName)) {
        baseCfg.temperature = 0.0;
      }
      for (let i = 0; i < candidateKeys.length; i++) {
        const ai = new GoogleGenAI({
          apiKey: candidateKeys[i],
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build",
            },
          },
        });
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            resp = await ai.models.generateContent({
              model: modelName,
              contents: [...mediaParts, { text: prompt }],
              config: baseCfg,
            });
            break outer;
          } catch (e) {
            lastErr = e;
            const st = Number(e?.status || e?.code || 0);
            const msg = String(e?.message || e || "");
            const isAuth = st === 401 || st === 403 || /PERMISSION_DENIED|API_KEY_INVALID|API key/i.test(msg);
            const isRate = st === 429 || st === 503 || /429|RESOURCE_EXHAUSTED|UNAVAILABLE|quota|rate/i.test(msg);
            const isNotFound = st === 404 || /NOT_FOUND|is not found/i.test(msg);
            if (isAuth) break;
            if (isNotFound) continue outer;
            if (isRate && attempt === 0) {
              await new Promise((r) => setTimeout(r, 2000));
              continue;
            }
            if (!isRate && !isAuth) throw e;
            break;
          }
        }
      }
    }
    if (!resp && lastErr) throw lastErr;

    const rawJson = (resp.text || "").trim();
    const parsed = JSON.parse(rawJson.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim());
    const subtitles = Array.isArray(parsed?.subtitles) ? parsed.subtitles : [];

    return res.json({
      success: true,
      subtitles,
    });
  } catch (err) {
    const rawMsg = String(err?.message || err || "");
    const status = Number(err?.status || err?.code || 0);
    const isQuota = status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg);
    return res.status(isQuota ? 429 : 500).json({
      success: false,
      code: isQuota ? "QUOTA_EXCEEDED" : undefined,
      error: isQuota
        ? "Kuota API Gemini habis. Silakan coba lagi nanti."
        : rawMsg || "Gagal membuat subtitle otomatis.",
    });
  }
}
