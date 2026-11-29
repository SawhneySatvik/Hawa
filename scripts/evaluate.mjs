import { readFileSync } from "node:fs";
import { household, actions } from "../dist/model.js";
import { performance } from "node:perf_hooks";

const base = new URL(process.argv[2] || "http://127.0.0.1:4173");
const cases = JSON.parse(
  readFileSync(new URL("../tests/fixtures/scenarios.json", import.meta.url)),
);
const post = async (path, data) => {
  const r = await fetch(new URL(path, base), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(90000),
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  return r.json();
};
let matched = 0;
for (const { name: scenario, question, settings, expected, exclude } of cases) {
  const profile = household(settings);
  const cards = actions(profile, 218).filter((c) => !exclude.includes(c.id));
  const start = performance.now();
  try {
    let answer = await post("/api/plan", {
      city: "Delhi",
      aq: 218,
      question,
      profile,
      exclude,
    });
    if (answer.provider === "self-hosted") {
      const rank = await post("/api/prioritize", {
        question,
        allowed: cards.map((c) => c.group),
      });
      answer = {
        ...rank,
        id: cards.find((c) => c.group === rank.category)?.id,
      };
    }
    const pass =
      expected === answer.id && (!answer.cue || question.includes(answer.cue));
    if (pass) matched++;
    console.log(
      JSON.stringify({
        scenario,
        provider: answer.provider,
        expected,
        actual: answer.id,
        matched: pass,
        ms: Math.round(performance.now() - start),
      }),
    );
  } catch (error) {
    console.log(JSON.stringify({ scenario, expected, error: error.message }));
  }
}
console.log(
  matched +
    "/" +
    cases.length +
    " authored scenarios matched their intended action.",
);
if (matched !== cases.length) process.exitCode = 1;
