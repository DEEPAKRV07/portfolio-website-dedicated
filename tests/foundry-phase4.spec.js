import { openPortfolioMenu } from "./portfolio-menu.mjs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function ready(page, path = "#/overview") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`./foundry.html${path}`);
  await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
}

test("All portfolio sections are directly reachable and show the published content", async ({ page }) => {
  await ready(page);
  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/#\/about$/);
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", "overview");
  await expect(page.locator(".world-css3d-layer .foundry-screen-view h2")).toHaveText("Deepak R V");
  await expect(page.locator(".world-css3d-layer .screen-reading-content")).toContainText("Computer Science graduate specializing in Artificial Intelligence and Machine Learning");

  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page).toHaveURL(/#\/projects\/kaatchi\/screen$/);
  await expect(page.locator(".world-css3d-layer .screen-project-select")).toHaveValue("kaatchi");
  await expect(page.locator(".world-css3d-layer .preview-fallback h3")).toHaveText("Kaatchi Media");

  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "Skills", exact: true }).click();
  await expect(page).toHaveURL(/#\/skills(?:\/[^/]+)?$/);
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", "skills");
  await expect(page.locator(".world-css3d-layer .station-records h2")).toHaveText("Skills");
  await expect(page.locator(".skill-categories button").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".skill-list button").first()).toBeVisible();
  await page.getByRole("group", { name: "Skill categories" }).getByRole("button", { name: "Computer Vision", exact: true }).click();
  await page.getByRole("group", { name: "Skills" }).getByRole("button", { name: "Computer Vision", exact: true }).click();
  await expect(page).toHaveURL(/#\/skills\/opencv$/);
  await expect(page.locator(".record-title")).toHaveText("Computer Vision");
  await expect(page.locator(".related-work")).toContainText("SightMate");

  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "Experience", exact: true }).click();
  await expect(page).toHaveURL(/#\/archive\/experience$/);
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", "experience");
  await expect(page.locator(".world-css3d-layer .station-records h2")).toHaveText("Experience");
  await expect(page.locator(".timeline-entry")).toHaveCount(4);
  await expect(page.locator(".timeline-list")).toContainText("BOA XR");
  await expect(page.locator(".timeline-list")).toContainText("Sep 2026 – Oct 2026");
  await expect(page.locator(".timeline-list")).toContainText("FORCRUX");
  await expect(page.locator(".timeline-list")).toContainText("May 2026 – Jul 2026");
  await expect(page.locator(".timeline-list")).not.toContainText("Kaatchi Media client engagement");

  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "Education", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/archive\/education$/);
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", "education");
  await expect(page.locator(".world-css3d-layer .station-records h2")).toHaveText("Education");
  await expect(page.locator(".timeline-entry")).toContainText("S.A. Engineering College");
  await expect(page.locator(".timeline-entry")).toContainText("7.99 / 10");

  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "Contact", exact: true }).click();
  await expect(page).toHaveURL(/#\/contact$/);
  await expect(page.locator("#foundry")).toHaveAttribute("data-destination", "contact");
  await expect(page.locator(".world-css3d-layer .foundry-screen-view h2")).toHaveText("Let’s connect");
  await expect(page.locator(".world-css3d-layer .screen-contact-card")).toHaveCount(4);
  await expect(page.locator(".screen-contact-card").filter({ hasText: "deepakvetrivelan@gmail.com" }).getByRole("link")).toHaveAttribute("href", "mailto:deepakvetrivelan@gmail.com");
  await expect(page.locator(".screen-contact-card").filter({ hasText: "GitHub" }).getByRole("link")).toHaveAttribute("href", "https://github.com/DEEPAKRV07");
  await expect(page.locator(".screen-contact-card").filter({ hasText: "LinkedIn" }).getByRole("link")).toHaveAttribute("href", "https://www.linkedin.com/in/deepakrv07/");
  await expect(page.locator(".screen-contact-card").filter({ hasText: "Resume" }).getByRole("link")).toHaveAttribute("href", /my_resume\.pdf$/);
});

test("About, Skills, Experience, Education and Contact direct links retain route state in reading mode", async ({ page }) => {
  await ready(page, "#/about");
  await page.getByRole("button", { name: "Reading mode", exact: true }).click();
  await expect(page.locator("#foundry")).toHaveAttribute("data-render", "reading");
  for (const [section, route, title] of [
    ["About", "#/about", "About"],
    ["Skills", "#/skills", "Skills"],
    ["Experience", "#/archive/experience", "Experience"],
    ["Education", "#/archive/education", "Education"],
    ["Contact", "#/contact", "Contact"],
  ]) {
    await openPortfolioMenu(page);
    await page.getByRole("link", { name: section, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    await expect(page.locator("#place-content h2")).toHaveText(title);
  }
  await expect(page.locator(".scene-stage > canvas")).toHaveCount(0);
});

for (const [name, width, height] of [["desktop", 1440, 960], ["tablet", 768, 1024], ["mobile", 390, 844], ["small-mobile", 320, 720]]) {
  test(`Phase 4 ${name}: section nav, archive content, no overflow and accessibility`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await ready(page, "#/archive/experience");
    await expect(page.locator(".timeline-entry")).toHaveCount(4);
    await expect(page.locator("html")).toHaveJSProperty("scrollWidth", width);
    await page.screenshot({ path: `docs/coreworld/${name}-experience.png`, fullPage: true });
    await openPortfolioMenu(page);
    await page.getByRole("link", { name: "Education", exact: true }).click();
    await expect(page.locator(".timeline-entry")).toHaveCount(1);
    await page.screenshot({ path: `docs/coreworld/${name}-education.png`, fullPage: true });
    await openPortfolioMenu(page);
    await page.getByRole("link", { name: "Contact", exact: true }).click();
    await expect(page.locator(".world-css3d-layer .screen-contact-card")).toHaveCount(4);
    await page.screenshot({ path: "docs/coreworld/" + name + "-contact.png", fullPage: true });
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))).toEqual([]);
  });
}
