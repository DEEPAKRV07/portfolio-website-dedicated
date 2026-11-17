import { openPortfolioMenu } from "./portfolio-menu.mjs";
import { test, expect } from "@playwright/test";
import { createSeed } from "../src/content/data.js";

test("Foundry reads edited published content and exposes the existing content editor", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const snapshot = createSeed();
  snapshot.records.find((record) => record.id === "profile").summary = "Editor to Foundry content sync verified.";
  snapshot.records.push({
    id: "additional-study",
    slug: "additional-study",
    type: "project",
    title: "Additional study",
    subtitle: "Data-only project fixture",
    summary: "A project added to published content without renderer changes.",
    sections: [], tags: ["Fixture"], links: [], media: [], relatedIds: [],
    status: "published", order: 99,
  });
  await page.addInitScript((document) => {
    localStorage.setItem("deepak-portfolio-v3:published", JSON.stringify(document));
  }, snapshot);
  await page.goto("./foundry.html#/overview");
  await expect(page.locator("#foundry")).toHaveAttribute("data-render", "webgl");
  await expect(page.locator(".overview-projects")).toContainText("Additional study");
  await page.locator(".arrival-index > summary").click();
  await page.locator(".overview-projects-disclosure > summary").click();
  await page.locator(".overview-projects").getByRole("button", { name: "Additional study" }).click();
  await expect(page).toHaveURL(/#\/projects\/additional-study$/);
  await expect(page.locator(".record-title")).toHaveText("Additional study");
  await openPortfolioMenu(page);
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page.locator(".world-css3d-layer .screen-reading-content")).toContainText("Editor to Foundry content sync verified.");
  await openPortfolioMenu(page);
  const studio = page.getByRole("link", { name: "Content Studio ↗" });
  await expect(studio).toHaveAttribute("href", /foundry\.html\?studio$/);
  await expect(studio).toHaveAttribute("target", "_blank");
  const popup = page.waitForEvent("popup");
  await studio.click();
  const editor = await popup;
  await expect(editor.getByRole("heading", { name: /Projects/ }).first()).toBeVisible();
  await expect(editor.getByRole("button", { name: /Scene & connections/ })).toHaveCount(0);
  await editor.getByRole("button", { name: "View portfolio" }).click();
  await expect(editor.locator("#foundry")).toHaveAttribute("data-render", "webgl");
  await expect(editor).toHaveURL(/foundry\.html#\/overview$/);
});


test("Workshop edits reject blocked paths and preview a saved layout and draft-only project", async ({ page }) => {
  const draft = createSeed();
  const project = structuredClone(draft.records.find(r => r.id === "kaatchi"));
  Object.assign(project, { id:"draft-project", slug:"draft-project", title:"Unpublished study", status:"draft" });
  draft.records.push(project);
  await page.goto("./foundry.html?studio");
  await page.evaluate(snapshot => localStorage.setItem("deepak-portfolio-v3:draft", JSON.stringify(snapshot)), draft);
  await page.reload();
  await page.getByRole("button", { name:"Workshop layout" }).click();
  await page.getByLabel("Station to edit").selectOption("experience");
  await page.getByLabel("Station name", {exact:true}).fill("Career desk");
  await page.getByLabel("Station X", {exact:true}).fill("0");
  await page.getByLabel("Station Z", {exact:true}).fill("5.5");
  await page.getByRole("button", {name:"Apply layout"}).click();
  await expect(page.locator(".workshop-layout-form > [role=status]")).toContainText(/Blocked|overlap|too far/i);
  await page.getByLabel("Station X", {exact:true}).fill("-5.8");
  await page.getByLabel("Station Z", {exact:true}).fill("3.2");
  await page.getByRole("button", {name:"Apply layout"}).click();
  await expect(page.locator(".workshop-layout-form > [role=status]")).toContainText("applied");
  await page.getByRole("button", {name:"Preview draft"}).click();
  await expect(page.getByRole("button", {name:"Visit Career desk"})).toBeVisible();
  await expect(page.locator(".overview-projects")).toContainText("Unpublished study");
  await page.goto("./foundry.html#/overview");
  await expect(page.getByRole("button", {name:"Visit Experience archive"})).toBeVisible();
  await expect(page.locator(".overview-projects")).not.toContainText("Unpublished study");
});

test("A local GLB can be fitted, published at a station and withdrawn", async ({ page, context }) => {
  const publish = async () => {
    await page.locator('[data-action="publish"]').click();
    await page.locator('[data-action="confirm-publish"]').click();
    await expect(page.locator("[data-save-state]")).toHaveText("Published successfully");
  };
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./foundry.html?studio");
  await page.getByRole("button",{name:"Workshop layout"}).click();
  await page.getByLabel("Station to edit").selectOption("kaatchi");
  const bin=Buffer.from(new Float32Array([0,0,0,1,0,0,0,1,0]).buffer);
  const gltf={asset:{version:"2.0"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:bin.length}],
    bufferViews:[{buffer:0,byteLength:bin.length}],accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3",min:[0,0,0],max:[1,1,0]}]};
  const source=JSON.stringify(gltf);
  const json=Buffer.from(source.padEnd(Math.ceil(source.length/4)*4," "));
  const file=Buffer.alloc(28+json.length+bin.length);
  for(const [offset,value] of [[0,0x46546c67],[4,2],[8,file.length],[12,json.length],[16,0x4e4f534a],[20+json.length,bin.length],[24+json.length,0x004e4942]]) file.writeUInt32LE(value,offset);
  json.copy(file,20); bin.copy(file,28+json.length);
  await page.getByLabel("Station exhibit GLB").setInputFiles({name:"proof.glb",mimeType:"model/gltf-binary",buffer:file});
  await expect(page.locator(".exhibit-settings")).toContainText("1 triangle");
  await page.getByRole("button",{name:"Save exhibit"}).click();
  await expect(page.locator(".exhibit-settings [role=status]")).toHaveText("proof.glb");
  await page.getByRole("button",{name:"Preview draft"}).click();
  await openPortfolioMenu(page);
  await page.getByRole("link",{name:"Projects",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>window.__foundry.snapshot().world.exhibit?.station)).toBe("kaatchi");
  await openPortfolioMenu(page);
  await page.getByRole("button",{name:"Return to Studio"}).click();
  await publish();
  const visitor = await context.newPage();
  await visitor.emulateMedia({reducedMotion:"reduce"});
  await visitor.goto("./#/projects/kaatchi");
  await expect.poll(()=>visitor.evaluate(()=>window.__foundry?.snapshot().world?.exhibit?.station)).toBe("kaatchi");
  await page.getByRole("button",{name:"Workshop layout"}).click();
  await page.getByLabel("Station to edit").selectOption("kaatchi");
  await page.getByRole("button",{name:"Remove exhibit"}).click();
  await page.getByRole("button",{name:"Preview draft"}).click();
  await openPortfolioMenu(page);
  await page.getByRole("link",{name:"Projects",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>window.__foundry.snapshot().world.exhibit)).toBeNull();
  await openPortfolioMenu(page);
  await page.getByRole("button",{name:"Return to Studio"}).click();
  await publish();
  await visitor.reload();
  await expect(visitor.locator("#foundry")).toHaveAttribute("data-render","webgl");
  await expect(visitor.locator("#foundry")).toHaveAttribute("data-destination","kaatchi");
  expect(await visitor.evaluate(()=>window.__foundry.snapshot().world.exhibit)).toBeNull();
});

test("The Foundry arrival display reviews and corrects a real PDF privately", async ({ page }) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./foundry.html#/about");
  await page.getByRole("link",{name:"Review a resume"}).click();
  const display=page.locator(".world-css3d-layer .resume-review");
  await display.getByLabel("Choose a resume to review").setInputFiles("public/my_resume.pdf");
  const text=display.getByRole("textbox",{name:"Correct extracted text"});
  await expect(text).toBeVisible({timeout:30000});
  await expect(display.getByLabel("Extracted resume section").locator("option")).not.toHaveCount(0);
  await text.fill("In-memory correction.");
  await display.getByRole("button",{name:"Apply correction"}).click();
  await expect(display.getByRole("status")).toHaveText("Correction applied for this visit.");
  await page.reload();
  await expect(page.getByLabel("Choose a resume to review")).toBeVisible();
  await expect(page.getByRole("textbox",{name:"Correct extracted text"})).toHaveCount(0);
});
