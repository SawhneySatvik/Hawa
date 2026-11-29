import { cities } from "../dist/model.js";
import { parseAir, upstreamUrl } from "../dist/air.js";
import { json } from "../lib/http.js";

export default async function air(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Use GET" });
  const keys = new URL(req.url, "http://localhost").searchParams.getAll("city");
  if (keys.length !== 1 || !Object.hasOwn(cities, keys[0]))
    return json(res, 400, { error: "Choose a supported city" });
  try {
    const r = await fetch(upstreamUrl(keys[0]), {
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw Error();
    const reading = parseAir(await r.json());
    return json(res, 200, reading, "public, max-age=120, s-maxage=600");
  } catch {
    return json(res, 503, { error: "City estimate unavailable" });
  }
}
