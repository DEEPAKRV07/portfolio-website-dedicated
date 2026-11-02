import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const out = "docs/neural-foundry/phase1",
  evidence = { recordedAt: new Date().toISOString() };
try {
  const desktop = await browser.newContext({
      viewport: { width: 1440, height: 960 },
    }),
    page = await desktop.newPage();
  await page.goto(
    "http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html",
  );
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  const before = await page.evaluate(() => __foundry.snapshot().world.target),
    box = await page.locator("canvas").boundingBox();
  await page.mouse.move(box.x + 50, box.y + box.height - 60);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(box.x + 120, box.y + box.height - 100, { steps: 10 });
  await page.mouse.up({ button: "right" });
  const after = await page.evaluate(() => __foundry.snapshot().world.target);
  expect(after).not.toEqual(before);
  evidence.rightDragPan = { before, after };
  await page.goto(
    "http://127.0.0.1:5173/portfolio-website-dedicated/docs/neural-foundry/phase1/index.html",
  );
  const broken = [];
  page.on("requestfailed", (r) => broken.push(r.url()));
  await expect(page.locator("h1")).toContainText("Phase 1");
  await page.locator("video").evaluate((v) => v.load());
  await expect
    .poll(() => page.locator("video").evaluate((v) => v.duration))
    .toBeGreaterThan(5);
  await page.locator("video").evaluate((v) => {
    v.muted = true;
    return v.play();
  });
  await expect
    .poll(() => page.locator("video").evaluate((v) => v.currentTime))
    .toBeGreaterThan(0.2);
  evidence.video = {
    duration: await page.locator("video").evaluate((v) => v.duration),
    played: true,
  };
  await page.locator("video").evaluate((v) => v.pause());
  const refs = await page
    .locator("a[href],img[src],source[src]")
    .evaluateAll((es) =>
      [...new Set(es.map((e) => e.href || e.src))].filter((u) =>
        u.startsWith(location.origin),
      ),
    );
  const bad = [];
  for (const url of refs) {
    const response = await page.request.get(url);
    if (!response.ok()) bad.push({ url, status: response.status() });
  }
  expect(bad).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `${out}/evidence-board-mobile.png`,
    fullPage: true,
  });
  evidence.evidenceBoard = {
    checkedLocalLinks: refs.length,
    bad,
    overflow: false,
  };
  await desktop.close();
  const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    }),
    phone = await mobile.newPage();
  await phone.goto(
    "http://127.0.0.1:5173/portfolio-website-dedicated/foundry.html",
  );
  await expect(phone.locator("#foundry")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  await phone
    .getByRole("button", { name: "Explore camera", exact: true })
    .tap();
  await phone.locator("canvas").scrollIntoViewIfNeeded();
  const cdp = await mobile.newCDPSession(phone),
    rect = await phone.locator("canvas").boundingBox(),
    oldCamera = await phone.evaluate(() => __foundry.snapshot().world.camera),
    x = rect.x + rect.width / 2,
    y = rect.y + rect.height * 0.65;
  const touches = (n) => [
    { id: 1, x: x - n, y },
    { id: 2, x: x + n, y },
  ];
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: touches(35),
  });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: touches(35 + i * 7),
    });
    await phone.waitForTimeout(30);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  const newCamera = await phone.evaluate(
    () => __foundry.snapshot().world.camera,
  );
  expect(newCamera).not.toEqual(oldCamera);
  expect(
    await phone.evaluate(() => __foundry.snapshot().navigation.destination),
  ).toBe("overview");
  evidence.touchPinch = {
    before: oldCamera,
    after: newCamera,
    selectionUnchanged: true,
  };
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 12 });
  await expect
    .poll(() => phone.evaluate(() => __foundry.snapshot().world.pixelRatio), {
      timeout: 30000,
      intervals: [500],
    })
    .toBe(1);
  evidence.adaptiveQuality = {
    condition:
      "12× CPU stress on emulated DPR-2 phone, not baseline performance",
    state: await phone.evaluate(() => __foundry.snapshot().world),
  };
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await mobile.close();
  await fs.writeFile(
    `${out}/extra-controls.json`,
    JSON.stringify(evidence, null, 2),
  );
  console.log(
    "Right-drag pan, touch pinch, adaptive DPR and evidence/video playback passed.",
  );
} finally {
  await browser.close();
}
