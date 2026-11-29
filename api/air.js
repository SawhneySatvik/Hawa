import { cities } from "../dist/model.js";
import { reading } from "../lib/air-service.js";
import { json } from "../lib/http.js";

export default async function air(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Use GET" });
  const keys = new URL(req.url, "http://localhost").searchParams.getAll("city");
  if (keys.length !== 1 || !Object.hasOwn(cities, keys[0]))
    return json(res, 400, { error: "Choose a supported city" });
  try {
    return json(
      res,
      200,
      await reading(keys[0]),
      "public, max-age=120, s-maxage=600",
    );
  } catch {
    return json(res, 503, { error: "City estimate unavailable" });
  }
}
