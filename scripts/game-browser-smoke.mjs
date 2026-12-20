import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const html = await readFile(new URL("../index.html", import.meta.url));
const server = createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(html);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const address = server.address();
if (!address || typeof address === "string") throw new Error("Could not start the test server");
const base = `http://127.0.0.1:${address.port}/?qa=1`;
const output = resolve(process.env.GAME_QA_OUTPUT || "test-results");
await mkdir(output, { recursive: true });

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"],
  });

  const profiles = [
    { name: "phone-360", width: 360, height: 740, touch: true },
    { name: "phone-390", width: 390, height: 844, touch: true },
    { name: "phone-landscape-844", width: 844, height: 390, touch: true },
    { name: "tablet-768", width: 768, height: 1024, touch: true },
    { name: "tablet-1024", width: 1024, height: 768, touch: true },
    { name: "desktop-1440", width: 1440, height: 900, touch: false },
  ];

  for (const profile of profiles) {
    const context = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      isMobile: profile.touch,
      hasTouch: profile.touch,
      deviceScaleFactor: profile.touch ? 2 : 1,
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.__gameTest), { timeout: 30000 });
    const initial = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      phase: window.__gameTest.getState().phase,
      webgl: Boolean(document.querySelector("canvas")?.getContext("webgl2")),
    }));
    if (initial.width > initial.viewport) throw new Error(`${profile.name}: horizontal overflow (${initial.width} > ${initial.viewport})`);
    if (initial.phase !== "menu") throw new Error(`${profile.name}: unexpected initial phase ${initial.phase}`);
    if (!initial.webgl) throw new Error(`${profile.name}: WebGL2 context unavailable`);

    await page.locator("#start").click();
    await page.waitForFunction(() => window.__gameTest.getState().phase === "playing");
    if (profile.touch) {
      const controlsDisplay = await page.locator(".controls").evaluate((el) => getComputedStyle(el).display);
      if (controlsDisplay === "none") throw new Error(`${profile.name}: touch controls are hidden`);
      const pauseTarget = await page.locator("#pause").boundingBox();
      if (!pauseTarget || pauseTarget.width < 44 || pauseTarget.height < 44) throw new Error(profile.name + ": pause tap target is smaller than 44px");
      await page.locator("#jump").click();
      await page.waitForFunction(() => window.__gameTest.getState().jumpY > 0);
      await page.locator("#slide").click();
    } else {
      await page.keyboard.press("Space");
      await page.waitForFunction(() => window.__gameTest.getState().jumpY > 0);
      await page.keyboard.press("ArrowDown");
    }
    await page.waitForFunction(() => window.__gameTest.getState().slideT > 0);

    await page.waitForTimeout(250);
    const performance = await page.evaluate(() => window.__gameTest.getPerformance());
    const fps = await page.evaluate(() => new Promise((resolve) => {
      let frames = 0;
      const started = window.performance.now();
      function sample(now) {
        frames += 1;
        if (now - started >= 500) resolve(Math.round((frames * 1000) / (now - started)));
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }));
    const pixelCap = profile.width < 480 ? 1.15 : profile.width < 900 ? 1.35 : 1.75;
    if (performance.pixelRatio > pixelCap + 0.01) throw new Error(profile.name + ": render pixel ratio exceeded device cap");

    if (profile.touch) await page.locator("#pause").click();
    else await page.keyboard.press("p");
    await page.waitForFunction(() => window.__gameTest.getState().phase === "paused");
    const frozenScore = await page.evaluate(() => window.__gameTest.getState().score);
    await page.waitForTimeout(180);
    const pausedScore = await page.evaluate(() => window.__gameTest.getState().score);
    if (pausedScore !== frozenScore) throw new Error(`${profile.name}: score advanced while paused`);

    await page.locator("#resume").click();
    await page.waitForFunction(() => window.__gameTest.getState().phase === "playing");
    await page.evaluate(() => window.__gameTest.resetScoring());
    const awards = await page.evaluate(() => [window.__gameTest.awardDodge(), window.__gameTest.awardDodge()]);
    const after = await page.evaluate(() => window.__gameTest.getState());
    if (awards[0] !== 35 || awards[1] !== 35 || after.score !== 70) throw new Error(profile.name + ": expected two 35-point dodge awards, got " + JSON.stringify({ awards, score: after.score }));
    if (after.topCombo !== 3 || after.combo !== 3) throw new Error(profile.name + ": best combo did not include successful dodges");

    if (profile.name === "desktop-1440") {
      await page.screenshot({ path: resolve(output, "desktop-gameplay.png"), fullPage: true });
    }
    await page.evaluate(() => window.__gameTest.endGame());
    await page.waitForFunction(() => window.__gameTest.getState().phase === "over");
    const finalState = await page.evaluate(() => ({
      state: window.__gameTest.getState(),
      comboLabel: document.querySelector("#finalCombo").textContent,
    }));
    if (finalState.state.best < 70) throw new Error(profile.name + ": personal best was not persisted on run end");
    if (finalState.comboLabel !== "×3") throw new Error(profile.name + ": result screen best-combo label is incorrect");
    const pauseDisplay = await page.locator("#pause").evaluate((el) => getComputedStyle(el).display);
    if (pauseDisplay !== "none") throw new Error(`${profile.name}: pause control remains visible after run end`);
    if (pageErrors.length) throw new Error(`${profile.name}: browser errors: ${pageErrors.join("; ")}`);

    if (profile.name === "phone-390") {
      await page.screenshot({ path: resolve(output, "phone-game-over.png"), fullPage: true });
    }
    console.log("PASS " + profile.name + ": layout, WebGL, input, pause/resume, scoring, end UI | DPR " + performance.pixelRatio.toFixed(2) + " | approx FPS " + fps + " | draw calls " + performance.drawCalls + " | triangles " + performance.triangles);
    await context.close();
  }
} finally {
  if (browser) await browser.close();
  await new Promise((ok) => server.close(ok));
}
