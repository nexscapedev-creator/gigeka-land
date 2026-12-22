/* GET /api/ticket?code=xxxxxxxx: the guest's personal ticket as a PNG (shown in the welcome email). */
import { pass, roleLine, pad, cleanCode, isCode, json } from "./_lib/guest.js";
import { drawTicket } from "./_lib/ticket-draw.js";

export default async function handler(req, res) {
  const code = cleanCode(new URL(req.url, "http://x").searchParams.get("code"));
  if (!isCode(code)) return json(res, 400, { error: "Bad code." });
  try {
    const g = await pass(code);
    if (!g) return json(res, 404, { error: "Not found." });
    const png = await drawTicket({ no: pad(g.guest_no), name: g.name, role: roleLine(g), code: g.ref_code });
    res.statusCode = 200;
    res.setHeader("Content-Type", "image/png");
    // the ticket never changes once issued, so email clients and the CDN can keep it
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=31536000, immutable");
    res.end(png);
  } catch (e) {
    console.error("ticket failed", e);
    return json(res, 500, { error: "Couldn't draw the ticket." });
  }
}
