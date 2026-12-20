const FIREFOX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0';
const FB_CRAWLER_UA =
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

function extractCleanMediaUrl(rawInput) {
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

function detectPlatform(rawUrl) {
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

function isPrivateOrUnsafeHost(hostname) {
  let h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (h.startsWith('::ffff:')) h = h.slice(7);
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

function validatePublicMediaUrl(rawUrl) {
  const cleaned = extractCleanMediaUrl(rawUrl);
  let parsed;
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

async function safeFetch(targetUrl, init = {}, maxRedirects = 6) {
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

function formatDuration(seconds) {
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

function formatBytes(bytes) {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return 'Auto';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function makeThumbProxyUrl(url) {
  if (!url) return '';
  if (url.startsWith('/')) return url;
  return `/api/media/thumb?url=${encodeURIComponent(url)}`;
}

function unescapeJsonHtmlString(s) {
  if (!s) return '';
  try {
    return JSON.parse(`"${s.replace(/"/g, '\\"')}"`);
  } catch {
    return String(s)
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

function decodeHtmlEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&#x2019;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#xb7;/gi, '·')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function isEngagementSegment(seg) {
  const s = String(seg || '').trim();
  if (!s) return true;
  // Matches segments like "19K reactions · 444 shares", "1.2M views", "500 likes", "12 comments"
  return /^(\s*[\d.,]+[KMBkmb]?\s*(views?|reactions?|likes?|shares?|comments?|plays?|প্রতিক্রিয়া|শেয়ার|ভিউ)\s*[·•,\-|]?\s*)+$/i.test(
    s
  );
}

function shortenCaptionTitle(text, maxLen) {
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

  const sentenceMatch = cleaned.match(/^(.{12,}?)[.।!?](?:\s|$)/);
  if (sentenceMatch && sentenceMatch[1].trim().length <= maxLen) {
    return sentenceMatch[1].trim();
  }

  const slice = cleaned.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? slice.slice(0, lastSpace) : slice;
  return cut.replace(/[.,;:!\-–—|·•\s]+$/, '').trim() || cleaned.slice(0, maxLen).trim();
}

function cleanSocialTitle(rawTitle, author = '', platform = 'other') {
  let t = decodeHtmlEntities(String(rawTitle || ''))
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  if (!t) return 'Video';

  // Remove platform suffixes
  t = t.replace(/\s*\|\s*(?:Facebook|Instagram|TikTok|YouTube)$/i, '').trim();

  // Strip Instagram style prefix: "15K likes, 234 comments - user on Date: "Caption"" or "User on Instagram: "Caption""
  t = t.replace(
    /^[\d.,]+[KMBkmb]?\s+likes?(?:,\s*[\d.,]+[KMBkmb]?\s+comments?)?\s*-\s*[^:]{1,80}:\s*/i,
    ''
  );
  t = t.replace(/^[^:]{1,60}\s+on\s+Instagram:\s*/i, '');

  // Strip leading engagement prefixes before pipe or bullet: "19K reactions · 444 shares | " or "1.2M views · "
  t = t.replace(
    /^(?:[\d.,]+[KMBkmb]?\s*(?:views?|reactions?|likes?|shares?|comments?|plays?)\s*[·•,\-|]+\s*)+/i,
    ''
  );

  // Split by pipe '|' and drop engagement-only segments and trailing author segment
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

  // Strip any remaining leading engagement counters
  t = t.replace(
    /^(?:[\d.,]+[KMBkmb]?\s*(?:views?|reactions?|likes?|shares?|comments?|plays?)\s*[·•,\-|]*\s*)+/i,
    ''
  );

  t = t.replace(
    /^(?:ais-(?:dev|pre)-[a-z0-9-]+\.run\.app|itsrirx-?toolkit\.vercel\.app|localhost)\s*-\s*/i,
    ''
  );

  // Strip wrapping quotes
  t = t.replace(/^["“”']+/, '').replace(/["“”']+$/, '').trim();

  const maxLen = platform === 'facebook' ? 68 : 90;
  return shortenCaptionTitle(t, maxLen) || 'Video';
}

async function probeContentLength(directUrl) {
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

async function resolveFacebookUrl(initialUrl) {
  let currentUrl = validatePublicMediaUrl(initialUrl).toString();
  const extractIdFromUrl = (u) => {
    const m =
      u.match(/\/reel\/(\d+)/i) ||
      u.match(/\/videos\/(?:[^/]+\/)?(\d+)/i) ||
      u.match(/[?&]v=(\d+)/i) ||
      u.match(/\/watch\/?\?v=(\d+)/i) ||
      u.match(/story_fbid=(\d+)/i);
    return m ? m[1] : null;
  };

  const directId = extractIdFromUrl(currentUrl);
  if (directId) return { finalUrl: currentUrl, videoId: directId };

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
      const id = extractIdFromUrl(currentUrl);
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

  return { finalUrl: currentUrl, videoId: extractIdFromUrl(currentUrl) };
}

function extractFbStreamsFromHtml(html) {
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

  let hdUrl = null;
  for (const pat of hdPatterns) {
    for (const m of html.matchAll(pat)) {
      const candidate = decodeHtmlEntities(unescapeJsonHtmlString(m[1]));
      if (candidate.startsWith('http') && !candidate.includes('lookaside.fbsbx.com')) {
        hdUrl = candidate;
        break;
      }
    }
    if (hdUrl) break;
  }

  let sdUrl = null;
  for (const pat of sdPatterns) {
    for (const m of html.matchAll(pat)) {
      const candidate = decodeHtmlEntities(unescapeJsonHtmlString(m[1]));
      if (candidate.startsWith('http') && !candidate.includes('lookaside.fbsbx.com')) {
        sdUrl = candidate;
        break;
      }
    }
    if (sdUrl) break;
  }

  return { hdUrl, sdUrl };
}

async function inspectFacebook(url) {
  const { finalUrl, videoId } = await resolveFacebookUrl(url);

  const candidateUrls = [];
  if (videoId) {
    candidateUrls.push(`https://m.facebook.com/watch/?v=${videoId}&_rdr`);
    candidateUrls.push(`https://www.facebook.com/watch/?v=${videoId}`);
    candidateUrls.push(`https://www.facebook.com/reel/${videoId}`);
  }
  if (!candidateUrls.includes(finalUrl)) {
    candidateUrls.push(finalUrl);
  }

  let html = '';
  let hdUrl = null;
  let sdUrl = null;

  for (const candidateUrl of candidateUrls) {
    try {
      const resp = await safeFetch(candidateUrl, {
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
      // try next candidate URL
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

  const formats = [];
  if (hdUrl) {
    formats.push({
      id: 'fb-hd',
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
      id: 'fb-sd',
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
    ? decodeHtmlEntities(unescapeJsonHtmlString(titleMatch[1])).replace(/ \| Facebook$/i, '').trim()
    : 'Facebook Reel';
  let author = ownerMatch ? decodeHtmlEntities(unescapeJsonHtmlString(ownerMatch[1])) : '';
  if (!author && rawTitle.includes(' | ')) {
    const parts = rawTitle.split(' | ');
    const lastPart = parts[parts.length - 1].trim();
    if (!isEngagementSegment(lastPart)) {
      author = lastPart;
    }
  }
  const cleanTitle = cleanSocialTitle(rawTitle, author, 'facebook');
  const rawThumb = thumbMatch ? decodeHtmlEntities(unescapeJsonHtmlString(thumbMatch[1])) : '';

  return {
    platform: 'facebook',
    title: cleanTitle,
    author: author || 'Facebook Creator',
    durationSeconds,
    durationLabel: formatDuration(durationSeconds),
    thumbnail: makeThumbProxyUrl(rawThumb),
    sourceUrl: finalUrl,
    extractor: 'fb-direct',
    formats: ensureAudioOption(formats, durationSeconds, 'fb'),
  };
}

function ensureAudioOption(formats, durationSeconds, idPrefix) {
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

async function inspectTikTok(url) {
  const body = new URLSearchParams({ url, hd: '1' }).toString();
  const resp = await safeFetch('https://www.tikwm.com/api/', {
    method: 'POST',
    headers: {
      'User-Agent': FIREFOX_UA,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/json',
    },
    body,
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) return null;
  const json = await resp.json();
  if (json.code !== 0 || !json.data) return null;
  const d = json.data;
  const formats = [];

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
}

async function inspectInstagram(url) {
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
      const videoUrl = decodeHtmlEntities(unescapeJsonHtmlString(videoUrlMatch[1]));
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
        ? decodeHtmlEntities(unescapeJsonHtmlString(titleMatch[1])).replace(/ \| Instagram$/i, '').trim()
        : 'Instagram Reel';

      return {
        platform: 'instagram',
        title: cleanSocialTitle(rawTitle, author),
        author,
        durationSeconds: 0,
        durationLabel: 'HD',
        thumbnail: thumbMatch ? makeThumbProxyUrl(decodeHtmlEntities(unescapeJsonHtmlString(thumbMatch[1]))) : '',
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

async function inspectCliptoUniversal(url, expectedPlatform) {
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
    const d = await resp.json();
    if (!d?.success || !Array.isArray(d.medias) || d.medias.length === 0) return null;

    const formats = [];
    const seen = new Set();
    for (let i = 0; i < d.medias.length; i++) {
      const m = d.medias[i];
      if (!m?.url || !String(m.url).startsWith('http')) continue;
      const extLower = String(m.extension || 'mp4').toLowerCase();
      const qLower = String(m.quality || '').toLowerCase();
      const isAudio =
        m.type === 'audio' || m.is_audio || extLower === 'mp3' || qLower.includes('audio');
      const ext = isAudio ? 'mp3' : 'mp4';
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
        badge: isAudio ? 'Audio' : qLower.includes('hd') ? 'Best HD' : 'Standard',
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

async function inspectYouTubeDirect(url) {
  let title = '';
  let author = 'YouTube Channel';
  let durationSeconds = 0;
  let thumbnail = '';
  let size1080 = null;
  let size720 = null;
  let size360 = null;
  let sizeAudio = null;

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
      const d = await r.json();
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
    const resp = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return null;
    const d = await resp.json();
    if (!d.title) return null;
    title = d.title;
    author = d.author_name || 'YouTube Channel';
    thumbnail = d.thumbnail_url || '';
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const rawUrl = typeof body?.url === 'string' ? extractCleanMediaUrl(body.url) : '';
  if (!rawUrl) {
    return res.status(400).json({ error: 'Please paste a valid video URL.' });
  }

  try {
    const parsed = validatePublicMediaUrl(rawUrl);
    const url = parsed.toString();
    const platform = detectPlatform(url);

    if (platform === 'facebook') {
      const fb = (await inspectFacebook(url)) || (await inspectCliptoUniversal(url, 'facebook'));
      if (fb) return res.status(200).json(fb);
      return res.status(422).json({
        error:
          'Could not extract this Facebook video. Make sure the Reel or Video privacy is set to Public and try again.',
      });
    }

    if (platform === 'tiktok') {
      const tt = (await inspectTikTok(url)) || (await inspectCliptoUniversal(url, 'tiktok'));
      if (tt) return res.status(200).json(tt);
      return res.status(422).json({
        error: 'Could not extract this TikTok video. Please verify the link is public.',
      });
    }

    if (platform === 'instagram') {
      const ig = (await inspectInstagram(url)) || (await inspectCliptoUniversal(url, 'instagram'));
      if (ig) return res.status(200).json(ig);
      return res.status(422).json({
        error:
          'Could not extract this Instagram Reel/Post. Make sure the post is public and paste the full link.',
      });
    }

    if (platform === 'youtube') {
      const yt = await inspectYouTubeDirect(url);
      if (yt) return res.status(200).json(yt);
    }

    return res.status(422).json({
      error: 'Unable to extract video streams from this link. Please check that the video is public.',
    });
  } catch (err) {
    return res.status(422).json({
      error: err instanceof Error ? err.message : 'Unable to analyze this video URL.',
    });
  }
}
