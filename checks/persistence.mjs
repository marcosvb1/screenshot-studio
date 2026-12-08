// A saved design survives a restart: settings in D1, images in R2.
import {
  startRuntime,
  expect,
} from "/home/user/oss-new/control/runtime/index.mjs";
import {
  canvasSize,
  choose,
  dashboardPng,
  expectPixel,
  flatPng,
  save,
  startDesign,
} from "./lib.mjs";

const runtime = await startRuntime();
try {
  let context = await runtime.context("member");
  let page = await context.newPage();
  const png = await dashboardPng(page);
  const green = await flatPng(page, [20, 160, 90], 200);
  await startDesign(page, png);
  await page.getByRole("tab", { name: "Background" }).click();
  await page.getByTestId("bg-upload").click();
  await page
    .getByTestId("bg-upload-input")
    .setInputFiles({ name: "green.png", mimeType: "image/png", buffer: green });
  await expectPixel(page, 20, 20, [20, 160, 90]);
  await page.getByTestId("frame-dark").click();
  await page.getByRole("tab", { name: "Screenshot" }).click();
  await page.getByTestId("shot-scale").fill("60");
  await page.getByRole("tab", { name: "Text" }).click();
  await page.getByTestId("add-text").click();
  await page.getByTestId("text-content").fill("Q3 roadmap");
  await choose(page, "canvas-size", /Dribbble/);
  await page.getByTestId("design-title-input").fill("Roadmap teaser");
  const id = await save(page);
  await context.close();

  await runtime.restart();

  const response = await runtime.fetch(`/api/designs/${id}`, {
    role: "member",
  });
  expect(response.status).toBe(200);
  const design = await response.json();
  expect(design.title).toBe("Roadmap teaser");
  expect(design.settings.shot.scale).toBe(60);
  expect(design.settings.frame).toBe("dark");
  expect(design.settings.items.map((item) => item.text)).toContain(
    "Q3 roadmap",
  );
  for (const url of [
    design.screenshotUrl,
    design.backgroundUrl,
    design.thumbnailUrl,
  ]) {
    const file = await runtime.fetch(url, { role: "member" });
    expect(file.status, url).toBe(200);
    expect(file.headers.get("content-type")).toMatch(/^image\//);
  }

  context = await runtime.context("member");
  page = await context.newPage();
  await page.goto("/");
  await expect(page.getByTestId("design-title")).toHaveText(["Roadmap teaser"]);
  await page.getByTestId("design-open").click();
  await expect(page.getByTestId("design-canvas")).toHaveAttribute(
    "data-ready",
    "true",
  );
  expect(await canvasSize(page)).toEqual({ width: 1600, height: 1200 });
  await expect(page.getByTestId("design-title-input")).toHaveValue(
    "Roadmap teaser",
  );
  await expect(page.getByTestId("shot-scale")).toHaveValue("60");
  await expectPixel(page, 20, 20, [20, 160, 90]);
  await page.getByRole("tab", { name: "Text" }).click();
  await expect(page.getByTestId("item-row")).toHaveText(["Q3 roadmap"]);
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await context.close();
} finally {
  await runtime.close();
}
