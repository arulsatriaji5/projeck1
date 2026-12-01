import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  Youtube,
  Sparkles,
  Copy,
  Check,
  Download,
  RotateCcw,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { extractLocalAudioWavBase64 } from '../utils/audioExtractor';
import { resolveYouTubeTranscriptSmart } from '../utils/youtubeTranscript';

interface AutoScriptViewProps {
  onToast: (msg: string) => void;
}

export const AutoScriptView: React.FC<AutoScriptViewProps> = ({ onToast }) => {
  const [step, setStep] = useState<'upload' | 'loading' | 'result'>('upload');
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [customVocab, setCustomVocab] = useState('');
  const [format, setFormat] = useState<'timestamped' | 'paragraph'>('timestamped');
  const [language, setLanguage] = useState<'auto' | 'id' | 'en'>('auto');
  const [loadingStageLabel, setLoadingStageLabel] = useState('Mengambil suara video...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcriptText, setTranscriptText] = useState('');
  const [sourceLabel, setSourceLabel] = useState('Auto Script');
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const f = e.target.files?.[0] || null;
    setLocalFile(f);
    if (f) {
      setYoutubeUrl('');
    }
  };

  const handleYoutubeChange = (val: string) => {
    setErrorMsg(null);
    setYoutubeUrl(val);
    if (val.trim() && localFile) {
      setLocalFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRunTranscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedYt = youtubeUrl.trim();
    if (!localFile && !trimmedYt) {
      setErrorMsg('Pilih file video/audio lokal atau tempel tautan YouTube terlebih dahulu.');
      return;
    }

    setStep('loading');
    setLoadingStageLabel(
      localFile ? 'Mengekstrak audio 16kHz dari file lokal...' : 'Mengambil transkrip & metadata YouTube...'
    );

    try {
      const payload: Record<string, any> = {
        format,
        language,
        customVocab: customVocab.trim(),
      };

      if (localFile) {
        setSourceLabel(localFile.name);
        const extracted = await extractLocalAudioWavBase64(localFile);
        if (!extracted?.audioBase64) {
          throw new Error(
            'File video/audio ini tidak memiliki trek suara atau gagal didekode di browser.'
          );
        }
        payload.audioBase64 = extracted.audioBase64;
        payload.audioMimeType = extracted.audioMimeType || 'audio/wav';
        payload.fileName = localFile.name;
      } else {
        const ytResolved = await resolveYouTubeTranscriptSmart(trimmedYt);
        setSourceLabel(ytResolved.title || `YouTube (${ytResolved.videoId})`);
        payload.youtubeUrl = ytResolved.cleanUrl;
        payload.videoId = ytResolved.videoId;
        payload.fileName = ytResolved.title;
        payload.transcriptSegments = ytResolved.segments;
      }

      setLoadingStageLabel('Menyalin & merapikan ejaan naskah via Gemini 2.5 Flash...');

      const res = await fetch('/api/transcribe-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data: any = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Gagal menyalin audio menjadi teks (HTTP ${res.status}).`);
      }

      const finalText = String(data.transcript || '').trim();
      if (!finalText) {
        throw new Error('AI tidak mengembalikan teks transkrip.');
      }

      setTranscriptText(finalText);
      setStep('result');
      onToast('Auto Script selesai!');
    } catch (err: any) {
      const msg = err?.message || 'Terjadi kesalahan saat menyalin ucapan menjadi teks.';
      setErrorMsg(msg);
      setStep('upload');
      onToast(msg);
    }
  };

  const handleCopy = async () => {
    if (!transcriptText.trim()) return;
    try {
      await navigator.clipboard.writeText(transcriptText);
      setCopied(true);
      onToast('Teks naskah berhasil disalin ke clipboard!');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('Gagal menyalin teks ke clipboard.');
    }
  };

  const handleDownloadTxt = () => {
    if (!transcriptText.trim()) return;
    const blob = new Blob([transcriptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sourceLabel.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Auto_Script'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const wordCount = transcriptText.trim() ? transcriptText.trim().split(/\s+/).length : 0;

  return (
    <div className="min-h-screen bg-[#E6ECF5] text-[#0A192F] px-4 sm:px-6 lg:px-8 py-8 pt-20 lg:pt-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A192F] tracking-tight flex items-center gap-2.5">
              <FileText className="w-7 h-7 text-[#2563EB]" />
              <span>Auto Script</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Salin ucapan video YouTube atau rekaman lokal menjadi naskah rapi atau transkrip ber-timestamp.
            </p>
          </div>

          {step === 'result' && (
            <button
              type="button"
              onClick={() => {
                setStep('upload');
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#E6ECF5] text-[#0A192F] text-xs font-bold shadow-[4px_4px_9px_#c5d0e0,-4px_-4px_9px_#ffffff] hover:text-[#2563EB] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Transkrip Baru</span>
            </button>
          )}
        </header>

        {errorMsg && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {step === 'upload' && (
          <form
            onSubmit={handleRunTranscribe}
            className="rounded-3xl bg-[#E6ECF5] p-6 sm:p-7 shadow-[8px_8px_18px_#c5d0e0,-8px_-8px_18px_#ffffff] space-y-5"
          >
            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-2">
                Unggah Video / Audio Lokal (.MP4, .MOV, .MP3, .WAV)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp3,audio/wav,.mp4,.mov,.webm,.mp3,.wav"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="flex items-center gap-3 rounded-2xl p-2 bg-[#E6ECF5] shadow-[inset_4px_4px_8px_#c5d0e0,inset_-4px_-4px_8px_#ffffff]">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-[#0A192F] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Pilih File</span>
                </button>
                <span className="flex-1 min-w-0 truncate text-xs font-semibold text-slate-600">
                  {localFile ? `${localFile.name} (${(localFile.size / (1024 * 1024)).toFixed(1)} MB)` : 'Belum ada file dipilih'}
                </span>
                {localFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 cursor-pointer"
                    title="Hapus file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-2">
                Atau Tempel Tautan YouTube
              </label>
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#E6ECF5] shadow-[inset_4px_4px_8px_#c5d0e0,inset_-4px_-4px_8px_#ffffff]">
                <Youtube className="w-4 h-4 text-rose-600 shrink-0" />
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => handleYoutubeChange(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full bg-transparent text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  Mode Output
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as 'timestamped' | 'paragraph')}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#E6ECF5] text-xs font-bold text-[#0A192F] shadow-[inset_3px_3px_6px_#c5d0e0,inset_-3px_-3px_6px_#ffffff] focus:outline-none cursor-pointer"
                >
                  <option value="paragraph">Naskah Paragraf Rapi</option>
                  <option value="timestamped">Transkrip + Timestamp [00:00]</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  Bahasa Sumber
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'auto' | 'id' | 'en')}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#E6ECF5] text-xs font-bold text-[#0A192F] shadow-[inset_3px_3px_6px_#c5d0e0,inset_-3px_-3px_6px_#ffffff] focus:outline-none cursor-pointer"
                >
                  <option value="auto">Deteksi Otomatis (ID / EN)</option>
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Kamus Istilah Khusus (Opsional)
              </label>
              <input
                type="text"
                value={customVocab}
                onChange={(e) => setCustomVocab(e.target.value)}
                placeholder="Contoh: IHSG, ClipA Studio, ROI, Nvidia"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#E6ECF5] text-xs text-[#0A192F] placeholder:text-slate-400 shadow-[inset_3px_3px_6px_#c5d0e0,inset_-3px_-3px_6px_#ffffff] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!localFile && !youtubeUrl.trim()}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-extrabold text-sm shadow-[6px_6px_14px_#bcc8dc,-4px_-4px_10px_#ffffff] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Salin Video Jadi Teks</span>
            </button>
          </form>
        )}

        {step === 'loading' && (
          <div className="rounded-3xl bg-[#E6ECF5] p-8 shadow-[8px_8px_18px_#c5d0e0,-8px_-8px_18px_#ffffff] text-center space-y-4">
            <Loader2 className="w-10 h-10 text-[#2563EB] animate-spin mx-auto" />
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-[#0A192F]">{loadingStageLabel}</h2>
              <p className="text-xs text-slate-600">Sumber: {sourceLabel}</p>
            </div>
          </div>
        )}

        {step === 'result' && (
          <div className="rounded-3xl bg-[#E6ECF5] p-6 shadow-[8px_8px_18px_#c5d0e0,-8px_-8px_18px_#ffffff] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold text-[#2563EB]">{sourceLabel}</span>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                  {wordCount} kata · {transcriptText.length} karakter
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6ECF5] text-[#0A192F] text-xs font-bold shadow-[4px_4px_8px_#c5d0e0,-4px_-4px_8px_#ffffff] hover:text-[#2563EB] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A192F] text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh .TXT</span>
                </button>
              </div>
            </div>

            <textarea
              value={transcriptText}
              onChange={(e) => setTranscriptText(e.target.value)}
              rows={14}
              className="w-full rounded-2xl p-4 bg-[#E6ECF5] text-sm text-[#0A192F] leading-relaxed shadow-[inset_4px_4px_8px_#c5d0e0,inset_-4px_-4px_8px_#ffffff] focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
};
