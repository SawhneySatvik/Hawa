# Architecture, cost and data flow

## One request through Hawa

1. The browser paints the planner from first-party HTML, CSS and ES modules. Five labelled examples and the household action library ship with the page. The normal entry requests city data. The reproducible demo starts with `?demo=1`.
2. `GET /api/air?city=Delhi` resolves coordinates from a closed city list. Current values and two calendar days of hourly data arrive in one Open-Meteo request. The parser accepts the next twelve hours of valid points. A missing hourly series leaves the current reading usable. The CDN may reuse a public response for 600 seconds.
3. The browser calculates eligible travel, outdoor and indoor cards. It compares forecasts only inside the currently selected departure window. Cancelling the previous city request prevents a late response from replacing another city’s reading.
4. Ask Hawa answers supported reading, timing and journal questions from the open brief. Routine-choice questions go to the model with bounded inputs. Hawa verifies the selection before showing reviewed instructions and impacts.
5. The journal uses a city, India-local date and action ID. The share composer builds text locally. Only the person using the device chooses a destination.

## Inference paths

| Runtime | Input to model | Output the app accepts |
| --- | --- | --- |
| Local Ollama, default `qwen3:0.6b` | Short category instructions, three examples, the question and the allowed category grammar | One generated JSON string. Its category must correspond to an eligible card after exclusions. |
| Vercel, default Google FLAN-T5 Small | One labelled passage per eligible topic and a separate phrase-extraction prompt | Relative yes/no decoder scores plus capped exact-word evidence select an allowed category. Autoregressive decoding generates up to 14 tokens for a phrase. A quote appears only if it is a literal substring of the question. |
| Optional Gemini via Vercel AI Gateway | Validated city, profile, US AQI, question and eligible IDs | One eligible ID and an optional exact quote. Requires a separately configured gateway account. |

A model can choose a less relevant eligible action. “Suggest another change” excludes the prior choice. An unavailable model reveals the ordinary household plan with an explicit availability label. A modal that closes cancels its request. Local Ollama and the Vercel model have separate prompts and evaluation evidence.

## Runtime boundaries

| Code | Responsibility |
| --- | --- |
| `dist/model.js`, `dist/air.js`, `dist/state.js` | Reviewed household rules, data validation, time arithmetic, persistence and journal calculations |
| `dist/answers.js`, `dist/assistant.js` | On-device factual questions, bounded inference and follow-up interaction |
| `dist/app.js`, `dist/forecast.js`, `dist/ui.js`, `dist/art.js` | Browser orchestration, time controls, accessible HTML and decorative illustration |
| `api/air.js`, `api/plan.js`, `api/prioritize.py` | Cached air feed, validated provider selection, hosted model |
| `lib/http.js`, `lib/ollama.js`, `server.js` | Shared HTTP rules, small-model prompt and loopback development server |

The maintained browser sources live directly in `dist/`. There is no transpilation step or front-end framework runtime. Node’s built-in test runner and Python’s standard library cover the core without downloading test frameworks. Playwright and axe are development dependencies.

## Where resources go

The browser loads a small static shell and a generated illustration. It fetches the city estimate on entry or request. Typing into the question field sends zero requests. The server caches only public air data. If the server’s shared IP cannot reach the public feed, the browser can request the same fixed provider using city-centre coordinates. Successful and failed AI responses use `no-store`.

The Python function fetches approximately 97 MB of public weights and tokenizer data on its first inference per fresh cache. Each artifact has a pinned revision and SHA-256 digest. Subsequent requests in a warm process reuse the encoder, decoder and tokenizer. One model request at a time per instance, single-threaded ONNX sessions, batched encoder inputs and a bounded decoder limit CPU and memory. Concurrent calls to a busy instance get HTTP 429. Cold-start time and hosting egress remain deployment costs. Weights and installed dependencies are excluded from Git and source archives.

## Data and guidance

Open-Meteo provides the CAMS city model. The result records US AQI and PM₂.₅ separately. Hawa uses the upstream index value. It does not derive AQI from one current particulate reading. [Open-Meteo air-quality API](https://open-meteo.com/en/docs/air-quality-api) · [AirNow scale](https://www.airnow.gov/aqi/aqi-basics/)

Indoor recommendations use published particle-source guidance. Travel advice is consistent with the Indian household air-pollution handbook. [EPA indoor particle sources](https://www.epa.gov/indoor-air-quality-iaq/sources-indoor-particulate-matter-pm) · [India NCDC handbook](https://ncdc.mohfw.gov.in/uploads/pdf/air1.pdf)

The hosted model originates from Google and uses the pinned Xenova ONNX conversion. [FLAN-T5 Small model card](https://huggingface.co/google/flan-t5-small) · [ONNX revision](https://huggingface.co/Xenova/flan-t5-small/tree/311454e83bc784267fd7eef5940ee854144abbec)
