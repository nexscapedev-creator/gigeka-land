/* Shared server code for the guest list: validation, Supabase calls, Turnstile and the welcome email.
   Environment variables (set in Vercel):
     SUPABASE_URL                       added by the Supabase integration
     SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY   server-only key (never sent to the browser)
     RESEND_API_KEY                     optional: without it no email is sent
     MAIL_FROM                          optional, default "GigEka <hello@gigeka.lk>"
     MAIL_REPLY_TO                      optional, default "info@gigeka.lk"
     TURNSTILE_SECRET_KEY               optional: without it the bot check is skipped
     SITE_URL                           optional: default https://gigeka.lk in production, the deployment URL on previews */
import { readFileSync } from "node:fs";

const previewUrl = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production" && (process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL);
export const SITE = (process.env.SITE_URL || (previewUrl ? `https://${previewUrl}` : "https://gigeka.lk")).replace(/\/$/, "");
export const ROLES = {
  artist: "Artist", crew: "Crew", venue: "Venue", organizer: "Organizer"
};

const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
export const isCode = c => /^[a-f0-9]{8}$/.test(c);
export const cleanCode = c => String(c || "").toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 8);

/* Turn the raw form body into clean fields, or return { error } */
export function readSignup(b) {
  if (!b || typeof b !== "object") return { error: "Send the form as JSON." };
  if (b.website) return { bot: true };                         // honeypot field
  const f = {
    name: clip(b.name, 80), email: clip(b.email, 200).toLowerCase(), role: clip(b.role, 20),
    city: clip(b.city, 40), category: clip(b.category, 40), whatsapp: clip(b.whatsapp, 20),
    instagram: clip(b.instagram, 40).replace(/^@/, ""), ref: cleanCode(b.ref), updates: b.updates === true
  };
  if (!f.name) return { error: "Add your name.", field: "name" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email) || f.email.length < 5) return { error: "Check your email address.", field: "email" };
  if (!ROLES[f.role]) return { error: "Pick who you are.", field: "role" };
  if (b.consent !== true) return { error: "Tick the box so we can store your details.", field: "consent" };
  return { f };
}

/* ---------- Supabase (PostgREST RPC with the server key) ---------- */
function sbEnv() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) throw new Error("Supabase is not configured (SUPABASE_URL and a secret key are needed).");
  return { url, key };
}
async function sb(path, init = {}) {
  const { url, key } = sbEnv();
  const headers = { apikey: key, "Content-Type": "application/json", ...init.headers };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;   // legacy JWT service_role key
  const r = await fetch(`${url}/rest/v1/${path}`, { ...init, headers, signal: AbortSignal.timeout(8000) });
  const text = await r.text();
  if (!r.ok) throw new Error(`Supabase ${path} ${r.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
export const rpc = (fn, args = {}) => sb(`rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });

export async function join(f) {
  const rows = await rpc("join_guest_list", {
    p_name: f.name, p_email: f.email, p_role: f.role, p_city: f.city, p_category: f.category,
    p_whatsapp: f.whatsapp, p_instagram: f.instagram, p_ref: f.ref, p_updates: f.updates
  });
  return rows[0];
}
export async function pass(code) {
  const rows = await rpc("guest_pass", { p_code: code });
  return rows[0] || null;
}
export async function counts() {
  const rows = await rpc("guest_list_count");
  return rows[0] || { total: 0, artists: 0, organizers: 0 };
}
export const markWelcomed = code =>
  sb(`guest_list?ref_code=eq.${code}`, { method: "PATCH", body: JSON.stringify({ welcomed_at: new Date().toISOString() }), headers: { Prefer: "return=minimal" } });

/* Guests whose welcome email never went out (e.g. Resend was down or the domain wasn't verified yet) */
export const pendingWelcomes = () =>
  sb("guest_list?welcomed_at=is.null&select=email,whatsapp,consent_updates,ref_code&order=id.asc&limit=500");

/* Send the missing welcome emails. Dry run unless send is true. The Idempotency-Key in sendWelcome
   stops Resend sending the same guest twice within 24h, so a re-run straight after is safe. */
export async function catchUpWelcomes({ send = false, pause = 600, log = () => {} } = {}) {
  const rows = await pendingWelcomes(), out = { pending: rows.length, sent: 0, failed: 0 };
  for (const r of rows) {
    const g = await pass(r.ref_code);
    if (!g) continue;
    if (!send) { log(`would send: guest ${pad(g.guest_no)} (${g.ref_code})`); continue; }
    try {
      const res = await sendWelcome({ ...g, whatsapp_ok: !!(r.whatsapp && r.consent_updates) }, r.email);
      if (!res.sent) { log(`not sent: ${res.reason}`); out.failed++; break; }
      await markWelcomed(g.ref_code); out.sent++; log(`sent: guest ${pad(g.guest_no)}`);
    } catch (e) { out.failed++; log(`failed: guest ${pad(g.guest_no)}: ${e.message}`); }
    if (pause) await new Promise(t => setTimeout(t, pause));   // Resend free plan allows 2 requests a second
  }
  return out;
}

/* What the browser gets back: no email or phone */
export function publicPass(g) {
  return {
    guest_no: Number(g.guest_no), ref_code: g.ref_code, invited: Number(g.invited), total: Number(g.total),
    name: g.name, role: g.role, category: g.category || "", city: g.city || ""
  };
}
export const roleLine = (g, withCity = true) =>
  [ROLES[g.role] || "Guest", g.category, withCity ? g.city : ""].filter(Boolean).join(" · ");
export const pad = n => String(n).padStart(3, "0");

/* ---------- Cloudflare Turnstile ---------- */
export async function humanCheck(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;                                     // not set up yet: skip
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: String(token).slice(0, 2048) });
    if (ip) body.set("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(6000) });
    const d = await r.json();
    return d.success === true;
  } catch { return false; }
}

/* ---------- welcome email (Resend) ---------- */
let tpl = null;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function welcomeEmail(g, email) {
  tpl = tpl || readFileSync(new URL("./welcome.html", import.meta.url), "utf8");
  const code = g.ref_code, invite = `${SITE}/?ref=${code}`, no = pad(g.guest_no);
  const n = Number(g.invited);
  const v = {
    asset_base: `${SITE}/email/`, site_url: SITE, site_host: SITE.replace(/^https?:\/\//, ""), instagram: "gigeka.lk",
    year: String(new Date().getFullYear()), guest_no: no, name: g.name, first_name: g.name.split(/\s+/)[0], email,
    role_line: roleLine(g), ticket_url: `${SITE}/api/ticket?code=${code}`, pass_url: `${SITE}/guest-list/?pass=${code}`,
    invite_link: invite, invite_link_display: invite.replace(/^https?:\/\//, ""),
    wa_link: "https://wa.me/?text=" + encodeURIComponent(`I'm on the GigEka guest list! Sri Lanka's live scene, all in one place. Join with my link: ${invite}`),
    invited_line: n ? `${n} friend${n === 1 ? " has" : "s have"} joined with your link already.` : "Nobody has used your link yet, so be the first to share it.",
    whatsapp_hint: g.whatsapp_ok ? " and WhatsApp" : ""
  };
  // every value is escaped; URLs stay valid because & becomes &amp; inside attributes
  const html = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? esc(v[k]) : m));
  const text = [
    `You're on the GigEka guest list, ${v.first_name}!`, "",
    `Guest No. ${no} · ${v.role_line}`, "",
    `Your pass: ${v.pass_url}`,
    `Move up the list: every friend who joins with your link moves you up.`,
    `Your invite link: ${invite}`, "",
    "What happens next: we open in stages, and people higher on the list get in first. Watch your inbox.",
    "Follow along on Instagram: https://instagram.com/gigeka.lk", "",
    `GigEka · A venture by Nexscape · ${SITE}`,
    "You're getting this because you joined the guest list. Reply to this email to have your details removed."
  ].join("\n");
  return { subject: `You're on the list, ${v.first_name}. Guest No. ${no}`, html, text };
}

export async function sendWelcome(g, email) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { sent: false, reason: "no RESEND_API_KEY" };
  const m = welcomeEmail(g, email);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `welcome-${g.ref_code}` },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || "GigEka <hello@gigeka.lk>",
      reply_to: process.env.MAIL_REPLY_TO || "info@gigeka.lk",
      to: [email], subject: m.subject, html: m.html, text: m.text,
      tags: [{ name: "type", value: "welcome" }]
    })
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return { sent: true, id: (await r.json()).id };
}

/* ---------- tiny HTTP helpers for Vercel Node functions ---------- */
export function json(res, status, data, cache = "no-store") {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache);
  res.end(JSON.stringify(data));
}
export function clientIp(req) {
  return String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim();
}
export async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = ""; for await (const c of req) { raw += c; if (raw.length > 8000) throw new Error("too large"); }
  return raw ? JSON.parse(raw) : {};
}
