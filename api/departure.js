import { json, postError } from "../lib/http.js";
import { cities } from "../dist/model.js";
import { reading } from "../lib/air-service.js";
import { plannerInput, runPlanner } from "../lib/planner-agent.js";
export default async function departure(req, res) {
  const invalid = postError(req);
  if (invalid) return json(res, invalid[0], { error: invalid[1] });
  const parsed = plannerInput.safeParse(req.body);
  if (!parsed.success || !Object.hasOwn(cities, parsed.data.city))
    return json(res, 400, { error: "Invalid planning details" });
  const { city, mode, question, previous } = parsed.data;
  try {
    const air = await reading(city, mode);
    return json(res, 200, {
      ...(await runPlanner(air, question, previous)),
      provider: "Google ADK · time planner",
      time: air.time,
      mode: air.mode,
    });
  } catch {
    return json(res, 503, { error: "Cannot compare city hours right now." });
  }
}
