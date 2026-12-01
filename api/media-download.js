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

function sanitizeFilename(name) {
  return (
    String(name || '')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 90) || 'ItsRiRx-Media'
  );
}

export default async function handler(req, res) {
  const rawUrl = String(req.query?.url || '');
  const directUrl = String(req.query?.directUrl || '');
  const ext = String(req.query?.ext || 'mp4').toLowerCase() === 'mp3' ? 'mp3' : 'mp4';
  const quality = String(req.query?.quality || 'HD').replace(/[^a-zA-Z0-9_-]/g, '');
  const baseTitle = sanitizeFilename(String(req.query?.title || 'ItsRiRx-Video'));
  const downloadFilename = `${baseTitle} [${quality}].${ext}`;

  if (!directUrl) {
    return res.status(422).json({
      error: 'Direct stream requires the 1-Click Local PC Engine (.bat) on serverless deployments.',
    });
  }

  try {
    const parsedDirect = validatePublicMediaUrl(directUrl);
    const upstream = await safeFetch(parsedDirect.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: rawUrl || `${parsedDirect.origin}/`,
      },
      signal: AbortSignal.timeout(55000),
    });

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!upstream.ok || !upstream.body || contentType.includes('text/html')) {
      return res.status(502).json({
        error: 'Upstream media stream expired or denied. Please re-inspect the link or use Local PC Engine (.bat).',
      });
    }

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
  } catch (err) {
    if (!res.headersSent) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to stream media download.',
      });
    }
  }
}
