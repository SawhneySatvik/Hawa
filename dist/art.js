// A print-like city panorama in four layers, scaled to the briefing panel.
function drawCity() {
  const canvas = document.getElementById("scene"),
    ctx = canvas.getContext("2d");
  if (!ctx) return;
  const box = canvas.getBoundingClientRect(),
    scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = box.width * scale;
  canvas.height = box.height * scale;
  ctx.scale((scale * box.height) / 300, (scale * box.height) / 300);
  const w = (box.width * 300) / box.height;
  let seed = 71;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rect = (x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  const circle = (x, y, r, c) => {
    ctx.beginPath();
    ctx.fillStyle = c;
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  };
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, "#efc08c");
  sky.addColorStop(1, "#f6d59d");
  rect(0, 0, w, 300, sky);
  circle(w * 0.76, 77, 46, "#ffe3a1");
  for (let layer = 0; layer < 3; layer++) {
    const y = 126 + layer * 47,
      c = ["#d5a579", "#b78f68", "#887d60"][layer];
    for (let x = -10; x < w; ) {
      const width = 9 + random() * 32,
        top = y + random() * 57;
      rect(x, top, width, 300 - top, c);
      if (random() > 0.58) rect(x + 4, top - 5, width * 0.38, 6, c);
      if (layer === 2)
        for (let j = 4; j < width - 3; j += 8)
          for (let k = 7; k < 40; k += 12)
            if (random() > 0.45) rect(x + j, top + k, 2, 4, "#c0a177");
      x += width + random() * 4;
    }
  }
  if (document.getElementById("city").value === "Delhi") {
    ctx.save();
    ctx.translate(w * 0.72, 176);
    ctx.fillStyle = "#9a805b";
    ctx.beginPath();
    ctx.moveTo(-36, 49);
    ctx.lineTo(-32, -4);
    ctx.lineTo(-36, -8);
    ctx.lineTo(-35, -15);
    ctx.lineTo(-28, -16);
    ctx.lineTo(-28, -24);
    ctx.lineTo(-16, -24);
    ctx.lineTo(-16, -28);
    ctx.lineTo(16, -28);
    ctx.lineTo(16, -24);
    ctx.lineTo(28, -24);
    ctx.lineTo(28, -16);
    ctx.lineTo(35, -15);
    ctx.lineTo(36, -8);
    ctx.lineTo(32, -4);
    ctx.lineTo(36, 49);
    ctx.lineTo(13, 49);
    ctx.lineTo(12, 18);
    ctx.arc(0, 18, 12, 0, Math.PI, true);
    ctx.lineTo(-13, 49);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Flyover with an elevated local train.
  const base = 248;
  ctx.save();
  ctx.translate(0, base);
  ctx.transform(1, -0.025, 0, 1, 0, 0);
  for (let x = 0; x < w; x += 93) {
    rect(x, 5, 9, 80, "#67725b");
    rect(x - 5, 2, 20, 9, "#67725b");
  }
  rect(0, -1, w, 6, "#526951");
  for (let i = 0; i < 4; i++) {
    const x = w * 0.76 + i * 31;
    rect(x, -12, 30, 10, "#e9cd94");
    rect(x, -5, 30, 3, "#926b49");
    for (let j = 0; j < 4; j++) rect(x + 3 + 6 * j, -10, 4, 3, "#536b59");
  }
  ctx.restore();
  for (let x = 0; x < w; x += 9) {
    const y = 273 + 10 * Math.sin(x / 56) + random() * 17;
    circle(x, y, 12 + random() * 8, "#48624c");
    rect(x - 6, y, 16, 60, "#48624c");
  }
  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle =
      random() > 0.5 ? "rgba(74,50,24,.065)" : "rgba(255,250,200,.12)";
    ctx.fillRect(random() * w, random() * 300, 1, 1);
  }
}
new ResizeObserver(drawCity).observe(document.getElementById("scene"));
