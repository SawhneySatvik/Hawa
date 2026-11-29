import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import air from "./api/air.js";
import capabilities from "./api/features.js";
import departure from "./api/departure.js";
import community from "./api/community.js";
import voice from "./api/voice.js";
import plan from "./api/plan.js";
import { json, postError } from "./lib/http.js";

const config = JSON.parse(
  await readFile(new URL("./vercel.json", import.meta.url)),
);
const handlers = {
  "/api/plan": plan,
  "/api/departure": departure,
  "/api/community": community,
  "/api/voice": voice,
};
const mime = {
  webp: "image/webp",
  woff2: "font/woff2",
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  svg: "image/svg+xml",
};
export function server() {
  return http.createServer(async (req, res) => {
    for (const { key, value } of config.headers[0].headers)
      res.setHeader(key, value);
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      if (path === "/api/features") return capabilities(req, res);
      if (path === "/api/air") return await air(req, res);
      if (Object.hasOwn(handlers, path)) {
        if (
          ["/api/community", "/api/voice"].includes(path) &&
          req.method === "GET"
        )
          return await handlers[path](req, res);
        const invalid = postError(req);
        if (invalid) return json(res, invalid[0], { error: invalid[1] });
        const chunks = [];
        let bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 4096)
            return json(res, 413, { error: "Request too large" });
          chunks.push(chunk);
        }
        try {
          req.body = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          return json(res, 400, { error: "Invalid JSON" });
        }
        return await handlers[path](req, res);
      }
      if (!["GET", "HEAD"].includes(req.method))
        return json(res, 405, { error: "Use GET or HEAD" });
      const file = path === "/" ? "index.html" : path.slice(1);
      if (!/^[a-z][a-z0-9-]*\.(html|js|css|svg|webp|woff2)$/.test(file))
        return json(res, 404, { error: "Page missing" });
      let data;
      try {
        data = await readFile(new URL("./dist/" + file, import.meta.url));
      } catch {
        return json(res, 404, { error: "Page missing" });
      }
      res.setHeader(
        "Content-Type",
        mime[file.split(".").pop()] +
          (/\.(webp|woff2)$/.test(file) ? "" : "; charset=utf-8"),
      );
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      if (!res.headersSent) json(res, 500, { error: "Request unavailable" });
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  server().listen(port, "127.0.0.1", () =>
    console.log("Hawa listening on http://127.0.0.1:" + port),
  );
}
