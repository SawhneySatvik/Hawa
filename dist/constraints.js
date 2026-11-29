import { dayInIndia, hourLabel } from "./air.js";
import { level } from "./model.js";

const digits = [
  "०१२३४५६७८९",
  "০১২৩৪৫৬৭৮৯",
  "૦૧૨૩૪૫૬૭૮૯",
  "௦௧௨௩௪௫௬௭௮௯",
  "౦౧౨౩౪౫౬౭౮౯",
];
const afterTime = /के बाद|नंतर|পরে|પછી|பிறகு|பின்|తర్వాత|తరువాత/;
const beforeTime = /से पहले|पर्यंत|আগে|মধ্যে|પહેલાં|સુધી|முன்|முன்பு|వరకు|ముందు|तक/;
const evening =
  /शाम|दोपहर|संध्याकाळ|दुपारी|বিকেল|সন্ধ্যা|দুপুর|સાંજ|બપોર|மாலை|பிற்பகல்|సాయంత్రం|మధ్యాహ్నం/;
const morning = /सुबह|सकाळ|সকাল|સવાર|காலை|ఉదయం/;
const pickupWords =
  /pickup|pick.up|collect my child|पिकअप|পিকআপ|પિકઅપ|பிக்கப்|పికప్/;
export function timedRequest(q) {
  return (
    /leave|depart|after|before|pick.up|pickup|collect|errand|market|grocer|between|earlier|latest|until|finish|arrive|return|\bgo\b/i.test(
      q,
    ) ||
    afterTime.test(q) ||
    beforeTime.test(q) ||
    pickupWords.test(q)
  );
}
export function parseConstraints(question) {
  let text = question.toLowerCase().replace(/[’‘]/g, "'");
  for (const alphabet of digits)
    text = text.replace(new RegExp("[" + alphabet + "]", "g"), (c) =>
      String(alphabet.indexOf(c)),
    );
  if (/tomorrow|yesterday|next week/.test(text)) return { clarify: true };
  const matches = [
    ...text.matchAll(
      /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?![\d:])/gi,
    ),
  ];
  const result = {};
  let previousEnd = 0;
  for (const [i, match] of matches.entries()) {
    const before = text.slice(previousEnd, match.index).trim();
    const after = text.slice(match.index + match[0].length).trim();
    const hour = Number(match[1]),
      minute = Number(match[2] || 0);
    const period =
      match[3]?.[0] ||
      (evening.test(before) ? "p" : morning.test(before) ? "a" : "");
    if (
      minute > 59 ||
      hour > 23 ||
      (period && (hour < 1 || hour > 12)) ||
      (!period && hour <= 12 && (!match[2] || match[1].length === 1))
    )
      return { clarify: true };
    const time =
      (period ? (hour % 12) + (period === "p" ? 12 : 0) : hour) * 60 + minute;
    let key;
    if (
      (pickupWords.test(before) &&
        !/pick.?up (?:the |some )?(?:groceries|parcels?|shopping|food)/.test(
          before,
        )) ||
      /^school pickup/.test(after)
    )
      key = "pickup";
    else if (
      /(?:cannot|can't|not|unable to) (?:leave |go |depart )?(?:before|until)|no earlier than|at or after|after|from|between/.test(
        before,
      ) ||
      afterTime.test(after.split(/[,;]/)[0])
    )
      key = "earliest";
    else if (
      /until|by|latest|before|no later than/.test(before) ||
      (i && /and|to/.test(before) && "earliest" in result) ||
      beforeTime.test(after.split(/[,;]/)[0])
    )
      key = "latest";
    else if (/\b(?:leave|depart|go)\s+at$/.test(before)) {
      result.earliest = time;
      key = "latest";
    } else return { clarify: true };
    if (key in result && result[key] !== time) return { clarify: true };
    result[key] = time;
    previousEnd = match.index + match[0].length;
  }
  return result;
}
export const minuteOfDay = (t) => Math.floor((t + 19800) / 60) % 1440;
export function matchesPickup(time, pickup) {
  if (!pickup) return false;
  const [hour, minute] = pickup.split(":").map(Number);
  return minuteOfDay(time) === hour * 60 + minute;
}
export const clockValue = (m) =>
  [Math.floor(m / 60), m % 60].map((x) => String(x).padStart(2, "0")).join(":");
export function compareConstrained(air, bounds) {
  const { earliest = 0, latest = 1439, pickup } = bounds;
  const day = dayInIndia(new Date(air.time * 1000));
  const candidates = air.hours.filter((row) => {
    const at = minuteOfDay(row.time);
    return (
      dayInIndia(new Date(row.time * 1000)) === day &&
      at >= earliest &&
      at <= latest &&
      at !== pickup
    );
  });
  const best = candidates.reduce(
    (best, row) => (!best || row.aq < best.aq ? row : best),
    null,
  );
  const fixed =
    pickup == null
      ? ""
      : " School pickup stays fixed at " + clockValue(pickup) + " IST.";
  const source =
    air.mode === "sample" ? "Winter example" : "CAMS city forecast";
  const text = best
    ? "Of the " +
      candidates.length +
      " available departure " +
      (candidates.length === 1 ? "hour" : "hours") +
      ", " +
      hourLabel(best.time) +
      " has the lowest estimate at US AQI " +
      best.aq +
      " (" +
      level(best.aq) +
      ")."
    : "There is no available forecast hour within those limits for this day. Change the time window or check a later forecast.";
  return {
    best,
    count: candidates.length,
    bounds,
    text:
      source +
      " · " +
      text +
      fixed +
      " Allow enough travel time for fixed commitments.",
  };
}
