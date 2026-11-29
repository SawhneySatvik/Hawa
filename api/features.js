import { features } from "../lib/features.js";
import { json } from "../lib/http.js";

export default function capabilities(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Use GET" });
  return json(res, 200, features());
}
