/* GET /api/pass?code=xxxxxxxx: a returning guest's pass (from the link in their welcome email). */
import { pass, publicPass, cleanCode, isCode, json } from "./_lib/guest.js";

export default async function handler(req, res) {
  const code = cleanCode(new URL(req.url, "http://x").searchParams.get("code"));
  if (!isCode(code)) return json(res, 400, { error: "That pass link looks broken." });
  try {
    const g = await pass(code);
    if (!g) return json(res, 404, { error: "We couldn't find that pass." });
    return json(res, 200, publicPass(g), "private, no-store");
  } catch (e) {
    console.error("pass failed", e);
    return json(res, 500, { error: "Couldn't load your pass just now." });
  }
}
