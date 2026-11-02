import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
const out = "docs/neural-foundry/phase1",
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
    "http://127.0.0.1:4175/portfolio-website-dedicated/foundry.html",
    { waitUntil: "domcontentloaded" },
  );
  await expect(page.locator("h1")).toBeVisible();
  const contentMs = await page.evaluate(() => performance.now());
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-render",
    "webgl",
  );
  await page.evaluate(() => document.fonts.ready);
  const usableWorldMs = await page.evaluate(() => performance.now());
  const initialBytes = transfer;
  await page.locator('button[data-destination="kaatchi"]').click();
  await expect(page.locator("#foundry")).toHaveAttribute(
    "data-navigation",
    "docked",
    { timeout: 25000 },
  );
  await expect
    .poll(async () =>
      page.evaluate(() => __foundry.snapshot().world.cameraError),
    )
    .toBeLessThan(0.04);
  const state = await page.evaluate(() => __foundry.snapshot());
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
    contentMs,
    contentMeasurement:
      "Conservative time when the browser automation observed the visible heading; paint timestamps are recorded separately.",
    paints,
    usableWorldMs,
    initialEncodedBytes: initialBytes,
    world: state.world,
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
    ({ name, contentMs, usableWorldMs, initialEncodedBytes, world }) => ({
      name,
      contentMs,
      usableWorldMs,
      initialEncodedBytes,
      calls: world.drawCalls,
      triangles: world.triangles,
      p95: world.p95FrameMs,
      textureMiB: world.textureBytes / 1048576,
    }),
  ),
);
await browser.close();
