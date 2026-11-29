import { compareHours, dateLabel, hourLabel } from "./air.js";
import { level } from "./model.js";
import { $, element, setOptions } from "./ui.js";

import { drawAirChart } from "./air-chart.js";
let observer;
export function showForecast(air) {
  const sample = air.mode === "sample";
  const label = (t) => (sample ? hourLabel(t) : dateLabel(t));
  const hours = air.hours;
  const depart = $("departure");
  setOptions(
    depart,
    hours.map((h) => [label(h.time), h.time]),
  );
  depart.disabled = $("flex").disabled = !hours.length;
  $("forecast-label").textContent = sample
    ? "ILLUSTRATIVE HOURS · US AQI"
    : "NEXT 12 HOURS · MODELLED US AQI";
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
  const max = Math.max(50, ...hours.map((h) => h.aq));
  $("hour-chart").replaceChildren(
    ...hours
      .filter((_, i) => i % 2 === 0)
      .map((h) => {
        const li = element("li");
        const bar = element("meter");
        bar.min = 0;
        bar.max = max;
        bar.value = h.aq;
        li.append(
          element("b", h.aq),
          bar,
          element("small", hourLabel(h.time).replace(":00", "")),
        );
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
  function update() {
    range.value = String(Math.max(0, depart.selectedIndex));
    $("errand-label").textContent = hours[depart.selectedIndex]
      ? hourLabel(hours[depart.selectedIndex].time) + " IST"
      : "No hours available";
    range.setAttribute("aria-valuetext", $("errand-label").textContent);
    drawAirChart($("air-curve"), hours, depart.selectedIndex, pickup.value);
    const chosen = hours[depart.selectedIndex];
    const pinned = pickup.value.split(":").map(Number);
    const same = (row) =>
      pickup.value &&
      Math.floor((row.time + 19800) / 60) % 1440 === pinned[0] * 60 + pinned[1];
    if (chosen && same(chosen)) {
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
  observer = new ResizeObserver(() =>
    drawAirChart($("air-curve"), hours, depart.selectedIndex, pickup.value),
  );
  observer.observe($("air-curve"));
  update();
}
