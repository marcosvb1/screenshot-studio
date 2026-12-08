// The app's own stickers, drawn as paths so they stay sharp at any size.
// Each draws centred on (0, 0) within a square of side `s`.
import type { StickerId } from "@/lib/design";

type Draw = (g: CanvasRenderingContext2D, s: number) => void;

function star(
  g: CanvasRenderingContext2D,
  outer: number,
  inner: number,
  points: number,
) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
}

function badge(
  g: CanvasRenderingContext2D,
  s: number,
  label: string,
  fill: string,
  wide: boolean,
) {
  const w = wide ? s : s * 0.9;
  const h = wide ? s * 0.42 : s * 0.9;
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, wide ? h / 2 : w / 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = `800 ${Math.round(h * (wide ? 0.5 : 0.3))}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 0, h * 0.04);
}

const DRAW: Record<StickerId, Draw> = {
  star: (g, s) => {
    star(g, s / 2, s / 4.6, 5);
    g.fillStyle = "#facc15";
    g.fill();
    g.lineWidth = s * 0.04;
    g.strokeStyle = "#a16207";
    g.stroke();
  },
  arrow: (g, s) => {
    g.strokeStyle = "#ef4444";
    g.lineWidth = s * 0.09;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(-s * 0.42, s * 0.3);
    g.quadraticCurveTo(-s * 0.3, -s * 0.3, s * 0.32, -s * 0.22);
    g.stroke();
    g.beginPath();
    g.moveTo(s * 0.12, -s * 0.4);
    g.lineTo(s * 0.36, -s * 0.21);
    g.lineTo(s * 0.12, -s * 0.02);
    g.stroke();
  },
  new: (g, s) => badge(g, s, "NEW", "#dc2626", false),
  check: (g, s) => {
    g.fillStyle = "#16a34a";
    g.beginPath();
    g.arc(0, 0, s / 2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = s * 0.1;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(-s * 0.22, 0);
    g.lineTo(-s * 0.05, s * 0.17);
    g.lineTo(s * 0.24, -s * 0.16);
    g.stroke();
  },
  heart: (g, s) => {
    const r = s / 2;
    g.fillStyle = "#e11d48";
    g.beginPath();
    g.moveTo(0, r * 0.85);
    g.bezierCurveTo(-r * 1.3, -r * 0.05, -r * 0.6, -r * 1.0, 0, -r * 0.4);
    g.bezierCurveTo(r * 0.6, -r * 1.0, r * 1.3, -r * 0.05, 0, r * 0.85);
    g.fill();
  },
  burst: (g, s) => {
    star(g, s / 2, s / 2.8, 12);
    g.fillStyle = "#8b5cf6";
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = `800 ${Math.round(s * 0.2)}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("WOW", 0, s * 0.02);
  },
  pointer: (g, s) => {
    g.fillStyle = "#111827";
    g.strokeStyle = "#ffffff";
    g.lineWidth = s * 0.05;
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(-s * 0.3, -s * 0.45);
    g.lineTo(s * 0.3, s * 0.12);
    g.lineTo(s * 0.02, s * 0.14);
    g.lineTo(s * 0.18, s * 0.45);
    g.lineTo(s * 0.04, s * 0.5);
    g.lineTo(-s * 0.1, s * 0.2);
    g.lineTo(-s * 0.3, s * 0.38);
    g.closePath();
    g.stroke();
    g.fill();
  },
  beta: (g, s) => badge(g, s, "BETA", "#0284c7", true),
};

/** Draws a sticker centred on (x, y), `size` pixels across. */
export function drawSticker(
  g: CanvasRenderingContext2D,
  id: StickerId,
  x: number,
  y: number,
  size: number,
) {
  g.save();
  g.translate(x, y);
  DRAW[id](g, size);
  g.restore();
}
