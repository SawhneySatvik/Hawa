import { minuteOfDay } from "./constraints.js";
export function drawAirChart(canvas, hours, selected, pickup, flex) {
  const ctx = canvas.getContext("2d"),
    width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!ctx || width < 4 || height < 4) return;
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);
  if (!hours.length) return;
  const max = Math.max(...hours.map((h) => h.aq)),
    min = Math.min(...hours.map((h) => h.aq));
  const pad = 9,
    baseline = height - 7,
    x = (i) => pad + ((width - 2 * pad) * i) / Math.max(1, hours.length - 1),
    y = (aq) =>
      height - 20 - ((aq - min) * (height - 39)) / Math.max(1, max - min);
  const start = hours[selected];
  if (!start) return;
  const last = hours.findLastIndex(
    (row) => row.time <= start.time + flex * 3600,
  );
  ctx.fillStyle = "#dcece366";
  ctx.fillRect(x(selected), 5, x(last) - x(selected), baseline - 5);
  ctx.strokeStyle = "#b8c9c144";
  ctx.lineWidth = 1;
  for (const gy of [15, height / 2, baseline]) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  const path = new Path2D();
  hours.forEach((h, i) => {
    if (i) path.lineTo(x(i), y(h.aq));
    else path.moveTo(x(i), y(h.aq));
  });
  const area = new Path2D(path);
  area.lineTo(x(hours.length - 1), baseline);
  area.lineTo(x(0), baseline);
  area.closePath();
  const fill = ctx.createLinearGradient(0, 0, 0, baseline);
  fill.addColorStop(0, "#51957a55");
  fill.addColorStop(1, "#a8cdab0a");
  ctx.fillStyle = fill;
  ctx.fill(area);
  if (pickup) {
    const [h, m] = pickup.split(":").map(Number),
      delta = (h * 60 + m - minuteOfDay(hours[0].time) + 1440) % 1440;
    const stamp = hours[0].time + delta * 60;
    const j = hours.findIndex((row) => row.time >= stamp);
    if (j >= 0) {
      const position = j
        ? j -
          1 +
          (stamp - hours[j - 1].time) / (hours[j].time - hours[j - 1].time)
        : 0;
      const line = x(position);
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = "#927966";
      ctx.beginPath();
      ctx.moveTo(line, 8);
      ctx.lineTo(line, baseline);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#357461";
  ctx.lineJoin = "round";
  ctx.stroke(path);
  hours.forEach((h, i) => {
    ctx.beginPath();
    ctx.arc(x(i), y(h.aq), i === selected ? 6.3 : 2.4, 0, Math.PI * 2);
    ctx.fillStyle = i === selected ? "#ce6238" : "#357461";
    ctx.fill();
    if (i === selected) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
  const value = "US AQI " + start.aq;
  ctx.font = '600 11px "DM Sans", sans-serif';
  const labelWidth = ctx.measureText(value).width + 14;
  const left = Math.min(
    width - labelWidth,
    Math.max(0, x(selected) - labelWidth / 2),
  );
  const top = y(start.aq) < 29 ? y(start.aq) + 9 : y(start.aq) - 28;
  ctx.fillStyle = "#243e38";
  ctx.beginPath();
  ctx.roundRect(left, top, labelWidth, 19, 5);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(value, left + 7, top + 13);
}
