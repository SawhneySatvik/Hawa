import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sampleAir } from "../dist/air.js";
import {
  parseConstraints,
  compareConstrained,
  minuteOfDay,
} from "../dist/constraints.js";
import { runPlanner } from "../lib/planner-agent.js";
import {
  openCommunityStore,
  createBrief,
  getBrief,
} from "../lib/community-store.js";
import voice from "../api/voice.js";
const air = sampleAir("Delhi");
test("ADK carries a fixed pickup across turns and clarifies ambiguous times", async () => {
  assert.deepEqual(parseConstraints("I can pick up groceries after 4 pm."), {
    earliest: 960,
  });
  assert.deepEqual(parseConstraints("My school pickup is at 3:15."), {
    clarify: true,
  });
  const first = await runPlanner(air, "School pickup at 3 pm is fixed.");
  const second = await runPlanner(
    air,
    "I can't leave before 4 pm.",
    first.bounds,
  );
  assert.deepEqual(second.bounds, { pickup: 900, earliest: 960 });
  assert.equal(minuteOfDay(second.best.time), 960);
  assert.equal((await runPlanner(air, "Can I leave after 4?")).clarify, true);
  assert.equal(
    (await runPlanner(air, "Can I go between 6 pm and 1 pm?")).best,
    null,
  );
  assert.equal(
    (
      await runPlanner(air, "School pickup at 4 pm is fixed.", {
        earliest: 960,
        latest: 960,
      })
    ).count,
    0,
  );
});
test("Hindi digits and tomorrow's forecast stay within the selected day", () => {
  assert.deepEqual(parseConstraints("शाम ४ बजे के बाद"), { earliest: 960 });
  assert.deepEqual(parseConstraints("I can leave from 16:30"), {
    earliest: 990,
  });
  const next = { time: air.time + 86400, aq: 1 };
  assert.notEqual(
    compareConstrained({ ...air, hours: [...air.hours, next] }, {}).best.time,
    next.time,
  );
});
test("SQLite persists links, counts each reader once, and expires briefs and acknowledgements", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hawa-brief-"));
  process.env.TURSO_DATABASE_URL = "file:" + join(dir, "community.db");
  const db = await openCommunityStore(),
    now = Date.now();
  const { id, expires } = await createBrief(
    db,
    { city: "Delhi", audience: "School", body: "Example at pickup." },
    now,
  );
  assert.equal((await getBrief(db, id, "a", true, now)).acknowledgements, 1);
  const again = await Promise.all([
    getBrief(db, id, "a", true, now),
    getBrief(db, id, "b", true, now),
  ]);
  assert.equal(again[1].acknowledgements, 2);
  const { DatabaseSync } = await import("node:sqlite");
  const reopened = new DatabaseSync(join(dir, "community.db"));
  assert.equal(
    reopened
      .prepare("SELECT COUNT(*) AS n FROM acknowledgements WHERE brief_id=?")
      .get(id).n,
    2,
  );
  reopened.close();
  assert.equal(await getBrief(db, id, "c", true, expires), undefined);
  await createBrief(
    db,
    { city: "Mumbai", audience: "School", body: "Another brief" },
    expires,
  );
  assert.equal(
    (await db.execute("SELECT count(*) AS n FROM acknowledgements")).rows[0].n,
    0,
  );
  db.close();
});
test("voice endpoint validates its inputs and gives typed fallback when credentials are absent", async () => {
  const old = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    for (const [language, expected] of [
      ["hi-IN", 503],
      ["unknown", 400],
    ]) {
      const res = {
        setHeader() {},
        end(s) {
          this.body = JSON.parse(s);
        },
      };
      await voice(
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: { city: "Delhi", mode: "sample", language },
        },
        res,
      );
      assert.equal(res.statusCode, expected);
      assert.equal(res.body.token, undefined);
    }
  } finally {
    if (old !== undefined) process.env.GEMINI_API_KEY = old;
  }
});

test("the same departure constraint works in seven writing systems and handles a negated until", async () => {
  for (const q of [
    "I cannot leave until 4 pm",
    "शाम ४ बजे के बाद",
    "বিকেল ৪টার পরে",
    "संध्याकाळी ४ नंतर",
    "மாலை ௪ மணிக்குப் பிறகு",
    "సాయంత్రం ౪ గంటల తర్వాత",
    "સાંજે ૪ વાગ્યા પછી",
  ]) {
    const result = await runPlanner(air, q);
    assert.equal(result.bounds.earliest, 960, q);
    assert.equal(minuteOfDay(result.best.time), 960, q);
  }
  const deadline = await runPlanner(air, "I need to finish by 4 pm.");
  assert.equal(deadline.clarify, true);
  assert.equal(deadline.best, null);
});
test("Google SDK token request locks model, provenance, both captions and a single use", async (t) => {
  const old = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-fixture";
  let posted;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.match(
      String(url),
      /generativelanguage.googleapis.com\/v1beta\/auth_tokens/,
    );
    posted = JSON.parse(init.body);
    return Response.json({ name: "auth_tokens/short-lived" });
  });
  try {
    const res = {
      setHeader() {},
      end(s) {
        this.body = JSON.parse(s);
      },
    };
    await voice(
      {
        method: "POST",
        socket: { remoteAddress: "127.0.0.1" },
        headers: { "content-type": "application/json" },
        body: { city: "Delhi", mode: "sample", language: "hi-IN" },
      },
      res,
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.token, "auth_tokens/short-lived");
    assert.equal(posted.uses, 1);
    const constraints = JSON.stringify(posted);
    for (const part of [
      "gemini-3.8-live",
      "inputAudioTranscription",
      "outputAudioTranscription",
      "Hindi",
      "Sample air data",
    ])
      assert.ok(constraints.includes(part), part);
    assert.ok(!JSON.stringify(res.body).includes("test-fixture"));
  } finally {
    if (old === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = old;
  }
});
