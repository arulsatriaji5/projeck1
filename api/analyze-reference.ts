import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { frames = [], audioWavBase64, audioMimeType = 'audio/wav', title = '' } = req.body || {};

    if (!Array.isArray(frames) || frames.length === 0) {
      return res.status(400).json({ success: false, error: 'Frame video referensi tidak ditemukan.' });
    }

    const parts: any[] = [
      {
        text: `Kamu adalah analis desain motion graphics & audio video pendek (TikTok/Reels/Shorts).
Analisis 4 cuplikan frame (posisi 5%, 20%, 50%, 80%) dan audio 16kHz mono WAV dari video referensi "${title}".

Tugas ketat:
1. cornerBadge: Deteksi apakah ada lencana/teks/kode kecil di pojok atas video (contoh: "[ KODE: AJAIBKLIP" dengan garis siku merah di sisi kiri). Isi enabled=true hanya jika benar-benar terlihat.
2. hasEditorialCard: Deteksi apakah ada kartu judul berita putih di area bawah (di bawah subtitle) yang memiliki badge kanal berwarna di pojok kiri atas kartu (misalnya "@Insight_Cuan" berwarna merah tua) dan judul hitam dengan sorotan kata merah.
3. subtitleMode: "single-word" jika subtitle tampil 1 kata besar per waktu, atau "multi-word" jika 2+ kata.
4. hasSfx: Dengarkan audio WAV. Set hasSfx=true HANYA jika video benar-benar menggunakan efek suara transisi/penekanan seperti whoosh, pop, ding, atau riser. Jika hanya suara bicara biasa / BGM polos, WAJIB false.
5. hasZoomTransitions: Set true HANYA jika antar frame terlihat perubahan framing zoom-in / punch-in dinamis.`,
      },
    ];

    for (const frame of frames) {
      if (frame?.data) {
        parts.push({
          inlineData: {
            mimeType: frame.mimeType || 'image/jpeg',
            data: frame.data,
          },
        });
      }
    }

    if (audioWavBase64) {
      parts.push({
        inlineData: {
          mimeType: audioMimeType,
          data: audioWavBase64,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cornerBadge: {
              type: Type.OBJECT,
              properties: {
                enabled: { type: Type.BOOLEAN },
                text: { type: Type.STRING },
                position: { type: Type.STRING, enum: ['top-left', 'top-right'] },
                accentColor: { type: Type.STRING },
                hasLeftBracket: { type: Type.BOOLEAN },
              },
              required: ['enabled', 'text', 'position', 'accentColor', 'hasLeftBracket'],
            },
            hasEditorialCard: { type: Type.BOOLEAN },
            editorialCard: {
              type: Type.OBJECT,
              properties: {
                channelBadge: { type: Type.STRING },
                badgeBgColor: { type: Type.STRING },
                cardBgColor: { type: Type.STRING },
                textColor: { type: Type.STRING },
                highlightColor: { type: Type.STRING },
              },
              required: ['channelBadge', 'badgeBgColor', 'cardBgColor', 'textColor', 'highlightColor'],
            },
            subtitleMode: { type: Type.STRING, enum: ['single-word', 'multi-word'] },
            subtitleStrokeColor: { type: Type.STRING },
            hasSfx: { type: Type.BOOLEAN },
            hasZoomTransitions: { type: Type.BOOLEAN },
            detectedSfxNotes: { type: Type.STRING },
            summaryNotes: { type: Type.STRING },
          },
          required: [
            'cornerBadge',
            'hasEditorialCard',
            'subtitleMode',
            'subtitleStrokeColor',
            'hasSfx',
            'hasZoomTransitions',
            'summaryNotes',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');

    const styleRecipe = {
      cornerBadge: {
        enabled: Boolean(parsed?.cornerBadge?.enabled),
        text: String(parsed?.cornerBadge?.text || ''),
        position: parsed?.cornerBadge?.position === 'top-right' ? 'top-right' : 'top-left',
        accentColor: String(parsed?.cornerBadge?.accentColor || '#DC2626'),
        hasLeftBracket: Boolean(parsed?.cornerBadge?.hasLeftBracket ?? true),
      },
      hasEditorialCard: Boolean(parsed?.hasEditorialCard),
      editorialCard: parsed?.hasEditorialCard
        ? {
            channelBadge: String(parsed?.editorialCard?.channelBadge || '@ClipA_Channel'),
            badgeBgColor: String(parsed?.editorialCard?.badgeBgColor || '#991B1B'),
            cardBgColor: String(parsed?.editorialCard?.cardBgColor || '#FFFFFF'),
            textColor: String(parsed?.editorialCard?.textColor || '#0A192F'),
            highlightColor: String(parsed?.editorialCard?.highlightColor || '#DC2626'),
          }
        : undefined,
      subtitleMode: parsed?.subtitleMode === 'single-word' ? 'single-word' : 'multi-word',
      subtitleColor: '#FFFFFF' as const,
      subtitleStrokeColor: String(parsed?.subtitleStrokeColor || '#000000'),
      hasSfx: Boolean(parsed?.hasSfx),
      hasZoomTransitions: Boolean(parsed?.hasZoomTransitions),
      detectedSfxNotes: String(parsed?.detectedSfxNotes || ''),
    };

    return res.status(200).json({
      success: true,
      styleRecipe,
      summaryNotes: String(parsed?.summaryNotes || 'Resep gaya berhasil diekstrak dari video referensi.'),
    });
  } catch (err: any) {
    console.error('analyze-reference error:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Gagal menganalisis video referensi.',
    });
  }
}