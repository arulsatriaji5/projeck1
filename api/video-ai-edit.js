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

const VIDEO_AI_EDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replyMessage: {
      type: Type.STRING,
      description: "Pesan konfirmasi singkat dalam Bahasa Indonesia yang ramah dan jelas mengenai edit yang dilakukan.",
    },
    actions: {
      type: Type.OBJECT,
      properties: {
        setAspectRatio: {
          type: Type.STRING,
          nullable: true,
          description: "Salah satu dari: 'Asli', '9:16', '16:9', '1:1', '4:3', '3:4', '5:8', '2:1', '2.35:1', '1.85:1', atau null jika tidak diubah.",
        },
        enableAutoReframe: {
          type: Type.BOOLEAN,
          nullable: true,
          description: "true untuk mengaktifkan pelacakan pembicara otomatis saat rasio berubah, false untuk menonaktifkan, atau null.",
        },
        setPlaybackSpeed: {
          type: Type.NUMBER,
          nullable: true,
          description: "Kecepatan pemutaran video (mis. 0.8, 1.0, 1.1, 1.2, 1.5, 2.0), atau null jika tidak diubah.",
        },
        setSubtitleTemplate: {
          type: Type.STRING,
          nullable: true,
          description: "ID preset subtitle yang tersedia: mozi_pop, single_yellow_pop, karaoke_pill, simple_clean, cyan_kinetic, chrome_glow, stacked_coral, gold_word_reveal, lime_outline, blue_pill_highlight, single_word_clean, handwritten_glow, neon_glow, atau null.",
        },
        setSubtitleHighlightColor: {
          type: Type.STRING,
          nullable: true,
          description: "Kode warna hex (mis. '#FACC15' untuk kuning, '#38BDF8' untuk biru cyan, '#EF4444' untuk merah, '#22C55E' untuk hijau, '#FFFFFF' untuk putih), atau null.",
        },
        generateAutoSubtitles: {
          type: Type.BOOLEAN,
          nullable: true,
          description: "true jika user meminta membuat/mengisi subtitle otomatis atau subtitle saat ini masih kosong, atau null.",
        },
        clearSubtitles: {
          type: Type.BOOLEAN,
          nullable: true,
          description: "true jika user meminta menghapus/menghilangkan seluruh subtitle, atau null.",
        },
        addHookOverlay: {
          type: Type.OBJECT,
          nullable: true,
          properties: {
            text: { type: Type.STRING, description: "Teks judul atau hook pembuka yang singkat dan menarik." },
            template: { type: Type.STRING, description: "ID template teks hook: default, quote_white, red_tag_quote, blue_info_banner, red_tag_box, have_a_question, modern_titles, editorial_news_card." },
            durationSeconds: { type: Type.NUMBER, description: "Durasi tampil hook dalam detik (mis. 3.5)." },
          },
          required: ["text", "template", "durationSeconds"],
          description: "Isi jika user meminta menambah judul pembuka/hook baru di layar, atau null.",
        },
        updateExistingHookText: {
          type: Type.STRING,
          nullable: true,
          description: "Teks baru untuk mengubah hook/judul pembuka yang sudah ada, atau null.",
        },
        addSfx: {
          type: Type.OBJECT,
          nullable: true,
          properties: {
            type: { type: Type.STRING, description: "Salah satu dari: whoosh, pop, ding, impact." },
            atSeconds: { type: Type.NUMBER, description: "Posisi detik munculnya SFX (mis. 0.0 untuk di awal)." },
          },
          required: ["type", "atSeconds"],
          description: "Isi jika user meminta menambah efek suara (SFX), atau null.",
        },
        trimEndSeconds: {
          type: Type.NUMBER,
          nullable: true,
          description: "Durasi akhir video dalam detik jika user meminta memotong durasi dari awal (mis. 15), atau null.",
        },
        trimRange: {
          type: Type.OBJECT,
          nullable: true,
          properties: {
            startSeconds: {
              type: Type.NUMBER,
              description: "Detik awal segmen yang ingin dipotong dan dipertahankan (mis. 1783 untuk 29:43).",
            },
            endSeconds: {
              type: Type.NUMBER,
              description: "Detik akhir segmen yang ingin dipotong dan dipertahankan (mis. 1806 untuk 30:06).",
            },
          },
          required: ["startSeconds", "endSeconds"],
          description: "Isi jika user memberikan rentang timestamp (mis. [29:43] hingga [30:06]) DAN endSeconds <= sourceDurationSeconds agar HANYA bagian [startSeconds, endSeconds] tersebut yang tersisa; jika timestamp melebihi sourceDurationSeconds, biarkan null dan gunakan matchQuoteToTrim.",
        },
        matchQuoteToTrim: {
          type: Type.STRING,
          nullable: true,
          description: "Teks Kutipan Inti/ucapan persis yang ingin dicari pada audio video untuk memotong segmen secara otomatis ketika timestamp user melebihi durasi video yang diunggah (endSeconds > sourceDurationSeconds), atau null.",
        },
        setVideoTitle: {
          type: Type.STRING,
          nullable: true,
          description: "Judul proyek/klip baru jika user menyertakan 'Judul Video' atau meminta mengubah judul video/klip, atau null.",
        },
        autoGenerateSubtitlesForTrim: {
          type: Type.BOOLEAN,
          nullable: true,
          description: "true untuk otomatis membuat subtitle sinkron (dimulai dari 0.0 detik) khusus pada segmen yang baru dipotong oleh trimRange atau matchQuoteToTrim, atau null.",
        },
        addMotionGraphic: {
          type: Type.OBJECT,
          nullable: true,
          properties: {
            type: {
              type: Type.STRING,
              description: "Salah satu dari: 'growth-chart', 'lower-third', 'callout-card', 'counter-badge'.",
            },
            title: {
              type: Type.STRING,
              description: "Judul utama motion graphic (mis. nama pembicara, judul grafik pertumbuhan, atau headline poin penting).",
            },
            subtitle: {
              type: Type.STRING,
              description: "Subjudul singkat (mis. jabatan pembicara, keterangan grafik, atau 1 baris ringkasan).",
            },
            startValue: {
              type: Type.STRING,
              nullable: true,
              description: "Nilai awal opsional (mis. '300 Rb', '0%') untuk growth-chart atau counter-badge.",
            },
            endValue: {
              type: Type.STRING,
              nullable: true,
              description: "Nilai akhir/target opsional (mis. '1 Miliar', '94%', '10x', 'Rp 500') untuk growth-chart atau counter-badge.",
            },
            accentColor: {
              type: Type.STRING,
              description: "Kode warna hex aksen (mis. '#2563EB', '#FACC15', '#10B981').",
            },
            atSeconds: {
              type: Type.NUMBER,
              description: "Detik muncul di timeline (default: posisi playhead saat ini).",
            },
            durationSeconds: {
              type: Type.NUMBER,
              description: "Durasi tampil dalam detik (default: 4).",
            },
          },
          required: ["type", "title", "subtitle", "accentColor", "atSeconds", "durationSeconds"],
          description: "Isi jika user meminta menambah grafik animasi, lower-third nama pembicara, callout card, atau badge angka berhitung Remotion, atau null.",
        },
      },
      required: [
        "setAspectRatio",
        "enableAutoReframe",
        "setPlaybackSpeed",
        "setSubtitleTemplate",
        "setSubtitleHighlightColor",
        "generateAutoSubtitles",
        "clearSubtitles",
        "addHookOverlay",
        "updateExistingHookText",
        "addSfx",
        "trimEndSeconds",
        "trimRange",
        "matchQuoteToTrim",
        "setVideoTitle",
        "autoGenerateSubtitlesForTrim",
        "addMotionGraphic",
      ],
    },
  },
  required: ["replyMessage", "actions"],
};

function extractClipNoteField(prompt, labelPattern) {
  const re = new RegExp(`(?:^|\\n)\\s*(?:[-*]\\s*)?(?:${labelPattern})\\s*[:\\-]\\s*(.+)`, "i");
  const m = prompt.match(re);
  if (!m || !m[1]) return "";
  return m[1].trim().replace(/^["""']+|["""']+$/g, "").trim();
}

function normalizeAiEditStructuredClipNotes(cleanPrompt, rawActions, sourceDurationSeconds, durationSeconds) {
  const actions = { ...(rawActions || {}) };
  const parsedTitle = extractClipNoteField(cleanPrompt, "Judul\\s*Video|Judul\\s*Klip|Title");
  const parsedHook = extractClipNoteField(cleanPrompt, "Hook\\s*Heading|Hook\\s*Pembuka|Headline\\s*Hook");
  const parsedQuote = extractClipNoteField(cleanPrompt, "Kutipan\\s*Inti|Core\\s*Quote|Kutipan");

  if (parsedTitle && !actions.setVideoTitle) {
    actions.setVideoTitle = parsedTitle;
  }
  if (parsedHook) {
    if (!actions.addHookOverlay || !actions.addHookOverlay.text) {
      actions.addHookOverlay = {
        text: parsedHook,
        template: "quote_white",
        durationSeconds: Math.max(3.5, durationSeconds || 30),
      };
    } else if (!actions.addHookOverlay.template || actions.addHookOverlay.template === "red_tag_quote") {
      actions.addHookOverlay.template = "quote_white";
    }
  }

  if (actions.trimRange && Number(actions.trimRange.endSeconds) > sourceDurationSeconds + 1.0) {
    const fallbackQuote = String(actions.matchQuoteToTrim || parsedQuote || parsedHook || "").trim();
    if (fallbackQuote) {
      actions.trimRange = null;
      actions.matchQuoteToTrim = fallbackQuote;
    } else {
      actions.trimRange.endSeconds = Math.round(sourceDurationSeconds * 100) / 100;
      actions.trimRange.startSeconds = Math.min(
        Math.max(0, actions.trimRange.endSeconds - 1.5),
        Math.max(0, Number(actions.trimRange.startSeconds) || 0)
      );
    }
  } else if (!actions.trimRange && parsedQuote && !actions.matchQuoteToTrim) {
    actions.matchQuoteToTrim = parsedQuote;
  }

  if ((actions.trimRange || actions.matchQuoteToTrim) && actions.clearSubtitles !== true) {
    if (actions.autoGenerateSubtitlesForTrim === null || actions.autoGenerateSubtitlesForTrim === undefined) {
      actions.autoGenerateSubtitlesForTrim = true;
    }
  }

  return actions;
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
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return res.status(400).json({
        success: false,
        code: "NO_API_KEY",
        error: "API Key Gemini belum diatur di server (Settings > Secrets). Tambahkan GEMINI_API_KEY untuk menggunakan AI Edit otomatis.",
      });
    }

    const { userMessage = "", projectState = {} } = req.body || {};
    const cleanPrompt = String(userMessage || "").trim();
    if (!cleanPrompt) {
      return res.status(400).json({
        success: false,
        error: "Tuliskan perintah edit video terlebih dahulu.",
      });
    }

    const durationSeconds = Math.max(1.5, Number(projectState.durationSeconds) || 30);
    const sourceDurationSeconds = Math.max(
      durationSeconds,
      Number(projectState.sourceDurationSeconds) || durationSeconds
    );

    const stateSummary = {
      currentAspectRatio: String(projectState.currentAspectRatio || "Asli"),
      durationSeconds,
      sourceDurationSeconds,
      playheadSeconds: Math.max(0, Number(projectState.playheadSeconds) || 0),
      playbackSpeed: Number(projectState.playbackSpeed) || 1.0,
      activeSubtitleStyle: String(projectState.activeSubtitleStyle || "mozi_pop"),
      subtitleCount: Number(projectState.subtitleCount) || 0,
      hookCount: Number(projectState.hookCount) || 0,
      motionGraphicCount: Number(projectState.motionGraphicCount) || 0,
      existingHookText: String(projectState.existingHookText || ""),
      transcriptSnippet: String(projectState.transcriptSnippet || "").slice(0, 1200),
    };

    const systemInstruction = `Anda adalah Asisten AI Editor Video profesional di ClipA Studio.
Tugas Anda adalah menerjemahkan instruksi bahasa natural pengguna maupun catatan klip terstruktur (Bahasa Indonesia / Inggris) menjadi aksi pengeditan timeline terstruktur.
Aturan ketat:
- WAJIB isi field di dalam "actions" sesuai seluruh instruksi atau catatan klip pengguna; JANGAN pernah hanya membalas teks tanpa mengisi "actions" ketika pengguna memberikan catatan klip, timestamp, kutipan, judul, atau perintah edit! Biarkan null hanya untuk field yang tidak relevan.
- PARSING CATATAN KLIP & TIMESTAMP TERSTRUKTUR (case-insensitive, mis. "Hook heading:", "Hook Heading:", "Judul Video:", "Kutipan Inti:", "[29:43] - [30:06]", "00:05 hingga 00:25"):
  1. Jika pengguna menempelkan catatan klip yang memuat rentang timestamp (mis. "[29:43] hingga [30:06]", "29:43 - 30:06", "01:02:10 - 01:02:40"), konversikan format [MM:SS] menjadi (MM * 60 + SS) dan [HH:MM:SS] menjadi (HH * 3600 + MM * 60 + SS) secara presisi (contoh: 29:43 = 1783 detik, 30:06 = 1806 detik).
  2. Bandingkan endSeconds hasil konversi terhadap durasi asli file video sumber (sourceDurationSeconds = ${stateSummary.sourceDurationSeconds.toFixed(1)} detik):
     - Jika endSeconds <= sourceDurationSeconds + 1.0 (file video penuh memuat rentang waktu tersebut), LANGSUNG isi "trimRange": { "startSeconds": startSeconds, "endSeconds": Math.min(endSeconds, sourceDurationSeconds) } dan biarkan "matchQuoteToTrim": null.
     - Jika endSeconds > sourceDurationSeconds + 1.0 (misalnya pengguna mengunggah rekaman layar singkat yang dimulai dari 00:00 sehingga durasi video sumber lebih pendek dari timestamp catatan), JANGAN memotong dengan timestamp salah; biarkan "trimRange": null dan WAJIB isi "matchQuoteToTrim" dengan teks "Kutipan Inti" (atau kalimat ucapan kunci yang ditulis pengguna) agar editor memindai audio video untuk menemukan & memotong segmen tersebut secara otomatis.
  3. Jika terdapat "Judul Video:" (atau perintah mengganti judul klip/proyek), isi "setVideoTitle" dengan judul tersebut secara bersih tanpa tanda kutip berlebih.
  4. Jika terdapat "Hook Heading:" / "Hook heading:" (atau judul hook pembuka untuk klip yang diekstrak), WAJIB isi "addHookOverlay" dengan { "text": "<teks Hook Heading>", "template": "quote_white", "durationSeconds": <durasi segmen hasil potongan atau 30> } agar kartu Hook Heading ("Kutipan Putih") terpasang rapi di bagian atas video sepanjang durasi klip.
  5. Saat mengekstrak atau memotong segmen video menggunakan "trimRange" atau "matchQuoteToTrim" (atau jika pengguna meminta subtitle), SELALU set "autoGenerateSubtitlesForTrim": true (kecuali user secara eksplisit meminta menghapus/tanpa subtitle) agar subtitle sinkron otomatis dibuat khusus untuk potongan tersebut.
- Untuk rasio aspek, gunakan persis salah satu dari: "Asli", "9:16", "16:9", "1:1", "4:3", "3:4", "5:8", "2:1", "2.35:1", "1.85:1".
- Untuk preset subtitle ("setSubtitleTemplate"), pilih dari: "mozi_pop", "single_yellow_pop", "karaoke_pill", "simple_clean", "cyan_kinetic", "chrome_glow", "stacked_coral", "gold_word_reveal", "lime_outline", "blue_pill_highlight", "single_word_clean", "handwritten_glow", "neon_glow".
- Jika pengguna meminta subtitle warna kuning (mis. "subtitle kuning"), set "setSubtitleHighlightColor": "#FACC15" dan jika belum ada template/gaya, boleh set "setSubtitleTemplate": "single_yellow_pop" atau "mozi_pop".
- Jika pengguna meminta membuat hook pembuka tanpa menyebut teks spesifik, buatkan teks hook viral singkat (3-7 kata) yang relevan dengan transcriptSnippet/konteks video menggunakan addHookOverlay (template: "quote_white" atau "blue_info_banner", durationSeconds: 3.5).
- Jika pengguna meminta membuat/mengisi subtitle otomatis tanpa pemotongan segmen baru, set "generateAutoSubtitles": true.
- Untuk addSfx, gunakan type "whoosh", "pop", "ding", atau "impact" dengan atSeconds dalam rentang 0 sampai durationSeconds.
- Untuk addMotionGraphic (Remotion Motion Graphics): pilih type paling sesuai ('growth-chart' untuk grafik batang pertumbuhan & angka berhitung, 'lower-third' untuk papan nama pembicara + jabatan, 'callout-card' untuk kartu sorotan poin penting, 'counter-badge' untuk badge persentase/angka ticker). Gunakan atSeconds = ${stateSummary.playheadSeconds} (kecuali user menyebut detik lain) dan durationSeconds = 4 (kecuali user menyebut durasi lain). Pilih accentColor yang kontras (#2563EB, #FACC15, atau #10B981). Jika transcriptSnippet menyebut nama/topik/angka, jadikan isi title/subtitle/startValue/endValue agar kontekstual.
- Balas "replyMessage" secara singkat, ramah, dan natural dalam Bahasa Indonesia.`;

    const contentsText = `Status Proyek Saat Ini:
- Rasio Aspek: ${stateSummary.currentAspectRatio}
- Durasi Klip Timeline Aktif: ${stateSummary.durationSeconds} detik (Playhead saat ini: ${stateSummary.playheadSeconds.toFixed(1)}s)
- Durasi Total File Video Sumber (sourceDurationSeconds): ${stateSummary.sourceDurationSeconds.toFixed(1)} detik
- Kecepatan Pemutaran: ${stateSummary.playbackSpeed}x
- Gaya Subtitle Aktif: ${stateSummary.activeSubtitleStyle}
- Jumlah Subtitle: ${stateSummary.subtitleCount} baris
- Jumlah Hook/Judul Layar: ${stateSummary.hookCount}${stateSummary.existingHookText ? ` (Teks saat ini: "${stateSummary.existingHookText}")` : ""}
- Jumlah Motion Graphic Remotion: ${stateSummary.motionGraphicCount}
- Cuplikan Transkrip: ${stateSummary.transcriptSnippet || "(belum ada transkrip)"}

Perintah Edit Pengguna:
"${cleanPrompt}"`;

    const candidateKeys = getOrderedGeminiApiKeys();
    let resp = null;
    let lastErr = null;
    for (let i = 0; i < candidateKeys.length; i++) {
      try {
        const ai = new GoogleGenAI({
          apiKey: candidateKeys[i],
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build",
            },
          },
        });
        resp = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ text: contentsText }],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: VIDEO_AI_EDIT_SCHEMA,
          },
        });
        break;
      } catch (e) {
        lastErr = e;
        const st = Number(e?.status || e?.code || 0);
        const msg = String(e?.message || e || "");
        const isAuth = st === 401 || st === 403 || /PERMISSION_DENIED|API_KEY_INVALID|API key/i.test(msg);
        if (!isAuth || i >= candidateKeys.length - 1) throw e;
      }
    }
    if (!resp && lastErr) throw lastErr;

    const parsed = JSON.parse((resp.text || "{}").trim());
    const normalizedActions = normalizeAiEditStructuredClipNotes(
      cleanPrompt,
      parsed?.actions || {},
      stateSummary.sourceDurationSeconds,
      stateSummary.durationSeconds
    );
    return res.json({
      success: true,
      replyMessage: String(parsed?.replyMessage || "Perintah edit berhasil diterapkan ke timeline.").trim(),
      actions: normalizedActions,
    });
  } catch (err) {
    const rawMsg = String(err?.message || err || "");
    const status = Number(err?.status || err?.code || 0);
    const isQuota = status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg);
    if (isQuota) {
      return res.status(429).json({
        success: false,
        code: "QUOTA_EXCEEDED",
        error: "Kuota Gemini API sedang penuh sementara (429). Tunggu beberapa detik lalu coba kirim perintah lagi.",
      });
    }
    return res.status(500).json({
      success: false,
      error: rawMsg || "Gagal memproses perintah AI Edit.",
    });
  }
}
