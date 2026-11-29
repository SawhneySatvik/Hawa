import http from "node:http";
import { readFile } from "node:fs/promises";
import plan from "./api/plan.js";
const files = {
  "/": "index.html",
  "/index.html": "index.html",
  "/style.css": "style.css",
  "/art.js": "art.js",
  "/app.js": "app.js",
  "/model.js": "model.js",
};
http
  .createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/api/plan") {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 5000) {
          res.writeHead(413).end();
          return;
        }
      }
      try {
        req.body = JSON.parse(body || "{}");
      } catch {
        res.writeHead(400).end();
        return;
      }
      res.status = (n) => {
        res.statusCode = n;
        return res;
      };
      res.json = (data) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(data));
      };
      return plan(req, res);
    }
    if (!Object.hasOwn(files, path)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const file = files[path],
        data = await readFile(new URL("./dist/" + file, import.meta.url));
      res.setHeader(
        "Content-Type",
        file.endsWith(".css")
          ? "text/css"
          : file.endsWith(".js")
            ? "text/javascript"
            : "text/html",
      );
      res.end(data);
    } catch {
      res.writeHead(500).end();
    }
  })
  .listen(Number(process.env.PORT || 4173), "127.0.0.1", () =>
    console.log(
      "Hawa listening on http://127.0.0.1:" + (process.env.PORT || 4173),
    ),
  );
