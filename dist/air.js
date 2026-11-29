import { cities } from "./model.js";

const hour = 3600;
const clock = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
});
const stamp = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});
export const hourLabel = (t) => clock.format(t * 1000);
export const dateLabel = (t) => stamp.format(t * 1000) + " IST";
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const dayInIndia = (at = new Date()) => dayFormat.format(at);

export function sampleAir(city) {
  const { aq, pm } = cities[city];
  // All examples start at 08:00 IST. Dates are never shown as observed sample dates.
  const base = Date.UTC(2026, 0, 1, 2, 30) / 1000;
  const deltas = [0, 9, 13, 4, -12, -26, -38, -41, -34, -19, 2, 15];
  return {
    aq,
    pm,
    time: base,
    mode: "sample",
    hours: deltas.map((d, i) => ({
      time: base + i * hour,
      aq: Math.max(1, aq + d),
    })),
  };
}

const validAq = (n) => Number.isFinite(n) && n >= 0 && n <= 2000;
export function parseAir(data, now = Date.now()) {
  const c = data?.current;
  if (
    !validAq(c?.us_aqi) ||
    !Number.isFinite(c.pm2_5) ||
    c.pm2_5 < 0 ||
    !Number.isInteger(c.time) ||
    Math.abs(c.time - now / 1000) > 2 * hour
  )
    throw Error("Invalid or stale city estimate");
  const h = data.hourly;
  const hours = [];
  if (Array.isArray(h?.time) && Array.isArray(h.us_aqi)) {
    for (const [i, t] of h.time.entries()) {
      if (
        Number.isInteger(t) &&
        t >= c.time &&
        t < c.time + 12 * hour &&
        validAq(h.us_aqi[i]) &&
        (!hours.length || t > hours.at(-1).time)
      )
        hours.push({ time: t, aq: Math.round(h.us_aqi[i]) });
    }
  }
  return {
    aq: Math.round(c.us_aqi),
    pm: c.pm2_5,
    time: c.time,
    hours,
    mode: "model",
  };
}
export function airStamp(air, city) {
  return air.mode === "sample"
    ? "Sample air data · " + city
    : "CAMS via Open-Meteo · " + dateLabel(air.time);
}

// Only compare published hours the household can actually use, including the original hour.
export function compareHours(hours, planned, flex) {
  const start = hours.find((h) => h.time === planned);
  if (!start || ![0, 2, 4, 6].includes(flex)) return null;
  const candidates = hours.filter(
    (h) => h.time >= planned && h.time <= planned + flex * hour,
  );
  const best = candidates.reduce(
    (lowest, h) => (h.aq < lowest.aq ? h : lowest),
    start,
  );
  return {
    start,
    best,
    difference: start.aq - best.aq,
    count: candidates.length,
  };
}

export function upstreamUrl(city) {
  const { lat, lon } = cities[city];
  const query = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "us_aqi,pm2_5",
    hourly: "us_aqi",
    forecast_days: 2,
    timezone: "Asia/Kolkata",
    timeformat: "unixtime",
  });
  return "https://air-quality-api.open-meteo.com/v1/air-quality?" + query;
}

export async function fetchedAir(city, signal) {
  try {
    const cached = await fetch("/api/air?city=" + encodeURIComponent(city), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(9500)]),
    });
    if (cached.ok) {
      const data = await cached.json();
      if (
        data.mode === "model" &&
        Number.isInteger(data.time) &&
        Math.abs(Date.now() / 1000 - data.time) <= 7200
      )
        return data;
    }
  } catch (err) {
    if (signal.aborted) throw err;
  }
  // Some shared hosting IPs exhaust the public feed's quota. Request the same city from the browser in that case.
  const result = await fetch(upstreamUrl(city), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!result.ok) throw Error("Air service unavailable");
  return parseAir(await result.json());
}
