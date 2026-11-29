import { randomBytes } from "node:crypto";
import { audiences, cities, level } from "../dist/model.js";
import { airStamp } from "../dist/air.js";
import { json, postError } from "../lib/http.js";
import {
  createBrief,
  getBrief,
  openCommunityStore,
} from "../lib/community-store.js";
import { features } from "../lib/features.js";
import { reading } from "../lib/air-service.js";

export default async function community(req, res) {
  if (!["GET", "POST"].includes(req.method))
    return json(res, 405, { error: "Use GET or POST" });
  if (req.method === "POST") {
    const invalid = postError(req);
    if (invalid) return json(res, invalid[0], { error: invalid[1] });
  }
  if (!features().sharedLinks)
    return json(res, 503, {
      code: "links_disabled",
      error: "Shared links are disabled on this deployment.",
    });
  const id = new URL(req.url, "http://localhost").searchParams.get("id");
  try {
    if (req.method === "POST" && !id) {
      const { city, audience, mode } = req.body || {};
      if (
        !Object.hasOwn(cities, city) ||
        !Object.hasOwn(audiences, audience) ||
        !["sample", "model"].includes(mode)
      )
        return json(res, 400, { error: "Invalid brief" });
      const air = await reading(city, mode);
      const body = [
        airStamp(air, city) +
          " · US AQI " +
          air.aq +
          " (" +
          level(air.aq) +
          ")",
        audiences[audience],
        "Check the latest local advisory before acting on this dated brief.",
      ].join("\n\n");
      const result = await createBrief(await openCommunityStore(), {
        city,
        audience,
        body,
      });
      return result
        ? json(res, 201, result)
        : json(res, 429, { error: "Brief limit reached for this hour." });
    }
    if (!id || !/^[\w-]{24}$/.test(id))
      return json(res, 400, { error: "Invalid link" });
    let visitor = (req.headers.cookie || "").match(
      /(?:^|;\s*)hawa_reader=([a-f0-9]{32})(?:;|$)/,
    )?.[1];
    if (
      req.method === "POST" &&
      (!visitor || req.body?.action !== "acknowledge")
    )
      return json(res, 400, { error: "Open the brief before acknowledging." });
    if (!visitor) {
      visitor = randomBytes(16).toString("hex");
      res.setHeader(
        "Set-Cookie",
        "hawa_reader=" +
          visitor +
          "; Path=/api/community; HttpOnly; SameSite=Strict; Max-Age=604800" +
          (process.env.VERCEL ? "; Secure" : ""),
      );
    }
    const entry = await getBrief(
      await openCommunityStore(),
      id,
      visitor,
      req.method === "POST",
    );
    return entry
      ? json(res, 200, entry)
      : json(res, 404, {
          error: "This link has expired or could not be found.",
        });
  } catch {
    return json(res, 503, {
      error: "Shared briefs are temporarily unavailable.",
    });
  }
}
