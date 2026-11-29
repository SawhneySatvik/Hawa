import { categories, cities, household } from "./model.js";
import { dayInIndia } from "./air.js";

export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("hawa." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function write(key, value) {
  try {
    localStorage.setItem("hawa." + key, JSON.stringify(value));
  } catch {
    /* Private browsing can disable storage. */
  }
}
export function loadSettings() {
  const city = read("city", "Delhi");
  return {
    city:
      typeof city === "string" && Object.hasOwn(cities, city) ? city : "Delhi",
    profile: household(read("profile", {})),
  };
}
export const logKey = (day, city, id) => [day, city, id].join("|");
export function loadLog(raw, now = Date.now()) {
  const clean = {};
  const oldest = dayInIndia(new Date(now - 6 * 86400000));
  const today = dayInIndia(new Date(now));
  for (const [key, data] of Object.entries(
    raw && typeof raw === "object" ? raw : {},
  )) {
    const [day, city, id, extra] = key.split("|");
    if (
      extra !== undefined ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      day < oldest ||
      day > today ||
      !Object.hasOwn(cities, city) ||
      ![
        "combine",
        "route",
        "transit",
        "indoor",
        "check",
        "steam",
        "dust",
        "incense",
      ].includes(id)
    )
      continue;
    const group =
      typeof data === "string" ? categories.indexOf(data) : data?.group;
    if (![0, 1, 2].includes(group)) continue;
    const amount = data?.amount;
    clean[key] = { group, amount: validAmount(id, amount) ? amount : 0 };
  }
  return clean;
}
export function validAmount(id, value) {
  return (
    Number.isInteger(value) &&
    value > 0 &&
    ((id === "combine" && value === 1) || (id === "indoor" && value <= 240))
  );
}
export function totals(log, day, city) {
  const counts = [0, 0, 0];
  let minutes = 0,
    trips = 0;
  for (const [key, entry] of Object.entries(log)) {
    const [d, c, id] = key.split("|");
    if (d !== day || c !== city) continue;
    counts[entry.group]++;
    if (id === "indoor") minutes += entry.amount;
    if (id === "combine") trips += entry.amount;
  }
  return { counts, minutes, trips };
}
