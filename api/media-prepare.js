const FIREFOX_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0';

const DEFAULT_TUBEAPI_KEY = '66d0abdc85f3b52ac9df11d95ebce90a';
const DEFAULT_TUBEAPI_W1 = 'https://royal-forest-deb8.holy-breeze-fec5.workers.dev';
const DEFAULT_TUBEAPI_W2 = 'https://hidden-sun-3c87.holy-breeze-fec5.workers.dev';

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
  throw new Error('Too many redirects while checking media stream.');
}

function detectPlatform(rawUrl) {
  const lower = String(rawUrl || '').toLowerCase();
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

async function tryFastTubeApiMp3Url(vid) {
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
        signal: AbortSignal.timeout(7000),
      }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    if (data?.link && String(data.link).startsWith('http')) {
      return data.link;
    }
    return null;
  } catch {
    return null;
  }
}

async function startTubeApiConversion(videoUrl, format) {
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
        signal: AbortSignal.timeout(8500),
      }
    );
    if (!resp.ok) return null;
    const d = await resp.json();
    if (d?.downloadUrl && String(d.downloadUrl).startsWith('http')) {
      return { status: 'completed', downloadUrl: d.downloadUrl, title: d.title };
    }
    if (d?.statusUrl && String(d.statusUrl).startsWith('http')) {
      return { status: 'pending', statusUrl: d.statusUrl, title: d.title };
    }
    return null;
  } catch {
    return null;
  }
}

async function pollTubeApiConversion(statusUrl) {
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
        signal: AbortSignal.timeout(8500),
      }
    );
    if (!resp.ok) {
      return { status: 'pending', progress: 0 };
    }
    const d = await resp.json();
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
      signal: AbortSignal.timeout(8500),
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

async function probeDirectStream(targetUrl, referer) {
  try {
    const parsed = validatePublicMediaUrl(targetUrl);
    const resp = await safeFetch(parsed.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': FIREFOX_UA,
        Referer: referer || `${parsed.origin}/`,
        Range: 'bytes=0-1023',
      },
      signal: AbortSignal.timeout(7000),
    });
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    const ok =
      (resp.ok || resp.status === 206) &&
      !ct.includes('text/html') &&
      !ct.includes('application/json');
    const cr = resp.headers.get('content-range');
    let totalLen = null;
    if (cr) {
      const m = cr.match(/\/(\d+)$/);
      if (m) totalLen = Number(m[1]);
    }
    if (!totalLen) {
      const cl = Number(resp.headers.get('content-length') || 0);
      if (cl > 1024) totalLen = cl;
    }
    await resp.body?.cancel().catch(() => {});
    return { ok, contentLength: totalLen, contentType: ct };
  } catch {
    return { ok: false, contentLength: null, contentType: '' };
  }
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
  body = body && typeof body === 'object' ? body : {};

  const action = body.action === 'poll' ? 'poll' : 'start';

  if (action === 'poll') {
    const statusUrl = String(body.statusUrl || '').trim();
    if (!statusUrl) {
      return res.status(400).json({ error: 'Missing statusUrl for conversion polling.' });
    }
    try {
      const polled = await pollTubeApiConversion(statusUrl);
      return res.status(200).json(polled);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Poll failed' });
    }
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
      if (probed.ok && (!wantsAudio || isAudioMimeOrUrl(probed.contentType, parsedDirect))) {
        return res.status(200).json({
          status: 'completed',
          progress: 100,
          preparedUrl: parsedDirect,
          sizeBytes: probed.contentLength,
        });
      }
    }

    if (wantsAudio && platform !== 'youtube') {
      const cliptoAudioUrl = await findCliptoAudioUrl(parsedSource);
      if (cliptoAudioUrl) {
        const probedAudio = await probeDirectStream(cliptoAudioUrl, parsedSource);
        if (probedAudio.ok && isAudioMimeOrUrl(probedAudio.contentType, cliptoAudioUrl)) {
          return res.status(200).json({
            status: 'completed',
            progress: 100,
            preparedUrl: cliptoAudioUrl,
            sizeBytes: probedAudio.contentLength,
          });
        }
      }
    }

    if (platform === 'youtube') {
      const format = wantsAudio ? 'mp3' : 'mp4';
      const started = await startTubeApiConversion(parsedSource, format);
      if (started) {
        return res.status(200).json({
          status: started.status,
          progress: started.status === 'completed' ? 100 : 5,
          statusUrl: started.statusUrl,
          preparedUrl: started.downloadUrl,
          title: started.title,
        });
      }
      if (format === 'mp3') {
        return res.status(200).json({ status: 'completed', progress: 100 });
      }
    }

    return res.status(200).json({ status: 'completed', progress: 100 });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to prepare media download.',
    });
  }
}
