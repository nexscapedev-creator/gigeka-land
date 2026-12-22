/* POST /api/join: add someone to the guest list, send the welcome email the first time. */
import { readSignup, humanCheck, join, publicPass, sendWelcome, markWelcomed, json, readJson, clientIp } from "./_lib/guest.js";

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return json(res, 405, { error: "Use POST." }); }
  let body;
  try { body = await readJson(req); } catch { return json(res, 400, { error: "Send the form as JSON." }); }

  const s = readSignup(body);
  if (s.bot) return json(res, 200, { ok: true });                   // quietly ignore bots
  if (s.error) return json(res, 400, { error: s.error, field: s.field });

  if (!(await humanCheck(body.turnstile, clientIp(req))))
    return json(res, 403, { error: "We couldn't check you're human. Reload the page and try again.", field: "turnstile" });

  let g;
  try { g = await join(s.f); }
  catch (e) { console.error("join failed", e); return json(res, 500, { error: "Couldn't add you just now. Try again in a minute." }); }

  let email = "skipped";
  if (g.is_new) {
    try {
      const r = await sendWelcome({ ...g, whatsapp_ok: !!(s.f.whatsapp && s.f.updates) }, s.f.email);
      email = r.sent ? "sent" : r.reason;
      if (r.sent) await markWelcomed(g.ref_code).catch(e => console.error("markWelcomed failed", e));
    } catch (e) { email = "failed"; console.error("welcome email failed", e); }
  }
  console.log(JSON.stringify({ event: "join", is_new: g.is_new, guest_no: Number(g.guest_no), email }));
  return json(res, 200, { ok: true, is_new: g.is_new, email_sent: email === "sent", ...publicPass(g) });
}
