// server.ts
import dns from "node:dns/promises";
import net from "node:net";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import dotenv from "dotenv";
dotenv.config();
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var PORT = Number(process.env.PORT) || 3e3;
var HOST = process.env.WINWEB_HOST || "0.0.0.0";
var IS_PROD = process.env.NODE_ENV === "production";
var MAX_RESPONSE_BYTES = 3 * 1024 * 1024;
var FETCH_TIMEOUT_MS = 1e4;
var MAX_REDIRECTS = 5;
var USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 Edg/128.0.0.0";
function isPrivateOrReservedIp(ip) {
  const normalized = ip.toLowerCase().trim();
  if (normalized.startsWith("::ffff:")) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) {
      return isPrivateOrReservedIp(v4);
    }
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map(Number);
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
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) {
      return true;
    }
    if (normalized.startsWith("ff")) return true;
    return false;
  }
  return true;
}
async function assertSafePublicUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("URL kh\xF4ng h\u1EE3p l\u1EC7.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Ch\u1EC9 h\u1ED7 tr\u1EE3 giao th\u1EE9c HTTP v\xE0 HTTPS.");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!hostname || hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    throw new Error("Kh\xF4ng cho ph\xE9p truy c\u1EADp \u0111\u1ECBa ch\u1EC9 n\u1ED9i b\u1ED9 ho\u1EB7c localhost.");
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error("\u0110\u1ECBa ch\u1EC9 IP n\u1ED9i b\u1ED9 ho\u1EB7c b\u1ECB h\u1EA1n ch\u1EBF kh\xF4ng \u0111\u01B0\u1EE3c ph\xE9p truy c\u1EADp.");
    }
    return { url: parsed, resolvedIp: hostname };
  }
  let records;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error(`Kh\xF4ng th\u1EC3 ph\xE2n gi\u1EA3i t\xEAn mi\u1EC1n "${hostname}".`);
  }
  if (!records.length) {
    throw new Error(`Kh\xF4ng t\xECm th\u1EA5y b\u1EA3n ghi DNS cho "${hostname}".`);
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error("T\xEAn mi\u1EC1n tr\u1ECF \u0111\u1EBFn \u0111\u1ECBa ch\u1EC9 m\u1EA1ng n\u1ED9i b\u1ED9 b\u1ECB ch\u1EB7n v\xEC l\xFD do b\u1EA3o m\u1EADt.");
    }
  }
  return { url: parsed, resolvedIp: records[0].address };
}
async function safeFetchWithRedirects(startUrl) {
  let currentUrl = startUrl;
  let lastIp = "";
  const startedAt = Date.now();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const check = await assertSafePublicUrl(currentUrl);
    lastIp = check.resolvedIp;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(check.url.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.9,image/*;q=0.8,*/*;q=0.7",
          "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7"
        }
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          return {
            response,
            finalUrl: check.url.toString(),
            resolvedIp: lastIp,
            latencyMs: Date.now() - startedAt
          };
        }
        if (hop === MAX_REDIRECTS) {
          throw new Error("Qu\xE1 nhi\u1EC1u chuy\u1EC3n h\u01B0\u1EDBng (redirect loop).");
        }
        currentUrl = new URL(location, check.url).toString();
        continue;
      }
      return {
        response,
        finalUrl: check.url.toString(),
        resolvedIp: lastIp,
        latencyMs: Date.now() - startedAt
      };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Kh\xF4ng th\u1EC3 t\u1EA3i trang web.");
}
async function readBodyLimited(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) {
    const buf = await response.arrayBuffer();
    return new Uint8Array(buf.slice(0, maxBytes));
  }
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      if (total + value.byteLength > maxBytes) {
        const remaining = maxBytes - total;
        if (remaining > 0) {
          chunks.push(value.subarray(0, remaining));
          total += remaining;
        }
        await reader.cancel().catch(() => {
        });
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
function decodeHtmlEntities(input) {
  return input.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code))).replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}
function stripTags(input) {
  return decodeHtmlEntities(input.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}
function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return "";
  return stripTags(match[1]).slice(0, 120);
}
function escapeAttr(val) {
  return val.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function prepareProxiedHtml(html, baseUrl) {
  let cleaned = html.replace(/<meta[^>]+http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, "").replace(/<meta[^>]+http-equiv\s*=\s*["']?x-frame-options["']?[^>]*>/gi, "");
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
  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));
  app.get("/api/network/status", async (_req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    const startedAt = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5e3);
      const probe = await fetch("https://example.com", {
        method: "HEAD",
        signal: controller.signal,
        headers: { "User-Agent": USER_AGENT }
      });
      clearTimeout(timer);
      res.json({
        online: probe.ok || probe.status < 500,
        latencyMs: Date.now() - startedAt,
        gateway: "WinWeb Virtual NAT (HTTPS Proxy)",
        adapter: "Realtek Virtual GbE / Wi-Fi 6E",
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        statusCode: probe.status
      });
    } catch {
      res.json({
        online: false,
        latencyMs: -1,
        gateway: "WinWeb Virtual NAT (Offline)",
        adapter: "Realtek Virtual GbE / Wi-Fi 6E",
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        statusCode: 0
      });
    }
  });
  app.get("/api/network/ping", async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    const rawHost = String(req.query.host || "").trim();
    if (!rawHost || rawHost.length > 253) {
      res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp t\xEAn mi\u1EC1n h\u1EE3p l\u1EC7." });
      return;
    }
    const candidateUrl = rawHost.startsWith("http://") || rawHost.startsWith("https://") ? rawHost : `https://${rawHost}`;
    const startedAt = Date.now();
    try {
      const { url, resolvedIp } = await assertSafePublicUrl(candidateUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6e3);
      const r = await fetch(url.toString(), {
        method: "HEAD",
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": USER_AGENT }
      });
      clearTimeout(timer);
      res.json({
        host: url.hostname,
        ip: resolvedIp,
        reachable: true,
        statusCode: r.status,
        latencyMs: Date.now() - startedAt
      });
    } catch (err) {
      res.json({
        host: rawHost,
        ip: null,
        reachable: false,
        statusCode: 0,
        latencyMs: -1,
        error: err instanceof Error ? err.message : "Kh\xF4ng th\u1EC3 k\u1EBFt n\u1ED1i."
      });
    }
  });
  app.get("/api/browser/fetch", async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    let rawUrl = String(req.query.url || "").trim();
    if (!rawUrl) {
      res.status(400).json({ error: "Thi\u1EBFu \u0111\u1ECBa ch\u1EC9 URL." });
      return;
    }
    if (!/^https?:\/\//i.test(rawUrl)) {
      rawUrl = `https://${rawUrl}`;
    }
    try {
      const { response, finalUrl, resolvedIp, latencyMs } = await safeFetchWithRedirects(rawUrl);
      const contentType = (response.headers.get("content-type") || "text/plain").toLowerCase();
      const bytes = await readBodyLimited(response, MAX_RESPONSE_BYTES);
      const safeHeaders = {};
      for (const key of ["content-type", "content-length", "server", "date", "cache-control", "content-encoding", "last-modified"]) {
        const val = response.headers.get(key);
        if (val) safeHeaders[key] = val;
      }
      if (contentType.startsWith("image/")) {
        const base64 = Buffer.from(bytes).toString("base64");
        res.json({
          url: rawUrl,
          finalUrl,
          resolvedIp,
          status: response.status,
          statusText: response.statusText,
          contentType,
          kind: "image",
          title: finalUrl.split("/").pop() || finalUrl,
          sizeBytes: bytes.byteLength,
          latencyMs,
          headers: safeHeaders,
          body: `data:${contentType.split(";")[0]};base64,${base64}`,
          rawSource: ""
        });
        return;
      }
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      const isHtml = contentType.includes("text/html") || contentType.includes("application/xhtml+xml");
      const isJson = contentType.includes("application/json");
      res.json({
        url: rawUrl,
        finalUrl,
        resolvedIp,
        status: response.status,
        statusText: response.statusText,
        contentType,
        kind: isHtml ? "html" : isJson ? "json" : "text",
        title: isHtml ? extractTitle(text) || new URL(finalUrl).hostname : new URL(finalUrl).hostname,
        sizeBytes: bytes.byteLength,
        latencyMs,
        headers: safeHeaders,
        body: isHtml ? prepareProxiedHtml(text, finalUrl) : text,
        rawSource: text.slice(0, 2e5)
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Kh\xF4ng th\u1EC3 t\u1EA3i trang web t\u1EEB m\xE1y ch\u1EE7 t\u1EEB xa."
      });
    }
  });
  app.get("/api/browser/search", async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    const query = String(req.query.q || "").trim().slice(0, 200);
    if (!query) {
      res.status(400).json({ error: "Thi\u1EBFu t\u1EEB kh\xF3a t\xECm ki\u1EBFm." });
      return;
    }
    const results = [];
    try {
      const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7e3);
      const r = await fetch(ddgUrl, {
        headers: { "User-Agent": USER_AGENT, "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8" },
        signal: controller.signal
      });
      clearTimeout(timer);
      if (r.ok) {
        const html = await r.text();
        const blockRegex = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>)?/gi;
        let match;
        while ((match = blockRegex.exec(html)) !== null && results.length < 10) {
          let href = decodeHtmlEntities(match[1]);
          if (href.startsWith("//")) href = `https:${href}`;
          try {
            const u = new URL(href);
            const uddg = u.searchParams.get("uddg");
            if (uddg) href = uddg;
          } catch {
          }
          if (!/^https?:\/\//i.test(href)) continue;
          const title = stripTags(match[2]);
          const snippet = stripTags(match[3] || match[4] || "");
          if (title) {
            results.push({ title, url: href, snippet });
          }
        }
        if (results.length > 0) {
          res.json({ query, source: "DuckDuckGo", results });
          return;
        }
      }
    } catch {
    }
    try {
      const wikiRes = await fetch(
        `https://vi.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=8&utf8=1`,
        { headers: { "User-Agent": "WinWeb11Browser/1.0" } }
      );
      if (wikiRes.ok) {
        const data = await wikiRes.json();
        const items = data.query?.search || [];
        for (const item of items) {
          results.push({
            title: item.title,
            url: `https://vi.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`,
            snippet: stripTags(item.snippet)
          });
        }
      }
      if (results.length > 0) {
        res.json({ query, source: "Wikipedia ti\u1EBFng Vi\u1EC7t", results });
        return;
      }
    } catch {
    }
    res.json({
      query,
      source: "Offline / Blocked",
      results: [],
      error: "Kh\xF4ng th\u1EC3 l\u1EA5y k\u1EBFt qu\u1EA3 t\xECm ki\u1EBFm l\xFAc n\xE0y. B\u1EA1n v\u1EABn c\xF3 th\u1EC3 nh\u1EADp tr\u1EF1c ti\u1EBFp URL website."
    });
  });
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = process.env.WINWEB_DIST_DIR ? path.resolve(process.env.WINWEB_DIST_DIR) : path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }
  const server = app.listen(PORT, HOST, () => {
    const addr = server.address();
    const actualPort = typeof addr === "object" && addr ? addr.port : PORT;
    console.log(`WinWeb 11 server listening on http://${HOST}:${actualPort}`);
  });
}
createServer().catch((err) => {
  console.error("Failed to start WinWeb 11 server:", err);
  process.exit(1);
});
