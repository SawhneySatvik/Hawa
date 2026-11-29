import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { server } from "../server.js";
import { household } from "../dist/model.js";
import air from "../api/air.js";
import plan from "../api/plan.js";

let base, app;
before(async () => {
  app = server();
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + app.address().port;
});
after(async () => {
  await new Promise((r) => app.close(r));
});
const post = (body, headers = {}) =>
  fetch(base + "/api/plan", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
test("HTTP shell, source modules, MIME and security headers work through the normal entry point", async () => {
  const r = await fetch(base);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Open planner/);
  const planner = await fetch(base + "/planner.html");
  assert.equal(planner.status, 200);
  assert.match(await planner.text(), /When could you go/);
  assert.match(r.headers.get("content-security-policy"), /object-src 'none'/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  for (const path of [
    "/api/air?city=Elsewhere",
    "/api/air?city=Delhi&city=Mumbai",
  ])
    assert.equal((await fetch(base + path)).status, 400);
  assert.equal(
    (await fetch(base + "/model.js")).headers.get("content-type"),
    "text/javascript; charset=utf-8",
  );
  assert.equal((await fetch(base + "/package.json")).status, 404);
  assert.equal((await fetch(base + "/api/plan")).status, 405);
});
test("public planning API rejects invalid origins, type, byte size, JSON and schema before inference", async () => {
  for (const [body, headers, code] of [
    ["{}", { origin: "https://elsewhere.example" }, 403],
    ["{}", { "content-type": "text/plain" }, 415],
    ["x".repeat(4097), {}, 413],
    ["{", {}, 400],
    ["null", {}, 400],
  ])
    assert.equal((await post(body, headers)).status, code);
});
function capture() {
  return {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(body) {
      this.data = JSON.parse(body);
    },
  };
}
test("air service returns a cacheable normalised estimate and no-store during an outage", async (t) => {
  const now = Math.floor(Date.now() / 1000);
  const fake = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ current: { time: now, us_aqi: 123, pm2_5: 47 } }),
  );
  const req = { method: "GET", url: "/api/air?city=Delhi" };
  let res = capture();
  await air(req, res);
  assert.equal(res.data.aq, 123);
  assert.match(res.headers["Cache-Control"], /s-maxage/);
  fake.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  res = capture();
  await air(req, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.headers["Cache-Control"], "no-store");
});
test("local inference validates model results and handles provider failure", async (t) => {
  const fake = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: '"transport"' } }),
  );
  const req = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: {
      city: "Delhi",
      aq: 200,
      profile: household({}),
      question: "pickup",
    },
  };
  let res = capture();
  await plan(req, res);
  assert.equal(res.data.id, "combine");
  assert.equal(res.data.cue, "");
  fake.mock.mockImplementation(async () =>
    Response.json({ message: { content: '{"id":"unknown"}' } }),
  );
  res = capture();
  await plan(req, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.headers["Cache-Control"], "no-store");
});

test("hosted feature switches block voice issuance and shared storage even with a Gemini key", async (t) => {
  t.after(() => {
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  const names = [
    "VERCEL",
    "HAWA_ENABLE_VOICE",
    "HAWA_ENABLE_SHARED_LINKS",
    "GEMINI_API_KEY",
  ];
  const saved = names.map((name) => [name, process.env[name]]);
  process.env.VERCEL = "1";
  delete process.env.HAWA_ENABLE_VOICE;
  delete process.env.HAWA_ENABLE_SHARED_LINKS;
  process.env.GEMINI_API_KEY = "fixture-only";
  assert.deepEqual(await (await fetch(base + "/api/features")).json(), {
    voice: false,
    sharedLinks: false,
  });
  assert.deepEqual(await (await fetch(base + "/api/voice")).json(), {
    available: false,
  });
  const send = (path) =>
    fetch(base + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        city: "Delhi",
        mode: "sample",
        language: "en-IN",
        audience: "School",
      }),
    });
  assert.equal((await send("/api/voice")).status, 503);
  assert.equal(
    (await (await send("/api/community")).json()).code,
    "links_disabled",
  );
});
