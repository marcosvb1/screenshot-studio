// Every frozen feature's main path, in the browser and through the JSON API.
import { readFile } from "node:fs/promises";
import {
  startRuntime,
  expect,
} from "/home/user/oss-new/control/runtime/index.mjs";
import {
  canvasSize,
  choose,
  dashboardPng,
  dragOnCanvas,
  expectPixel,
  flatPng,
  inkIn,
  pixel,
  pngSize,
  save,
  startDesign,
} from "./lib.mjs";

const WHITE = [255, 255, 255];
const SIDEBAR = [31, 41, 55];
const runtime = await startRuntime();
try {
  await runtime.assertPrivateAccess(["/", "/designs/new", "/api/designs"]);

  const context = await runtime.context("member", { acceptDownloads: true });
  const page = await context.newPage();
  await page.goto("/");
  await runtime.assertBackLink(page);
  await expect(page.getByTestId("designs-empty")).toBeVisible();

  // F001: import by the file picker; the canvas sizes itself to the screenshot.
  const png = await dashboardPng(page);
  await startDesign(page, png);
  expect(await canvasSize(page)).toEqual({ width: 1600, height: 1000 });
  await expect(page.getByTestId("shot-scale")).toHaveValue("75");
  await runtime.assertBackLink(page);

  // F002 first, so the rest is measured on white: a solid background.
  await page.getByRole("tab", { name: "Background" }).click();
  await page.getByTestId("bg-solid").click();
  await page.getByTestId("bg-color").fill("#ffffff");
  await expectPixel(page, 5, 5, WHITE);

  // F001: shadow, roundness, size, offsets and their reset.
  await page.getByRole("tab", { name: "Screenshot" }).click();
  await page.getByTestId("shadow-none").click();
  await page.getByTestId("shot-radius").fill("0");
  await expectPixel(page, 203, 128, SIDEBAR);
  await page.getByTestId("shot-radius").fill("60");
  await expectPixel(page, 203, 128, WHITE);
  const beside = await pixel(page, 1415, 500);
  await page.getByTestId("shadow-heavy").click();
  await expect
    .poll(async () => (await pixel(page, 1415, 500))[0])
    .toBeLessThan(beside[0] - 10);
  await page.getByTestId("shadow-none").click();
  await expectPixel(page, 260, 500, SIDEBAR);
  await page.getByTestId("shot-scale").fill("60");
  await expectPixel(page, 260, 500, WHITE);
  await page.getByTestId("shot-scale").fill("75");
  await page.getByTestId("shot-offset-x").fill("10");
  await expectPixel(page, 260, 500, WHITE);
  await expectPixel(page, 420, 500, SIDEBAR);
  await page.getByTestId("shot-offset-y").fill("-5");
  await page.getByTestId("reset-screenshot").click();
  await expect(page.getByTestId("shot-scale")).toHaveValue("75");
  await expect(page.getByTestId("shot-offset-x")).toHaveValue("0");
  await expect(page.getByTestId("shot-offset-y")).toHaveValue("0");
  await expectPixel(page, 260, 500, SIDEBAR);

  // F001: replace by dropping a file and by pasting one.
  const red = await flatPng(page, [200, 30, 30], 400);
  await dropFile(page, red);
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-width",
    "533",
  );
  const pasted = await dashboardPng(page, { width: 900, height: 600 });
  await pasteFile(page, pasted);
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-width",
    "1200",
  );
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-height",
    "800",
  );
  await page
    .getByTestId("screenshot-input")
    .setInputFiles({
      name: "dashboard.png",
      mimeType: "image/png",
      buffer: png,
    });
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-width",
    "1600",
  );

  // F002: gradient, transparent, built-in image, upload, filters, frame.
  await page.getByRole("tab", { name: "Background" }).click();
  await page.getByTestId("bg-gradient").click();
  await page.locator('[data-testid^="gradient-"]').nth(1).click();
  await expectPixel(page, 5, 5, WHITE, { not: true });
  expect(await pixel(page, 5, 5)).not.toEqual(await pixel(page, 1595, 995));
  await page.getByTestId("bg-transparent").click();
  await expect.poll(async () => (await pixel(page, 5, 5))[3]).toBe(0);
  await page.getByTestId("bg-image").click();
  await page.locator('[data-testid^="bg-image-"]').first().click();
  await expect
    .poll(async () => (await pixel(page, 5, 5))[3])
    .toBeGreaterThan(200);
  await page.getByTestId("bg-upload").click();
  await page
    .getByTestId("bg-upload-input")
    .setInputFiles({ name: "red.png", mimeType: "image/png", buffer: red });
  await expectPixel(page, 20, 20, [200, 30, 30]);
  await page.getByTestId("bg-grayscale").fill("100");
  await expect
    .poll(async () => {
      const [r, g, b] = await pixel(page, 20, 20);
      return Math.max(r, g, b) - Math.min(r, g, b);
    })
    .toBeLessThan(10);
  await page.getByTestId("bg-brightness").fill("0");
  await expectPixel(page, 20, 20, [0, 0, 0]);
  await page.getByTestId("bg-opacity").fill("50");
  await page.getByTestId("bg-saturation").fill("150");
  await page.getByTestId("bg-blur").fill("8");
  await expect
    .poll(async () => (await pixel(page, 20, 20))[3])
    .toBeLessThan(160);
  await page.getByTestId("reset-background-filters").click();
  for (const [id, value] of [
    ["bg-opacity", "100"],
    ["bg-brightness", "100"],
    ["bg-saturation", "100"],
    ["bg-grayscale", "0"],
    ["bg-blur", "0"],
  ]) {
    await expect(page.getByTestId(id)).toHaveValue(value);
  }
  await expectPixel(page, 20, 20, [200, 30, 30]);
  await page.getByTestId("bg-solid").click();
  await page.getByTestId("bg-color").fill("#ffffff");
  await expectPixel(page, 5, 5, WHITE);
  const shotTop = await pixel(page, 800, 135);
  await page.getByTestId("frame-browser").click();
  await expect
    .poll(async () => JSON.stringify(await pixel(page, 800, 135)))
    .not.toBe(JSON.stringify(shotTop));
  await page.getByTestId("frame-none").click();
  await expect
    .poll(async () => JSON.stringify(await pixel(page, 800, 135)))
    .toBe(JSON.stringify(shotTop));

  // F003: brush, eraser and clear-all.
  await page.getByRole("tab", { name: "Draw" }).click();
  await page.getByTestId("tool-brush").click();
  await page.getByTestId("brush-color").fill("#ff0000");
  await page.getByTestId("brush-size").fill("20");
  await dragOnCanvas(page, [100, 50], [500, 50]);
  await expectPixel(page, 300, 50, [255, 0, 0], { tolerance: 20 });
  await page.getByTestId("tool-eraser").click();
  await dragOnCanvas(page, [100, 50], [500, 50]);
  await expectPixel(page, 300, 50, WHITE);
  await page.getByTestId("tool-brush").click();
  await dragOnCanvas(page, [100, 60], [500, 60]);
  await expectPixel(page, 300, 60, [255, 0, 0], { tolerance: 20 });
  await page.getByTestId("clear-drawing").click();
  await expectPixel(page, 300, 60, WHITE);

  // F003: text, added, edited, styled, hidden, shown and removed.
  await page.getByRole("tab", { name: "Text" }).click();
  await page.getByTestId("add-text").click();
  await expect(page.getByTestId("item-row")).toHaveCount(1);
  await page.getByTestId("text-content").fill("Weekly reports, now automatic");
  await page.getByTestId("text-size").fill("56");
  await page.getByTestId("text-color").fill("#1d4ed8");
  await choose(page, "text-font", "Serif");
  await expect(page.getByTestId("item-row")).toContainText(
    "Weekly reports, now automatic",
  );
  const textBand = [300, 30, 1300, 110];
  await expect.poll(() => inkIn(page, textBand, WHITE)).toBeGreaterThan(200);
  await page.getByTestId("show-text").click();
  await expect.poll(() => inkIn(page, textBand, WHITE)).toBe(0);
  await page.getByTestId("show-text").click();
  await expect.poll(() => inkIn(page, textBand, WHITE)).toBeGreaterThan(200);

  // F003: a sticker placed, resized, moved, hidden; an emoji placed and removed.
  await page.getByRole("tab", { name: "Stickers" }).click();
  await page.locator('[data-testid^="sticker-"]').first().click();
  await page.getByTestId("item-size").fill("90");
  const leftMargin = [20, 440, 150, 560];
  const topRight = [1460, 15, 1590, 125];
  await expect.poll(() => inkIn(page, leftMargin, WHITE)).toBeGreaterThan(300);
  await expect.poll(() => inkIn(page, topRight, WHITE)).toBe(0);
  await dragOnCanvas(page, [96, 500], [1525, 70]);
  await expect.poll(() => inkIn(page, leftMargin, WHITE)).toBe(0);
  await expect.poll(() => inkIn(page, topRight, WHITE)).toBeGreaterThan(300);
  await page.getByTestId("show-stickers").click();
  await expect.poll(() => inkIn(page, topRight, WHITE)).toBe(0);
  await page.getByTestId("show-stickers").click();
  await expect.poll(() => inkIn(page, topRight, WHITE)).toBeGreaterThan(300);
  await page.getByRole("tab", { name: "Symbols" }).click();
  await page.getByTestId("emoji").first().click();
  await expect(page.getByTestId("item-row")).toHaveCount(3);
  await page.getByTestId("remove-item").click();
  await expect(page.getByTestId("item-row")).toHaveCount(2);
  await page.getByTestId("show-emoji").click();
  await page.getByTestId("show-emoji").click();

  // F005: undo and redo step through edits; reset keeps the screenshot.
  await page.getByRole("tab", { name: "Screenshot" }).click();
  await page.getByTestId("shot-scale").fill("50");
  await page.getByTestId("shot-radius").fill("30");
  await page.getByTestId("shadow-heavy").click();
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("shadow-medium")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("shot-radius")).toHaveValue("12");
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("shot-scale")).toHaveValue("75");
  await page.getByTestId("redo").click();
  await expect(page.getByTestId("shot-scale")).toHaveValue("50");
  await page.getByTestId("redo").click();
  await expect(page.getByTestId("shot-radius")).toHaveValue("30");
  for (let i = 0; i < 300; i++) {
    if (await page.getByTestId("undo").isDisabled()) break;
    await page.getByTestId("undo").click();
  }
  await expect(page.getByTestId("undo")).toBeDisabled();
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-ready",
    "false",
  );
  for (let i = 0; i < 300; i++) {
    if (await page.getByTestId("redo").isDisabled()) break;
    await page.getByTestId("redo").click();
  }
  await expect(page.getByTestId("shot-radius")).toHaveValue("30");
  await page.getByTestId("reset").click();
  await expect(page.getByTestId("shot-scale")).toHaveValue("75");
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await page.getByRole("tab", { name: "Text" }).click();
  await expect(page.getByTestId("item-row")).toHaveCount(0);
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("item-row")).toHaveCount(2);

  // F004: preset sizes and full-size downloads in three formats.
  await choose(page, "canvas-size", /X post/);
  expect(await canvasSize(page)).toEqual({ width: 1600, height: 900 });
  await choose(page, "canvas-size", /Square/);
  expect(await canvasSize(page)).toEqual({ width: 1080, height: 1080 });
  for (const [format, extension, magic] of [
    ["PNG", "png", "89504e47"],
    ["JPG", "jpg", "ffd8ff"],
    ["WEBP", "webp", "52494646"],
  ]) {
    await page.getByTestId("export").click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: format }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(
      new RegExp(`\\.${extension}$`),
    );
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, magic.length / 2).toString("hex")).toBe(magic);
    if (format === "PNG")
      expect(pngSize(bytes)).toEqual({ width: 1080, height: 1080 });
  }
  await expect(page.getByTestId("copy")).toBeVisible();
  await choose(page, "canvas-size", /Launch gallery/);
  expect(await canvasSize(page)).toEqual({ width: 1270, height: 760 });

  // F006: save, list, rename, reopen, order, delete.
  await page.getByTestId("design-title-input").fill("Revenue dashboard launch");
  const firstId = await save(page);
  await page.getByRole("link", { name: "Designs" }).click();
  const cards = page.getByTestId("design-card");
  await expect(cards).toHaveCount(1);
  await expect(cards.first().getByTestId("design-title")).toHaveText(
    "Revenue dashboard launch",
  );
  await expect(cards.first().getByTestId("design-edited")).toBeVisible();
  await expect
    .poll(() =>
      cards
        .first()
        .getByTestId("design-thumbnail")
        .evaluate((img) => img.naturalWidth),
    )
    .toBeGreaterThan(0);

  const second = await dashboardPng(page, { width: 1000, height: 640 });
  await startDesign(page, second);
  await page.getByTestId("design-title-input").fill("Billing settings");
  const secondId = await save(page);
  await page.getByRole("link", { name: "Designs" }).click();
  await expect(cards.getByTestId("design-title")).toHaveText([
    "Billing settings",
    "Revenue dashboard launch",
  ]);

  await cards.nth(1).getByTestId("design-menu").click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByTestId("rename-input").fill("Revenue dashboard");
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(cards.nth(1).getByTestId("design-title")).toHaveText(
    "Revenue dashboard",
  );

  // API: the same list and the design's files.
  const list = await (
    await runtime.fetch("/api/designs", { role: "member" })
  ).json();
  expect(list.designs.map((d) => d.title)).toEqual([
    "Billing settings",
    "Revenue dashboard",
  ]);
  const detail = await runtime.fetch(`/api/designs/${firstId}`, {
    role: "member",
  });
  expect(detail.status).toBe(200);
  const design = await detail.json();
  expect(design.settings.canvas.preset).toBe("launch");
  const file = await runtime.fetch(design.screenshotUrl, { role: "member" });
  expect(file.status).toBe(200);
  expect(file.headers.get("content-type")).toMatch(/^image\//);
  const renamed = await runtime.fetch(`/api/designs/${secondId}`, {
    role: "member",
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Billing page" }),
  });
  expect(renamed.status).toBe(200);
  await page.reload();
  await expect(cards.first().getByTestId("design-title")).toHaveText(
    "Billing page",
  );

  // Reopening restores the composition; saving moves it to the top.
  await cards.nth(1).getByTestId("design-open").click();
  await expect(page).toHaveURL(new RegExp(`/designs/${firstId}$`));
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-ready",
    "true",
  );
  expect(await canvasSize(page)).toEqual({ width: 1270, height: 760 });
  await page.getByRole("tab", { name: "Text" }).click();
  await expect(page.getByTestId("item-row")).toHaveCount(2);
  await page
    .getByTestId("item-row")
    .filter({ hasText: "Weekly reports" })
    .click();
  await page.getByTestId("text-content").fill("Reports that write themselves");
  await expect(page.getByTestId("save-state")).toHaveText("Unsaved changes");
  await page.getByTestId("save").click();
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await page.getByRole("link", { name: "Designs" }).click();
  await expect(cards.getByTestId("design-title")).toHaveText([
    "Revenue dashboard",
    "Billing page",
  ]);

  await cards.nth(1).getByTestId("design-menu").click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(cards).toHaveCount(1);
  expect(
    (await runtime.fetch(`/api/designs/${secondId}`, { role: "member" }))
      .status,
  ).toBe(404);

  // The finished design, as a person would show it.
  await cards.first().getByTestId("design-open").click();
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await page.getByRole("tab", { name: "Background" }).click();
  await page.getByTestId("bg-gradient").click();
  await page.locator('[data-testid^="gradient-"]').nth(2).click();
  await page.getByTestId("frame-browser").click();
  await page.getByRole("tab", { name: "Text" }).click();
  await expect(page.getByTestId("item-row").first()).toHaveText(
    "Reports that write themselves",
  );
  await page.getByTestId("item-row").first().click();
  await page.getByTestId("text-color").fill("#ffffff");
  await page.getByTestId("deselect").click();
  await runtime.screenshot(page);
  await context.close();

  // A phone-sized smoke: the list and the editor fit the screen.
  const phone = await runtime.context("member", {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const small = await phone.newPage();
  await small.goto("/");
  await expect(small.getByTestId("design-card")).toHaveCount(1);
  await expect(small.getByTestId("new-design")).toBeVisible();
  await small
    .getByTestId("design-card")
    .first()
    .getByTestId("design-open")
    .click();
  await expect(small.getByTestId("design-canvas")).toBeVisible();
  const overflow = await small.evaluate(() =>
    [...document.querySelectorAll("main")].some(
      (m) => m.scrollWidth > m.clientWidth + 1,
    ),
  );
  expect(overflow).toBe(false);
  await phone.close();
} finally {
  await runtime.close();
}

async function dropFile(page, buffer) {
  const handle = await page.evaluateHandle((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], "dropped.png", { type: "image/png" }));
    return dt;
  }, buffer.toString("base64"));
  await page
    .getByTestId("design-canvas")
    .dispatchEvent("drop", { dataTransfer: handle });
}

async function pasteFile(page, buffer) {
  await page.evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], "pasted.png", { type: "image/png" }));
    window.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }),
    );
  }, buffer.toString("base64"));
}
