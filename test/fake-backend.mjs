/* Test double for the guest list's outside services.
   - Supabase: the real guest_list.sql runs in PGlite (Postgres in WASM); RPC and PATCH calls
     are executed as the service_role, just like PostgREST does with the secret key.
   - Resend and Turnstile: requests are captured and answered locally.
   Nothing leaves the machine. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

export const SUPABASE_URL = "http://supabase.test";
export const sent = [];                       // captured Resend payloads

export async function startBackend() {
  const db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
                 grant usage on schema public to anon, authenticated, service_role;`);
  await db.exec(readFileSync(new URL("../guest-list/supabase/guest_list.sql", import.meta.url), "utf8"));
  await db.exec(`grant all on public.guest_list to service_role;`);

  process.env.SUPABASE_URL = SUPABASE_URL;
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  process.env.RESEND_API_KEY = "re_test";
  process.env.TURNSTILE_SECRET_KEY = "ts_test";
  process.env.SITE_URL = "https://gigeka.lk";

  const realFetch = globalThis.fetch;
  async function asRole(role, fn) {
    return db.transaction(async tx => { await tx.exec(`set local role ${role}`); return fn(tx); });
  }
  const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    if (url.origin === SUPABASE_URL) {
      if (init.headers?.apikey !== "sb_secret_test") return reply(401, { message: "bad key" });
      const role = init.headers?.["x-test-role"] || "service_role";
      const m = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
      try {
        if (m) {
          const args = JSON.parse(init.body || "{}"), keys = Object.keys(args);
          const sql = `select * from public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
          const r = await asRole(role, tx => tx.query(sql, keys.map(k => args[k])));
          return reply(200, r.rows.map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v]))));
        }
        if (url.pathname === "/rest/v1/guest_list" && (init.method || "GET") === "GET") {   // only the pending-welcome query
          const r = await asRole(role, tx => tx.query("select email, whatsapp, consent_updates, ref_code from public.guest_list where welcomed_at is null order by id"));
          return reply(200, r.rows);
        }
        if (url.pathname === "/rest/v1/guest_list" && init.method === "PATCH") {
          const code = url.searchParams.get("ref_code").replace(/^eq\./, ""), body = JSON.parse(init.body);
          await asRole(role, tx => tx.query("update public.guest_list set welcomed_at = $1 where ref_code = $2", [body.welcomed_at, code]));
          return reply(204);
        }
      } catch (e) { return reply(400, { message: e.message, code: e.code }); }
      return reply(404, { message: "no route" });
    }
    if (url.host === "api.resend.com") { const b = JSON.parse(init.body);
      if (b.to[0].startsWith("bounce")) return reply(500, { message: "test failure" }); sent.push({ ...b, headers: init.headers }); return reply(200, { id: "email_" + sent.length }); }
    if (url.host === "challenges.cloudflare.com") {
      const tok = new URLSearchParams(init.body.toString()).get("response");
      return reply(200, { success: tok === "ok-token" || tok?.startsWith("XXXX.DUMMY") });
    }
    return realFetch(input, init);
  };
  return db;
}

/* call a Vercel-style handler with a fake req/res */
export async function call(handler, { method = "GET", url = "/", body, headers = {} } = {}) {
  const { Readable } = await import("node:stream");
  const req = Readable.from(body === undefined ? [] : [typeof body === "string" ? body : JSON.stringify(body)]);
  Object.assign(req, { method, url, headers: { "x-real-ip": "203.0.113.9", ...headers } });
  const res = { statusCode: 200, headers: {}, chunks: [],
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { if (b) this.chunks.push(Buffer.from(b)); this.done = true; } };
  await handler(req, res);
  const buf = Buffer.concat(res.chunks);
  const ct = res.headers["content-type"] || "";
  return { status: res.statusCode, headers: res.headers, body: ct.includes("json") ? JSON.parse(buf.toString() || "null") : buf };
}
