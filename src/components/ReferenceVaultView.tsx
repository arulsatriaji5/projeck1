import React, { useState, useRef } from 'react';
import {
  Upload,
  Plus,
  Trash2,
  Check,
  Sparkles,
  Volume2,
  ZoomIn,
  LayoutTemplate,
  Tag,
  X,
  Film,
  Maximize2,
  Layers,
  Type,
  FolderOpen,
} from 'lucide-react';
import { ReferenceItem } from '../types';
import { extractReferenceMedia } from '../utils/referenceMediaExtractor';
import { getFramingLayoutLabel } from '../utils/subtitleStyleMatcher';

interface ReferenceVaultViewProps {
  references: ReferenceItem[];
  activeTemplateId: string;
  onSelectAsTemplate: (item: ReferenceItem) => void;
  onAddReference: (newRef: ReferenceItem) => void;
  onDeleteReference: (id: string) => void;
}

const REFERENCE_CATEGORY_OPTIONS = [
  'Klip Komedi / Lucu',
  'Podcast',
  'Edukasi',
  'Vlog',
  'Editorial Berita',
];

export const ReferenceVaultView: React.FC<ReferenceVaultViewProps> = ({
  references,
  activeTemplateId,
  onSelectAsTemplate,
  onAddReference,
  onDeleteReference,
}) => {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Klip Komedi / Lucu');
  const [videoFile, setVideoFile] = useState<File | null>(null);

  // State Progress Persentase 0% - 100%
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisPercent, setAnalysisPercent] = useState(0);
  const [analysisStage, setAnalysisStage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetModal = () => {
    if (isAnalyzing) return;
    setTitle('');
    setCategory('Klip Komedi / Lucu');
    setVideoFile(null);
    setAnalysisPercent(0);
    setAnalysisStage('');
    setErrorMsg(null);
    setIsUploadModalOpen(false);
  };

  const handleAnalyzeAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) {
      setErrorMsg('Pilih file video referensi terlebih dahulu (.mp4 / .mov / .webm).');
      return;
    }

    setErrorMsg(null);
    setIsAnalyzing(true);
    setAnalysisPercent(8);
    setAnalysisStage('Mengukur dimensi & mengambil cuplikan visual...');

    try {
      // Tahap 1: 0% -> 30% (Ukur dimensi + ekstrak 4 frame 5%, 25%, 55%, 85% + audio 16kHz mono WAV)
      const extracted = await extractReferenceMedia(videoFile, (pct) => {
        setAnalysisPercent(Math.max(10, Math.min(30, pct)));
      });
      setAnalysisPercent(30);
      setAnalysisStage('Menganalisis rasio aspek, framing, subtitle & SFX...');

      const pulseTimer = window.setInterval(() => {
        setAnalysisPercent((prev) => (prev < 68 ? prev + 3 : prev));
      }, 350);

      const response = await fetch('/api/analyze-reference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || videoFile.name.replace(/\.[^/.]+$/, ''),
          frames: extracted.frames,
          audioWavBase64: extracted.audioWavBase64,
          audioMimeType: extracted.audioMimeType,
          videoWidth: extracted.videoWidth,
          videoHeight: extracted.videoHeight,
          detectedAspectRatio: extracted.detectedAspectRatio,
        }),
      });

      window.clearInterval(pulseTimer);
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || 'Analisis gaya referensi gagal.');
      }

      setAnalysisPercent(70);
      setAnalysisStage('Menyimpan resep gaya...');

      await new Promise((r) => setTimeout(r, 380));
      setAnalysisPercent(90);

      const previewUrl = URL.createObjectURL(videoFile);
      const newRef: ReferenceItem = {
        id: `ref-${Date.now()}`,
        title: title.trim() || videoFile.name.replace(/\.[^/.]+$/, ''),
        mediaType: 'video',
        category,
        notes: payload.summaryNotes || 'Resep gaya diekstrak otomatis dari video referensi.',
        createdAt: 'Baru saja',
        fileData: {
          name: videoFile.name,
          size: `${(videoFile.size / (1024 * 1024)).toFixed(1)} MB`,
          type: videoFile.type || 'video/mp4',
          previewUrl,
        },
        styleRecipe: payload.styleRecipe,
      };

      setAnalysisPercent(100);
      await new Promise((r) => setTimeout(r, 300));

      onAddReference(newRef);
      onSelectAsTemplate(newRef);
      setIsAnalyzing(false);
      setTitle('');
      setVideoFile(null);
      setAnalysisPercent(0);
      setAnalysisStage('');
      setIsUploadModalOpen(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Terjadi kesalahan saat menganalisis video.');
      setIsAnalyzing(false);
      setAnalysisPercent(0);
      setAnalysisStage('');
    }
  };

  return (
    <div className="min-h-screen bg-[#E6ECF5] text-[#0A192F] px-4 sm:px-6 lg:px-8 py-8 pt-20 lg:pt-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A192F] tracking-tight">
              Gudang Referensi Gaya
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Unggah video referensi agar AI meniru rasio aspek, framing, gaya subtitle, ritme kata, SFX, dan transisi secara otomatis.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm shadow-[6px_6px_14px_#c3cde0,-4px_-4px_12px_#ffffff] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Unggah Video Referensi Gaya</span>
          </button>
        </header>

        {/* Clean Empty State on First Launch */}
        {references.length === 0 ? (
          <div className="rounded-3xl p-8 sm:p-12 bg-[#E6ECF5] shadow-[10px_10px_22px_#c5d0e0,-10px_-10px_22px_#ffffff] text-center max-w-2xl mx-auto my-6 space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-[#0A192F] text-white flex items-center justify-center mx-auto shadow-[6px_6px_14px_#c3cde0,-4px_-4px_10px_#ffffff]">
              <Film className="w-8 h-8 text-[#3B82F6]" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0A192F]">
                Belum Ada Gaya Referensi Tersimpan
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
                Unggah contoh video gaya apa pun yang ingin Anda tiru — misalnya{' '}
                <strong className="text-[#0A192F]">Klip Komedi / Lucu</strong>,{' '}
                <strong className="text-[#0A192F]">Podcast</strong>,{' '}
                <strong className="text-[#0A192F]">Edukasi</strong>, atau{' '}
                <strong className="text-[#0A192F]">Vlog</strong>. AI akan otomatis mendeteksi ukuran frame, framing layout, font, warna subtitle, dan efek suara dari video Anda.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600">
              {['Klip Komedi / Lucu', 'Podcast', 'Edukasi', 'Vlog'].map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1.5 rounded-xl bg-[#E6ECF5] shadow-[inset_3px_3px_6px_#c5d0e0,inset_-3px_-3px_6px_#ffffff] font-semibold text-[#0A192F]"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm shadow-[6px_6px_14px_#c3cde0,-4px_-4px_12px_#ffffff] transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ Unggah Video Referensi Pertama</span>
              </button>
            </div>
          </div>
        ) : (
          /* Grid Daftar Referensi */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {references.map((item) => {
              const isActive = item.id === activeTemplateId;
              const recipe = item.styleRecipe;
              const detectedRatio = recipe?.aspectRatio || '9:16';
              const framingLabel = getFramingLayoutLabel(recipe?.framingLayout);
              const presetLabel =
                recipe?.matchesExistingPreset && recipe.matchesExistingPreset !== 'none'
                  ? `Preset: ${recipe.matchesExistingPreset}`
                  : recipe?.wordsPerCue === 1
                  ? '1 Kata / Cue'
                  : recipe?.wordsPerCue
                  ? `${recipe.wordsPerCue} Kata / Cue`
                  : null;

              return (
                <div
                  key={item.id}
                  className={`rounded-3xl p-5 bg-[#E6ECF5] transition-all flex flex-col justify-between ${
                    isActive
                      ? 'shadow-[inset_5px_5px_10px_#c5d0e0,inset_-5px_-5px_10px_#ffffff] ring-2 ring-[#2563EB]'
                      : 'shadow-[8px_8px_16px_#c5d0e0,-8px_-8px_16px_#ffffff]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                          {item.category}
                        </span>
                        <h3 className="text-base font-extrabold text-[#0A192F] leading-snug">
                          {item.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteReference(item.id)}
                        className="p-2 rounded-xl text-slate-500 hover:text-rose-600 bg-[#E6ECF5] shadow-[3px_3px_6px_#c5d0e0,-3px_-3px_6px_#ffffff] cursor-pointer"
                        title="Hapus Referensi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {item.notes}
                    </p>

                    {/* Badge Properti Resep Terdeteksi */}
                    {recipe && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#0A192F] text-white">
                          <Maximize2 className="w-3 h-3 text-[#60A5FA]" />
                          Rasio Aspek: {detectedRatio}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#2563EB]/15 text-[#2563EB]">
                          <Layers className="w-3 h-3" />
                          {framingLabel}
                        </span>
                        {presetLabel && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white text-[#0A192F] shadow-sm">
                            <Type className="w-3 h-3 text-[#2563EB]" />
                            {presetLabel}
                          </span>
                        )}
                        {recipe.cornerBadge?.enabled && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#0A192F] text-white">
                            <Tag className="w-3 h-3 text-rose-400" />
                            {recipe.cornerBadge.text || 'Lencana Sudut'}
                          </span>
                        )}
                        {recipe.hasEditorialCard && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white text-[#0A192F] shadow-sm">
                            <LayoutTemplate className="w-3 h-3 text-[#991B1B]" />
                            Kartu Editorial
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                            recipe.hasSfx
                              ? 'bg-[#2563EB]/15 text-[#2563EB]'
                              : 'bg-slate-200/80 text-slate-500'
                          }`}
                        >
                          <Volume2 className="w-3 h-3" />
                          {recipe.hasSfx ? 'SFX Aktif' : 'Tanpa SFX'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                            recipe.hasZoomTransitions
                              ? 'bg-[#2563EB]/15 text-[#2563EB]'
                              : 'bg-slate-200/80 text-slate-500'
                          }`}
                        >
                          <ZoomIn className="w-3 h-3" />
                          {recipe.hasZoomTransitions ? 'Transisi Zoom' : 'Cut Polos'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-300/60 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">{item.createdAt}</span>
                    <button
                      type="button"
                      onClick={() => onSelectAsTemplate(item)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#0A192F] text-white'
                          : 'bg-[#E6ECF5] text-[#2563EB] shadow-[4px_4px_8px_#c5d0e0,-4px_-4px_8px_#ffffff] hover:bg-[#2563EB] hover:text-white'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Sedang Dipakai
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" /> Pakai Gaya Ini
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Unggah Video Referensi Gaya */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A192F]/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#E6ECF5] p-6 sm:p-7 shadow-[12px_12px_28px_rgba(10,25,47,0.35),-6px_-6px_18px_rgba(255,255,255,0.65)] space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#0A192F] text-white flex items-center justify-center">
                  <Film className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0A192F]">
                    Unggah Video Referensi Gaya
                  </h2>
                  <p className="text-xs text-slate-600">
                    Analisis 4 frame (5%, 25%, 55%, 85%), dimensi &amp; audio 16kHz mono WAV
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={resetModal}
                disabled={isAnalyzing}
                className="p-2 rounded-xl bg-[#E6ECF5] text-[#0A192F] shadow-[3px_3px_6px_#c5d0e0,-3px_-3px_6px_#ffffff] disabled:opacity-40 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAnalyzeAndSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                    Nama Template Referensi
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={isAnalyzing}
                    placeholder="Contoh: Klip Komedi Blur Tengah"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#E6ECF5] text-sm text-[#0A192F] placeholder:text-slate-400 shadow-[inset_4px_4px_8px_#c5d0e0,inset_-4px_-4px_8px_#ffffff] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                    Kategori Konten
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={isAnalyzing}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#E6ECF5] text-sm font-semibold text-[#0A192F] shadow-[inset_4px_4px_8px_#c5d0e0,inset_-4px_-4px_8px_#ffffff] focus:outline-none focus:ring-2 focus:ring-[#2563EB] cursor-pointer"
                  >
                    {REFERENCE_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  File Video Referensi (.MP4 / .MOV / .WEBM)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                  disabled={isAnalyzing}
                  onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <div className="w-full p-2.5 rounded-2xl bg-[#E6ECF5] shadow-[inset_4px_4px_8px_#c5d0e0,inset_-4px_-4px_8px_#ffffff] flex items-center gap-2.5 overflow-hidden">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6ECF5] text-[#0A192F] text-xs font-bold shadow-[4px_4px_8px_#c5d0e0,-4px_-4px_8px_#ffffff] hover:text-[#2563EB] cursor-pointer disabled:opacity-60"
                  >
                    <FolderOpen className="w-4 h-4 text-[#2563EB]" />
                    <span>Pilih File</span>
                  </button>
                  <span className="flex-1 min-w-0 truncate text-xs text-slate-600 font-medium">
                    {videoFile ? videoFile.name : 'Belum ada file dipilih (.MP4 / .MOV)'}
                  </span>
                  {videoFile && (
                    <span className="shrink-0 text-[11px] font-mono text-slate-500">
                      {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Bar Persentase 0% -> 100% */}
              {isAnalyzing && (
                <div className="p-4 rounded-2xl bg-[#E6ECF5] shadow-[inset_4px_4px_8px_#c5d0e0,inset_-4px_-4px_8px_#ffffff] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0A192F]">{analysisStage}</span>
                    <span className="font-mono tabular-nums font-extrabold text-[#2563EB]">
                      {analysisPercent}%
                    </span>
                  </div>

                  <div className="w-full h-3 rounded-full bg-slate-300/70 overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0A192F] via-[#2563EB] to-[#3B82F6] transition-all duration-300 ease-out"
                      style={{ width: `${analysisPercent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                    <span className={analysisPercent >= 30 ? 'text-[#2563EB]' : ''}>
                      30% Visual &amp; Audio
                    </span>
                    <span className={analysisPercent >= 70 ? 'text-[#2563EB]' : ''}>
                      70% Analisis Gemini
                    </span>
                    <span className={analysisPercent >= 100 ? 'text-[#2563EB]' : ''}>
                      100% Resep Tersimpan
                    </span>
                  </div>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs font-semibold text-rose-600 bg-rose-50 px-3.5 py-2.5 rounded-xl">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetModal}
                  disabled={isAnalyzing}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#0A192F] bg-[#E6ECF5] shadow-[4px_4px_8px_#c5d0e0,-4px_-4px_8px_#ffffff] disabled:opacity-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isAnalyzing || !videoFile}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] shadow-[4px_4px_10px_#b9c6db] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isAnalyzing ? `Menganalisis (${analysisPercent}%)...` : 'Analisis & Simpan Resep'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};