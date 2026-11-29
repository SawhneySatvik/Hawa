# Architecture, cost and data flow

## One request through Hawa

1. The browser paints the planner from first-party HTML, CSS and ES modules. Five labelled examples and the household action library ship with the page. The normal entry requests city data. The reproducible demo starts with `?demo=1`.
2. `GET /api/air?city=Delhi` resolves coordinates from a closed city list. Current values and two calendar days of hourly data arrive in one Open-Meteo request. The parser accepts the next twelve hours of valid points. A missing hourly series leaves the current reading usable. Redis and the CDN can each reuse a validated city response for up to 600 seconds.
3. The browser calculates eligible travel, outdoor and indoor cards. It compares forecasts only inside the currently selected departure window. Cancelling the previous city request prevents a late response from replacing another city’s reading.
4. Ask Hawa answers supported reading, timing and journal questions from the open brief. Routine-choice questions go to the model with bounded inputs. Hawa verifies the selection before showing reviewed instructions and impacts.
5. The journal uses a city, India-local date and action ID. The share composer builds text locally. Creating a link separately stores a dated server-generated group action in SQLite or remote libSQL.

## Inference paths

| Runtime | Input to model | Output the app accepts |
| --- | --- | --- |
| Google ADK LlmAgent with local Ollama, default `qwen3:0.6b` | Short category instructions, three examples, the question and the allowed category grammar | One generated JSON string. Its category must correspond to an eligible card after exclusions. |
| Vercel, default Google FLAN-T5 Small | One labelled passage per eligible topic and a separate phrase-extraction prompt | Relative yes/no decoder scores plus capped exact-word evidence select an allowed category. Autoregressive decoding generates up to 14 tokens for a phrase. A quote appears only if it is a literal substring of the question. |
| Optional Gemini via Vercel AI Gateway | Validated city, profile, US AQI, question and eligible IDs | One eligible ID and an optional exact quote. Requires a separately configured gateway account. |

A model can choose a less relevant eligible action. “Suggest another change” excludes the prior choice. An unavailable model reveals the ordinary household plan with an explicit availability label. A modal that closes cancels its request. Local Ollama and the Vercel model have separate prompts and evaluation evidence.

## Time planning, voice and community storage

`POST /api/departure` runs a Google ADK custom agent under an ephemeral InMemoryRunner. The first FunctionTool reads explicit clock constraints. The second compares hours on the forecast’s IST date. The server fetches or reconstructs the forecast from an allowlisted city and mode. A same-time pickup is excluded. A request to finish by a time prompts for the latest feasible departure. When the response is applied, the browser checks that the returned hour is still present. The planner assumes zero information about route length or duration.

`GET /api/voice` supplies availability. On an explicit start, `POST /api/voice` uses the Google Gen AI SDK to mint a single-use token with a one-minute connection window. The server locks the model, grounded city brief, requested language, audio modality and transcription settings. The browser opens Google’s constrained WebSocket, sends mono 16 kHz PCM, plays the model’s audio and renders both captions. Interruptions clear queued playback. Closing the dialog, stopping or leaving the page releases microphone tracks. Dictation uses the browser speech recognition service where available. [Gemini Live WebSocket protocol](https://aistudio.google.com/docs/live-api/get-started-websocket)

`POST /api/community` creates an opaque 144-bit link with a seven-day expiry. `GET /api/community?id=…` returns the public snapshot and sets a random reader cookie. Acknowledgements use a unique pair of brief ID and reader ID. SQLite transactions and libSQL batches keep retries idempotent. Expired entries stop resolving immediately and are deleted on the next create. Household settings, journal totals and transcripts are excluded. The current release has no account-based household sync.

## Runtime boundaries

| Code | Responsibility |
| --- | --- |
| `dist/model.js`, `dist/air.js`, `dist/state.js` | Reviewed household rules, data validation, time arithmetic, persistence and journal calculations |
| `dist/answers.js`, `dist/assistant.js` | On-device factual questions, bounded inference and follow-up interaction |
| `dist/app.js`, `dist/forecast.js`, `dist/air-chart.js`, `dist/ui.js` | Browser orchestration, departure comparison, chart and accessible controls |
| `dist/index.html`, `dist/landing.js`, `dist/planner.html` | Public introduction, city selection, and direct household planner entry. Existing shared briefs and city-view links resolve to the planner. |
| `dist/city-view.js`, `dist/city-art.js`, `dist/mist.js`, `dist/workspace.js` | Responsive city artwork, expanded hourly explorer, masked haze, navigation and assistant line drawing |
| `api/air.js`, `api/plan.js`, `api/prioritize.py` | Cached air feed, validated provider selection, hosted model |
| `lib/http.js`, `lib/ollama.js`, `server.js` | Shared HTTP rules, small-model prompt and loopback development server |

The maintained browser sources live directly in `dist/`. There is no transpilation step or front-end framework runtime. Node’s built-in test runner and Python’s standard library cover the core without downloading test frameworks. Playwright and axe are development dependencies.

## Where resources go

The browser loads a first-party static shell and the selected city’s portrait or panoramic WebP. City switches decode the new image before fading it in. The native modal reuses the same scene and the same hourly series as the main planner. Canvas haze pauses out of view, in a hidden tab or on request. Household card artwork uses lazy loading. It fetches the city estimate on entry or request. Typing into the question field sends zero requests. The server caches only public air data. If the server’s shared IP cannot reach the public feed, the browser can request the same fixed provider using city-centre coordinates. Successful and failed AI responses use `no-store`.

The Python function fetches approximately 97 MB of public weights and tokenizer data on its first inference per fresh cache. Each artifact has a pinned revision and SHA-256 digest. Subsequent requests in a warm process reuse the encoder, decoder and tokenizer. One model request at a time per instance, single-threaded ONNX sessions, batched encoder inputs and a bounded decoder limit CPU and memory. Concurrent calls to a busy instance get HTTP 429. Cold-start time and hosting egress remain deployment costs. Weights and installed dependencies are excluded from Git and source archives.

## Data and guidance

Open-Meteo provides the CAMS city model. The result records US AQI and PM₂.₅ separately. Hawa uses the upstream index value. It does not derive AQI from one current particulate reading. [Open-Meteo air-quality API](https://open-meteo.com/en/docs/air-quality-api) · [AirNow scale](https://www.airnow.gov/aqi/aqi-basics/)

Indoor recommendations use published particle-source guidance. Travel advice is consistent with the Indian household air-pollution handbook. [EPA indoor particle sources](https://www.epa.gov/indoor-air-quality-iaq/sources-indoor-particulate-matter-pm) · [India NCDC handbook](https://ncdc.mohfw.gov.in/uploads/pdf/air1.pdf)

The hosted model originates from Google and uses the pinned Xenova ONNX conversion. [FLAN-T5 Small model card](https://huggingface.co/google/flan-t5-small) · [ONNX revision](https://huggingface.co/Xenova/flan-t5-small/tree/311454e83bc784267fd7eef5940ee854144abbec)
