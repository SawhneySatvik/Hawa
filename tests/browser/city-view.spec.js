import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("an expanded hour becomes the departure only after confirmation and keeps school pickup fixed", async ({
  page,
}) => {
  await page.goto("/planner.html?demo=1");
  await page.locator("#pickup").fill("09:00");
  await page.locator("#expand-scene").click();
  const range = page.getByRole("slider", { name: "Explore forecast hour" });
  await range.focus();
  await range.press("ArrowRight");
  await expect(page.locator("#scene-aq")).toHaveText("227");
  await expect(page.locator("#scene-conflict")).toContainText("School pickup");
  await expect(page.locator("#scene-use")).toBeDisabled();
  await range.press("ArrowRight");
  await expect(page.locator("#scene-time")).toHaveText(/10:00 am IST/i);
  await page.keyboard.press("Escape");
  await expect(page.locator("#expand-scene")).toBeFocused();
  await expect(page.locator("#errand-label")).toHaveText(/8:00 am/i);
  await page.locator("#expand-scene").click();
  await range.press("End");
  await page.locator("#scene-use").click();
  await expect(page.locator("#timing-title")).toBeFocused();
  await expect(page.locator("#errand-label")).toHaveText(/7:00 pm/i);
  await expect(page.locator("#pickup")).toHaveValue("09:00");
  await expect(page.locator("#flex")).toHaveValue("0");
});

test("latest city owns the backdrop when an earlier image finishes late", async ({
  page,
}) => {
  let stalled;
  const delayed = new Promise((resolve) => {
    stalled = resolve;
  });
  let resume;
  const gate = new Promise((resolve) => {
    resume = resolve;
  });
  await page.route("**/mumbai-skyline.webp", async (route) => {
    stalled();
    await gate;
    await route.continue();
  });
  await page.goto("/?demo=1&view=city");
  await page.locator("#scene-city").selectOption("Mumbai");
  await delayed;
  await page.locator("#scene-city").selectOption("Kolkata");
  await expect(page.locator(".in-view")).toHaveAttribute(
    "data-city",
    "Kolkata",
  );
  const response = page.waitForResponse("**/mumbai-skyline.webp");
  resume();
  await response;
  await page.evaluate(async () => {
    const img = new Image();
    img.src = "/mumbai-skyline.webp";
    await img.decode();
  });
  await expect(page.locator(".in-view")).toHaveAttribute(
    "data-city",
    "Kolkata",
  );
  await expect(page.locator("#city-title")).toHaveText("Kolkata");
  for (const city of ["Bengaluru", "Lucknow", "Mumbai", "Delhi"]) {
    await page.locator("#scene-city").selectOption(city);
    await expect(page.locator(".in-view")).toHaveAttribute("data-city", city);
  }
});

test("an unavailable city image preserves the forecast and recovers on the next city", async ({
  page,
}) => {
  await page.route("**/mumbai-skyline.webp", (r) => r.abort());
  await page.goto("/?demo=1&view=city");
  await page.locator("#scene-city").selectOption("Mumbai");
  await expect(page.locator("#scene-art-label")).toHaveText(
    "Artwork unavailable",
  );
  await expect(page.locator(".photographs")).toBeHidden();
  await expect(page.locator("#scene-aq")).toHaveText("142");
  await page.locator("#scene-city").selectOption("Delhi");
  await expect(page.locator(".photographs")).toBeVisible();
  await expect(page.locator("#scene-art-label")).toHaveText(
    "Artist’s impression",
  );
});

test("phone city view supports reduced motion, keyboard dismissal and a handoff to voice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 693 });
  await page.goto("/planner.html?demo=1");
  await page.locator("#motion").click();
  await page.reload();
  await expect(page.locator("#motion")).toHaveText("Play scene");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#expand-scene").click();
  await expect(page.locator("#motion")).toBeHidden();
  await page.locator("#scene-city").selectOption("Lucknow");
  await expect
    .poll(() => page.locator(".in-view img").evaluate((img) => img.currentSrc))
    .toMatch(/lucknow-portrait\.webp$/);
  await expect(page.locator("#scene-use")).toBeInViewport();
  expect(
    await page
      .locator("#city-view")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await page.locator("#hero-talk").click();
  await expect(page.locator("#city-view")).toBeHidden();
  await expect(
    page.getByRole("dialog", { name: "Talk to Hawa" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#dialog")).toBeHidden();
});

test("the assistant answers a dashboard question directly and the suggested time can be undone", async ({
  page,
}) => {
  await page.goto("/planner.html?demo=1");
  await page.locator("#quick-query").fill("What is the AQI?");
  await page.locator("#quick-query").press("Enter");
  await expect(page.locator("#answer")).toContainText("US AQI 218");
  await page.keyboard.press("Escape");
  const before = await page.locator("#departure").inputValue();
  await page.locator("#apply-best").click();
  await expect(page.locator("#errand-label")).toHaveText(/12:00 pm/i);
  await page.locator("#apply-best").click();
  await expect(page.locator("#departure")).toHaveValue(before);
  await expect(page.locator("#flex")).toHaveValue("4");
});

test("an unavailable hourly forecast leaves the city reading and accessible exit available", async ({
  page,
}) => {
  await page.route("**/api/air?city=Delhi", (route) =>
    route.fulfill({
      json: {
        mode: "model",
        aq: 63,
        pm: 18,
        time: Math.floor(Date.now() / 1000),
        hours: [],
      },
    }),
  );
  await page.goto("/?view=city");
  await expect(page.locator("#aq")).toHaveText("63");
  await expect(page.locator("#aq")).toBeVisible();
  await expect(page.locator("#scene-conflict")).toContainText(
    "Hourly estimates are unavailable",
  );
  await expect(page.locator("#scene-use")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.locator("#aq")).toBeVisible();
});
