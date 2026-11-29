import { dateLabel, hourLabel } from "./air.js";
import { matchesPickup } from "./constraints.js";
import { level } from "./model.js";
import { $, setOptions } from "./ui.js";

const scenes = {
  Delhi: "winter-rooftops",
  Mumbai: "mumbai-skyline",
  Bengaluru: "bengaluru-skyline",
  Lucknow: "lucknow-skyline",
  Kolkata: "kolkata-skyline",
};
const cover = document.querySelector(".cover");
const photos = cover.querySelector(".photographs");
const theater = $("city-view"),
  expand = $("expand-scene"),
  range = $("scene-hour");
const anchor = document.createComment("city scene");
cover.before(anchor);
let requestedCity, air, selectedTime;
let photoRevision = 0;

async function changePhoto(city) {
  if (requestedCity === city) return;
  requestedCity = city;
  const revision = ++photoRevision;
  const current = photos.querySelector(".in-view");
  if (current.dataset.city === city) {
    photos.hidden = false;
    $("scene-art-label").textContent = "Artist’s impression";
    return;
  }
  const next = document.createElement("picture");
  next.dataset.city = city;
  const source = document.createElement("source");
  source.media = "(max-width: 700px) and (orientation: portrait)";
  source.srcset = "/" + city.toLowerCase() + "-portrait.webp";
  const image = new Image();
  image.alt = "";
  next.append(source, image);
  image.src = "/" + scenes[city] + ".webp";
  photos.append(next);
  try {
    await image.decode();
  } catch {
    next.remove();
    if (revision === photoRevision) {
      photos.hidden = true;
      requestedCity = undefined;
      $("scene-art-label").textContent = "Artwork unavailable";
    }
    return;
  }
  if (revision !== photoRevision) {
    next.remove();
    return;
  }
  photos.hidden = false;
  $("scene-art-label").textContent = "Artist’s impression";
  // Start from the transparent state even when the image was already cached.
  next.getBoundingClientRect();
  next.classList.add("in-view");
  current.classList.remove("in-view");
  setTimeout(() => current.remove(), 720);
}

setOptions(
  $("scene-city"),
  Object.keys(scenes).map((city) => [city, city]),
);
$("scene-city").onchange = () => {
  $("city").value = $("scene-city").value;
  $("city").dispatchEvent(new Event("change"));
};

function showHour() {
  const i = Number(range.value);
  const row = air.hours[i];
  const blocked = row && matchesPickup(row.time, $("pickup").value);
  selectedTime = row?.time;
  $("scene-use").disabled = !row || blocked;
  const status = !row
    ? "Hourly estimates are unavailable."
    : blocked
      ? "School pickup is fixed at this hour."
      : "";
  $("scene-conflict").textContent = status;
  if (!row) {
    $("scene-time").textContent = "";
    range.removeAttribute("aria-valuetext");
    return;
  }
  const label =
    air.mode === "sample" ? hourLabel(row.time) + " IST" : dateLabel(row.time);
  $("scene-time").textContent = label;
  $("scene-aq").textContent = row.aq;
  $("scene-level").textContent = level(row.aq);
  range.setAttribute(
    "aria-valuetext",
    label + ", US AQI " + row.aq + ", " + level(row.aq),
  );
  [...$("scene-bars").children].forEach((bar, j) =>
    bar.classList.toggle("selected", j === i),
  );
}
function loadHours(preferred) {
  const { hours } = air;
  theater.toggleAttribute("data-hourly", hours.length > 0);
  $("scene-kind").textContent =
    air.mode === "sample" ? "Illustrative forecast" : "CAMS forecast";
  $("scene-first").textContent = hours.length ? hourLabel(hours[0].time) : "";
  $("scene-last").textContent =
    hours.length > 1 ? hourLabel(hours.at(-1).time) : "";
  range.max = String(Math.max(0, hours.length - 1));
  range.value = String(
    Math.max(
      0,
      hours.findIndex((row) => row.time === preferred),
    ),
  );
  range.disabled = hours.length < 2;
  const max = Math.max(1, ...hours.map((h) => h.aq));
  $("scene-bars").replaceChildren(
    ...hours.map((row) => {
      const bar = document.createElement("i");
      bar.style.height = 3 + (28 * row.aq) / max + "px";
      return bar;
    }),
  );
  showHour();
}
export function showCityScene(city, next) {
  air = next;
  $("scene-city").value = city;
  changePhoto(city);
  if (theater.open) loadHours(selectedTime);
}
export function leaveCityView(next) {
  if (!theater.open) return next();
  theater.addEventListener("close", next, { once: true });
  theater.close();
}
function goToPlanner() {
  location.hash = "timing";
  const title = $("timing-title");
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
  title.scrollIntoView({ block: "start" });
}
range.oninput = showHour;
$("scene-use").onclick = () => {
  if (
    selectedTime === undefined ||
    matchesPickup(selectedTime, $("pickup").value)
  )
    return;
  $("departure").value = String(selectedTime);
  $("flex").value = "0";
  $("departure").dispatchEvent(new Event("change"));
  leaveCityView(goToPlanner);
};
expand.onclick = () => {
  if (theater.open) return theater.close();
  theater.append(cover);
  loadHours(Number($("departure").value));
  expand.setAttribute("aria-expanded", "true");
  expand.setAttribute("aria-label", "Exit city view");
  expand.title = "Exit city view";
  $("expand-label").textContent = "Exit";
  theater.showModal();
  document.documentElement.classList.add("scene-open");
  expand.focus({ preventScroll: true });
};
theater.addEventListener("close", () => {
  anchor.after(cover);
  expand.setAttribute("aria-expanded", "false");
  expand.setAttribute("aria-label", "Expand city view");
  expand.title = "Expand city view";
  $("expand-label").textContent = "City view";
  document.documentElement.classList.remove("scene-open");
  expand.focus({ preventScroll: true });
});
cover.querySelector(".hero-action").addEventListener("click", (event) => {
  if (!theater.open) return;
  event.preventDefault();
  leaveCityView(goToPlanner);
});
