import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { cacheClient, withQuota } from "../lib/cache.js";
import { reading } from "../lib/air-service.js";
test(
  "real Redis caches one normalised upstream read, expires quotas, and tolerates an outage",
  { skip: spawnSync("redis-server", ["--version"]).status !== 0 },
  async (t) => {
    const portProbe = createServer();
    portProbe.listen(0, "127.0.0.1");
    await once(portProbe, "listening");
    const { port } = portProbe.address();
    await new Promise((resolve) => portProbe.close(resolve));
    const proc = spawn(
      "redis-server",
      [
        "--bind",
        "127.0.0.1",
        "--port",
        String(port),
        "--save",
        "",
        "--appendonly",
        "no",
      ],
      { stdio: ["ignore", "pipe", "ignore"] },
    );
    const exit = once(proc, "exit");
    t.after(async () => {
      if (proc.exitCode === null && !proc.signalCode) proc.kill();
      await exit;
    });
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(Error("Redis did not start")),
        3500,
      );
      proc.stdout.on("data", (d) => {
        if (d.toString().includes("Ready to accept")) {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
    process.env.REDIS_URL = "redis://127.0.0.1:" + port;
    const now = Math.floor(Date.now() / 1000);
    let upstream = 0;
    t.mock.method(globalThis, "fetch", async () => {
      upstream++;
      return Response.json({ current: { time: now, us_aqi: 120, pm2_5: 30 } });
    });
    await reading("Delhi");
    await reading("Delhi");
    assert.equal(upstream, 1);
    const db = await cacheClient(),
      ttl = await db.ttl("hawa:air:v1:Delhi");
    assert.ok(ttl > 0 && ttl <= 600);
    assert.equal(await withQuota("probe", 1, 1), true);
    assert.equal(await withQuota("probe", 1, 1), false);
    await delay(1100);
    assert.equal(await withQuota("probe", 1, 1), true);
    proc.kill();
    await exit;
    assert.equal((await reading("Delhi")).aq, 120);
    assert.equal(upstream, 2);
  },
);
