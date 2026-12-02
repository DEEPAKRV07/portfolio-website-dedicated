import fs from "node:fs/promises";
import { test, expect } from "@playwright/test";

const output = "docs/coreworld/runtime-results.json";
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [360, 800]];
const sections = [
  ["About", ["about", "overview"]],
  ["Experience", ["archive/experience", "experience"]],
  ["Projects", ["projects/kaatchi/screen", "kaatchi"]],
  ["Skills", ["skills", "skills"]],
  ["Education", ["archive/education", "education"]],
  ["Contact", ["contact", "contact"]],
  ["Workspace", ["developer", "developer"]],
];

async function openDirectRoute(page, baseURL, destination) {
  const [path, expectedDestination] = destination;
  await page.goto(`${baseURL}#/${path}`);
  const root = page.locator("#foundry");
  await expect(root).toHaveAttribute("data-destination", expectedDestination);
  await expect(root).toHaveAttribute("data-navigation", "docked", { timeout: 30_000 });
  return page.locator(".world-css3d-layer .foundry-screen-view");
}

test("CoreWorld portfolio content, real project media, and responsive scene work across seven viewports", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [], failed = [], results = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.status() >= 400) failed.push([response.status(), response.url()]); });
  try {
    await page.goto(baseURL);
    const root = page.locator("#foundry");
    await page.waitForFunction(() => {
      const world = window.__foundry.snapshot().world;
      return world && Object.values(world.hardware).every(state => state === "ready");
    }, null, { timeout: 60_000 });

    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      await expect(root).toHaveAttribute("data-render", "webgl");
      const metrics = await page.evaluate(() => {
        const world = window.__foundry.snapshot().world;
        const gl = document.querySelector(".scene-stage > canvas").getContext("webgl2");
        const extension = gl?.getExtension("WEBGL_debug_renderer_info");
        return {
          drawCalls: world.drawCalls,
          triangles: world.triangles,
          p95RenderMs: world.p95RenderMs,
          p95FrameIntervalMs: world.p95FrameIntervalMs,
          renderer: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : world.renderer,
          hardware: world.hardware,
          width: document.documentElement.scrollWidth,
        };
      });
      expect(metrics.width).toBe(width);
      results.push({ width, height, metrics });
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [name, destination] of sections) {
      const view = await openDirectRoute(page, baseURL, destination);
      if (name === "About") await expect(view.getByRole("heading", { name: "Deepak R V", exact: true })).toBeVisible();
      if (name === "Experience") {
        await expect(view.locator(".station-records h2")).toHaveText("Experience");
        await expect(view.locator(".timeline-entry")).toHaveCount(4);
      }
      if (name === "Projects") {
        const select = view.getByRole("combobox", { name: "Choose a project to show on the monitor" });
        await expect(select.locator("option")).toHaveCount(6);
        const projects = await select.locator("option").evaluateAll(options => options.map(option => ({ id: option.value, title: option.textContent.trim() })));
        for (const project of projects) {
          await select.selectOption(project.id);
          await expect(view.getByRole("heading", { name: project.title, exact: true })).toBeVisible();
          await expect(view.locator("iframe")).toHaveCount(0);
          if (project.id === "kaatchi") await expect(view.locator(".preview-shell")).toBeVisible();
          else await expect(view.locator(".screen-note")).toBeVisible();
        }
      }
      if (name === "Skills") {
        await expect(view.locator(".station-records h2")).toHaveText("Skills");
        await expect(view.getByRole("group", { name: "Skill categories" })).toBeVisible();
      }
      if (name === "Education") {
        await expect(view.locator(".station-records h2")).toHaveText("Education");
        await expect(view.locator(".timeline-entry")).toHaveCount(1);
      }
      if (name === "Contact") await expect(view.locator(".screen-contact-card")).toHaveCount(4);
      if (name === "Workspace") await expect(page.locator(".developer-console")).toBeVisible();
    }

    for (const [width, height] of [[768, 1024], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await openDirectRoute(page, baseURL, ["projects/kaatchi/screen", "kaatchi"]);
      await openDirectRoute(page, baseURL, ["contact", "contact"]);
      await expect(page.locator("html")).toHaveJSProperty("scrollWidth", width);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${baseURL}#/projects/football/screen`);
    const video = page.locator(".foundry-screen-view video");
    await expect(video).toBeVisible();
    await expect.poll(() => video.evaluate(element => element.readyState), { timeout: 60_000 }).toBeGreaterThan(0);
    await video.evaluate(element => { element.muted = true; return element.play(); });
    await expect.poll(() => video.evaluate(element => element.currentTime), { timeout: 30_000 }).toBeGreaterThan(0.3);
    const playback = await video.evaluate(element => ({ time: element.currentTime, duration: element.duration, width: element.videoWidth, height: element.videoHeight, error: element.error?.message }));
    await video.evaluate(element => { element.pause(); element.currentTime = 4; });

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
    await fs.writeFile(output, JSON.stringify({ browser: browser.version(), results, playback }, null, 2) + "\n");
    console.log("PASS all sections, seven responsive widths, all six projects, and supplied video playback");
  } finally {
    await context.close();
  }
});
