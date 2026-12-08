// Draws a design onto a canvas at full size. The preview and every export
// use this one function, so what is downloaded is what was on screen.
import {
  FONTS,
  GRADIENTS,
  canvasSize,
  type DesignSettings,
  type Item,
} from "@/lib/design";
import { drawSticker } from "./stickers";

interface Images {
  screenshot: HTMLImageElement | null;
  /** The picked built-in picture or the member's upload, per the background kind. */
  background: HTMLImageElement | null;
}

const EMOJI_FONT =
  "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";

export function sizeOf(settings: DesignSettings, images: Images) {
  const shot = images.screenshot;
  return canvasSize(
    settings.canvas.preset,
    shot ? { width: shot.naturalWidth, height: shot.naturalHeight } : null,
  );
}

const SHADOWS = {
  none: null,
  light: { blur: 0.02, alpha: 0.2, y: 0.006 },
  medium: { blur: 0.045, alpha: 0.32, y: 0.015 },
  heavy: { blur: 0.08, alpha: 0.55, y: 0.03 },
} as const;

/** Where the screenshot (and its frame) sits, in canvas pixels. */
function shotRect(
  settings: DesignSettings,
  images: Images,
  W: number,
  H: number,
) {
  const img = images.screenshot;
  if (!img) return null;
  const boxW = (W * settings.shot.scale) / 100;
  const boxH = (H * settings.shot.scale) / 100;
  const framed = settings.frame !== "none";
  const bar = framed ? Math.max(14, Math.round(boxW * 0.04)) : 0;
  const k = Math.min(boxW / img.naturalWidth, (boxH - bar) / img.naturalHeight);
  const w = img.naturalWidth * k;
  const h = img.naturalHeight * k + bar;
  return {
    x: (W - w) / 2 + (W * settings.shot.offsetX) / 100,
    y: (H - h) / 2 + (H * settings.shot.offsetY) / 100,
    w,
    h,
    bar,
  };
}

function drawBackground(
  g: CanvasRenderingContext2D,
  s: DesignSettings,
  images: Images,
  W: number,
  H: number,
) {
  const bg = s.background;
  if (bg.kind === "transparent") return;
  g.save();
  g.globalAlpha = bg.opacity / 100;
  const filters = [
    `brightness(${bg.brightness}%)`,
    `saturate(${bg.saturation}%)`,
    `grayscale(${bg.grayscale}%)`,
  ];
  if (bg.blur > 0) filters.push(`blur(${bg.blur}px)`);
  g.filter = filters.join(" ");
  // Blur fades the edges; drawing past them keeps the corners filled.
  const pad = bg.blur * 3;
  const [x, y, w, h] = [-pad, -pad, W + pad * 2, H + pad * 2];
  if (bg.kind === "solid") {
    g.fillStyle = bg.color;
    g.fillRect(x, y, w, h);
  } else if (bg.kind === "gradient") {
    const preset =
      GRADIENTS.find((entry) => entry.id === bg.gradient) ?? GRADIENTS[0];
    const a = ((preset.angle - 90) * Math.PI) / 180;
    const r = Math.abs(W * Math.cos(a)) / 2 + Math.abs(H * Math.sin(a)) / 2;
    const gradient = g.createLinearGradient(
      W / 2 - Math.cos(a) * r,
      H / 2 - Math.sin(a) * r,
      W / 2 + Math.cos(a) * r,
      H / 2 + Math.sin(a) * r,
    );
    preset.stops.forEach((stop, i) =>
      gradient.addColorStop(i / (preset.stops.length - 1), stop),
    );
    g.fillStyle = gradient;
    g.fillRect(x, y, w, h);
  } else if (images.background) {
    // Cover the canvas, cropping the longer side.
    const img = images.background;
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k;
    const ih = img.naturalHeight * k;
    g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  g.restore();
}

function drawShot(
  g: CanvasRenderingContext2D,
  s: DesignSettings,
  images: Images,
  W: number,
  H: number,
) {
  const img = images.screenshot;
  const rect = shotRect(s, images, W, H);
  if (!img || !rect) return;
  const { x, y, w, h, bar } = rect;
  const radius = Math.min(s.shot.radius, w / 2, h / 2);
  const shadow = SHADOWS[s.shot.shadow];
  const unit = Math.min(W, H);
  if (shadow) {
    g.save();
    g.shadowColor = `rgba(0, 0, 0, ${shadow.alpha})`;
    g.shadowBlur = shadow.blur * unit;
    g.shadowOffsetY = shadow.y * unit;
    g.fillStyle = "#000000";
    g.beginPath();
    g.roundRect(x, y, w, h, radius);
    g.fill();
    g.restore();
  }
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.clip();
  if (bar) {
    const dark = s.frame === "dark";
    g.fillStyle = dark ? "#26272e" : "#e7e8ec";
    g.fillRect(x, y, w, bar);
    const dot = bar * 0.16;
    ["#f05f57", "#f8bc2f", "#2fc842"].forEach((color, i) => {
      g.fillStyle = dark ? "#55565f" : color;
      g.beginPath();
      g.arc(x + bar * 0.6 + i * dot * 3.2, y + bar / 2, dot, 0, Math.PI * 2);
      g.fill();
    });
    if (s.frame === "browser") {
      g.fillStyle = "#f8f8fa";
      const pw = w * 0.5;
      g.beginPath();
      g.roundRect(x + (w - pw) / 2, y + bar * 0.22, pw, bar * 0.56, bar * 0.28);
      g.fill();
    }
  }
  g.drawImage(img, x, y + bar, w, h - bar);
  g.restore();
}

function drawStrokes(
  g: CanvasRenderingContext2D,
  s: DesignSettings,
  W: number,
  H: number,
) {
  if (!s.drawing.length) return;
  // Strokes go on their own layer so the eraser removes ink only.
  const layer = document.createElement("canvas");
  layer.width = W;
  layer.height = H;
  const l = layer.getContext("2d")!;
  l.lineCap = "round";
  l.lineJoin = "round";
  for (const stroke of s.drawing) {
    l.globalCompositeOperation = stroke.erase
      ? "destination-out"
      : "source-over";
    l.strokeStyle = stroke.color;
    l.fillStyle = stroke.color;
    l.lineWidth = stroke.size;
    const p = stroke.points;
    if (p.length === 2) {
      l.beginPath();
      l.arc(p[0]! * W, p[1]! * H, stroke.size / 2, 0, Math.PI * 2);
      l.fill();
      continue;
    }
    l.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      const px = p[i]! * W;
      const py = p[i + 1]! * H;
      if (i === 0) l.moveTo(px, py);
      else l.lineTo(px, py);
    }
    l.stroke();
  }
  g.drawImage(layer, 0, 0);
}

function fontOf(item: Item) {
  const stack =
    FONTS.find((font) => font.id === item.font)?.stack ?? FONTS[0].stack;
  return `600 ${item.size}px ${stack}`;
}

export function isShown(s: DesignSettings, item: Item) {
  return s.show[item.kind];
}

/** The item's box in canvas pixels, for hit tests and the selection outline. */
export function itemBounds(
  g: CanvasRenderingContext2D,
  item: Item,
  W: number,
  H: number,
) {
  const cx = item.x * W;
  const cy = item.y * H;
  let w = item.size;
  let h = item.size;
  if (item.kind === "text") {
    g.font = fontOf(item);
    const lines = (item.text ?? "").split("\n");
    w = Math.max(
      item.size * 0.5,
      ...lines.map((line) => g.measureText(line).width),
    );
    h = item.size * 1.25 * lines.length;
  }
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function drawItem(
  g: CanvasRenderingContext2D,
  item: Item,
  W: number,
  H: number,
) {
  const cx = item.x * W;
  const cy = item.y * H;
  g.save();
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (item.kind === "text") {
    g.font = fontOf(item);
    g.fillStyle = item.color ?? "#111827";
    const lines = (item.text ?? "").split("\n");
    const lh = item.size * 1.25;
    lines.forEach((line, i) =>
      g.fillText(line, cx, cy + (i - (lines.length - 1) / 2) * lh),
    );
  } else if (item.kind === "emoji") {
    g.font = `${item.size * 0.85}px ${EMOJI_FONT}`;
    g.fillText(item.emoji ?? "", cx, cy);
  } else if (item.sticker) {
    drawSticker(g, item.sticker, cx, cy, item.size);
  }
  g.restore();
}

/** Draws the whole design; the canvas is resized to the design's size. */
export function renderDesign(
  canvas: HTMLCanvasElement,
  s: DesignSettings,
  images: Images,
) {
  const { width: W, height: H } = sizeOf(s, images);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.clearRect(0, 0, W, H);
  drawBackground(g, s, images, W, H);
  drawShot(g, s, images, W, H);
  drawStrokes(g, s, W, H);
  for (const item of s.items) if (isShown(s, item)) drawItem(g, item, W, H);
}

/** The canvas as an image file. JPG has no transparency, so it sits on white. */
export function exportBlob(
  canvas: HTMLCanvasElement,
  type: "image/png" | "image/jpeg" | "image/webp",
  width = canvas.width,
): Promise<Blob> {
  const out = document.createElement("canvas");
  out.width = width;
  out.height = Math.max(1, Math.round((canvas.height * width) / canvas.width));
  const g = out.getContext("2d")!;
  if (type === "image/jpeg") {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, out.width, out.height);
  }
  g.imageSmoothingQuality = "high";
  g.drawImage(canvas, 0, 0, out.width, out.height);
  return new Promise((resolve, reject) =>
    out.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("The image could not be made")),
      type,
      0.92,
    ),
  );
}
