import { openPortfolioMenu } from "./portfolio-menu.mjs";
import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";

const evidence = "test-results/phase2";
test.beforeAll(() => fs.mkdir(evidence, { recursive:true }));
const snapshot = (page) => page.evaluate(() => window.__foundry.snapshot());

async function openLab(page) {
  await page.goto("./foundry.html#/lab");
  await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
  if (await page.locator("#skip-travel").isVisible())
    await page.locator("#skip-travel").click();
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", "lab");
  await expect(page.locator("#foundry")).toHaveAttribute("data-navigation", "docked");
  await expect(page.locator(".lab-experiment")).toBeVisible();
  await expect.poll(async () => (await snapshot(page)).world?.cameraError ?? 0).toBeLessThan(0.04);
  await expect.poll(async () => (await snapshot(page)).lab?.trace?.probability).toBeGreaterThan(0);
  await expect.poll(async () => (await snapshot(page)).world?.labRevision).toBe(0);
}

test("the running Worker drives exact 2–4–4–1 DOM and 3D snapshots", async ({ page }) => {
  await openLab(page);
  const app = await snapshot(page);
  expect(app.lab.topology).toEqual([2, 4, 4, 1]);
  expect(app.lab.weights.map((layer) => layer.length)).toEqual([4, 4, 1]);
  expect(app.world.labUnitCount).toBe(11);
  expect(app.world.labConnectionCount).toBe(28);
  expect(app.world.labVisibleConnectionCount).toBe(28);
  expect(app.world.labRevision).toBe(app.lab.parameterRevision);
  expect(app.world.labVisible).toBe(true);
  expect(await page.locator("[data-output-probability]").evaluate((e) => e.value)).toBe(
    app.lab.trace.probability.toFixed(5),
  );
  const edge = app.lab.weights[0][0][0];
  expect(await page.locator("[data-edge-weight]").evaluate((e) => e.value)).toBe(
    `${edge >= 0 ? "+" : "−"}${Math.abs(edge).toFixed(4)}`,
  );
  expect(await page.locator("[data-edge-update]").textContent()).toContain("Next epoch preview");
  await fs.mkdir(evidence, { recursive: true });
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
  await page.screenshot({ path: `${evidence}/desktop-lab.png`, fullPage: true });
  await page.locator(".scene-stage").screenshot({ path: `${evidence}/desktop-lab-world.png` });

  const bounds = await page.locator(".scene-stage canvas").boundingBox();
  const point = app.world.labPickPoints.find((unit) => unit.id === 10);
  expect(point).toBeTruthy();
  expect(point.x).toBeGreaterThan(0);
  expect(point.x).toBeLessThan(bounds.width);
  expect(point.y).toBeGreaterThan(0);
  expect(point.y).toBeLessThan(bounds.height);
  await page.mouse.move(bounds.x + point.x, bounds.y + point.y);
  await expect.poll(async () => (await snapshot(page)).world?.labHoveredUnit).toBe(10);
  await page.mouse.click(bounds.x + point.x, bounds.y + point.y);
  await expect.poll(async () => (await snapshot(page)).world?.labSelectedUnit).toBe(10);
  await expect(page.locator('.lab-unit-button[data-unit="10"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-selected-unit-title]")).toContainText("Output");
  await page.locator('.lab-unit-button[data-unit="3"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('.lab-unit-button[data-unit="3"]')).toHaveAttribute("aria-pressed", "true");
});

test("weight and bias editors create new numerical revisions", async ({ page }) => {
  await openLab(page);
  let app = await snapshot(page);
  await page.locator("#lab-connection-select").selectOption("L1-N1→N2");
  await page.locator("#lab-weight-editor").evaluate((input) => {
    input.value = "0.3";
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect.poll(async () => (await snapshot(page)).lab?.parameterRevision).toBe(app.lab.parameterRevision + 1);
  app = await snapshot(page);
  expect(app.lab.weights[0][1][0]).toBe(0.3);
  expect(app.world.labRevision).toBe(app.lab.parameterRevision);

  await page.locator('.lab-unit-button[data-unit="5"]').click();
  await page.locator("#lab-bias-1-3").evaluate((input) => {
    input.value = "0.4";
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect.poll(async () => (await snapshot(page)).lab?.parameterRevision).toBe(app.lab.parameterRevision + 1);
  app = await snapshot(page);
  expect(app.lab.biases[0][3]).toBe(0.4);
  expect(app.world.labRevision).toBe(app.lab.parameterRevision);
});

test("labelled samples, custom inputs and reduced-motion forward/backward replays are honest", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openLab(page);
  await page.locator('[data-sample="11"]').click();
  await expect.poll(async () => (await snapshot(page)).lab?.selectedSampleId).toBe("11");
  let lab = (await snapshot(page)).lab;
  expect(lab.target).toBe(0);
  expect(lab.trace.loss).not.toBeNull();

  await page.locator("#lab-input-1").evaluate((input) => {
    input.value = "0.37";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect.poll(async () => (await snapshot(page)).lab?.inputs[0]).toBeCloseTo(0.37, 4);
  lab = (await snapshot(page)).lab;
  expect(lab.selectedSampleId).toBeNull();
  expect(lab.target).toBeNull();
  expect(lab.trace.loss).toBeNull();
  expect(await page.locator("[data-sample-loss]").textContent()).toBe("Sample loss —");

  const initialEpoch = lab.epoch;
  await page.locator("[data-forward-replay]").click();
  await expect.poll(async () => (await snapshot(page)).lab?.forwardProgress).toBe(3);
  expect((await snapshot(page)).lab.epoch).toBe(initialEpoch);
  expect((await snapshot(page)).lab.playback).toBe("");
  await page.locator('[data-sample="01"]').click();
  await page.locator("[data-backward-replay]").click();
  await expect.poll(async () => (await snapshot(page)).lab?.backwardProgress).toBe(3);
  lab = (await snapshot(page)).lab;
  expect(lab.sampleGradients).not.toBeNull();
  expect(lab.epoch).toBe(initialEpoch);
});

test("SGD update arithmetic, revision comparison and opt-in training match the worker", async ({ page }) => {
  await openLab(page);
  const before = (await snapshot(page)).lab;
  await page.locator("[data-train-epoch]").click();
  await expect.poll(async () => (await snapshot(page)).lab?.epoch).toBe(before.epoch + 1);
  const app = await snapshot(page), after = app.lab, update = after.lastParameterDelta;
  expect(after.parameterRevision).toBe(before.parameterRevision + 1);
  expect(app.world.labRevision).toBe(after.parameterRevision);
  expect(update.beforeRevision).toBe(before.parameterRevision);
  expect(update.afterRevision).toBe(after.parameterRevision);
  for (let layer = 0; layer < before.weights.length; layer++) {
    for (let unit = 0; unit < before.weights[layer].length; unit++) {
      for (let source = 0; source < before.weights[layer][unit].length; source++)
        expect(after.weights[layer][unit][source]).toBeCloseTo(
          before.weights[layer][unit][source] - before.learningRate * before.batchGradients.weightGradients[layer][unit][source],
          12,
        );
      expect(after.biases[layer][unit]).toBeCloseTo(
        before.biases[layer][unit] - before.learningRate * before.batchGradients.biasGradients[layer][unit],
        12,
      );
    }
  }
  expect(after.comparison.before).toHaveLength(4);
  expect(after.comparison.after).toHaveLength(4);
  await expect(page.locator("[data-edge-update]")).toContainText("Last epoch r0→r1");
  expect(await page.locator('[data-prediction="00"]').count()).toBe(1);

  const stoppedAt = after.epoch;
  await page.locator("[data-train-start]").click();
  await expect.poll(async () => (await snapshot(page)).lab?.training).toBe("running");
  const measurementStart = await page.evaluate(() => performance.now());
  const sequenceStart = (await snapshot(page)).lab.sequence;
  await page.waitForTimeout(1000);
  const measurementEnd = await page.evaluate(() => performance.now());
  const running = (await snapshot(page)).lab;
  await expect.poll(async () => (await snapshot(page)).lab?.epoch).toBeGreaterThan(stoppedAt);
  await page.locator("[data-train-pause]").click();
  await expect.poll(async () => (await snapshot(page)).lab?.training).toBe("stopped");
  expect((await snapshot(page)).lab.trainingRequested).toBe(false);
  const elapsedSeconds = (measurementEnd - measurementStart) / 1000;
  const snapshotRate = (running.sequence - sequenceStart) / elapsedSeconds;
  expect(snapshotRate).toBeLessThanOrEqual(10.5);
  await fs.mkdir(evidence, { recursive: true });
  await fs.writeFile(`${evidence}/performance.json`, JSON.stringify({
    environment: "Local desktop browser, Playwright, no network/CPU throttling; not a physical-device result.",
    userAgent: await page.evaluate(() => navigator.userAgent),
    viewport: page.viewportSize(),
    browserRenderer: app.world.renderer,
    sampleSeconds: elapsedSeconds,
    epochsPerSecond: (running.epoch - stoppedAt) / elapsedSeconds,
    workerSnapshotsPerSecond: snapshotRate,
    phase2DrawCalls: app.world.drawCalls,
    phase2Triangles: app.world.triangles,
    p95FrameIntervalMs: app.world.p95FrameMs,
    lastRenderMs: app.world.lastRenderMs,
    workerSequenceDuringSample: [sequenceStart, running.sequence],
  }, null, 2));

  const beforeReset = (await snapshot(page)).lab;
  await page.locator("[data-lab-reset]").click();
  await expect.poll(async () => (await snapshot(page)).lab?.runId).toBeGreaterThan(beforeReset.runId);
  let reset = (await snapshot(page)).lab;
  expect(reset.epoch).toBe(0);
  expect(reset.parameterRevision).toBe(0);
  expect(reset.weights).toEqual(before.weights);
  const revision = reset.parameterRevision;
  await openPortfolioMenu(page);
  await page.locator('.section-navigation [data-destination="overview"]').click();
  if (await page.locator("#skip-travel").isVisible())
    await page.locator("#skip-travel").click();
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", "overview");
  await expect.poll(async () => (await snapshot(page)).lab?.activity).toBe("offscreen");
  reset = (await snapshot(page)).lab;
  expect(reset.parameterRevision).toBe(revision);
  expect(reset.weights).toEqual(before.weights);
});

test("the complete numerical lab stays usable in narrow and reading-mode layouts", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openLab(page);
  await fs.mkdir(evidence, { recursive: true });
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
  await page.screenshot({ path: `${evidence}/tablet-lab.png`, fullPage: true });
  await page.locator(".scene-stage").screenshot({ path: `${evidence}/tablet-lab-world.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
  await expect(page.locator(".lab-stage-nav")).toBeVisible();
  await page.screenshot({ path: `${evidence}/mobile-lab.png`, fullPage: true });
  await page.locator(".scene-stage").screenshot({ path: `${evidence}/mobile-lab-world.png` });
  await expect(page.locator("[data-lab-stage-previous]")).toBeDisabled();
  await page.locator("[data-lab-stage-next]").click();
  await expect.poll(async () => (await snapshot(page)).world?.labStage).toBe(1);
  await expect.poll(async () => (await snapshot(page)).world?.labVisibleConnectionCount).toBe(16);
  await expect(page.locator("[data-lab-stage-previous]")).toBeEnabled();
  await page.locator("[data-lab-stage-previous]").click();
  await expect.poll(async () => (await snapshot(page)).world?.labStage).toBe(0);
  await page.locator('[data-lab-stage="1"]').click();
  await expect(page.locator('[data-lab-stage="1"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-lab-stage-status]")).toContainText("Layer 2 of 3");
  await expect.poll(async () => (await snapshot(page)).world?.labStage).toBe(1);
  await expect.poll(async () => (await snapshot(page)).world?.labVisibleConnectionCount).toBe(16);
  await expect.poll(async () => (await snapshot(page)).world?.cameraError ?? 0).toBeLessThan(0.04);
  const labWorld = (await snapshot(page)).world;
  const labStation = labWorld.stations.find((station) => station.id === "lab");
  expect(labStation).toBeTruthy();
  expect(labWorld.target[0]).toBeGreaterThan(labStation.min[0]);
  expect(labWorld.target[0]).toBeLessThan(labStation.max[0]);
  await page.setViewportSize({ width: 320, height: 720 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('[data-lab-stage="0"]').click();
  await expect.poll(async () => (await snapshot(page)).world?.labStage).toBe(0);
  await expect.poll(async () => (await snapshot(page)).world?.labVisibleConnectionCount).toBe(8);
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
  await page.screenshot({ path: `${evidence}/small-mobile-lab.png`, fullPage: true });
  await page.locator(".scene-stage").screenshot({ path: `${evidence}/small-mobile-lab-world.png` });
  await page.locator("[data-lab-stage-next]").click();
  await expect.poll(async () => (await snapshot(page)).world?.labStage).toBe(1);
  await page.locator('[data-lab-stage="1"]').click();
  await page.locator(".scene-tools > summary").click();
  await page.getByRole("button", { name: "Reading mode", exact: true }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator(".lab-experiment")).toBeVisible();
  await page.locator('[data-sample="10"]').click();
  await expect.poll(async () => (await snapshot(page)).lab?.selectedSampleId).toBe("10");
  await page.locator('[data-lab-stage="1"]').click();
  await page.getByRole("button", { name: "Show 3D", exact: true }).click();
  await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
  await expect.poll(async () => (await snapshot(page)).world?.labStage).toBe(1);
  await expect(page.locator('[data-lab-stage="1"]')).toHaveAttribute("aria-pressed", "true");
});

test("user-started training pauses when hidden and resumes when the lab returns to view", async ({ page, context }) => {
  await openLab(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  await page.locator("[data-train-start]").click();
  await expect.poll(async () => (await snapshot(page)).lab?.training).toBe("running");
  const other = await context.newPage();
  await other.goto("about:blank");
  await other.bringToFront();
  await expect.poll(async () => (await snapshot(page)).lab?.activity).toBe("hidden");
  await expect.poll(async () => (await snapshot(page)).lab?.training).toBe("paused");
  expect((await snapshot(page)).lab.trainingRequested).toBe(true);
  await page.bringToFront();
  await expect.poll(async () => (await snapshot(page)).lab?.activity).toBe("visible");
  await expect.poll(async () => (await snapshot(page)).lab?.training).toBe("running");
  await page.locator("[data-train-pause]").click();
});

test("a mobile touch target selects a visible neuron from its full 48 pixel hit area", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await openLab(page);
  await page.locator('[data-lab-stage="2"]').click();
  await expect.poll(async () => (await snapshot(page)).world?.labStage).toBe(2);
  await expect.poll(async () => (await snapshot(page)).world?.cameraError ?? 0).toBeLessThan(0.04);
  await page.locator(".scene-stage canvas").scrollIntoViewIfNeeded();
  const app = await snapshot(page), bounds = await page.locator(".scene-stage canvas").boundingBox();
  const output = app.world.labPickPoints.find((unit) => unit.id === 10);
  await page.touchscreen.tap(bounds.x + output.x + 22, bounds.y + output.y);
  await expect.poll(async () => (await snapshot(page)).world?.labSelectedUnit).toBe(10);
  await expect(page.locator('.lab-unit-button[data-unit="10"]')).toHaveAttribute("aria-pressed", "true");
  await context.close();
});
