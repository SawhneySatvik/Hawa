import { $ } from "./ui.js";

const navigation = [...document.querySelectorAll(".rail nav a")];
const stops = navigation.map((link) => ({
  link,
  section: document.querySelector(link.hash),
}));
let queued = false;
function updateNavigation() {
  queued = false;
  const line = window.innerHeight * 0.22;
  let current = stops[0];
  for (const stop of stops)
    if (stop.section.getBoundingClientRect().top <= line) current = stop;
  if (
    window.scrollY + window.innerHeight >=
    document.documentElement.scrollHeight - 3
  )
    current = stops.at(-1);
  for (const { link } of stops) {
    if (link === current.link) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
function onScroll() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(updateNavigation);
  }
}
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
updateNavigation();
document.querySelector('a[href="#sources"]').addEventListener("click", () => {
  $("sources").open = true;
});
if (location.hash === "#sources") $("sources").open = true;

// A contour drawing of air in motion. These are illustrations, independent of forecast measurements.
const field = $("voice-form"),
  print = $("wind-print"),
  card = $("assistant-card");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let tilt = 0,
  target = 0,
  frame = 0;
function draw(canvas, mode, phase) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const voice = mode === "voice";
  ctx.lineWidth = voice ? 1.2 : 0.8;
  const lines = voice ? 48 : 34;
  for (let i = 0; i < lines; i++) {
    const v = i / (lines - 1);
    ctx.beginPath();
    for (let x = -2; x <= w + 3; x += 2) {
      const u = x / w;
      let y;
      if (voice) {
        // Rotating cross-sections of a folded ribbon, projected into a continuous line field.
        const centre = 0.55 - 0.13 * Math.cos((u - 0.15) * Math.PI * 2);
        const amplitude = 0.08 + 0.32 * Math.exp(-((u - 0.68) ** 2) / 0.085);
        const twist = u * 6.0 + phase * 0.34 + 0.25 * Math.sin(u * 7);
        y =
          h *
          (centre +
            amplitude * Math.sin(v * Math.PI * 1.2 + twist) +
            0.22 * (v - 0.5));
      } else {
        y =
          h *
          (0.22 +
            v * 0.7 +
            0.13 * Math.sin(u * 5.4 + v * 2) +
            0.13 * Math.sin(u * 3.7 - v * 3));
      }
      if (x === -2) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = voice
      ? "rgba(" +
        Math.round(37 + v * 30) +
        "," +
        Math.round(82 + v * 25) +
        "," +
        Math.round(68 + v * 22) +
        "," +
        (0.4 + 0.45 * v) +
        ")"
      : "rgba(158,197,170," + (0.13 + 0.22 * v) + ")";
    ctx.stroke();
  }
}
function drawVoice() {
  frame = 0;
  tilt += (target - tilt) * 0.13;
  draw(field, "voice", tilt);
  if (Math.abs(target - tilt) > 0.008 && !document.hidden)
    frame = requestAnimationFrame(drawVoice);
}
function move(next) {
  if (reduced.matches) return;
  target = next;
  if (!frame) frame = requestAnimationFrame(drawVoice);
}
card.addEventListener("pointermove", (e) => {
  const b = card.getBoundingClientRect();
  move(((e.clientX - b.left) / b.width) * 2 - 1);
});
card.addEventListener("pointerleave", () => move(0));
card.addEventListener("focusin", () => move(0.8));
card.addEventListener("focusout", () => move(0));
reduced.addEventListener("change", () => {
  cancelAnimationFrame(frame);
  frame = 0;
  target = tilt = 0;
  draw(field, "voice", 0);
});
new ResizeObserver(() => {
  draw(field, "voice", tilt);
  draw(print, "rail", 0);
}).observe(card);
new ResizeObserver(() => draw(print, "rail", 0)).observe(print);
