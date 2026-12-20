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

function cleanSocialTitle(rawTitle, platform = 'other') {
  let t = String(rawTitle || '').replace(/[\r\n\t]+/g, ' ').trim();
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
  t = t.replace(
    /^(?:ais-(?:dev|pre)-[a-z0-9-]+\.run\.app|itsrirx-?toolkit\.vercel\.app|localhost)\s*-\s*/i,
    ''
  );
  t = t.replace(/^["“”']+/, '').replace(/["“”']+$/, '').trim();
  const maxLen = platform === 'facebook' ? 68 : 90;
  return shortenCaptionTitle(t, maxLen) || 'Video';
}

function sanitizeFilename(name, maxLen = 68) {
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

function getRequestDomainName(req) {
  const explicitDomain = String(req.query?.domain || '').trim();
  const rawHost =
    explicitDomain ||
    String(req.headers?.['x-forwarded-host'] || req.headers?.host || 'itsrirxtoolkit.vercel.app')
      .split(',')[0]
      .trim();
  const cleaned = rawHost.replace(/:\d+$/, '').replace(/^www\./i, '') || 'itsrirxtoolkit.vercel.app';
  if (/^ais-(?:dev|pre)-.*\.run\.app$/i.test(cleaned) || cleaned.length > 36) {
    return 'ItsRiRx';
  }
  return cleaned;
}

function buildDomainPrefixedFilename(domainName, rawTitle, quality, ext, platform = 'other') {
  const cleanTitle = sanitizeFilename(cleanSocialTitle(rawTitle, platform), 68);
  const cleanDomain = sanitizeFilename(domainName, 36);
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

function isLikelyGarbagePayload(buf) {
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

function hasValidMp3Header(buf) {
  if (!buf || buf.length < 3) return false;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  return false;
}

async function pipeOrRedirectResponse(upstream, targetUrl, _req, res, downloadFilename, ext) {
  const isVercel = Boolean(process.env.VERCEL);
  const contentLen = Number(upstream.headers.get('content-length') || 0);
  const wantsAudio = ext === 'mp3';

  if (isVercel && (!contentLen || contentLen > VERCEL_SAFE_PROXY_MAX_BYTES)) {
    await upstream.body?.cancel().catch(() => {});
    return res.redirect(302, appendFbDlParamIfAppropriate(targetUrl));
  }

  if (!upstream.body) {
    return res.status(502).json({ error: 'Upstream media stream was empty.' });
  }

  const reader = upstream.body.getReader();
  const firstRead = await reader.read();
  if (firstRead.done || !firstRead.value || firstRead.value.byteLength === 0) {
    await reader.cancel().catch(() => {});
    return res.status(502).json({ error: 'Upstream returned an empty file.' });
  }
  const firstChunk = Buffer.from(firstRead.value);
  if (isLikelyGarbagePayload(firstChunk) || (wantsAudio && !hasValidMp3Header(firstChunk))) {
    await reader.cancel().catch(() => {});
    return res.status(502).json({
      error: wantsAudio
        ? 'Upstream returned an invalid audio file instead of MP3.'
        : 'Upstream returned an invalid video response.',
    });
  }

  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(downloadFilename)}`
  );
  res.setHeader('Content-Type', wantsAudio ? 'audio/mpeg' : 'video/mp4');
  if (contentLen > 0) {
    res.setHeader('Content-Length', String(contentLen));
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
        res.write(Buffer.from(value));
      }
    }
    if (!res.writableEnded) {
      return res.end();
    }
  } finally {
    res.off('close', onResClose);
  }
}

function isAudioMimeOrUrl(contentType, targetUrl) {
  const ct = String(contentType || '').toLowerCase();
  if (ct.startsWith('video/')) return false;
  if (ct.startsWith('audio/')) return true;
  if (ct.includes('octet-stream') || !ct) {
    return /\.(mp3|m4a|aac|ogg|opus|wav)(\?|$)/i.test(targetUrl);
  }
  return false;
}

async function findCliptoAudioUrl(sourceUrl) {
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
    const d = await resp.json();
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

export default async function handler(req, res) {
  const rawUrl = String(req.query?.url || '').trim();
  const directUrl = String(req.query?.directUrl || '').trim();
  const preparedUrl = String(req.query?.preparedUrl || '').trim();
  const ext = String(req.query?.ext || 'mp4').toLowerCase() === 'mp3' ? 'mp3' : 'mp4';
  const mode = String(req.query?.mode || 'video') === 'audio' ? 'audio' : 'video';
  const wantsAudio = ext === 'mp3' || mode === 'audio';
  const quality = String(req.query?.quality || 'HD').replace(/[^a-zA-Z0-9_-]/g, '');
  const domainName = getRequestDomainName(req);
  const srcLower = rawUrl.toLowerCase();
  const platform =
    srcLower.includes('facebook.com') || srcLower.includes('fb.watch') || srcLower.includes('fb.com')
      ? 'facebook'
      : 'other';
  const downloadFilename = buildDomainPrefixedFilename(
    domainName,
    String(req.query?.title || 'Video'),
    quality,
    ext,
    platform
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
      const isValidStream =
        upstream.ok &&
        upstream.body &&
        !contentType.includes('text/html') &&
        !contentType.includes('application/json');

      if (isValidStream && (!wantsAudio || isAudioMimeOrUrl(contentType, streamUrlStr))) {
        return await pipeOrRedirectResponse(
          upstream,
          streamUrlStr,
          req,
          res,
          downloadFilename,
          ext
        );
      }
      await upstream.body?.cancel().catch(() => {});
    }

    // 2. Source URL fallback conversion (Clipto native audio across platforms + YouTube MP3/MP4)
    if (rawUrl) {
      const parsedSource = validatePublicMediaUrl(rawUrl).toString();
      const isYouTube =
        parsedSource.includes('youtube.com') ||
        parsedSource.includes('youtu.be') ||
        parsedSource.includes('youtube-nocookie.com');

      if (wantsAudio && !isYouTube) {
        const cliptoAudioUrl = await findCliptoAudioUrl(parsedSource);
        if (cliptoAudioUrl) {
          const parsedAudio = validatePublicMediaUrl(cliptoAudioUrl).toString();
          const upstream = await safeFetch(parsedAudio, {
            headers: { 'User-Agent': FIREFOX_UA, Referer: parsedSource },
            signal: AbortSignal.timeout(25000),
          });
          const ct = (upstream.headers.get('content-type') || '').toLowerCase();
          if (
            upstream.ok &&
            upstream.body &&
            !ct.includes('text/html') &&
            !ct.includes('application/json') &&
            isAudioMimeOrUrl(ct, parsedAudio)
          ) {
            return await pipeOrRedirectResponse(
              upstream,
              parsedAudio,
              req,
              res,
              downloadFilename,
              'mp3'
            );
          }
          await upstream.body?.cancel().catch(() => {});
        }
      }

      if (wantsAudio && isYouTube) {
        const cliptoMp3 = await fetchCliptoYouTubeMp3Response(parsedSource);
        if (cliptoMp3) {
          const ct = (cliptoMp3.headers.get('content-type') || '').toLowerCase();
          if (!ct.startsWith('video/')) {
            return await pipeOrRedirectResponse(
              cliptoMp3,
              parsedSource,
              req,
              res,
              downloadFilename,
              'mp3'
            );
          }
          await cliptoMp3.body?.cancel().catch(() => {});
        }
      }

      if (isYouTube) {
        const tubeUrl = await resolveTubeApiDownloadUrl(parsedSource, wantsAudio ? 'mp3' : 'mp4');
        if (tubeUrl) {
          const upstream = await safeFetch(tubeUrl, {
            headers: { 'User-Agent': FIREFOX_UA },
            signal: AbortSignal.timeout(25000),
          });
          const ct = (upstream.headers.get('content-type') || '').toLowerCase();
          if (
            upstream.ok &&
            upstream.body &&
            !ct.includes('text/html') &&
            (!wantsAudio || !ct.startsWith('video/'))
          ) {
            return await pipeOrRedirectResponse(
              upstream,
              tubeUrl,
              req,
              res,
              downloadFilename,
              ext
            );
          }
          await upstream.body?.cancel().catch(() => {});
        }
      }

      if (wantsAudio && !isYouTube) {
        return res.status(422).json({
          error:
            'MP3 audio extraction for this link requires the server FFmpeg engine. Please try the MP4 download or use a YouTube/TikTok link.',
        });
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
