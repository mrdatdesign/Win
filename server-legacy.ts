import dns from 'node:dns/promises';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.WINWEB_HOST || '127.0.0.1';
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_RESPONSE_BYTES = 3 * 1024 * 1024; // 3 MB cap
const FETCH_TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 5;

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 6.3; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36';

interface SimpleHttpResponse {
  status: number;
  statusText: string;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();

  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) {
      return isPrivateOrReservedIp(v4);
    }
  }

  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true;
    if (a === 10) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }
    if (normalized.startsWith('ff')) return true;
    return false;
  }

  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<{ url: URL; resolvedIp: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('URL không hợp lệ.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Chỉ hỗ trợ giao thức HTTP và HTTPS.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Không cho phép truy cập địa chỉ nội bộ hoặc localhost.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Địa chỉ IP nội bộ hoặc bị hạn chế không được phép truy cập.');
    }
    return { url: parsed, resolvedIp: hostname };
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error(`Không thể phân giải tên miền "${hostname}".`);
  }

  if (!records.length) {
    throw new Error(`Không tìm thấy bản ghi DNS cho "${hostname}".`);
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Tên miền trỏ đến địa chỉ mạng nội bộ bị chặn vì lý do bảo mật.');
    }
  }

  return { url: parsed, resolvedIp: records[0].address };
}

function nodeHttpRequest(
  targetUrl: URL,
  method: 'GET' | 'HEAD',
  headers: Record<string, string>,
  timeoutMs: number,
  maxBytes: number,
): Promise<SimpleHttpResponse> {
  return new Promise((resolve, reject) => {
    const client = targetUrl.protocol === 'https:' ? https : http;
    const req = client.request(
      targetUrl,
      {
        method,
        headers: {
          'Accept-Encoding': 'identity',
          ...headers,
        },
      },
      (res) => {
        if (method === 'HEAD') {
          res.resume();
          resolve({
            status: res.statusCode || 0,
            statusText: res.statusMessage || '',
            headers: res.headers,
            body: Buffer.alloc(0),
          });
          return;
        }

        const chunks: Buffer[] = [];
        let total = 0;
        let finished = false;

        const done = () => {
          if (finished) return;
          finished = true;
          resolve({
            status: res.statusCode || 0,
            statusText: res.statusMessage || '',
            headers: res.headers,
            body: Buffer.concat(chunks, total),
          });
        };

        res.on('data', (chunk: Buffer) => {
          if (finished) return;
          if (total + chunk.length > maxBytes) {
            const rem = maxBytes - total;
            if (rem > 0) {
              chunks.push(chunk.subarray(0, rem));
              total += rem;
            }
            res.destroy();
            done();
            return;
          }
          chunks.push(chunk);
          total += chunk.length;
        });

        res.on('end', done);
        res.on('close', done);
        res.on('error', (err) => {
          if (!finished) {
            finished = true;
            reject(err);
          }
        });
      },
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Hết thời gian chờ kết nối.'));
    });

    req.on('error', reject);
    req.end();
  });
}

async function safeGetWithRedirects(startUrl: string): Promise<{
  response: SimpleHttpResponse;
  finalUrl: string;
  resolvedIp: string;
  latencyMs: number;
}> {
  let currentUrl = startUrl;
  let lastIp = '';
  const startedAt = Date.now();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const check = await assertSafePublicUrl(currentUrl);
    lastIp = check.resolvedIp;

    const response = await nodeHttpRequest(
      check.url,
      'GET',
      {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.9,image/*;q=0.8,*/*;q=0.7',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      FETCH_TIMEOUT_MS,
      MAX_RESPONSE_BYTES,
    );

    if (response.status >= 300 && response.status < 400) {
      const locationHeader = response.headers.location;
      const location = Array.isArray(locationHeader) ? locationHeader[0] : locationHeader;
      if (!location) {
        return {
          response,
          finalUrl: check.url.toString(),
          resolvedIp: lastIp,
          latencyMs: Date.now() - startedAt,
        };
      }
      if (hop === MAX_REDIRECTS) {
        throw new Error('Quá nhiều chuyển hướng (redirect loop).');
      }
      currentUrl = new URL(location, check.url).toString();
      continue;
    }

    return {
      response,
      finalUrl: check.url.toString(),
      resolvedIp: lastIp,
      latencyMs: Date.now() - startedAt,
    };
  }

  throw new Error('Không thể tải trang web.');
}

function getHeaderString(headers: http.IncomingHttpHeaders, key: string): string {
  const val = headers[key];
  if (!val) return '';
  return Array.isArray(val) ? val.join(', ') : String(val);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return '';
  return stripTags(match[1]).slice(0, 120);
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function prepareProxiedHtml(html: string, baseUrl: string): string {
  let cleaned = html
    .replace(/<meta[^>]+http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, '')
    .replace(/<meta[^>]+http-equiv\s*=\s*["']?x-frame-options["']?[^>]*>/gi, '');

  const baseTag = `<base href="${escapeAttr(baseUrl)}" target="_self">`;
  const bridgeScript = `<script>
(function() {
  function safeUrl(raw) {
    try {
      var u = new URL(raw, ${JSON.stringify(baseUrl)});
      if (u.protocol === 'http:' || u.protocol === 'https:') return u.toString();
    } catch (e) {}
    return null;
  }
  document.addEventListener('click', function(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.toLowerCase().startsWith('javascript:')) return;
    var next = safeUrl(href);
    if (next) {
      e.preventDefault();
      window.parent.postMessage({ type: 'winweb-navigate', url: next }, '*');
    }
  }, true);
  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    if (method !== 'GET') return;
    var action = form.getAttribute('action') || ${JSON.stringify(baseUrl)};
    var next = safeUrl(action);
    if (!next) return;
    e.preventDefault();
    var u = new URL(next);
    var fd = new FormData(form);
    fd.forEach(function(v, k) {
      if (typeof v === 'string') u.searchParams.set(k, v);
    });
    window.parent.postMessage({ type: 'winweb-navigate', url: u.toString() }, '*');
  }, true);
})();
</script>`;

  if (/<head[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<head([^>]*)>/i, `<head$1>${baseTag}${bridgeScript}`);
  } else {
    cleaned = `<!doctype html><html><head>${baseTag}${bridgeScript}</head><body>${cleaned}</body></html>`;
  }

  return cleaned;
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/network/status', async (_req: Request, res: Response) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const startedAt = Date.now();
    try {
      const probe = await nodeHttpRequest(
        new URL('https://example.com'),
        'HEAD',
        { 'User-Agent': USER_AGENT },
        5000,
        1024,
      );
      res.json({
        online: probe.status > 0 && probe.status < 500,
        latencyMs: Date.now() - startedAt,
        gateway: 'WinWeb Virtual NAT (Server 2012 Legacy Proxy)',
        adapter: 'Realtek Virtual GbE / Wi-Fi',
        timestamp: new Date().toISOString(),
        statusCode: probe.status,
      });
    } catch {
      res.json({
        online: false,
        latencyMs: -1,
        gateway: 'WinWeb Virtual NAT (Offline)',
        adapter: 'Realtek Virtual GbE / Wi-Fi',
        timestamp: new Date().toISOString(),
        statusCode: 0,
      });
    }
  });

  app.get('/api/network/ping', async (req: Request, res: Response) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const rawHost = String(req.query.host || '').trim();
    if (!rawHost || rawHost.length > 253) {
      res.status(400).json({ error: 'Vui lòng nhập tên miền hợp lệ.' });
      return;
    }

    const candidateUrl =
      rawHost.startsWith('http://') || rawHost.startsWith('https://') ? rawHost : `https://${rawHost}`;

    const startedAt = Date.now();
    try {
      const { url, resolvedIp } = await assertSafePublicUrl(candidateUrl);
      const r = await nodeHttpRequest(url, 'HEAD', { 'User-Agent': USER_AGENT }, 6000, 1024);
      res.json({
        host: url.hostname,
        ip: resolvedIp,
        reachable: true,
        statusCode: r.status,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      res.json({
        host: rawHost,
        ip: null,
        reachable: false,
        statusCode: 0,
        latencyMs: -1,
        error: err instanceof Error ? err.message : 'Không thể kết nối.',
      });
    }
  });

  app.get('/api/browser/fetch', async (req: Request, res: Response) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    let rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'Thiếu địa chỉ URL.' });
      return;
    }
    if (!/^https?:\/\//i.test(rawUrl)) {
      rawUrl = `https://${rawUrl}`;
    }

    try {
      const { response, finalUrl, resolvedIp, latencyMs } = await safeGetWithRedirects(rawUrl);
      const contentType = (getHeaderString(response.headers, 'content-type') || 'text/plain').toLowerCase();

      const safeHeaders: Record<string, string> = {};
      for (const key of ['content-type', 'content-length', 'server', 'date', 'cache-control', 'last-modified']) {
        const val = getHeaderString(response.headers, key);
        if (val) safeHeaders[key] = val;
      }

      if (contentType.startsWith('image/')) {
        res.json({
          url: rawUrl,
          finalUrl,
          resolvedIp,
          status: response.status,
          statusText: response.statusText,
          contentType,
          kind: 'image',
          title: finalUrl.split('/').pop() || finalUrl,
          sizeBytes: response.body.byteLength,
          latencyMs,
          headers: safeHeaders,
          body: `data:${contentType.split(';')[0]};base64,${response.body.toString('base64')}`,
          rawSource: '',
        });
        return;
      }

      const text = response.body.toString('utf8');
      const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml+xml');
      const isJson = contentType.includes('application/json');

      res.json({
        url: rawUrl,
        finalUrl,
        resolvedIp,
        status: response.status,
        statusText: response.statusText,
        contentType,
        kind: isHtml ? 'html' : isJson ? 'json' : 'text',
        title: isHtml ? extractTitle(text) || new URL(finalUrl).hostname : new URL(finalUrl).hostname,
        sizeBytes: response.body.byteLength,
        latencyMs,
        headers: safeHeaders,
        body: isHtml ? prepareProxiedHtml(text, finalUrl) : text,
        rawSource: text.slice(0, 200000),
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Không thể tải trang web từ máy chủ từ xa.',
      });
    }
  });

  app.get('/api/browser/search', async (req: Request, res: Response) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const query = String(req.query.q || '').trim().slice(0, 200);
    if (!query) {
      res.status(400).json({ error: 'Thiếu từ khóa tìm kiếm.' });
      return;
    }

    const results: Array<{ title: string; url: string; snippet: string }> = [];

    try {
      const ddgUrl = new URL(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
      const r = await nodeHttpRequest(
        ddgUrl,
        'GET',
        { 'User-Agent': USER_AGENT, 'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8' },
        7000,
        1024 * 1024,
      );

      if (r.status >= 200 && r.status < 300) {
        const html = r.body.toString('utf8');
        const blockRegex =
          /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>)?/gi;
        let match: RegExpExecArray | null;
        while ((match = blockRegex.exec(html)) !== null && results.length < 10) {
          let href = decodeHtmlEntities(match[1]);
          if (href.startsWith('//')) href = `https:${href}`;
          try {
            const u = new URL(href);
            const uddg = u.searchParams.get('uddg');
            if (uddg) href = uddg;
          } catch {
            // keep href
          }
          if (!/^https?:\/\//i.test(href)) continue;
          const title = stripTags(match[2]);
          const snippet = stripTags(match[3] || match[4] || '');
          if (title) results.push({ title, url: href, snippet });
        }
        if (results.length > 0) {
          res.json({ query, source: 'DuckDuckGo', results });
          return;
        }
      }
    } catch {
      // Fallback below
    }

    try {
      const wikiUrl = new URL(
        `https://vi.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=8&utf8=1`,
      );
      const wikiRes = await nodeHttpRequest(
        wikiUrl,
        'GET',
        { 'User-Agent': 'WinWeb11Browser/1.0' },
        7000,
        512 * 1024,
      );
      if (wikiRes.status >= 200 && wikiRes.status < 300) {
        const data = JSON.parse(wikiRes.body.toString('utf8')) as {
          query?: { search?: Array<{ title: string; snippet: string }> };
        };
        const items = data.query?.search || [];
        for (const item of items) {
          results.push({
            title: item.title,
            url: `https://vi.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
            snippet: stripTags(item.snippet),
          });
        }
      }
      if (results.length > 0) {
        res.json({ query, source: 'Wikipedia tiếng Việt', results });
        return;
      }
    } catch {
      // No fallback available
    }

    res.json({
      query,
      source: 'Offline / Blocked',
      results: [],
      error: 'Không thể lấy kết quả tìm kiếm lúc này. Bạn vẫn có thể nhập trực tiếp URL website.',
    });
  });

  if (IS_PROD) {
    const distDir = process.env.WINWEB_DIST_DIR
      ? path.resolve(process.env.WINWEB_DIST_DIR)
      : path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(PORT, HOST, () => {
    const addr = server.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : PORT;
    console.log(`WinWeb 11 (Server 2012 Legacy) listening on http://${HOST}:${actualPort}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start WinWeb 11 legacy server:', err);
  process.exit(1);
});
