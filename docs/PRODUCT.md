# Product requirements and competitive research

A caregiver in Delhi needs to pick up a child at a fixed time. The groceries, evening game and incense in the living room are flexible. A residents’ group can coordinate one change across several households. Hawa gives each person a short decision they can act on and a reason they can explain.

## The chosen vertical

PromptWars Virtual Challenge 06, Urban Air Quality Assistant. The user is a family or community member navigating severe winter smog and everyday urban pollution. A first visit should answer three questions. What is the city estimate? What part of my routine could change? What would that choice directly change?

## Comparable products

This is a feature review of the publishers’ materials. It covers the cited features. It does not establish that a competitor lacks a capability.

| Product | Published capability | Decision for Hawa |
| --- | --- | --- |
| CPCB SAMEER | Ambient air readings and public air-pollution complaints. [Government of India description](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1989207) | Link to official Indian observations. Label the CAMS feed’s US AQI scale beside the number and in the community brief. |
| IQAir AirVisual | Station forecasts include three-hour segments and a seven-day view. [IQAir forecast guide](https://www.iqair.com/support/knowledge-base/how-can-i-access-air-quality-forecasts-through-the-airvisual-app-and-website) | Ask when an essential errand can actually move. Compare only hours inside the chosen window, including a fixed departure. |
| AirNow | Current and forecast AQI with health guidance and activity resources. [AirNow mobile app](https://www.airnow.gov/airnow-mobile-app/) · [AQI categories](https://www.airnow.gov/aqi/aqi-basics/) | Put a plain-language category beside each reading and keep the remaining pollution concern visible when comparing hours. |

The household planner won out over a street map because regional model cells cannot resolve a quieter side street. A blank chat would require the family to formulate a useful question before seeing a plan. Hawa opens with a city brief and gives the assistant three already-feasible choices to work with.

## Acceptance criteria

| Household decision | Behaviour a reviewer can observe |
| --- | --- |
| Understand today’s reading | See the selected city, US AQI, PM₂.₅ units, data mode and date/time of a model reading. An unavailable feed clearly identifies the illustrative scenario or retained dated estimate. |
| Get a feasible routine | Changing travel mode, household type, cooking setup or priority source changes the applicable card. Children and older adults receive the indoor activity option at US AQI above 100, adults above 150. |
| Keep essential commitments | A fixed departure stays fixed. A flexible window compares supplied forecasts from departure through the chosen limit. Ties keep the earliest eligible hour. |
| Ask a practical question | A real language model selects an eligible routine. A declined card is excluded on the next turn. Each response names its mode. Data and impact questions use the displayed data directly. |
| Explain the choice | Each card explains the underlying mechanism. The journal can count a cancelled motor trip and outdoor minutes moved only after explicit household confirmation. |
| Coordinate a community | A school, neighbours and a residents’ group receive different suggested group actions. The share text preserves city, scale and provenance and omits personal inputs and private counts. |
| Use it on a small screen | Bottom navigation reaches the planner, assistant, routines and journal. A text table accompanies the hourly visual and keyboard controls reach the same hours. |

## Product assumptions and limits

- Five city centres cover the pilot. All times and daily counters use India Standard Time. Written guidance is English. Seven languages can be selected for voice. Scripted time phrases are checked for all seven.
- The 12-hour planning horizon is short enough for a daily errand. Windows permit 0, 2, 4 or 6 hours of delay. A lower estimate can still sit in an unhealthy band.
- City data describes outdoor conditions. A household’s indoor air, a specific street and an individual’s exposure each require additional evidence. A city reading cannot diagnose symptoms.
- Hawa records three types of behaviour. The optional quantities describe what a household reports doing. Distance, fuel, ventilation and air exchange would be needed to estimate emissions or indoor concentration changes.
- The sample uses a fixed fictional hourly curve. It remains available after the page has loaded when a data or model service is unavailable. A first-ever visit still requires a server or local copy.
- A household pilot could observe whether people can distinguish a sample from a city estimate, choose a feasible change and explain its effect. No adoption or health-outcome study has been conducted.

## Interaction and service acceptance

| Journey | Acceptance |
| --- | --- |
| Explore the city | Five cities have individual panoramas and phone portraits. Pointer or touch movement parts drifting haze. Pause and clear are keyboard accessible. Reduced motion keeps the scene still. |
| Plan from the expanded city view | Scrubbing an hour reveals its forecast US AQI, category and IST time. Applying returns to the planner with the chosen time. A fixed school pickup blocks conflicting selections. |
| Compare a flexible errand | The range, forecast highlight and accessible departure select stay in sync. Pickup can be edited or cleared. A conflicting departure is flagged. |
| Speak and confirm | Starting audio is explicit. A transcript can be edited before it enters the planner. The no-key experience offers typing and browser dictation where available. |
| Use the time agent | “I cannot leave before 4 pm” returns 4 pm in the Delhi example and retains the fixed pickup. An ambiguous clock or an arrival deadline prompts for clarification. |
| Share a decision | A second browser can read an expiring audience brief and acknowledge it. Repeated acknowledgement from one reader counts once. |
