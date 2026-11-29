# Build notes

## Starting point

The original Hawa prototype had five city examples, household settings, three daily cards, a city refresh, a self-reported journal and a small-model question flow. Earlier project notes record Google Antigravity use during concept exploration. The team retained the idea of a provenance label and omitted unsupported numeric pollution reductions. The enhancement work used Codex, real local Ollama inference and the FLAN model that backs the Vercel path.

## Decisions made during this release

- The competitive review found a useful starting point in hourly forecasts. The UI now asks about a person’s available departure window. The algorithm includes the original hour, handles sparse data and keeps the earliest tie.
- A travel-mode choice alone could leave indoor advice unrelated to the family’s actual concern. A separate indoor-source control now lets a household prioritise cooking, dust, incense or candles.
- Completion flags alone could imply benefits a person never achieved. Hawa now asks separately whether the second motor trip was actually cancelled and how many minutes actually moved indoors.
- A demo using stubbed model calls would miss model-selection failures. The first real local evaluation selected travel for four indoor or activity questions. Shorter few-shot topic generation and an eligible-output grammar moved the same authored scenarios from 4/8 to 8/8.
- The hosted model initially missed “dusty living room.” The topic vocabulary now includes cleaning and dust word forms. The real FLAN implementation matched 8/8 authored scenarios after this change. These development fixtures also serve as regression checks.
- Earlier UI tests covered the successful path. This release adds city-response races, malformed old storage, provider failure, keyboard focus, constrained follow-ups, journal undo and automated accessibility checks.

## Reproduction

Open the source of the actual local model prompt in `lib/ollama.js`, the hosted extraction prompt in `api/prioritize.py` and the shared scenario definitions in `tests/fixtures/scenarios.json`. The current recording exercises an explicit departure limit and an actual local dinner recommendation.

The local Git history uses one branch, `main`. The public repository holds the initial prototype. Later revisions and the submission media are local per the owner’s publishing decision.

## Illustrated edition

The landing image and three routine illustrations are original AI-generated artwork. The interactive fog is drawn separately and does not encode measured particulate concentrations. Google ADK orchestrates the local routine model and the deterministic time comparison. Sixty time cases were committed before the planner implementation. These are twelve authored formulations at five times. SQLite stores explicit community snapshots, while Redis reuses public readings and bounds Live token requests.
