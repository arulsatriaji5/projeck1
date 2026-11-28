import { GoogleGenAI, Type } from "@google/genai";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ success: false, error: "Method tidak diizinkan" });

  try {
    const { name = "Gaya Kustom", frames = [], videoMetadata = null } = req.body || {};
    const apiKey =
      (typeof process.env.GEMINI_API_KEY === "string" && process.env.GEMINI_API_KEY.trim()) ||
      (typeof process.env.GEMINI_API === "string" && process.env.GEMINI_API.trim()) ||
      "";

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: "GEMINI_API_KEY belum dikonfigurasi di server (Settings > Secrets).",
      });
    }

    const parts = [];
    if (Array.isArray(frames)) {
      frames.slice(0, 3).forEach((f) => {
        const raw = typeof f === "string" ? f : f?.data;
        if (raw && typeof raw === "string") {
          const b64 = raw.includes(",") ? raw.split(",")[1] : raw;
          if (b64 && b64.length > 20) {
            parts.push({ inlineData: { mimeType: "image/jpeg", data: b64 } });
          }
        }
      });
    }

    const hasFrames = parts.length > 0;
    const metaDesc = videoMetadata && typeof videoMetadata === "object"
      ? `Metadata file video: nama="${videoMetadata.fileName || name}", tipe="${videoMetadata.mimeType || "video/mp4"}", ukuran=${videoMetadata.fileSizeMB || "?"}MB, durasi=${videoMetadata.durationSec || "?"}s.`
      : "";

    if (!hasFrames && !metaDesc && !String(name || "").trim()) {
      return res.status(400).json({ success: false, error: "Nama gaya, frame gambar, atau metadata video diperlukan." });
    }

    parts.push({
      text: `Anda adalah direktur kreatif video pendek vertikal (TikTok/Reels/Shorts).
${hasFrames
  ? `Amati ${parts.length} frame video referensi "${name}" ini secara cermat.`
  : `Video referensi "${name}" tidak dapat didekode frame-nya di browser (${metaDesc}). Analisislah karakter gaya editing yang paling cocok berdasarkan judul, nama file, dan metadata video tersebut.`}

ATURAN PEMISAHAN KETAT:
- ABAIKAN logo watermark kecil di pojok layar, stiker nama channel, lencana merah/kuning sudut, atau handle sosial media kecil.
- Pisahkan antara:
  (1) KOTAK JUDUL HOOK PEMBUKA (overlay judul statis di awal video), dan
  (2) TEKS SUBTITLE UCAPAN PEMBICARA (caption dinamis per kata/kalimat saat pembicara berbicara).

Ekstrak resep gaya editannya ke JSON murni:
- fontFamily: nama font paling mirip (misal "Montserrat", "Plus Jakarta Sans", "Bebas Neue", "DM Sans", "Roboto Condensed").
- primaryColor: hex warna utama teks subtitle (default "#FFFFFF").
- accentColor: hex warna sorotan kata aktif/aksen (misal "#FACC15", "#38BDF8", "#10B981", "#FFFFFF").
- backgroundStyle: deskripsi singkat gaya latar/overlay (misal "Gelap Kontras + Vinyet Halus", "Bersih Terang", "Neon Gradient").
- subtitleTemplate: salah satu dari ["mozi_pop", "simple_clean", "handwritten_glow", "karaoke_pill", "cyan_kinetic", "chrome_glow", "stacked_coral", "gold_word_reveal", "single_yellow_pop", "lime_outline", "blue_pill_highlight"].
- hookTemplate: salah satu dari ["white_box", "dark_pill", "none"].
- pacingNotes: ringkasan singkat ritme pemotongan, zoom, dan B-roll.
- hook_style: sama dengan hookTemplate (["white_box", "dark_pill", "none"]).
- hook_position: ["top", "bottom"].
- hook_duration_sec: angka durasi tampil Hook (1.5 - 5.0).
- subtitle_style: sama dengan subtitleTemplate.
- emphasis_mode: ["kinetic_scale", "color_highlight"].
- primary_color: sama dengan primaryColor.
- highlight_color: sama dengan accentColor (jika kinetic_scale gunakan "#FFFFFF").
- font_size_px: integer 15-26.
- zoom_intensity: ["none", "subtle", "dynamic"].
- broll_frequency: ["none", "moderate", "frequent"].
- editing_rules: ringkasan 1-2 kalimat bahasa Indonesia tentang gaya Hook, ritme pemotongan, tata letak subtitle, dan visual B-roll.`,
    });

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const resp = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: parts,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fontFamily: { type: Type.STRING },
            primaryColor: { type: Type.STRING },
            accentColor: { type: Type.STRING },
            backgroundStyle: { type: Type.STRING },
            subtitleTemplate: { type: Type.STRING },
            hookTemplate: { type: Type.STRING },
            pacingNotes: { type: Type.STRING },
            hook_style: { type: Type.STRING },
            hook_position: { type: Type.STRING },
            hook_duration_sec: { type: Type.NUMBER },
            subtitle_style: { type: Type.STRING },
            emphasis_mode: { type: Type.STRING },
            primary_color: { type: Type.STRING },
            highlight_color: { type: Type.STRING },
            font_size_px: { type: Type.INTEGER },
            zoom_intensity: { type: Type.STRING },
            broll_frequency: { type: Type.STRING },
            editing_rules: { type: Type.STRING },
          },
          required: [
            "fontFamily",
            "primaryColor",
            "accentColor",
            "backgroundStyle",
            "subtitleTemplate",
            "hookTemplate",
            "pacingNotes",
            "hook_style",
            "hook_position",
            "hook_duration_sec",
            "subtitle_style",
            "emphasis_mode",
            "primary_color",
            "highlight_color",
            "font_size_px",
            "zoom_intensity",
            "broll_frequency",
            "editing_rules",
          ],
        },
      },
    });

    const parsed = JSON.parse(resp.text || "{}");
    return res.status(200).json({ success: true, usedMetadataFallback: !hasFrames, recipe: parsed });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || "Gagal menganalisis video referensi.",
    });
  }
}
