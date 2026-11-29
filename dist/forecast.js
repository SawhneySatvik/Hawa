import { compareHours, dateLabel, hourLabel } from "./air.js";
import { matchesPickup } from "./constraints.js";
import { level } from "./model.js";
import { $, element, setOptions } from "./ui.js";

import { drawAirChart } from "./air-chart.js";
let observer;
export function showForecast(air) {
  const sample = air.mode === "sample";
  const label = (t) => (sample ? hourLabel(t) : dateLabel(t));
  const hours = air.hours;
  const depart = $("departure");
  const prior = depart.value;
  setOptions(
    depart,
    hours.map((h) => [label(h.time), h.time]),
  );
  if (hours.some((h) => h.time === Number(prior))) depart.value = prior;
  depart.disabled = $("flex").disabled = !hours.length;
  $("forecast-label").textContent = sample
    ? "ILLUSTRATIVE HOURS · US AQI"
    : "MODELLED HOURS · US AQI";
  $("forecast-source").textContent = sample
    ? "Illustrative winter scenario. All hours are in India Standard Time."
    : "CAMS via Open-Meteo. Times include the date when the forecast crosses midnight.";
  $("hours").replaceChildren(
    ...hours.map((h) => {
      const row = element("tr");
      row.append(
        element("td", label(h.time)),
        element("td", h.aq),
        element("td", level(h.aq)),
      );
      return row;
    }),
  );
  const ticks = hours
    .map((h, i) => ({ h, i }))
    .filter(
      ({ i }) =>
        i === 0 ||
        i === hours.length - 1 ||
        (i % 3 === 0 && i < hours.length - 2),
    );
  $("hour-chart").replaceChildren(
    ...ticks.map(({ h, i }) => {
      const li = element("li", hourLabel(h.time).replace(":00", ""));
      li.style.left = (100 * i) / Math.max(1, hours.length - 1) + "%";
      return li;
    }),
  );
  const range = $("errand-hour"),
    pickup = $("pickup");
  range.max = String(Math.max(0, hours.length - 1));
  range.disabled = !hours.length;
  range.oninput = () => {
    depart.selectedIndex = Number(range.value);
    update();
  };
  pickup.oninput = update;
  const apply = $("apply-best");
  let undo;
  const redraw = () =>
    drawAirChart(
      $("air-curve"),
      hours,
      depart.selectedIndex,
      pickup.value,
      Number($("flex").value),
    );
  function step(delta) {
    depart.selectedIndex = Math.min(
      hours.length - 1,
      Math.max(0, depart.selectedIndex + delta),
    );
    update();
  }
  $("earlier").onclick = () => step(-1);
  $("later").onclick = () => step(1);
  function update(keepUndo = false) {
    if (keepUndo !== true) undo = undefined;
    apply.hidden = true;
    $("suggestion-title").textContent = "Departure comparison";
    $("earlier").disabled = !hours.length || depart.selectedIndex <= 0;
    $("later").disabled =
      !hours.length || depart.selectedIndex >= hours.length - 1;
    range.value = String(Math.max(0, depart.selectedIndex));
    $("errand-label").textContent = hours[depart.selectedIndex]
      ? hourLabel(hours[depart.selectedIndex].time) + " IST"
      : "No hours available";
    range.setAttribute(
      "aria-valuetext",
      hours[depart.selectedIndex]
        ? label(hours[depart.selectedIndex].time) +
            ", US AQI " +
            hours[depart.selectedIndex].aq
        : $("errand-label").textContent,
    );
    redraw();
    const chosen = hours[depart.selectedIndex];
    const same = (row) => matchesPickup(row.time, pickup.value);
    if (chosen && same(chosen)) {
      $("suggestion-title").textContent = "Pickup is fixed";
      $("window-result").textContent =
        "This departure coincides with school pickup. Keep pickup fixed and choose another market hour.";
      return;
    }
    const result = compareHours(
      hours.filter((h) => !same(h)),
      Number(depart.value),
      Number($("flex").value),
    );
    const out = $("window-result");
    if (!result) {
      out.textContent =
        "Hourly estimates are unavailable. Check the local advisory before leaving.";
      return;
    }
    const { start, best, difference, count } = result;
    $("suggestion-title").textContent =
      difference > 0
        ? "Lower forecast at " + hourLabel(best.time)
        : "Your selected departure";
    if (difference > 0 || undo) {
      apply.hidden = false;
      apply.textContent = undo
        ? "Undo time change"
        : "Use " + hourLabel(best.time);
      apply.onclick = () => {
        if (undo) {
          depart.value = undo.departure;
          $("flex").value = undo.flex;
          update();
        } else {
          undo = { departure: depart.value, flex: $("flex").value };
          depart.value = String(best.time);
          $("flex").value = "0";
          update(true);
        }
        if (apply.hidden) depart.focus({ preventScroll: true });
      };
    }
    const lead =
      difference > 0
        ? hourLabel(best.time) +
          " has the lowest available estimate in your window: US AQI " +
          best.aq +
          ", " +
          difference +
          " points below your original hour."
        : count === 1
          ? "At " +
            hourLabel(start.time) +
            ", the estimate is US AQI " +
            start.aq +
            "."
          : "Your original hour is already among the lowest available, at US AQI " +
            start.aq +
            ".";
    const caution =
      best.aq > 100
        ? " Even this hour is " +
          level(best.aq).toLowerCase() +
          ". Keep the essential trip brief."
        : " Check conditions again before leaving.";
    out.textContent = (sample ? "Example · " : "") + lead + caution;
  }
  depart.onchange = $("flex").onchange = update;
  observer?.disconnect();
  observer = new ResizeObserver(redraw);
  observer.observe($("air-curve"));
  update();
}
