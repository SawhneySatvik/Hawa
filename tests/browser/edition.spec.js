import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("keyboard controls clear fog and scrub an errand independently of school pickup", async ({
  page,
}) => {
  await page.goto("/planner.html?demo=1");
  const canvas = page.locator("#mist");
  const opacity = () =>
    canvas.evaluate(
      (c) =>
        c
          .getContext("2d")
          .getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1)
          .data[3],
    );
  await expect.poll(opacity).toBeGreaterThan(0);
  await page.locator("#motion").click();
  await expect(page.locator("#motion")).toHaveAttribute("aria-pressed", "true");
  const before = await opacity();
  await canvas.hover();
  await expect.poll(opacity).toBeLessThan(before);
  await expect.poll(opacity, { timeout: 2500 }).toBe(before);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const mist = page.locator("#clear-mist");
  await mist.focus();
  await page.keyboard.press("Enter");
  await expect(mist).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(mist).toHaveText("Lift the mist");
  await page.locator("#errand-hour").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#errand-label")).toHaveText(/9:00 am/i);
  await expect(page.locator("#pickup")).toHaveValue("15:15");
  await page.locator("#pickup").fill("09:00");
  await expect(page.locator("#window-result")).toContainText("coincides");
});
test("a reviewed spoken or typed constraint reaches ADK and applies a feasible departure", async ({
  page,
}) => {
  await page.goto("/planner.html?demo=1");
  await page.locator("#talk").click();
  await page.locator("#voice-language").selectOption("hi-IN");
  await expect(page.locator("#start-live")).toBeDisabled();
  await expect(page.locator("#voice-status")).toContainText("not configured");
  await expect(page.locator("#stop-voice")).toBeDisabled();
  await page.locator("#voice-text").fill("I cannot leave before 4 pm.");
  await page.locator("#use-question").click();
  await expect(page.locator("#query")).toHaveValue(
    "I cannot leave before 4 pm.",
  );
  await page.locator("#generate").click();
  await expect(page.locator("#answer-status")).toContainText("Google ADK");
  await expect(page.locator("#answer")).toContainText("US AQI 184");
  await page.getByRole("button", { name: "Use this departure" }).click();
  await expect(page.locator("#errand-label")).toHaveText(/4:00 pm/i);
  await expect(page.locator("#pickup")).toHaveValue("15:15");
});
test("two browsers open a durable school brief and reload preserves acknowledgement", async ({
  browser,
  page,
}) => {
  await page.goto("/planner.html?demo=1");
  await page.locator("#share").click();
  await page.locator("#audience").selectOption("School");
  await page.locator("#create-link").click();
  const anchor = page.locator("#link-result a");
  await expect(anchor).toBeVisible();
  const url = await anchor.getAttribute("href");
  const reader = await browser.newContext();
  const other = await reader.newPage();
  await other.goto(url);
  await expect(other.locator("#shared-inbox")).toContainText("pickup gate");
  await other.getByText("Acknowledge this brief", { exact: true }).click();
  await expect(other.locator("#shared-inbox")).toContainText(
    "1 acknowledgements",
  );
  await other.reload();
  await expect(other.getByText("Acknowledged", { exact: true })).toBeDisabled();
  await reader.close();
});
test("voice dialog reflows and passes accessibility checks at phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/planner.html?demo=1");
  await page.locator("#talk").click();
  await page
    .locator("#dialog")
    .evaluate((el) =>
      Promise.all(el.getAnimations().map((animation) => animation.finished)),
    );
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#talk")).toBeFocused();
});
test("a simulated streaming session captions both speakers and releases the microphone", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["microphone"]);
  await page.addInitScript(() => {
    const proto = AudioBufferSourceNode.prototype,
      original = proto.start,
      originalStop = proto.stop;
    proto.start = function (...args) {
      window.testAudioStarted = true;
      return original.apply(this, args);
    };
    proto.stop = function (...args) {
      window.testAudioStopped = true;
      return originalStop.apply(this, args);
    };
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      window.testMic = dest.stream.getAudioTracks()[0];
      return dest.stream;
    };
  });
  await page.route("**/api/voice", (route) =>
    route.fulfill({
      json:
        route.request().method() === "GET"
          ? { available: true }
          : { token: "auth_tokens/test-session", model: "fixture" },
    }),
  );
  let inputReceived = false;
  await page.routeWebSocket(
    "wss://generativelanguage.googleapis.com/**",
    (ws) => {
      ws.onMessage((raw) => {
        const e = JSON.parse(raw);
        if (e.setup) {
          ws.send(JSON.stringify({ setupComplete: {} }));
          ws.send(
            JSON.stringify({
              serverContent: { inputTranscription: { text: "After 4 pm" } },
            }),
          );
          ws.send(
            JSON.stringify({
              serverContent: {
                outputTranscription: { text: "Let’s check the forecast." },
                modelTurn: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: "audio/pcm;rate=24000",
                        data: Buffer.alloc(48000).toString("base64"),
                      },
                    },
                  ],
                },
              },
            }),
          );
        }
        if (e.realtimeInput?.audio?.data && !inputReceived) {
          inputReceived = true;
          ws.send(JSON.stringify({ serverContent: { interrupted: true } }));
        }
      });
    },
  );
  await page.goto("/planner.html?demo=1");
  await page.locator("#talk").click();
  await page.locator("#start-live").click();
  await expect(page.locator("#voice-lines")).toContainText(
    "Let’s check the forecast.",
  );
  await expect(page.locator("#voice-text")).toHaveValue("After 4 pm");
  await expect.poll(() => inputReceived).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => window.testAudioStarted && window.testAudioStopped),
    )
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect
    .poll(() => page.evaluate(() => window.testMic.readyState))
    .toBe("ended");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "After 4 pm",
  );
});

test("device dictation supplies the selected language and reviewed Bengali text reaches the planner", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        window.testSpeechLanguage = this.lang;
        setTimeout(() => {
          const result = [{ transcript: "বিকেল ৪টার পরে" }];
          result.isFinal = true;
          this.onresult({ resultIndex: 0, results: [result] });
          this.onend();
        }, 0);
      }
      abort() {}
    };
  });
  await page.goto("/planner.html?demo=1");
  await page.locator("#talk").click();
  await page.locator("#voice-language").selectOption("bn-IN");
  await page.locator("#dictate").click();
  await expect(page.locator("#voice-text")).toHaveValue("বিকেল ৪টার পরে");
  expect(await page.evaluate(() => window.testSpeechLanguage)).toBe("bn-IN");
  await page.locator("#use-question").click();
  await page.locator("#generate").click();
  await expect(page.locator("#answer")).toContainText("4:00 pm");
});
