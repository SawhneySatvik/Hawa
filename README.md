# Hawa

**An urban air-quality assistant for families and communities in India.** A Delhi parent has a fixed school pickup, groceries to buy and a child hoping to play outside. Hawa combines the city’s air estimate with the household’s routine, helps the parent choose one feasible change and explains its direct effect.

**PromptWars Virtual · Main Challenge 06 · Urban Air Quality Assistant**

[Try the Delhi winter example](https://hawa-household-air.vercel.app/?demo=1) · [Watch the submission film on YouTube](https://www.youtube.com/watch?v=gGUfEGDLJnY) · [Read the LinkedIn build story](https://lnkd.in/p/gJtp57eD) · [Verification report](docs/VERIFICATION.md)

![Hawa’s landing page introduces the household planner against the Delhi skyline.](docs/assets/homepage.webp)

Delhi, Mumbai, Bengaluru, Lucknow and Kolkata each have wide and portrait city artwork. Open **City view** to move through the haze, compare the forecast by hour and set a departure around school pickup. **Pause scene** remembers a device preference. **Lift the mist** clears the animated layer. The artwork is an artist’s impression. The air reading has its own source and timestamp.

The [narrated walkthrough](media/Hawa-demo.mp4) and [eight-slide pitch](media/Hawa-PromptWars.pdf) document the earlier illustrated edition. The production site includes the landing page and household planner. Voice and seven-day shared links are switched off there. [Open Hawa](https://hawa-household-air.vercel.app) · [Watch the 12-second city view](media/Hawa-city-view.mp4)

## Try the local release

Use Node.js 22.22.3 or a later 22.x release. From the folder containing this README:

```sh
npm ci
npm start
```

Open [Hawa’s homepage](http://127.0.0.1:4173/), choose a city and select **Plan my day**. [Open the planner directly](http://127.0.0.1:4173/planner.html) for a city model estimate. The [demo homepage](http://127.0.0.1:4173/?demo=1) carries the winter example into the planner. The [expanded city view](http://127.0.0.1:4173/?demo=1&view=city) opens directly in the winter example. The Node server binds to loopback. Set `PORT` to use a different port. The local SQLite database is created automatically on the first shared brief. The browser loads native ES modules and first-party art.

### Enable real local AI

Install Ollama, then run the following once to obtain the default model:

```sh
ollama pull qwen3:0.6b
```

Start the Ollama application or run `ollama serve` in another terminal. Keep Hawa running. Select **Ask Hawa → School pickup → Make my brief**. Google ADK runs the local routine model. A successful local response displays **Local AI · Ollama**. With this household, the travel action is **Combine two errands**. `OLLAMA_MODEL` can override the model name. The reproducible evaluation uses the default model. [Ollama](https://ollama.com/)

### Local services and voice

Household preferences and the impact journal persist in the browser. Shared briefs persist separately in SQLite at `.hawa-data/community.db`. Each link carries the city reading and one audience action. The server uses a seven-day anonymous reader cookie to count acknowledgements once per browser. Links open from another device only when that device can reach the same Hawa server.

For shared city caching and voice quotas, run Redis locally in a separate terminal:

```sh
redis-server --bind 127.0.0.1 --port 16385 --save "" --appendonly no
```

Start Hawa with `REDIS_URL=redis://127.0.0.1:16385 npm start`. Hawa still serves the forecast and planner if Redis is offline. The voice endpoint uses a process quota on loopback and requires Redis for remote issuance. For Gemini Live, set `GEMINI_API_KEY` in `.env` or `.env.local` and restart. Local overrides in `.env.local` take precedence over values in `.env`. On Vercel, set the key as a sensitive production variable. A click starts a session of up to five minutes. Without a key, the voice panel offers browser dictation where supported and editable text. Captions remain in the open dialog. A local release check used a short synthetic prompt and verified returned PCM audio and an output caption. [Gemini Live](https://aistudio.google.com/docs/live-api) · [Ephemeral session credentials](https://aistudio.google.com/docs/live-api/ephemeral-tokens)

### A two-minute reviewer journey

1. Open the Delhi winter example. It shows US AQI 218, “Very unhealthy” and an explicit sample label.
2. Open **Household**, keep private vehicle, and set the indoor priority to **Incense or candles**. The home card becomes **Keep one room smoke-free**.
3. Ask “School pickup is fixed. Can I fit in groceries?” Mark the model’s suggestion as done, then request another change. The dismissed action is excluded from that follow-up.
4. Ask “I cannot leave before 4 pm.” Google ADK finds 4 pm at US AQI 184 in the example. Choose **Use this departure**. The pickup remains at 3:15 pm.
5. Mark **Move play indoors**. Under **Add impact details**, confirm one cancelled motor trip and enter twenty minutes moved indoors. Undoing the check-off also removes its quantity.
6. Open **Share community brief**, choose **School** and inspect the text before copying. Then **Refresh air data** to fetch a dated estimate from CAMS through Open-Meteo.

## How the solution works

| Decision | Inputs | What Hawa does |
| --- | --- | --- |
| Understand outdoor conditions | Delhi, Mumbai, Bengaluru, Lucknow or Kolkata | Shows US AQI, category and PM₂.₅. Displays a model timestamp in IST or an explicit winter-example label. |
| Plan a routine | Household group, travel mode, cooking fuel, indoor source and city AQI | Applies reviewed rules to select one travel, one activity and one indoor option. Each card pairs a practical instruction with its impact. |
| Ask for a priority | Free-text question, current eligible choices and any dismissed choice | A language model chooses the eligible topic or action. On-device factual answers handle supported questions about the displayed reading, timing and journal. |
| Adjust an errand | Planned departure, acceptable delay and available hourly estimates | Compares the selected hour with the lowest published value inside that window. Dates and hours remain in IST, including after midnight. |
| Record the outcome | A completed action and, optionally, a confirmed amount | Keeps an undoable journal by city and India-local day. Trips and minutes require separate confirmation. |
| Coordinate neighbours | School, neighbours or residents’ group | Creates audience-specific text with source, city and scale. The personal journal and free-text question stay out of the share copy. |

### Where generation is used

**Locally**, Google ADK runs an ephemeral routine agent. Ollama generates one topic under an eligibility grammar. The server maps it to the appropriate household card. **On Vercel**, Google FLAN-T5 Small scores the eligible topics and generates an optional excerpt from the question. Exact-word cues supplement the model scores. The app verifies any excerpt and displays reviewed action text. **Gemini Live** uses Google’s Gen AI SDK for one-use audio session credentials. The voice panel offers seven languages, two-way captions, browser dictation where supported and editable text. A separate optional Gemini gateway can rank routine cards. The default hosted path requires no participant API key.

Air readings, date arithmetic, hourly comparisons and impact counts are computed in code. The assistant can suggest a different eligible change on follow-up. If inference fails, the UI identifies the ordinary household plan. [Architecture and inference design](docs/ARCHITECTURE.md)

## Verify it

```sh
npm ci
npm run format:check
npm run eval:planner
npm test
npx playwright install chromium
npm run test:browser
npm run budget
```

The HTTP tests use an ephemeral loopback port. `npm test` also requires Python 3.12. Playwright starts its own local app on port 4287. On Linux CI use `npx playwright install --with-deps chromium`. To use an installed Chrome browser on macOS, run `HAWA_BROWSER=chrome npm run test:browser`. The budget command measures a Git checkout’s tracked files, packed reachable history and compressed first-party front-end assets. In the release ZIP it checks the unpacked files and assets. Git history is measured in a Git checkout.

With the local app and Ollama running, `npm run evaluate` makes eight real requests and prints the expected and observed action for each. The same command accepts a deployment URL. Python inference can also be evaluated directly with the same scenarios. [Commands, outcomes and limits](docs/VERIFICATION.md)

## Vercel configuration

Use the directory containing `vercel.json` as the project root. The checked-in `dist/` directory is the static output. Six Node routes handle feature availability, air data, routine ranking, departure planning, community briefs and voice tokens. The Python 3.12 function provides FLAN inference. The runtime downloads digest-verified model files on its first use and reuses the warm sessions. A cold start requires access to the pinned Hugging Face revision.

| Setting | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` / `GEMINI_LIVE_MODEL` | Unset / `gemini-3.8-live` | Server-only Live credentials and model |
| `HAWA_ENABLE_VOICE` | Off on Vercel, on locally | Set to `0` to hide voice controls and block session issuance. Remote Live sessions also require Redis. |
| `HAWA_ENABLE_SHARED_LINKS` | Off on Vercel, on locally | Set to `0` to disable hosted links and acknowledgements. Copyable community briefs continue working. |
| `REDIS_URL` | Unset | Redis or TLS Redis URL for shared caching and quotas |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | Local SQLite fallback | Durable libSQL connection for hosted shared briefs |
| `PORT` | `4173` | Local HTTP port |
| `OLLAMA_MODEL` | `qwen3:0.6b` | Local inference model |
| `HAWA_USE_GEMINI` | Off | Set to `1` for a separately verified Vercel AI Gateway account using runtime credentials |
| `AI_GATEWAY_API_KEY` | Unset | Optional server-only Gemini gateway credential |

The production release was staged with `vercel deploy --prod --skip-domain` and promoted after checking the homepage, feature settings, ADK planner, FLAN inference and air feed. [Production homepage](https://hawa-household-air.vercel.app) · [Repeatable demo](https://hawa-household-air.vercel.app/?demo=1)

## Assumptions, design and evidence

Written guidance is in English. The voice panel offers English, Hindi, Bengali, Marathi, Tamil, Telugu and Gujarati. The city forecasts cover five Indian city centres and use US AQI categories. India’s National AQI uses different thresholds. A lower hourly estimate can remain unhealthy. Household confirmations measure behaviour. Quantifying an individual exposure or a change in pollutant concentration needs other evidence. [Requirements and competitor research](docs/PRODUCT.md)

| Reviewer question | Repository evidence |
| --- | --- |
| How is the code organised and checked? | [Architecture](docs/ARCHITECTURE.md), [CI workflow](.github/workflows/check.yml) |
| Which data leaves the device and how are model outputs bounded? | [Security and privacy](docs/SECURITY.md) |
| What does the model get right in a real run? | [Evaluation scenarios](tests/fixtures/scenarios.json), [verification](docs/VERIFICATION.md) |
| How can someone use it by keyboard or on a phone? | [Accessibility evidence](docs/VERIFICATION.md#accessibility), [browser journeys](tests/browser/journeys.spec.js) |
| How did the challenge and competitor research shape the product? | [Product requirements](docs/PRODUCT.md), [build notes](docs/BUILD-NOTES.md) |
| How can I show or adapt the pitch? | [Narrated recording](media/Hawa-demo.mp4), [PDF deck](media/Hawa-PromptWars.pdf), [editable HTML deck](docs/deck.html), [demo transcript](docs/DEMO.md) |
| Where is the written submission narrative? | [Technical article and LinkedIn drafts](docs/STORY.md) |
