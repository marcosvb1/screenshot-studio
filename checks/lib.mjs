// Shared helpers for the suites: images made in the page, and reads of the
// editor's canvas, which is what a person sees.
import { expect } from "/home/user/oss-new/control/runtime/index.mjs";

/** A PNG of a made-up analytics dashboard, drawn in the page. */
export async function dashboardPng(page, { width = 1200, height = 750 } = {}) {
  const base64 = await page.evaluate(
    ({ width, height }) => {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      const g = c.getContext("2d");
      g.fillStyle = "rgb(248,250,252)";
      g.fillRect(0, 0, width, height);
      // Sidebar: the left 20%, one flat colour the checks look for.
      g.fillStyle = "rgb(31,41,55)";
      g.fillRect(0, 0, width * 0.2, height);
      g.fillStyle = "rgb(75,85,99)";
      for (let i = 0; i < 6; i++)
        g.fillRect(24, 90 + i * 44, width * 0.2 - 48, 18);
      g.fillStyle = "rgb(255,255,255)";
      g.fillRect(width * 0.2, 0, width * 0.8, 64);
      g.fillStyle = "rgb(17,24,39)";
      g.font = "bold 26px sans-serif";
      g.fillText("Weekly revenue", width * 0.2 + 32, 42);
      const cards = ["$48,210", "1,284", "3.9%"];
      cards.forEach((label, i) => {
        const x = width * 0.2 + 32 + i * ((width * 0.8 - 64) / 3);
        g.fillStyle = "rgb(255,255,255)";
        g.fillRect(x, 96, (width * 0.8 - 64) / 3 - 20, 110);
        g.fillStyle = "rgb(17,24,39)";
        g.font = "bold 30px sans-serif";
        g.fillText(label, x + 20, 170);
      });
      const bars = [0.4, 0.55, 0.5, 0.7, 0.65, 0.85, 0.8, 0.95];
      bars.forEach((h, i) => {
        g.fillStyle = i % 2 ? "rgb(99,102,241)" : "rgb(129,140,248)";
        const bh = h * (height - 300);
        g.fillRect(width * 0.2 + 48 + i * 100, height - 40 - bh, 60, bh);
      });
      return c.toDataURL("image/png").split(",")[1];
    },
    { width, height },
  );
  return Buffer.from(base64, "base64");
}

/** A PNG of one flat colour. */
export async function flatPng(page, [r, g, b], size = 64) {
  const base64 = await page.evaluate(
    ({ r, g, b, size }) => {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const x = c.getContext("2d");
      x.fillStyle = `rgb(${r},${g},${b})`;
      x.fillRect(0, 0, size, size);
      return c.toDataURL("image/png").split(",")[1];
    },
    { r, g, b, size },
  );
  return Buffer.from(base64, "base64");
}

/** The editor canvas's pixel at (x, y) in canvas pixels, as [r, g, b, a]. */
export function pixel(page, x, y) {
  return page.evaluate(
    ([x, y]) => {
      const c = document.querySelector('[data-testid="design-canvas"]');
      return Array.from(
        c.getContext("2d").getImageData(Math.round(x), Math.round(y), 1, 1)
          .data,
      );
    },
    [x, y],
  );
}

/** How many pixels in the rectangle differ from [r, g, b] by more than 40. */
export function inkIn(page, [x0, y0, x1, y1], [r, g, b]) {
  return page.evaluate(
    ({ x0, y0, x1, y1, r, g, b }) => {
      const c = document.querySelector('[data-testid="design-canvas"]');
      const d = c.getContext("2d").getImageData(x0, y0, x1 - x0, y1 - y0).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (
          Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) >
          40
        )
          n++;
      }
      return n;
    },
    { x0, y0, x1, y1, r, g, b },
  );
}

export const near = (actual, expected, tolerance = 12) =>
  expected.every((value, i) => Math.abs(actual[i] - value) <= tolerance);

/** Waits until the canvas pixel at (x, y) is near `rgb` (or not, with `not`). */
export async function expectPixel(
  page,
  x,
  y,
  rgb,
  { not = false, tolerance = 12 } = {},
) {
  await expect
    .poll(async () => near(await pixel(page, x, y), rgb, tolerance), {
      message: `pixel ${x},${y} ${not ? "not " : ""}near ${rgb}`,
    })
    .toBe(!not);
}

export async function canvasSize(page) {
  const c = page.getByTestId("design-canvas");
  return {
    width: Number(await c.getAttribute("data-width")),
    height: Number(await c.getAttribute("data-height")),
  };
}

/** Drags on the canvas from one canvas-pixel point to another. */
export async function dragOnCanvas(page, from, to, steps = 8) {
  const c = page.getByTestId("design-canvas");
  await c.scrollIntoViewIfNeeded();
  const box = await c.boundingBox();
  const { width, height } = await canvasSize(page);
  const at = ([x, y]) => [
    box.x + (x / width) * box.width,
    box.y + (y / height) * box.height,
  ];
  const [fx, fy] = at(from);
  const [tx, ty] = at(to);
  await page.mouse.move(fx, fy);
  await page.mouse.down();
  await page.mouse.move(tx, ty, { steps });
  await page.mouse.up();
}

/** Picks an option of a select the editor shows. */
export async function choose(page, testId, optionName) {
  await page.getByTestId(testId).click();
  await page.getByRole("option", { name: optionName }).click();
}

/** Width and height from a PNG's header. */
export function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

/** Opens a fresh editor and imports `png` through the file picker. */
export async function startDesign(page, png) {
  await page.goto("/");
  await page.getByTestId("new-design").click();
  await expect(page).toHaveURL(/\/designs\/new$/);
  await page
    .getByTestId("screenshot-input")
    .setInputFiles({
      name: "dashboard.png",
      mimeType: "image/png",
      buffer: png,
    });
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-ready",
    "true",
  );
}

/** Saves the open design and returns its id from the address. */
export async function save(page) {
  await page.getByTestId("save").click();
  await expect(page).toHaveURL(/\/designs\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  return page.url().split("/").pop();
}
