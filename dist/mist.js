// Draw a textured veil once. Pointer strokes briefly open windows in the veil.
const canvas = document.getElementById("mist");
const ctx = canvas.getContext("2d");
const button = document.getElementById("clear-mist");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const texture = document.createElement("canvas");
texture.width = 520;
texture.height = 350;
const ink = texture.getContext("2d");
const pixels = ink.createImageData(texture.width, texture.height);
for (let y = 0; y < texture.height; y++) {
  for (let x = 0; x < texture.width; x++) {
    const i = 4 * (y * texture.width + x);
    const ripple = Math.sin(x / 61 + y / 29) + Math.sin(y / 18 - x / 113);
    pixels.data.set(
      [224, 226, 208, Math.round(47 + 16 * ripple + Math.random() * 8)],
      i,
    );
  }
}
ink.putImageData(pixels, 0, 0);
let lifted = false,
  frame = 0,
  trail = [],
  visible = true;
function draw(now) {
  frame = 0;
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (lifted) return;
  ctx.drawImage(texture, 0, 0, canvas.width, canvas.height);
  trail = trail.filter((p) => now - p.at < 900);
  ctx.globalCompositeOperation = "destination-out";
  for (const p of trail) {
    const r = canvas.width * 0.17,
      alpha = (1 - (now - p.at) / 900) * 0.85;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, "rgba(0,0,0," + Math.max(0, alpha) + ")");
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = "source-over";
  if (trail.length && visible && !document.hidden && !reduced.matches)
    frame = requestAnimationFrame(draw);
}
function paint() {
  cancelAnimationFrame(frame);
  draw(performance.now());
}
new ResizeObserver(() => {
  canvas.width = Math.min(800, canvas.clientWidth);
  canvas.height = Math.max(
    1,
    Math.round(
      (canvas.width * canvas.clientHeight) / Math.max(1, canvas.clientWidth),
    ),
  );
  paint();
}).observe(canvas);
canvas.addEventListener("pointermove", (e) => {
  if (reduced.matches || lifted || !visible) return;
  const box = canvas.getBoundingClientRect();
  trail.push({
    x: ((e.clientX - box.left) * canvas.width) / box.width,
    y: ((e.clientY - box.top) * canvas.height) / box.height,
    at: performance.now(),
  });
  trail = trail.slice(-9);
  if (!frame) frame = requestAnimationFrame(draw);
});
button.onclick = () => {
  lifted = !lifted;
  button.setAttribute("aria-pressed", String(lifted));
  button.textContent = lifted ? "Restore the mist" : "Lift the mist";
  trail = [];
  paint();
};
new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
  if (!visible) trail = [];
  paint();
}).observe(canvas);
reduced.addEventListener("change", () => {
  trail = [];
  paint();
});
