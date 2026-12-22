/* GET /api/count: how many people are on the list (no personal data). Cached at the edge for a minute. */
import { counts, json } from "./_lib/guest.js";

export default async function handler(req, res) {
  try {
    const c = await counts();
    return json(res, 200, { total: Number(c.total), artists: Number(c.artists), organizers: Number(c.organizers) },
      "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  } catch (e) {
    console.error("count failed", e);
    return json(res, 503, { error: "Count unavailable." });
  }
}
