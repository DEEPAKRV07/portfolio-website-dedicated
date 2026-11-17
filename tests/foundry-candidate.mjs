import { openPortfolioMenu } from "./portfolio-menu.mjs";
import fs from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const output = "docs/neural-foundry/candidate";
const browser = await chromium.launch({ channel:process.env.CI ? undefined : "msedge" });
const url = process.env.TEST_BASE_URL || "http://127.0.0.1:4175/portfolio-website-dedicated/";
const observations = [];
await fs.mkdir(output, { recursive:true });
try {
  for (const [device,width,height] of [["desktop",1440,960],["tablet",820,1180],["phone",390,844]]) {
    const page = await browser.newPage({ viewport:{width,height}, hasTouch:device !== "desktop", reducedMotion:"reduce" });
    const errors = [], failed = [], consoleErrors = [], requested = new Set();
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
    page.on("request", request => requested.add(new URL(request.url()).pathname));
    page.on("response", response => { if (response.status()>=400) failed.push([response.status(),response.url()]); });
    await page.goto(url);
    await expect(page.locator("#foundry")).toHaveAttribute("data-render","webgl");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle");
    for (const section of ["Home","Experience","Projects"]) {
      if (section !== "Home") {
        await openPortfolioMenu(page);
        await page.getByRole("link",{name:section,exact:true}).click();
        if (section === "Projects") await page.getByRole("button",{name:"Activate screen",exact:true}).click();
        await expect(page.locator(".world-css3d-layer .foundry-screen-view")).toBeVisible();
      }
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const screenshot = device+"-"+section.toLowerCase()+".png";
      await page.screenshot({path:output+"/"+screenshot});
      const metrics = await page.evaluate(() => {
        const { world, navigation } = window.__foundry.snapshot();
        const monitor = document.querySelector(".world-css3d-layer .foundry-screen-view")?.getBoundingClientRect();
        return { place:navigation.destination, viewport:[innerWidth,innerHeight], pageWidth:document.documentElement.scrollWidth,
          drawCalls:world.drawCalls, triangles:world.triangles, textureMiB:+(world.textureBytes/1048576).toFixed(2),
          monitor:monitor ? {width:Math.round(monitor.width),height:Math.round(monitor.height)} : null };
      });
      expect(metrics.pageWidth).toBe(width);
      expect([...requested].filter(path => /\/models\/|legacyGraph|SceneEngine|Deltha/i.test(path))).toEqual([]);
      expect(errors).toEqual([]); expect(failed).toEqual([]); expect(consoleErrors).toEqual([]);
      observations.push({ device, section, screenshot, metrics, errors:[...errors],failed:[...failed],consoleErrors:[...consoleErrors] });
    }
    await page.close();
  }
  await fs.writeFile(output+"/render-checks.json",JSON.stringify({ browser:browser.version(),observations },null,2)+"\n");
} finally { await browser.close(); }
