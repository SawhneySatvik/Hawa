import { $, dialog, element, setOptions } from "./ui.js";
import { languages } from "./languages.js";
import { connectLive } from "./live-session.js";
export function openVoice(city, mode, submit) {
  dialog(
    "Talk to Hawa",
    '<p>Talk through an errand or ask about the air in your city.</p><label class="field">Conversation language<select id="voice-language"></select></label><div class="voice-controls"><button id="start-live" class="primary">Start Gemini Live</button><button id="dictate" class="outline">Dictate a question</button><button id="stop-voice" class="outline" disabled>Stop microphone</button><p id="voice-status" role="status">Gemini Live sends microphone audio to Google. Device dictation uses your browser’s speech service.</p></div><details id="captions" open><summary>Conversation captions</summary><div id="voice-lines" role="log" aria-live="off"></div></details><label class="field">Review your question<textarea id="voice-text" rows="3" maxlength="280"></textarea></label><button id="use-question" class="primary">Open in planner</button>',
  );
  const start = $("start-live"),
    dictate = $("dictate"),
    stop = $("stop-voice"),
    lang = $("voice-language"),
    status = $("voice-status"),
    input = $("voice-text");
  setOptions(
    lang,
    Object.entries(languages).map(([code, name]) => [name, code]),
  );
  const examples = {
    "en-IN": "I can leave from 4 pm.",
    "hi-IN": "शाम ४ बजे के बाद",
    "bn-IN": "বিকেল ৪টার পরে",
    "mr-IN": "संध्याकाळी ४ नंतर",
    "ta-IN": "மாலை ௪ மணிக்குப் பிறகு",
    "te-IN": "సాయంత్రం ౪ గంటల తర్వాత",
    "gu-IN": "સાંજે ૪ વાગ્યા પછી",
  };
  lang.onchange = () => {
    input.placeholder = examples[lang.value];
    input.lang = lang.value;
  };
  lang.onchange();
  const Recognizer = window.SpeechRecognition || window.webkitSpeechRecognition;
  dictate.hidden = !Recognizer;
  let liveAvailable = false;
  start.disabled = true;
  let controller,
    recognizer,
    closed = false,
    lastSpeaker = "",
    lastLine,
    asked = "";
  function controls(active) {
    start.disabled = active || !liveAvailable;
    lang.disabled = dictate.disabled = active;
    stop.disabled = !active;
  }
  function end(message) {
    controller?.abort();
    controller = undefined;
    if (recognizer) {
      recognizer.onend = null;
      recognizer.abort();
      recognizer = undefined;
    }
    controls(false);
    if (!closed) status.textContent = message;
  }
  function transcript(speaker, text) {
    if (lastSpeaker !== speaker) {
      lastSpeaker = speaker;
      lastLine = element("p", speaker + " · ");
      $("voice-lines").append(lastLine);
      if (speaker === "You") asked = "";
    }
    lastLine.append(document.createTextNode(text));
    if (speaker === "You") {
      asked += text;
      input.value = asked.slice(0, 280);
    }
  }
  const dispose = () => {
    closed = true;
    end("");
    window.removeEventListener("pagehide", dispose);
  };
  window.addEventListener("pagehide", dispose);
  $("dialog").addEventListener("close", dispose, { once: true });
  fetch("/api/voice", { signal: AbortSignal.timeout(4000) })
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((data) => {
      if (closed) return;
      liveAvailable = Boolean(data.available);
      start.disabled = !liveAvailable || !stop.disabled;
      if (!liveAvailable) {
        start.textContent = "Gemini Live unavailable";
        dictate.className = "primary";
        if (stop.disabled)
          status.textContent =
            "Gemini Live is not configured here. " +
            (Recognizer
              ? "Dictate with your browser’s speech service, or type below."
              : "Type a question below.");
      }
    });
  stop.onclick = () => end("Microphone off. Review or edit your question.");
  start.onclick = () => {
    controls(true);
    lastSpeaker = "";
    status.textContent = "Connecting to Gemini Live…";
    controller = new AbortController();
    connectLive({
      city,
      mode,
      language: lang.value,
      signal: controller.signal,
      onTranscript: transcript,
      onStatus: (m) => (status.textContent = m),
      onEnd: end,
    });
  };
  dictate.onclick = () => {
    controls(true);
    lastSpeaker = "";
    try {
      recognizer = new Recognizer();
      recognizer.lang = lang.value;
      recognizer.interimResults = false;
      recognizer.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++)
          if (e.results[i].isFinal)
            transcript("You", e.results[i][0].transcript);
      };
      recognizer.onerror = (e) =>
        end(
          e.error === "not-allowed"
            ? "Microphone access was declined. Type below."
            : "Dictation unavailable. Type below or retry.",
        );
      recognizer.onend = () => end("Microphone off. Review your question.");
      recognizer.start();
      status.textContent = "Device microphone on · Listening.";
    } catch {
      end("Dictation is unavailable in this browser. Type below.");
    }
  };
  $("use-question").onclick = () => {
    const q = input.value.trim();
    if (!q) {
      status.textContent = "Type or dictate a question first.";
      input.focus();
      return;
    }
    $("dialog").addEventListener("close", () => submit(q), { once: true });
    $("dialog").close();
  };
}
