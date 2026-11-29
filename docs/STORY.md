# Technical article draft

## What a family can change on a Delhi smog day

School pickup is fixed. An evening trip to the grocer often has more flexibility. That difference shaped Hawa, my PromptWars urban air-quality assistant. I wanted a family to finish a visit knowing which part of its own day it could change and why that choice matters.

A forecast can give the impression that an outdoor activity becomes safe as soon as the number falls. In Hawa’s illustrative Delhi winter day, delaying an essential errand by up to six hours changes the model example from US AQI 218 to 180. The second number is lower and still unhealthy. The planner keeps both the size of the difference and the remaining concern visible. Live city estimates come from the Copernicus Atmosphere Monitoring Service through Open-Meteo, and Hawa shows their time and scale. [Open-Meteo air-quality documentation](https://open-meteo.com/en/docs/air-quality-api) · [AirNow AQI categories](https://www.airnow.gov/aqi/aqi-basics/)

The same question can have different answers in different households. A private-vehicle user might combine two errands. Someone who already rides the bus can keep the existing shared journey. At home, the important source might be cooking fumes, settled dust or incense. Hawa starts with a small set of actions that fit these settings, then asks a language model which action best fits the person’s question.

One change came directly from testing. In the first local model run, four of eight authored questions received the wrong category. Tests with mocked responses had passed. I shortened the prompt, gave the model a few examples and constrained its output to eligible categories. Both the local model and the final FLAN implementation matched all eight development scenarios. That result describes a small regression suite. A family using different language or asking about multiple priorities can still need another suggestion.

Hawa also asks what someone actually did. Marking a travel recommendation complete is one piece of information. Confirming that the family cancelled a separate motor trip is another. Likewise, twenty minutes of play moved indoors is something a parent can report. A percentage change in the child’s inhaled dose would need measurements the app does not have.

A family can now give Hawa an explicit departure limit in the planner. Google ADK compares the available city hours, keeps the school pickup fixed and lets the family review the proposed change. The voice interface adds editable captions and seven conversation languages. I tested its transport with a simulated session. Authenticated Gemini audio still needs a live trial.

A seven-day community brief carries the city, source and an action for a school or residents’ group. The household’s journal stays on its own device. The question I would ask in a pilot is whether a parent can explain one feasible change in their own words after closing the planner.

# LinkedIn draft

What can a Delhi family change on a smoggy day when school pickup still has to happen?

For Google for Developers × Hack2skill PromptWars, I built Hawa around that question. A household can compare departure times for an essential trip, choose a way to reduce indoor smoke, ask an AI assistant which change fits its day and share a source-labelled brief with a school group.

My favourite finding came from running the actual local model. The UI tests passed, but the model still picked travel for several indoor questions. Changing how the model selected an eligible routine moved the same eight authored scenarios from four matches to eight. The recording shows a real model response and a family confirming a cancelled trip.

What is one change your household has managed to keep during winter smog?

#PromptWars #BuildWithAI #GoogleForDevelopers #Hack2skill
