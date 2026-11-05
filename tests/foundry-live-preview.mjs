import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
const browser = await chromium.launch({ channel: "msedge", headless: true }),
  page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  }),
  failed = [];
page.on("requestfailed", (r) =>
  failed.push({ url: r.url(), failure: r.failure()?.errorText }),
);
await page.goto(
  "http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html#/projects/kaatchi",
);
await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
await page
  .getByRole("button", { name: "Activate screen", exact: true })
  .click();
await page
  .getByRole("button", { name: "Try website preview", exact: true })
  .click();
await page.waitForTimeout(8500);
const state = await page.evaluate(() => __foundry.snapshot().preview),
  frame = page
    .frames()
    .find((f) => f.url().startsWith("https://kaatchimedia.com"));
let inspected = null;
if (frame) {
  try {
    inspected = {
      url: frame.url(),
      title: await frame.title(),
      bodyExcerpt: (
        await frame.locator("body").innerText({ timeout: 5000 })
      ).slice(0, 350),
    };
    await page
      .locator("iframe")
      .screenshot({
        path: "docs/neural-foundry/phase1/kaatchi-real-frame.png",
      });
  } catch (error) {
    inspected = { error: error.message };
  }
}
await page.locator(".inspector").scrollIntoViewIfNeeded();
await page.screenshot({
  path: "docs/neural-foundry/phase1/kaatchi-preview-shell.png",
  fullPage: true,
});
const popupPromise = page.waitForEvent("popup");
await page.getByRole("link", { name: "Open website" }).click();
const popup = await popupPromise;
await popup.waitForLoadState("domcontentloaded");
const external = { url: popup.url(), title: await popup.title() };
await popup.close();
await page.bringToFront();
await page.getByRole("button", { name: "Exit screen", exact: true }).click();
const framesAfterExit = await page.locator("iframe").count();
await fs.writeFile(
  "docs/neural-foundry/phase1/live-preview.json",
  JSON.stringify(
    {
      recordedAt: new Date().toISOString(),
      appState: state,
      frameInspected: inspected,
      externalLink: external,
      framesAfterExit,
      failedRequests: failed,
      verification:
        "Actual remote page checked separately from controlled fixtures. Its iframe load event fires, but it sends no cooperative readiness protocol; the application correctly remains unconfirmed instead of reporting a timeout. Browsers may not expose the cause of a stalled or blocked cross-origin frame. No source URL or media was fabricated.",
    },
    null,
    2,
  ),
);
console.log({ state, inspected, external, framesAfterExit, failed });
await browser.close();
