import {
  actions,
  audiences,
  categories,
  cities,
  communityBrief,
  fields,
  household,
  level,
  options,
} from "./model.js";
import { airStamp, dayInIndia, fetchedAir, sampleAir } from "./air.js";
import {
  loadLog,
  loadSettings,
  logKey,
  read,
  totals,
  validAmount,
  write,
} from "./state.js";
import { $, dialog, element, notice, setOptions } from "./ui.js";
import { openAssistant } from "./assistant.js";
import { openVoice } from "./voice.js";
import { attachShareLink, showSharedBrief } from "./community.js";
import { showForecast } from "./forecast.js";
import "./workspace.js";
import { showCityScene, leaveCityView } from "./city-view.js";

const entry = new URLSearchParams(location.search);
const capabilities = fetch("/api/features", {
  signal: AbortSignal.timeout(5000),
})
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}));
capabilities.then((flags) => {
  $("talk").hidden = $("hero-talk").hidden = flags.voice !== true;
});
let { city, profile } = loadSettings();
if (Object.hasOwn(cities, entry.get("city"))) {
  city = entry.get("city");
  write("city", city);
}
if (entry.get("demo") === "1") {
  for (const link of document.querySelectorAll("[data-home]"))
    link.href = "/?demo=1";
}
let log = loadLog(read("log", {}));
write("log", log);
let air = sampleAir(city);
let request;
let usingExample = entry.get("demo") === "1";
let day = dayInIndia();
const getCards = () => actions(profile, air.aq);
const key = (id) => logKey(dayInIndia(), city, id);

function renderPlan() {
  $("summary").textContent = [
    profile.household,
    profile.travel,
    profile.cooking + " cooking",
  ].join(" · ");
  $("cards").replaceChildren(
    ...getCards().map((card) => {
      const article = element("article", undefined, "card");
      const top = element("div", undefined, "cardtop");
      top.append(element("span", categories[card.group], "tag"));
      const body = element("div", undefined, "body");
      const why = element("details");
      why.append(
        element("summary", "Why it matters"),
        element("p", card.impact),
      );
      body.append(
        element("h3", card.title),
        element("p", card.instruction),
        why,
      );
      const done = Boolean(log[key(card.id)]);
      article.dataset.done = String(done);
      const button = element(
        "button",
        done ? "✓  Done today" : "＋  Mark as done",
      );
      button.dataset.id = card.id;
      button.setAttribute(
        "aria-label",
        (done ? "Done today: " : "Mark as done: ") + card.title,
      );
      button.setAttribute("aria-pressed", String(done));
      button.onclick = () => {
        if (log[key(card.id)]) delete log[key(card.id)];
        else log[key(card.id)] = { group: card.group, amount: 0 };
        saveLog();
        $("cards")
          .querySelector('[data-id="' + card.id + '"]')
          .focus();
        notice(
          card.title +
            (done
              ? " removed from today’s changes."
              : " added to today’s changes."),
        );
      };
      const illustration = element("div", undefined, "routine-print");
      const image = element("img");
      image.alt = "";
      image.loading = "lazy";
      image.width = 450;
      image.height = 450;
      image.src = "/" + ["travel", "activity", "home"][card.group] + ".webp";
      illustration.append(image);
      article.append(illustration, top, body, button);
      return article;
    }),
  );
  $("routine-count").textContent =
    getCards().filter((c) => Boolean(log[key(c.id)])).length + " of 3 done";
  const { counts, minutes, trips } = totals(log, dayInIndia(), city);
  $("ledger").replaceChildren(
    ...["travel changes", "activity changes", "indoor changes"].map(
      (label, i) => {
        const row = element("div");
        row.append(element("b", counts[i]), label);
        return row;
      },
    ),
  );
  $("amounts").textContent = [
    trips ? "1 separate motor trip cancelled" : "",
    minutes ? minutes + " outdoor minutes moved indoors" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  $("details").hidden = !(log[key("combine")] || log[key("indoor")]);
}
function saveLog() {
  write("log", log);
  renderPlan();
}
function renderAir() {
  $("source").textContent =
    air.mode === "sample" ? "ILLUSTRATIVE WINTER DAY" : "CITY MODEL ESTIMATE";
  $("city-title").textContent = city;
  $("aq").textContent = air.aq;
  $("level").textContent = level(air.aq);
  document
    .querySelector(".cover")
    .style.setProperty(
      "--hazard",
      air.aq <= 50
        ? "#b7e9c3"
        : air.aq <= 100
          ? "#f5df96"
          : air.aq <= 150
            ? "#ffc290"
            : air.aq <= 200
              ? "#ffc0ac"
              : "#f7bfde",
    );
  $("advice").textContent =
    air.aq > 150
      ? "Keep strenuous activity in a cleaner indoor space. Group essential trips together."
      : air.aq > 100
        ? "Plan outdoor time with care, especially for anyone sensitive to pollution."
        : "Check local conditions before your next outing.";
  $("pm").textContent = "PM₂.₅  " + air.pm + " µg/m³";
  $("stamp").textContent = airStamp(air, city);
  $("sample").hidden = air.mode === "sample";
  renderPlan();
  showForecast(air);
  showCityScene(city, air);
}
async function refresh() {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  usingExample = false;
  $("live").disabled = true;
  $("live").textContent = "Updating…";
  $("air-status").textContent = "Checking the city model for " + city + "…";
  try {
    const next = await fetchedAir(city, controller.signal);
    if (controller.signal.aborted) return;
    air = next;
    renderAir();
    $("air-status").textContent = "";
    notice("City model estimate updated.");
  } catch {
    if (controller.signal.aborted) return;
    $("air-status").textContent =
      air.mode === "sample"
        ? "City data is unavailable. Showing the labelled winter example."
        : "Refresh unavailable. Showing the previous estimate at the time above.";
  } finally {
    if (!controller.signal.aborted) {
      $("live").disabled = false;
      $("live").textContent = "Refresh air data";
    }
  }
}
$("live").onclick = refresh;
$("sample").onclick = () => {
  request?.abort();
  usingExample = true;
  air = sampleAir(city);
  renderAir();
  $("live").disabled = false;
  $("live").textContent = "Refresh air data";
  $("air-status").textContent = "";
};
setOptions(
  $("city"),
  Object.keys(cities).map((c) => [c, c]),
);
$("city").value = city;
$("city").onchange = () => {
  request?.abort();
  city = $("city").value;
  if (entry.has("city")) {
    const url = new URL(location.href);
    url.searchParams.set("city", city);
    history.replaceState(history.state, "", url);
  }
  write("city", city);
  air = sampleAir(city);
  $("live").disabled = false;
  $("live").textContent = "Refresh air data";
  $("air-status").textContent = "";
  renderAir();

  if (!usingExample) refresh();
};

$("house").onclick = () => {
  dialog(
    "Household settings",
    '<form id="settings"><div id="fields"></div><button class="primary">Save household</button></form>',
  );
  for (const [name, values] of Object.entries(options)) {
    const field = element("label", fields[name], "field");
    const select = element("select");
    select.name = name;
    setOptions(
      select,
      values.map((v) => [v, v]),
    );
    select.value = profile[name];
    field.append(select);
    $("fields").append(field);
  }
  $("settings").onsubmit = (e) => {
    e.preventDefault();
    profile = household(Object.fromEntries(new FormData(e.target)));
    write("profile", profile);
    renderPlan();
    $("dialog").close();
    notice("Household plan updated.");
  };
};
function askHousehold(prefill = "", submitOnOpen = false) {
  openAssistant({
    city,
    profile,
    air,
    prefill,
    submitOnOpen,
    cards: getCards(),
    timing: $("window-result").textContent,
    impact: () => totals(log, dayInIndia(), city),
    isDone: (c) => Boolean(log[key(c.id)]),
    complete: (c) => {
      log[key(c.id)] ??= { group: c.group, amount: 0 };
      saveLog();
    },
  });
}
$("quick-ask").onsubmit = (e) => {
  e.preventDefault();
  const question = $("quick-query").value.trim();
  askHousehold(question, Boolean(question));
};
$("talk").onclick = $("hero-talk").onclick = () =>
  leaveCityView(() => openVoice(city, air.mode, askHousehold));
$("nav-ask").onclick = () => askHousehold();
$("details").onclick = () => {
  const dayAtOpen = dayInIndia();
  dialog(
    "Add impact details",
    '<p>Record what actually changed today. You can leave either detail blank.</p><form id="metrics"><div id="metric-fields"></div><button class="primary">Save details</button></form>',
  );
  if (log[key("combine")]) {
    const label = element("label", undefined, "check-field");
    const input = element("input");
    input.type = "checkbox";
    input.name = "trip";
    input.checked = log[key("combine")].amount === 1;
    label.append(input, "I cancelled one separate motor trip.");
    $("metric-fields").append(label);
  }
  if (log[key("indoor")]) {
    const label = element(
      "label",
      "Minutes of outdoor activity moved indoors",
      "field",
    );
    const input = element("input");
    input.type = "number";
    input.min = 1;
    input.max = 240;
    input.name = "minutes";
    input.placeholder = "1–240 minutes";
    input.value = log[key("indoor")].amount || "";
    label.append(input);
    $("metric-fields").append(label);
  }
  $("metrics").onsubmit = (e) => {
    e.preventDefault();
    if (dayAtOpen !== dayInIndia()) {
      $("dialog").close();
      renderPlan();
      notice("A new day has started.");
      return;
    }
    const form = new FormData(e.target),
      minutes = Number(form.get("minutes"));
    if (log[key("combine")])
      log[key("combine")].amount = form.has("trip") ? 1 : 0;
    if (log[key("indoor")])
      log[key("indoor")].amount = validAmount("indoor", minutes) ? minutes : 0;
    saveLog();
    $("dialog").close();
    notice("Impact details saved.");
  };
};

$("share").onclick = () => {
  dialog(
    "Share today’s plan",
    '<label class="field">Who is the brief for?<select id="audience"></select></label><label class="field">Community brief<textarea id="sharetext" rows="9" readonly></textarea></label><button id="copy" class="primary">Copy brief</button><p id="copy-status" role="status"></p><div id="link-tools" hidden><hr><p>Create a seven-day link with the city reading and one group action. Anyone with the link can acknowledge it.</p><button id="create-link" class="outline">Create shared link</button><p class="saved-brief" id="link-result" role="status"></p></div>',
  );
  setOptions(
    $("audience"),
    Object.keys(audiences).map((a) => [a, a]),
  );
  const fill = () => {
    $("copy-status").textContent = "";
    $("sharetext").value = communityBrief(
      city,
      dayInIndia(),
      air,
      airStamp(air, city),
      getCards(),
      $("audience").value,
    );
  };
  const tools = $("link-tools");
  attachShareLink(city, air.mode);
  capabilities.then((flags) => {
    tools.hidden = flags.sharedLinks !== true;
  });
  $("audience").onchange = fill;
  fill();
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("sharetext").value);
      $("copy-status").textContent = "Copied to clipboard.";
    } catch {
      $("sharetext").focus();
      $("sharetext").select();
      $("copy-status").textContent =
        "Text selected. Use your device’s copy command.";
    }
  };
};

function checkDay() {
  if (day === dayInIndia()) return;
  day = dayInIndia();
  log = loadLog(log);
  saveLog();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  checkDay();
  if (
    !usingExample &&
    air.mode === "model" &&
    Date.now() / 1000 - air.time > 7200
  )
    refresh();
});
setInterval(checkDay, 60000);
renderAir();
if (!usingExample) refresh();

const sharedId = new URLSearchParams(location.search).get("brief");
if (sharedId) showSharedBrief(sharedId);
else if (new URLSearchParams(location.search).get("view") === "city")
  $("expand-scene").click();
