// Two fields of translucent haze travel at different speeds across the skyline.
const cover = document.querySelector(".cover"),
  canvas = document.getElementById("mist");
const ctx = canvas.getContext("2d"),
  photo = cover.querySelector(".photographs");
const clearButton = document.getElementById("clear-mist"),
  motionButton = document.getElementById("motion");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = false;
try {
  paused = localStorage.getItem("hawa.scene-paused") === "true";
} catch {}
let lifted = false,
  visible = true,
  frame = 0,
  lastFrame = 0,
  elapsed = 0,
  alpha = 1,
  trail = [];
let targetX = 0,
  targetY = 0,
  viewX = 0,
  viewY = 0;
const tau = Math.PI * 2;
function makeVeil(near) {
  const layer = document.createElement("canvas");
  layer.width = 400;
  layer.height = 160;
  const paint = layer.getContext("2d");
  if (!paint) return layer;
  const data = paint.createImageData(layer.width, layer.height);
  for (let y = 0; y < layer.height; y++)
    for (let x = 0; x < layer.width; x++) {
      const u = (x / layer.width) * tau,
        v = y / layer.height;
      const ridge =
        0.49 + 0.085 * Math.sin(u * 2 + v * 2) + 0.06 * Math.cos(u * 3 - v * 7);
      const density = Math.exp(-((v - ridge) ** 2) / (near ? 0.032 : 0.092));
      const waves =
        0.54 +
        0.23 * Math.sin(u * 2 + v * 11 + Math.sin(u + v * 6)) +
        0.15 * Math.cos(u * 4 - v * 17) +
        0.08 * Math.sin(u * 7 + v * 25);
      const i = 4 * (y * layer.width + x);
      data.data[i] = near ? 214 : 222;
      data.data[i + 1] = near ? 219 : 209;
      data.data[i + 2] = near ? 208 : 193;
      data.data[i + 3] = Math.round(
        (near ? 127 : 115) * density * Math.max(0, waves),
      );
    }
  paint.putImageData(data, 0, 0);
  return layer;
}
const far = makeVeil(false),
  near = makeVeil(true);
function slide(layer, phase, vertical) {
  const w = canvas.width,
    h = canvas.height,
    x = ((phase % w) + w) % w;
  ctx.drawImage(layer, x - w, vertical, w, h);
  ctx.drawImage(layer, x, vertical, w, h);
}
function moving() {
  return !paused && !reduced.matches;
}
function requestPaint() {
  if (!frame && visible && !document.hidden)
    frame = requestAnimationFrame(paint);
}
function paint(now) {
  frame = 0;
  if (!visible || document.hidden || !ctx) return;
  const dt = lastFrame ? Math.min(50, now - lastFrame) : 32;
  if (dt < 31) {
    requestPaint();
    return;
  }
  lastFrame = now;
  if (moving()) elapsed += dt / 1000;
  const targetAlpha = lifted ? 0 : 1;
  alpha = reduced.matches ? targetAlpha : alpha + (targetAlpha - alpha) * 0.2;
  if (Math.abs(alpha - targetAlpha) < 0.007) alpha = targetAlpha;
  viewX += ((moving() ? targetX : 0) - viewX) * 0.14;
  viewY += ((moving() ? targetY : 0) - viewY) * 0.14;
  photo.style.transform =
    "scale(1.055) translate3d(" +
    viewX.toFixed(2) +
    "px," +
    viewY.toFixed(2) +
    "px,0)";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (alpha > 0) {
    ctx.globalAlpha = alpha;
    slide(far, elapsed * 6.7, -canvas.height * 0.11);
    slide(near, elapsed * 15.5 + canvas.width * 0.31, canvas.height * 0.06);
    ctx.globalAlpha = 1;
    trail = trail.filter((p) => now - p.at < 950);
    ctx.globalCompositeOperation = "destination-out";
    for (const p of trail) {
      const age = (now - p.at) / 950,
        r = canvas.width * (0.082 + age * 0.045),
        x = p.x + age * 12,
        y = p.y - age * 3;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(0,0,0," + (1 - age) ** 1.4 * 0.98 + ")");
      g.addColorStop(0.57, "rgba(0,0,0," + (1 - age) * 0.62 + ")");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  if (
    (moving() && !lifted) ||
    (trail.length && !lifted) ||
    alpha !== targetAlpha ||
    Math.abs(viewX - (moving() ? targetX : 0)) > 0.05 ||
    Math.abs(viewY - (moving() ? targetY : 0)) > 0.05
  )
    requestPaint();
}
function redraw() {
  cancelAnimationFrame(frame);
  frame = 0;
  lastFrame = 0;
  requestPaint();
}
new ResizeObserver(() => {
  canvas.width = Math.max(1, Math.min(900, canvas.clientWidth));
  canvas.height = Math.max(
    1,
    Math.round(
      (canvas.width * canvas.clientHeight) / Math.max(1, canvas.clientWidth),
    ),
  );
  trail = [];
  redraw();
}).observe(canvas);
function disturb(e) {
  if (reduced.matches) return;
  const box = canvas.getBoundingClientRect(),
    x = (e.clientX - box.left) / box.width,
    y = (e.clientY - box.top) / box.height;
  targetX = (0.5 - x) * 14;
  targetY = (0.5 - y) * 9;
  if (!lifted) {
    trail.push({
      x: x * canvas.width,
      y: y * canvas.height,
      at: performance.now(),
    });
    trail = trail.slice(-20);
  }
  requestPaint();
}
canvas.addEventListener("pointermove", disturb);
canvas.addEventListener("pointerdown", disturb);
canvas.addEventListener("pointerleave", () => {
  targetX = targetY = 0;
  requestPaint();
});
clearButton.onclick = () => {
  lifted = !lifted;
  clearButton.setAttribute("aria-pressed", String(lifted));
  clearButton.textContent = lifted ? "Restore the mist" : "Lift the mist";
  trail = [];
  redraw();
};
function syncMotion() {
  cover.toggleAttribute("data-paused", paused || reduced.matches);
  motionButton.hidden = reduced.matches;
  motionButton.setAttribute("aria-pressed", String(paused));
  motionButton.textContent = paused ? "Play scene" : "Pause scene";
  trail = [];
  redraw();
}
motionButton.onclick = () => {
  paused = !paused;
  try {
    localStorage.setItem("hawa.scene-paused", String(paused));
  } catch {}
  syncMotion();
};
new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
  redraw();
}).observe(cover);
document.addEventListener("visibilitychange", redraw);
reduced.addEventListener("change", syncMotion);
syncMotion();
