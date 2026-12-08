// Who may reach what: designs are private to the member who made them.
import {
  startRuntime,
  expect,
} from "/home/user/oss-new/control/runtime/index.mjs";
import { dashboardPng, save, startDesign } from "./lib.mjs";

const runtime = await startRuntime();
try {
  await runtime.assertPrivateAccess([
    "/",
    "/designs/new",
    "/api/designs",
    "/health",
  ]);

  // The member makes a design.
  const context = await runtime.context("member");
  const page = await context.newPage();
  await startDesign(page, await dashboardPng(page));
  await page.getByTestId("design-title-input").fill("Private roadmap");
  const id = await save(page);
  await context.close();
  const own = await runtime.fetch(`/api/designs/${id}`, { role: "member" });
  expect(own.status).toBe(200);
  const { screenshotUrl, thumbnailUrl } = await own.json();
  const paths = [
    `/api/designs/${id}`,
    screenshotUrl,
    thumbnailUrl,
    `/designs/${id}`,
  ];

  // Anonymous callers and other organizations are refused everywhere.
  for (const role of [undefined, "outsider"]) {
    for (const path of paths) {
      const response = await runtime.fetch(path, { role });
      expect([401, 403], `${role ?? "anonymous"} ${path}`).toContain(
        response.status,
      );
    }
    const patch = await runtime.fetch(`/api/designs/${id}`, {
      role,
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "x" }),
    });
    expect([401, 403]).toContain(patch.status);
    const del = await runtime.fetch(`/api/designs/${id}`, {
      role,
      method: "DELETE",
    });
    expect([401, 403]).toContain(del.status);
  }

  // Another member of the same organization, the owner (an admin) included,
  // neither sees, opens, renames nor deletes it.
  const theirs = await (
    await runtime.fetch("/api/designs", { role: "owner" })
  ).json();
  expect(theirs.designs).toEqual([]);
  for (const path of paths.slice(0, 3)) {
    expect((await runtime.fetch(path, { role: "owner" })).status, path).toBe(
      404,
    );
  }
  const rename = await runtime.fetch(`/api/designs/${id}`, {
    role: "owner",
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Taken" }),
  });
  expect(rename.status).toBe(404);
  expect(
    (
      await runtime.fetch(`/api/designs/${id}`, {
        role: "owner",
        method: "DELETE",
      })
    ).status,
  ).toBe(404);
  const still = await (
    await runtime.fetch(`/api/designs/${id}`, { role: "member" })
  ).json();
  expect(still.title).toBe("Private roadmap");

  const ownerContext = await runtime.context("owner");
  const ownerPage = await ownerContext.newPage();
  await ownerPage.goto("/");
  await expect(ownerPage.getByTestId("designs-empty")).toBeVisible();
  await expect(ownerPage.getByText("Private roadmap")).toHaveCount(0);
  await ownerPage.goto(`/designs/${id}`);
  await expect(ownerPage.getByTestId("design-not-found")).toBeVisible();
  await expect(ownerPage.getByTestId("design-canvas")).toHaveCount(0);
  await ownerContext.close();

  // Bad input is refused rather than stored.
  const blank = await runtime.fetch(`/api/designs/${id}`, {
    role: "member",
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "   " }),
  });
  expect(blank.status).toBe(400);
  expect(
    (
      await runtime.fetch(`/api/designs/${id}/files/secrets`, {
        role: "member",
      })
    ).status,
  ).toBe(404);

  // The app has no sign-in of its own: no public routes, no login page.
  expect(runtime.manifest.public ?? []).toEqual([]);
  for (const path of ["/login", "/signin", "/signup", "/register", "/logout"]) {
    for (const role of [undefined, "member"]) {
      const response = await runtime.fetch(path, { role });
      const body = await response.text();
      expect(response.status, `${path} as ${role ?? "anonymous"}`).not.toBe(
        200,
      );
      expect(body).not.toMatch(/type="password"/i);
    }
  }
} finally {
  await runtime.close();
}
