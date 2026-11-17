import { openPortfolioMenu } from "./portfolio-menu.mjs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const snapshot = (page) => page.evaluate(() => window.__foundry.snapshot());
const destination = (page, id) => page.locator(`a[data-destination="${id}"]`);

async function openFoundry(page, hash = "#/overview") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`./foundry.html${hash}`);
  await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
  await expect(page.locator(".phase-badge")).toHaveText("LOCAL PREVIEW");
}

async function docked(page, id) {
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", id);
  await expect(page.locator("#foundry")).toHaveAttribute("data-navigation", "docked");
}

test("Phase 3 presents the complete six-project index and adds project stations through data", async ({ page }) => {
  await openFoundry(page);
  const expected = ["Kaatchi Media", "FORCRUX", "SightMate", "Football Match Video Analysis System", "Google Maps Lead Intelligence Platform", "Punch Hero"];
  for (const title of expected) await expect(page.locator(".overview-projects")).toContainText(title);
  for (const id of ["overview", "kaatchi", "lab", "developer", "experience", "education"])
    await expect(destination(page, id)).toBeVisible();
  await openPortfolioMenu(page);
  await destination(page, "kaatchi").click();
  await docked(page, "kaatchi");
  await expect(page.locator(".station-projects button")).toHaveCount(6);
  await expect(page.locator(".record-title")).toHaveText("Kaatchi Media");
  await page.getByRole("button", { name: "Football Match Video Analysis System", exact: true }).click();
  await expect(page).toHaveURL(/#\/projects\/football$/);
  await expect(page.locator(".record-title")).toHaveText("Football Match Video Analysis System");
  await expect(page.locator(".station-projects button[aria-pressed=true]")).toHaveText("Football Match Video Analysis System");
  expect((await snapshot(page)).relationships.length).toBeGreaterThan(0);
});

for (const [slug, title, dock, excerpt] of [
  ["kaatchi", "Kaatchi Media", "kaatchi", "Web3Forms"],
  ["forcrux", "FORCRUX", "kaatchi", "private technology studio"],
  ["sightmate", "SightMate — AI Navigation Assistant", "kaatchi", "camera-based vision"],
  ["football", "Football Match Video Analysis System", "kaatchi", "tracking"],
  ["google-maps", "Google Maps Lead Intelligence Platform", "kaatchi", "lead"],
  ["punch-hero", "Punch Hero", "kaatchi", "restoration"],
]) {
  test(`Phase 3 direct project path resolves ${title} to its shared station and real record`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await openFoundry(page, `#/projects/${slug}`);
    await docked(page, dock);
    await expect(page.locator(".record-title")).toHaveText(title);
    await expect(page.locator(".case-study")).toContainText(excerpt, { ignoreCase: true });
    await expect(page.locator(".tags")).not.toBeEmpty();
    await expect(page.locator(".station-projects button[aria-pressed=true]")).toContainText(title);
    expect(errors).toEqual([]);
  });
}

test("Project screen renders details on the physical monitor without a duplicate side card", async ({ page }) => {
  await openFoundry(page, "#/projects/football");
  await docked(page, "kaatchi");
  await page.getByRole("button", { name: "Activate screen", exact: true }).click();
  await expect(page).toHaveURL(/#\/projects\/football\/screen$/);
  const screen = page.locator(".world-css3d-layer .foundry-screen-view");
  await expect(screen).toBeVisible();
  await expect(screen).toContainText("Football Match Video Analysis System");
  await expect(screen).toContainText(/No approved embedded preview|No approved interactive website preview|case study/i);
  await expect(page.locator(".world-css3d-layer")).toBeVisible();
  await expect(page.locator(".inspector")).toBeHidden();
  await expect(page.locator(".world-css3d-layer .screen-project-picker")).toBeVisible();
  await expect(page.locator(".world-css3d-layer .screen-exit")).toBeVisible();
  await expect(page.locator(".foundry-screen-view h2")).toHaveText("Football Match Video Analysis System");
  await expect(page.locator(".pathways")).toBeHidden();
  const picker = page.locator(".world-css3d-layer .screen-project-select");
  await picker.selectOption("kaatchi");
  await expect(page.locator(".foundry-screen-view .preview-fallback h3")).toHaveText("Kaatchi Media");
  await picker.selectOption("football");
  await expect(page.locator(".foundry-screen-view h2")).toHaveText("Football Match Video Analysis System");
  await expect(page.locator(".inspector")).toBeHidden();
  const screenBounds = await screen.boundingBox();
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  expect(screenBounds.x).toBeGreaterThanOrEqual(-2);
  expect(screenBounds.y).toBeGreaterThanOrEqual(-2);
  expect(screenBounds.x + screenBounds.width).toBeLessThanOrEqual(viewport.width + 2);
  expect(screenBounds.y + screenBounds.height).toBeLessThanOrEqual(viewport.height + 2);
  const exitButton = screen.locator(".screen-exit"), exitBounds = await exitButton.boundingBox();
  await page.screenshot({ path: "docs/neural-foundry/phase3/desktop-project-screen.png" });
  await page.mouse.click(exitBounds.x + exitBounds.width / 2, exitBounds.y + exitBounds.height / 2);
  const paths = (await snapshot(page)).world.relationshipPaths;
  const projectPaths = paths.filter((path) => path.placeId === "kaatchi");
  expect(projectPaths.length).toBeGreaterThan(0);
  for (const path of projectPaths) {
    expect(path.route).toBe("bezel-to-desk");
    for (const [x, y, z] of path.localSamples)
      if (z > -0.095 && y >= 1.63 && y <= 2.97)
        expect(Math.abs(x), `${path.id} crosses the monitor face at ${x}, ${y}, ${z}`).toBeGreaterThan(1.16);
  }
  await expect(page).toHaveURL(/#\/projects\/football$/);
  await expect(page.locator(".record-title")).toHaveText("Football Match Video Analysis System");
});

test("Phase 3 mobile project screen stays framed inside the 3D monitor without page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFoundry(page, "#/projects/sightmate/screen");
  await docked(page, "kaatchi");
  const monitor = page.locator(".world-css3d-layer .foundry-screen-view");
  await expect(monitor).toBeVisible();
  const bounds = await monitor.boundingBox();
  const controls = await page.locator(".scene-tools").evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, width: rect.width, height: rect.height };
  });
  expect(controls.x).toBeGreaterThanOrEqual(0);
  expect(controls.width).toBeGreaterThanOrEqual(120);
  expect(controls.width).toBeLessThanOrEqual(140);
  expect(controls.height).toBeLessThanOrEqual(60);
  await openPortfolioMenu(page);
  const sectionNav = await page.locator(".section-navigation").boundingBox();
  const currentSection = await page.locator('.section-navigation [aria-current="page"]').boundingBox();
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  expect(sectionNav.x).toBeGreaterThanOrEqual(-1);
  expect(sectionNav.x + sectionNav.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(currentSection.x).toBeGreaterThanOrEqual(sectionNav.x - 1);
  expect(currentSection.x + currentSection.width).toBeLessThanOrEqual(sectionNav.x + sectionNav.width + 1);
  await expect(page.locator(".inspector")).toBeHidden();
  await expect(page.locator(".screen-project-picker")).toBeVisible();
  await expect(page.locator(".screen-exit")).toBeVisible();
  await expect(page.locator(".inspector h2")).toHaveCount(0);
  await expect(page.locator(".screen-panel-note")).toHaveCount(0);
  expect(bounds.x).toBeGreaterThanOrEqual(-2);
  expect(bounds.y).toBeGreaterThanOrEqual(-2);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 2);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  const reading = page.locator(".screen-reading-content");
  expect(await reading.evaluate((element) => element.scrollHeight > element.clientHeight)).toBeTruthy();
  const readingBounds = await reading.boundingBox();
  await page.mouse.move(readingBounds.x + readingBounds.width / 2, readingBounds.y + readingBounds.height / 2);
  await page.mouse.wheel(0, 160);
  await expect.poll(() => reading.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.screenshot({ path: "docs/neural-foundry/phase3/mobile-project-screen.png" });
});

test("Phase 3 tablet project screen keeps content and navigation on the monitor", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openFoundry(page, "#/projects/kaatchi/screen");
  await docked(page, "kaatchi");
  const monitor = page.locator(".world-css3d-layer .foundry-screen-view");
  await expect(monitor).toBeVisible();
  await expect(monitor).toContainText("Kaatchi Media");
  await expect(page.locator(".inspector .record-title, .inspector .case-study, .screen-panel-note")).toHaveCount(0);
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const screen = await monitor.boundingBox();
  await expect(page.locator(".inspector")).toBeHidden();
  await expect(page.locator(".screen-project-picker")).toBeVisible();
  await expect(page.locator(".screen-exit")).toBeVisible();
  const viewControls = await page.locator(".scene-tools").boundingBox();
  expect(screen.x).toBeGreaterThanOrEqual(-2);
  expect(screen.y).toBeGreaterThanOrEqual(-2);
  expect(screen.x + screen.width).toBeLessThanOrEqual(viewport.width + 2);
  expect(screen.y + screen.height).toBeLessThanOrEqual(viewport.height + 2);
  expect(viewControls.x).toBeGreaterThanOrEqual(0);
  expect(viewControls.width).toBeGreaterThanOrEqual(120);
  expect(viewControls.width).toBeLessThanOrEqual(140);
  await openPortfolioMenu(page);
  const sectionNav = await page.locator(".section-navigation").boundingBox();
  const currentSection = await page.locator('.section-navigation [aria-current="page"]').boundingBox();
  expect(sectionNav.x).toBeGreaterThanOrEqual(-1);
  expect(sectionNav.x + sectionNav.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(currentSection.x).toBeGreaterThanOrEqual(sectionNav.x - 1);
  expect(currentSection.x + currentSection.width).toBeLessThanOrEqual(sectionNav.x + sectionNav.width + 1);
  await page.screenshot({ path: "docs/neural-foundry/phase3/tablet-project-screen.png" });
});

test("Mobile view controls stay tucked away until requested and zoom still responds", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFoundry(page);
  const panel = page.locator(".scene-tools");
  await expect(panel).not.toHaveAttribute("open", "");
  await expect(panel.getByText("View controls", { exact: true })).toBeVisible();
  const before = (await snapshot(page)).world;
  await panel.getByText("View controls", { exact: true }).click();
  await panel.getByRole("button", { name: "Zoom in" }).click();
  const after = (await snapshot(page)).world;
  const beforeDistance = Math.hypot(...before.camera.map((n, i) => n - before.target[i]));
  const afterDistance = Math.hypot(...after.camera.map((n, i) => n - after.target[i]));
  expect(afterDistance).toBeLessThan(beforeDistance);
});

test("Workstation website is rendered in its monitor; section records and destinations work from keyboard arrows", async ({ page }) => {
  await openFoundry(page);
  const canvas = page.locator("canvas");
  await canvas.focus();
  const before = (await snapshot(page)).navigation.journeyId;
  await page.keyboard.press("ArrowRight");
  await docked(page, "experience");
  expect((await snapshot(page)).navigation.journeyId).toBe(before + 1);
  await openPortfolioMenu(page);
  await destination(page, "kaatchi").click();
  await docked(page, "kaatchi");

  await page.getByRole("button", { name: "Activate screen", exact: true }).click();
  const monitor = page.locator(".world-css3d-layer .foundry-screen-view");
  await expect(monitor).toBeVisible();
  const screenBounds = await monitor.boundingBox();
  const stageBounds = await page.locator(".scene-stage").boundingBox();
  expect(screenBounds.x).toBeGreaterThanOrEqual(stageBounds.x - 2);
  expect(screenBounds.y).toBeGreaterThanOrEqual(stageBounds.y - 2);
  expect(screenBounds.x + screenBounds.width).toBeLessThanOrEqual(stageBounds.x + stageBounds.width + 2);
  expect(screenBounds.y + screenBounds.height).toBeLessThanOrEqual(stageBounds.y + stageBounds.height + 2);
  await expect(monitor.locator("iframe")).toHaveCount(0);
  await expect(monitor.locator(".preview-modes")).toBeVisible();
  await expect(monitor.locator("[data-preview-state]")).toHaveAttribute("data-preview-state", "idle");
  await expect(monitor.locator(".preview-status")).toHaveText("Case study available.");
  await expect(monitor.locator(".preview-fallback")).toBeVisible();

  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "Experience", exact: true }).click();
  await docked(page, "experience");
  const entries = page.locator(".timeline-entry");
  await entries.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(entries.nth(1)).toBeFocused();
  await page.keyboard.press("Alt+6");
  await expect(page).toHaveURL(/#\/contact$/);
  await expect(page.locator(".world-css3d-layer .foundry-screen-view")).toContainText("Let’s connect");
});

test("Profile and career stations are foreground destinations; the neural lab is an optional side wing", async ({ page }) => {
  await openFoundry(page);
  await expect(page.locator(".career-highlights .career-highlight")).toHaveCount(2);
  await expect(page.locator(".profile-shortcuts button")).toHaveCount(4);
  await page.locator(".arrival-index > summary").click();
  await expect(page.locator(".pathways")).toBeHidden();
  await page.locator(".career-highlight").first().click();
  await docked(page, "experience");
  let target = (await snapshot(page)).world.target;
  expect(target[0]).toBeLessThan(-3);
  expect(target[2]).toBeGreaterThan(2);
  await expect(page.locator(".timeline-entry").first()).toBeVisible();
  await expect(page.locator(".screen-relations")).toBeVisible();
  await expect(page.locator(".screen-relations .relation").first()).toBeAttached();
  await expect(page.locator(".screen-relations .pathway-list")).toBeHidden();
  await page.locator(".screen-relations > summary").click();
  await expect(page.locator(".screen-relations .pathway-list")).toBeVisible();
  await page.locator(".screen-relations > summary").click();
  await page.screenshot({ path: "docs/neural-foundry/phase4/foreground-experience.png" });

  await openPortfolioMenu(page);
  await destination(page, "education").click();
  await docked(page, "education");
  target = (await snapshot(page)).world.target;
  expect(target[0]).toBeGreaterThan(3);
  expect(target[2]).toBeGreaterThan(2);
  await expect(page.locator(".timeline-entry").first()).toBeVisible();
  await page.screenshot({ path: "docs/neural-foundry/phase4/foreground-education.png" });

  await openPortfolioMenu(page);
  await destination(page, "lab").click();
  await docked(page, "lab");
  target = (await snapshot(page)).world.target;
  expect(target[0]).toBeGreaterThan(3);
  expect(target[2]).toBeLessThan(-3);
  await page.screenshot({ path: "docs/neural-foundry/phase4/optional-lab-side-wing.png" });
});

test("Section shortcuts show About and Contact on the arrival console and Home returns to overview", async ({ page }) => {
  await openFoundry(page);
  await page.keyboard.press("Alt+1");
  await expect(page).toHaveURL(/#\/about$/);
  await expect(page.locator(".world-css3d-layer .foundry-screen-view")).toContainText("Deepak R V");
  expect((await snapshot(page)).world.screenFocused).toBeTruthy();
  await expect(page.locator(".inspector h2, .inspector .panel-lead")).toHaveCount(0);
  await expect(page.locator("#back")).toHaveText("Back");
  await page.keyboard.press("Alt+0");
  await expect(page).toHaveURL(/#\/overview$/);
  expect((await snapshot(page)).world.screenFocused).toBeFalsy();
});

test("Developer bench scenarios step, run, pause, reset and open their related real project", async ({ page }) => {
  await openFoundry(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openPortfolioMenu(page);
  await destination(page, "developer").click();
  await docked(page, "developer");
  await expect(page.locator(".simulation-notice")).toContainText("No code is executed");
  await expect(page.locator(".scenario-list button")).toHaveCount(3);
  await page.getByRole("button", { name: "Step", exact: true }).click();
  await expect(page.locator(".developer-progress")).toContainText("1 / 4");
  await page.getByRole("button", { name: "Run simulation", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause simulation", exact: true })).toBeVisible();
  await expect(page.locator(".developer-progress")).toContainText("2 / 4", { timeout: 2000 });
  await page.getByRole("button", { name: "Pause simulation", exact: true }).click();
  await expect(page.getByRole("button", { name: "Run simulation", exact: true })).toBeVisible();
  await expect(page.locator(".muted")).toContainText("not a claim about a historical defect");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.getByRole("button", { name: "Vision pipeline validation", exact: true }).click();
  await expect(page.locator(".scenario-title")).toHaveText("Vision pipeline validation");
  await page.getByRole("button", { name: /Open SightMate/ }).click();
  await page.locator("#skip-travel").click();
  await docked(page, "kaatchi");
  await expect(page.locator(".record-title")).toHaveText("SightMate — AI Navigation Assistant");
});

test("Developer bench remains step-able when reduced motion is enabled", async ({ page }) => {
  await openFoundry(page);
  await openPortfolioMenu(page);
  await destination(page, "developer").click();
  await docked(page, "developer");
  await expect(page.getByRole("button", { name: "Run simulation", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Step", exact: true }).click();
  await expect(page.locator(".developer-progress")).toContainText("1 / 4");
});

for (const [name, width, height] of [["desktop", 1440, 960], ["tablet", 768, 1024], ["mobile", 390, 844], ["small-mobile", 320, 720]]) {
  test(`Phase 3 ${name} overview, all project controls, developer scenario and accessibility`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openFoundry(page);
    for (const id of ["overview", "kaatchi", "developer", "experience", "education"]) {
      await openPortfolioMenu(page);
      await destination(page, id).click();
      await docked(page, id);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      await page.screenshot({ path: `docs/neural-foundry/phase3/${name}-${id}.png`, fullPage: true });
      await page.locator(".inspector").evaluate((e) => { e.scrollTop = 0; });
      await page.evaluate(() => scrollTo(0, 0));
    }
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
  });
}
