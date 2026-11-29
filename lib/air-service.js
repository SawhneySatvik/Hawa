import { parseAir, upstreamUrl, sampleAir } from "../dist/air.js";
import { cacheClient } from "./cache.js";
export async function reading(city, mode = "model") {
  if (mode === "sample") return sampleAir(city);
  const cache = await cacheClient(),
    key = "hawa:air:v1:" + city;
  try {
    const hit = JSON.parse((await cache?.get(key)) || "null");
    if (
      hit?.mode === "model" &&
      Date.now() / 1000 - hit.time < 7200 &&
      Array.isArray(hit.hours)
    )
      return hit;
  } catch {}
  const response = await fetch(upstreamUrl(city), {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error("City estimate unavailable");
  const value = parseAir(await response.json());
  if (cache)
    await cache
      .set(key, JSON.stringify(value), {
        expiration: { type: "EX", value: 600 },
      })
      .catch(() => {});
  return value;
}
