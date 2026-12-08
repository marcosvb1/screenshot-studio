// The design model the editor draws from and the server stores. Shared by
// both, so what is saved is exactly what was drawn.
import { z } from "zod";

export const CANVAS_PRESETS = [
  { id: "auto", label: "Fit to screenshot", width: 0, height: 0 },
  { id: "launch", label: "Launch gallery", width: 1270, height: 760 },
  { id: "x", label: "X post", width: 1600, height: 900 },
  { id: "square", label: "Square", width: 1080, height: 1080 },
  { id: "dribbble", label: "Dribbble", width: 1600, height: 1200 },
  { id: "widescreen", label: "Widescreen", width: 1920, height: 1080 },
] as const;
export type CanvasPresetId = (typeof CANVAS_PRESETS)[number]["id"];

const SHADOWS = ["none", "light", "medium", "heavy"] as const;
const FRAMES = ["none", "light", "dark", "browser"] as const;
const BACKGROUND_KINDS = [
  "solid",
  "gradient",
  "transparent",
  "image",
  "upload",
] as const;

export const GRADIENTS = [
  { id: "dusk", label: "Dusk", angle: 135, stops: ["#4f46e5", "#db2777"] },
  { id: "lagoon", label: "Lagoon", angle: 120, stops: ["#0ea5e9", "#14b8a6"] },
  { id: "citrus", label: "Citrus", angle: 160, stops: ["#f59e0b", "#ef4444"] },
  { id: "meadow", label: "Meadow", angle: 135, stops: ["#22c55e", "#0f766e"] },
  { id: "plum", label: "Plum", angle: 200, stops: ["#7c3aed", "#1e1b4b"] },
  { id: "peach", label: "Peach", angle: 90, stops: ["#fda4af", "#fde68a"] },
  { id: "steel", label: "Steel", angle: 150, stops: ["#64748b", "#0f172a"] },
  {
    id: "aurora",
    label: "Aurora",
    angle: 135,
    stops: ["#06b6d4", "#8b5cf6", "#ec4899"],
  },
] as const;

export const SOLID_SWATCHES = [
  "#ffffff",
  "#f1f5f9",
  "#0f172a",
  "#1e3a8a",
  "#065f46",
  "#7c2d12",
  "#fde047",
  "#f472b6",
] as const;

// Bundled pictures in public/backgrounds, drawn for this app.
export const BACKGROUND_IMAGES = [
  { id: "waves", label: "Waves" },
  { id: "grid", label: "Grid" },
  { id: "blobs", label: "Blobs" },
  { id: "rays", label: "Rays" },
] as const;

// System font stacks: no font files are shipped.
export const FONTS = [
  {
    id: "sans",
    label: "Sans",
    stack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  { id: "serif", label: "Serif", stack: "Georgia, 'Times New Roman', serif" },
  {
    id: "mono",
    label: "Mono",
    stack: "ui-monospace, Menlo, Consolas, monospace",
  },
  {
    id: "rounded",
    label: "Rounded",
    stack: "ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif",
  },
  {
    id: "hand",
    label: "Handwriting",
    stack: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
  },
] as const;
type FontId = (typeof FONTS)[number]["id"];

export const EMOJI_CATEGORIES = [
  {
    id: "smileys",
    label: "Smileys",
    emoji: ["😀", "😄", "😍", "🤩", "😎", "🤔", "😮", "🥳", "😅", "🙌"],
  },
  {
    id: "hands",
    label: "Hands",
    emoji: ["👍", "👎", "👏", "👉", "👈", "👆", "👇", "✌️", "🤝", "💪"],
  },
  {
    id: "objects",
    label: "Objects",
    emoji: ["🚀", "💡", "📈", "🔥", "🎉", "📌", "🔔", "💬", "⏱️", "🛠️"],
  },
  {
    id: "symbols",
    label: "Symbols",
    emoji: ["✅", "❌", "⭐", "❤️", "⚡", "✨", "❗", "❓", "➡️", "🆕"],
  },
] as const;

export const STICKERS = [
  { id: "star", label: "Star" },
  { id: "arrow", label: "Arrow" },
  { id: "new", label: "New badge" },
  { id: "check", label: "Check" },
  { id: "heart", label: "Heart" },
  { id: "burst", label: "Burst" },
  { id: "pointer", label: "Pointer" },
  { id: "beta", label: "Beta tag" },
] as const;
export type StickerId = (typeof STICKERS)[number]["id"];

const ids = <T extends readonly { id: string }[]>(list: T) =>
  list.map((entry) => entry.id) as [T[number]["id"], ...T[number]["id"][]];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const percent = (min: number, max: number) => z.number().min(min).max(max);

const stroke = z.object({
  color: hex,
  size: z.number().min(1).max(400),
  erase: z.boolean(),
  // x, y pairs as fractions of the canvas.
  points: z.array(z.number().min(-1).max(2)).max(20000),
});

const item = z.object({
  id: z.string().min(1).max(40),
  kind: z.enum(["text", "emoji", "sticker"]),
  x: z.number().min(-1).max(2),
  y: z.number().min(-1).max(2),
  size: z.number().min(8).max(2000),
  text: z.string().max(500).optional(),
  font: z.enum(ids(FONTS)).optional(),
  color: hex.optional(),
  emoji: z.string().max(16).optional(),
  sticker: z.enum(ids(STICKERS)).optional(),
});

export const designSettings = z.object({
  canvas: z.object({ preset: z.enum(ids(CANVAS_PRESETS)) }),
  shot: z.object({
    scale: percent(10, 100),
    radius: z.number().min(0).max(400),
    shadow: z.enum(SHADOWS),
    offsetX: percent(-100, 100),
    offsetY: percent(-100, 100),
  }),
  background: z.object({
    kind: z.enum(BACKGROUND_KINDS),
    color: hex,
    gradient: z.enum(ids(GRADIENTS)),
    image: z.enum(ids(BACKGROUND_IMAGES)),
    opacity: percent(0, 100),
    brightness: percent(0, 200),
    saturation: percent(0, 200),
    grayscale: percent(0, 100),
    blur: z.number().min(0).max(100),
  }),
  frame: z.enum(FRAMES),
  drawing: z.array(stroke).max(1000),
  items: z.array(item).max(300),
  show: z.object({
    text: z.boolean(),
    emoji: z.boolean(),
    sticker: z.boolean(),
  }),
});

export type DesignSettings = z.infer<typeof designSettings>;
type Stroke = z.infer<typeof stroke>;
export type Item = z.infer<typeof item>;

export const DEFAULT_SHOT: DesignSettings["shot"] = {
  scale: 75,
  radius: 12,
  shadow: "medium",
  offsetX: 0,
  offsetY: 0,
};

export const DEFAULT_FILTERS = {
  opacity: 100,
  brightness: 100,
  saturation: 100,
  grayscale: 0,
  blur: 0,
} as const;

export const DEFAULT_SETTINGS: DesignSettings = {
  canvas: { preset: "auto" },
  shot: DEFAULT_SHOT,
  background: {
    kind: "gradient",
    color: "#ffffff",
    gradient: "dusk",
    image: "waves",
    ...DEFAULT_FILTERS,
  },
  frame: "none",
  drawing: [],
  items: [],
  show: { text: true, emoji: true, sticker: true },
};

/** The styling reset: everything back to defaults but the canvas size. */
export function resetSettings(settings: DesignSettings): DesignSettings {
  return { ...DEFAULT_SETTINGS, canvas: settings.canvas };
}

/** The canvas size in pixels for a preset and the screenshot's size. */
export function canvasSize(
  preset: CanvasPresetId,
  shot: { width: number; height: number } | null,
): { width: number; height: number } {
  const fixed = CANVAS_PRESETS.find((entry) => entry.id === preset);
  if (fixed && fixed.width) return { width: fixed.width, height: fixed.height };
  if (!shot) return { width: 1600, height: 1000 };
  // At the default 75% the screenshot is drawn at its own resolution.
  let width = shot.width / 0.75;
  let height = shot.height / 0.75;
  const largest = Math.max(width, height);
  if (largest > MAX_SIDE) {
    width = (width * MAX_SIDE) / largest;
    height = (height * MAX_SIDE) / largest;
  }
  return {
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
}

const MAX_SIDE = 6000;

export const TITLE_MAX = 120;
export const titleInput = z
  .string()
  .trim()
  .min(1, "Give the design a title")
  .max(TITLE_MAX);
