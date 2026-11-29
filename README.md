# Hawa

**An urban air-quality assistant for families and communities in India.** A Delhi parent has a fixed school pickup, groceries to buy and a child hoping to play outside. Hawa combines the city’s air estimate with the household’s routine, helps the parent choose one feasible change and explains its direct effect.

**PromptWars Virtual · Main Challenge 06 · Urban Air Quality Assistant**

[Watch the 79-second narrated demo](media/Hawa-demo.mp4) · [Open the eight-slide pitch](media/Hawa-PromptWars.pdf) · [Read the verification report](docs/VERIFICATION.md)

![Hawa’s illustrative Delhi air brief with US AQI 218 and the household plan below it](docs/assets/brief.webp)

This local release includes trip timing, AI alternatives, quantified self-reports and audience-specific community briefs. The public prototype was published earlier. The recording and source in this package show the local release. [Public prototype](https://hawa-household-air.vercel.app) · [Public prototype repository](https://github.com/SawhneySatvik/Hawa)

## Try the local release

Use Node.js 22.12 or newer in the 22.x line. From the folder containing this README:

```sh
npm start
```

Open [the local planner](http://127.0.0.1:4173/) for a city model estimate or [the repeatable winter example](http://127.0.0.1:4173/?demo=1). The Node server binds to loopback. Set `PORT` to use a different port. The planner uses no npm runtime packages.

### Enable real local AI

Install Ollama, then run the following once to obtain the default model:

```sh
ollama pull qwen3:0.6b
```

Start the Ollama application or run `ollama serve` in another terminal. Keep Hawa running. Select **Ask Hawa → School pickup → Make my brief**. A successful local response displays **Local AI · Ollama**. With this household, the travel action is **Combine two errands**. `OLLAMA_MODEL` can override the model name. The reproducible evaluation uses the default model. [Ollama](https://ollama.com/)

### A two-minute reviewer journey

1. Open the Delhi winter example. It shows US AQI 218, “Very unhealthy” and an explicit sample label.
2. Open **Household**, keep private vehicle, and set the indoor priority to **Incense or candles**. The home card becomes **Keep one room smoke-free**.
3. Ask “School pickup is fixed. Can I fit in groceries?” Mark the model’s suggestion as done, then request another change. The dismissed action is excluded from that follow-up.
4. In **Trip timing**, compare a fixed 8 am departure with up to six hours of flexibility. The example moves from 218 at 8 am to 180 at 2 pm. Both hours still carry a pollution concern.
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

**Locally**, Ollama generates one topic under an eligibility grammar. The server maps it to the appropriate household card. **On Vercel**, Google FLAN-T5 Small scores the eligible topics and generates an optional excerpt from the question. Exact-word cues supplement the model scores. The app verifies any excerpt and displays reviewed action text. **Gemini** is an optional gateway configuration. The default hosted path requires no participant API key.

Air readings, date arithmetic, hourly comparisons and impact counts are computed in code. The assistant can suggest a different eligible change on follow-up. If inference fails, the UI identifies the ordinary household plan. [Architecture and inference design](docs/ARCHITECTURE.md)

## Verify it

```sh
npm ci
npm run format:check
npm test
npx playwright install chromium
npm run test:browser
npm run budget
```

The HTTP tests use an ephemeral loopback port. `npm test` also requires Python 3.12. Playwright starts its own local app on port 4287. On Linux CI use `npx playwright install --with-deps chromium`. To use an installed Chrome browser on macOS, run `HAWA_BROWSER=chrome npm run test:browser`. The budget command measures a Git checkout’s tracked files, packed reachable history and compressed first-party front-end assets.

With the local app and Ollama running, `npm run evaluate` makes eight real requests and prints the expected and observed action for each. The same command accepts a deployment URL. Python inference can also be evaluated directly with the same scenarios. [Commands, outcomes and limits](docs/VERIFICATION.md)

## Vercel configuration

Use the directory containing `vercel.json` as the project root. The checked-in `dist/` directory is the static output. The two Node functions provide air data and model orchestration. The Python 3.12 function provides FLAN inference. The runtime downloads digest-verified model files on its first use and reuses the warm sessions. A cold start requires access to the pinned Hugging Face revision.

| Setting | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | Local HTTP port |
| `OLLAMA_MODEL` | `qwen3:0.6b` | Local inference model |
| `HAWA_USE_GEMINI` | Off | Set to `1` for a separately verified Vercel AI Gateway account using runtime credentials |
| `AI_GATEWAY_API_KEY` | Unset | Optional server-only Gemini gateway credential |

With a linked Vercel project, `vercel build` produces local Build Output. An owner choosing to publish can use `vercel deploy --prod`. The newer local release has been built for Vercel. The earlier public prototype has its own URL and revision.

## Assumptions, design and evidence

Hawa uses English, Indian city centres, regional outdoor models and US AQI categories. India’s National AQI uses different thresholds. A lower hourly estimate can remain unhealthy. Household confirmations measure behaviour. Quantifying an individual exposure or a change in pollutant concentration needs other evidence. [Requirements and competitor research](docs/PRODUCT.md)

| Reviewer question | Repository evidence |
| --- | --- |
| How is the code organised and checked? | [Architecture](docs/ARCHITECTURE.md), [CI workflow](.github/workflows/check.yml) |
| Which data leaves the device and how are model outputs bounded? | [Security and privacy](docs/SECURITY.md) |
| What does the model get right in a real run? | [Evaluation scenarios](tests/fixtures/scenarios.json), [verification](docs/VERIFICATION.md) |
| How can someone use it by keyboard or on a phone? | [Accessibility evidence](docs/VERIFICATION.md#accessibility), [browser journeys](tests/browser/journeys.spec.js) |
| How did the challenge and competitor research shape the product? | [Product requirements](docs/PRODUCT.md), [build notes](docs/BUILD-NOTES.md) |
| How can I show or adapt the pitch? | [Narrated recording](media/Hawa-demo.mp4), [PDF deck](media/Hawa-PromptWars.pdf), [editable HTML deck](docs/deck.html), [demo transcript](docs/DEMO.md) |
| Where is the written submission narrative? | [Technical article and LinkedIn drafts](docs/STORY.md) |
