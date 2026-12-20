import { execFile, spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import type { Request, Response } from 'express';

const execFileAsync = promisify(execFile);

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

const BIN_DIR = path.resolve(process.cwd(), '.bin');
const LOCAL_YTDLP = path.join(BIN_DIR, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');

let resolvedYtDlpPath: string | null = null;

export async function ensureYtDlp(): Promise<string | null> {
  if (resolvedYtDlpPath && fs.existsSync(resolvedYtDlpPath)) {
    return resolvedYtDlpPath;
  }

  const candidates = [
    LOCAL_YTDLP,
    '/usr/local/bin/yt-dlp',
    '/usr/bin/yt-dlp',
  ];

  for (const c of candidates) {
    if (fs.existsSync(c)) {
      if (process.platform !== 'win32') {
        try {
          fs.accessSync(c, fs.constants.X_OK);
        } catch {
          try {
            fs.chmodSync(c, 0o755);
          } catch {
            continue;
          }
        }
      }
      resolvedYtDlpPath = c;
      return c;
    }
  }

  try {
    const { stdout } = await execFileAsync('which', ['yt-dlp']);
    const p = stdout.trim();
    if (p && fs.existsSync(p)) {
      resolvedYtDlpPath = p;
      return p;
    }
  } catch {
    // not on PATH
  }

  // Bootstrap yt-dlp binary into .bin if missing
  try {
    fs.mkdirSync(BIN_DIR, { recursive: true });
    const downloadUrl =
      process.platform === 'win32'
        ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
        : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp';
    const resp = await fetch(downloadUrl, { redirect: 'follow', signal: AbortSignal.timeout(25000) });
    if (!resp.ok) return null;
    const buf = Buffer.from(await resp.arrayBuffer());
    fs.writeFileSync(LOCAL_YTDLP, buf);
    if (process.platform !== 'win32') {
      fs.chmodSync(LOCAL_YTDLP, 0o755);
    }
    resolvedYtDlpPath = LOCAL_YTDLP;
    return LOCAL_YTDLP;
  } catch {
    return null;
  }
}

export function detectPlatform(rawUrl: string): MediaPlatform {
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

export function isPrivateOrUnsafeHost(hostname: string): boolean {
  let h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h.startsWith('::ffff:')) {
    h = h.slice(7);
  }
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '::' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.localhost')
  ) {
    return true;
  }
  if (/^0\./.test(h) || /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m100 = h.match(/^100\.(\d+)\./);
  if (m100) {
    const oct = Number(m100[1]);
    if (oct >= 64 && oct <= 127) return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const oct = Number(m172[1]);
    if (oct >= 16 && oct <= 31) return true;
  }
  if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) {
    return true;
  }
  return false;
}

const FIREFOX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0';
const FB_CRAWLER_UA =
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

export function extractCleanMediaUrl(rawInput: string): string {
  const trimmed = String(rawInput || '').trim();
  const firstHttpIdx = trimmed.search(/https?:\/\//i);
  if (firstHttpIdx === -1) return trimmed;
  let candidate = trimmed.slice(firstHttpIdx).split(/\s+/)[0];
  const secondHttpMatch = candidate.slice(8).match(/([^=&?])(https?:\/\/)/i);
  if (secondHttpMatch && secondHttpMatch.index !== undefined) {
    const cutIdx = 8 + secondHttpMatch.index + 1;
    candidate = candidate.slice(0, cutIdx);
  }
  return candidate;
}

export function validatePublicMediaUrl(rawUrl: string): URL {
  const cleaned = extractCleanMediaUrl(rawUrl);
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error('Please enter a valid video URL starting with https://');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS video URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not permitted.');
  }
  if (isPrivateOrUnsafeHost(parsed.hostname)) {
    throw new Error('Private or local network URLs are not permitted.');
  }
  return parsed;
}

async function safeFetch(
  targetUrl: string,
  init: RequestInit = {},
  maxRedirects = 5
): Promise<globalThis.Response> {
  let currentUrl = validatePublicMediaUrl(targetUrl).toString();
  for (let i = 0; i <= maxRedirects; i++) {
    const resp = await fetch(currentUrl, {
      ...init,
      redirect: 'manual',
    });
    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location) return resp;
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = validatePublicMediaUrl(nextUrl).toString();
      continue;
    }
    return resp;
  }
  throw new Error('Too many redirects while fetching media resource.');
}

function formatDuration(seconds?: number | null): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return 'Auto';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function makeThumbProxyUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('/')) return url;
  return `/api/media/thumb?url=${encodeURIComponent(url)}`;
}

function shortenCaptionTitle(text: string, maxLen: number): string {
  const cleaned = String(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s*\*\s*/g, ' ')
    .replace(/\s+#[\p{L}\p{N}_-]+(?=\s+#[\p{L}\p{N}_-]+|\s*$)/gu, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^["“”'‘’`\-–—:|·•,\s]+/, '')
    .replace(/["“”'‘’`\-–—:|·•,\s]+$/, '')
    .trim();

  if (!cleaned) return 'Video';
  if (cleaned.length <= maxLen) return cleaned;

  // Prefer the first clean sentence if it's concise (great for long Facebook captions)
  const sentenceMatch = cleaned.match(/^(.{12,}?)[.।!?](?:\s|$)/);
  if (sentenceMatch && sentenceMatch[1].trim().length <= maxLen) {
    return sentenceMatch[1].trim();
  }

  // Otherwise cut cleanly at a word boundary
  const slice = cleaned.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return cut.replace(/[.,;:!\-–—|·•\s]+$/, '').trim() || cleaned.slice(0, maxLen).trim();
}

function sanitizeFilename(name: string, maxLen = 70): string {
  const raw = String(name || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return 'Video';
  if (raw.length <= maxLen) return raw;
  const slice = raw.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return cut.replace(/[.,;:!\-–—\s]+$/, '').trim() || 'Video';
}

function isEngagementSegment(seg: string): boolean {
  const s = String(seg || '').trim();
  if (!s) return true;
  return /^(\s*[\d.,]+[KMBkmb]?\s*(views?|reactions?|likes?|shares?|comments?|plays?|প্রতিক্রিয়া|শেয়ার|ভিউ)\s*[·•,\-|]?\s*)+$/i.test(
    s
  );
}

export function cleanSocialTitle(
  rawTitle: string,
  author = '',
  platform: MediaPlatform = 'other'
): string {
  let t = decodeHtmlEntities(String(rawTitle || ''))
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  if (!t) return 'Video';

  t = t.replace(/\s*\|\s*(?:Facebook|Instagram|TikTok|YouTube)$/i, '').trim();
  t = t.replace(
    /^[\d.,]+[KMBkmb]?\s+likes?(?:,\s*[\d.,]+[KMBkmb]?\s+comments?)?\s*-\s*[^:]{1,80}:\s*/i,
    ''
  );
  t = t.replace(/^[^:]{1,60}\s+on\s+Instagram:\s*/i, '');
  t = t.replace(
    /^(?:[\d.,]+[KMBkmb]?\s*(?:views?|reactions?|likes?|shares?|comments?|plays?)\s*[·•,\-|]+\s*)+/i,
    ''
  );

  if (t.includes('|')) {
    const parts = t
      .split('|')
      .map((p) => p.trim())
      .filter((p) => p && !isEngagementSegment(p));

    if (
      parts.length > 1 &&
      author &&
      parts[parts.length - 1].toLowerCase() === String(author).trim().toLowerCase()
    ) {
      parts.pop();
    }

    if (parts.length > 0) {
      t = parts.join(' - ').trim();
    }
  }

  t = t.replace(
    /^(?:[\d.,]+[KMBkmb]?\s*(?:views?|reactions?|likes?|shares?|comments?|plays?)\s*[·•,\-|]*\s*)+/i,
    ''
  );
  // Strip already-prepended preview/domain prefix so titles never double-prefix
  t = t.replace(
    /^(?:ais-(?:dev|pre)-[a-z0-9-]+\.run\.app|itsrirx-?toolkit\.vercel\.app|localhost)\s*-\s*/i,
    ''
  );
  t = t.replace(/^["“”']+/, '').replace(/["“”']+$/, '').trim();

  const maxLen = platform === 'facebook' ? 68 : 90;
  return shortenCaptionTitle(t, maxLen) || 'Video';
}

function getRequestDomainName(req: Request): string {
  const explicitDomain = String(req.query?.domain || '').trim();
  const rawHost =
    explicitDomain ||
    String(req.headers['x-forwarded-host'] || req.headers.host || 'itsrirxtoolkit.vercel.app')
      .split(',')[0]
      .trim();
  const cleaned = rawHost.replace(/:\d+$/, '').replace(/^www\./i, '') || 'itsrirxtoolkit.vercel.app';
  if (/^ais-(?:dev|pre)-.*\.run\.app$/i.test(cleaned) || cleaned.length > 36) {
    return 'ItsRiRx';
  }
  return cleaned;
}

function buildDomainPrefixedFilename(
  domainName: string,
  rawTitle: string,
  quality: string,
  ext: string,
  platform: MediaPlatform = 'other'
): string {
  const cleanTitle = sanitizeFilename(cleanSocialTitle(rawTitle, '', platform), 68);
  const cleanDomain = sanitizeFilename(domainName, 36);
  const prefix = `${cleanDomain} - `;
  const base = cleanTitle.toLowerCase().startsWith(prefix.toLowerCase())
    ? cleanTitle
    : `${prefix}${cleanTitle}`;
  return `${base} [${quality}].${ext}`;
}

interface YtDlpRawFormat {
  format_id?: string;
  ext?: string;
  height?: number;
  width?: number;
  fps?: number;
  vcodec?: string;
  acodec?: string;
  filesize?: number;
  filesize_approx?: number;
  tbr?: number;
  url?: string;
  format_note?: string;
  protocol?: string;
}

interface YtDlpJson {
  title?: string;
  fulltitle?: string;
  uploader?: string;
  channel?: string;
  creator?: string;
  duration?: number;
  thumbnail?: string;
  webpage_url?: string;
  formats?: YtDlpRawFormat[];
}

function buildCuratedFormatsFromYtDlp(
  rawFormats: YtDlpRawFormat[],
  platform: MediaPlatform,
  durationSeconds: number
): MediaFormatOption[] {
  const results: MediaFormatOption[] = [];

  // Facebook & generic progressive feeds often emit format_id 'hd' / 'sd' without height
  if (platform === 'facebook') {
    const hd = rawFormats.find((f) => f.format_id === 'hd') || rawFormats.find((f) => (f.height || 0) >= 720);
    const sd = rawFormats.find((f) => f.format_id === 'sd') || rawFormats.find((f) => (f.height || 0) > 0 && (f.height || 0) < 720);

    if (hd) {
      const size = hd.filesize || hd.filesize_approx || (hd.tbr && durationSeconds ? Math.round((hd.tbr * 1000 * durationSeconds) / 8) : null);
      results.push({
        id: 'fb-hd',
        label: `HD Video (${hd.height ? `${hd.height}p` : '1080p / 720p'})`,
        quality: hd.height ? `${hd.height}p` : 'HD',
        ext: 'mp4',
        type: 'video',
        height: hd.height || 1080,
        fps: hd.fps || 30,
        codec: 'H.264 + AAC',
        sizeBytes: size,
        sizeLabel: formatBytes(size),
        badge: 'Best HD',
        directUrl: hd.url && hd.acodec && hd.acodec !== 'none' && hd.ext === 'mp4' ? hd.url : undefined,
        ytdlpFormatSpec: hd.format_id ? `${hd.format_id}+bestaudio/${hd.format_id}/best` : 'bestvideo+bestaudio/best',
        needsMerge: !hd.acodec || hd.acodec === 'none',
      });
    }

    if (sd) {
      const size = sd.filesize || sd.filesize_approx || (sd.tbr && durationSeconds ? Math.round((sd.tbr * 1000 * durationSeconds) / 8) : null);
      results.push({
        id: 'fb-sd',
        label: `SD Video (${sd.height ? `${sd.height}p` : '360p'})`,
        quality: sd.height ? `${sd.height}p` : 'SD',
        ext: 'mp4',
        type: 'video',
        height: sd.height || 360,
        fps: sd.fps || 30,
        codec: 'H.264 + AAC',
        sizeBytes: size,
        sizeLabel: formatBytes(size),
        badge: 'Fast SD',
        directUrl: sd.url && sd.acodec && sd.acodec !== 'none' && sd.ext === 'mp4' ? sd.url : undefined,
        ytdlpFormatSpec: sd.format_id || 'worst[ext=mp4]/sd/best',
        needsMerge: false,
      });
    }
  }

  // General high-res video extraction (works for YouTube, Instagram, TikTok, and multi-res FB)
  const videoCandidates = rawFormats.filter(
    (f) =>
      ((f.height && f.height > 0) || (f.width && f.width > 0)) &&
      f.vcodec &&
      f.vcodec !== 'none' &&
      !(platform === 'tiktok' && f.format_note?.toLowerCase().includes('watermark'))
  );

  // Deduplicate by normalized resolution tier (short side for 9:16 vertical videos like Reels/TikTok/Shorts)
  const heightMap = new Map<number, YtDlpRawFormat>();
  for (const f of videoCandidates) {
    const rawW = f.width || 0;
    const rawH = f.height || 720;
    const normRes = rawW > 0 && rawH > rawW ? rawW : rawH;
    const existing = heightMap.get(normRes);
    if (!existing) {
      heightMap.set(normRes, f);
    } else {
      const fIsH264 = Boolean(f.vcodec && /^(avc|h264)/i.test(f.vcodec));
      const eIsH264 = Boolean(existing.vcodec && /^(avc|h264)/i.test(existing.vcodec));
      const fScore =
        (f.ext === 'mp4' ? 200 : 0) +
        (fIsH264 ? 150 : 0) +
        (f.acodec && f.acodec !== 'none' ? 120 : 0) +
        (f.tbr || 0) / 1000;
      const eScore =
        (existing.ext === 'mp4' ? 200 : 0) +
        (eIsH264 ? 150 : 0) +
        (existing.acodec && existing.acodec !== 'none' ? 120 : 0) +
        (existing.tbr || 0) / 1000;
      if (fScore > eScore) {
        heightMap.set(normRes, f);
      }
    }
  }

  const bestAudio = rawFormats
    .filter((f) => (!f.vcodec || f.vcodec === 'none') && f.acodec && f.acodec !== 'none')
    .sort((a, b) => (b.tbr || 0) - (a.tbr || 0))[0];

  const sortedHeights = Array.from(heightMap.keys()).sort((a, b) => b - a);
  for (const h of sortedHeights) {
    if (results.some((r) => r.height === h)) continue;
    const f = heightMap.get(h)!;
    const actualHeight = f.height || h;
    const hasAudio = Boolean(f.acodec && f.acodec !== 'none');
    const approxVideoBytes =
      f.filesize ||
      f.filesize_approx ||
      (f.tbr && durationSeconds ? Math.round((f.tbr * 1000 * durationSeconds) / 8) : null);
    const approxAudioBytes =
      !hasAudio && bestAudio ? bestAudio.filesize || bestAudio.filesize_approx || 0 : 0;
    const totalBytes = approxVideoBytes ? approxVideoBytes + approxAudioBytes : null;

    let label = `Video (${h}p)`;
    let badge: string | null = null;
    if (h >= 2160) {
      label = `4K Ultra HD (${h}p)`;
      badge = '4K UHD';
    } else if (h >= 1440) {
      label = `2K Quad HD (${h}p)`;
      badge = '2K QHD';
    } else if (h >= 1080) {
      label = platform === 'tiktok' ? `Full HD (${h}p) · No Watermark` : `Full HD (${h}p)`;
      badge = results.length === 0 ? 'Best HD' : 'Full HD';
    } else if (h >= 720) {
      label = platform === 'tiktok' ? `HD Ready (${h}p) · No Watermark` : `HD Ready (${h}p)`;
      badge = results.length === 0 ? 'HD' : null;
    } else if (h >= 480) {
      label = `Standard (${h}p)`;
    } else {
      label = `Compact SD (${h}p)`;
      badge = 'Fast SD';
    }

    const cleanCodec = (f.vcodec || 'H.264').split('.')[0].toUpperCase();
    const spec = hasAudio
      ? f.format_id || `best[height<=${actualHeight}]`
      : `${f.format_id}+bestaudio[ext=m4a]/${f.format_id}+bestaudio/bestvideo[height<=${actualHeight}]+bestaudio/best[height<=${actualHeight}]/best`;

    // Only expose directUrl for non-TikTok progressive MP4 streams (TikTok CDN requires yt-dlp signed session cookies)
    const canUseDirectUrl =
      platform !== 'tiktok' && hasAudio && Boolean(f.url) && f.ext === 'mp4';

    results.push({
      id: `vid-${h}-${f.format_id || 'auto'}`,
      label,
      quality: `${h}p`,
      ext: 'mp4',
      type: 'video',
      height: h,
      fps: f.fps ? Math.round(f.fps) : 30,
      codec: cleanCodec.startsWith('AVC') ? 'H.264' : cleanCodec,
      sizeBytes: totalBytes,
      sizeLabel: formatBytes(totalBytes),
      badge,
      directUrl: canUseDirectUrl ? f.url : undefined,
      ytdlpFormatSpec: spec,
      needsMerge: !hasAudio,
    });
  }

  // Ensure at least one Best fallback option if raw formats existed without heights
  if (results.length === 0) {
    results.push({
      id: 'best-mp4',
      label: 'Best Available Quality (MP4)',
      quality: 'HD',
      ext: 'mp4',
      type: 'video',
      height: 1080,
      fps: 30,
      codec: 'H.264 + AAC',
      sizeBytes: null,
      sizeLabel: 'Auto',
      badge: 'Best HD',
      ytdlpFormatSpec: 'bestvideo+bestaudio/best',
      needsMerge: true,
    });
  }

  // Always offer High Quality MP3 Audio extraction
  const audioSize =
    bestAudio?.filesize ||
    bestAudio?.filesize_approx ||
    (durationSeconds ? Math.round((192 * 1000 * durationSeconds) / 8) : null);
  results.push({
    id: 'audio-mp3',
    label: 'MP3 Audio (320 kbps)',
    quality: '320kbps',
    ext: 'mp3',
    type: 'audio',
    height: 0,
    fps: null,
    codec: 'MP3',
    sizeBytes: audioSize,
    sizeLabel: formatBytes(audioSize),
    badge: 'Audio',
    ytdlpFormatSpec: 'bestaudio/best',
    needsMerge: true,
  });

  return results.slice(0, 8);
}

function ensureAudioOption(
  formats: MediaFormatOption[],
  durationSeconds: number,
  idPrefix: string
): MediaFormatOption[] {
  if (formats.some((f) => f.type === 'audio' || f.ext === 'mp3')) {
    return formats;
  }
  const estBytes =
    durationSeconds > 0 ? Math.round((192 * 1000 * durationSeconds) / 8) : null;
  return [
    ...formats,
    {
      id: `${idPrefix}-mp3`,
      label: 'MP3 Audio (320 kbps)',
      quality: '320kbps',
      ext: 'mp3',
      type: 'audio',
      height: 0,
      fps: null,
      codec: 'MP3',
      sizeBytes: estBytes,
      sizeLabel: formatBytes(estBytes),
      badge: 'Audio',
      ytdlpFormatSpec: 'bestaudio/best',
      needsMerge: true,
    },
  ];
}

function isAudioMimeOrUrl(contentType: string, targetUrl: string): boolean {
  const ct = String(contentType || '').toLowerCase();
  if (ct.startsWith('video/')) return false;
  if (ct.includes('audio/mpeg') || ct.includes('audio/mp3')) return true;
  if (ct.includes('octet-stream') || !ct) {
    return /\.mp3(\?|$)/i.test(targetUrl);
  }
  return false;
}

async function tryTikWmInspect(url: string): Promise<MediaInspectResult | null> {
  try {
    const body = new URLSearchParams({ url, hd: '1' }).toString();
    const resp = await safeFetch('https://www.tikwm.com/api/', {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json',
      },
      body,
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      code: number;
      data?: {
        id?: string;
        title?: string;
        duration?: number;
        cover?: string;
        origin_cover?: string;
        play?: string;
        hdplay?: string;
        wmplay?: string;
        music?: string;
        size?: number;
        hd_size?: number;
        wm_size?: number;
        author?: { nickname?: string; unique_id?: string };
      };
    };

    if (json.code !== 0 || !json.data) return null;
    const d = json.data;
    const formats: MediaFormatOption[] = [];

    if (d.play) {
      formats.push({
        id: 'tt-hd',
        label: 'HD Video · No Watermark',
        quality: '1080p',
        ext: 'mp4',
        type: 'video',
        height: 1080,
        fps: 30,
        codec: 'H.264 + AAC',
        sizeBytes: d.size || d.hd_size || null,
        sizeLabel: formatBytes(d.size || d.hd_size),
        badge: 'No Watermark',
        directUrl: d.play,
      });
    }
    if (d.hdplay && d.hdplay !== d.play) {
      formats.push({
        id: 'tt-uhd',
        label: 'Original Source · No Watermark',
        quality: '1080p',
        ext: 'mp4',
        type: 'video',
        height: 1080,
        fps: 30,
        codec: 'H.264 + AAC',
        sizeBytes: d.hd_size || null,
        sizeLabel: formatBytes(d.hd_size),
        badge: 'Original HD',
        directUrl: d.play || d.hdplay,
      });
    }
    if (d.wmplay) {
      formats.push({
        id: 'tt-wm',
        label: 'Standard Video (With Watermark)',
        quality: '720p',
        ext: 'mp4',
        type: 'video',
        height: 720,
        fps: 30,
        codec: 'H.264',
        sizeBytes: d.wm_size || null,
        sizeLabel: formatBytes(d.wm_size),
        badge: 'Fast SD',
        directUrl: d.wmplay,
      });
    }
    if (d.music) {
      formats.push({
        id: 'tt-mp3',
        label: 'Original Audio Track (MP3)',
        quality: '320kbps',
        ext: 'mp3',
        type: 'audio',
        height: 0,
        fps: null,
        codec: 'MP3',
        sizeBytes: null,
        sizeLabel: 'Auto',
        badge: 'Audio',
        directUrl: d.music,
      });
    }

    if (formats.length === 0) return null;

    const author =
      d.author?.nickname || (d.author?.unique_id ? `@${d.author.unique_id}` : 'TikTok Creator');

    return {
      platform: 'tiktok',
      title: cleanSocialTitle(d.title || 'TikTok Video', author),
      author,
      durationSeconds: d.duration || 0,
      durationLabel: formatDuration(d.duration),
      thumbnail: makeThumbProxyUrl(d.origin_cover || d.cover),
      sourceUrl: url,
      extractor: 'tikwm',
      formats: ensureAudioOption(formats, d.duration || 0, 'tt'),
    };
  } catch {
    return null;
  }
}

function unescapeFacebookJsonString(s: string): string {
  if (!s) return '';
  try {
    return JSON.parse(`"${s.replace(/"/g, '\\"')}"`);
  } catch {
    return s
      .replace(/\\u0025/g, '%')
      .replace(/\\u002F/gi, '/')
      .replace(/\\u003C/gi, '<')
      .replace(/\\u003E/gi, '>')
      .replace(/\\u0026/gi, '&')
      .replace(/\\\//g, '/')
      .replace(/&amp;/g, '&')
      .replace(/&#x2019;/gi, "'")
      .replace(/&#xb7;/gi, '·')
      .replace(/&quot;/g, '"');
  }
}

function decodeHtmlEntities(s: string): string {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&#x2019;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#xb7;/gi, '·')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function probeContentLength(directUrl: string): Promise<number | null> {
  try {
    const resp = await safeFetch(directUrl, {
      method: 'HEAD',
      headers: { 'User-Agent': FIREFOX_UA },
      signal: AbortSignal.timeout(3500),
    });
    if (!resp.ok) return null;
    const len = Number(resp.headers.get('content-length') || 0);
    return len > 0 ? len : null;
  } catch {
    return null;
  }
}

async function resolveFacebookVideoUrl(initialUrl: string): Promise<{ finalUrl: string; videoId: string | null }> {
  let currentUrl = validatePublicMediaUrl(initialUrl).toString();
  const extractId = (u: string): string | null => {
    const m =
      u.match(/\/reel\/(\d+)/i) ||
      u.match(/\/videos\/(?:[^/]+\/)?(\d+)/i) ||
      u.match(/[?&]v=(\d+)/i) ||
      u.match(/\/watch\/?\?v=(\d+)/i) ||
      u.match(/story_fbid=(\d+)/i);
    return m ? m[1] : null;
  };

  const directId = extractId(currentUrl);
  if (directId) {
    return { finalUrl: currentUrl, videoId: directId };
  }

  for (let i = 0; i < 6; i++) {
    const resp = await fetch(currentUrl, {
      redirect: 'manual',
      headers: {
        'User-Agent': FB_CRAWLER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) break;
      currentUrl = validatePublicMediaUrl(new URL(loc, currentUrl).toString()).toString();
      const id = extractId(currentUrl);
      if (id) return { finalUrl: currentUrl, videoId: id };
      continue;
    }

    if (resp.ok) {
      const bodyText = await resp.text();
      const bodyIdMatch =
        bodyText.match(/media_id=(\d{8,25})/) ||
        bodyText.match(/"video_id":"(\d{8,25})"/) ||
        bodyText.match(/\/reel\/(\d{8,25})/) ||
        bodyText.match(/\/videos\/(\d{8,25})/);
      if (bodyIdMatch) {
        return { finalUrl: currentUrl, videoId: bodyIdMatch[1] };
      }
    }
    break;
  }

  return { finalUrl: currentUrl, videoId: extractId(currentUrl) };
}

function extractFbStreamsFromHtml(html: string): { hdUrl: string | null; sdUrl: string | null } {
  const hdPatterns = [
    /"browser_native_hd_url":"([^"]+)"/g,
    /"playable_url_quality_hd":"([^"]+)"/g,
    /"hd_src_no_ratelimit":"([^"]+)"/g,
    /"hd_src":"([^"]+)"/g,
    /hd_src:"([^"]+)"/g,
  ];
  const sdPatterns = [
    /"browser_native_sd_url":"([^"]+)"/g,
    /"playable_url":"([^"]+)"/g,
    /"sd_src_no_ratelimit":"([^"]+)"/g,
    /"sd_src":"([^"]+)"/g,
    /sd_src:"([^"]+)"/g,
    /<meta\s+property="og:video(?::secure_url)?"\s+content="([^"]+)"/gi,
  ];

  let hdUrl: string | null = null;
  for (const pat of hdPatterns) {
    for (const m of html.matchAll(pat)) {
      const candidate = decodeHtmlEntities(unescapeFacebookJsonString(m[1]));
      if (candidate.startsWith('http') && !candidate.includes('lookaside.fbsbx.com')) {
        hdUrl = candidate;
        break;
      }
    }
    if (hdUrl) break;
  }

  let sdUrl: string | null = null;
  for (const pat of sdPatterns) {
    for (const m of html.matchAll(pat)) {
      const candidate = decodeHtmlEntities(unescapeFacebookJsonString(m[1]));
      if (candidate.startsWith('http') && !candidate.includes('lookaside.fbsbx.com')) {
        sdUrl = candidate;
        break;
      }
    }
    if (sdUrl) break;
  }

  return { hdUrl, sdUrl };
}

async function tryFacebookHtmlInspect(url: string): Promise<MediaInspectResult | null> {
  try {
    const { finalUrl, videoId } = await resolveFacebookVideoUrl(url);
    const candidateUrls: string[] = [];
    if (videoId) {
      candidateUrls.push(`https://m.facebook.com/watch/?v=${videoId}&_rdr`);
      candidateUrls.push(`https://www.facebook.com/watch/?v=${videoId}`);
      candidateUrls.push(`https://www.facebook.com/reel/${videoId}`);
    }
    if (!candidateUrls.includes(finalUrl)) {
      candidateUrls.push(finalUrl);
    }

    let html = '';
    let hdUrl: string | null = null;
    let sdUrl: string | null = null;

    for (const targetFetchUrl of candidateUrls) {
      try {
        const resp = await safeFetch(targetFetchUrl, {
          headers: {
            'User-Agent': FIREFOX_UA,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) continue;
        const pageHtml = await resp.text();
        const extracted = extractFbStreamsFromHtml(pageHtml);
        if (extracted.hdUrl || extracted.sdUrl) {
          html = pageHtml;
          hdUrl = extracted.hdUrl;
          sdUrl = extracted.sdUrl;
          break;
        }
      } catch {
        // try next candidate
      }
    }

    if (!hdUrl && !sdUrl) return null;

    const titleMatch =
      html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) ||
      html.match(/<title>([^<]+)<\/title>/i);
    const thumbMatch =
      html.match(/"preferred_thumbnail":\{"image":\{"uri":"([^"]+)"/) ||
      html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
    const ownerMatch =
      html.match(/"owner":\{"__typename":"(?:User|Page)","id":"[^"]+","name":"([^"]+)"/) ||
      html.match(/"actors":\[\{"__typename":"(?:User|Page)","name":"([^"]+)"/);
    const durMatch =
      html.match(/"playable_duration_in_ms":(\d+)/) ||
      html.match(/"duration_in_sec":(\d+)/) ||
      html.match(/"length_in_second":(\d+)/);
    let durationSeconds = 0;
    if (durMatch) {
      const val = Number(durMatch[1]);
      durationSeconds = val > 1000 ? Math.round(val / 1000) : val;
    }

    const [hdSize, sdSize] = await Promise.all([
      hdUrl ? probeContentLength(hdUrl) : Promise.resolve(null),
      sdUrl ? probeContentLength(sdUrl) : Promise.resolve(null),
    ]);

    const formats: MediaFormatOption[] = [];
    if (hdUrl) {
      formats.push({
        id: 'fb-html-hd',
        label: 'HD Video Quality (1080p / 720p)',
        quality: '1080p',
        ext: 'mp4',
        type: 'video',
        height: 1080,
        fps: 30,
        codec: 'H.264 + AAC',
        sizeBytes: hdSize,
        sizeLabel: formatBytes(hdSize),
        badge: 'Best HD',
        directUrl: hdUrl,
      });
    }
    if (sdUrl) {
      formats.push({
        id: 'fb-html-sd',
        label: 'SD Video Quality (360p)',
        quality: '360p',
        ext: 'mp4',
        type: 'video',
        height: 360,
        fps: 30,
        codec: 'H.264 + AAC',
        sizeBytes: sdSize,
        sizeLabel: formatBytes(sdSize),
        badge: hdUrl ? 'Fast SD' : 'Standard',
        directUrl: sdUrl,
      });
    }

    const rawTitle = titleMatch
      ? decodeHtmlEntities(unescapeFacebookJsonString(titleMatch[1])).replace(/ \| Facebook$/i, '').trim()
      : 'Facebook Reel';
    let author = ownerMatch ? decodeHtmlEntities(unescapeFacebookJsonString(ownerMatch[1])) : '';
    if (!author && rawTitle.includes(' | ')) {
      const parts = rawTitle.split(' | ');
      const lastPart = parts[parts.length - 1].trim();
      if (!isEngagementSegment(lastPart)) {
        author = lastPart;
      }
    }
    const cleanTitle = cleanSocialTitle(rawTitle, author, 'facebook');
    const rawThumb = thumbMatch ? decodeHtmlEntities(unescapeFacebookJsonString(thumbMatch[1])) : '';

    return {
      platform: 'facebook',
      title: cleanTitle,
      author: author || 'Facebook Creator',
      durationSeconds,
      durationLabel: formatDuration(durationSeconds),
      thumbnail: rawThumb
        ? makeThumbProxyUrl(rawThumb)
        : `/api/media/thumb?videoUrl=${encodeURIComponent(sdUrl || hdUrl || '')}`,
      sourceUrl: finalUrl,
      extractor: 'fb-direct',
      formats: ensureAudioOption(formats, durationSeconds, 'fb-html'),
    };
  } catch {
    return null;
  }
}

async function tryInstagramHtmlInspect(url: string): Promise<MediaInspectResult | null> {
  const shortcodeMatch = url.match(/\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  const shortcode = shortcodeMatch ? shortcodeMatch[1] : null;
  const candidateUrls = [url];
  if (shortcode) {
    candidateUrls.push(`https://www.instagram.com/p/${shortcode}/embed/captioned/`);
    candidateUrls.push(`https://www.instagram.com/reel/${shortcode}/embed/`);
  }

  for (const targetUrl of candidateUrls) {
    try {
      const resp = await safeFetch(targetUrl, {
        headers: {
          'User-Agent': FIREFOX_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(12000),
      });
      if (!resp.ok) continue;
      const html = await resp.text();

      const videoUrlMatch =
        html.match(/"video_versions":\[\{"[^}]*"url":"([^"]+)"/) ||
        html.match(/"video_url":"([^"]+)"/) ||
        html.match(/\\\"video_url\\\":\\\"([^\\"]+)\\\"/) ||
        html.match(/<meta\s+property="og:video(?::secure_url)?"\s+content="([^"]+)"/i);

      if (!videoUrlMatch) continue;
      const videoUrl = decodeHtmlEntities(unescapeFacebookJsonString(videoUrlMatch[1]));
      if (!videoUrl.startsWith('http')) continue;

      const thumbMatch =
        html.match(/"display_url":"([^"]+)"/) ||
        html.match(/\\\"display_url\\\":\\\"([^\\"]+)\\\"/) ||
        html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
      const titleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
      const userMatch =
        html.match(/"username":"([^"]+)"/) ||
        html.match(/\\\"username\\\":\\\"([^\\"]+)\\\"/);

      const sizeBytes = await probeContentLength(videoUrl);
      const author = userMatch ? `@${userMatch[1]}` : 'Instagram Creator';
      const rawTitle = titleMatch
        ? decodeHtmlEntities(unescapeFacebookJsonString(titleMatch[1])).replace(/ \| Instagram$/i, '').trim()
        : 'Instagram Reel';

      return {
        platform: 'instagram',
        title: cleanSocialTitle(rawTitle, author),
        author,
        durationSeconds: 0,
        durationLabel: 'HD',
        thumbnail: thumbMatch ? makeThumbProxyUrl(decodeHtmlEntities(unescapeFacebookJsonString(thumbMatch[1]))) : '',
        sourceUrl: url,
        extractor: 'ig-direct',
        formats: ensureAudioOption(
          [
            {
              id: 'ig-direct-hd',
              label: 'Full HD Video (1080p / 720p)',
              quality: '1080p',
              ext: 'mp4',
              type: 'video',
              height: 1080,
              fps: 30,
              codec: 'H.264 + AAC',
              sizeBytes,
              sizeLabel: formatBytes(sizeBytes),
              badge: 'Best HD',
              directUrl: videoUrl,
            },
          ],
          0,
          'ig-direct'
        ),
      };
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function tryCliptoUniversalInspect(
  url: string,
  expectedPlatform: MediaPlatform
): Promise<MediaInspectResult | null> {
  try {
    const resp = await fetch('https://www.clipto.com/api/youtube', {
      method: 'POST',
      headers: {
        'User-Agent': FIREFOX_UA,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Referer: 'https://www.clipto.com/',
      },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return null;
    const d = (await resp.json()) as {
      success?: boolean;
      title?: string;
      author?: string;
      unique_id?: string;
      duration?: number;
      thumbnail?: string;
      medias?: Array<{
        url?: string;
        quality?: string;
        extension?: string;
        type?: string;
        height?: number;
        width?: number;
        fps?: number;
        contentLength?: number | string;
        is_audio?: boolean;
      }>;
    };
    if (!d?.success || !Array.isArray(d.medias) || d.medias.length === 0) return null;

    const formats: MediaFormatOption[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < d.medias.length; i++) {
      const m = d.medias[i];
      if (!m?.url || !String(m.url).startsWith('http')) continue;
      const extLower = String(m.extension || 'mp4').toLowerCase();
      const qLower = String(m.quality || '').toLowerCase();
      const isAudio =
        m.type === 'audio' || m.is_audio || extLower === 'mp3' || qLower.includes('audio');
      const ext: 'mp4' | 'mp3' = isAudio ? 'mp3' : 'mp4';
      const quality = isAudio
        ? '320kbps'
        : m.height && m.height >= 1080
        ? '1080p'
        : m.height && m.height >= 720
        ? '720p'
        : qLower.includes('hd')
        ? '1080p'
        : qLower.includes('sd')
        ? '360p'
        : m.quality || 'HD';
      const dedupeKey = `${ext}-${quality}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const bytes = m.contentLength ? Number(m.contentLength) : null;
      formats.push({
        id: `clipto-${ext}-${i}`,
        label: isAudio
          ? 'Original Audio Track (MP3)'
          : qLower.includes('no_watermark')
          ? `${quality} Video · No Watermark`
          : `${quality} Video (${ext.toUpperCase()})`,
        quality,
        ext,
        type: isAudio ? 'audio' : 'video',
        height: isAudio ? 0 : m.height || (quality === '1080p' ? 1080 : quality === '720p' ? 720 : 480),
        fps: isAudio ? null : m.fps || 30,
        codec: isAudio ? 'MP3' : 'H.264 + AAC',
        sizeBytes: bytes && Number.isFinite(bytes) ? bytes : null,
        sizeLabel: formatBytes(bytes),
        badge: isAudio
          ? 'Audio'
          : qLower.includes('hd')
          ? 'Best HD'
          : 'Standard',
        directUrl: m.url,
      });
    }

    if (formats.length === 0) return null;

    const author =
      d.author || (d.unique_id ? `@${d.unique_id}` : `${expectedPlatform.toUpperCase()} Creator`);
    const durationSeconds = Math.round(Number(d.duration || 0));

    return {
      platform: expectedPlatform,
      title: cleanSocialTitle(d.title || `${expectedPlatform} Video`, author, expectedPlatform),
      author,
      durationSeconds,
      durationLabel: durationSeconds > 0 ? formatDuration(durationSeconds) : 'HD',
      thumbnail: makeThumbProxyUrl(d.thumbnail || ''),
      sourceUrl: url,
      extractor: 'clipto-direct',
      formats: ensureAudioOption(formats, durationSeconds, 'clipto'),
    };
  } catch {
    return null;
  }
}

async function tryYouTubeDirectInspect(url: string): Promise<MediaInspectResult | null> {
  let title = '';
  let author = 'YouTube Channel';
  let durationSeconds = 0;
  let thumbnail = '';
  let size1080: number | null = null;
  let size720: number | null = null;
  let size360: number | null = null;
  let sizeAudio: number | null = null;

  try {
    const r = await fetch('https://www.clipto.com/api/youtube', {
      method: 'POST',
      headers: {
        'User-Agent': FIREFOX_UA,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(10000),
    });
    if (r.ok) {
      const d = (await r.json()) as {
        success?: boolean;
        title?: string;
        author?: string;
        duration?: number;
        thumbnail?: string;
        medias?: Array<{
          type?: string;
          height?: number;
          extension?: string;
          contentLength?: number | string;
        }>;
      };
      if (d?.success && d?.title) {
        title = d.title;
        author = d.author || author;
        durationSeconds = Number(d.duration || 0);
        thumbnail = d.thumbnail || '';
        const medias = Array.isArray(d.medias) ? d.medias : [];
        const audioItem = medias.find((m) => m.type === 'audio' && m.contentLength);
        const audioLen = audioItem ? Number(audioItem.contentLength) : 0;
        const m1080 = medias.find((m) => m.height === 1080 && m.extension === 'mp4' && m.contentLength);
        const m720 = medias.find((m) => m.height === 720 && m.extension === 'mp4' && m.contentLength);
        const m360 = medias.find((m) => m.height === 360 && m.extension === 'mp4' && m.contentLength);

        if (m1080) size1080 = Number(m1080.contentLength) + audioLen;
        if (m720) size720 = Number(m720.contentLength) + audioLen;
        if (m360) size360 = Number(m360.contentLength);
        if (audioLen > 0) sizeAudio = audioLen;
      }
    }
  } catch {
    // fallback to noembed below
  }

  if (!title) {
    try {
      const resp = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`, {
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) return null;
      const d = (await resp.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      if (!d.title) return null;
      title = d.title;
      author = d.author_name || 'YouTube Channel';
      thumbnail = d.thumbnail_url || '';
    } catch {
      return null;
    }
  }

  const cleanTitle = cleanSocialTitle(title, author);

  return {
    platform: 'youtube',
    title: cleanTitle,
    author,
    durationSeconds,
    durationLabel: durationSeconds > 0 ? formatDuration(durationSeconds) : 'HD',
    thumbnail: makeThumbProxyUrl(thumbnail),
    sourceUrl: url,
    extractor: 'yt-direct',
    formats: [
      {
        id: 'yt-direct-1080',
        label: 'Full HD Video (1080p)',
        quality: '1080p',
        ext: 'mp4',
        type: 'video',
        height: 1080,
        fps: 60,
        codec: 'H.264 + AAC',
        sizeBytes: size1080,
        sizeLabel: formatBytes(size1080),
        badge: 'Best HD',
      },
      {
        id: 'yt-direct-720',
        label: 'HD Video (720p)',
        quality: '720p',
        ext: 'mp4',
        type: 'video',
        height: 720,
        fps: 30,
        codec: 'H.264 + AAC',
        sizeBytes: size720,
        sizeLabel: formatBytes(size720),
        badge: 'Standard HD',
      },
      {
        id: 'yt-direct-360',
        label: 'Fast SD Video (360p)',
        quality: '360p',
        ext: 'mp4',
        type: 'video',
        height: 360,
        fps: 30,
        codec: 'H.264 + AAC',
        sizeBytes: size360,
        sizeLabel: formatBytes(size360),
        badge: 'Fast SD',
      },
      {
        id: 'yt-direct-mp3',
        label: 'High-Quality Audio (320 kbps MP3)',
        quality: '320kbps',
        ext: 'mp3',
        type: 'audio',
        height: 0,
        fps: null,
        codec: 'MP3',
        sizeBytes: sizeAudio,
        sizeLabel: formatBytes(sizeAudio),
        badge: 'Audio',
      },
    ],
  };
}

export async function inspectMediaUrl(rawUrl: string): Promise<MediaInspectResult> {
  const parsed = validatePublicMediaUrl(rawUrl);
  const url = parsed.toString();
  const platform = detectPlatform(url);

  const ytdlp = await ensureYtDlp();
  let lastErrorMsg = '';

  if (ytdlp) {
    const runYtDlpInspect = async (extraArgs: string[] = []): Promise<MediaInspectResult> => {
      const args = [
        '--dump-single-json',
        '--no-playlist',
        '--no-warnings',
        '--no-check-certificates',
        ...extraArgs,
        '--',
        url,
      ];
      const { stdout } = await execFileAsync(ytdlp, args, { timeout: 25000, maxBuffer: 15 * 1024 * 1024 });
      const data = JSON.parse(stdout) as YtDlpJson;
      const durationSeconds = Math.round(data.duration || 0);
      const formats = buildCuratedFormatsFromYtDlp(data.formats || [], platform, durationSeconds);

      let thumbUrl = data.thumbnail || '';
      if (!thumbUrl) {
        const firstVideoWithUrl = (data.formats || []).find((f) => f.url && f.vcodec !== 'none');
        if (firstVideoWithUrl?.url) {
          thumbUrl = `/api/media/thumb?videoUrl=${encodeURIComponent(firstVideoWithUrl.url)}`;
        }
      } else {
        thumbUrl = makeThumbProxyUrl(thumbUrl);
      }

      const author = data.uploader || data.channel || data.creator || platform.toUpperCase();
      return {
        platform,
        title: cleanSocialTitle(data.fulltitle || data.title || 'Social Media Video', author, platform),
        author,
        durationSeconds,
        durationLabel: formatDuration(durationSeconds),
        thumbnail: thumbUrl,
        sourceUrl: data.webpage_url || url,
        extractor: 'yt-dlp',
        formats,
      };
    };

    try {
      return await runYtDlpInspect();
    } catch (err: unknown) {
      const e = err as { stderr?: string; message?: string };
      lastErrorMsg = (e.stderr || e.message || '').trim();

      if (platform === 'youtube' && /Sign in to confirm you.?re not a bot|bot/i.test(lastErrorMsg)) {
        try {
          return await runYtDlpInspect(['--extractor-args', 'youtube:player_client=tv_embedded,android_vr']);
        } catch (retryErr: unknown) {
          const re = retryErr as { stderr?: string; message?: string };
          lastErrorMsg = (re.stderr || re.message || lastErrorMsg).trim();
        }
      }
    }
  }

  // Platform-specific fallbacks
  if (platform === 'tiktok') {
    const tt = await tryTikWmInspect(url);
    if (tt) return tt;
    const ttClipto = await tryCliptoUniversalInspect(url, 'tiktok');
    if (ttClipto) return ttClipto;
  }

  if (platform === 'facebook') {
    const fb = await tryFacebookHtmlInspect(url);
    if (fb) return fb;
    const fbClipto = await tryCliptoUniversalInspect(url, 'facebook');
    if (fbClipto) return fbClipto;
  }

  if (platform === 'instagram') {
    const ig = await tryInstagramHtmlInspect(url);
    if (ig) return ig;
    const igClipto = await tryCliptoUniversalInspect(url, 'instagram');
    if (igClipto) return igClipto;
  }

  if (platform === 'youtube') {
    const ytDirect = await tryYouTubeDirectInspect(url);
    if (ytDirect) return ytDirect;
  }

  if (platform === 'instagram') {
    throw new Error(
      'Could not extract this Instagram link. Make sure the Reel or Post is public (not private/login-restricted) and try pasting the full URL again.'
    );
  }

  if (platform === 'facebook') {
    throw new Error(
      'Could not extract this Facebook video. Please verify the video privacy is set to Public (not Friends-only or Private Group) and try again.'
    );
  }

  throw new Error(
    lastErrorMsg
      ? `Unable to inspect URL: ${lastErrorMsg.split('\n')[0].replace(/^ERROR:\s*/i, '')}`
      : 'Unable to extract video formats from this link. Please check that the video is public.'
  );
}

export async function proxyThumbnail(req: Request, res: Response): Promise<void> {
  const raw = String(req.query.url || '');
  const videoUrl = String(req.query.videoUrl || '');

  if (videoUrl) {
    try {
      const parsedVideo = validatePublicMediaUrl(videoUrl);
      const tmpThumb = path.join(
        os.tmpdir(),
        `rirx-thumb-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`
      );
      await execFileAsync(
        'ffmpeg',
        ['-y', '-ss', '00:00:01', '-i', parsedVideo.toString(), '-frames:v', '1', '-q:v', '4', tmpThumb],
        { timeout: 10000 }
      );
      if (fs.existsSync(tmpThumb)) {
        const buf = fs.readFileSync(tmpThumb);
        fs.rmSync(tmpThumb, { force: true });
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.status(200).send(buf);
        return;
      }
    } catch {
      res.status(404).end();
      return;
    }
  }

  if (!raw) {
    res.status(400).send('Missing thumbnail URL');
    return;
  }
  try {
    const parsed = validatePublicMediaUrl(raw);
    const resp = await safeFetch(parsed.toString(), {
      headers: {
        'User-Agent': FIREFOX_UA,
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      res.status(404).end();
      return;
    }
    const contentType = resp.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      res.status(400).end();
      return;
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(buf);
  } catch {
    res.status(404).end();
  }
}

const DEFAULT_TUBEAPI_KEY = '66d0abdc85f3b52ac9df11d95ebce90a';
const DEFAULT_TUBEAPI_W1 = 'https://royal-forest-deb8.holy-breeze-fec5.workers.dev';
const DEFAULT_TUBEAPI_W2 = 'https://hidden-sun-3c87.holy-breeze-fec5.workers.dev';

let cachedTubeApiConfig: {
  apiKey: string;
  w1: string;
  w2: string;
  expiresAt: number;
} | null = null;

function extractYouTubeVideoId(rawUrl: string): string | null {
  const m = rawUrl.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|live\/|shorts\/|v\/)|[?&]v=)([\w-]{11})/
  );
  return m ? m[1] : null;
}

async function getTubeApiConfig(): Promise<{ apiKey: string; w1: string; w2: string }> {
  if (cachedTubeApiConfig && Date.now() < cachedTubeApiConfig.expiresAt) {
    return cachedTubeApiConfig;
  }
  let apiKey = DEFAULT_TUBEAPI_KEY;
  let w1 = DEFAULT_TUBEAPI_W1;
  let w2 = DEFAULT_TUBEAPI_W2;
  try {
    const html = await fetch('https://tubeapi.org/', {
      headers: { 'User-Agent': FIREFOX_UA },
      signal: AbortSignal.timeout(5000),
    }).then((r) => (r.ok ? r.text() : ''));
    const keyMatch = html.match(/var\s+apiKey\s*=\s*['"]([a-f0-9]{16,64})['"]/i);
    if (keyMatch) apiKey = keyMatch[1];

    const jsPathMatch = html.match(/src=["'](\/js\/[^"']*tubeapi\.js[^"']*)["']/i);
    if (jsPathMatch) {
      const js = await fetch(`https://tubeapi.org${jsPathMatch[1]}`, {
        headers: { 'User-Agent': FIREFOX_UA, Referer: 'https://tubeapi.org/' },
        signal: AbortSignal.timeout(5000),
      }).then((r) => (r.ok ? r.text() : ''));
      const b64Matches = [...js.matchAll(/atob\(["']([A-Za-z0-9+/=]{24,})["']\)/g)].map((m) =>
        Buffer.from(m[1], 'base64').toString('utf8')
      );
      const workers = [...new Set(b64Matches.filter((u) => u.startsWith('https://')))];
      const foundW1 = workers.find((u) => u.includes('royal-forest')) || workers.find((u) => !u.includes('hidden-sun')) || DEFAULT_TUBEAPI_W1;
      const foundW2 = workers.find((u) => u.includes('hidden-sun')) || workers[0] || DEFAULT_TUBEAPI_W2;
      w1 = foundW1;
      w2 = foundW2;
    }
  } catch {
    // use defaults
  }
  cachedTubeApiConfig = { apiKey, w1, w2, expiresAt: Date.now() + 30 * 60 * 1000 };
  return cachedTubeApiConfig;
}

async function tryFastTubeApiMp3Url(vid: string): Promise<string | null> {
  try {
    const cfg = await getTubeApiConfig();
    const resp = await fetch(
      `${cfg.w2}/?e=i&v=${encodeURIComponent(vid)}&api_key=${encodeURIComponent(cfg.apiKey)}&_=${Date.now()}`,
      {
        headers: {
          'User-Agent': FIREFOX_UA,
          Origin: 'https://tubeapi.org',
          Referer: 'https://tubeapi.org/',
        },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { status?: string; link?: string };
    if (data?.link && data.link.startsWith('http')) {
      return data.link;
    }
    return null;
  } catch {
    return null;
  }
}

async function startTubeApiConversion(
  videoUrl: string,
  format: 'mp4' | 'mp3'
): Promise<{
  status: 'pending' | 'completed';
  statusUrl?: string;
  downloadUrl?: string;
  title?: string;
} | null> {
  const vid = extractYouTubeVideoId(videoUrl);
  if (!vid) return null;

  if (format === 'mp3') {
    const fastMp3 = await tryFastTubeApiMp3Url(vid);
    if (fastMp3) {
      return { status: 'completed', downloadUrl: fastMp3 };
    }
  }

  try {
    const cfg = await getTubeApiConfig();
    const resp = await fetch(
      `${cfg.w1}/?v=${encodeURIComponent(vid)}&f=${format}&e=i&api_key=${encodeURIComponent(cfg.apiKey)}&_=${Date.now()}`,
      {
        headers: {
          'User-Agent': FIREFOX_UA,
          Origin: 'https://tubeapi.org',
          Referer: 'https://tubeapi.org/',
        },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!resp.ok) return null;
    const d = (await resp.json()) as {
      statusUrl?: string;
      downloadUrl?: string;
      title?: string;
    };
    if (d?.downloadUrl && d.downloadUrl.startsWith('http')) {
      return { status: 'completed', downloadUrl: d.downloadUrl, title: d.title };
    }
    if (d?.statusUrl && d.statusUrl.startsWith('http')) {
      return { status: 'pending', statusUrl: d.statusUrl, title: d.title };
    }
    return null;
  } catch {
    return null;
  }
}

async function pollTubeApiConversion(statusUrl: string): Promise<{
  status: 'pending' | 'completed' | 'failed';
  progress: number;
  title?: string;
  downloadUrl?: string;
}> {
  try {
    const validStatusUrl = validatePublicMediaUrl(statusUrl).toString();
    const cfg = await getTubeApiConfig();
    const resp = await fetch(
      `${cfg.w1}/?u=${encodeURIComponent(Buffer.from(validStatusUrl).toString('base64'))}&e=p&api_key=${encodeURIComponent(cfg.apiKey)}&_=${Date.now()}`,
      {
        headers: {
          'User-Agent': FIREFOX_UA,
          Origin: 'https://tubeapi.org',
          Referer: 'https://tubeapi.org/',
        },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!resp.ok) {
      return { status: 'pending', progress: 0 };
    }
    const d = (await resp.json()) as {
      status?: string;
      progress?: number;
      title?: string;
      downloadUrl?: string;
    };
    if (d?.status === 'completed' && d?.downloadUrl) {
      return {
        status: 'completed',
        progress: 100,
        title: d.title,
        downloadUrl: d.downloadUrl,
      };
    }
    if (d?.status === 'failed' || d?.status === 'error') {
      return { status: 'failed', progress: 0 };
    }
    return {
      status: 'pending',
      progress: Number(d?.progress || 0),
      title: d?.title,
    };
  } catch {
    return { status: 'pending', progress: 0 };
  }
}

async function resolveTubeApiDownloadUrl(
  videoUrl: string,
  format: 'mp4' | 'mp3'
): Promise<string | null> {
  const started = await startTubeApiConversion(videoUrl, format);
  if (!started) return null;
  if (started.status === 'completed' && started.downloadUrl) {
    return started.downloadUrl;
  }
  if (!started.statusUrl) return null;

  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const polled = await pollTubeApiConversion(started.statusUrl);
    if (polled.status === 'completed' && polled.downloadUrl) {
      return polled.downloadUrl;
    }
    if (polled.status === 'failed') return null;
  }
  return null;
}

async function fetchCliptoYouTubeMp3Response(
  videoUrl: string
): Promise<globalThis.Response | null> {
  try {
    const rCsrf = await fetch('https://www.clipto.com/api/csrf', {
      headers: { 'User-Agent': FIREFOX_UA },
      signal: AbortSignal.timeout(8000),
    });
    if (!rCsrf.ok) return null;
    const getSetCookie = (rCsrf.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const cookies = getSetCookie
      ? getSetCookie.call(rCsrf.headers).map((c) => c.split(';')[0]).join('; ')
      : rCsrf.headers.get('set-cookie') || '';
    const dCsrf = (await rCsrf.json()) as { csrfToken?: string };
    if (!dCsrf?.csrfToken) return null;

    const mp3Url = `https://www.clipto.com/api/youtube/mp3?url=${encodeURIComponent(
      videoUrl
    )}&csrfToken=${encodeURIComponent(dCsrf.csrfToken)}`;
    const resp = await fetch(mp3Url, {
      headers: {
        'User-Agent': FIREFOX_UA,
        Cookie: cookies,
        Referer: 'https://www.clipto.com/media-downloader/youtube-downloader',
      },
      signal: AbortSignal.timeout(45000),
    });
    if (!resp.ok || !resp.body) return null;
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/json')) return null;
    return resp;
  } catch {
    return null;
  }
}

async function findCliptoAudioUrl(sourceUrl: string): Promise<string | null> {
  try {
    const resp = await fetch('https://www.clipto.com/api/youtube', {
      method: 'POST',
      headers: {
        'User-Agent': FIREFOX_UA,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Referer: 'https://www.clipto.com/',
      },
      body: JSON.stringify({ url: sourceUrl }),
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) return null;
    const d = (await resp.json()) as {
      success?: boolean;
      medias?: Array<{
        url?: string;
        quality?: string;
        extension?: string;
        type?: string;
        is_audio?: boolean;
      }>;
    };
    if (!d?.success || !Array.isArray(d.medias)) return null;
    const audio = d.medias.find((m) => {
      if (!m?.url || !String(m.url).startsWith('http')) return false;
      const extLower = String(m.extension || '').toLowerCase();
      const qLower = String(m.quality || '').toLowerCase();
      return (
        m.type === 'audio' ||
        Boolean(m.is_audio) ||
        extLower === 'mp3' ||
        extLower === 'm4a' ||
        qLower.includes('audio')
      );
    });
    return audio?.url || null;
  } catch {
    return null;
  }
}

async function probeDirectStream(
  targetUrl: string,
  referer?: string
): Promise<{
  ok: boolean;
  contentLength: number | null;
  contentDisposition: string | null;
  contentType: string;
}> {
  try {
    const parsed = validatePublicMediaUrl(targetUrl);
    const resp = await safeFetch(parsed.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': FIREFOX_UA,
        Referer: referer || `${parsed.origin}/`,
        Range: 'bytes=0-1023',
      },
      signal: AbortSignal.timeout(8000),
    });
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    const ok =
      (resp.ok || resp.status === 206) &&
      !ct.includes('text/html') &&
      !ct.includes('application/json');
    const cr = resp.headers.get('content-range');
    let totalLen: number | null = null;
    if (cr) {
      const m = cr.match(/\/(\d+)$/);
      if (m) totalLen = Number(m[1]);
    }
    if (!totalLen) {
      const cl = Number(resp.headers.get('content-length') || 0);
      if (cl > 1024) totalLen = cl;
    }
    const contentDisposition = resp.headers.get('content-disposition');
    await resp.body?.cancel().catch(() => {});
    return { ok, contentLength: totalLen, contentDisposition, contentType: ct };
  } catch {
    return { ok: false, contentLength: null, contentDisposition: null, contentType: '' };
  }
}

export async function prepareMediaDownload(req: Request, res: Response): Promise<void> {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
    action?: string;
    url?: string;
    directUrl?: string;
    ext?: string;
    mode?: string;
    statusUrl?: string;
  };
  const action = body.action === 'poll' ? 'poll' : 'start';

  if (action === 'poll') {
    const statusUrl = String(body.statusUrl || '').trim();
    if (!statusUrl) {
      res.status(400).json({ error: 'Missing statusUrl for conversion polling.' });
      return;
    }
    try {
      const polled = await pollTubeApiConversion(statusUrl);
      res.status(200).json(polled);
    } catch (err: unknown) {
      res.status(400).json({ error: (err as Error).message });
    }
    return;
  }

  const rawUrl = String(body.url || '').trim();
  const directUrl = String(body.directUrl || '').trim();
  const ext = String(body.ext || 'mp4').toLowerCase() === 'mp3' ? 'mp3' : 'mp4';
  const mode = String(body.mode || 'video') === 'audio' ? 'audio' : 'video';

  try {
    const parsedSource = validatePublicMediaUrl(rawUrl || directUrl).toString();
    const platform = detectPlatform(parsedSource);

    const wantsAudio = ext === 'mp3' || mode === 'audio';

    if (directUrl) {
      const parsedDirect = validatePublicMediaUrl(directUrl).toString();
      const probed = await probeDirectStream(parsedDirect, parsedSource);
      if (probed.ok) {
        if (!wantsAudio || isAudioMimeOrUrl(probed.contentType, parsedDirect)) {
          res.status(200).json({
            status: 'completed',
            progress: 100,
            preparedUrl: parsedDirect,
            sizeBytes: probed.contentLength,
          });
          return;
        }
      }

      // Expired CDN URL — re-inspect fresh direct URL automatically
      if (!probed.ok && rawUrl) {
        const refreshed = await inspectMediaUrl(parsedSource);
        const replacement = refreshed.formats.find(
          (f) => f.type === mode && f.ext === ext && f.directUrl
        );
        if (replacement?.directUrl) {
          const repProbed = await probeDirectStream(replacement.directUrl, parsedSource);
          if (repProbed.ok && (!wantsAudio || isAudioMimeOrUrl(repProbed.contentType, replacement.directUrl))) {
            res.status(200).json({
              status: 'completed',
              progress: 100,
              preparedUrl: replacement.directUrl,
              sizeBytes: repProbed.contentLength || replacement.sizeBytes,
            });
            return;
          }
        }
      }
    }

    if (platform === 'youtube') {
      const format: 'mp4' | 'mp3' = ext === 'mp3' || mode === 'audio' ? 'mp3' : 'mp4';
      const started = await startTubeApiConversion(parsedSource, format);
      if (started) {
        res.status(200).json({
          status: started.status,
          progress: started.status === 'completed' ? 100 : 5,
          statusUrl: started.statusUrl,
          preparedUrl: started.downloadUrl,
          title: started.title,
        });
        return;
      }

      if (format === 'mp3') {
        res.status(200).json({ status: 'completed', progress: 100 });
        return;
      }
    }

    // Direct stream fallback through /api/media/download
    res.status(200).json({ status: 'completed', progress: 100 });
  } catch (err: unknown) {
    res.status(400).json({ error: (err as Error).message || 'Unable to prepare media download.' });
  }
}

function hasValidMp3Header(buf: Buffer): boolean {
  if (!buf || buf.length < 3) return false;
  // ID3v2 tag header
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  // MPEG Audio Layer III frame sync (0xFFE0 mask)
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  return false;
}

function isLikelyGarbagePayload(buf: Buffer): boolean {
  if (!buf || buf.length === 0) return true;
  const head = buf.subarray(0, 64).toString('utf8').trimStart().toLowerCase();
  return (
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.startsWith('<?xml') ||
    head.startsWith('#extm3u') ||
    head.startsWith('{"error"') ||
    head.startsWith('{"message"')
  );
}

function getMinimumExpectedMp3Bytes(durationSeconds: number): number {
  if (durationSeconds >= 10) {
    // 192 kbps = 24 KB/s; require at least 25% (capped at 400 KB) to catch truncated downloads
    return Math.min(400_000, Math.round(durationSeconds * 24_000 * 0.25));
  }
  return 2048;
}

async function pipeUpstreamToResponse(
  upstream: globalThis.Response,
  _req: Request,
  res: Response,
  downloadFilename: string,
  ext: string,
  expectedDurationSeconds = 0
): Promise<boolean> {
  if (!upstream.body) {
    return false;
  }

  const wantsAudio = ext === 'mp3';
  const contentLenNum = Number(upstream.headers.get('content-length') || 0);
  if (wantsAudio && contentLenNum > 0 && contentLenNum < getMinimumExpectedMp3Bytes(expectedDurationSeconds)) {
    await upstream.body.cancel().catch(() => {});
    return false;
  }

  const reader = upstream.body.getReader();
  const firstRead = await reader.read();
  if (firstRead.done || !firstRead.value || firstRead.value.byteLength === 0) {
    await reader.cancel().catch(() => {});
    return false;
  }

  const firstChunk = Buffer.from(firstRead.value);
  if (isLikelyGarbagePayload(firstChunk)) {
    await reader.cancel().catch(() => {});
    return false;
  }
  if (wantsAudio && !hasValidMp3Header(firstChunk)) {
    await reader.cancel().catch(() => {});
    return false;
  }

  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(downloadFilename)}`
  );
  res.setHeader('Content-Type', wantsAudio ? 'audio/mpeg' : 'video/mp4');
  if (contentLenNum > 0) {
    res.setHeader('Content-Length', String(contentLenNum));
  }

  let aborted = false;
  const onResClose = () => {
    if (!res.writableEnded) {
      aborted = true;
      reader.cancel().catch(() => {});
    }
  };
  res.on('close', onResClose);

  try {
    res.write(firstChunk);
    while (!aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && !aborted) {
        if (!res.write(Buffer.from(value))) {
          await new Promise<void>((resolve) => {
            if (aborted || res.writableEnded) return resolve();
            res.once('drain', resolve);
            res.once('close', resolve);
          });
        }
      }
    }
    if (!res.writableEnded) {
      res.end();
    }
    return true;
  } finally {
    res.off('close', onResClose);
  }
}

async function transcodeResponseToMp3(
  upstream: globalThis.Response,
  _req: Request,
  res: Response,
  downloadFilename: string,
  expectedDurationSeconds = 0
): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rirx-mp3-'));
  const inputPath = path.join(tmpDir, 'input.media');
  const outputPath = path.join(tmpDir, 'output.mp3');

  const cleanup = () => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };

  let aborted = false;
  const onResClose = () => {
    if (!res.writableEnded) {
      aborted = true;
    }
  };
  res.on('close', onResClose);

  try {
    if (!upstream.body) {
      throw new Error('Upstream media stream was empty.');
    }

    const writeStream = fs.createWriteStream(inputPath);
    const reader = upstream.body.getReader();
    let totalBytes = 0;
    let checkedFirst = false;
    const MAX_INPUT_BYTES = 180 * 1024 * 1024;

    try {
      while (true) {
        if (aborted) {
          await reader.cancel().catch(() => {});
          break;
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          const chunk = Buffer.from(value);
          if (!checkedFirst) {
            checkedFirst = true;
            if (isLikelyGarbagePayload(chunk)) {
              await reader.cancel().catch(() => {});
              throw new Error('Upstream returned HTML/JSON instead of a video stream.');
            }
          }
          totalBytes += chunk.byteLength;
          if (totalBytes > MAX_INPUT_BYTES) {
            await reader.cancel().catch(() => {});
            throw new Error('Source video exceeds the 180 MB audio extraction limit.');
          }
          if (!writeStream.write(chunk)) {
            await new Promise<void>((resolve) => writeStream.once('drain', resolve));
          }
        }
      }
    } finally {
      await new Promise<void>((resolve) => writeStream.end(() => resolve()));
    }

    if (aborted) {
      cleanup();
      return;
    }

    if (totalBytes < 4096) {
      throw new Error('Source video stream was incomplete or too small to extract audio.');
    }

    await new Promise<void>((resolve, reject) => {
      const child = spawn('ffmpeg', [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        inputPath,
        '-vn',
        '-map_metadata',
        '-1',
        '-codec:a',
        'libmp3lame',
        '-b:a',
        '192k',
        '-ar',
        '44100',
        outputPath,
      ]);
      let stderr = '';
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });
      const killOnAbort = () => {
        if (!res.writableEnded) {
          child.kill('SIGTERM');
        }
      };
      res.on('close', killOnAbort);
      child.on('error', reject);
      child.on('close', (code) => {
        res.off('close', killOnAbort);
        if (code === 0) resolve();
        else reject(new Error(stderr.trim() || `FFmpeg exited with code ${code}`));
      });
    });

    if (!fs.existsSync(outputPath)) {
      throw new Error('Failed to generate MP3 audio from this video stream.');
    }

    const stat = fs.statSync(outputPath);
    const minBytes = getMinimumExpectedMp3Bytes(expectedDurationSeconds);
    if (stat.size < minBytes) {
      throw new Error(`Extracted audio was unexpectedly small (${stat.size} bytes).`);
    }

    const fd = fs.openSync(outputPath, 'r');
    const headerBuf = Buffer.alloc(16);
    try {
      fs.readSync(fd, headerBuf, 0, 16, 0);
    } finally {
      fs.closeSync(fd);
    }
    if (!hasValidMp3Header(headerBuf)) {
      throw new Error('Extracted audio did not contain a valid MP3 header.');
    }

    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(downloadFilename)}`
    );
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(stat.size));

    const outStream = fs.createReadStream(outputPath);
    outStream.on('close', cleanup);
    outStream.on('error', cleanup);
    res.on('close', cleanup);
    outStream.pipe(res);
  } catch (err) {
    cleanup();
    throw err;
  } finally {
    res.off('close', onResClose);
  }
}

export async function streamMediaDownload(req: Request, res: Response): Promise<void> {
  const rawUrl = String(req.query.url || '');
  const directUrl = String(req.query.directUrl || '');
  const preparedUrl = String(req.query.preparedUrl || '');
  const fallbackVideoUrl = String(req.query.fallbackVideoUrl || '');
  const expectedDurationSeconds = Math.max(0, Number(req.query.duration || 0) || 0);
  const rawFormatSpec = String(req.query.formatSpec || 'bestvideo+bestaudio/best').trim();
  const formatSpec =
    rawFormatSpec.length <= 120 && /^[a-zA-Z0-9_+[\]=<>/.,:-]+$/.test(rawFormatSpec)
      ? rawFormatSpec
      : 'bestvideo+bestaudio/best';
  const ext = String(req.query.ext || 'mp4').toLowerCase() === 'mp3' ? 'mp3' : 'mp4';
  const mode = String(req.query.mode || 'video') === 'audio' ? 'audio' : 'video';
  const wantsAudio = ext === 'mp3' || mode === 'audio';
  const quality = String(req.query.quality || 'HD').replace(/[^a-zA-Z0-9_-]/g, '');
  const domainName = getRequestDomainName(req);
  const rawTitle = String(req.query.title || 'Video');
  const platform = rawUrl ? detectPlatform(rawUrl) : 'other';
  const downloadFilename = buildDomainPrefixedFilename(domainName, rawTitle, quality, ext, platform);

  try {
    validatePublicMediaUrl(preparedUrl || directUrl || fallbackVideoUrl || rawUrl);
  } catch (err: unknown) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  // Strategy 1: Pre-resolved or direct CDN stream proxy (verified MP3 header, or FFmpeg video->MP3)
  const candidateStreamUrl = preparedUrl || directUrl;
  if (candidateStreamUrl) {
    try {
      const parsedStream = validatePublicMediaUrl(candidateStreamUrl);
      const upstream = await safeFetch(parsedStream.toString(), {
        headers: {
          'User-Agent': FIREFOX_UA,
          Referer: rawUrl || `${parsedStream.origin}/`,
        },
        signal: AbortSignal.timeout(60000),
      });

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const isValidStream =
        upstream.ok &&
        upstream.body &&
        !contentType.includes('text/html') &&
        !contentType.includes('application/json') &&
        !contentType.includes('mpegurl') &&
        !contentType.includes('dash+xml');

      if (isValidStream) {
        if (wantsAudio && !isAudioMimeOrUrl(contentType, parsedStream.toString())) {
          await transcodeResponseToMp3(upstream, req, res, downloadFilename, expectedDurationSeconds);
          return;
        }
        const ok = await pipeUpstreamToResponse(
          upstream,
          req,
          res,
          downloadFilename,
          ext,
          expectedDurationSeconds
        );
        if (ok) return;
      } else {
        await upstream.body?.cancel().catch(() => {});
      }
    } catch {
      if (res.headersSent) return;
      // Fall through if direct CDN stream expired or failed
    }
  }

  // Strategy 1b: Convert direct video stream -> real MP3 with FFmpeg (Facebook / Instagram / TikTok)
  if (wantsAudio && fallbackVideoUrl) {
    try {
      const parsedFallback = validatePublicMediaUrl(fallbackVideoUrl);
      const upstream = await safeFetch(parsedFallback.toString(), {
        headers: {
          'User-Agent': FIREFOX_UA,
          Referer: rawUrl || `${parsedFallback.origin}/`,
        },
        signal: AbortSignal.timeout(60000),
      });
      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const isValidStream =
        upstream.ok &&
        upstream.body &&
        !contentType.includes('text/html') &&
        !contentType.includes('application/json') &&
        !contentType.includes('mpegurl') &&
        !contentType.includes('dash+xml');
      if (isValidStream) {
        if (isAudioMimeOrUrl(contentType, parsedFallback.toString())) {
          const ok = await pipeUpstreamToResponse(
            upstream,
            req,
            res,
            downloadFilename,
            'mp3',
            expectedDurationSeconds
          );
          if (ok) return;
        } else {
          await transcodeResponseToMp3(upstream, req, res, downloadFilename, expectedDurationSeconds);
          return;
        }
      } else {
        await upstream.body?.cancel().catch(() => {});
      }
    } catch {
      if (res.headersSent) return;
      // Fall through to Clipto / yt-dlp
    }
  }

  if (!rawUrl) {
    res.status(400).json({ error: 'Direct media stream expired and source URL was omitted.' });
    return;
  }

  const parsedSourceUrl = validatePublicMediaUrl(rawUrl).toString();
  const sourcePlatform = detectPlatform(parsedSourceUrl);

  // Strategy 2: Cloud YouTube MP3 / MP4 stream conversion
  if (sourcePlatform === 'youtube') {
    if (wantsAudio) {
      const cliptoMp3 = await fetchCliptoYouTubeMp3Response(parsedSourceUrl);
      if (cliptoMp3) {
        try {
          const ct = (cliptoMp3.headers.get('content-type') || '').toLowerCase();
          if (ct.startsWith('video/')) {
            await transcodeResponseToMp3(cliptoMp3, req, res, downloadFilename, expectedDurationSeconds);
            return;
          }
          const ok = await pipeUpstreamToResponse(
            cliptoMp3,
            req,
            res,
            downloadFilename,
            'mp3',
            expectedDurationSeconds
          );
          if (ok) return;
        } catch {
          if (res.headersSent) return;
        }
      }
    }

    const tubeUrl = await resolveTubeApiDownloadUrl(
      parsedSourceUrl,
      wantsAudio ? 'mp3' : 'mp4'
    );
    if (tubeUrl) {
      try {
        const upstream = await safeFetch(tubeUrl, {
          headers: { 'User-Agent': FIREFOX_UA },
          signal: AbortSignal.timeout(60000),
        });
        const ct = (upstream.headers.get('content-type') || '').toLowerCase();
        if (upstream.ok && upstream.body && !ct.includes('text/html') && !ct.includes('application/json')) {
          if (wantsAudio && ct.startsWith('video/')) {
            await transcodeResponseToMp3(upstream, req, res, downloadFilename, expectedDurationSeconds);
            return;
          }
          const ok = await pipeUpstreamToResponse(
            upstream,
            req,
            res,
            downloadFilename,
            ext,
            expectedDurationSeconds
          );
          if (ok) return;
        } else {
          await upstream.body?.cancel().catch(() => {});
        }
      } catch {
        if (res.headersSent) return;
        // fall through to yt-dlp
      }
    }
  }

  // Strategy 2b: Clipto native audio/video fallback for Facebook/Instagram/TikTok MP3
  if (wantsAudio && sourcePlatform !== 'youtube') {
    const cliptoAudioUrl = await findCliptoAudioUrl(parsedSourceUrl);
    if (cliptoAudioUrl) {
      try {
        const parsedAudio = validatePublicMediaUrl(cliptoAudioUrl);
        const upstream = await safeFetch(parsedAudio.toString(), {
          headers: {
            'User-Agent': FIREFOX_UA,
            Referer: parsedSourceUrl,
          },
          signal: AbortSignal.timeout(60000),
        });
        const ct = (upstream.headers.get('content-type') || '').toLowerCase();
        if (
          upstream.ok &&
          upstream.body &&
          !ct.includes('text/html') &&
          !ct.includes('application/json') &&
          !ct.includes('mpegurl') &&
          !ct.includes('dash+xml')
        ) {
          if (isAudioMimeOrUrl(ct, parsedAudio.toString())) {
            const ok = await pipeUpstreamToResponse(
              upstream,
              req,
              res,
              downloadFilename,
              'mp3',
              expectedDurationSeconds
            );
            if (ok) return;
          } else {
            await transcodeResponseToMp3(upstream, req, res, downloadFilename, expectedDurationSeconds);
            return;
          }
        } else {
          await upstream.body?.cancel().catch(() => {});
        }
      } catch {
        if (res.headersSent) return;
        // fall through to yt-dlp
      }
    }
  }

  // Strategy 3: yt-dlp + FFmpeg guaranteed full extraction & MP3 conversion
  const ytdlp = await ensureYtDlp();
  if (!ytdlp) {
    res.status(500).json({ error: 'Media download engine is not available on server.' });
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rirx-dl-'));
  const outputTemplate = path.join(tmpDir, `media.%(ext)s`);

  const args = wantsAudio
    ? [
        '--no-playlist',
        '--no-warnings',
        '--no-check-certificates',
        '-f',
        'bestaudio/best',
        '-x',
        '--audio-format',
        'mp3',
        '--audio-quality',
        '192K',
        '-o',
        outputTemplate,
        '--',
        parsedSourceUrl,
      ]
    : [
        '--no-playlist',
        '--no-warnings',
        '--no-check-certificates',
        '-f',
        formatSpec,
        '--merge-output-format',
        'mp4',
        '-o',
        outputTemplate,
        '--',
        parsedSourceUrl,
      ];

  const cleanup = () => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(ytdlp, args);
      let stderr = '';
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });
      const killOnAbort = () => {
        if (!res.writableEnded) {
          child.kill('SIGTERM');
        }
      };
      res.on('close', killOnAbort);
      child.on('error', reject);
      child.on('close', (code) => {
        res.off('close', killOnAbort);
        if (code === 0) resolve();
        else reject(new Error(stderr || `yt-dlp exited with code ${code}`));
      });
    });

    const files = fs.readdirSync(tmpDir).filter((f) => !f.endsWith('.part') && !f.endsWith('.ytdl'));
    if (files.length === 0) {
      cleanup();
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to produce output media file.' });
      }
      return;
    }

    const filePath = path.join(tmpDir, files[0]);
    const stat = fs.statSync(filePath);
    const actualExt = path.extname(files[0]).replace('.', '').toLowerCase() || ext;

    if (wantsAudio) {
      const minBytes = getMinimumExpectedMp3Bytes(expectedDurationSeconds);
      const fd = fs.openSync(filePath, 'r');
      const headerBuf = Buffer.alloc(16);
      try {
        fs.readSync(fd, headerBuf, 0, 16, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (actualExt !== 'mp3' || stat.size < minBytes || !hasValidMp3Header(headerBuf)) {
        cleanup();
        if (!res.headersSent) {
          res.status(422).json({
            error: 'Could not extract valid MP3 audio from this video. Please verify the video has sound and try again.',
          });
        }
        return;
      }
    }

    const finalName = buildDomainPrefixedFilename(domainName, rawTitle, quality, actualExt, sourcePlatform);

    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(finalName)}`
    );
    res.setHeader('Content-Type', actualExt === 'mp3' ? 'audio/mpeg' : 'video/mp4');
    res.setHeader('Content-Length', String(stat.size));

    const stream = fs.createReadStream(filePath);
    stream.on('close', cleanup);
    stream.on('error', cleanup);
    res.on('close', cleanup);
    stream.pipe(res);
  } catch (err: unknown) {
    cleanup();
    if (!res.headersSent) {
      res.status(500).json({
        error: (err as Error).message || 'Download failed while processing video stream.',
      });
    }
  }
}
