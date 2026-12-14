import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "artifacts", "phase-3-screenshots");
const BASE_URL = "http://localhost:8443";

fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not respond at ${url} within ${timeoutMs}ms`);
}

function startPreviewServer() {
  const isWin = process.platform === "win32";
  const cmd = isWin ? "pnpm.cmd" : "pnpm";
  return spawn(cmd, ["exec", "vite", "preview", "--host", "127.0.0.1", "--port", "8443", "--strictPort"], {
    cwd: ROOT,
    stdio: "ignore",
    shell: isWin,
  });
}

async function measurePageMetrics(page) {
  return page.evaluate(async () => {
    const nav = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const totalTransfer = resources.reduce((sum, r) => sum + (r.transferSize || 0), 0);

    const fps = await new Promise((resolve) => {
      let frames = 0;
      const t0 = performance.now();
      const tick = () => {
        frames += 1;
        if (performance.now() - t0 >= 600) {
          resolve(Math.round((frames * 1000) / (performance.now() - t0)));
        } else {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });

    const imgs = Array.from(document.querySelectorAll("img"));
    const brokenImages = imgs
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute("src"));

    return {
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadEventEndMs: nav ? Math.round(nav.loadEventEnd) : null,
      resourceCount: resources.length,
      transferKb: Math.round(totalTransfer / 1024),
      fps,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      brokenImages,
    };
  });
}

async function main() {
  const server = startPreviewServer();
  const consoleErrors = [];
  const pageErrors = [];
  const viewports = {};

  let browser;
  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({ headless: true });

    const attachListeners = (page) => {
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => {
        pageErrors.push(String(err));
      });
    };

    // 1. Desktop 1440x900 full verification
    const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctxDesktop.newPage();
    attachListeners(page);

    // Intro
    await page.goto(`${BASE_URL}/?screen=intro`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const introState = await page.evaluate(() => {
      const shell = document.querySelector(".intro-shell");
      const video = document.querySelector("video.intro-video");
      return {
        entranceMode: shell?.getAttribute("data-entrance-mode"),
        soundBtnVisible: Boolean(document.querySelector(".intro-sound-btn")),
        skipBtnVisible: Boolean(document.querySelector(".intro-skip-btn")),
        videoFound: Boolean(video),
        videoReadyState: video?.readyState ?? 0,
      };
    });
    await page.screenshot({ path: path.join(OUT_DIR, "intro-1440x900.png") });
    await page.click(".intro-sound-btn");
    const soundPressedAfterClick = await page.getAttribute(".intro-sound-btn", "aria-pressed");
    await page.click(".intro-skip-btn");
    await page.waitForSelector("#hero");

    // Planning Room
    await page.goto(`${BASE_URL}/?screen=planning`, { waitUntil: "networkidle" });
    await page.waitForTimeout(3200);
    const planningState = await page.evaluate(() => ({
      ready: document.querySelector(".planning-room")?.getAttribute("data-planning-ready"),
      cardCount: document.querySelectorAll(".planning-card").length,
      threadCount: document.querySelectorAll(".planning-thread-path").length,
      headline: document.querySelector(".planning-console-headline")?.textContent?.trim(),
    }));
    await page.screenshot({ path: path.join(OUT_DIR, "planning-1440x900.png") });

    // Homepage 1440x900
    await page.goto(`${BASE_URL}/?screen=home`, { waitUntil: "networkidle" });
    await page.waitForTimeout(900);
    viewports["1440x900"] = await measurePageMetrics(page);
    const homeState = await page.evaluate(() => ({
      heroTitle: document.querySelector(".hero-title")?.textContent?.trim(),
      heroTheme: document.querySelector(".hero-theme-kicker")?.textContent?.trim(),
      showcaseImagesLoaded: Array.from(document.querySelectorAll(".showcase-portrait img")).filter(
        (img) => img.complete && img.naturalWidth > 0,
      ).length,
      countdownText: document.querySelector(".countdown-meta-left strong")?.textContent?.trim(),
      protocolCards: document.querySelectorAll(".protocol-card").length,
    }));
    await page.screenshot({ path: path.join(OUT_DIR, "homepage-1440x900.png") });

    // Events Explorer & Event Detail
    await page.goto(`${BASE_URL}/?screen=events`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, "events-1440x900.png") });
    await page.click('[data-explorer-event="paperspark"] button');
    await page.waitForSelector(".event-detail-page");
    await page.waitForTimeout(700);
    const eventDetailTitle = await page.textContent(".event-hero-title");
    await page.screenshot({ path: path.join(OUT_DIR, "event-detail-1440x900.png") });

    // Character Chapter (?screen=mission-professor)
    await page.goto(`${BASE_URL}/?screen=mission-professor`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    const chapterState = await page.evaluate(() => ({
      assetState: document.querySelector(".character-placeholder")?.getAttribute("data-asset-state"),
      poseStates: document.querySelectorAll(".mission-sequence button").length,
    }));
    await page.screenshot({ path: path.join(OUT_DIR, "chapter-professor-1440x900.png") });

    // Registration Vault Flow
    await page.goto(`${BASE_URL}/?screen=register&step=0`, { waitUntil: "networkidle" });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT_DIR, "vault-closed-1440x900.png") });
    await page.click(".vault-skip-btn");
    await page.waitForSelector("#reg-fullname");
    await page.fill("#reg-fullname", "Ananya Krishnan");
    await page.fill("#reg-college", "KPR Institute of Engineering and Technology");
    await page.fill("#reg-department", "CSE");
    await page.selectOption("#reg-year", "III Year");
    await page.fill("#reg-email", "ananya@kpriet.ac.in");
    await page.fill("#reg-phone", "9876543210");
    await page.screenshot({ path: path.join(OUT_DIR, "register-step1-1440x900.png") });
    await page.click('button:has-text("Continue")');
    await page.waitForSelector(".vault-event-grid");
    await page.click('[data-vault-event="paperspark"] .vault-select-btn');
    await page.screenshot({ path: path.join(OUT_DIR, "register-step2-1440x900.png") });
    await page.click('button:has-text("Continue to Summary")');
    await page.waitForSelector('[data-testid="summary-total-amount"]');
    const summaryTotalTba = await page.textContent('[data-testid="summary-total-amount"]');
    const proceedDisabledWhenTba = await page.isDisabled('button:has-text("Proceed to Payment")');

    // Pass, Participant, Admin
    await page.goto(`${BASE_URL}/?screen=pass`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    const passBanner = await page.textContent(".pass-demo-banner");
    await page.screenshot({ path: path.join(OUT_DIR, "pass-1440x900.png") });

    await page.goto(`${BASE_URL}/?screen=participant`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "participant-1440x900.png") });

    await page.goto(`${BASE_URL}/?screen=admin`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "admin-1440x900.png") });

    // Reduced Motion verification
    const ctxReduced = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const pageReduced = await ctxReduced.newPage();
    attachListeners(pageReduced);
    await pageReduced.goto(`${BASE_URL}/?screen=intro`, { waitUntil: "networkidle" });
    const reducedIntroState = await pageReduced.getAttribute(".intro-shell", "data-intro-state");
    await ctxReduced.close();

    // 2. 1920x1080 Viewport
    const ctx1920 = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const p1920 = await ctx1920.newPage();
    attachListeners(p1920);
    await p1920.goto(`${BASE_URL}/?screen=home`, { waitUntil: "networkidle" });
    await p1920.waitForTimeout(700);
    viewports["1920x1080"] = await measurePageMetrics(p1920);
    await p1920.screenshot({ path: path.join(OUT_DIR, "homepage-1920x1080.png") });
    await ctx1920.close();

    // 3. 768x1024 Tablet Viewport
    const ctx768 = await browser.newContext({ viewport: { width: 768, height: 1024 } });
    const p768 = await ctx768.newPage();
    attachListeners(p768);
    await p768.goto(`${BASE_URL}/?screen=home`, { waitUntil: "networkidle" });
    await p768.waitForTimeout(700);
    viewports["768x1024"] = await measurePageMetrics(p768);
    await p768.screenshot({ path: path.join(OUT_DIR, "homepage-768x1024.png") });
    await ctx768.close();

    // 4. 390x844 Mobile Viewport
    const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p390 = await ctx390.newPage();
    attachListeners(p390);
    await p390.goto(`${BASE_URL}/?screen=intro`, { waitUntil: "networkidle" });
    await p390.waitForTimeout(600);
    await p390.screenshot({ path: path.join(OUT_DIR, "intro-390x844.png") });
    await p390.goto(`${BASE_URL}/?screen=planning`, { waitUntil: "networkidle" });
    await p390.waitForTimeout(2600);
    await p390.screenshot({ path: path.join(OUT_DIR, "planning-390x844.png") });
    await p390.goto(`${BASE_URL}/?screen=home`, { waitUntil: "networkidle" });
    await p390.waitForTimeout(700);
    viewports["390x844"] = await measurePageMetrics(p390);
    await p390.screenshot({ path: path.join(OUT_DIR, "homepage-390x844.png") });
    await p390.goto(`${BASE_URL}/?screen=events`, { waitUntil: "networkidle" });
    await p390.waitForTimeout(500);
    await p390.screenshot({ path: path.join(OUT_DIR, "events-390x844.png") });
    await p390.goto(`${BASE_URL}/?screen=register&step=1`, { waitUntil: "networkidle" });
    await p390.waitForTimeout(500);
    await p390.screenshot({ path: path.join(OUT_DIR, "register-390x844.png") });
    await ctx390.close();
    await ctxDesktop.close();

    const summary = {
      verifiedAt: new Date().toISOString(),
      viewports,
      introState,
      soundPressedAfterClick,
      reducedIntroState,
      planningState,
      homeState,
      eventDetailTitle: eventDetailTitle?.trim(),
      chapterState,
      registrationGuards: {
        summaryTotalTba: summaryTotalTba?.trim(),
        proceedDisabledWhenTba,
      },
      passBanner: passBanner?.trim(),
      consoleErrors,
      pageErrors,
    };

    fs.writeFileSync(
      path.join(OUT_DIR, "verification-report.json"),
      JSON.stringify(summary, null, 2),
      "utf8",
    );
    console.log(JSON.stringify(summary, null, 2));

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser?.close();
    if (process.platform === "win32" && server.pid) {
      spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      server.kill("SIGTERM");
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
