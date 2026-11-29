import { cityArtwork } from "./city-art.js";
import { loadSettings } from "./state.js";

const url = new URL(location.href);
const plannerSections = new Set([
  "#top",
  "#timing",
  "#routine",
  "#impact",
  "#sources",
  "#assistant-card",
  "#shared-inbox",
]);
if (
  url.searchParams.has("brief") ||
  url.searchParams.get("view") === "city" ||
  plannerSections.has(url.hash)
) {
  url.pathname = "/planner.html";
  location.replace(url.href);
} else {
  const captions = {
    Delhi: "Delhi rooftops",
    Mumbai: "Marine Drive, Mumbai",
    Bengaluru: "Vidhana Soudha, Bengaluru",
    Lucknow: "Rumi Darwaza, Lucknow",
    Kolkata: "Howrah Bridge, Kolkata",
  };
  const art = cityArtwork(
    document.querySelector(".photographs"),
    document.querySelector("#art-label"),
  );
  const buttons = [...document.querySelectorAll("#city-picker button")];
  const links = [...document.querySelectorAll("[data-planner]")];
  function selectCity(city) {
    for (const button of buttons)
      button.setAttribute("aria-pressed", String(button.dataset.city === city));
    document.querySelector("#scene-name").textContent = captions[city];
    art(city);
    for (const link of links) {
      const target = new URL(link.href);
      target.searchParams.set("city", city);
      if (url.searchParams.get("demo") === "1")
        target.searchParams.set("demo", "1");
      link.href = target.href;
    }
  }
  for (const button of buttons)
    button.addEventListener("click", () => selectCity(button.dataset.city));
  selectCity(loadSettings().city);
  document.querySelector("#city-picker").hidden = false;
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) selectCity(loadSettings().city);
  });
  import("./mist.js").then(() => {
    document.querySelector("#scene-controls").hidden = false;
  });
}
