# The pickup is fixed. What can a family change on a Delhi smog day?

School pickup is at 3:15. The groceries can wait. A child wants to play cricket. That was the household I had in mind when I built Hawa for PromptWars. An air-quality dashboard can tell a parent the air is very unhealthy. I wanted the next screen to answer a question that still matters after they see the number. Which part of their day can move? [Try the Delhi example](https://hawa-household-air.vercel.app/?demo=1)

## Four in the afternoon

Open the winter example and the morning reading is US AQI 218. The sample label sits beside the number so another person can replay the same day. In the ordinary live flow, Hawa fetches a dated city-centre model estimate from the Copernicus Atmosphere Monitoring Service through Open-Meteo. A model of a city cannot tell someone the particle concentration beside their child's school gate. That distinction is why the landing artwork carries its own label. [Air data documentation](https://open-meteo.com/en/docs/air-quality-api)

Type “I cannot leave before 4 pm.” Google's Agent Development Kit runs the departure planner. Four hourly estimates satisfy that constraint. In order, they are 184, 199, 220 and 233. The public app returns 4:00 pm at 184, labels it Unhealthy and leaves the 3:15 pickup in place. The parent chooses whether to apply it. A lower reading still deserves the category beside it. [Replay the planner](https://hawa-household-air.vercel.app/planner.html?demo=1) · [US AQI categories](https://www.airnow.gov/aqi/aqi-basics/)

## What goes in the journal

During ideation I used Google Antigravity to explore the actions and a source label. One draft suggested numerical pollution reductions I couldn't substantiate. I kept the source label and changed what the app counts. A parent can mark “Combine two errands” as done. Recording one fewer motor trip requires a second confirmation that the family actually cancelled the other drive.

Dinner needs another kind of explanation. Ask about kitchen smoke with the default gas kitchen and the hosted model can select “Steam instead of frying”. The card explains which source changes when the family skips a frying session. To put a number on a change in that room's air, I would need measurements. Someone dealing with settled dust can set that indoor priority and receive a different card. [EPA on indoor particle sources](https://www.epa.gov/indoor-air-quality-iaq/sources-indoor-particulate-matter-pm)

## The test that changed the assistant

I gave the language model a bounded job. Hawa first computes which routines fit the household. Google FLAN-T5 Small ranks eligible routines in the hosted app. The local version uses Ollama through Google ADK. The application owns the clock arithmetic, air reading and journal totals. That made it possible to see a useful failure. The interface tests passed while the first local model run matched only four of eight authored questions. It kept choosing travel for questions about the kitchen or a child's activity.

I shortened the prompt, added examples and constrained the output to eligible categories. The hosted path had its own failure on “dusty living room”, which led to a change in how it recognises cleaning and dust vocabulary. Both final runs matched the eight intended actions on those same development questions. Sixty separate departure cases checked twelve formulations at five clock times. An independent household pilot would test a question those fixtures cannot answer. Can people describe one feasible change and explain their reason after closing the app?

## From one household to a school

A school can copy a brief asking families to keep the pickup gate clear of idling vehicles. The city, index scale and sample label travel with the message. The household's journal stays on its own device. The public release includes typed questions and copyable briefs for schools, neighbours and residents' groups. The local edition also supports voice sessions and expiring shared links. A local Gemini Live session returned audio and a caption for a synthetic text greeting. Microphone accuracy across the seven offered languages still needs testing with speakers. [Open Hawa](https://hawa-household-air.vercel.app/)

# LinkedIn draft

School pickup is at 3:15. The air is very unhealthy. The groceries can wait. What would you move?

I built Hawa for Google for Developers × Hack2skill PromptWars around that family's question. Try typing “I cannot leave before 4 pm.” In the Delhi winter example, four hours still fit. Hawa tells you which has the lowest estimate, explains that the air is still unhealthy and leaves pickup where it was.

The most revealing moment in the build came after the interface tests passed. My first local model matched only four of eight household questions. It kept choosing travel when someone asked about dinner. Revising the prompt and restricting the choices helped. Both final model runs matched those eight examples. I'd like to see what families ask in their own words.

The school brief is my favourite small detail. A parent can copy the pickup-gate request, and the city and sample-data label go with it.

Which routine is easiest for your household to change on a smoggy day? [Try the Delhi example](https://hawa-household-air.vercel.app/?demo=1)

#PromptWars #BuildWithAI #GoogleForDevelopers #Hack2skill
