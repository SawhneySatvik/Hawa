import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("a city chosen on the demo homepage carries into the planner and back home", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Plan your day\s*around the air/,
  );
  await page.getByRole("button", { name: "Mumbai" }).click();
  await expect(page.locator(".in-view")).toHaveAttribute("data-city", "Mumbai");
  await page.getByRole("link", { name: "Plan my day" }).click();
  await expect(page.locator("#city")).toHaveValue("Mumbai");
  await expect(page.locator("#source")).toHaveText("ILLUSTRATIVE WINTER DAY");
  await page.locator("#city").selectOption("Kolkata");
  await page.reload();
  await expect(page.locator("#city")).toHaveValue("Kolkata");
  await page.getByRole("link", { name: "Hawa home" }).click();
  await expect(page).toHaveURL(/\/\?demo=1$/);
  await expect(page.getByRole("button", { name: "Kolkata" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

for (const width of [320, 1366]) {
  test(
    "homepage is an accessible introduction at " + width + " pixels",
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: width === 320 ? 745 : 860 });
      const airRequests = [];
      page.on("request", (request) => {
        if (request.url().includes("/api/air")) airRequests.push(request.url());
      });
      await page.goto("/");
      await expect(
        page.getByRole("link", { name: "Plan my day" }),
      ).toBeInViewport();
      await expect(
        page.getByRole("button", { name: "Pause scene" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.evaluate(() => document.fonts.ready);
      const audit = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      ).toEqual([]);
      expect(airRequests).toEqual([]);
      await info.attach("homepage", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
      await page.getByRole("link", { name: "How it works" }).click();
      await page.getByRole("link", { name: "Time an essential trip" }).click();
      await expect(page).toHaveURL(/\/planner\.html\?city=Delhi#timing$/);
      await expect(
        page.getByRole("heading", { name: "When could you go?" }),
      ).toBeInViewport();
      await page.getByRole("link", { name: "Hawa home" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        /Plan your day/,
      );
    },
  );
}

test("older community and planner-section links bypass the introduction", async ({
  page,
}) => {
  await page.route("**/api/community?id=legacy-test", (route) =>
    route.fulfill({
      json: {
        city: "Delhi",
        audience: "School",
        body: "Keep pickup fixed.",
        created: Date.now(),
        expires: Date.now() + 86400000,
        acknowledgements: 0,
        acknowledged: false,
      },
    }),
  );
  await page.goto("/?brief=legacy-test&demo=1");
  await expect(page.locator("#shared-inbox")).toContainText(
    "Keep pickup fixed.",
  );
  await page.goto("/?demo=1#routine");
  await expect(page).toHaveURL(/\/planner\.html\?demo=1#routine$/);
  await expect(
    page.getByRole("heading", { name: "Household routines" }),
  ).toBeInViewport();
});

test("the first page and planner link render with JavaScript disabled", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Open planner" }).click();
  await expect(
    page.getByRole("heading", { name: "Air overview" }),
  ).toBeVisible();
  await context.close();
});
