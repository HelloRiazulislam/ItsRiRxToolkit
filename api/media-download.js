const FIREFOX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0';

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

async function resolveNoTubeDownloadStream(videoUrl, formatCode) {
  const r1 = await fetch('https://s65.notube.net/recover_weight.php', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': FIREFOX_UA,
      Referer: 'https://notube.net/',
    },
    body: new URLSearchParams({
      url: videoUrl,
      format: formatCode,
      lang: 'en',
      subscribed: 'false',
    }).toString(),
    signal: AbortSignal.timeout(15000),
  });
  if (!r1.ok) return null;
  const d1 = await r1.json();
  if (!d1?.token) return null;

  const r2 = await fetch('https://s65.notube.net/recover_file.php?lang=en', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': FIREFOX_UA,
      Referer: 'https://notube.net/',
    },
    body: new URLSearchParams({
      url: videoUrl,
      format: formatCode,
      name_mp4: d1.name_mp4 || '',
      lang: 'en',
      token: d1.token,
      subscribed: 'false',
      playlist: 'false',
      adblock: 'false',
    }).toString(),
    signal: AbortSignal.timeout(35000),
  });
  if (!r2.ok) return null;

  const dlPage = await fetch(`https://notube.net/en/download?token=${encodeURIComponent(d1.token)}`, {
    headers: { 'User-Agent': FIREFOX_UA, Referer: 'https://notube.net/' },
    signal: AbortSignal.timeout(12000),
  });
  if (!dlPage.ok) return null;
  const html = await dlPage.text();
  const dlMatch =
    html.match(/https?:\/\/s\d+\.notube\.net\/download\.php\?token=[^"'\s<>]+/i);
  if (!dlMatch) return null;

  return dlMatch[0].replace(/&amp;/g, '&');
}

async function fetchCliptoYouTubeMp3Response(videoUrl) {
  const rCsrf = await fetch('https://www.clipto.com/api/csrf', {
    headers: { 'User-Agent': FIREFOX_UA },
    signal: AbortSignal.timeout(8000),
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
    signal: AbortSignal.timeout(45000),
  });
  if (!resp.ok || !resp.body) return null;
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/json')) return null;
  return resp;
}

async function pipeFetchResponseToExpress(upstream, req, res, downloadFilename, ext) {
  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(downloadFilename)}`
  );
  res.setHeader('Content-Type', ext === 'mp3' ? 'audio/mpeg' : 'video/mp4');
  const contentLen = upstream.headers.get('content-length');
  if (contentLen) {
    res.setHeader('Content-Length', contentLen);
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
    // 1. Direct CDN stream (Facebook, Instagram, TikTok)
    if (directUrl) {
      const parsedDirect = validatePublicMediaUrl(directUrl);
      const upstream = await safeFetch(parsedDirect.toString(), {
        headers: {
          'User-Agent': FIREFOX_UA,
          Referer: rawUrl || `${parsedDirect.origin}/`,
        },
        signal: AbortSignal.timeout(55000),
      });

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (upstream.ok && upstream.body && !contentType.includes('text/html')) {
        return await pipeFetchResponseToExpress(upstream, req, res, downloadFilename, ext);
      }
    }

    // 2. Direct YouTube / Social MP4 & MP3 stream conversion
    if (rawUrl) {
      const parsedSource = validatePublicMediaUrl(rawUrl).toString();

      if (ext === 'mp3' || mode === 'audio') {
        const cliptoMp3 = await fetchCliptoYouTubeMp3Response(parsedSource);
        if (cliptoMp3) {
          return await pipeFetchResponseToExpress(cliptoMp3, req, res, downloadFilename, 'mp3');
        }
      }

      const formatCode =
        ext === 'mp3' || mode === 'audio'
          ? 'mp3hd'
          : quality.includes('1080') || quality.includes('2160') || quality.includes('1440')
          ? 'mp4hd'
          : 'mp4';

      const noTubeStreamUrl = await resolveNoTubeDownloadStream(parsedSource, formatCode);
      if (noTubeStreamUrl) {
        const upstream = await safeFetch(noTubeStreamUrl, {
          headers: {
            'User-Agent': FIREFOX_UA,
            Referer: 'https://notube.net/',
          },
          signal: AbortSignal.timeout(55000),
        });
        const ct = (upstream.headers.get('content-type') || '').toLowerCase();
        if (upstream.ok && upstream.body && !ct.includes('text/html')) {
          return await pipeFetchResponseToExpress(upstream, req, res, downloadFilename, ext);
        }
      }
    }

    return res.status(502).json({
      error: 'Unable to stream this format right now. Please try another resolution.',
    });
  } catch (err) {
    if (!res.headersSent) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to stream media download.',
      });
    }
  }
}
