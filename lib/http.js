export function json(res, status, body, cache = "no-store") {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache);
  res.statusCode = status;
  res.end(JSON.stringify(body));
}

export function postError(req) {
  if (req.method !== "POST") return [405, "Use POST"];
  if (req.headers.origin) {
    try {
      if (new URL(req.headers.origin).host !== req.headers.host)
        return [403, "Origin mismatch"];
    } catch {
      return [400, "Invalid origin"];
    }
  }
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json")
    return [415, "Use application/json"];
  if (Number(req.headers["content-length"]) > 4096)
    return [413, "Request too large"];
  return null;
}
