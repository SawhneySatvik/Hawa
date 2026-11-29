# Hawa

A household air journal for PromptWars Virtual Challenge 06. Select an Indian city, review a winter-smog scenario, change household settings and ask which routine change best fits a constraint. Every action explains its effect. Completion counts are self-reported and scoped to the city and day in India.

## Run locally

Requires Node.js 22 or newer. From this directory run `npm start`, then open http://127.0.0.1:4173. There are no npm dependencies. Set PORT to use a different local port.

The initial brief works without network access. **Refresh air data** requests current model estimates from Open-Meteo/CAMS. If the request fails, the screen retains its previous, labelled reading.

For **Ask Hawa**, install Ollama, run `ollama pull qwen3:0.6b`, and start Ollama locally. The model uses the loopback API at 127.0.0.1:11434. OLLAMA_MODEL can select another installed model. On Vercel the default uses Google FLAN-T5 Small in a Python function. It downloads digest-verified, pinned ONNX weights on a cold start and scores the question against the three routine categories. FLAN-T5 decoder scores and exact topic cues choose the corresponding eligible household action. For optional Gemini 2.5 Flash Lite through a verified Vercel AI Gateway account, set HAWA_USE_GEMINI=1 to use runtime OIDC, or set a server-side AI_GATEWAY_API_KEY. If generation fails, the assistant displays the household plan with a fallback label.

## Architecture and privacy

- dist/model.js defines five city centres, sample readings, household inputs, action eligibility, AQI bands and impact explanations.
- dist/app.js handles the current model request, household form, check-offs, community brief and assistant interface. The household profile and check-offs live in browser storage. The question is sent on submit and Hawa does not add it to local storage.
- api/prioritize.py runs the self-hosted Google model. Input stays on the deployment. The public weights are the Apache-2.0 [FLAN-T5 Small model](https://huggingface.co/google/flan-t5-small) in [quantized ONNX format](https://huggingface.co/Xenova/flan-t5-small).
- api/plan.js validates inputs and asks the language model for an eligible action ID and a phrase from the question. The server verifies the ID and quote. Reviewed text explains the chosen action. Air readings and impact counts are computed outside the model.
- server.js provides a loopback development server. Vercel serves the dist directory and Node API in production. Static-only hosting supports the planner but needs a separately configured API for generation.
- dist/art.js draws the original city illustration locally. The panorama is decorative.

## Try the demo

Open the Delhi sample. In Household select family with children, private vehicle and gas cooking. Ask “I need groceries on the way home from school pickup.” Mark the selected change as done, inspect the daily counts and copy the community brief. Change the travel mode to public transit and confirm the travel action changes. Use Refresh air data to move from the sample to current estimates.

Data and guidance attribution are available in the app under Sources and how Hawa works. Follow local advisories for official instructions.
