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
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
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
  return String(s || '')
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

async function resolveFacebookUrl(initialUrl) {
  let currentUrl = validatePublicMediaUrl(initialUrl).toString();
  const extractId = (u) => {
    const m =
      u.match(/\/reel\/(\d+)/i) ||
      u.match(/\/videos\/(?:[^/]+\/)?(\d+)/i) ||
      u.match(/[?&]v=(\d+)/i);
    return m ? m[1] : null;
  };

  const directId = extractId(currentUrl);
  if (directId) return { finalUrl: currentUrl, videoId: directId };

  for (let i = 0; i < 6; i++) {
    const resp = await fetch(currentUrl, {
      redirect: 'manual',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Sec-Fetch-Mode': 'navigate',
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
    break;
  }

  return { finalUrl: currentUrl, videoId: extractId(currentUrl) };
}

async function inspectFacebook(url) {
  const { finalUrl, videoId } = await resolveFacebookUrl(url);
  const fetchUrl = videoId ? `https://m.facebook.com/watch/?v=${videoId}&_rdr` : finalUrl;

  const resp = await safeFetch(fetchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Sec-Fetch-Mode': 'navigate',
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!resp.ok) return null;
  const html = await resp.text();

  const hdMatch =
    html.match(/"browser_native_hd_url":"([^"]+)"/) ||
    html.match(/"playable_url_quality_hd":"([^"]+)"/) ||
    html.match(/hd_src:"([^"]+)"/);
  const sdMatch =
    html.match(/"browser_native_sd_url":"([^"]+)"/) ||
    html.match(/"playable_url":"([^"]+)"/) ||
    html.match(/sd_src:"([^"]+)"/) ||
    html.match(/<meta\s+property="og:video(?::secure_url)?"\s+content="([^"]+)"/i);

  const hdUrl = hdMatch ? unescapeJsonHtmlString(hdMatch[1]) : null;
  const sdUrl = sdMatch ? unescapeJsonHtmlString(sdMatch[1]) : null;

  if (!hdUrl && !sdUrl) return null;

  const titleMatch =
    html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) ||
    html.match(/<title>([^<]+)<\/title>/i);
  const thumbMatch =
    html.match(/"preferred_thumbnail":\{"image":\{"uri":"([^"]+)"/) ||
    html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
  const durMatch =
    html.match(/"duration_in_sec":(\d+)/) ||
    html.match(/"playable_duration_in_ms":(\d+)/);

  let durationSeconds = 0;
  if (durMatch) {
    const val = Number(durMatch[1]);
    durationSeconds = val > 10000 ? Math.round(val / 1000) : val;
  }

  const formats = [];
  if (hdUrl) {
    formats.push({
      id: 'fb-hd',
      label: 'HD Video (1080p / 720p)',
      quality: '1080p',
      ext: 'mp4',
      type: 'video',
      height: 1080,
      fps: 30,
      codec: 'H.264 + AAC',
      sizeBytes: null,
      sizeLabel: 'Auto',
      badge: 'Best HD',
      directUrl: hdUrl,
    });
  }
  if (sdUrl) {
    formats.push({
      id: 'fb-sd',
      label: 'SD Video (360p)',
      quality: '360p',
      ext: 'mp4',
      type: 'video',
      height: 360,
      fps: 30,
      codec: 'H.264 + AAC',
      sizeBytes: null,
      sizeLabel: 'Auto',
      badge: hdUrl ? 'Fast SD' : 'Standard',
      directUrl: sdUrl,
    });
  }

  const rawTitle = titleMatch
    ? unescapeJsonHtmlString(titleMatch[1]).replace(/ \| Facebook$/i, '').trim()
    : 'Facebook Video';
  const rawThumb = thumbMatch ? unescapeJsonHtmlString(thumbMatch[1]) : '';

  return {
    platform: 'facebook',
    title: rawTitle,
    author: 'Facebook Video',
    durationSeconds,
    durationLabel: formatDuration(durationSeconds),
    thumbnail: makeThumbProxyUrl(rawThumb),
    sourceUrl: finalUrl,
    extractor: 'fb-direct',
    formats,
  };
}

async function inspectTikTok(url) {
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

  return {
    platform: 'tiktok',
    title: d.title || 'TikTok Video',
    author: d.author?.nickname || (d.author?.unique_id ? `@${d.author.unique_id}` : 'TikTok Creator'),
    durationSeconds: d.duration || 0,
    durationLabel: formatDuration(d.duration),
    thumbnail: makeThumbProxyUrl(d.origin_cover || d.cover),
    sourceUrl: url,
    extractor: 'tikwm',
    formats,
  };
}

async function inspectInstagram(url) {
  const resp = await safeFetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Sec-Fetch-Mode': 'navigate',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) return null;
  const html = await resp.text();

  const videoUrlMatch =
    html.match(/"video_versions":\[\{"[^}]*"url":"([^"]+)"/) ||
    html.match(/"video_url":"([^"]+)"/) ||
    html.match(/<meta\s+property="og:video(?::secure_url)?"\s+content="([^"]+)"/i);

  if (!videoUrlMatch) return null;
  const videoUrl = unescapeJsonHtmlString(videoUrlMatch[1]);

  const thumbMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
  const titleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  const userMatch = html.match(/"username":"([^"]+)"/);

  return {
    platform: 'instagram',
    title: titleMatch
      ? unescapeJsonHtmlString(titleMatch[1]).replace(/ \| Instagram$/i, '').trim()
      : 'Instagram Reel',
    author: userMatch ? `@${userMatch[1]}` : 'Instagram Creator',
    durationSeconds: 0,
    durationLabel: 'HD',
    thumbnail: thumbMatch ? makeThumbProxyUrl(unescapeJsonHtmlString(thumbMatch[1])) : '',
    sourceUrl: url,
    extractor: 'ig-direct',
    formats: [
      {
        id: 'ig-direct-hd',
        label: 'Full HD Video (1080p / 720p)',
        quality: '1080p',
        ext: 'mp4',
        type: 'video',
        height: 1080,
        fps: 30,
        codec: 'H.264 + AAC',
        sizeBytes: null,
        sizeLabel: 'Auto',
        badge: 'Best HD',
        directUrl: videoUrl,
      },
    ],
  };
}

async function inspectYouTubeOembed(url) {
  const resp = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(7000),
  });
  if (!resp.ok) return null;
  const d = await resp.json();
  if (!d.title) return null;
  return {
    platform: 'youtube',
    title: d.title,
    author: d.author_name || 'YouTube Channel',
    durationSeconds: 0,
    durationLabel: 'HD / 4K',
    thumbnail: makeThumbProxyUrl(d.thumbnail_url || ''),
    sourceUrl: url,
    extractor: 'oembed-local-fallback',
    warningCode: 'YOUTUBE_BOT_CHECK',
    warningMessage:
      'YouTube requires local client verification for 4K / 1080p streams. Click any format below to download the 1-Click Local PC Downloader (.bat) that saves directly to your Windows Downloads folder.',
    formats: [
      {
        id: 'yt-local-2160',
        label: '4K Ultra HD (2160p) · Local Engine',
        quality: '2160p',
        ext: 'mp4',
        type: 'video',
        height: 2160,
        fps: 60,
        codec: 'MP4 + FFmpeg',
        sizeBytes: null,
        sizeLabel: 'Local PC',
        badge: '4K UHD',
      },
      {
        id: 'yt-local-1080',
        label: 'Full HD (1080p) · Local Engine',
        quality: '1080p',
        ext: 'mp4',
        type: 'video',
        height: 1080,
        fps: 60,
        codec: 'H.264 + AAC',
        sizeBytes: null,
        sizeLabel: 'Local PC',
        badge: 'Best HD',
      },
      {
        id: 'yt-local-mp3',
        label: 'MP3 Audio (320 kbps) · Local Engine',
        quality: '320kbps',
        ext: 'mp3',
        type: 'audio',
        height: 0,
        fps: null,
        codec: 'MP3',
        sizeBytes: null,
        sizeLabel: 'Local PC',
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

  const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
  if (!rawUrl) {
    return res.status(400).json({ error: 'Please paste a valid video URL.' });
  }

  try {
    const parsed = validatePublicMediaUrl(rawUrl);
    const url = parsed.toString();
    const platform = detectPlatform(url);

    if (platform === 'facebook') {
      const fb = await inspectFacebook(url);
      if (fb) return res.status(200).json(fb);
      return res.status(422).json({
        error:
          'Could not extract this Facebook video. Make sure the Reel or Video privacy is set to Public and try again.',
      });
    }

    if (platform === 'tiktok') {
      const tt = await inspectTikTok(url);
      if (tt) return res.status(200).json(tt);
      return res.status(422).json({
        error: 'Could not extract this TikTok video. Please verify the link is public.',
      });
    }

    if (platform === 'instagram') {
      const ig = await inspectInstagram(url);
      if (ig) return res.status(200).json(ig);
      return res.status(422).json({
        error:
          'Could not extract this Instagram Reel/Post. Make sure the post is public and paste the full link.',
      });
    }

    if (platform === 'youtube') {
      const yt = await inspectYouTubeOembed(url);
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
