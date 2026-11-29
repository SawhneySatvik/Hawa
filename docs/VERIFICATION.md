# Verification report

**Local release review · 29 November 2026.** The application, browser journeys and recording ran on this machine. The public repository and earlier public production site are prototype references. A Vercel preview exercised the enhanced Python function before the final local refinements.

## Results by evaluation area

| Area | Checked evidence | Result |
| --- | --- | --- |
| Code quality | Prettier across maintained JS, HTML and CSS. HTTP and inference responsibilities have separate modules. | Formatting check passed. Shared action rules are used by the UI and the Node API. |
| Security | API method, origin, JSON, size and eligible-output checks. Failure and busy paths in Python. Direct and transitive release advisories checked via PyPI, plus npm audit at install. | Negative-path tests passed. At review time the 22 pinned Python releases had no active advisories reported by PyPI. npm reported zero known vulnerabilities in the installed JS tree. |
| Efficiency | Browser shell with no third-party runtime assets. `npm run budget` measures tracked bytes, packed Git history and gzip bytes for each static file. `/api/air` bounds the forecast and sets explicit cache headers. | First-party compressed static assets were about 20 KB. The repository budget gate requires both tracked data and packed history to remain below 10,000,000 bytes. |
| Testing | 14 Node tests, 3 Python tests, 11 browser scenarios and two real model runs on eight authored scenarios each. | Core, browser and model checks passed. The demo uses actual Ollama output and a real city refresh. |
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
| `.github/workflows/check.yml` | Reproducible CI recipe with read-only repository permissions and revision-pinned setup actions. The release tests were executed locally. |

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

The eight questions are authored development and regression scenarios. The numbers describe these runs. Unseen wording, ambiguous requests, other languages and other models can produce different choices. The optional Gemini account path has no live evaluation in this release.

## Accessibility

Chromium ran axe rules tagged WCAG 2/2.1 A and AA plus available 2.2 AA checks at 320, 390 and 1280 CSS pixels. At 390 pixels the test also opened Household, Ask Hawa and Share. The browser assertions checked for horizontal overflow. A keyboard test verified the skip link, dialog opening, Tab navigation, Escape and focus restoration. The journal test checked focus after re-rendering a marked card.

The hourly visual has an equivalent table. Colour is accompanied by a written air category. Form controls have labels, source indicators are text, and AI/refresh status changes use live regions. The review did not include a human screen-reader study or a full WCAG conformance audit.

## Release evidence

The public preview returned a real Google FLAN-T5 response to the fictional school-pickup question, selecting the travel category and returning a grounded phrase. The final local release built with `vercel build`, producing static output and the air, plan and prioritise functions. The package contains the current implementation and evidence. The externally published prototype is at Git commit `872d752` on the sole public branch `main`.

The recording is 1280 × 800 H.264 video with AAC narration and a selectable English subtitle track. The slide deck is an eight-page PDF with a local, editable HTML source and captured interface images. No competition form was submitted as part of this release.
