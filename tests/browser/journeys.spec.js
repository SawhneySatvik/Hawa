import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function sample(page) {
  await page.goto("/planner.html?demo=1");
  await expect(page.locator("#source")).toHaveText("ILLUSTRATIVE WINTER DAY");
}
const close = (page) =>
  page.getByRole("button", { name: "Close dialog" }).click();
test("personalise, mark, quantify, reload, change city and undo", async ({
  page,
}) => {
  await sample(page);
  await page.getByRole("button", { name: "Household", exact: true }).click();
  await page
    .getByLabel("Indoor source to address")
    .selectOption("Incense or candles");
  await page.getByRole("button", { name: "Save household" }).click();
  await expect(
    page.getByRole("heading", { name: "Keep one room smoke-free" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mark as done: Combine two errands" })
    .click();
  await page
    .getByRole("button", { name: "Mark as done: Move play indoors" })
    .click();
  await page.getByRole("button", { name: "Add impact details" }).click();
  await page.getByLabel("I cancelled one separate motor trip.").check();
  await page.getByLabel("Minutes of outdoor activity moved indoors").fill("25");
  await page.getByRole("button", { name: "Save details" }).click();
  await page.reload();
  await expect(page.locator("#amounts")).toHaveText(
    /1 separate motor trip cancelled · 25 outdoor minutes/,
  );
  await page.getByLabel("City", { exact: true }).selectOption("Mumbai");
  await expect(page.locator("#ledger b")).toHaveText(["0", "0", "0"]);
  await page.getByLabel("City", { exact: true }).selectOption("Delhi");
  await page
    .getByRole("button", { name: "Done today: Move play indoors" })
    .click();
  await expect(page.locator("#amounts")).toHaveText(
    "1 separate motor trip cancelled",
  );
  await expect(
    page.getByRole("button", { name: "Mark as done: Move play indoors" }),
  ).toBeFocused();
});
test("fixed and flexible windows respect the household time budget; accessible table supplies all twelve values", async ({
  page,
}) => {
  await sample(page);
  await page.locator("#flex").selectOption("0");
  await expect(page.locator("#window-result")).toHaveText(/US AQI 218/);
  await page.locator("#flex").selectOption("6");
  await expect(page.locator("#window-result")).toHaveText(
    /US AQI 180, 38 points below/,
  );
  await expect(page.locator("#window-result")).toContainText("unhealthy");
  await page.getByText("Hourly values and source").click();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(13);
});
test("AI result can be acted on and dismissed; only eligible categories are sent on follow-up", async ({
  page,
}) => {
  await sample(page);
  const payloads = [];
  await page.route("**/api/plan", (route) =>
    route.fulfill({ json: { provider: "self-hosted" } }),
  );
  await page.route("**/api/prioritize", (route) => {
    const brief = route.request().postDataJSON();
    payloads.push(brief);
    return route.fulfill({
      json: {
        provider: "Google FLAN-T5",
        category: brief.allowed[0],
        cue: "pickup",
      },
    });
  });
  await page.getByRole("button", { name: "Ask Hawa" }).click();
  await page.getByRole("button", { name: "School pickup" }).click();
  await page.getByRole("button", { name: "Make my brief" }).click();
  await expect(page.locator("#answer")).toContainText("Combine two errands");
  await page.getByRole("button", { name: "Mark this as done" }).click();
  await page.getByRole("button", { name: "Suggest another change" }).click();
  await expect(page.locator("#answer")).toContainText("Move play indoors");
  expect(payloads.map((p) => p.allowed)).toEqual([
    [0, 1, 2],
    [1, 2],
  ]);
  await close(page);
  await expect(page.locator("#ledger b")).toHaveText(["1", "0", "0"]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "pickup",
  );
});
test("a language-model outage displays the labelled household plan and accepts a retry", async ({
  page,
}) => {
  await page.route("**/api/plan", (route) =>
    route.fulfill({ status: 503, json: { error: "unavailable" } }),
  );
  await sample(page);
  await page.locator("#ask").click();
  await page.getByRole("button", { name: "Dinner", exact: true }).click();
  await page.locator("#generate").click();
  await expect(page.locator("#answer-status")).toHaveText(
    "AI unavailable · Household plan",
  );
  await expect(page.locator("#answer")).toContainText(
    "Steam instead of frying",
  );
  await expect(page.locator("#generate")).toBeEnabled();
});
test("a slow city response cannot overwrite a newly selected city; an outage preserves a dated reading", async ({
  page,
}) => {
  let release;
  const wait = new Promise((r) => {
    release = r;
  });
  const now = Math.floor(Date.now() / 1000);
  await page.route("**/api/air?city=Delhi", async (route) => {
    await wait;
    await route
      .fulfill({
        json: { mode: "model", aq: 301, pm: 99, time: now, hours: [] },
      })
      .catch(() => {});
  });
  await page.route("**/api/air?city=Mumbai", (route) =>
    route.fulfill({
      json: { mode: "model", aq: 121, pm: 44, time: now, hours: [] },
    }),
  );
  await page.goto("/planner.html");
  await page.locator("#city").selectOption("Mumbai");
  await expect(page.locator("#aq")).toHaveText("121");
  release();
  await expect(page.locator("#source")).toHaveText("CITY MODEL ESTIMATE");
  await expect(page.locator("#window-result")).toHaveText(
    /Hourly estimates are unavailable/,
  );
  await page.route("**/api/air?city=Mumbai", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.route("https://air-quality-api.open-meteo.com/**", (route) =>
    route.abort(),
  );
  await page.locator("#live").click();
  await expect(page.locator("#air-status")).toContainText("previous estimate");
  await expect(page.locator("#aq")).toHaveText("121");
});
test("offline first visit works with corrupt persisted settings; sharing preserves sample provenance and audience", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("hawa.profile", JSON.stringify(42));
    localStorage.setItem("hawa.log", "{");
  });
  await page.route("**/api/air?*", (route) => route.abort());
  await page.route("https://air-quality-api.open-meteo.com/**", (route) =>
    route.abort(),
  );
  await page.goto("/planner.html");
  await expect(page.locator("#air-status")).toContainText("winter example");
  await page.locator("#share").click();
  await page.getByLabel("Who is the brief for?").selectOption("School");
  await expect(page.getByLabel("Community brief", { exact: true })).toHaveValue(
    /Sample air data · Delhi · US AQI 218/,
  );
  await expect(page.locator("#sharetext")).toHaveValue(/pickup gate/);
  await page.locator("#copy").click();
  await expect(page.locator("#copy-status")).toHaveText(/Copied|Text selected/);
});
test("keyboard opens and closes the named dialog and restores focus", async ({
  page,
}) => {
  await sample(page);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to air brief" }),
  ).toBeFocused();
  await page.locator("#house").focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Household settings" }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Who is the plan for?")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#house")).toBeFocused();
});
for (const width of [320, 390, 1280]) {
  test(
    "reflow and automated accessibility at " + width + "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 830 });
      await sample(page);
      const scan = async () => {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page
          .locator("dialog[open]")
          .evaluateAll((dialogs) =>
            Promise.all(
              dialogs.flatMap((el) =>
                el.getAnimations().map((a) => a.finished),
              ),
            ),
          );
        const report = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          report.violations.map((v) => ({
            id: v.id,
            targets: v.nodes.map((n) => n.target),
          })),
        ).toEqual([]);
      };
      await scan();
      if (width === 390)
        for (const id of ["house", "ask", "share"]) {
          await page.locator("#" + id).click();
          await scan();
          await close(page);
        }
    },
  );
}

test("reading, impact and departure answers stay on device and lead back to the relevant control", async ({
  page,
}) => {
  let modelRequests = 0;
  await page.route("**/api/plan", (r) => {
    modelRequests++;
    return r.abort();
  });
  await sample(page);
  await page.locator("#ask").click();
  for (const [q, text] of [
    ["What is the AQI?", "US AQI 218"],
    ["What did we change today?", "0 actions marked today"],
    ["When should I leave for an errand?", "US AQI 206"],
  ]) {
    await page.locator("#query").fill(q);
    await page.locator("#generate").click();
    await expect(page.locator("#answer")).toContainText(text);
  }
  await page.getByRole("button", { name: "Compare departure times" }).click();
  await expect(page.locator("#departure")).toBeFocused();
  expect(modelRequests).toBe(0);
});

test("production can offer typed questions and copyable briefs with voice and hosted links disabled", async ({
  page,
}) => {
  await page.route("**/api/features", (route) =>
    route.fulfill({ json: { voice: false, sharedLinks: false } }),
  );
  await page.goto("/planner.html?demo=1");
  await expect(page.locator("#hero-talk")).toBeHidden();
  await expect(page.locator("#talk")).toBeHidden();
  await expect(page.locator("#quick-query")).toBeVisible();
  await page.locator("#share").click();
  await expect(page.locator("#copy")).toBeVisible();
  await expect(page.locator("#sharetext")).toHaveValue(/Delhi/);
  await expect(page.locator("#create-link")).toBeHidden();
});
