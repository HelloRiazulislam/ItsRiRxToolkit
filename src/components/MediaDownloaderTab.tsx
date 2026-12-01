import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Link2,
  ClipboardPaste,
  X,
  Loader2,
  AlertCircle,
  Film,
  Music,
  Copy,
  Check,
  ExternalLink,
  Terminal,
  History,
  Trash2,
  ShieldCheck,
  Clapperboard,
  MonitorPlay,
  ArrowDownToLine
} from 'lucide-react';
import {
  generateMediaLocalDownloadScript,
  triggerFileDownload
} from '../utils/scriptGenerator';

export type MediaPlatform = 'facebook' | 'instagram' | 'tiktok' | 'youtube' | 'other';

export interface MediaFormatOption {
  id: string;
  label: string;
  quality: string;
  ext: 'mp4' | 'mp3' | 'm4a' | 'webm';
  type: 'video' | 'audio';
  height: number;
  fps: number | null;
  codec: string;
  sizeBytes: number | null;
  sizeLabel: string;
  badge: string | null;
  directUrl?: string;
  ytdlpFormatSpec?: string;
  needsMerge?: boolean;
}

export interface MediaInspectResult {
  platform: MediaPlatform;
  title: string;
  author: string;
  durationSeconds: number;
  durationLabel: string;
  thumbnail: string;
  sourceUrl: string;
  extractor: string;
  formats: MediaFormatOption[];
  warningCode?: 'YOUTUBE_BOT_CHECK';
  warningMessage?: string;
}

interface MediaHistoryItem {
  url: string;
  title: string;
  platform: MediaPlatform;
  author: string;
  durationLabel: string;
  savedAt: string;
}

interface MediaDownloaderTabProps {
  onNotify: (msg: string) => void;
  isDark?: boolean;
}

const HISTORY_STORAGE_KEY = 'rirx-media-downloader-history';

function detectClientPlatform(rawUrl: string): MediaPlatform {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('facebook.com') || lower.includes('fb.watch') || lower.includes('fb.com')) {
    return 'facebook';
  }
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) {
    return 'instagram';
  }
  if (lower.includes('tiktok.com') || lower.includes('vm.tiktok.com') || lower.includes('vt.tiktok.com')) {
    return 'tiktok';
  }
  if (lower.includes('youtube.com') || lower.includes('youtu.be') || lower.includes('youtube-nocookie.com')) {
    return 'youtube';
  }
  return 'other';
}

function getPlatformMeta(platform: MediaPlatform) {
  switch (platform) {
    case 'facebook':
      return {
        name: 'Facebook',
        colorClass: 'text-blue-600 dark:text-blue-400',
        ringClass: 'focus-within:border-blue-500/70',
        btnClass: 'bg-blue-600 hover:bg-blue-500',
        hint: 'Supports Public Reels, Watch videos, fb.watch & /share/r/ links up to 1080p HD'
      };
    case 'instagram':
      return {
        name: 'Instagram',
        colorClass: 'text-rose-600 dark:text-rose-400',
        ringClass: 'focus-within:border-rose-500/70',
        btnClass: 'bg-rose-600 hover:bg-rose-500',
        hint: 'Supports Public Instagram Reels, Videos & IGTV links in original HD MP4'
      };
    case 'tiktok':
      return {
        name: 'TikTok',
        colorClass: 'text-cyan-600 dark:text-cyan-400',
        ringClass: 'focus-within:border-cyan-500/70',
        btnClass: 'bg-cyan-600 hover:bg-cyan-500',
        hint: 'Extracts Clean No-Watermark HD MP4 & Original 320kbps MP3 Audio'
      };
    case 'youtube':
      return {
        name: 'YouTube',
        colorClass: 'text-red-600 dark:text-red-400',
        ringClass: 'focus-within:border-red-500/70',
        btnClass: 'bg-red-600 hover:bg-red-500',
        hint: 'Supports YouTube Videos & Shorts in 4K UHD, 1440p, 1080p 60fps & MP3'
      };
    default:
      return {
        name: 'Video Link',
        colorClass: 'text-cyan-600 dark:text-cyan-400',
        ringClass: 'focus-within:border-cyan-500/70',
        btnClass: 'bg-cyan-600 hover:bg-cyan-500',
        hint: 'Paste any public Facebook, Instagram, TikTok, or YouTube video link'
      };
  }
}

const PlatformIcon: React.FC<{ platform: MediaPlatform; className?: string }> = ({
  platform,
  className = 'w-4 h-4'
}) => {
  if (platform === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
      </svg>
    );
  }
  if (platform === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  if (platform === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    );
  }
  if (platform === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }
  return <Link2 className={className} />;
};

export const MediaDownloaderTab: React.FC<MediaDownloaderTabProps> = ({
  onNotify,
  isDark = false
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [selectedGuidePlatform, setSelectedGuidePlatform] = useState<MediaPlatform>('facebook');
  const [formatFilter, setFormatFilter] = useState<'all' | 'video' | 'audio'>('all');
  const [isInspecting, setIsInspecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<MediaInspectResult | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadProgressText, setDownloadProgressText] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [history, setHistory] = useState<MediaHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 6)));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  const detectedPlatform = useMemo(() => {
    if (!urlInput.trim()) return selectedGuidePlatform;
    const p = detectClientPlatform(urlInput);
    return p === 'other' ? 'other' : p;
  }, [urlInput, selectedGuidePlatform]);

  const activePlatformMeta = getPlatformMeta(
    urlInput.trim() ? detectedPlatform : selectedGuidePlatform
  );

  const filteredFormats = useMemo(() => {
    if (!result) return [];
    if (formatFilter === 'all') return result.formats;
    return result.formats.filter((f) => f.type === formatFilter);
  }, [result, formatFilter]);

  const inspectUrl = async (targetUrl: string) => {
    const cleaned = targetUrl.trim();
    if (!cleaned) {
      setErrorMsg('Please paste a Facebook, Instagram, TikTok, or YouTube video URL first.');
      return;
    }

    setUrlInput(cleaned);
    setErrorMsg(null);
    setIsInspecting(true);
    setThumbFailed(false);
    setFormatFilter('all');

    try {
      const resp = await fetch('/api/media/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleaned })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not inspect this video link.');
      }

      const inspected = data as MediaInspectResult;
      setResult(inspected);
      setHistory((prev) => {
        const filtered = prev.filter((h) => h.url !== inspected.sourceUrl);
        return [
          {
            url: inspected.sourceUrl,
            title: inspected.title,
            platform: inspected.platform,
            author: inspected.author,
            durationLabel: inspected.durationLabel,
            savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          },
          ...filtered
        ].slice(0, 6);
      });
      onNotify(`Ready: ${inspected.formats.length} download options found`);
    } catch (err: unknown) {
      setResult(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to fetch video streams from this URL.'
      );
    } finally {
      setIsInspecting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void inspectUrl(urlInput);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setUrlInput(text.trim());
        onNotify('Pasted video link from clipboard');
      } else {
        onNotify('Clipboard is empty');
      }
    } catch {
      onNotify('Clipboard access blocked by browser — press Ctrl+V inside the box');
    }
  };

  const handleClear = () => {
    setUrlInput('');
    setResult(null);
    setErrorMsg(null);
    setThumbFailed(false);
  };

  const handleDownloadFormat = async (fmt: MediaFormatOption) => {
    if (!result) return;

    if (result.extractor === 'oembed-local-fallback') {
      handleDownloadLocalBat(fmt.height || 1080, fmt.type);
      return;
    }

    setDownloadingId(fmt.id);
    setDownloadProgressText('Preparing...');
    setErrorMsg(null);

    const params = new URLSearchParams({
      url: result.sourceUrl,
      title: result.title,
      quality: fmt.quality,
      ext: fmt.ext,
      mode: fmt.type,
      formatSpec: fmt.ytdlpFormatSpec || 'bestvideo+bestaudio/best'
    });
    if (fmt.directUrl) {
      params.set('directUrl', fmt.directUrl);
    }

    const downloadHref = `/api/media/download?${params.toString()}`;
    const safeTitle = (result.title || 'ItsRiRx-Media')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 90) || 'ItsRiRx-Media';
    const fileName = `${safeTitle} [${fmt.quality}].${fmt.ext}`;

    try {
      const resp = await fetch(downloadHref);
      if (!resp.ok) {
        let serverErr = `Download failed (HTTP ${resp.status})`;
        try {
          const errJson = await resp.json();
          if (errJson?.error) serverErr = errJson.error;
        } catch {
          // ignore non-json error body
        }
        throw new Error(serverErr);
      }

      const totalBytes = Number(resp.headers.get('content-length') || 0);
      const contentType =
        resp.headers.get('content-type') ||
        (fmt.ext === 'mp3' ? 'audio/mpeg' : 'video/mp4');

      let blob: Blob;
      if (resp.body) {
        const reader = resp.body.getReader();
        const chunks: Uint8Array[] = [];
        let receivedBytes = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            receivedBytes += value.byteLength;
            if (totalBytes > 0) {
              const pct = Math.min(99, Math.round((receivedBytes / totalBytes) * 100));
              setDownloadProgressText(`${pct}%`);
            } else {
              const mb = (receivedBytes / (1024 * 1024)).toFixed(1);
              setDownloadProgressText(`${mb} MB`);
            }
          }
        }
        blob = new Blob(chunks as BlobPart[], { type: contentType });
      } else {
        blob = await resp.blob();
      }

      if (blob.size === 0) {
        throw new Error('Received empty media stream from server.');
      }

      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);

      onNotify(`Saved ${fileName}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to download this format right now.';
      setErrorMsg(msg);
      onNotify('Direct stream interrupted — try another format or Local PC Engine (.bat)');
    } finally {
      setDownloadingId(null);
      setDownloadProgressText('');
    }
  };

  const handleDownloadLocalBat = (height = 2160, mode: 'video' | 'audio' = 'video') => {
    const target = result?.sourceUrl || urlInput.trim();
    if (!target) return;
    const script = generateMediaLocalDownloadScript(target, height, mode);
    const label = mode === 'audio' ? 'MP3-320kbps' : `${height}p-MP4`;
    triggerFileDownload(`ItsRiRx-Download-${label}.bat`, script);
    onNotify(`Downloaded 1-Click Local PC Downloader (.bat) for ${label}`);
  };

  const handleCopyText = (text: string, id: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    onNotify(`Copied ${label} to clipboard`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const localPowershellCommand = useMemo(() => {
    const target = (result?.sourceUrl || urlInput.trim() || 'VIDEO_URL').replace(/'/g, "''");
    return `yt-dlp -f "bestvideo+bestaudio/best" --merge-output-format mp4 -P "$env:USERPROFILE\\Downloads" "${target}"`;
  }, [result, urlInput]);

  return (
    <div className="space-y-6">
      {/* Main Hero Extractor Workspace */}
      <section
        className={`rounded-3xl p-6 sm:p-8 border transition-all ${
          isDark
            ? 'bg-zinc-900/75 border-zinc-800 shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
            : 'bg-white border-slate-200/90 shadow-[0_12px_36px_rgba(0,0,0,0.04)]'
        }`}
      >
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Clean Header Copy */}
          <div className="text-center space-y-2.5">
            <h1
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight text-balance ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              High-Resolution Video & Audio Downloader
            </h1>
            <p className={`text-sm leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
              Save public videos in 4K, 1080p Full HD, No-Watermark MP4, or 320kbps MP3 directly from your browser.
            </p>
            <div
              className={`flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium ${
                isDark ? 'text-zinc-400' : 'text-slate-500'
              }`}
            >
              <span>Facebook Reels & Watch</span>
              <span aria-hidden="true">·</span>
              <span>Instagram Reels & Posts</span>
              <span aria-hidden="true">·</span>
              <span>TikTok No-Watermark</span>
              <span aria-hidden="true">·</span>
              <span>YouTube 4K & MP3</span>
            </div>
          </div>

          {/* Interactive Platform Selector Tabs */}
          <div className="flex justify-center">
            <div
              className={`inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-2xl border ${
                isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-slate-100 border-slate-200/80'
              }`}
            >
              {(['facebook', 'instagram', 'tiktok', 'youtube'] as const).map((plat) => {
                const isSelected = (urlInput.trim() ? detectedPlatform : selectedGuidePlatform) === plat;
                const meta = getPlatformMeta(plat);
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setSelectedGuidePlatform(plat)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? isDark
                          ? 'bg-zinc-800 text-white shadow-sm'
                          : 'bg-white text-slate-900 shadow-sm'
                        : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <PlatformIcon platform={plat} className={`w-3.5 h-3.5 ${isSelected ? meta.colorClass : ''}`} />
                    <span>{meta.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary URL Form (fdown.net style clear single focal bar) */}
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div
              className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-2xl border-2 transition-colors ${
                isDark
                  ? `bg-zinc-950/90 border-zinc-800 ${activePlatformMeta.ringClass}`
                  : `bg-slate-50/80 border-slate-200 ${activePlatformMeta.ringClass}`
              }`}
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0 px-2.5">
                <span className={`shrink-0 ${activePlatformMeta.colorClass}`}>
                  <PlatformIcon
                    platform={urlInput.trim() ? detectedPlatform : selectedGuidePlatform}
                    className="w-5 h-5"
                  />
                </span>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste Facebook, Instagram, TikTok, or YouTube video URL here..."
                  aria-label="Video URL"
                  className={`w-full py-2.5 bg-transparent text-sm font-medium focus:outline-none ${
                    isDark
                      ? 'text-white placeholder:text-zinc-500'
                      : 'text-slate-900 placeholder:text-slate-400'
                  }`}
                />
                {urlInput ? (
                  <button
                    type="button"
                    onClick={handleClear}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                      isDark
                        ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70'
                    }`}
                    title="Clear URL"
                    aria-label="Clear URL"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                      isDark
                        ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-xs'
                    }`}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste</span>
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={isInspecting}
                className={`px-6 py-3 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0 min-h-[46px] shadow-sm ${activePlatformMeta.btnClass}`}
              >
                {isInspecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Download</span>
                  </>
                )}
              </button>
            </div>

            <p className={`text-center text-xs ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>
              {activePlatformMeta.hint}
            </p>
          </form>
        </div>
      </section>

      {/* Loading Skeleton State (matches populated layout) */}
      {isInspecting && (
        <section
          className={`rounded-3xl p-6 border ${
            isDark ? 'bg-zinc-900/75 border-zinc-800' : 'bg-white border-slate-200/90'
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
            <div className="lg:col-span-5 space-y-3">
              <div className={`aspect-video rounded-2xl ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
              <div className={`h-5 w-4/5 rounded-lg ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
              <div className={`h-3.5 w-1/2 rounded-lg ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
            </div>
            <div className="lg:col-span-7 space-y-3">
              <div className={`h-9 w-64 rounded-xl ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className={`h-16 rounded-2xl ${isDark ? 'bg-zinc-800/80' : 'bg-slate-100'}`}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Error State */}
      {!isInspecting && errorMsg && (
        <section
          className={`rounded-3xl p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isDark
              ? 'bg-rose-950/25 border-rose-900/60 text-rose-200'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold">Could not extract video streams</h2>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-rose-200/80' : 'text-rose-700'}`}>
                {errorMsg}
              </p>
            </div>
          </div>

          {urlInput.trim() && (
            <button
              type="button"
              onClick={() => handleDownloadLocalBat(2160, 'video')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isDark
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 shadow-xs'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 text-cyan-500" />
              <span>Try Local PC Engine (.bat)</span>
            </button>
          )}
        </section>
      )}

      {/* Populated Video & Quality Selector Card */}
      {!isInspecting && result && (
        <section
          className={`rounded-3xl p-5 sm:p-7 border transition-all ${
            isDark
              ? 'bg-zinc-900/75 border-zinc-800 shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
              : 'bg-white border-slate-200/90 shadow-[0_12px_36px_rgba(0,0,0,0.04)]'
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left Column: Video Thumbnail & Clean Metadata */}
            <div className="lg:col-span-5 space-y-4">
              <div
                className={`relative aspect-video rounded-2xl overflow-hidden border ${
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-100 border-slate-200'
                }`}
              >
                {result.thumbnail && !thumbFailed ? (
                  <img
                    src={result.thumbnail}
                    alt={result.title}
                    referrerPolicy="no-referrer"
                    onError={() => setThumbFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className={`w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center ${
                      isDark
                        ? 'bg-gradient-to-br from-zinc-900 via-slate-900 to-zinc-950 text-zinc-400'
                        : 'bg-gradient-to-br from-slate-100 via-sky-50 to-slate-200 text-slate-500'
                    }`}
                  >
                    <MonitorPlay className="w-10 h-10 opacity-70" />
                    <span className="text-xs font-semibold line-clamp-2 max-w-[24ch]">
                      {result.title}
                    </span>
                  </div>
                )}

                {result.durationLabel && result.durationLabel !== '00:00' && (
                  <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/80 text-white font-mono tabular-nums text-xs font-bold">
                    {result.durationLabel}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h2
                  className={`text-base sm:text-lg font-extrabold leading-snug text-balance ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {result.title}
                </h2>

                <div
                  className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${
                    isDark ? 'text-zinc-400' : 'text-slate-500'
                  }`}
                >
                  <span className={`font-semibold inline-flex items-center gap-1 ${getPlatformMeta(result.platform).colorClass}`}>
                    <PlatformIcon platform={result.platform} className="w-3.5 h-3.5" />
                    <span>{getPlatformMeta(result.platform).name}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[200px]">{result.author}</span>
                  <span aria-hidden="true">·</span>
                  <a
                    href={result.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline text-cyan-600 dark:text-cyan-400"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Direct 1-Click Local Engine Option */}
              <div
                className={`pt-4 border-t flex flex-col gap-2.5 ${
                  isDark ? 'border-zinc-800' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                    Need local PC 4K / batch speed?
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadLocalBat(2160, 'video')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      isDark
                        ? 'bg-zinc-800 hover:bg-zinc-700 text-cyan-400 border border-zinc-700'
                        : 'bg-cyan-50 hover:bg-cyan-100 text-cyan-700 border border-cyan-200'
                    }`}
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Local PC .bat</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: High-Resolution Format Download Rows */}
            <div className="lg:col-span-7 space-y-4">
              {result.warningMessage && (
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isDark
                      ? 'bg-amber-950/30 border-amber-800/60 text-amber-200'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <p className="text-xs leading-relaxed">{result.warningMessage}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadLocalBat(2160, 'video')}
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download 1-Click Local Engine (.bat)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(localPowershellCommand, 'yt-ps-cmd', 'PowerShell download command')
                      }
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border whitespace-nowrap shrink-0 ${
                        isDark
                          ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border-zinc-700'
                          : 'bg-white hover:bg-slate-50 text-slate-800 border-amber-300'
                      }`}
                    >
                      {copiedId === 'yt-ps-cmd' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy PowerShell Command</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Segmented Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className={`inline-flex items-center gap-1 p-1 rounded-xl border ${
                    isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-slate-100 border-slate-200/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setFormatFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      formatFilter === 'all'
                        ? isDark
                          ? 'bg-zinc-800 text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                        : isDark
                        ? 'text-zinc-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Formats ({result.formats.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormatFilter('video')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      formatFilter === 'video'
                        ? isDark
                          ? 'bg-zinc-800 text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                        : isDark
                        ? 'text-zinc-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Video (MP4)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormatFilter('audio')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      formatFilter === 'audio'
                        ? isDark
                          ? 'bg-zinc-800 text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                        : isDark
                        ? 'text-zinc-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>Audio (MP3)</span>
                  </button>
                </div>

                <span className={`text-xs font-mono tabular-nums ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  Engine: {result.extractor}
                </span>
              </div>

              {/* Clean Format Rows */}
              <div
                className={`divide-y rounded-2xl border overflow-hidden ${
                  isDark
                    ? 'divide-zinc-800 border-zinc-800 bg-zinc-950/50'
                    : 'divide-slate-200 border-slate-200 bg-slate-50/50'
                }`}
              >
                {filteredFormats.map((fmt) => {
                  const isDownloading = downloadingId === fmt.id;
                  const isTopHd = fmt.height >= 1080 && fmt.type === 'video';
                  return (
                    <div
                      key={fmt.id}
                      className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isDark ? 'hover:bg-zinc-900/70' : 'hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          {fmt.type === 'audio' ? (
                            <Music className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <Clapperboard
                              className={`w-4 h-4 shrink-0 ${
                                isTopHd ? 'text-cyan-500' : isDark ? 'text-zinc-400' : 'text-slate-500'
                              }`}
                            />
                          )}
                          <span
                            className={`text-sm font-bold truncate ${
                              isDark ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {fmt.label}
                          </span>
                          {fmt.badge && (
                            <span
                              className={`text-xs font-semibold ${
                                fmt.type === 'audio'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : isTopHd
                                  ? 'text-cyan-600 dark:text-cyan-400'
                                  : isDark
                                  ? 'text-zinc-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              · {fmt.badge}
                            </span>
                          )}
                        </div>

                        <div
                          className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums ${
                            isDark ? 'text-zinc-400' : 'text-slate-500'
                          }`}
                        >
                          <span className="uppercase">{fmt.ext}</span>
                          <span aria-hidden="true">·</span>
                          <span>{fmt.codec}</span>
                          {fmt.fps ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{fmt.fps}fps</span>
                            </>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span>{fmt.sizeLabel}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {fmt.directUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(fmt.directUrl!, `copy-${fmt.id}`, `${fmt.quality} direct URL`)
                            }
                            className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                              isDark
                                ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-300'
                                : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                            title="Copy direct stream URL"
                            aria-label={`Copy direct URL for ${fmt.label}`}
                          >
                            {copiedId === `copy-${fmt.id}` ? (
                              <Check className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={Boolean(downloadingId)}
                          onClick={() => void handleDownloadFormat(fmt)}
                          className={`px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0 ${
                            fmt.type === 'audio'
                              ? 'bg-emerald-600 hover:bg-emerald-500'
                              : isTopHd
                              ? 'bg-cyan-600 hover:bg-cyan-500'
                              : isDark
                              ? 'bg-zinc-700 hover:bg-zinc-600'
                              : 'bg-slate-800 hover:bg-slate-700'
                          }`}
                        >
                          {isDownloading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>{downloadProgressText || 'Saving...'}</span>
                            </>
                          ) : (
                            <>
                              <ArrowDownToLine className="w-3.5 h-3.5" />
                              <span>
                                {result.extractor === 'oembed-local-fallback'
                                  ? 'Download via .bat'
                                  : `Download ${fmt.ext.toUpperCase()}`}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent Download Lookups (if any) */}
      {history.length > 0 && (
        <section
          className={`rounded-3xl p-5 sm:p-6 border ${
            isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-white border-slate-200/90'
          }`}
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <History className={`w-4 h-4 ${isDark ? 'text-cyan-400' : 'text-cyan-600'}`} />
              <h2 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Recent Video Lookups
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setHistory([]);
                onNotify('Cleared recent lookup history');
              }}
              className={`text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                isDark ? 'text-zinc-400 hover:text-rose-400' : 'text-slate-500 hover:text-rose-600'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.map((item) => {
              const meta = getPlatformMeta(item.platform);
              return (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => void inspectUrl(item.url)}
                  className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer flex items-start gap-3 ${
                    isDark
                      ? 'bg-zinc-950/60 border-zinc-800 hover:border-cyan-500/40'
                      : 'bg-slate-50/70 border-slate-200 hover:border-cyan-500/50 hover:bg-white'
                  }`}
                >
                  <span className={`mt-0.5 shrink-0 ${meta.colorClass}`}>
                    <PlatformIcon platform={item.platform} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className={`text-xs font-bold truncate ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                      {item.title}
                    </p>
                    <div
                      className={`flex items-center gap-1.5 text-[11px] font-mono tabular-nums ${
                        isDark ? 'text-zinc-400' : 'text-slate-500'
                      }`}
                    >
                      <span>{meta.name}</span>
                      {item.durationLabel && item.durationLabel !== '00:00' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.durationLabel}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{item.savedAt}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3-Step Guide & Quality Capabilities */}
      <section
        className={`rounded-3xl p-6 border ${
          isDark ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-slate-200/90'
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <div className={`text-xs font-bold ${isDark ? 'text-cyan-400' : 'text-cyan-600'}`}>
              01. Copy Public Link
            </div>
            <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Facebook, Instagram, TikTok & YouTube
            </h3>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
              Open any public Reel, Watch video, TikTok clip, or YouTube video/Short and copy its share URL.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className={`text-xs font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
              02. Inspect High-Res Streams
            </div>
            <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Up to 4K UHD, 1080p HD & No Watermark
            </h3>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
              Automatically detects every available resolution, frame rate, codec, and estimated file size before downloading.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className={`text-xs font-bold ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
              03. Save MP4 Video or MP3 Audio
            </div>
            <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Direct Server Stream + Local PC Engine
            </h3>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
              Download straight in your browser or grab the 1-click Local PC (.bat) launcher when saving 4K streams locally.
            </p>
          </div>
        </div>

        <div
          className={`mt-5 pt-4 border-t flex items-center gap-2 text-xs ${
            isDark ? 'border-zinc-800 text-zinc-400' : 'border-slate-200/80 text-slate-500'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            Supports public media links only. No watermarks added, no account login required, and zero files stored permanently on server.
          </span>
        </div>
      </section>
    </div>
  );
};
