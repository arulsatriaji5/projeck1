import { AspectRatioType } from '../types';

export interface ExtractedReferenceMedia {
  frames: Array<{
    percent: number;
    mimeType: 'image/jpeg';
    data: string; // base64 tanpa prefix data:
  }>;
  audioWavBase64: string | null;
  audioMimeType: 'audio/wav';
  duration: number;
  videoWidth: number;
  videoHeight: number;
  detectedAspectRatio: AspectRatioType;
}

const SAMPLE_PERCENTS = [0.05, 0.25, 0.55, 0.85];

const ASPECT_CANDIDATES: Array<{ ratio: AspectRatioType; value: number }> = [
  { ratio: '9:16', value: 9 / 16 },
  { ratio: '3:4', value: 3 / 4 },
  { ratio: '4:5', value: 4 / 5 },
  { ratio: '1:1', value: 1 },
  { ratio: '4:3', value: 4 / 3 },
  { ratio: '16:9', value: 16 / 9 },
];

export function computeExactAspectRatio(videoWidth: number, videoHeight: number): AspectRatioType {
  const safeW = Math.max(1, Number(videoWidth) || 1080);
  const safeH = Math.max(1, Number(videoHeight) || 1920);
  const actual = safeW / safeH;

  let best: AspectRatioType = '9:16';
  let minDiff = Infinity;
  for (const candidate of ASPECT_CANDIDATES) {
    const diff = Math.abs(actual - candidate.value);
    if (diff < minDiff) {
      minDiff = diff;
      best = candidate.ratio;
    }
  }
  return best;
}

function encodeWav16kMono(samples: Float32Array, sampleRate = 16000): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function extractAudio16kMonoWav(file: File, maxSeconds = 25): Promise<string | null> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const decodeCtx = new AudioCtx();
    const decoded = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
    await decodeCtx.close();

    const targetRate = 16000;
    const clipSec = Math.min(decoded.duration, maxSeconds);
    const frameCount = Math.max(1, Math.floor(clipSec * targetRate));

    const offlineCtx = new OfflineAudioContext(1, frameCount, targetRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0, 0, clipSec);

    const rendered = await offlineCtx.startRendering();
    const monoData = rendered.getChannelData(0);
    return encodeWav16kMono(monoData, targetRate);
  } catch (err) {
    console.warn('Ekstraksi audio referensi dilewati:', err);
    return null;
  }
}

export async function extractReferenceMedia(
  file: File,
  onProgress?: (percent: number) => void
): Promise<ExtractedReferenceMedia> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const video = document.createElement('video');
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Gagal membaca metadata video referensi.'));
    });

    const videoWidth = Math.max(1, video.videoWidth || 1080);
    const videoHeight = Math.max(1, video.videoHeight || 1920);
    const detectedAspectRatio = computeExactAspectRatio(videoWidth, videoHeight);
    const duration = Math.max(1, video.duration || 10);

    const canvas = document.createElement('canvas');
    const targetWidth = 540;
    const targetHeight = Math.max(160, Math.round((videoHeight / videoWidth) * targetWidth));
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context tidak tersedia.');

    const frames: ExtractedReferenceMedia['frames'] = [];

    for (let i = 0; i < SAMPLE_PERCENTS.length; i++) {
      const pct = SAMPLE_PERCENTS[i];
      const seekTime = Math.min(duration - 0.1, Math.max(0.05, duration * pct));

      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        video.currentTime = seekTime;
      });

      ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      frames.push({
        percent: Math.round(pct * 100),
        mimeType: 'image/jpeg',
        data: dataUrl.split(',')[1] || '',
      });

      onProgress?.(Math.round(((i + 1) / (SAMPLE_PERCENTS.length + 1)) * 30));
    }

    const audioWavBase64 = await extractAudio16kMonoWav(file, 25);
    onProgress?.(30);

    return {
      frames,
      audioWavBase64,
      audioMimeType: 'audio/wav',
      duration,
      videoWidth,
      videoHeight,
      detectedAspectRatio,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}