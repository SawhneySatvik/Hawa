import { features } from "../lib/features.js";
import { GoogleGenAI } from "@google/genai";
import { json, postError } from "../lib/http.js";
import { withQuota } from "../lib/cache.js";
import { cities } from "../dist/model.js";
import { languages } from "../dist/languages.js";
import { reading } from "../lib/air-service.js";
import { hourLabel, airStamp } from "../dist/air.js";
let localWindow = 0,
  localCount = 0;
export default async function voice(req, res) {
  if (req.method === "GET")
    return json(res, 200, {
      available: features().voice && Boolean(process.env.GEMINI_API_KEY),
    });
  const invalid = postError(req);
  if (invalid) return json(res, invalid[0], { error: invalid[1] });
  if (!features().voice)
    return json(res, 503, {
      error:
        "Voice is disabled on this deployment. Type your question in Ask Hawa.",
    });
  const { city, mode, language } = req.body || {};
  if (
    !Object.hasOwn(cities, city) ||
    !Object.hasOwn(languages, language) ||
    !["model", "sample"].includes(mode)
  )
    return json(res, 400, { error: "Choose a city and language." });
  if (!process.env.GEMINI_API_KEY)
    return json(res, 503, {
      error:
        "Gemini Live is not configured on this server. You can type or use device dictation.",
    });
  let allowed = await withQuota("live-hour", 24, 3600);
  if (
    allowed === null &&
    !process.env.VERCEL &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket?.remoteAddress)
  ) {
    const hour = Math.floor(Date.now() / 3600000);
    if (hour !== localWindow) {
      localWindow = hour;
      localCount = 0;
    }
    allowed = ++localCount <= 24;
  }
  if (!allowed)
    return json(res, allowed === false ? 429 : 503, {
      error: "Voice sessions are unavailable right now. Try typing.",
    });
  try {
    const air = await reading(city, mode),
      model = process.env.GEMINI_LIVE_MODEL || "gemini-3.8-live";
    const systemInstruction =
      "You are Hawa, a household air planner. Speak briefly in " +
      languages[language] +
      ". State whether the city data is an example or a model estimate. Use only these readings. No diagnosis, dose estimates or promises of safety. Preserve fixed commitments. Ask for clarification if the hour is ambiguous. Distinguish emissions from exposure. For exact timed plans invite the user to confirm in the day planner. City: " +
      city +
      ". " +
      airStamp(air, city) +
      ". US AQI " +
      air.aq +
      ". Available forecast hours in India Standard Time: " +
      air.hours.map((h) => hourLabel(h.time) + " = " + h.aq).join(", ") +
      ".";
    const client = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { apiVersion: "v1beta", timeout: 10000 },
    });
    const token = await client.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 5 * 60000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 60000).toISOString(),
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: ["AUDIO"],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction,
          },
        },
      },
    });
    if (!token.name) throw Error();
    return json(res, 200, { token: token.name, model });
  } catch {
    return json(res, 503, {
      error:
        "Gemini Live could not start. You can retry or type your question.",
    });
  }
}
