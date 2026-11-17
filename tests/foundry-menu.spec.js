import { test, expect } from "@playwright/test";

test("The idle header clears the scene and mouse and keyboard users can recover it", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  const nav = page.getByRole("navigation", { name: "Portfolio and workshop navigation" });
  await page.mouse.move(300, 290);
  await expect(menu).toHaveAttribute("aria-expanded", "false", { timeout: 9000 });
  await expect(nav).toHaveCount(0);
  expect(await page.evaluate(() => document.elementFromPoint(200, 32)?.closest("#portfolio-masthead"))).toBeNull();
  await page.mouse.move(300, 5);
  await expect(nav.getByRole("link", { name: "Projects", exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "Experience" }).focus();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.locator(".wordmark")).toBeFocused();
  await page.keyboard.press("Alt+4");
  await expect(page).toHaveURL(/archive\/experience$/);
});

test("Touch navigation reopens after section selection and content scroll", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.goto("./");
    await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
    const menu = page.getByRole("button", { name: "Menu", exact: true });
    await expect(menu).toHaveAttribute("aria-expanded", "false", { timeout: 10000 });
    await menu.tap();
    await page.getByRole("link", { name: "Experience", exact: true }).tap();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(".timeline-entry").first()).toBeVisible();
    expect((await menu.boundingBox()).height).toBeGreaterThanOrEqual(44);
    const panel = page.locator("#portfolio-masthead");
    await expect(panel).toHaveCSS("transition-duration", "0s");
    await menu.tap();
    await expect(page.getByRole("link", { name: "Experience", exact: true })).toHaveAttribute("aria-current", "page");
    const back = page.getByRole("button", { name: "Back", exact: true });
    expect(await back.evaluate(button => {
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })).toBe(true);
    const reader = page.locator(".screen-reading-content");
    await reader.hover();
    await page.mouse.wheel(0, 260);
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect.poll(() => reader.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
    await page.setViewportSize({ width: 844, height: 390 });
    await menu.tap();
    await page.getByRole("link", { name: "Contact", exact: true }).tap();
    await expect(page.locator(".screen-contact-card")).toHaveCount(4);
  } finally {
    await context.close();
  }
});
