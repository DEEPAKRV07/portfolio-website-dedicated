import { openPortfolioMenu } from "./portfolio-menu.mjs";
import { test, expect } from "@playwright/test";

test("Site root, saved portfolio URLs and editor bookmarks open the current workshop", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  const retired = [];
  page.on("request", request => {
    if (/\/src\/(v3|three)\/|\/models\/|Deltha|legacyGraph/i.test(request.url())) retired.push(request.url());
  });
  for (const [path, destination] of [["./","overview"],["./legacy.html","overview"],["./experience","experience"],["./education","education"],["./projects","kaatchi"],["./foundry.html#/contact","contact"]]) {
    await page.goto(path);
    await expect(page.locator("#foundry")).toHaveAttribute("data-render","webgl");
    await expect(page.locator("#foundry")).toHaveAttribute("data-destination",destination);
    await expect(page.locator(".scene-stage > canvas")).toBeVisible();
    await expect(page.locator(".brand-mark")).toHaveText("RVD");
    await expect(page.locator(".wordmark")).toHaveAccessibleName("Deepak R V · Home");
    await expect(page.locator(".brand-title")).toHaveText("AI / ML Engineer · Software Developer");
    await expect(page).toHaveTitle("Deepak R V · AI / ML Engineer · Software Developer");
    await expect(page.locator("body")).not.toContainText(/neural foundry/i);
  }
  await page.goto("./admin");
  await expect(page).toHaveURL(/\?studio/);
  await expect(page.getByRole("button",{name:"Workshop layout"})).toBeVisible();
  await expect(page.locator(".studio-brand .studio-mark")).toHaveText("RVD");
  await expect(page).toHaveTitle("Content Studio · Deepak R V");
  expect(retired).toEqual([]);
});

test("An owner can add, duplicate, hide, reorder and remove a connected terrace archive", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./foundry.html?studio");
  await page.getByRole("button",{name:"Workshop layout"}).click();
  await page.getByText("Manage terrace archives",{exact:true}).click();
  await page.getByRole("button",{name:"Add archive station"}).click();
  let west = page.getByRole("group",{name:"West terrace"});
  await west.getByLabel("Archive title").fill("Practice library");
  await west.getByLabel("Content collection").selectOption("skill");
  await west.getByRole("button",{name:"Save archive"}).click();
  await west.getByRole("button",{name:"Duplicate archive"}).click();
  let east = page.getByRole("group",{name:"East terrace"});
  await east.getByRole("button",{name:"Move earlier"}).click();
  await expect(page.locator(".archive-editor legend").first()).toHaveText("East terrace");
  await east.getByLabel("Show in workshop").uncheck();
  await east.getByRole("button",{name:"Save archive"}).click();
  await page.getByRole("button",{name:"Preview draft"}).click();
  await openPortfolioMenu(page);
  await page.getByRole("link",{name:"Practice library",exact:true}).click();
  await expect(page.locator(".world-css3d-layer .station-records")).toContainText("Python");
  await expect(page.getByRole("link",{name:"Practice library copy",exact:true})).toHaveCount(0);
  await openPortfolioMenu(page);
  await page.getByRole("button",{name:"Return to Studio"}).click();
  await page.getByRole("button",{name:"Workshop layout"}).click();
  await page.getByText("Manage terrace archives",{exact:true}).click();
  await west.getByText("Remove station",{exact:true}).click();
  await west.getByRole("button",{name:"Confirm removal"}).click();
  await expect(west).toHaveCount(0);
});

test("Studio publishes an edited project, keeps duplicate media independent and restores the previous publication", async ({page,context}) => {
  await page.goto("./?studio");
  await publish();
  await page.locator('[data-action="new"]').click();
  await page.getByLabel("Title",{exact:true}).fill("Workshop verification");
  await page.getByLabel("URL slug",{exact:true}).fill("workshop-verification");
  await page.getByLabel("Summary",{exact:true}).fill("A case study created in Studio.");
  await page.getByLabel("Publication status",{exact:true}).selectOption("published");
  await page.locator('[data-tab="media"]').click();
  await page.locator("[data-media-file]").setInputFiles({
    name:"test.png",mimeType:"image/png",
    buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWMQAAAAASUVORK5CYII=","base64")
  });
  await expect(page.locator(".studio-media-card")).toHaveCount(1);
  await page.locator('[data-tab="relations"]').click();
  await page.locator("[data-related-record]").selectOption("sightmate");
  await page.locator('[data-action="add-relation"]').click();
  await page.locator('[data-action="duplicate"]').click();
  await page.locator('[data-action="save"]').click();
  await expect(page.locator("[data-save-state]")).toHaveText("Draft saved");
  const copies = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("deepak-portfolio-v3:draft")).records
      .filter(record => record.title.startsWith("Workshop verification"))
      .map(record => ({cover:record.coverMediaId, media:record.media[0].id, related:record.relatedIds}))
  );
  expect(copies).toHaveLength(2);
  expect(copies[0].media).not.toBe(copies[1].media);
  for (const copy of copies) {
    expect(copy.cover).toBe(copy.media);
    expect(copy.related).toContain("sightmate");
  }
  async function publish() {
    await page.locator('[data-action="publish"]').click();
    await page.locator('[data-action="confirm-publish"]').click();
    await expect(page.locator("[data-save-state]")).toHaveText("Published successfully");
  }
  await publish();
  const visitor = await context.newPage();
  await visitor.emulateMedia({reducedMotion:"reduce"});
  await visitor.goto("./#/projects/workshop-verification/screen");
  const screen = visitor.locator(".world-css3d-layer .screen-reading-content");
  await expect(screen.getByRole("heading",{name:"Workshop verification",exact:true})).toBeVisible();
  await expect(screen.locator("img")).toHaveJSProperty("naturalWidth",1);
  await page.locator('[data-action="versions"]').click();
  await page.locator('[data-action="restore-version"]').last().click();
  await publish();
  await visitor.goto("./#/overview");
  await visitor.reload();
  await expect(visitor.locator(".overview-projects")).toContainText("Kaatchi Media");
  await expect(visitor.locator(".overview-projects")).not.toContainText("Workshop verification");
});
