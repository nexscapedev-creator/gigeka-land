/* Local preview of the whole site with working /api functions and a throwaway in-memory database.
   node test/serve.mjs [port]  →  http://localhost:5190
   Emails are not sent: open /__mail to see the last welcome email. Turnstile uses Cloudflare's
   always-pass test key. */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { startBackend, sent } from "./fake-backend.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const port = Number(process.argv[2] || 5190);
await startBackend();
process.env.SITE_URL = `http://localhost:${port}`;
const handlers = {};
for (const n of ["join", "count", "pass", "ticket"]) handlers[n] = (await import(`../api/${n}.js`)).default;

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp",
  ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".json": "application/json", ".svg": "image/svg+xml" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    const api = url.pathname.match(/^\/api\/(\w+)$/);
    if (api && handlers[api[1]]) return await handlers[api[1]](req, res);
    if (url.pathname === "/__mail") {
      const m = sent.at(-1);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.end(m ? m.html : "<p>No email yet.</p>");
    }
    if (url.pathname === "/guest-list/config.js") {     // local config: API on, Turnstile test key
      res.setHeader("Content-Type", "text/javascript");
      return res.end(`window.GL_CONFIG={api:"/api",siteUrl:"http://localhost:${port}",instagram:"gigeka.lk",turnstileSiteKey:"1x00000000000000000000AA",demo:false};`);
    }
    let p = normalize(join(root, decodeURIComponent(url.pathname)));
    if (!p.startsWith(root) || /[\\/](api|test|node_modules|\.git)([\\/]|$)/.test(p.slice(root.length - 1))) { res.statusCode = 404; return res.end("not found"); }
    if ((await stat(p).catch(() => null))?.isDirectory()) {
      if (!url.pathname.endsWith("/")) { res.statusCode = 308; res.setHeader("Location", url.pathname + "/" + url.search); return res.end(); }
      p = join(p, "index.html");
    }
    const body = await readFile(p);
    res.setHeader("Content-Type", types[extname(p)] || "application/octet-stream");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.end(body);
  } catch (e) {
    if (!res.headersSent) { res.statusCode = e.code === "ENOENT" ? 404 : 500; res.end(e.code === "ENOENT" ? "not found" : String(e)); }
  }
}).listen(port, () => console.log(`GigEka local preview on http://localhost:${port}`));
