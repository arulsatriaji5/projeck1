import React, { useEffect, useState } from 'react';
import { Sidebar, SidebarTabId } from './components/Sidebar';
import { HomeDashboardView } from './components/HomeDashboardView';
import { ProcessingDashboardView } from './components/ProcessingDashboardView';
import { ResultsGridView } from './components/ResultsGridView';
import { MyProjectsView } from './components/MyProjectsView';
import { ReferenceVaultView } from './components/ReferenceVaultView';
import { SettingsView } from './components/SettingsView';
import { RecipeStyleModal } from './components/RecipeStyleModal';
import { ClipCard } from './components/ClipCard';
import { VideoPlayerVertical } from './components/VideoPlayerVertical';
import { TimelineEditor } from './components/TimelineEditor';
import { CaptionEditorModal } from './components/CaptionEditorModal';
import { ExportModal } from './components/ExportModal';
import { ViralAnalysisDrawer } from './components/ViralAnalysisDrawer';
import {
  AiEditFloatingWidget,
  EditorUndoSnapshot,
  VideoAiEditActions,
} from './components/AiEditFloatingWidget';
import {
  SAMPLE_VIDEOS,
  INITIAL_PROJECTS,
  CLIP_THUMBNAILS,
  SAMPLE_VIDEO_STREAM,
} from './data/sampleData';
import { getStoredReferences, saveStoredReferences } from './data/defaultReferences';
import {
  VideoData,
  ClipItem,
  AspectRatioType,
  CaptionStyleType,
  CaptionItem,
  ReferenceItem,
  RecipeStyleConfig,
  ProjectItem,
  MotionGraphicItem,
} from './types';
import { ArrowLeft, CheckCircle2, Sparkles, Flame, Youtube } from 'lucide-react';
import { extractLocalAudioWavBase64 } from './utils/audioExtractor';
import { pickBestHighlightWordClient } from './utils/subtitleHelpers';
import { AutoScriptView } from './components/AutoScriptView';
import {
  extractYouTubeVideoId,
  isDirectPlayableMediaUrl,
  resolveYouTubeTranscriptSmart,
} from './utils/youtubeTranscript';

type ActiveWorkspaceView =
  | 'home'
  | 'processing'
  | 'results'
  | 'editor'
  | 'projects'
  | 'transcribe'
  | 'references'
  | 'settings';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveWorkspaceView>('home');
  const [sidebarTab, setSidebarTab] = useState<SidebarTabId>('home');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('clipa_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('clipa_sidebar_collapsed', String(isSidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [isSidebarCollapsed]);

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => !prev);
  };

  const [credits] = useState(250);
  const maxCredits = 300;

  // Input & Recipe State
  const [videoUrl, setVideoUrl] = useState('https://www.youtube.com/watch?v=LXb3EKWsInQ');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [references, setReferences] = useState<ReferenceItem[]>(getStoredReferences);

  const [recipe, setRecipe] = useState<RecipeStyleConfig>(() => {
    const firstRef = getStoredReferences()[0];
    return {
      layout: firstRef?.styleRecipe?.aspectRatio || '9:16',
      framingLayout: firstRef?.styleRecipe?.framingLayout || 'full-bleed',
      autoHook: firstRef?.styleRecipe ? !firstRef.styleRecipe.hasEditorialCard : true,
      subtitleTemplateId: firstRef?.id || 'default',
      subtitleTemplateName: firstRef?.title || 'Default Studio',
      customInstructions: '',
    };
  });
  const [isRecipeModalOpen, setIsRecipeModalOpen] = useState(false);

  // Projects & Results State
  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [currentVideoData, setCurrentVideoData] = useState<VideoData>(SAMPLE_VIDEOS['podcast-ai']);
  const [selectedClip, setSelectedClip] = useState<ClipItem>(SAMPLE_VIDEOS['podcast-ai'].clips[0]);
  const [processingLabel, setProcessingLabel] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Editor State
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleType>('hormozi');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioType>('9:16');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Auxiliary Modals & Toast
  const [isCaptionModalOpen, setIsCaptionModalOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [analysisClip, setAnalysisClip] = useState<ClipItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [editorSourceDuration, setEditorSourceDuration] = useState<number>(0);

  useEffect(() => {
    const mediaUrl = selectedClip?.mp4Url || selectedClip?.videoSrc || '';
    if (!mediaUrl && !uploadedFile) {
      setEditorSourceDuration(selectedClip?.sourceDuration || 0);
      return;
    }
    let cancelled = false;
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    const objUrl = uploadedFile ? URL.createObjectURL(uploadedFile) : '';
    vid.src = objUrl || mediaUrl;
    vid.onloadedmetadata = () => {
      if (!cancelled && Number.isFinite(vid.duration) && vid.duration > 0) {
        setEditorSourceDuration(Math.round(vid.duration * 100) / 100);
      }
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
    vid.onerror = () => {
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
    return () => {
      cancelled = true;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [uploadedFile, selectedClip?.videoSrc, selectedClip?.mp4Url, selectedClip?.sourceDuration]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Sidebar Navigation Handler
  const handleSelectSidebarTab = (tab: SidebarTabId) => {
    setSidebarTab(tab);
    setIsPlaying(false);
    if (tab === 'home') {
      setActiveView(isProcessing ? 'processing' : 'home');
    } else if (tab === 'projects') {
      setActiveView('projects');
    } else if (tab === 'edit-manual') {
      setActiveView('editor');
    } else if (tab === 'transcribe') {
      setActiveView('transcribe');
    } else if (tab === 'references') {
      setActiveView('references');
    } else if (tab === 'settings') {
      setActiveView('settings');
    } else {
      setActiveView('home');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Reference Vault CRUD
  const handleAddReference = (newRef: ReferenceItem) => {
    const updated = [newRef, ...references];
    setReferences(updated);
    saveStoredReferences(updated);
    showToast(`Template "${newRef.title}" berhasil ditambahkan ke Gudang Referensi.`);
  };

  const handleDeleteReference = (id: string) => {
    const updated = references.filter((r) => r.id !== id);
    setReferences(updated);
    saveStoredReferences(updated);
    if (recipe.subtitleTemplateId === id) {
      setRecipe((prev) => ({
        ...prev,
        layout: '9:16',
        framingLayout: 'full-bleed',
        subtitleTemplateId: 'default',
        subtitleTemplateName: 'Default Studio',
      }));
    }
    showToast('Template berhasil dihapus dari Gudang Referensi.');
  };

  const handleSelectTemplateFromVault = (item: ReferenceItem) => {
    setRecipe((prev) => ({
      ...prev,
      layout: item.styleRecipe?.aspectRatio || prev.layout,
      framingLayout: item.styleRecipe?.framingLayout || 'full-bleed',
      subtitleTemplateId: item.id,
      subtitleTemplateName: item.title,
    }));
    showToast(`Gaya "${item.title}" diterapkan ke Resep Auto-Clip.`);
  };

  // Execute Automation: POST /api/auto-clip
  const handleProcessVideo = async () => {
    const targetUrl = uploadedFile ? `local://${uploadedFile.name}` : videoUrl.trim();
    if (!targetUrl) return;

    const label = uploadedFile ? uploadedFile.name : videoUrl.trim();
    const localObjectUrl = uploadedFile ? URL.createObjectURL(uploadedFile) : null;
    const activeRef = references.find((r) => r.id === recipe.subtitleTemplateId);
    const activeStyleRecipe = activeRef?.styleRecipe;
    const resolvedRatio: AspectRatioType =
      activeStyleRecipe?.aspectRatio || recipe.layout || '9:16';
    const resolvedFraming =
      activeStyleRecipe?.framingLayout || recipe.framingLayout || 'full-bleed';

    // Helper: Sematkan resep referensi, rasio, framingLayout & SFX/Transisi secara kondisional ke tiap klip
    const enrichClipWithReferenceStyle = (clip: ClipItem): ClipItem => ({
      ...clip,
      aspectRatio: resolvedRatio,
      framingLayout: resolvedFraming,
      styleRecipe: activeStyleRecipe,
      editorialHeadline: clip.editorialHeadline || clip.title,
      editorialHighlightWord:
        clip.editorialHighlightWord ||
        clip.captions?.[0]?.highlightWord ||
        clip.title.split(' ').slice(-2).join(' '),
      // SFX & Transisi Zoom HANYA aktif jika true pada video referensi
      applySfx: Boolean(activeStyleRecipe?.hasSfx),
      applyZoomTransitions: Boolean(activeStyleRecipe?.hasZoomTransitions),
    });

    setProcessingLabel(label);
    setIsProcessing(true);
    setIsPlaying(false);
    setCurrentTime(0);
    setSidebarTab('home');
    setActiveView('processing');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const referenceInstructions = [
      activeRef ? `[Template ${activeRef.title}]: ${activeRef.notes}` : '',
      recipe.customInstructions,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const extractedAudio = uploadedFile ? await extractLocalAudioWavBase64(uploadedFile) : null;
      const ytResolved = !uploadedFile ? await resolveYouTubeTranscriptSmart(targetUrl) : null;
      const resolvedSourceYtId = ytResolved?.videoId || extractYouTubeVideoId(targetUrl) || undefined;
      if (ytResolved?.title) {
        setProcessingLabel(ytResolved.title);
      }

      const response = await fetch('/api/auto-clip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode: uploadedFile ? 'local' : 'youtube',
          sourceVideoUrl: uploadedFile ? '' : (ytResolved?.cleanUrl || targetUrl),
          videoId: uploadedFile ? undefined : resolvedSourceYtId,
          videoTitle: ytResolved?.title || undefined,
          fileName: uploadedFile?.name,
          videoDuration: extractedAudio?.duration || ytResolved?.durationSeconds || undefined,
          sourceEndSeconds: ytResolved?.durationSeconds || undefined,
          transcriptSegments: ytResolved?.segments || undefined,
          audioBase64: extractedAudio?.audioBase64,
          audioMimeType: extractedAudio?.audioMimeType,
          audioOffsetSeconds: extractedAudio?.audioOffsetSeconds ?? 0,
          recipe,
          styleRecipe: activeStyleRecipe,
          referenceInstructions,
        }),
      });

      const payload: any = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error || 'Gagal memproses klip otomatis.');
      }

      const effectiveYtId =
        !uploadedFile
          ? (extractYouTubeVideoId(payload?.videoId || resolvedSourceYtId || targetUrl) || undefined)
          : undefined;
      const pickDirectMp4 = (cObj?: any) => {
        if (localObjectUrl) return localObjectUrl;
        const cand = cObj?.mp4Url || cObj?.videoSrc || payload?.mp4Url || payload?.mp4StreamUrl || '';
        if (isDirectPlayableMediaUrl(cand)) return cand;
        return effectiveYtId ? undefined : SAMPLE_VIDEO_STREAM;
      };

      let resolvedVideoData: VideoData;

      if (payload.videoData && Array.isArray(payload.videoData.clips) && payload.videoData.clips.length > 0) {
        const mappedClips: ClipItem[] = payload.videoData.clips
          .map((c: ClipItem, idx: number) => {
            const directMedia = pickDirectMp4(c);
            return enrichClipWithReferenceStyle({
              ...c,
              sourceMode: uploadedFile ? 'local' : 'youtube',
              youtubeVideoId: c.youtubeVideoId || effectiveYtId,
              aspectRatio: c.aspectRatio || recipe.layout,
              thumbnailUrl:
                c.thumbnailUrl ||
                (effectiveYtId ? `https://i.ytimg.com/vi/${effectiveYtId}/hq${(idx % 3) + 1}.jpg` : CLIP_THUMBNAILS[idx % CLIP_THUMBNAILS.length]),
              mp4Url: directMedia,
              videoSrc: directMedia,
            });
          })
          .sort((a: ClipItem, b: ClipItem) => (Number(b.viralScore) || 0) - (Number(a.viralScore) || 0));

        resolvedVideoData = {
          ...payload.videoData,
          videoId: payload.videoData.videoId || effectiveYtId || targetUrl,
          videoTitle: payload.videoData.videoTitle || ytResolved?.title || 'Video Analisis AI',
          thumbnailUrl: payload.videoData.thumbnailUrl || mappedClips[0]?.thumbnailUrl || CLIP_THUMBNAILS[0],
          fullTranscript: Array.isArray(payload.fullTranscript)
            ? payload.fullTranscript
            : Array.isArray(payload.videoData.fullTranscript)
            ? payload.videoData.fullTranscript
            : [],
          clips: mappedClips,
        };
      } else if (Array.isArray(payload.clips) && payload.clips.length > 0) {
        const mappedClips: ClipItem[] = payload.clips
          .map((c: any, idx: number) => {
            const startSec = Number(c.start_sec ?? c.start_seconds ?? c.startTime) || 0;
            const endSec = Number(c.end_sec ?? c.end_seconds ?? c.endTime) || startSec + 30;
            const clipDuration = Math.max(1, endSec - startSec);
            const rawSubs = (Array.isArray(c.subtitles) ? c.subtitles : []).filter(
              (s: any) => s && String(s.text || '').trim().length > 0
            );
            const inputsAreAbs =
              startSec > 1.5 &&
              rawSubs.some((s: any) => {
                const st = Number(s.start_sec ?? s.start);
                return Number.isFinite(st) && st >= startSec - 0.5 && st <= endSec + 1.5;
              });
            const captions: CaptionItem[] = rawSubs.map((s: any, sIdx: number) => {
              const rawS = Number(s.start_sec !== undefined ? s.start_sec : s.start);
              const rawE = Number(s.end_sec !== undefined ? s.end_sec : s.end);
              let relStart =
                inputsAreAbs && Number.isFinite(rawS)
                  ? Math.max(0, rawS - startSec)
                  : Math.max(0, Number(s.start) || 0);
              let relEnd =
                inputsAreAbs && Number.isFinite(rawE)
                  ? Math.max(relStart, rawE - startSec)
                  : Math.max(relStart, Number(s.end) || relStart);
              relStart = Math.min(clipDuration, relStart);
              relEnd = Math.min(clipDuration, relEnd);
              const subText = String(s.text || '').trim();
              const hw = pickBestHighlightWordClient(
                subText,
                String(s.highlightWord || s.highlight || '').trim()
              );
              return {
                id: String(s.id || `sub-${idx + 1}-${sIdx + 1}`),
                start: Math.round(relStart * 100) / 100,
                end: Math.round(relEnd * 100) / 100,
                text: subText,
                highlight: hw || undefined,
                highlightWord: hw || undefined,
              };
            });
            const nearZeroCnt = captions.filter((cap) => cap.start <= 0.15).length;
            const hasSquashedOrBad =
              captions.some(
                (cap, ci) =>
                  cap.end - cap.start < 0.35 ||
                  (ci > 0 &&
                    (cap.start < captions[ci - 1].end - 0.08 ||
                      cap.start < captions[ci - 1].start - 0.02))
              ) ||
              (captions.length >= 2 && nearZeroCnt >= 2) ||
              (captions.length >= 3 &&
                captions[captions.length - 1].end - captions[0].start < clipDuration * 0.45);
            if (hasSquashedOrBad && captions.length > 0) {
              const weights = captions.map((cap) => Math.max(1, cap.text.replace(/\s+/g, '').length));
              const totalChars = Math.max(1, weights.reduce((a, b) => a + b, 0));
              let cursor = 0;
              captions.forEach((cap, ci) => {
                const dur = clipDuration * (weights[ci] / totalChars);
                cap.start = Math.round(cursor * 100) / 100;
                cap.end =
                  ci === captions.length - 1
                    ? Math.round(clipDuration * 100) / 100
                    : Math.round(Math.min(clipDuration, cursor + dur) * 100) / 100;
                cap.end = Math.max(Math.min(clipDuration, cap.start + 0.35), cap.end);
                cursor += dur;
              });
            }

            const clipYtId = extractYouTubeVideoId(c.videoId || effectiveYtId || '') || undefined;
            const directMedia = pickDirectMp4(c);
            return enrichClipWithReferenceStyle({
              id: String(c.id || `clip-${Date.now()}-${idx + 1}`),
              sourceMode: uploadedFile ? 'local' : 'youtube',
              youtubeVideoId: clipYtId,
              title: String(c.title || `Klip #${idx + 1}`),
              hook: String(c.hook_headline || c.hook || 'Momen terbaik pilihan AI.'),
              startTime: startSec,
              endTime: endSec,
              duration: String(c.duration || '00:30'),
              viralScore: Number(c.viral_score ?? c.score ?? c.viralScore) || 85,
              scoreReason: String(
                c.alasan_viral || c.scoreReason || 'Dipilih otomatis oleh AI Auto-Clip Pipeline.'
              ),
              aspectRatio: recipe.layout,
              category: 'Viral Hook',
              captions,
              thumbnailUrl:
                c.thumbnailUrl ||
                c.coverImage ||
                (clipYtId ? `https://i.ytimg.com/vi/${clipYtId}/hq${(idx % 3) + 1}.jpg` : CLIP_THUMBNAILS[idx % CLIP_THUMBNAILS.length]),
              mp4Url: directMedia,
              videoSrc: directMedia,
            });
          })
          .sort((a: ClipItem, b: ClipItem) => (Number(b.viralScore) || 0) - (Number(a.viralScore) || 0));

        const totalSec = Math.max(
          1,
          Math.round(Number(payload.videoDurationSec) || extractedAudio?.duration || ytResolved?.durationSeconds || 60)
        );
        const mins = Math.floor(totalSec / 60).toString().padStart(2, '0');
        const secs = Math.floor(totalSec % 60).toString().padStart(2, '0');

        resolvedVideoData = {
          videoId: payload.videoId || effectiveYtId || targetUrl,
          videoTitle:
            payload.videoTitle ||
            ytResolved?.title ||
            (uploadedFile ? uploadedFile.name.replace(/\.[^/.]+$/, '') : 'Video Analisis AI'),
          channelName: uploadedFile ? 'File Video Lokal' : 'YouTube Source',
          totalDuration: `${mins}:${secs}`,
          thumbnailUrl: mappedClips[0]?.thumbnailUrl || CLIP_THUMBNAILS[0],
          fullTranscript: Array.isArray(payload.fullTranscript) ? payload.fullTranscript : [],
          clips: mappedClips,
        };
      } else {
        // Map single blueprint response if returned
        const bp = payload.blueprint;
        const directMedia = pickDirectMp4();
        const singleClip: ClipItem = enrichClipWithReferenceStyle({
          id: `clip-${Date.now()}`,
          sourceMode: uploadedFile ? 'local' : 'youtube',
          youtubeVideoId: effectiveYtId,
          title: bp?.clip_title || 'Klip Sorotan AI',
          hook: bp?.hook_summary || 'Momen terbaik pilihan AI.',
          startTime: Number(bp?.start_time) || 0,
          endTime: Number(bp?.end_time) || 40,
          duration: `00:${Math.max(10, Math.round(Number(bp?.duration) || 35))
            .toString()
            .padStart(2, '0')}`,
          viralScore: 98,
          scoreReason: 'Dipilih otomatis oleh AI Auto-Clip Pipeline.',
          aspectRatio: recipe.layout,
          category: 'Viral Hook',
          thumbnailUrl: effectiveYtId ? `https://i.ytimg.com/vi/${effectiveYtId}/hq1.jpg` : CLIP_THUMBNAILS[0],
          mp4Url: directMedia,
          videoSrc: directMedia,
          captions: (bp?.subtitles || []).map(
            (
              s: {
                text: string;
                start: number;
                end: number;
                highlightWord?: string;
                highlight?: string;
              },
              idx: number
            ) => ({
              id: `c-${idx}`,
              start: s.start,
              end: s.end,
              text: s.text,
              highlight: s.highlightWord || s.highlight,
              highlightWord: s.highlightWord || s.highlight,
            })
          ),
        });

        resolvedVideoData = {
          videoId: effectiveYtId || targetUrl,
          videoTitle: uploadedFile
            ? uploadedFile.name.replace(/\.[^/.]+$/, '')
            : (ytResolved?.title || singleClip.title),
          channelName: uploadedFile ? 'File Video Lokal' : 'YouTube Source',
          totalDuration: singleClip.duration,
          thumbnailUrl: singleClip.thumbnailUrl || CLIP_THUMBNAILS[0],
          clips: [singleClip],
        };
      }

      setCurrentVideoData(resolvedVideoData);
      setSelectedClip(resolvedVideoData.clips[0]);
      setAspectRatio(resolvedRatio);

      const newProject: ProjectItem = {
        id: `proj-${Date.now()}`,
        title: resolvedVideoData.videoTitle,
        sourceUrl: targetUrl,
        sourceType: uploadedFile ? 'local' : 'youtube',
        createdAt: 'Baru saja',
        aspectRatio: resolvedRatio,
        framingLayout: resolvedFraming,
        clipsCount: resolvedVideoData.clips.length,
        topScore: Math.max(...resolvedVideoData.clips.map((c) => c.viralScore)),
        thumbnailUrl: resolvedVideoData.thumbnailUrl || CLIP_THUMBNAILS[0],
        fullTranscript: resolvedVideoData.fullTranscript || [],
        videoData: resolvedVideoData,
      };

      setProjects((prev) => [newProject, ...prev]);
      setActiveView('results');
      showToast(`${resolvedVideoData.clips.length} klip vertikal pilihan siap ditonton atau diedit!`);
    } catch (err: any) {
      console.error('handleProcessVideo error:', err);
      showToast(err?.message || 'Terjadi kendala saat memproses video. Silakan coba lagi.');
      setActiveView('home');
    } finally {
      setIsProcessing(false);
    }
  };

  // Clip Actions
  const handleDownloadClip = (clip: ClipItem) => {
    const downloadUrl = clip.mp4Url || clip.videoSrc || SAMPLE_VIDEO_STREAM;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `[ClipA]_${clip.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(`Mengunduh klip "${clip.title.slice(0, 32)}..." (MP4)`);
  };

  const handleOpenManualEditor = (clip: ClipItem) => {
    setSelectedClip(clip);
    setAspectRatio(clip.aspectRatio || clip.styleRecipe?.aspectRatio || '9:16');
    setCurrentTime(0);
    setIsPlaying(false);
    setActiveView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateCaptions = (updatedCaptions: CaptionItem[]) => {
    const updatedClip = { ...selectedClip, captions: updatedCaptions };
    setSelectedClip(updatedClip);
    setCurrentVideoData((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === updatedClip.id ? updatedClip : c)),
    }));
  };

  const handleUpdateMotionGraphics = (updatedMotionGraphics: MotionGraphicItem[]) => {
    const updatedClip = { ...selectedClip, motionGraphics: updatedMotionGraphics };
    setSelectedClip(updatedClip);
    setCurrentVideoData((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === updatedClip.id ? updatedClip : c)),
    }));
  };

  const handleApplyAiEditSnapshot = (snap: EditorUndoSnapshot) => {
    setSelectedClip(snap.clip);
    setAspectRatio(snap.aspectRatio);
    setCaptionStyle(snap.captionStyle);
    setCurrentVideoData((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === snap.clip.id ? snap.clip : c)),
    }));
    showToast('Perubahan AI Edit dibatalkan (Undo).');
  };

  const formatClipClock = (sec: number) => {
    const safe = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(safe / 60).toString().padStart(2, '0');
    const s = (safe % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const resolveFileForClipAudio = async (clipObj: ClipItem): Promise<File | null> => {
    if (uploadedFile) return uploadedFile;
    const url = clipObj.mp4Url || clipObj.videoSrc || '';
    if (!url) return null;
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const blob = await resp.blob();
      return new File([blob], 'clip-source.mp4', { type: blob.type || 'video/mp4' });
    } catch {
      return null;
    }
  };

  const handleApplyAiEditActions = async (actions: VideoAiEditActions): Promise<string[]> => {
    const badges: string[] = [];
    let nextClip: ClipItem = {
      ...selectedClip,
      captions: [...(selectedClip.captions || [])],
      motionGraphics: [...(selectedClip.motionGraphics || [])],
      styleRecipe: selectedClip.styleRecipe ? { ...selectedClip.styleRecipe } : undefined,
    };
    let nextAspect: AspectRatioType = aspectRatio;
    let nextCaptionStyle: CaptionStyleType = captionStyle;
    let didTrimOrSlice = false;
    let prePopulatedTrimSubs: CaptionItem[] | null = null;

    const prevStart = Math.max(0, Number(nextClip.startTime) || 0);
    const knownSourceDur = Math.max(
      editorSourceDuration || 0,
      Number(nextClip.sourceDuration) || 0,
      Number(nextClip.endTime) || 0
    );

    const applyTrimBounds = (rawStart: number, rawEnd: number) => {
      let s = Math.max(0, Number(rawStart) || 0);
      let e = Math.max(s + 1.5, Number(rawEnd) || s + 15);
      if (knownSourceDur > 1.5) {
        e = Math.min(knownSourceDur, e);
        s = Math.min(Math.max(0, e - 1.5), s);
      }
      s = Math.round(s * 100) / 100;
      e = Math.round(e * 100) / 100;
      const dur = Math.max(1.5, Math.round((e - s) * 10) / 10);

      nextClip.startTime = s;
      nextClip.endTime = e;
      nextClip.duration = `${dur.toFixed(1)}s`;
      if (knownSourceDur > 1.5) {
        nextClip.sourceDuration = knownSourceDur;
      }

      if (!actions.autoGenerateSubtitlesForTrim && actions.clearSubtitles !== true) {
        nextClip.captions = (nextClip.captions || [])
          .map((cap) => {
            const absS = prevStart + cap.start;
            const absE = prevStart + cap.end;
            const relS = Math.max(0, Math.round((absS - s) * 100) / 100);
            const relE = Math.min(dur, Math.round((absE - s) * 100) / 100);
            return relE > relS + 0.1 ? { ...cap, start: relS, end: relE } : null;
          })
          .filter((x): x is CaptionItem => Boolean(x));
      }

      didTrimOrSlice = true;
      setCurrentTime(0);
      badges.push(`✓ Klip dipotong (${formatClipClock(s)} - ${formatClipClock(e)})`);
    };

    const mapLocSubtitlesToCaptions = (locData: any, trimStart: number, trimDur: number): CaptionItem[] => {
      const rawSegs = Array.isArray(locData?.wordSegments)
        ? locData.wordSegments
        : (Array.isArray(locData?.subtitles) ? locData.subtitles : []);
      return rawSegs
        .map((s: any, idx: number) => {
          const rawS = Number(s?.start ?? s?.start_sec) || 0;
          const rawE = Number(s?.end ?? s?.end_sec) || rawS + 1.2;
          const rS = Math.max(0, Math.round((rawS - trimStart) * 100) / 100);
          const rE = Math.min(trimDur, Math.max(rS + 0.15, Math.round((rawE - trimStart) * 100) / 100));
          const txt = String(s?.text || '').trim();
          return {
            id: `cap-ai-trim-${idx}-${Date.now()}`,
            start: rS,
            end: rE,
            text: txt,
            highlightWord: pickBestHighlightWordClient(txt.split(/\s+/).filter(Boolean), ''),
          };
        })
        .filter((c: CaptionItem) => c.text.length > 0 && c.end > c.start);
    };

    // 1A. Acoustic Quote-to-Trim (when pasted timestamp exceeds local screen-recording length)
    if (actions.matchQuoteToTrim && actions.matchQuoteToTrim.trim()) {
      const targetQuote = actions.matchQuoteToTrim.trim();
      let located = false;
      const srcFile = await resolveFileForClipAudio(nextClip);
      if (srcFile) {
        let scanOffset = 0;
        let fullAudioDur = knownSourceDur;
        for (let pass = 0; pass < 6; pass++) {
          const wav = await extractLocalAudioWavBase64(srcFile, scanOffset);
          if (!wav || !wav.audioBase64) break;
          fullAudioDur = Math.max(fullAudioDur, wav.duration || 0);
          const locRes = await fetch('/api/locate-quote-trim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              quoteText: targetQuote,
              audioBase64: wav.audioBase64,
              audioMimeType: wav.audioMimeType,
              audioOffsetSeconds: wav.audioOffsetSeconds,
              videoDurationSeconds: fullAudioDur,
            }),
          });
          const locData = await locRes.json().catch(() => null);
          if (locRes.ok && locData?.success && locData.found) {
            const matchedS = Number(locData.matchedStartSeconds ?? locData.startSeconds) || 0;
            const matchedE = Number(locData.matchedEndSeconds ?? locData.endSeconds) || (matchedS + 5);
            applyTrimBounds(matchedS, matchedE);
            const trimStart = nextClip.startTime;
            const trimDur = Math.max(1.5, nextClip.endTime - nextClip.startTime);
            const mapped = mapLocSubtitlesToCaptions(locData, trimStart, trimDur);
            if (mapped.length > 0) {
              prePopulatedTrimSubs = mapped;
            }
            located = true;
            break;
          }
          if (!fullAudioDur || wav.audioOffsetSeconds + 330 >= fullAudioDur) break;
          scanOffset = wav.audioOffsetSeconds + 320;
        }
      } else if (nextClip.youtubeVideoId) {
        const locRes = await fetch('/api/locate-quote-trim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quoteText: targetQuote,
            videoId: nextClip.youtubeVideoId,
            videoDurationSeconds: knownSourceDur,
          }),
        });
        const locData = await locRes.json().catch(() => null);
        if (locRes.ok && locData?.success && locData.found) {
          const matchedS = Number(locData.matchedStartSeconds ?? locData.startSeconds) || 0;
          const matchedE = Number(locData.matchedEndSeconds ?? locData.endSeconds) || (matchedS + 5);
          applyTrimBounds(matchedS, matchedE);
          const trimStart = nextClip.startTime;
          const trimDur = Math.max(1.5, nextClip.endTime - nextClip.startTime);
          const mapped = mapLocSubtitlesToCaptions(locData, trimStart, trimDur);
          if (mapped.length > 0) {
            prePopulatedTrimSubs = mapped;
          }
          located = true;
        }
      }
      if (!located) {
        badges.push('⚠ Kutipan tidak ditemukan di audio');
      }
    } else if (
      actions.trimRange &&
      Number.isFinite(Number(actions.trimRange.startSeconds)) &&
      Number.isFinite(Number(actions.trimRange.endSeconds)) &&
      Number(actions.trimRange.endSeconds) > Number(actions.trimRange.startSeconds)
    ) {
      applyTrimBounds(Number(actions.trimRange.startSeconds), Number(actions.trimRange.endSeconds));
    }

    // 1B. Set Video Title
    if (actions.setVideoTitle && String(actions.setVideoTitle).trim()) {
      nextClip.title = String(actions.setVideoTitle).trim();
      badges.push('✓ Judul diperbarui');
    }

    if (actions.setAspectRatio && actions.setAspectRatio.toLowerCase() !== 'asli') {
      const validRatios: AspectRatioType[] = ['9:16', '16:9', '1:1', '4:5', '3:4', '4:3', '5:8', '2:1', '2.35:1', '1.85:1'];
      const found = validRatios.find((r) => r === actions.setAspectRatio);
      if (found) {
        nextAspect = found;
        nextClip.aspectRatio = found;
        badges.push(`✓ Rasio ${found}`);
      }
    }

    if (actions.enableAutoReframe) {
      nextClip.framingLayout = 'full-bleed';
      badges.push('✓ Auto Reframe');
    }

    if (actions.setPlaybackSpeed) {
      badges.push(`✓ Speed ${Number(actions.setPlaybackSpeed).toFixed(1)}x`);
    }

    if (actions.clearSubtitles) {
      nextClip.captions = [];
      badges.push('✓ Subtitle Dihapus');
    } else {
      if (actions.setSubtitleTemplate) {
        const tplLower = actions.setSubtitleTemplate.toLowerCase();
        if (tplLower.includes('neon')) nextCaptionStyle = 'neon';
        else if (tplLower.includes('karaoke') || tplLower.includes('pill')) nextCaptionStyle = 'karaoke';
        else if (tplLower.includes('simple') || tplLower.includes('clean') || tplLower.includes('minimal')) nextCaptionStyle = 'minimal';
        else nextCaptionStyle = 'hormozi';
        badges.push(`✓ Gaya ${actions.setSubtitleTemplate}`);
      }
      if (actions.setSubtitleHighlightColor) {
        nextClip.styleRecipe = {
          ...(nextClip.styleRecipe || {
            cornerBadge: { enabled: false, text: '', position: 'top-left', accentColor: '#DC2626', hasLeftBracket: false },
            hasEditorialCard: false,
            subtitleMode: 'multi-word',
            subtitleColor: actions.setSubtitleHighlightColor,
            subtitleStrokeColor: '#000000',
            hasSfx: false,
            hasZoomTransitions: false,
          }),
          highlightWordColor: actions.setSubtitleHighlightColor,
          primaryTextColor: actions.setSubtitleHighlightColor,
        };
        badges.push(`✓ Subtitle ${actions.setSubtitleHighlightColor === '#FACC15' ? 'Kuning' : actions.setSubtitleHighlightColor}`);
      }
    }

    if (actions.addHookOverlay?.text) {
      const clipDurNow = Math.max(1.5, nextClip.endTime - nextClip.startTime || 30);
      nextClip.hook = actions.addHookOverlay.text.trim();
      nextClip.hookPosition = 'top';
      nextClip.hookTemplate = actions.addHookOverlay.template || 'quote_white';
      nextClip.hookDuration = didTrimOrSlice
        ? clipDurNow
        : Math.max(1.5, Math.min(clipDurNow, Number(actions.addHookOverlay.durationSeconds) || clipDurNow));
      badges.push('✓ Hook Heading terpasang');
    } else if (actions.updateExistingHookText) {
      nextClip.hook = actions.updateExistingHookText.trim();
      badges.push('✓ Update Hook');
    }

    if (actions.addSfx?.type) {
      nextClip.applySfx = true;
      badges.push(`✓ SFX ${actions.addSfx.type.toUpperCase()}`);
    }

    if (!didTrimOrSlice && actions.trimEndSeconds && Number.isFinite(actions.trimEndSeconds)) {
      const nextEnd = Math.max(nextClip.startTime + 1.5, nextClip.startTime + Number(actions.trimEndSeconds));
      nextClip.endTime = nextEnd;
      nextClip.duration = `${Math.round(nextEnd - nextClip.startTime)}s`;
      badges.push(`✓ Durasi ${Math.round(nextEnd - nextClip.startTime)}s`);
    }

    // 1C. Auto-generate synced subtitles strictly for the newly trimmed slice
    const shouldGenerateSubs =
      actions.clearSubtitles !== true &&
      Boolean(
        actions.autoGenerateSubtitlesForTrim ||
          actions.generateAutoSubtitles ||
          (prePopulatedTrimSubs && prePopulatedTrimSubs.length > 0)
      );
    if (shouldGenerateSubs) {
      if (prePopulatedTrimSubs && prePopulatedTrimSubs.length > 0) {
        nextClip.captions = prePopulatedTrimSubs;
        badges.push(`✓ Subtitle otomatis dibuat (${nextClip.captions.length} segmen)`);
      } else {
        const trimS = Math.max(0, Number(nextClip.startTime) || 0);
        const trimE = Math.max(trimS + 1.5, Number(nextClip.endTime) || trimS + 15);
        const trimDur = trimE - trimS;
        const srcFile = await resolveFileForClipAudio(nextClip);
        const subPayload: Record<string, any> = {
          startSec: trimS,
          endSec: trimE,
          fileName: nextClip.title || 'Clip Video',
        };
        if (srcFile) {
          const wav = await extractLocalAudioWavBase64(srcFile, trimS, {
            maxDurationSeconds: Math.min(340, trimDur + 1.5),
          });
          if (wav && wav.audioBase64) {
            subPayload.audioBase64 = wav.audioBase64;
            subPayload.audioMimeType = wav.audioMimeType;
            subPayload.startSec = Math.max(0, trimS - wav.audioOffsetSeconds);
            subPayload.endSec = Math.max(subPayload.startSec + 1, trimE - wav.audioOffsetSeconds);
          }
        } else if (nextClip.youtubeVideoId) {
          subPayload.videoId = nextClip.youtubeVideoId;
        }
        if (subPayload.audioBase64 || subPayload.videoId) {
          try {
            const subRes = await fetch('/api/generate-subtitles', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(subPayload),
            });
            const subData = await subRes.json().catch(() => null);
            if (subRes.ok && subData?.success && Array.isArray(subData.subtitles)) {
              const baseOffset = subPayload.audioBase64 ? subPayload.startSec : trimS;
              nextClip.captions = subData.subtitles
                .map((s: any, idx: number) => {
                  const rS = Math.max(0, Math.round(((Number(s.start_sec) || 0) - baseOffset) * 100) / 100);
                  const rE = Math.min(trimDur, Math.max(rS + 0.15, Math.round(((Number(s.end_sec) || 0) - baseOffset) * 100) / 100));
                  const txt = String(s.text || '').trim();
                  return {
                    id: `cap-ai-${idx}-${Date.now()}`,
                    start: rS,
                    end: rE,
                    text: txt,
                    highlightWord: pickBestHighlightWordClient(txt.split(/\s+/).filter(Boolean), ''),
                  };
                })
                .filter((c: CaptionItem) => c.text.length > 0 && c.end > c.start);
              if (nextClip.captions.length > 0) {
                badges.push(`✓ Subtitle otomatis dibuat (${nextClip.captions.length} segmen)`);
              }
            }
          } catch {
            // non-fatal subtitle generation failure
          }
        }
      }
    }

    if (actions.addMotionGraphic) {
      const mg = actions.addMotionGraphic;
      const clipDur = Math.max(2, nextClip.endTime - nextClip.startTime || 30);
      const rawAt = Number.isFinite(Number(mg.atSeconds)) ? Number(mg.atSeconds) : currentTime;
      const startTime = Math.max(0, Math.min(Math.max(0, clipDur - 1), Math.round(rawAt * 10) / 10));
      const duration = Math.max(1, Math.min(clipDur - startTime, Number(mg.durationSeconds) || 4));
      const newMg: MotionGraphicItem = {
        id: `mg-ai-${Date.now()}`,
        type: mg.type || 'callout-card',
        title: String(mg.title || 'Sorotan Utama'),
        subtitle: String(mg.subtitle || ''),
        startValue: mg.startValue || undefined,
        endValue: mg.endValue || undefined,
        accentColor: mg.accentColor || '#2563EB',
        startTime,
        duration,
      };
      nextClip.motionGraphics = [...(nextClip.motionGraphics || []), newMg];
      badges.push(`✓ Remotion ${mg.type}`);
    }

    setAspectRatio(nextAspect);
    setCaptionStyle(nextCaptionStyle);
    setSelectedClip(nextClip);
    setCurrentVideoData((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === nextClip.id ? nextClip : c)),
    }));
    return badges;
  };

  const handleOpenProject = (project: ProjectItem) => {
    setCurrentVideoData(project.videoData);
    if (project.videoData.clips.length > 0) {
      setSelectedClip(project.videoData.clips[0]);
    }
    setSidebarTab('home');
    setActiveView('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    showToast('Proyek dihapus dari riwayat.');
  };

  const editorFilteredClips = currentVideoData.clips.filter((clip) => {
    if (filterCategory === 'all') return true;
    return clip.viralScore >= 95;
  });

  return (
    <div className="min-h-screen lg:flex bg-[#E6ECF5] text-[#0A192F] font-sans selection:bg-[#2563EB] selection:text-white">
      {/* Collapsible Left Sidebar */}
      <Sidebar
        activeTab={sidebarTab}
        onSelectTab={handleSelectSidebarTab}
        projectsCount={projects.length}
        referencesCount={references.length}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      {/* Fluid Main Content Area */}
      <main className="flex-1 min-w-0 min-h-screen transition-all duration-300">
        {activeView === 'home' && (
          <HomeDashboardView
            videoUrl={videoUrl}
            setVideoUrl={setVideoUrl}
            uploadedFile={uploadedFile}
            setUploadedFile={setUploadedFile}
            recipe={recipe}
            onOpenRecipeModal={() => setIsRecipeModalOpen(true)}
            onProcessVideo={handleProcessVideo}
            isProcessing={isProcessing}
            recentProjects={projects}
            onOpenProject={handleOpenProject}
          />
        )}

        {activeView === 'processing' && (
          <ProcessingDashboardView
            sourceLabel={processingLabel}
            recipe={recipe}
            isUploadingLocal={Boolean(uploadedFile)}
            onCancel={() => {
              setIsProcessing(false);
              setActiveView('home');
            }}
          />
        )}

        {activeView === 'results' && (
          <ResultsGridView
            videoData={currentVideoData}
            onDownloadClip={handleDownloadClip}
            onEditManual={handleOpenManualEditor}
            onBackToHome={() => {
              setSidebarTab('home');
              setActiveView('home');
            }}
            onOpenAnalysis={(clip) => setAnalysisClip(clip)}
          />
        )}

        {activeView === 'projects' && (
          <MyProjectsView
            projects={projects}
            onOpenProject={handleOpenProject}
            onDeleteProject={handleDeleteProject}
            onCreateNew={() => {
              setSidebarTab('home');
              setActiveView('home');
            }}
          />
        )}

        {activeView === 'transcribe' && (
          <AutoScriptView onToast={showToast} />
        )}

        {activeView === 'references' && (
          <ReferenceVaultView
            references={references}
            activeTemplateId={recipe.subtitleTemplateId}
            onSelectAsTemplate={handleSelectTemplateFromVault}
            onAddReference={handleAddReference}
            onDeleteReference={handleDeleteReference}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            recipe={recipe}
            onUpdateRecipe={setRecipe}
            onSavedToast={showToast}
          />
        )}

        {activeView === 'editor' && (
          <div className="min-h-screen bg-[#E6ECF5] px-4 sm:px-6 lg:px-8 py-6 pt-20 lg:pt-6">
            <div className="w-full max-w-[1440px] mx-auto space-y-6">
              {/* Editor Header */}
              <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-300/70">
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveView('results')}
                    title="Kembali ke Hasil"
                    aria-label="Kembali ke Hasil"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-[#E6ECF5] shadow-[4px_4px_8px_#c5d0e0,-4px_-4px_8px_#ffffff] text-[#0A192F] hover:text-[#2563EB] transition-colors cursor-pointer mb-3"
                  >
                    <ArrowLeft className="w-4 h-4 text-[#2563EB]" />
                  </button>

                  <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
                    Editor Video
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    Mengedit: <strong className="text-[#2563EB]">{selectedClip.title}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-3 bg-[#E6ECF5] shadow-[6px_6px_12px_#c5d0e0,-6px_-6px_12px_#ffffff] p-3 rounded-2xl max-w-sm">
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#0A192F] shrink-0">
                    <img
                      src={
                        selectedClip.thumbnailUrl ||
                        currentVideoData.thumbnailUrl ||
                        CLIP_THUMBNAILS[0]
                      }
                      alt={currentVideoData.videoTitle}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0A192F] line-clamp-1">
                      {currentVideoData.videoTitle}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      <span className="text-[#2563EB] flex items-center gap-1 font-semibold truncate">
                        <Youtube className="w-3 h-3 shrink-0" /> {currentVideoData.channelName}
                      </span>
                      <span>· {selectedClip.duration}</span>
                    </div>
                  </div>
                </div>
              </header>

              {/* Editor Grid: Clip List + 9:16 Video Player */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <aside className="lg:col-span-4 bg-[#E6ECF5] shadow-[8px_8px_16px_#c5d0e0,-8px_-8px_16px_#ffffff] rounded-3xl p-4 flex flex-col h-[560px]">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-300/70 mb-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#2563EB]" />
                      <h2 className="text-sm font-extrabold text-[#0A192F]">Daftar Klip</h2>
                    </div>

                    <div className="flex items-center gap-1 bg-[#E6ECF5] shadow-[inset_3px_3px_6px_#c5d0e0,inset_-3px_-3px_6px_#ffffff] p-1 rounded-xl text-xs">
                      <button
                        type="button"
                        onClick={() => setFilterCategory('all')}
                        className={`px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
                          filterCategory === 'all'
                            ? 'bg-[#2563EB] text-white font-bold'
                            : 'text-slate-600 hover:text-[#0A192F]'
                        }`}
                      >
                        Semua ({currentVideoData.clips.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterCategory('high-score')}
                        className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          filterCategory === 'high-score'
                            ? 'bg-[#2563EB] text-white font-bold'
                            : 'text-slate-600 hover:text-[#0A192F]'
                        }`}
                      >
                        <Flame className="w-3 h-3" /> Top
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto pr-1 space-y-3">
                    {editorFilteredClips.map((clip) => (
                      <ClipCard
                        key={clip.id}
                        clip={clip}
                        isSelected={selectedClip.id === clip.id}
                        onSelect={(c) => {
                          setSelectedClip(c);
                          setCurrentTime(0);
                          setIsPlaying(true);
                        }}
                        onOpenAnalysis={(c) => setAnalysisClip(c)}
                      />
                    ))}
                  </div>
                </aside>

                <div className="lg:col-span-8 bg-[#E6ECF5] shadow-[8px_8px_16px_#c5d0e0,-8px_-8px_16px_#ffffff] rounded-3xl p-4 h-[560px] flex flex-col justify-center items-center">
                  <VideoPlayerVertical
                    clip={selectedClip}
                    videoId={currentVideoData.videoId}
                    videoSrc={selectedClip.videoSrc}
                    thumbnailUrl={selectedClip.thumbnailUrl || currentVideoData.thumbnailUrl}
                    captionStyle={captionStyle}
                    setCaptionStyle={setCaptionStyle}
                    aspectRatio={aspectRatio}
                    setAspectRatio={setAspectRatio}
                    currentTime={currentTime}
                    setCurrentTime={setCurrentTime}
                    isPlaying={isPlaying}
                    setIsPlaying={setIsPlaying}
                    onOpenCaptionEditor={() => setIsCaptionModalOpen(true)}
                    onOpenExportModal={() => setIsExportModalOpen(true)}
                  />
                </div>
              </div>

              {/* Interactive Timeline */}
              <TimelineEditor
                clip={selectedClip}
                currentTime={currentTime}
                setCurrentTime={setCurrentTime}
                isPlaying={isPlaying}
                setIsPlaying={setIsPlaying}
                onUpdateCaptions={handleUpdateCaptions}
                onUpdateMotionGraphics={handleUpdateMotionGraphics}
              />
            </div>

            <AiEditFloatingWidget
              clip={selectedClip}
              aspectRatio={aspectRatio}
              captionStyle={captionStyle}
              playheadSeconds={currentTime}
              sourceDurationSeconds={editorSourceDuration || selectedClip.sourceDuration || undefined}
              onApplySnapshot={handleApplyAiEditSnapshot}
              onApplyAiActions={handleApplyAiEditActions}
            />
          </div>
        )}
      </main>

      {/* Modals & Drawers */}
      <RecipeStyleModal
        isOpen={isRecipeModalOpen}
        onClose={() => setIsRecipeModalOpen(false)}
        recipe={recipe}
        onSaveRecipe={(updated) => {
          setRecipe(updated);
          showToast(`Resep diperbarui (${updated.layout}, ${updated.subtitleTemplateName}).`);
        }}
        references={references}
        onOpenReferenceVault={() => {
          setSidebarTab('references');
          setActiveView('references');
        }}
      />

      <CaptionEditorModal
        clip={selectedClip}
        isOpen={isCaptionModalOpen}
        onClose={() => setIsCaptionModalOpen(false)}
        onUpdateCaptions={handleUpdateCaptions}
      />

      <ExportModal
        clip={selectedClip}
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
      />

      <ViralAnalysisDrawer
        clip={analysisClip}
        isOpen={Boolean(analysisClip)}
        onClose={() => setAnalysisClip(null)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0A192F] text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-[#2563EB]/40">
          <CheckCircle2 className="w-5 h-5 text-[#3B82F6] shrink-0" />
          <p className="text-xs sm:text-sm font-semibold">{toastMessage}</p>
        </div>
      )}
    </div>
  );
}