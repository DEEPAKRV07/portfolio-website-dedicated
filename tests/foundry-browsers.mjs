import { openPortfolioMenu } from "./portfolio-menu.mjs";
import { chromium, firefox, webkit, expect } from "@playwright/test";
import fs from "node:fs/promises";

const output = [];
for (const [name, engine] of Object.entries({chromium,firefox,webkit})) {
  let browser;
  try {
    browser = await engine.launch({headless:true});
    const page = await browser.newPage({reducedMotion:"reduce",viewport:{width:960,height:820}});
    page.setDefaultTimeout(30000);
    const errors=[]; page.on("pageerror",e=>errors.push(e.message));
    await page.goto(process.env.TEST_BASE_URL || "http://127.0.0.1:4175/portfolio-website-dedicated/");
    await page.waitForFunction(()=>["webgl","reading"].includes(document.querySelector("#foundry")?.dataset.render));
    const mode = await page.locator("#foundry").getAttribute("data-render");
    // These are same-document hash journeys. Verify their destination and actual
    // display rather than waiting for a full browser navigation after the click.
    await openPortfolioMenu(page);
    await page.getByRole("link",{name:"Experience",exact:true}).click({noWaitAfter:true});
    await expect(page).toHaveURL(/#\/archive\/experience$/);
    await expect(page.locator(".timeline-entry").first()).toBeVisible();
    await openPortfolioMenu(page);
    await page.getByRole("link",{name:"Projects",exact:true}).click({noWaitAfter:true});
    await expect(page).toHaveURL(/#\/projects\/kaatchi$/);
    await page.getByRole("button",{name:"Activate screen",exact:true}).click({noWaitAfter:true});
    const screen = page.locator(".foundry-screen-view");
    await expect(screen.getByRole("heading",{name:"Kaatchi Media",exact:true})).toBeVisible();
    await expect(screen.getByRole("link",{name:/Open website/})).toHaveAttribute("href","https://kaatchimedia.com/");
    const exitButton = screen.getByRole("button",{name:"Exit screen",exact:true});
    const exitBounds = await exitButton.boundingBox();
    expect(exitBounds.width).toBeGreaterThan(30);
    expect(exitBounds.height).toBeGreaterThan(24);
    await exitButton.click({noWaitAfter:true});
    await expect(page).toHaveURL(/#\/projects\/kaatchi$/);
    await openPortfolioMenu(page);
    await page.getByRole("link",{name:"Home",exact:true}).click({noWaitAfter:true});
    await expect(page).toHaveURL(/#\/overview$/);
    await expect(page.locator("#foundry")).toHaveAttribute("data-destination","overview");
    expect(errors).toEqual([]);
    output.push({name,version:browser.version(),mode,journeys:"Experience, Projects, monitor case study and website link, exit, Home",exitBounds,errors,passed:true});
  } catch(error) { output.push({name,version:browser?.version(),passed:false,error:error.message.slice(0,800)}); }
  finally { await browser?.close(); }
}
console.table(output.map(({name,version,passed})=>({name,version,passed})));await fs.writeFile("docs/neural-foundry/candidate/browsers.json",JSON.stringify(output,null,2)+"\n");
if(output.some(item=>!item.passed))process.exitCode=1;
