import { openPortfolioMenu } from "./portfolio-menu.mjs";
import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
const out = process.env.FOUNDRY_EVIDENCE_DIR || "docs/neural-foundry/candidate",
  browser = await chromium.launch({ channel: "msedge", headless: true }),
  runs = [];
for (const [name, width, height, mbps, latency, cpu] of [
  ["desktop", 1440, 960, 10, 100, 1],
  ["phone-emulation", 390, 844, 4, 150, 4],
  ["desktop-repeat-2", 1440, 960, 10, 100, 1],
  ["phone-emulation-repeat-2", 390, 844, 4, 150, 4],
  ["desktop-repeat-3", 1440, 960, 10, 100, 1],
  ["phone-emulation-repeat-3", 390, 844, 4, 150, 4],
]) {
  const context = await browser.newContext({
      viewport: { width, height },
      isMobile: width < 700,
      hasTouch: width < 700,
      deviceScaleFactor: width < 700 ? 2 : 1,
    }),
    page = await context.newPage(),
    cdp = await context.newCDPSession(page),
    errors = [],
    responses = [];
  let transfer = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) =>
    responses.push({ url: r.url(), status: r.status() }),
  );
  await page.addInitScript(() => {
    const mark = (name) => {
      if (!performance.getEntriesByName(`foundry:${name}`).length)
        performance.mark(`foundry:${name}`);
    };
    const observe = () => {
      if (document.querySelector("h1")) mark("content-dom");
      if (document.querySelector("#foundry")?.dataset.render === "webgl")
        mark("world-ready");
    };
    new MutationObserver(observe).observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-render"],
    });
    observe();
  });
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency,
    downloadThroughput: (mbps * 1e6) / 8,
    uploadThroughput: (mbps * 1e6) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  cdp.on("Network.loadingFinished", (e) => (transfer += e.encodedDataLength));
  await page.goto(
    process.env.TEST_BASE_URL || "http://127.0.0.1:4175/portfolio-website-dedicated/",
    { waitUntil: "domcontentloaded" },
  );
  await page.locator("h1").waitFor({ state: "visible" });
  await page.waitForFunction(
    () => document.querySelector("#foundry")?.dataset.render === "webgl",
  );
  await page.evaluate(() => document.fonts.ready);
  const browserTiming = await page.evaluate(() => {
    const mark = (name) =>
      performance.getEntriesByName(`foundry:${name}`)[0]?.startTime ?? null;
    return {
      domContentMs: mark("content-dom"),
      firstContentfulPaintMs:
        performance.getEntriesByName("first-contentful-paint")[0]?.startTime ??
        null,
      webglReadyMs: mark("world-ready"),
      fontsReadyMs: performance.now(),
    };
  });
  const initialBytes = transfer;
  await openPortfolioMenu(page);
  await page.locator('.section-navigation [data-destination="kaatchi"]').click();
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-navigation",
    "docked",
    { timeout: 25000 },
  );
  // Do not repeatedly call the scene/geometry snapshot from an external
  // polling loop: that perturbs the frame intervals being measured. Let the
  // camera settle, then sample the live runtime once.
  await page.waitForTimeout(2200);
  let state = await page.evaluate(() => __foundry.snapshot());
  if (state.world.cameraError >= 0.04) {
    await page.waitForTimeout(800);
    state = await page.evaluate(() => __foundry.snapshot());
  }
  const paints = await page.evaluate(() =>
    performance
      .getEntriesByType("paint")
      .map((p) => ({ name: p.name, startTime: p.startTime })),
  );
  const debug = await page.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl2"),
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "Unavailable";
  });
  runs.push({
    name,
    viewport: { width, height },
    network: { mbps, latencyMs: latency },
    cpuThrottle: cpu,
    deviceScaleFactor: width < 700 ? 2 : 1,
    ...browserTiming,
    measurementMethod:
      "Browser paint timing and in-page MutationObserver marks. Frame intervals are collected by the runtime; no repeated snapshot polling runs during the measured transition.",
    paints,
    initialEncodedBytes: initialBytes,
    totalEncodedBytesThroughDock: transfer,
    cameraErrorAfterSettleWorldUnits: state.world.cameraError,
    world: Object.fromEntries(["pixelRatio", "drawCalls", "triangles", "textureBytes", "p95FrameMs", "frameSamples", "geometries", "textures"].map(key => [key,state.world[key]])),
    renderer: debug,
    errors,
    responses,
  });
  await context.close();
}
await fs.writeFile(
  `${out}/performance.json`,
  JSON.stringify(
    {
      recordedAt: new Date().toISOString(),
      browser: browser.version(),
      hardware: {
        cpu: "AMD Ryzen 5 6600H",
        gpus: [
          "NVIDIA GeForce RTX 3050 6GB Laptop GPU",
          "AMD Radeon(TM) Graphics",
        ],
      },
      conditions:
        "Headless Edge on Windows. Emulated phone viewport and CPU/network throttling; no physical-phone verification. Three cold contexts/cache-disabled samples per profile in one browser process; shader/OS caches may be warm on repeats. No statistical device certification.",
      runs,
    },
    null,
    2,
  ),
);
console.log(
  runs.map(
    ({
      name,
      domContentMs,
      firstContentfulPaintMs,
      webglReadyMs,
      fontsReadyMs,
      initialEncodedBytes,
      world,
    }) => ({
      name,
      domContentMs,
      firstContentfulPaintMs,
      webglReadyMs,
      fontsReadyMs,
      initialEncodedBytes,
      calls: world.drawCalls,
      triangles: world.triangles,
      p95: world.p95FrameMs,
      textureMiB: world.textureBytes / 1048576,
    }),
  ),
);
await browser.close();
