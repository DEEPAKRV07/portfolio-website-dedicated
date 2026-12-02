import fs from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { openPortfolioMenu } from "./portfolio-menu.mjs";

const output = "docs/coreworld";

test("CoreWorld portfolio content, real project media, and responsive scene work across seven viewports", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  await fs.mkdir(output, { recursive: true });
  const results = [];
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [360, 800]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [], failed = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => { if (response.status() >= 400) failed.push([response.status(), response.url()]); });
    try {
      await page.goto(baseURL);
      await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
      await page.waitForFunction(() => Object.values(window.__foundry.snapshot().world.hardware).every(state => state === "ready"));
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
      for (const name of ["About", "Experience", "Projects", "Skills", "Education", "Contact", "Workspace"]) {
        await openPortfolioMenu(page);
        await page.getByRole("link", { name, exact: true }).click();
        await expect(page.locator("#foundry")).toHaveAttribute("data-navigation", "docked");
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
        await page.waitForTimeout(120);
        const snapshot = await page.evaluate(() => window.__foundry.snapshot());
        routes.push({ section: name, destination: snapshot.navigation.destination, screen: snapshot.screen, reading: snapshot.reading });
        if ([1440, 768, 390].includes(width)) await page.screenshot({ path: `${output}/${name.toLowerCase()}-${width}.png` });
      }

      await page.goto(`${baseURL}#/projects/football/screen`);
      const video = page.locator(".foundry-screen-view video");
      await expect(video).toBeVisible();
      await video.evaluate(element => new Promise((resolve, reject) => {
        if (element.readyState >= 1) return resolve();
        element.addEventListener("loadedmetadata", resolve, { once: true });
        element.addEventListener("error", () => reject(element.error), { once: true });
      }));
      await video.evaluate(element => { element.muted = true; return element.play(); });
      await expect.poll(() => video.evaluate(element => element.currentTime)).toBeGreaterThan(0.3);
      const playback = await video.evaluate(element => ({ time: element.currentTime, duration: element.duration, width: element.videoWidth, height: element.videoHeight, error: element.error?.message }));
      await video.evaluate(element => { element.pause(); element.currentTime = 4; });
      if ([1440, 768, 390].includes(width)) await page.screenshot({ path: `${output}/football-video-${width}.png` });
      expect(errors).toEqual([]);
      expect(failed).toEqual([]);
      results.push({ width, height, metrics, routes, playback, errors, failed });
      await fs.writeFile(`${output}/runtime-results.json`, JSON.stringify({ browser: browser.version(), results }, null, 2) + "\n");
      console.log(`PASS ${width}x${height}: all portfolio sections and supplied video`);
    } finally {
      await context.close();
    }
  }
});
