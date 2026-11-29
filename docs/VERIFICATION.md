# Verification report

**Production release review · 29 November 2026.** The Vercel production deployment `dpl_61EuxPb2J5RxRqJ2JWvTPCC9MK7x` serves the landing page and household planner. The GitHub repository still holds the earlier public prototype. [Open Hawa](https://hawa-household-air.vercel.app)

## Public release checks

| Check | Observed result |
| --- | --- |
| Published assets | All 40 static files matched the reviewed copies byte for byte, including the homepage and planner. The homepage returned the expected Content Security Policy. |
| Desktop and phone | Chrome at 1366 and 390 pixels opened the demo homepage, selected Mumbai, entered the planner, received a typed answer and opened a copyable neighbourhood brief. Both journeys completed without a page error. |
| Forecast and AI | The public endpoint returned a current Delhi model estimate with 12 hourly values. Google ADK returned the expected departure for a 4 pm lower bound in the Delhi example. Google FLAN-T5 selected the expected action for all eight authored household scenarios. |
| Disabled features | Public configuration reported voice and shared links off. The planner hid both controls. Token issuance and shared-link creation each returned HTTP 503. The app continued to offer typed questions and copyable briefs. |
| Local Gemini Live | The local server issued a one-use token for `gemini-3.8-live`. A real constrained WebSocket session returned audio and an output caption for a synthetic text greeting. This check used no microphone. |


## Results by evaluation area

| Area | Checked evidence | Result |
| --- | --- | --- |
| Code quality | Prettier across maintained JS, HTML and CSS. HTTP and inference responsibilities have separate modules. | Formatting check passed. Shared action rules are used by the UI and the Node API. |
| Security | API method, origin, JSON, size and eligible-output checks. Failure and busy paths in Python. Direct and transitive release advisories checked via PyPI, plus npm audit at install. | Negative-path tests passed. At review time the 22 pinned Python releases had no active advisories reported by PyPI. npm reported zero known vulnerabilities in the installed JS tree. |
| Efficiency | Browser shell with no third-party runtime assets. `npm run budget` measures tracked bytes, packed Git history and gzip bytes for each static file. `/api/air` bounds the forecast and sets explicit cache headers. | Maintained browser code totals about 49 KB gzipped. The desktop Delhi cover is 100 KB and the bundled DM Sans font is 37 KB. The browser selects the portrait or landscape city image for the viewport. Three routine illustrations load lazily. The repository budget gate requires both tracked data and packed history to remain below 10,000,000 bytes. |
| Testing | 22 Node tests, 3 Python tests, 29 browser journeys, 60 departure cases through the ADK runner and two real model runs on eight authored scenarios each. | Core, browser and model checks passed. The earlier narrated recording includes actual local Ollama output, Google ADK tools and a persistent local community link. The city-view clip captures the redesigned interface. |
| Accessibility | Keyboard navigation, modal focus and return, accessible table, explicit data labels, reflow and axe scans. | No violations reported in the scanned states. Details below. |
| Problem alignment | Five cities, three household groups, three travel modes, two fuels and four indoor priorities. Essential-trip timing, three audience briefs and self-reported quantities. | A rules test covers 72 household combinations at seven AQI values. A browser journey changes settings, logs details, reloads, switches city and undoes a choice. |

## Automated checks

Run the commands in the README from a fresh checkout. The ordinary test suites are deterministic and can run without air-provider or model credentials after the browser and test dependencies are installed.

| Suite | What failures it can catch |
| --- | --- |
| `tests/logic.test.js` | AQI boundaries, sensitive household logic, profile repair, stale or malformed readings, missing hours, fixed schedules, tie handling, India-local midnight, legacy journal data, private sharing and model-output validation |
| `tests/http.test.js` | Real HTTP entry points, MIME and security headers, error status, provider failures and cache policy |
| `tests/test_inference.py` | Python endpoint limits, schemas, exact-quote validation, concurrency rejection and capacity release after failure |
| `tests/browser/journeys.spec.js` | User-visible flows, model fallbacks, stale city races, labelled sample sharing, copy behaviour, persistent counters, local answers, responsive widths, focus and accessibility |
| `tests/browser/landing.spec.js` | Regular and demo entry points, city handoff, returning home, older deep links, static navigation without JavaScript and accessibility at phone and desktop widths |
| `tests/browser/city-view.spec.js` | Forecast selection, cancellation, fixed-pickup conflict, reduced motion, responsive artwork, fallback with missing hours or artwork, late image responses, switching to voice, direct questions and undo |
| `.github/workflows/check.yml` | Reproducible CI recipe with read-only repository permissions and revision-pinned setup actions. The release tests were executed locally. |

## Planner, voice and persistence

| Check | Observed result |
| --- | --- |
| Sixty frozen departure scenarios | `npm run eval:planner` passed 60/60. Twelve authored English formulations at five clock times check the parsed bounds, eligible-hour count, minimum and earliest tie, or a clarification when the user specifies a finish deadline. The questions were committed before the implementation. |
| Additional time and language boundaries | Ambiguous hours, same-hour pickup, cross-midnight exclusion, a negated “until” and one equivalent departure phrase across seven language choices passed. This is limited phrase coverage, not a language fluency benchmark. |
| SDK request | A transport fixture captured the Google Gen AI SDK request. It contained a one-use token request, the locked model, city provenance, chosen language and both transcription settings. |
| Audio and dictation | A browser WebSocket fixture exercised PCM input, audio playback and interruption, captions, editable text and microphone release on dismissal. A browser recognition fixture supplied Bengali text to the real local time planner. No-key fallback passed. A separate authenticated local session sent a short synthetic text prompt through a constrained Gemini Live connection and received audio and an output caption. Native dictation accuracy and conversation quality remain unmeasured. |
| Redis | A real disposable Redis server recorded one upstream fetch for two reads, TTL expiry, rate limiting, and successful forecast retrieval after Redis stopped. |
| Persistence | A file-backed SQLite database was reopened and checked. A transaction prevented a repeated acknowledgement from being counted twice. Expired links stopped resolving. A two-browser HTTP journey created, opened, acknowledged and reloaded a school link. |
| Dependency and package checks | A compatible override for the affected ADK transitive dependency paths brought the npm advisory count to zero on the reviewed lockfile. `npm run format:check`, `git diff --check` and the Vercel local build passed. |

The local model and frozen clock cases test different things. The first asks a generative model to rank eligible routines. The second exercises deterministic tools inside an actual Google ADK invocation. Neither measures a change in outdoor concentration, personal dose or health.

## Real AI evaluation

Start Ollama with the default model and run Hawa. Then run:

```sh
npm run evaluate
```

To evaluate FLAN directly with its actual weights and the same scenario file:

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install --require-hashes -r requirements.txt
.venv/bin/python -m scripts.evaluate_flan
```

The first run downloads the three pinned model artifacts. `requirements.in` lists the direct dependencies. The committed Linux Python 3.12 lock includes transitive versions and package hashes. The same lock was installed and the inference code exercised on Apple Silicon during review.

| User intent | Household detail | Expected action | Ollama | FLAN topic → action |
| --- | --- | --- | --- | --- |
| Groceries around fixed pickup | Private vehicle | Combine two errands | Matched | Matched |
| Bus commute | Public transit | Keep the shared ride | Matched | Matched |
| Children playing cricket | Children, US AQI 218 | Move play indoors | Matched | Matched |
| Kitchen smoke at dinner | Gas | Steam instead of frying | Matched | Matched |
| Dusty living room | Settled dust priority | Wipe away settled dust | Matched | Matched |
| Walk to a train | Walking | Use a quieter street | Matched | Matched |
| Incense indoors | Incense priority | Keep one room smoke-free | Matched | Matched |
| Fixed car trip, outdoor play | Travel action already declined | Move play indoors | Matched | Matched |

The eight questions are authored development and regression scenarios. The numbers describe these runs. Unseen wording, ambiguous requests, other languages and other models can produce different choices. The optional Gemini AI Gateway routine-ranking path was outside this release check.

## Accessibility

Chromium ran axe rules tagged WCAG 2/2.1 A and AA plus available 2.2 AA checks at 320, 390 and 1280 CSS pixels. At 390 pixels the test also opened Household, Ask Hawa and Share. Voice and the expanded city view received separate scans at 320 pixels. A reload also verifies the saved pause preference. The browser assertions checked for horizontal overflow. A keyboard test verified the skip link, dialog opening, Tab navigation, Escape and focus restoration. The journal test checked focus after re-rendering a marked card.

The hourly visual has an equivalent table. Colour is accompanied by a written air category. Form controls have labels, source indicators are text, and AI/refresh status changes use live regions. The review did not include a human screen-reader study or a full WCAG conformance audit.

## Release evidence

The public preview returned a real Google FLAN-T5 response to the fictional school-pickup question, selecting the travel category and returning a grounded phrase. A local Vercel preview build succeeded with static assets, five Node functions and one Python function. Remote libSQL and managed Redis were outside the release check. The package contains the current implementation and evidence. The GitHub prototype is at commit `872d752` on the public branch `main`. The production site uses the reviewed release above.

The recording is 1280 × 800 H.264 video with AAC narration and a selectable English subtitle track. The slide deck is an eight-page PDF with a local, editable HTML source and captured interface images. No competition form was submitted as part of this release.
