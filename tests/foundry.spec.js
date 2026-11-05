import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
const evidence = "docs/neural-foundry/phase1";
const snapshot = (page) => page.evaluate(() => window.__foundry.snapshot());
const destination = (page, id) =>
  page.locator(`button[data-destination="${id}"]`);
async function ready(page, path = "./foundry.html") {
  await page.goto(path);
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  await expect
    .poll(async () => (await snapshot(page)).world.cameraError)
    .toBeLessThan(0.04);
}
async function docked(page, id) {
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-destination",
    id,
  );
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-navigation",
    "docked",
    { timeout: 20000 },
  );
  await expect
    .poll(async () => (await snapshot(page)).world?.cameraError ?? 0)
    .toBeLessThan(0.04);
}
const errorsFor = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
};
test("Foundry rendered bounds fit route exclusions and the full rotating rover envelope", async ({
  page,
}) => {
  await ready(page);
  const audit = (await snapshot(page)).world.geometryAudit;
  expect(audit.roverMeasuredRadius).toBeLessThan(audit.roverRadius);
  expect(Math.abs(audit.roverGround)).toBeLessThan(0.001);
  for (const station of audit.stations)
    expect(station.contained, station.id).toBe(true);
  await fs.writeFile(
    `${evidence}/geometry-clearance.json`,
    JSON.stringify(audit, null, 2),
  );
});
test("Foundry background tab freezes the actual journey and resumes without a time jump", async ({
  page,
  context,
}) => {
  await ready(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  await destination(page, "kaatchi").click();
  await expect
    .poll(async () => (await snapshot(page)).navigation.pose.x)
    .toBeLessThan(-0.2);
  const other = await context.newPage();
  await other.goto("about:blank");
  await other.bringToFront();
  await expect
    .poll(async () => (await snapshot(page)).navigation.visible)
    .toBe(false);
  const before = await snapshot(page);
  await page.waitForTimeout(1200);
  const during = await snapshot(page);
  expect(during.navigation.pose).toEqual(before.navigation.pose);
  await page.bringToFront();
  await expect
    .poll(async () => (await snapshot(page)).navigation.visible)
    .toBe(true);
  const resumeStart = await page.evaluate(() => ({
    time: performance.now(),
    pose: window.__foundry.snapshot().navigation.pose,
  }));
  await page.waitForTimeout(250);
  const resumeEnd = await page.evaluate(() => ({
    time: performance.now(),
    pose: window.__foundry.snapshot().navigation.pose,
  }));
  const resumedMs = resumeEnd.time - resumeStart.time;
  const resumedDistance = Math.hypot(
    resumeEnd.pose.x - resumeStart.pose.x,
    resumeEnd.pose.z - resumeStart.pose.z,
  );
  expect(
    resumedDistance,
    `resume moved ${resumedDistance.toFixed(3)} m in ${resumedMs.toFixed(1)} ms`,
  ).toBeLessThanOrEqual(3.8 * (resumedMs / 1000) + 0.05);
  await page.locator("#skip-travel").click();
  await docked(page, "kaatchi");
  await fs.writeFile(
    `${evidence}/tab-background.json`,
    JSON.stringify(
      {
        method:
          "Real background tab; focus emulation disabled. Pose is unchanged while unfocused. The intended foreground sample wait is 250 ms; actual elapsed time is recorded below. Displacement is bounded by the rover's 3.8 m/s speed plus 0.05 m tolerance, so the check does not depend on browser focus-event order.",
        resumedMs,
        resumedDistance,
        before,
        during,
        after: { navigation: { pose: resumeEnd.pose } },
      },
      null,
      2,
    ),
  );
  await other.close();
});
test("Foundry canvas picking, keyboard destinations, motion toggle and view keys work", async ({
  page,
}) => {
  await ready(page);
  const canvas = page.locator("canvas");
  await canvas.focus();
  const initial = (await snapshot(page)).world.camera;
  await page.keyboard.press("ArrowLeft");
  expect((await snapshot(page)).world.camera).not.toEqual(initial);
  await page.keyboard.press("r");
  await expect
    .poll(async () => (await snapshot(page)).world.cameraError)
    .toBeLessThan(0.04);
  await page.getByRole("button", { name: "Pause motion", exact: true }).click();
  const point = (await snapshot(page)).world.pickPoints.find(
    (p) => p.id === "kaatchi",
  );
  await canvas.click({ position: { x: point.x, y: point.y } });
  await docked(page, "kaatchi");
  await destination(page, "lab").focus();
  await page.keyboard.press("Space");
  await docked(page, "lab");
  await page
    .getByRole("button", { name: "Enable motion", exact: true })
    .click();
  await destination(page, "overview").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-navigation",
    "travelling",
  );
  await page.locator("#skip-travel").click();
  await docked(page, "overview");
});
test("Foundry actual rover travels three routes, docks and activates once per journey", async ({
  page,
}) => {
  const errors = errorsFor(page);
  await ready(page);
  const trace = [await snapshot(page)];
  for (const id of ["kaatchi", "lab", "overview"]) {
    await destination(page, id).click();
    await expect(page.locator("#foundry")).toHaveAttribute(
      "data-navigation",
      "travelling",
    );
    const start = (await snapshot(page)).navigation.pose;
    await expect
      .poll(async () => {
        const p = (await snapshot(page)).navigation.pose;
        return Math.hypot(p.x - start.x, p.z - start.z);
      })
      .toBeGreaterThan(0.15);
    trace.push(await snapshot(page));
    await docked(page, id);
    trace.push(await snapshot(page));
  }
  const events = (await snapshot(page)).events;
  expect(
    events.filter((e) => e.type === "station-arrived").map((e) => e.placeId),
  ).toEqual(["kaatchi", "lab", "overview"]);
  expect(events.filter((e) => e.type === "station-activated")).toHaveLength(3);
  expect(errors).toEqual([]);
  await fs.writeFile(
    `${evidence}/journeys.json`,
    JSON.stringify(trace, null, 2),
  );
});
test("Foundry cancels stale journeys, skips once, restores Back and survives orientation change", async ({
  page,
}) => {
  await ready(page);
  await destination(page, "kaatchi").click();
  await expect
    .poll(async () => (await snapshot(page)).navigation.pose.x)
    .toBeLessThan(-0.2);
  await destination(page, "lab").click();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator("#skip-travel").click();
  await docked(page, "lab");
  const labFrame = (await snapshot(page)).world;
  expect(labFrame.target[2]).toBeGreaterThan(-2);
  expect(labFrame.target[2]).toBeLessThan(-1);
  const id = (await snapshot(page)).navigation.journeyId;
  await destination(page, "lab").click();
  expect((await snapshot(page)).navigation.journeyId).toBe(id);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/projects\/kaatchi$/);
  await page.locator("#skip-travel").click();
  await docked(page, "kaatchi");
  await destination(page, "overview").click();
  await page.locator("#skip-travel").click();
  await docked(page, "overview");
  expect((await snapshot(page)).relationships).toEqual([]);
  const state = await snapshot(page);
  expect(
    state.events.filter(
      (e) => e.type === "station-arrived" && e.journeyId === 1,
    ),
  ).toHaveLength(0);
  await fs.writeFile(
    `${evidence}/interruptions.json`,
    JSON.stringify(state, null, 2),
  );
});
test("Foundry manual orbit releases camera, dragging does not select, zoom/reset and screen input work", async ({
  page,
}) => {
  await ready(page);
  await destination(page, "kaatchi").click();
  const canvas = page.locator("canvas"),
    r = await canvas.boundingBox();
  await page.mouse.move(r.x + 45, r.y + r.height - 60);
  await page.mouse.down();
  await page.mouse.move(r.x + 140, r.y + r.height - 120, { steps: 12 });
  await page.mouse.up();
  const after = await snapshot(page);
  expect(after.navigation.destination).toBe("kaatchi");
  expect(after.world.manualCamera).toBe(true);
  const camera = after.world.camera;
  await page.locator("#skip-travel").click();
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-navigation",
    "docked",
  );
  expect((await snapshot(page)).world.camera).toEqual(camera);
  await page.getByRole("button", { name: "Reset view", exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).world.cameraError)
    .toBeLessThan(0.04);
  const before = (await snapshot(page)).world.camera;
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  expect((await snapshot(page)).world.camera).not.toEqual(before);
  await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  await page
    .getByRole("button", { name: "Activate screen", exact: true })
    .click();
  expect((await snapshot(page)).world.screenActive).toBe(true);
  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(page.locator(".preview-window")).toHaveAttribute(
    "data-viewport",
    "390×844",
  );
  await page.keyboard.press("Escape");
  expect((await snapshot(page)).world.screenActive).toBe(false);
  await expect(
    page.getByRole("button", { name: "Activate screen", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/overview$/);
});
test("Foundry case study uses real record, scroll isolates camera, absent media stays honest", async ({
  page,
}) => {
  const errors = errorsFor(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await destination(page, "kaatchi").click();
  await docked(page, "kaatchi");
  await expect(page.locator(".case-study")).toContainText(
    "four-member FORCRUX team",
  );
  await expect(
    page.getByRole("link", { name: "Open website" }),
  ).toHaveAttribute("href", "https://kaatchimedia.com/");
  await expect(page.locator(".tags")).toContainText("Web3Forms");
  await expect(page.locator(".case-study p").first()).toHaveCSS(
    "font-size",
    "16px",
  );
  await expect(
    page.getByText("Walkthrough and screenshots not supplied.", {
      exact: false,
    }),
  ).toBeVisible();
  expect(
    await page.getByRole("button", { name: /Play walkthrough/ }).count(),
  ).toBe(0);
  const panel = page.locator(".inspector"),
    r = await panel.boundingBox(),
    camera = (await snapshot(page)).world.camera;
  await page.mouse.move(r.x + r.width / 2, r.y + 180);
  await page.mouse.wheel(0, 600);
  await expect
    .poll(() => panel.evaluate((e) => e.scrollTop))
    .toBeGreaterThan(100);
  expect((await snapshot(page)).world.camera).toEqual(camera);
  expect(errors).toEqual([]);
});
for (const mode of ["ready", "silent", "blocked", "hang"])
  test(`Foundry controlled preview ${mode} uses real iframe states, not live-site claims`, async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(
      page,
      `./tests/foundry-fixtures/preview.html?mode=${mode}#/projects/kaatchi`,
    );
    if (mode === "hang")
      await page.route(
        (url) =>
          url.hostname === "localhost" &&
          url.pathname.endsWith("/foundry-fixtures/remote.html") &&
          url.searchParams.get("mode") === "hang",
        async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 9500));
          await route.fulfill({
            status: 200,
            contentType: "text/html",
            body: "<!doctype html><title>Delayed frame fixture</title><p>Late load</p>",
          });
        },
      );
    await page
      .getByRole("button", { name: "Activate screen", exact: true })
      .click();
    for (const [label, size] of [
      ["Desktop", "1280×800"],
      ["Tablet", "768×1024"],
      ["Mobile", "390×844"],
    ]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(page.locator(".preview-window")).toHaveAttribute(
        "data-viewport",
        size,
      );
    }
    await page
      .getByRole("button", { name: "Try website preview", exact: true })
      .click();
    const state =
      mode === "silent" ? "unconfirmed" : mode === "hang" ? "timeout" : mode;
    await expect(page.locator(".preview-shell")).toHaveAttribute(
      "data-preview-state",
      state,
      { timeout: 12000 },
    );
    expect(await page.locator("iframe").count()).toBe(
      mode === "blocked" ? 0 : 1,
    );
    if (mode === "silent") {
      await page.evaluate(() =>
        window.postMessage(
          { type: "foundry-preview-ready", nonce: "forged", version: 1 },
          location.origin,
        ),
      );
      await expect(page.locator(".preview-shell")).toHaveAttribute(
        "data-preview-state",
        "unconfirmed",
      );
      // Once the iframe fires load, absence of a cooperative ready message is
      // not a network timeout. It stays visibly unconfirmed after eight seconds.
      await page.waitForTimeout(8200);
      await expect(page.locator(".preview-shell")).toHaveAttribute(
        "data-preview-state",
        "unconfirmed",
      );
      await page
        .getByRole("button", { name: "Retry preview", exact: true })
        .click();
      await expect(page.locator("iframe")).toHaveCount(1);
    }
    if (mode === "hang") {
      // The cross-origin fixture delays its own load past the eight-second
      // deadline. A late load must not overwrite the timeout state.
      await page.waitForTimeout(2200);
      await expect(page.locator(".preview-shell")).toHaveAttribute(
        "data-preview-state",
        "timeout",
      );
    }
    await context.setOffline(true);
    await expect(page.locator(".preview-shell")).toHaveAttribute(
      "data-preview-state",
      "offline",
    );
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(page.locator(".case-study")).toContainText(
      "Frontend Developer",
    );
    await context.setOffline(false);
    await expect(page.locator(".preview-shell")).toHaveAttribute(
      "data-preview-state",
      "idle",
    );
    await page
      .getByRole("button", { name: "Exit screen", exact: true })
      .click();
    await expect(page.locator("iframe")).toHaveCount(0);
  });
test("Foundry public seed excludes fixture; data-only fixture reaches its dock and semantic relationship", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await expect(destination(page, "extension-fixture")).toHaveCount(0);
  await ready(page, "./tests/foundry-fixtures/index.html");
  await destination(page, "extension-fixture").click();
  await docked(page, "extension-fixture");
  await expect(page.locator("#place-content h2")).toHaveText(
    "Extension fixture",
  );
  await expect(page.locator('[data-relationship="fixture-js"]')).toContainText(
    "JavaScript",
  );
  const state = await snapshot(page);
  expect(state.navigation.pose.x).toBe(5.5);
  expect(state.navigation.pose.z).toBe(1.7);
  await page
    .getByRole("button", { name: "Activate screen", exact: true })
    .click();
  await expect(page.locator(".preview-shell")).toContainText(
    "Test-only station. Not portfolio content.",
  );
  await expect(
    page.getByRole("button", { name: "Try website preview", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Exit screen", exact: true }).click();
  await page.screenshot({
    path: `${evidence}/fixture-desktop.png`,
    fullPage: true,
  });
  await fs.writeFile(
    `${evidence}/fixture-extension.json`,
    JSON.stringify(state, null, 2),
  );
});
for (const [name, width, height] of [
  ["desktop", 1440, 960],
  ["tablet", 768, 1024],
  ["mobile", 390, 844],
  ["small-mobile", 320, 720],
  ["landscape", 844, 390],
  ["zoom-equivalent", 720, 480],
])
  test(`Foundry ${name}: actual world, content, readable labels and accessibility`, async ({
    page,
  }) => {
    const errors = errorsFor(page);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    for (const id of ["overview", "kaatchi", "lab"]) {
      await destination(page, id).click();
      await docked(page, id);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      await page.locator(".inspector").evaluate((e) => (e.scrollTop = 0));
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({
        path: `${evidence}/${name}-${id}.png`,
        fullPage: true,
      });
      await page
        .locator(".scene-stage")
        .screenshot({ path: `${evidence}/${name}-${id}-world.png` });
    }
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      axe.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
    expect(errors).toEqual([]);
    await fs.writeFile(
      `${evidence}/${name}-metrics.json`,
      JSON.stringify(await snapshot(page), null, 2),
    );
  });
test("Foundry mobile touch: tap, intentional orbit, drag rejection and normal page scroll", async ({
  browser,
}) => {
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    }),
    page = await context.newPage();
  await ready(
    page,
    "http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html",
  );
  await destination(page, "kaatchi").tap();
  await page.locator("#skip-travel").tap();
  await docked(page, "kaatchi");
  await page.getByRole("button", { name: "Explore camera", exact: true }).tap();
  await page.locator("canvas").scrollIntoViewIfNeeded();
  const r = await page.locator("canvas").boundingBox(),
    cdp = await context.newCDPSession(page),
    before = (await snapshot(page)).world.camera;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: r.x + 30, y: r.y + r.height - 65 }],
  });
  for (let n = 1; n <= 8; n++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: r.x + 30 + n * 12, y: r.y + r.height - 65 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  expect((await snapshot(page)).world.camera).not.toEqual(before);
  expect((await snapshot(page)).navigation.destination).toBe("kaatchi");
  await page.waitForTimeout(400);
  await page
    .getByRole("button", { name: "Exit camera mode", exact: true })
    .tap();
  await expect(page.locator("canvas")).toHaveCSS("touch-action", "pan-y");
  await page.locator("canvas").scrollIntoViewIfNeeded();
  const scrollStart = await page.evaluate(() => scrollY),
    area = await page.locator("canvas").boundingBox();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: area.x + area.width / 2, y: area.y + area.height - 35 }],
  });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { x: area.x + area.width / 2, y: area.y + area.height - 35 - i * 20 },
      ],
    });
    await page.waitForTimeout(20);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(scrollStart + 30);
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Pause motion", exact: true }).tap();
  for (const id of ["lab", "overview", "kaatchi"]) {
    await destination(page, id).tap();
    await docked(page, id);
  }
  await page
    .getByRole("button", { name: "Activate screen", exact: true })
    .tap();
  await expect(page.locator(".preview-shell")).toBeVisible();
  await context.close();
});
test("Foundry WebGL failure, reading mode and reduced motion preserve destinations", async ({
  page,
}) => {
  const errors = errorsFor(page);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith("webgl") ? null : get.call(this, type, ...args);
    };
  });
  await page.goto("./foundry.html");
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-render",
    "reading",
  );
  await destination(page, "kaatchi").click();
  await expect(page.locator(".case-study")).toContainText("FORCRUX");
  await expect(page.locator("canvas")).toHaveCount(0);
  await destination(page, "lab").click();
  await expect(page.locator(".lab-experiment")).toBeVisible();
  await expect(page.locator("[data-output-probability]")).not.toHaveText("—");
  expect(errors).toEqual([]);
  await page.screenshot({
    path: `${evidence}/webgl-fallback.png`,
    fullPage: true,
  });
});
test("Foundry repeated visits release previews and reading mode recreates a bounded renderer", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  const initial = (await snapshot(page)).world;
  for (let i = 0; i < 4; i++) {
    await destination(page, "kaatchi").click();
    await page
      .getByRole("button", { name: "Activate screen", exact: true })
      .click();
    await destination(page, "lab").click();
    await destination(page, "overview").click();
  }
  expect(await page.locator("iframe").count()).toBe(0);
  await page.getByRole("button", { name: "Reading mode", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Show 3D", exact: true }).click();
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  await expect
    .poll(async () => (await snapshot(page)).world.geometries)
    .toBe(initial.geometries);
  const after = (await snapshot(page)).world;
  expect(after.textures).toBe(initial.textures);
  await fs.writeFile(
    `${evidence}/resource-lifecycle.json`,
    JSON.stringify({ initial, after }, null, 2),
  );
});
