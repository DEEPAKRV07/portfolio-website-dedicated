export async function openPortfolioMenu(page) {
  const button = page.locator(".menu-toggle");
  if (await button.getAttribute("aria-expanded") === "false") await button.click();
}
