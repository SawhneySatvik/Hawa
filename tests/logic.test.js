import test from "node:test";
import assert from "node:assert/strict";
import {
  actions,
  audiences,
  cities,
  communityBrief,
  household,
  level,
  options,
} from "../dist/model.js";
import {
  airStamp,
  compareHours,
  dayInIndia,
  parseAir,
  sampleAir,
  upstreamUrl,
} from "../dist/air.js";
import { loadLog, logKey, totals, validAmount } from "../dist/state.js";
import { parseSelection, validateBrief } from "../api/plan.js";

const now = Date.UTC(2026, 10, 29, 10);
const sec = now / 1000;
const profile = household({});
const brief = {
  city: "Delhi",
  aq: 218,
  question: "Groceries after pickup",
  profile,
};

test("every US AQI boundary keeps the adjoining categories distinct", () => {
  for (const [i, top] of [50, 100, 150, 200, 300].entries()) {
    assert.equal(
      level(top),
      [
        "Good",
        "Moderate",
        "Unhealthy for sensitive groups",
        "Unhealthy",
        "Very unhealthy",
      ][i],
    );
    assert.notEqual(level(top), level(top + 1));
  }
});
test("every supported household combination produces three distinct eligible, explained actions", () => {
  for (const who of options.household)
    for (const travel of options.travel)
      for (const cooking of options.cooking)
        for (const source of options.source) {
          const p = { household: who, travel, cooking, source };
          for (const aq of [0, 100, 101, 150, 151, 218, 350]) {
            const cards = actions(p, aq);
            assert.deepEqual(
              cards.map((c) => c.group),
              [0, 1, 2],
            );
            assert.equal(new Set(cards.map((c) => c.id)).size, 3);
            assert.ok(
              cards.every(
                (c) => c.title && c.instruction && c.impact && c.reason,
              ),
            );
            assert.equal(
              cards[0].id,
              {
                "Private vehicle": "combine",
                "Public transit": "transit",
                Walking: "route",
              }[travel],
            );
            assert.equal(
              cards[1].id,
              aq > 150 || (aq > 100 && who !== "Adults") ? "indoor" : "check",
            );
            if (source === "Incense or candles")
              assert.equal(cards[2].id, "incense");
          }
        }
});
test("legacy and malformed profiles repair to known values", () => {
  assert.deepEqual(household("corrupt"), profile);
  assert.deepEqual(
    household({ cooking: "Electric", household: "junk", name: "secret" }),
    { ...profile, cooking: "Electric" },
  );
});
test("all city samples are explicitly labelled and all URL parameters are application-owned", () => {
  for (const city of Object.keys(cities)) {
    const air = sampleAir(city);
    assert.match(airStamp(air, city), /Sample air data/);
    assert.equal(air.hours.length, 12);
    assert.equal(
      new URL(upstreamUrl(city)).hostname,
      "air-quality-api.open-meteo.com",
    );
  }
});
test("provider data validates recency, current fields and each hourly value", () => {
  const current = { time: sec, us_aqi: 101.3, pm2_5: 42 };
  const input = {
    current,
    hourly: {
      time: [sec - 3600, sec, sec, sec + 3600, sec + 7200, sec + 43200],
      us_aqi: [80, 102, 88, null, 0, 45],
    },
  };
  assert.deepEqual(parseAir(input, now).hours, [
    { time: sec, aq: 102 },
    { time: sec + 7200, aq: 0 },
  ]);
  assert.equal(parseAir({ current }, now).hours.length, 0);
  for (const patch of [
    { us_aqi: -1 },
    { us_aqi: null },
    { pm2_5: -2 },
    { time: sec - 7201 },
    { time: sec + 7201 },
  ])
    assert.throws(() => parseAir({ current: { ...current, ...patch } }, now));
});
test("timing comparison respects fixed departures, sparse hours, ties and the end of the range", () => {
  const hours = [
    { time: sec, aq: 140 },
    { time: sec + 7200, aq: 130 },
    { time: sec + 10800, aq: 130 },
    { time: sec + 18000, aq: 80 },
  ];
  assert.equal(compareHours(hours, sec, 0).difference, 0);
  assert.deepEqual(compareHours(hours, sec, 4), {
    start: hours[0],
    best: hours[1],
    difference: 10,
    count: 3,
  });
  assert.equal(compareHours(hours, hours[3].time, 6).count, 1);
  assert.equal(compareHours(hours, sec, 3), null);
  assert.equal(compareHours([], sec, 2), null);
});
test("city and IST calendar day isolate actions and preserve valid older log entries", () => {
  assert.equal(dayInIndia(new Date("2026-11-28T18:30:00Z")), "2026-11-29");
  assert.equal(dayInIndia(new Date("2026-11-28T18:29:59Z")), "2026-11-28");
  const day = dayInIndia(new Date(now)),
    key = (id) => logKey(day, "Delhi", id);
  const raw = {
    [key("combine")]: { group: 0, amount: 1 },
    [key("indoor")]: { group: 1, amount: 35 },
    [key("dust")]: "At home",
    [logKey(day, "Mumbai", "combine")]: { group: 0, amount: 99 },
    "2026-01-02|Delhi|steam": "At home",
    bad: 0,
  };
  const log = loadLog(raw, now);
  assert.deepEqual(totals(log, day, "Delhi"), {
    counts: [1, 1, 1],
    minutes: 35,
    trips: 1,
  });
  assert.equal(log[logKey(day, "Mumbai", "combine")].amount, 0);
  assert.equal(Object.keys(log).length, 4);
  for (const n of [-1, 0, 1.1, 241, Infinity, "30"])
    assert.equal(validAmount("indoor", n), false);
});
test("share text carries audience, source, unit and omits private settings/check-offs", () => {
  const air = sampleAir("Delhi");
  for (const audience of Object.keys(audiences)) {
    const share = communityBrief(
      "Delhi",
      "2026-11-29",
      air,
      airStamp(air, "Delhi"),
      actions(profile, air.aq),
      audience,
    );
    assert.ok(share.includes(audiences[audience]));
    assert.match(share, /Sample air data.*US AQI 218/);
    assert.doesNotMatch(
      share,
      /Family with children|Private vehicle|Done today/,
    );
  }
});
test("AI input excludes dismissed cards, strips unknown profile details, accepts older profiles", () => {
  const old = { ...profile };
  delete old.source;
  assert.equal(
    validateBrief({ ...brief, profile: { ...old, name: "DO NOT SEND" } })
      .profile.name,
    undefined,
  );
  assert.deepEqual(
    validateBrief({ ...brief, exclude: ["combine", "steam"] }).cards.map(
      (c) => c.id,
    ),
    ["indoor"],
  );
  for (const patch of [
    { city: "constructor" },
    { aq: null },
    { aq: Infinity },
    { aq: -1 },
    { question: " " },
    { question: "x".repeat(281) },
    { profile: [] },
    { exclude: ["any"] },
    { exclude: ["combine", "indoor", "steam"] },
  ])
    assert.equal(validateBrief({ ...brief, ...patch }), null);
});
test("model output must be eligible and any quoted cue must occur in the user's words", () => {
  const cards = actions(profile, 218);
  assert.deepEqual(
    parseSelection('{"id":"combine","cue":"pickup"}', cards, brief.question),
    { id: "combine", cue: "pickup" },
  );
  assert.deepEqual(
    parseSelection('{"id":"combine","cue":"invented"}', cards, brief.question),
    { id: "combine", cue: "" },
  );
  for (const invalid of ["not JSON", '{"id":"absent"}', "null"])
    assert.throws(() => parseSelection(invalid, cards, brief.question));
});
