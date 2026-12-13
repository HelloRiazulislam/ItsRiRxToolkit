const FIREFOX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0';

const DEFAULT_TUBEAPI_KEY = '66d0abdc85f3b52ac9df11d95ebce90a';
const DEFAULT_TUBEAPI_W1 = 'https://royal-forest-deb8.holy-breeze-fec5.workers.dev';
const DEFAULT_TUBEAPI_W2 = 'https://hidden-sun-3c87.holy-breeze-fec5.workers.dev';
const VERCEL_SAFE_PROXY_MAX_BYTES = 4_000_000;

let cachedTubeApiConfig = null;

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
  if (parsed.username || parsed.password || isPrivateOrUnsafeHost(parsed.hostname)) {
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
  throw new Error('Too many redirects while fetching media stream.');
}

function isEngagementSegment(seg) {
  const s = String(seg || '').trim();
  if (!s) return true;
  return /^(\s*[\d.,]+[KMBkmb]?\s*(views?|reactions?|likes?|shares?|comments?|plays?)\s*[·•,\-|]?\s*)+$/i.test(
    s
  );
}

function cleanSocialTitle(rawTitle) {
  let t = String(rawTitle || '').trim();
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
    if (parts.length > 0) {
      t = parts.join(' - ').trim();
    }
  }
  t = t.replace(
    /^(?:[\d.,]+[KMBkmb]?\s*(?:views?|reactions?|likes?|shares?|comments?|plays?)\s*[·•,\-|]*\s*)+/i,
    ''
  );
  t = t.replace(/^["“”']+/, '').replace(/["“”']+$/, '').trim();
  return t || 'Video';
}

function sanitizeFilename(name) {
  return (
    String(name || '')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 110) || 'Video'
  );
}

function getRequestDomainName(req) {
  const explicitDomain = String(req.query?.domain || '').trim();
  const rawHost =
    explicitDomain ||
    String(req.headers?.['x-forwarded-host'] || req.headers?.host || 'itsrirxtoolkit.vercel.app')
      .split(',')[0]
      .trim();
  return rawHost.replace(/:\d+$/, '').replace(/^www\./i, '') || 'itsrirxtoolkit.vercel.app';
}

function buildDomainPrefixedFilename(domainName, rawTitle, quality, ext) {
  const cleanTitle = sanitizeFilename(cleanSocialTitle(rawTitle));
  const cleanDomain = sanitizeFilename(domainName);
  const prefix = `${cleanDomain} - `;
  const base = cleanTitle.toLowerCase().startsWith(prefix.toLowerCase())
    ? cleanTitle
    : `${prefix}${cleanTitle}`;
  return `${base} [${quality}].${ext}`;
}

function extractYouTubeVideoId(rawUrl) {
  const m = String(rawUrl || '').match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|live\/|shorts\/|v\/)|[?&]v=)([\w-]{11})/
  );
  return m ? m[1] : null;
}

async function getTubeApiConfig() {
  if (cachedTubeApiConfig && Date.now() < cachedTubeApiConfig.expiresAt) {
    return cachedTubeApiConfig;
  }
  let apiKey = DEFAULT_TUBEAPI_KEY;
  let w1 = DEFAULT_TUBEAPI_W1;
  let w2 = DEFAULT_TUBEAPI_W2;
  try {
    const html = await fetch('https://tubeapi.org/', {
      headers: { 'User-Agent': FIREFOX_UA },
      signal: AbortSignal.timeout(4500),
    }).then((r) => (r.ok ? r.text() : ''));
    const keyMatch = html.match(/var\s+apiKey\s*=\s*['"]([a-f0-9]{16,64})['"]/i);
    if (keyMatch) apiKey = keyMatch[1];

    const jsPathMatch = html.match(/src=["'](\/js\/[^"']*tubeapi\.js[^"']*)["']/i);
    if (jsPathMatch) {
      const js = await fetch(`https://tubeapi.org${jsPathMatch[1]}`, {
        headers: { 'User-Agent': FIREFOX_UA, Referer: 'https://tubeapi.org/' },
        signal: AbortSignal.timeout(4500),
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
    // defaults work directly
  }
  cachedTubeApiConfig = { apiKey, w1, w2, expiresAt: Date.now() + 30 * 60 * 1000 };
  return cachedTubeApiConfig;
}

async function resolveTubeApiDownloadUrl(videoUrl, format) {
  const vid = extractYouTubeVideoId(videoUrl);
  if (!vid) return null;
  const cfg = await getTubeApiConfig();

  if (format === 'mp3') {
    try {
      const rFast = await fetch(
        `${cfg.w2}/?e=i&v=${encodeURIComponent(vid)}&api_key=${encodeURIComponent(cfg.apiKey)}&_=${Date.now()}`,
        {
          headers: {
            'User-Agent': FIREFOX_UA,
            Origin: 'https://tubeapi.org',
            Referer: 'https://tubeapi.org/',
          },
          signal: AbortSignal.timeout(7000),
        }
      );
      if (rFast.ok) {
        const dFast = await rFast.json();
        if (dFast?.link && String(dFast.link).startsWith('http')) {
          return dFast.link;
        }
      }
    } catch {
      // fall through to w1
    }
  }

  try {
    const rInit = await fetch(
      `${cfg.w1}/?v=${encodeURIComponent(vid)}&f=${format}&e=i&api_key=${encodeURIComponent(cfg.apiKey)}&_=${Date.now()}`,
      {
        headers: {
          'User-Agent': FIREFOX_UA,
          Origin: 'https://tubeapi.org',
          Referer: 'https://tubeapi.org/',
        },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!rInit.ok) return null;
    const dInit = await rInit.json();
    if (dInit?.downloadUrl) return dInit.downloadUrl;
    if (!dInit?.statusUrl) return null;

    const encodedStatus = encodeURIComponent(Buffer.from(dInit.statusUrl).toString('base64'));
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const rp = await fetch(
        `${cfg.w1}/?u=${encodedStatus}&e=p&api_key=${encodeURIComponent(cfg.apiKey)}&_=${Date.now()}`,
        {
          headers: {
            'User-Agent': FIREFOX_UA,
            Origin: 'https://tubeapi.org',
            Referer: 'https://tubeapi.org/',
          },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (!rp.ok) continue;
      const dp = await rp.json();
      if (dp?.status === 'completed' && dp?.downloadUrl) {
        return dp.downloadUrl;
      }
      if (dp?.status === 'failed' || dp?.status === 'error') return null;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchCliptoYouTubeMp3Response(videoUrl) {
  try {
    const rCsrf = await fetch('https://www.clipto.com/api/csrf', {
      headers: { 'User-Agent': FIREFOX_UA },
      signal: AbortSignal.timeout(6000),
    });
    if (!rCsrf.ok) return null;
    const cookies = rCsrf.headers.getSetCookie
      ? rCsrf.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
      : rCsrf.headers.get('set-cookie') || '';
    const dCsrf = await rCsrf.json();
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
      signal: AbortSignal.timeout(25000),
    });
    if (!resp.ok || !resp.body) return null;
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/json')) return null;
    return resp;
  } catch {
    return null;
  }
}

function appendFbDlParamIfAppropriate(targetUrl) {
  try {
    const u = new URL(targetUrl);
    if (u.hostname.includes('fbcdn.net') && !u.searchParams.has('dl')) {
      u.searchParams.set('dl', '1');
      return u.toString();
    }
  } catch {
    // ignore
  }
  return targetUrl;
}

async function pipeOrRedirectResponse(upstream, targetUrl, req, res, downloadFilename, ext) {
  const isVercel = Boolean(process.env.VERCEL);
  const contentLen = Number(upstream.headers.get('content-length') || 0);

  if (isVercel && (!contentLen || contentLen > VERCEL_SAFE_PROXY_MAX_BYTES)) {
    await upstream.body?.cancel().catch(() => {});
    return res.redirect(302, appendFbDlParamIfAppropriate(targetUrl));
  }

  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(downloadFilename)}`
  );
  res.setHeader('Content-Type', ext === 'mp3' ? 'audio/mpeg' : 'video/mp4');
  if (contentLen > 0) {
    res.setHeader('Content-Length', String(contentLen));
  }

  const reader = upstream.body.getReader();
  req.on('close', () => {
    reader.cancel().catch(() => {});
  });

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      res.write(Buffer.from(value));
    }
  }
  return res.end();
}

export default async function handler(req, res) {
  const rawUrl = String(req.query?.url || '').trim();
  const directUrl = String(req.query?.directUrl || '').trim();
  const preparedUrl = String(req.query?.preparedUrl || '').trim();
  const ext = String(req.query?.ext || 'mp4').toLowerCase() === 'mp3' ? 'mp3' : 'mp4';
  const mode = String(req.query?.mode || 'video') === 'audio' ? 'audio' : 'video';
  const quality = String(req.query?.quality || 'HD').replace(/[^a-zA-Z0-9_-]/g, '');
  const domainName = getRequestDomainName(req);
  const downloadFilename = buildDomainPrefixedFilename(
    domainName,
    String(req.query?.title || 'Video'),
    quality,
    ext
  );

  try {
    // 1. Pre-resolved or Direct CDN stream (TubeAPI output, Facebook, Instagram, TikTok)
    const candidateStreamUrl = preparedUrl || directUrl;
    if (candidateStreamUrl) {
      const parsedStream = validatePublicMediaUrl(candidateStreamUrl);
      const streamUrlStr = parsedStream.toString();
      const upstream = await safeFetch(streamUrlStr, {
        headers: {
          'User-Agent': FIREFOX_UA,
          Referer: rawUrl || `${parsedStream.origin}/`,
        },
        signal: AbortSignal.timeout(25000),
      });

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (
        upstream.ok &&
        upstream.body &&
        !contentType.includes('text/html') &&
        !contentType.includes('application/json')
      ) {
        return await pipeOrRedirectResponse(
          upstream,
          streamUrlStr,
          req,
          res,
          downloadFilename,
          ext
        );
      }
    }

    // 2. Direct YouTube MP4 & MP3 fallback conversion
    if (rawUrl) {
      const parsedSource = validatePublicMediaUrl(rawUrl).toString();

      if (ext === 'mp3' || mode === 'audio') {
        const cliptoMp3 = await fetchCliptoYouTubeMp3Response(parsedSource);
        if (cliptoMp3) {
          return await pipeOrRedirectResponse(
            cliptoMp3,
            parsedSource,
            req,
            res,
            downloadFilename,
            'mp3'
          );
        }
      }

      const tubeUrl = await resolveTubeApiDownloadUrl(
        parsedSource,
        ext === 'mp3' || mode === 'audio' ? 'mp3' : 'mp4'
      );
      if (tubeUrl) {
        const upstream = await safeFetch(tubeUrl, {
          headers: { 'User-Agent': FIREFOX_UA },
          signal: AbortSignal.timeout(25000),
        });
        const ct = (upstream.headers.get('content-type') || '').toLowerCase();
        if (upstream.ok && upstream.body && !ct.includes('text/html')) {
          return await pipeOrRedirectResponse(
            upstream,
            tubeUrl,
            req,
            res,
            downloadFilename,
            ext
          );
        }
      }
    }

    return res.status(502).json({
      error: 'Unable to prepare this download right now. Please try again or pick another quality.',
    });
  } catch (err) {
    if (!res.headersSent) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to stream media download.',
      });
    }
  }
}
