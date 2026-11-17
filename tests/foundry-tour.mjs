import { openPortfolioMenu } from "./portfolio-menu.mjs";
import fs from "node:fs/promises";
import path from "node:path";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.resolve(
  "node_modules/.cache/ms-playwright",
);
const { chromium, expect } = await import("@playwright/test");

// Capture UI-driven behavior in the real application, without calling controllers.
const dir = "docs/neural-foundry/phase1";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  recordVideo: { dir: "tmp/foundry-video", size: { width: 1440, height: 960 } },
});
const page = await context.newPage(),
  steps = [];
const choose = async (id) => {
  await openPortfolioMenu(page);
  await page.locator(`a[data-destination="${id}"]`).click();
};
const note = async (label) =>
  steps.push({
    label,
    recordedAt: new Date().toISOString(),
    state: await page.evaluate(() => __foundry.snapshot()),
  });
const dock = async () => {
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-navigation",
    "docked",
    { timeout: 25000 },
  );
  await expect
    .poll(() => page.evaluate(() => __foundry.snapshot().world.cameraError))
    .toBeLessThan(0.04);
};
await page.goto(
  "http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html#/overview",
);
await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
await note("Arrival overview");
await choose("kaatchi");
await dock();
await note("Real travel and Kaatchi dock");
await page
  .getByRole("button", { name: "Activate screen", exact: true })
  .click();
await page.getByRole("button", { name: "Mobile", exact: true }).click();
await page
  .getByRole("button", { name: "Try website preview", exact: true })
  .click();
await expect(page.locator(".preview-shell")).toHaveAttribute(
  "data-preview-state",
  "unconfirmed",
  { timeout: 15000 },
);
await note("Real Kaatchi frame loaded without trusted readiness; fallback remains available");
await page.waitForTimeout(900);
await page.getByRole("button", { name: "Exit screen", exact: true }).click();
await choose("lab");
await page.waitForTimeout(750);
await note("Lab journey in progress");
await choose("overview");
await note("Overview interrupts current journey");
await page.locator("#skip-travel").click();
await dock();
await note("Skip docks at arrival");
await page.locator("#back").click();
await page.locator("#skip-travel").click();
await dock();
await note("Back restores previous destination");
await choose("overview");
await page.locator("#skip-travel").click();
await dock();
await page.waitForTimeout(900);
const video = page.video();
await context.close();
await video.saveAs(`${dir}/interaction-tour.webm`);
await browser.close();
await fs.writeFile(
  `${dir}/interaction-tour.json`,
  JSON.stringify(
    {
      recordedAt: new Date().toISOString(),
      method:
        "Playwright mouse clicks and real renderer; no controller state injection.",
      steps,
    },
    null,
    2,
  ),
);
console.log(
  "Recorded actual navigation, docking, interruption, Skip, Back and screen activation.",
);
