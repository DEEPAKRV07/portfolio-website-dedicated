import fs from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { openPortfolioMenu } from "./portfolio-menu.mjs";

const output = "docs/coreworld";
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [360, 800]];
const sections = ["About", "Experience", "Projects", "Skills", "Education", "Contact", "Workspace"];

async function arriveAtSelectedStation(page) {
  const root = page.locator("#foundry");
  if (await root.getAttribute("data-navigation") === "travelling") {
    await page.getByRole("button", { name: "Skip travel" }).click();
  }
  await expect(root).toHaveAttribute("data-navigation", "docked", { timeout: 30_000 });
}

test("CoreWorld portfolio content, real project media, and responsive scene work across seven viewports", async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  await fs.mkdir(output, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [], failed = [], results = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.status() >= 400) failed.push([response.status(), response.url()]); });
  try {
    await page.goto(baseURL);
    const root = page.locator("#foundry");

    for (let index = 0; index < viewports.length; index++) {
      const [width, height] = viewports[index];
      await page.setViewportSize({ width, height });
      if (index > 0) {
        await page.keyboard.press("Alt+0");
        await arriveAtSelectedStation(page);
      }
      await expect(root).toHaveAttribute("data-render", "webgl");
      await page.waitForFunction(() => Object.values(window.__foundry.snapshot().world.hardware).every(state => state === "ready"), null, { timeout: 60_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${output}/home-${width}.png` });
      const metrics = await page.evaluate(() => {
        const world = window.__foundry.snapshot().world;
        const gl = document.querySelector(".scene-stage > canvas").getContext("webgl2");
        const extension = gl.getExtension("WEBGL_debug_renderer_info");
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

      const routes = [];
      const routeNames = width === 1440 ? sections : [768, 390].includes(width) ? ["Projects", "Contact"] : [];
      if (routeNames.length) {
        for (const name of routeNames) {
          await openPortfolioMenu(page);
          await page.getByRole("link", { name, exact: true }).click();
          await arriveAtSelectedStation(page);
          await expect(page.locator("html")).toHaveJSProperty("scrollWidth", width);
          const view = page.locator(".world-css3d-layer .foundry-screen-view");
          if (name === "About") await expect(view.getByRole("heading", { name: "Deepak R V", exact: true })).toBeVisible();
          if (name === "Experience") {
            await expect(view.locator(".station-records h2")).toHaveText("Experience");
            await expect(view.locator(".timeline-entry")).toHaveCount(4);
          }
          if (name === "Projects") {
            const select = view.getByRole("combobox", { name: "Choose a project to show on the monitor" });
            await expect(select.locator("option")).toHaveCount(6);
            if (width === 1440) {
              const projects = await select.locator("option").evaluateAll(options => options.map(option => ({ id: option.value, title: option.textContent.trim() })));
              for (const project of projects) {
                await select.selectOption(project.id);
                await expect(view.getByRole("heading", { name: project.title, exact: true })).toBeVisible();
                await expect(view.locator("iframe")).toHaveCount(0);
                if (project.id === "kaatchi") await expect(view.locator(".preview-shell")).toBeVisible();
                else await expect(view.locator(".screen-note")).toBeVisible();
              }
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
          const snapshot = await page.evaluate(() => window.__foundry.snapshot());
          routes.push({ section: name, destination: snapshot.navigation.destination, screen: snapshot.screen, reading: snapshot.reading });
          if ((width === 1440 && ["Projects", "Experience", "Contact"].includes(name)) || ([768, 390].includes(width) && ["Projects", "Contact"].includes(name))) {
            await page.screenshot({ path: `${output}/${name.toLowerCase()}-${width}.png` });
          }
        }
      }

      results.push({ width, height, metrics, routes, errors: [...errors], failed: [...failed] });
      await fs.writeFile(`${output}/runtime-results.json`, JSON.stringify({ browser: browser.version(), results }, null, 2) + "\n");
      console.log(`PASS ${width}x${height}: responsive scene${routes.length ? " and all portfolio sections" : ""}`);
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
    await page.screenshot({ path: `${output}/football-video-1440.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${output}/football-video-390.png` });
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
    await fs.writeFile(`${output}/runtime-results.json`, JSON.stringify({ browser: browser.version(), results, playback }, null, 2) + "\n");
    console.log("PASS supplied football video playback and fallback assets");
  } finally {
    await context.close();
  }
});
