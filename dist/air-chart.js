import { minuteOfDay } from "./constraints.js";
export function drawAirChart(canvas, hours, selected, pickup) {
  const ctx = canvas.getContext("2d"),
    width = canvas.clientWidth,
    height = 104;
  if (!ctx || width < 4) return;
  const scale = Math.min(2, devicePixelRatio || 1);
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  if (!hours.length) return;
  const top = Math.max(...hours.map((h) => h.aq)),
    low = Math.min(...hours.map((h) => h.aq));
  const x = (i) => 12 + ((width - 24) * i) / Math.max(1, hours.length - 1),
    y = (v) => 77 - ((v - low) * 54) / Math.max(1, top - low);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#bbc8b8";
  for (const line of [23, 50, 77]) {
    ctx.beginPath();
    ctx.moveTo(0, line);
    ctx.lineTo(width, line);
    ctx.stroke();
  }
  ctx.beginPath();
  hours.forEach((h, i) =>
    i ? ctx.lineTo(x(i), y(h.aq)) : ctx.moveTo(x(i), y(h.aq)),
  );
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#235848";
  ctx.stroke();
  ctx.lineTo(x(hours.length - 1), 89);
  ctx.lineTo(x(0), 89);
  ctx.closePath();
  ctx.fillStyle = "#416e5524";
  ctx.fill();
  if (pickup) {
    const [h, m] = pickup.split(":").map(Number),
      offset = (h * 60 + m - minuteOfDay(hours[0].time) + 1440) % 1440;
    if (offset <= (hours.at(-1).time - hours[0].time) / 60) {
      const fraction =
        offset / Math.max(1, (hours.at(-1).time - hours[0].time) / 60);
      const pin = x(fraction * (hours.length - 1));
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(pin, 9);
      ctx.lineTo(pin, 91);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#5d5142";
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  hours.forEach((h, i) => {
    ctx.beginPath();
    ctx.arc(x(i), y(h.aq), i === selected ? 6 : 2.7, 0, Math.PI * 2);
    ctx.fillStyle = i === selected ? "#a53822" : "#235848";
    ctx.fill();
  });
}
