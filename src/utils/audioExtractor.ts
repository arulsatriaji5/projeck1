export interface ExtractedWavAudioPayload {
  audioBase64: string;
  audioMimeType: string;
  audioOffsetSeconds: number;
  duration: number;
  sampleRate?: number;
  hasAudioTrack: boolean;
}

const PRIMARY_SAMPLE_RATE = 16000;
const FALLBACK_SAMPLE_RATE = 8000;
// Keep raw WAV <= 5.6 MB so Base64 inlineData stays strictly < 8 MB (~7.47 MB)
const MAX_INLINE_WAV_BYTES = 5.6 * 1024 * 1024;
const MAX_AUDIO_WINDOW_SECONDS = 340;

function encodePcm16MonoWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function blobToCleanBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function renderMonoWavAtSampleRate(
  decodedBuffer: AudioBuffer,
  sampleRate: number,
  offsetSec: number,
  durationSec: number
): Promise<Blob> {
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;

  const targetFrames = Math.max(1, Math.floor(durationSec * sampleRate));
  const offlineCtx = new OfflineCtx(1, targetFrames, sampleRate);
  const source = offlineCtx.createBufferSource();
  source.buffer = decodedBuffer;
  source.connect(offlineCtx.destination);
  source.start(0, offsetSec, durationSec);

  const renderedBuffer = await offlineCtx.startRendering();
  const monoSamples = renderedBuffer.getChannelData(0);
  return encodePcm16MonoWavBlob(monoSamples, sampleRate);
}

export interface ExtractAudioOptions {
  maxDurationSeconds?: number;
  maxWavBytes?: number;
  fallbackDuration?: number;
  mimeType?: string;
}

export type AudioExtractSource =
  | File
  | string
  | {
      file?: File | null;
      url?: string | null;
      mimeType?: string;
      fallbackDuration?: number;
    };

const MAX_RAW_MEDIA_FALLBACK_BYTES = 18 * 1024 * 1024; // 18 MB

function detectMediaMimeFromBytes(buf: ArrayBuffer, hint?: string): string {
  const cleanHint = typeof hint === 'string' ? hint.split(';')[0].trim().toLowerCase() : '';
  const validHint =
    cleanHint && cleanHint !== 'application/octet-stream' && /^(video|audio)\//.test(cleanHint)
      ? cleanHint
      : '';

  if (buf.byteLength >= 12) {
    const u = new Uint8Array(buf, 0, 12);
    const ascii4 = String.fromCharCode(u[0], u[1], u[2], u[3]);
    const ascii4_8 = String.fromCharCode(u[4], u[5], u[6], u[7]);
    const ascii8_12 = String.fromCharCode(u[8], u[9], u[10], u[11]);
    if (ascii4 === 'RIFF' && ascii8_12 === 'WAVE') return 'audio/wav';
    if (ascii4_8 === 'ftyp') return validHint === 'video/quicktime' ? 'video/quicktime' : 'video/mp4';
    if (u[0] === 0x1a && u[1] === 0x45 && u[2] === 0xdf && u[3] === 0xa3) return 'video/webm';
    if (ascii4.startsWith('ID3') || (u[0] === 0xff && (u[1] & 0xe0) === 0xe0)) return 'audio/mp3';
    if (ascii4 === 'OggS') return 'audio/ogg';
  }
  return validHint || 'video/mp4';
}

export function arrayBufferToCleanBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export async function extractLocalAudioWavBase64(
  source: AudioExtractSource,
  offsetSeconds = 0,
  options?: ExtractAudioOptions
): Promise<ExtractedWavAudioPayload | null> {
  if (typeof window === 'undefined') return null;

  const resolvedFile =
    typeof File !== 'undefined' && source instanceof File
      ? source
      : typeof source === 'object' && source !== null && 'file' in source
      ? source.file || null
      : null;
  const resolvedUrl =
    typeof source === 'string'
      ? source.trim()
      : typeof source === 'object' && source !== null && 'url' in source
      ? (source.url || '').trim()
      : '';
  const fallbackDuration =
    options?.fallbackDuration ||
    (typeof source === 'object' && source !== null && 'fallbackDuration' in source
      ? Number(source.fallbackDuration) || 0
      : 0);

  if (!resolvedUrl && !resolvedFile) return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;

  const maxLimitBytes =
    options?.maxWavBytes && options.maxWavBytes > 0 ? options.maxWavBytes : MAX_INLINE_WAV_BYTES;

  let decodeCtx: AudioContext | null = null;
  let arrayBuffer: ArrayBuffer | null = null;
  let detectedMime =
    options?.mimeType ||
    (typeof source === 'object' && source !== null && 'mimeType' in source ? source.mimeType : '') ||
    resolvedFile?.type ||
    '';

  try {
    if (resolvedUrl) {
      try {
        const resp = await fetch(resolvedUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          detectedMime = blob.type || resp.headers.get('content-type') || detectedMime;
          arrayBuffer = await blob.arrayBuffer();
        }
      } catch {
        // Fall through to resolvedFile if fetch fails
      }
    }
    if (!arrayBuffer && resolvedFile) {
      detectedMime = resolvedFile.type || detectedMime;
      arrayBuffer = await resolvedFile.arrayBuffer();
    }
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      return {
        audioBase64: '',
        audioMimeType: 'audio/wav',
        audioOffsetSeconds: 0,
        duration: 0,
        hasAudioTrack: false,
      };
    }

    detectedMime = detectMediaMimeFromBytes(arrayBuffer, detectedMime);

    if (!AudioCtx || !OfflineCtx) {
      throw new Error('Web Audio API tidak tersedia; gunakan fallback media mentah.');
    }

    decodeCtx = new AudioCtx();
    const decodedBuffer = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
    const fullDuration = Number(decodedBuffer.duration) || 0;

    if (decodedBuffer.numberOfChannels === 0) {
      throw new Error('Track audio 0 channel; coba fallback media mentah.');
    }

    if (fullDuration < 0.8) {
      return {
        audioBase64: '',
        audioMimeType: 'audio/wav',
        audioOffsetSeconds: 0,
        duration: fullDuration,
        hasAudioTrack: false,
      };
    }

    const safeOffset = Math.max(0, Math.min(Math.max(0, fullDuration - 0.5), offsetSeconds));
    const requestedMaxDur =
      options?.maxDurationSeconds && options.maxDurationSeconds > 0
        ? Math.min(MAX_AUDIO_WINDOW_SECONDS, options.maxDurationSeconds)
        : MAX_AUDIO_WINDOW_SECONDS;
    let windowDuration = Math.min(requestedMaxDur, Math.max(0.5, fullDuration - safeOffset));

    // Try 16kHz mono WAV first
    let chosenRate = PRIMARY_SAMPLE_RATE;
    let wavBlob = await renderMonoWavAtSampleRate(decodedBuffer, PRIMARY_SAMPLE_RATE, safeOffset, windowDuration);

    // Fallback to 8kHz mono WAV if exceeding safe inlineData limit (< 8 MB Base64)
    if (wavBlob.size > maxLimitBytes) {
      chosenRate = FALLBACK_SAMPLE_RATE;
      const maxDurationAt8k = Math.floor((maxLimitBytes - 1024) / (FALLBACK_SAMPLE_RATE * 2));
      windowDuration = Math.min(windowDuration, Math.max(10, maxDurationAt8k));
      wavBlob = await renderMonoWavAtSampleRate(decodedBuffer, FALLBACK_SAMPLE_RATE, safeOffset, windowDuration);
    }

    const audioBase64 = await blobToCleanBase64(wavBlob);

    return {
      audioBase64,
      audioMimeType: 'audio/wav',
      audioOffsetSeconds: Math.round(safeOffset * 100) / 100,
      duration: Math.round(fullDuration * 100) / 100,
      sampleRate: chosenRate,
      hasAudioTrack: true,
    };
  } catch (err) {
    // Fallback when decodeAudioData throws on unusual mobile codecs:
    // send the video/audio ArrayBuffer directly as inlineData when < 18MB
    if (arrayBuffer && arrayBuffer.byteLength > 0 && arrayBuffer.byteLength < MAX_RAW_MEDIA_FALLBACK_BYTES) {
      try {
        const rawBase64 = arrayBufferToCleanBase64(arrayBuffer);
        const safeMime = detectMediaMimeFromBytes(arrayBuffer, detectedMime);
        return {
          audioBase64: rawBase64,
          audioMimeType: safeMime,
          audioOffsetSeconds: 0,
          duration: Math.max(1.0, fallbackDuration || 30),
          hasAudioTrack: true,
        };
      } catch {
        // ignore raw serialization failure
      }
    }
    console.warn('[audioExtractor] File tidak memiliki audio atau gagal didekode:', err);
    return {
      audioBase64: '',
      audioMimeType: 'audio/wav',
      audioOffsetSeconds: 0,
      duration: 0,
      hasAudioTrack: false,
    };
  } finally {
    if (decodeCtx) {
      decodeCtx.close().catch(() => {});
    }
  }
}
