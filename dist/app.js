import { cities, options, actions, category, level } from "./model.js";
const $ = (id) => document.getElementById(id);
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
function read(k, f) {
  try {
    return JSON.parse(localStorage.getItem("hawa." + k)) ?? f;
  } catch {
    return f;
  }
}
function write(k, v) {
  try {
    localStorage.setItem("hawa." + k, JSON.stringify(v));
  } catch {}
}
const profile = read("profile", {});
for (const [k, v] of Object.entries(options))
  if (!v.includes(profile[k])) profile[k] = v[0];
let city = read("city", "Delhi");
if (!Object.hasOwn(cities, city)) city = "Delhi";
let checked = read("log", {}),
  air = {},
  serial = 0;
const icons = [
  '<rect x="4" y="3" width="16" height="15" rx="4"/><path d="M5 11h14M8 18l-3 4m11-4 3 4M8 15h1m6 0h1"/>',
  '<circle cx="12" cy="10" r="4"/><path d="M12 2v2m0 12v2M4 10H2m20 0h-2M5 3l2 2m10 0 2-2M2 21q4-3 9 0t11 0"/>',
  '<path d="M2 11l10-8 10 8m-17-1v11h14V10m-10 10v-6h6v6"/>',
];
const choices = () => actions(profile, air.aq);
const logkey = (id) => [today(), city, id].join("|");
function sample() {
  air = { aq: cities[city][2], pm: cities[city][3], sample: true };
  render();
}
function render() {
  $("source").textContent = air.sample
    ? "ILLUSTRATIVE WINTER DAY"
    : "CURRENT MODEL ESTIMATE";
  $("aq").textContent = air.aq;
  $("level").textContent = level(air.aq);
  $("advice").textContent =
    air.aq > 150
      ? "Keep strenuous activity in a cleaner indoor space. Group essential trips together."
      : air.aq > 100
        ? "Plan outdoor time with care, especially for anyone sensitive to pollution."
        : "Check local conditions before your next outing.";
  $("pm").textContent = "PM₂.₅  " + air.pm + " µg/m³";
  $("stamp").textContent = air.sample
    ? "Sample air data · " + city
    : "CAMS via Open-Meteo · " + air.time.replace("T", " ") + " IST";
  $("summary").textContent = [
    profile.household,
    profile.travel,
    profile.cooking + " cooking",
  ].join("  ·  ");
  const cards = choices();
  $("cards").innerHTML = cards
    .map(
      ([id, title, desc, why], i) =>
        '<article class="card"><div class="cardtop"><span class="token"><svg viewBox="0 0 24 24" aria-hidden="true">' +
        icons[i] +
        '</svg></span><span class="tag">' +
        category[i] +
        '</span></div><div class="body"><h3>' +
        title +
        "</h3><p>" +
        desc +
        '</p><p class="why"><b>Impact</b> · ' +
        why +
        '</p></div><button data-id="' +
        id +
        '" aria-pressed="' +
        !!checked[logkey(id)] +
        '">' +
        (checked[logkey(id)]
          ? "✓ &nbsp; Done today"
          : "＋ &nbsp; Mark as done") +
        "</button></article>",
    )
    .join("");
  $("ledger").innerHTML = category
    .map(
      (c, i) =>
        "<div><b>" +
        Object.entries(checked).filter(
          ([k, v]) => k.startsWith(today() + "|" + city + "|") && v === c,
        ).length +
        "</b>" +
        ["travel changes", "activity changes", "indoor changes"][i] +
        "</div>",
    )
    .join("");
}
$("city").innerHTML = Object.keys(cities)
  .map((c) => "<option>" + c + "</option>")
  .join("");
$("city").value = city;
$("city").onchange = (e) => {
  city = e.target.value;
  serial++;
  write("city", city);
  $("live").disabled = false;
  $("live").textContent = "Refresh air data";
  sample();
  drawCity();
};
$("cards").onclick = (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const id = btn.dataset.id,
    k = logkey(id);
  if (checked[k]) delete checked[k];
  else checked[k] = category[choices().findIndex((c) => c[0] === id)];
  write("log", checked);
  render();
  $("cards")
    .querySelector('[data-id="' + id + '"]')
    .focus();
};
let toastTimer;
function notice(s) {
  $("notice").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("notice").textContent = ""), 5000);
}
$("live").onclick = async () => {
  const n = ++serial;
  $("live").disabled = true;
  $("live").textContent = "Updating…";
  try {
    const [lat, lon] = cities[city];
    const res = await fetch(
      "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" +
        lat +
        "&longitude=" +
        lon +
        "&current=us_aqi,pm2_5&timezone=Asia%2FKolkata",
      { signal: AbortSignal.timeout(9000) },
    );
    if (!res.ok) throw Error();
    const { current: c } = await res.json();
    if (!Number.isFinite(c.us_aqi) || !Number.isFinite(c.pm2_5) || !c.time)
      throw Error();
    if (n !== serial) return;
    air = {
      aq: Math.round(c.us_aqi),
      pm: c.pm2_5,
      time: c.time,
      sample: false,
    };
    render();
    notice("City estimate updated.");
  } catch {
    if (n === serial)
      notice("Air service unavailable. The displayed reading has been kept.");
  } finally {
    if (n === serial) {
      $("live").disabled = false;
      $("live").textContent = "Refresh air data";
    }
  }
};
function dialog(html) {
  $("panel").innerHTML = html;
  $("dialog").showModal();
}
$("house").onclick = () => {
  dialog(
    '<div class="kicker">YOUR ROUTINE</div><h2>Household settings</h2><form id="settings">' +
      Object.entries(options)
        .map(
          ([k, opts]) =>
            '<label class="field">' +
            {
              household: "Who is the plan for?",
              travel: "Usual way to travel",
              cooking: "Cooking setup",
            }[k] +
            '<select name="' +
            k +
            '">' +
            opts
              .map(
                (v) =>
                  "<option " +
                  (v === profile[k] ? "selected" : "") +
                  ">" +
                  v +
                  "</option>",
              )
              .join("") +
            "</select></label>",
        )
        .join("") +
      '<button class="primary">Save household</button></form>',
  );
  $("settings").onsubmit = (e) => {
    e.preventDefault();
    Object.assign(profile, Object.fromEntries(new FormData(e.target)));
    write("profile", profile);
    render();
    $("dialog").close();
    notice("Household plan updated.");
  };
};
$("ask").onclick = () => {
  dialog(
    '<div class="kicker">HOUSEHOLD ASSISTANT</div><h2>Ask Hawa</h2><p>Tell Hawa what matters today. It will pick a starting point from your plan and explain the choice.</p><form id="question"><label class="field">What are you planning around?<textarea required maxlength="280" id="query" rows="3" placeholder="I have school pickup and groceries to do."></textarea></label><small>Your question and routine are sent to the configured AI provider. Leave out names and addresses.</small><p><button class="primary" id="generate">Make my brief</button></p></form><div class="result" id="answer" role="status"></div>',
  );
  $("question").onsubmit = async (e) => {
    e.preventDefault();
    const out = $("answer"),
      button = $("generate"),
      q = $("query").value.trim();
    if (!q) return;
    const cards = choices();
    button.disabled = true;
    out.textContent = "Preparing your brief…";
    try {
      const r = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, profile, aq: air.aq, question: q }),
        signal: AbortSignal.timeout(55000),
      });
      let a = r.ok ? await r.json() : null;
      if ((!a || a.provider === "self-hosted") && !["localhost", "127.0.0.1"].includes(location.hostname)) {
        out.textContent = "Preparing your brief with Google FLAN-T5…";
        const alt = await fetch("/api/prioritize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: q }),
          signal: AbortSignal.timeout(65000),
        });
        if (!alt.ok) throw Error();
        const result = await alt.json();
        if (!Number.isInteger(result.category) || !cards[result.category])
          throw Error();
        a = {
          provider: result.provider,
          id: cards[result.category][0],
          reason: "Selected for your question and household settings.",
        };
      } else if (!a) {
        throw Error();
      }
      const c = cards.find((x) => x[0] === a.id);
      if (!c) throw Error();
      out.textContent =
        a.provider +
        " · Start here\n\n" +
        c[1] +
        "\n" +
        a.reason +
        "\n\n" +
        c[2] +
        "\n" +
        c[3];
    } catch {
      out.textContent =
        "AI unavailable · Household plan\n\n" +
        cards.map((c) => c[1] + ". " + c[2]).join("\n\n");
    } finally {
      button.disabled = false;
    }
  };
};
$("share").onclick = () => {
  dialog(
    '<div class="kicker">COMMUNITY BRIEF</div><h2>Share today’s plan</h2><p>Copy these suggestions for your school, neighbours or residents’ group.</p><textarea id="sharetext" aria-label="Community brief" rows="9" readonly></textarea><p><button id="copy" class="primary">Copy brief</button></p>',
  );
  $("sharetext").value = [
    city + " community air brief · " + today(),
    $("stamp").textContent + " · US AQI " + air.aq + " (" + level(air.aq) + ")",
    "Suggestions for today",
    ...choices().map((c) => "• " + c[1] + ". " + c[3]),
  ].join("\n");
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("sharetext").value);
      $("copy").textContent = "Copied";
    } catch {
      $("sharetext").select();
      $("copy").textContent = "Select and copy the text";
    }
  };
};
sample();
drawCity();
