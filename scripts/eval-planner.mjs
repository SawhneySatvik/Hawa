import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { runPlanner } from "../lib/planner-agent.js";
import { minuteOfDay } from "../dist/constraints.js";
import { sampleAir } from "../dist/air.js";
const cases = JSON.parse(
  await readFile(new URL("../tests/fixtures/departures.json", import.meta.url)),
);
const air = sampleAir("Delhi"),
  failures = [];
for (const row of cases) {
  try {
    const answer = await runPlanner(air, row.question);
    assert.deepEqual(answer.bounds, row.expected);
    if (/finish by/.test(row.question)) {
      assert.equal(answer.clarify, true);
      assert.equal(answer.best, null);
      continue;
    }
    const eligible = air.hours.filter((h) => {
      const m = minuteOfDay(h.time);
      return (
        m >= (row.expected.earliest ?? 0) &&
        m <= (row.expected.latest ?? 1439) &&
        m !== row.expected.pickup
      );
    });
    const ordered = [...eligible].sort(
      (a, b) => a.aq - b.aq || a.time - b.time,
    );
    assert.deepEqual(answer.best, ordered[0] ?? null);
    assert.equal(answer.count, eligible.length);
  } catch {
    failures.push(row.question);
  }
}
console.log(
  JSON.stringify(
    {
      suite: "ADK departure planner",
      cases: cases.length,
      passed: cases.length - failures.length,
      failures,
    },
    null,
    2,
  ),
);
if (failures.length) process.exitCode = 1;
