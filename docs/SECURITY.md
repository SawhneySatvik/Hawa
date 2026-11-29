# Security and privacy

## What leaves a device

| Interaction | Information | Destination |
| --- | --- | --- |
| Load or refresh the city | A selected city name. Only fixed city-centre coordinates go upstream. | Hawa’s air endpoint and Open-Meteo. A direct browser retry exposes the browser’s network address to Open-Meteo. |
| Update household, mark done or enter minutes | Profile choices and city/date/action journal | Browser local storage. Anyone sharing the same browser profile can see them. |
| Ask a supported reading, time or impact question | The displayed brief and the question | Processed in the browser. |
| Ask for a routine | Question, coarse profile, city, AQI and dismissed IDs reach the Hawa server | Local Ollama receives the question and an allowed category grammar. Hosted FLAN receives the question and allowed category indices. Optional Gemini receives the validated household context. |
| Ask about an explicit clock constraint | City, forecast mode, question and previous clock limits | Hawa’s ephemeral Google ADK runner. It reads the server-owned forecast. |
| Start Gemini Live | City, mode and language reach Hawa. A one-use token and microphone audio go to Google. | Google Live service. Captions appear in memory and are discarded on dialog replacement. |
| Use device dictation | Audio and language | The browser’s speech service, which may run remotely. A transcript reaches the planner after review and submission. |
| Create or acknowledge a link | Public city snapshot, action, audience, expiry and a random reader ID for acknowledgements | Local SQLite, or the operator’s remote libSQL database. Anyone with a link may open it. |
| Copy a community brief | Selected audience, city, source and reviewed suggestions | Device clipboard on a click. The user chooses whether and where to paste. |

No account, street address, health history or device geolocation is required. The app has no analytics or application-level question history. Infrastructure providers can retain normal request metadata. Clearing this site’s browser data resets settings and the journal.

## Boundaries enforced in code

- Fixed upstream hosts and coordinates constrain air-data requests. A named city is the only public lookup input. Parsed readings must be finite, plausible for the schema and within two hours of the current clock.
- Planning requests require JSON, limit the question to 280 characters and accept only known categories, profile choices and eligible action IDs. Browser origins are checked when present. The local server and Python path cap request bodies at 4 KiB. The hosted Node handler also checks declared length and validates the parsed schema.
- Model output can select a reviewed action and, on supported providers, supply an exact question excerpt. Routine cards render reviewed instructions. Live conversation can contain model errors and is labelled separately. Dynamic content is inserted with text nodes. Dialog HTML comes from application-owned strings.
- The content security policy limits scripts and styles to the application origin. Frames and plugins are disabled. The response also sets MIME sniffing protection, a no-referrer policy, and denies camera and precise location access, and allows same-origin microphone use with browser permission.
- Python dependencies and model files are hash-pinned. Model downloads use a temporary file and atomic replacement after digest verification. A partial download or failed inference produces a labelled failure.
- Configuration, model caches, browser traces and local deployment state are excluded from source control. Optional gateway credentials belong in server environment variables. No client bundle contains a server key. A voice token permits one session for five minutes. Redis caps issuance at 24 per hour across instances. A database transaction caps new shared briefs at 200 per hour.

## Remaining exposure

These anonymous endpoints can receive requests outside the browser. Origin checks help prevent cross-site browser submissions. They do not authenticate API clients. The per-instance inference semaphore bounds concurrent work within a process. It does not impose an account-wide quota across a scaled deployment. A higher-traffic operator can configure Vercel rate controls and spending alerts for their account.

The assistant handles everyday routines. It routes a small set of explicit medical terms to a fixed care message. The vocabulary and English-only matching do not constitute a triage service. An automated accessibility scan and a dependency advisory check each cover specific issues, not all risks.
